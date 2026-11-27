import type {
  CoordinatorCheckIn,
  EarlyWarning,
  MenteeFeedback,
  Relationship,
  SessionRecord,
  WarningLevel,
  WarningReason,
} from "@/types";

export interface RuleDefinition {
  reason: WarningReason;
  label: string;
  thresholdDescription: string;
}

export const MVP_WARNING_RULES: RuleDefinition[] = [
  {
    reason: "falling_satisfaction",
    label: "Declining Satisfaction",
    thresholdDescription:
      "Triggered when the rolling mean of the last 3 participant-direct satisfaction ratings drops >= 0.8 points below the relationship's prior baseline, OR the last 2 consecutive ratings are < 3.0 (suppressed below 3 responses; falls back to coach proxy only if >= 3 proxy records exist).",
  },
  {
    reason: "reduced_engagement",
    label: "Falling Session Frequency",
    thresholdDescription:
      "Triggered for active relationships with >= 2 sessions when days since the last recorded session exceed 1.5x the relationship's median inter-session interval (minimum 14 days) OR exceed 35 days.",
  },
  {
    reason: "stalled_progress",
    label: "Stalled Goal Progress",
    thresholdDescription:
      "Triggered when outcome-confidence ratings across the 3 most recent sessions show no upward improvement and remain <= 3.",
  },
];

function daysBetween(aIso: string, bIso: string): number {
  const a = new Date(aIso).getTime();
  const b = new Date(bIso).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round(Math.abs(b - a) / (1000 * 60 * 60 * 24));
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Deterministic, explainable Rule-Based Engine (Business Plan Section 2.2C & Section 2.10).
 * Imitates analytical pattern detection transparently without AI/ML or coach ranking.
 */
export function evaluateEarlyWarnings(params: {
  relationships: Relationship[];
  sessions: SessionRecord[];
  menteeFeedback: MenteeFeedback[];
  existingWarnings: EarlyWarning[];
  checkIns: CoordinatorCheckIn[];
  referenceDate?: string;
}): EarlyWarning[] {
  const {
    relationships,
    sessions,
    menteeFeedback,
    existingWarnings,
    checkIns,
    referenceDate = todayIso(),
  } = params;

  const existingByRel = new Map<string, EarlyWarning>();
  for (const w of existingWarnings) {
    existingByRel.set(w.relationshipId, w);
  }

  const results: EarlyWarning[] = [];

  for (const rel of relationships) {
    if (rel.status !== "active") continue;

    const relSessions = [...sessions]
      .filter((s) => s.relationshipId === rel.id)
      .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate));

    const relFeedback = [...menteeFeedback]
      .filter((f) => f.relationshipId === rel.id)
      .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));

    const relCheckIns = checkIns
      .filter((c) => c.relationshipId === rel.id)
      .sort((a, b) => a.date.localeCompare(b.date));

    const triggeredSignals: WarningReason[] = [];
    const evidenceTrace: string[] = [];

    // 1. Declining Satisfaction (small-number protection: min 3 data points)
    const directRatings = relFeedback.map((f) => f.satisfaction);
    const proxyRatings = relSessions.map((s) => s.satisfaction);
    const usingDirect = directRatings.length >= 3;
    const ratingSeries = usingDirect
      ? directRatings
      : proxyRatings.length >= 3
        ? proxyRatings
        : [];

    if (ratingSeries.length >= 3) {
      const lastTwo = ratingSeries.slice(-2);
      const lastThree = ratingSeries.slice(-3);
      const earlier = ratingSeries.slice(0, -2);
      const recentMean =
        lastThree.reduce((sum, n) => sum + n, 0) / lastThree.length;
      const baselineMean =
        earlier.length > 0
          ? earlier.reduce((sum, n) => sum + n, 0) / earlier.length
          : ratingSeries[0];

      const droppedBelowBaseline = baselineMean - recentMean >= 0.8;
      const twoLowRatings = lastTwo.every((r) => r < 3);

      if (droppedBelowBaseline || twoLowRatings) {
        triggeredSignals.push("falling_satisfaction");
        const label = usingDirect
          ? "participant-direct ratings"
          : "coach session proxy ratings";
        evidenceTrace.push(
          `Declining satisfaction: recent ${label} averaged ${recentMean.toFixed(1)}/5 vs prior baseline ${baselineMean.toFixed(1)}/5.`
        );
      }
    }

    // 2. Falling Session Frequency
    if (relSessions.length >= 2) {
      const intervals: number[] = [];
      for (let i = 1; i < relSessions.length; i++) {
        intervals.push(
          daysBetween(relSessions[i - 1].sessionDate, relSessions[i].sessionDate)
        );
      }
      const medInterval = median(intervals);
      const lastSessionDate = relSessions[relSessions.length - 1].sessionDate;
      const daysSinceLast = daysBetween(lastSessionDate, referenceDate);

      if (
        (medInterval > 0 &&
          daysSinceLast > medInterval * 1.5 &&
          daysSinceLast >= 14) ||
        daysSinceLast >= 35
      ) {
        triggeredSignals.push("reduced_engagement");
        evidenceTrace.push(
          `Falling session frequency: ${daysSinceLast} days since last session (${lastSessionDate}) vs ${Math.round(medInterval)}-day median interval.`
        );
      }
    }

    // 3. Stalled Goal Progress (min 3 sessions)
    if (relSessions.length >= 3) {
      const lastThreeConf = relSessions
        .slice(-3)
        .map((s) => s.outcomeConfidence);
      const noUpwardMovement =
        lastThreeConf[1] <= lastThreeConf[0] &&
        lastThreeConf[2] <= lastThreeConf[1];
      const allLowOrMid = lastThreeConf.every((c) => c <= 3);

      if (noUpwardMovement && allLowOrMid) {
        triggeredSignals.push("stalled_progress");
        evidenceTrace.push(
          `Stalled goal progress: outcome confidence across last 3 sessions remained ${lastThreeConf.join(" → ")} / 5.`
        );
      }
    }

    if (triggeredSignals.length === 0) continue;

    // Determine Watch / Review / Priority Review escalation level (Section 2.2C)
    const prev = existingByRel.get(rel.id);
    const detectedAt = prev?.detectedAt ?? referenceDate;
    const daysPersisting = daysBetween(detectedAt, referenceDate);

    let level: WarningLevel = "watch";
    if (
      triggeredSignals.length >= 3 ||
      (triggeredSignals.length >= 2 && daysPersisting >= 56)
    ) {
      level = "priority_review";
    } else if (triggeredSignals.length >= 2) {
      level = "review";
    }

    const latestCheckIn = relCheckIns[relCheckIns.length - 1];
    const reviewedByCheckIn =
      latestCheckIn !== undefined && latestCheckIn.date >= detectedAt;
    const status: "open" | "reviewed" =
      prev?.status === "reviewed" || reviewedByCheckIn ? "reviewed" : "open";

    results.push({
      id: prev?.id ?? `warn-${rel.id}`,
      relationshipId: rel.id,
      signals: triggeredSignals,
      reason: triggeredSignals[0],
      level,
      status,
      supportingInfo: evidenceTrace.join(" "),
      evidenceTrace,
      ...(prev?.relevanceFeedback
        ? { relevanceFeedback: prev.relevanceFeedback }
        : {}),
      detectedAt,
      ...(prev?.reviewedAt
        ? { reviewedAt: prev.reviewedAt }
        : reviewedByCheckIn
          ? { reviewedAt: latestCheckIn.date }
          : {}),
    });
  }

  return results;
}

export function getWarningReasonLabel(reason: WarningReason): string {
  switch (reason) {
    case "falling_satisfaction":
      return "Declining Satisfaction";
    case "reduced_engagement":
      return "Falling Session Frequency";
    case "stalled_progress":
      return "Stalled Goal Progress";
  }
}

export function getWarningLevelLabel(level: WarningLevel): string {
  switch (level) {
    case "watch":
      return "Watch";
    case "review":
      return "Review";
    case "priority_review":
      return "Priority Review";
  }
}
