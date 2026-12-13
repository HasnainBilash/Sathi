export interface PlannedDraftItem {
  title: string;
  category: "transport" | "accommodation" | "food" | "activity" | "other";
  dayNumber: number;
  estimatedTotal: number;
  confidence: "low" | "medium" | "high";
  rangeMin: number;
  rangeMax: number;
  note: string;
}

export interface AiPlanResult {
  summary: string;
  items: PlannedDraftItem[];
  source: "gemini" | "fallback";
  tokensUsed: number;
}

function buildFallbackPlan(
  destination: string,
  days: number,
  groupSize: number,
  prompt: string
): AiPlanResult {
  const dest = destination.trim() || "Bangladesh";
  const d = Math.max(1, Math.min(14, days || 3));
  const g = Math.max(1, Math.min(30, groupSize || 6));
  const isSajek = /sajek/i.test(dest);
  const isCox = /cox/i.test(dest);

  const items: PlannedDraftItem[] = [
    {
      title: isSajek
        ? `AC/Non-AC Bus + Chander Gari to ${dest}`
        : `Round-trip Group Transport to ${dest}`,
      category: "transport",
      dayNumber: 1,
      estimatedTotal: isSajek ? 1800 * g : isCox ? 2200 * g : 1400 * g,
      confidence: "medium",
      rangeMin: Math.round((isSajek ? 1500 : 1200) * g),
      rangeMax: Math.round((isSajek ? 2300 : 2800) * g),
      note: "Seasonal fare estimate based on typical group bookings from Dhaka.",
    },
    {
      title: isSajek
        ? "Hilltop Wooden Resort (2 rooms / shared)"
        : `${dest} Group Hotel / Resort Stay`,
      category: "accommodation",
      dayNumber: 1,
      estimatedTotal: Math.max(1, Math.ceil(g / 3)) * 3500 * Math.max(1, d - 1),
      confidence: "medium",
      rangeMin: Math.max(1, Math.ceil(g / 3)) * 2800 * Math.max(1, d - 1),
      rangeMax: Math.max(1, Math.ceil(g / 3)) * 5000 * Math.max(1, d - 1),
      note: "Weekend & holiday rates in Bangladesh fluctuate sharply; confirm directly.",
    },
    {
      title: "Group Meals (Breakfast, Lunch & Dinner)",
      category: "food",
      dayNumber: 1,
      estimatedTotal: 650 * g * d,
      confidence: "high",
      rangeMin: 500 * g * d,
      rangeMax: 900 * g * d,
      note: "Standard local restaurant meals (~৳650/person/day).",
    },
    {
      title: isSajek
        ? "Konglak Hill & Helipad Entry / Local Guide"
        : `${dest} Sightseeing & Entry Tickets`,
      category: "activity",
      dayNumber: Math.min(2, d),
      estimatedTotal: 450 * g,
      confidence: "low",
      rangeMin: 250 * g,
      rangeMax: 850 * g,
      note: "Ticket and local guide pricing may change seasonally.",
    },
  ];

  if (d >= 3) {
    items.push({
      title: "Return Local Transfer & Contingency Buffer",
      category: "other",
      dayNumber: d,
      estimatedTotal: 350 * g,
      confidence: "medium",
      rangeMin: 200 * g,
      rangeMax: 600 * g,
      note: "Covers tolls, water, and minor unplanned stops.",
    });
  }

  return {
    summary: `Draft ${d}-day itinerary for ${g} travelers to ${dest}${prompt ? ` (${prompt.slice(0, 80)})` : ""}. All amounts are estimates in BDT — please review before publishing.`,
    items,
    source: "fallback",
    tokensUsed: 450,
  };
}

export async function generateAiItinerary(opts: {
  destination: string;
  days: number;
  groupSize: number;
  prompt: string;
  existingItems?: Array<{ title: string; category: string; estimatedTotal: number }>;
}): Promise<AiPlanResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return buildFallbackPlan(opts.destination, opts.days, opts.groupSize, opts.prompt);
  }

  try {
    const systemPrompt = `You are a Bangladesh group travel cost planner. Return ONLY valid JSON with shape:
{"summary": string, "items": [{"title": string, "category": "transport"|"accommodation"|"food"|"activity"|"other", "dayNumber": number, "estimatedTotal": number, "confidence": "low"|"medium"|"high", "rangeMin": number, "rangeMax": number, "note": string}]}
All totals are TOTAL GROUP amounts in BDT (integers). Destination: ${opts.destination}. Days: ${opts.days}. Group size: ${opts.groupSize}.
User prompt: ${opts.prompt || "Create a realistic balanced itinerary."}${
      opts.existingItems?.length
        ? `\nCurrent items to refine: ${JSON.stringify(opts.existingItems)}`
        : ""
    }`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: systemPrompt }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }
    );

    if (!res.ok) {
      return buildFallbackPlan(opts.destination, opts.days, opts.groupSize, opts.prompt);
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const tokensUsed =
      data?.usageMetadata?.totalTokenCount && Number.isFinite(data.usageMetadata.totalTokenCount)
        ? Number(data.usageMetadata.totalTokenCount)
        : 600;
    if (!rawText) {
      return buildFallbackPlan(opts.destination, opts.days, opts.groupSize, opts.prompt);
    }

    const parsed = JSON.parse(rawText);
    const allowedCats = ["transport", "accommodation", "food", "activity", "other"];
    const allowedConf = ["low", "medium", "high"];
    if (!Array.isArray(parsed.items) || parsed.items.length === 0) {
      return buildFallbackPlan(opts.destination, opts.days, opts.groupSize, opts.prompt);
    }

    const items: PlannedDraftItem[] = parsed.items.slice(0, 12).map((it: Record<string, unknown>, idx: number) => {
      const est = Math.max(0, Math.round(Number(it.estimatedTotal) || 0));
      return {
        title: String(it.title || `Item ${idx + 1}`).slice(0, 120),
        category: allowedCats.includes(String(it.category))
          ? (String(it.category) as PlannedDraftItem["category"])
          : "other",
        dayNumber: Math.max(1, Math.round(Number(it.dayNumber) || 1)),
        estimatedTotal: est,
        confidence: allowedConf.includes(String(it.confidence))
          ? (String(it.confidence) as PlannedDraftItem["confidence"])
          : "medium",
        rangeMin: Math.max(0, Math.round(Number(it.rangeMin) || est * 0.8)),
        rangeMax: Math.max(est, Math.round(Number(it.rangeMax) || est * 1.25)),
        note: String(it.note || "AI-estimated BDT cost.").slice(0, 200),
      };
    });

    return {
      summary: String(parsed.summary || "Generated draft itinerary."),
      items,
      source: "gemini",
      tokensUsed,
    };
  } catch {
    return buildFallbackPlan(opts.destination, opts.days, opts.groupSize, opts.prompt);
  }
}
