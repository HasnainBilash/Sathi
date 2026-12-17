export interface MemberRef {
  userId: string;
  fullName: string;
  joinedAt: Date | string;
}

export interface ParticipationInput {
  userId: string;
  mode: "share" | "individual";
  individualBudget: number | null;
  voidedAt?: Date | string | null;
}

export interface LineItemInput {
  id: string;
  title: string;
  estimatedTotal: number;
  actualTotal: number | null;
  status: string;
  participations: ParticipationInput[];
}

export interface LineItemShareBreakdown {
  lineItemId: string;
  title: string;
  effectiveTotal: number;
  sharerCount: number;
  individualCount: number;
  sharesByUser: Record<string, number>;
  hasOddTakaRounding: boolean;
}

export interface TripCostsSummary {
  totalPlanCost: number;
  byUser: Record<
    string,
    {
      userId: string;
      fullName: string;
      totalShare: number;
      individualCostIfAlone: number;
      savings: number;
    }
  >;
  groupSavings: number;
  nextMembersProjection: {
    addedPeople: number;
    currentAvgShare: number;
    projectedAvgShare: number;
  } | null;
  itemBreakdowns: LineItemShareBreakdown[];
}

/**
 * Splits `totalTaka` deterministically across `sharers` sorted by `joinedAt ASC`.
 * Remainder 1-Taka increments go to the earliest-joined sharers.
 */
export function calculateLineItemShares(
  totalTaka: number,
  sharersOrdered: MemberRef[]
): Record<string, number> {
  const result: Record<string, number> = {};
  if (sharersOrdered.length === 0) return result;

  const roundedTotal = Math.round(totalTaka);
  const base = Math.floor(roundedTotal / sharersOrdered.length);
  const remainder = roundedTotal % sharersOrdered.length;

  sharersOrdered.forEach((member, index) => {
    result[member.userId] = base + (index < remainder ? 1 : 0);
  });

  return result;
}


interface IndividualCharge {
  userId: string;
  budget: number;
}

/**
 * Allocates individual budgets across participants so the sum is exactly `total`.
 * If budgets exceed the line item, they are scaled down proportionally; if they
 * fall short and there are no sharers, the earliest participant absorbs the rest.
 */
function allocateIndividualCharges(
  total: number,
  individuals: IndividualCharge[]
): Record<string, number> {
  const result: Record<string, number> = {};
  individuals.forEach((participant) => {
    result[participant.userId] = 0;
  });

  if (total <= 0 || individuals.length === 0) return result;

  const budgets = individuals.map((participant) => Math.max(0, Math.round(participant.budget)));
  const rawSum = budgets.reduce((sum, budget) => sum + budget, 0);
  if (rawSum === 0) return result;

  const allowed = Math.min(total, rawSum);
  const scale = allowed / rawSum;
  const scaled = budgets.map((budget) => budget * scale);
  const charges = scaled.map((value) => Math.floor(value));
  const remainder = allowed - charges.reduce((sum, charge) => sum + charge, 0);

  const order = scaled
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);

  for (let index = 0; index < remainder; index += 1) {
    charges[order[index % order.length].index] += 1;
  }

  individuals.forEach((participant, index) => {
    result[participant.userId] = charges[index];
  });

  return result;
}

export function calculateTripCosts(
  lineItems: LineItemInput[],
  activeMembers: MemberRef[]
): TripCostsSummary {
  const orderedMembers = [...activeMembers].sort(
    (a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime()
  );
  const memberMap = new Map(orderedMembers.map((m) => [m.userId, m]));

  const byUser: TripCostsSummary["byUser"] = {};
  for (const m of orderedMembers) {
    byUser[m.userId] = {
      userId: m.userId,
      fullName: m.fullName,
      totalShare: 0,
      individualCostIfAlone: 0,
      savings: 0,
    };
  }

  const activeItems = lineItems.filter((li) =>
    ["approved", "locked"].includes(li.status)
  );

  let totalPlanCost = 0;
  let sharedPoolTotal = 0;
  const itemBreakdowns: LineItemShareBreakdown[] = [];

  for (const item of activeItems) {
    const effectiveTotal = Math.round(
      item.actualTotal !== null ? item.actualTotal : item.estimatedTotal
    );
    totalPlanCost += effectiveTotal;

    const activeParticipations = item.participations.filter(
      (p) => !p.voidedAt && memberMap.has(p.userId)
    );

    const shareParticipations = activeParticipations.filter(
      (p) => p.mode === "share"
    );
    const individualParticipations = activeParticipations.filter(
      (p) => p.mode === "individual"
    );

    const sharers = orderedMembers.filter((member) =>
      shareParticipations.some((p) => p.userId === member.userId)
    );
    const individuals: IndividualCharge[] = orderedMembers
      .map((member) => {
        const participation = individualParticipations.find(
          (p) => p.userId === member.userId
        );
        if (!participation) return null;
        return {
          userId: member.userId,
          budget: Math.max(0, Math.round(participation.individualBudget ?? 0)),
        };
      })
      .filter((participant): participant is IndividualCharge => participant !== null);

    const individualCharges = allocateIndividualCharges(
      Math.min(effectiveTotal, individuals.reduce((sum, p) => sum + p.budget, 0)),
      individuals
    );

    // If individual budgets under-fund an item and nobody shares, the earliest
    // participant absorbs the shortfall so the item always balances.
    let chargesTotal = Object.values(individualCharges).reduce((a, b) => a + b, 0);
    if (sharers.length === 0 && chargesTotal < effectiveTotal && individuals.length > 0) {
      individualCharges[individuals[0].userId] += effectiveTotal - chargesTotal;
      chargesTotal = effectiveTotal;
    }

    const sharePool = Math.max(0, effectiveTotal - chargesTotal);
    const sharesByUser = calculateLineItemShares(sharePool, sharers);

    // Include individual budgets in the item breakdown so every Taka is visible.
    const itemSharesByUser = { ...sharesByUser };
    for (const [userId, amount] of Object.entries(individualCharges)) {
      itemSharesByUser[userId] = (itemSharesByUser[userId] ?? 0) + amount;
    }

    if (sharers.length > 0) {
      sharedPoolTotal += effectiveTotal;
    }

    for (const s of sharers) {
      byUser[s.userId].totalShare += sharesByUser[s.userId] ?? 0;
      // If alone, this user would have paid the entire shared item themselves
      byUser[s.userId].individualCostIfAlone += effectiveTotal;
    }

    for (const p of activeParticipations) {
      if (p.mode === "individual") {
        byUser[p.userId].totalShare += individualCharges[p.userId] ?? 0;
        // An individual still covers the whole line if they travelled alone
        byUser[p.userId].individualCostIfAlone += effectiveTotal;
      }
    }

    itemBreakdowns.push({
      lineItemId: item.id,
      title: item.title,
      effectiveTotal,
      sharerCount: sharers.length,
      individualCount: individuals.length,
      sharesByUser: itemSharesByUser,
      hasOddTakaRounding:
        sharers.length > 0 && sharePool % sharers.length !== 0,
    });
  }

  let groupSavings = 0;
  for (const u of Object.values(byUser)) {
    u.savings = Math.max(0, u.individualCostIfAlone - u.totalShare);
    groupSavings += u.savings;
  }

  const n = orderedMembers.length;
  const addedPeople = 2;
  const nextMembersProjection =
    n > 0 && sharedPoolTotal > 0
      ? {
          addedPeople,
          currentAvgShare: Math.round(sharedPoolTotal / n),
          projectedAvgShare: Math.round(sharedPoolTotal / (n + addedPeople)),
        }
      : null;

  return {
    totalPlanCost,
    byUser,
    groupSavings,
    nextMembersProjection,
    itemBreakdowns,
  };
}
