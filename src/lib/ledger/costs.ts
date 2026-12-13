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

    const sharers = orderedMembers.filter((m) =>
      activeParticipations.some(
        (p) => p.userId === m.userId && p.mode === "share"
      )
    );

    const sharesByUser = calculateLineItemShares(effectiveTotal, sharers);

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
        const ind = Math.round(p.individualBudget ?? 0);
        byUser[p.userId].totalShare += ind;
        byUser[p.userId].individualCostIfAlone += ind;
      }
    }

    itemBreakdowns.push({
      lineItemId: item.id,
      title: item.title,
      effectiveTotal,
      sharerCount: sharers.length,
      sharesByUser,
      hasOddTakaRounding:
        sharers.length > 0 && effectiveTotal % sharers.length !== 0,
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
