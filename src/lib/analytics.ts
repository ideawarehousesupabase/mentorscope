import type {
  CoachProfile,
  CoordinatorCheckIn,
  EarlyWarning,
  InstrumentScores,
  MenteeFeedback,
  OutcomeGoal,
  Relationship,
  SessionRecord,
} from "@/types";
import { getWarningLevelLabel, getWarningReasonLabel } from "@/lib/warningRules";

export interface TrendPoint {
  period: string;
  satisfaction: number;
  outcomeConfidence: number;
  sessions: number;
  feedbackResponses: number;
}

export interface GoalProgressSummary {
  goalId: string;
  goalTitle: string;
  sessionsCount: number;
  avgConfidence: number;
  sharePercent: number;
}

export interface InstrumentDimensionSummary {
  key: keyof InstrumentScores;
  label: string;
  mean: number;
  count: number;
}

export const INSTRUMENT_DIMENSIONS: Array<{
  key: keyof InstrumentScores;
  label: string;
}> = [
  { key: "listening", label: "Listening & acceptance" },
  { key: "empowerment", label: "Empowerment & development" },
  { key: "authenticity", label: "Authenticity & trust" },
  { key: "directionFocus", label: "Session focus" },
  { key: "goalProgress", label: "Goal progress" },
  { key: "outcomeConfidence", label: "Outcome confidence" },
  { key: "overallSatisfaction", label: "Overall satisfaction" },
];

export function calculateDashboardMetrics(params: {
  relationships: Relationship[];
  coaches: CoachProfile[];
  sessions: SessionRecord[];
  menteeFeedback: MenteeFeedback[];
  warnings: EarlyWarning[];
  periodFilter: "all" | "30d" | "90d";
  referenceDate?: string;
}) {
  const {
    relationships,
    coaches,
    sessions,
    menteeFeedback,
    warnings,
    periodFilter,
    referenceDate = new Date().toISOString().slice(0, 10),
  } = params;

  const refTime = new Date(referenceDate).getTime();
  const inPeriod = (dateStr: string) => {
    if (periodFilter === "all") return true;
    const days = periodFilter === "30d" ? 30 : 90;
    const diff = (refTime - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24);
    return diff >= 0 && diff <= days;
  };

  const activeRelationships = relationships.filter(
    (r) => r.status === "active"
  ).length;

  const periodSessions = sessions.filter((s) => inPeriod(s.sessionDate));
  const periodFeedback = menteeFeedback.filter((f) => inPeriod(f.submittedAt));

  // Satisfaction comes primarily from independent participant-direct Store 2
  const satValues = periodFeedback.map((f) => f.satisfaction);
  const hasDirectSatisfaction = satValues.length > 0;
  const fallbackProxySat = periodSessions.map((s) => s.satisfaction);

  const effectiveSat = hasDirectSatisfaction ? satValues : fallbackProxySat;
  const avgSatisfaction =
    effectiveSat.length > 0
      ? Number(
          (
            effectiveSat.reduce((a, b) => a + b, 0) / effectiveSat.length
          ).toFixed(2)
        )
      : 0;

  // Outcome Confidence & Outcome-Confidence Change (first to latest)
  const sortedFeedback = [...periodFeedback].sort((a, b) =>
    a.submittedAt.localeCompare(b.submittedAt)
  );
  const confSource =
    sortedFeedback.length > 0
      ? sortedFeedback.map((f) => f.outcomeConfidence)
      : [...periodSessions]
          .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate))
          .map((s) => s.outcomeConfidence);

  const avgOutcomeConfidence =
    confSource.length > 0
      ? Number(
          (confSource.reduce((a, b) => a + b, 0) / confSource.length).toFixed(2)
        )
      : 0;

  // Compute average first-to-latest confidence delta per relationship
  const relDeltas: number[] = [];
  for (const rel of relationships) {
    const relFb = menteeFeedback
      .filter((f) => f.relationshipId === rel.id)
      .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
    if (relFb.length >= 2) {
      relDeltas.push(
        relFb[relFb.length - 1].outcomeConfidence - relFb[0].outcomeConfidence
      );
    } else {
      const relSess = sessions
        .filter((s) => s.relationshipId === rel.id)
        .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate));
      if (relSess.length >= 2) {
        relDeltas.push(
          relSess[relSess.length - 1].outcomeConfidence -
            relSess[0].outcomeConfidence
        );
      }
    }
  }
  const outcomeConfidenceDelta =
    relDeltas.length > 0
      ? Number(
          (relDeltas.reduce((a, b) => a + b, 0) / relDeltas.length).toFixed(2)
        )
      : 0;

  // Participation & MVP KPIs (Business Plan Section 3.8)
  const activeCoachIds30d = new Set(
    sessions
      .filter((s) => {
        const diff =
          (refTime - new Date(s.sessionDate).getTime()) / (1000 * 60 * 60 * 24);
        return diff >= 0 && diff <= 30;
      })
      .map((s) => s.coachId)
  );
  const practitionerLoggingRate =
    coaches.length > 0
      ? Math.round((activeCoachIds30d.size / coaches.length) * 100)
      : 0;

  const relationshipsWithFeedback = new Set(
    menteeFeedback.map((f) => f.relationshipId)
  );
  const participantResponseRate =
    relationships.length > 0
      ? Math.round((relationshipsWithFeedback.size / relationships.length) * 100)
      : 0;

  const openWarningsCount = warnings.filter((w) => w.status === "open").length;
  const flaggedRelationshipsCount = new Set(
    warnings.map((w) => w.relationshipId)
  ).size;

  return {
    activeRelationships,
    sessionsInPeriod: periodSessions.length,
    totalSessions: sessions.length,
    feedbackCount: periodFeedback.length,
    hasDirectSatisfaction,
    avgSatisfaction,
    avgOutcomeConfidence,
    outcomeConfidenceDelta,
    practitionerLoggingRate,
    participantResponseRate,
    flaggedRelationshipsCount,
    openWarningsCount,
  };
}

export function calculateInstrumentDimensions(
  menteeFeedback: MenteeFeedback[]
): InstrumentDimensionSummary[] {
  return INSTRUMENT_DIMENSIONS.map((dim) => {
    const vals = menteeFeedback
      .map((f) => f.scores?.[dim.key])
      .filter((v): v is number => typeof v === "number");
    const mean =
      vals.length > 0
        ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2))
        : 0;
    return {
      key: dim.key,
      label: dim.label,
      mean,
      count: vals.length,
    };
  });
}

export function calculateMonthlyTrends(params: {
  sessions: SessionRecord[];
  menteeFeedback: MenteeFeedback[];
}): TrendPoint[] {
  const { sessions, menteeFeedback } = params;

  const monthMap = new Map<
    string,
    {
      satSum: number;
      satCount: number;
      confSum: number;
      confCount: number;
      sessions: number;
      feedbackResponses: number;
    }
  >();

  const getMonthKey = (iso: string) => iso.slice(0, 7);

  for (const s of sessions) {
    const key = getMonthKey(s.sessionDate);
    const entry = monthMap.get(key) ?? {
      satSum: 0,
      satCount: 0,
      confSum: 0,
      confCount: 0,
      sessions: 0,
      feedbackResponses: 0,
    };
    entry.sessions += 1;
    monthMap.set(key, entry);
  }

  for (const f of menteeFeedback) {
    const key = getMonthKey(f.submittedAt);
    const entry = monthMap.get(key) ?? {
      satSum: 0,
      satCount: 0,
      confSum: 0,
      confCount: 0,
      sessions: 0,
      feedbackResponses: 0,
    };
    entry.satSum += f.satisfaction;
    entry.satCount += 1;
    entry.confSum += f.outcomeConfidence;
    entry.confCount += 1;
    entry.feedbackResponses += 1;
    monthMap.set(key, entry);
  }

  // Fallback to session ratings if a month has sessions but no participant feedback yet
  for (const s of sessions) {
    const key = getMonthKey(s.sessionDate);
    const entry = monthMap.get(key)!;
    if (entry.feedbackResponses === 0) {
      entry.satSum += s.satisfaction;
      entry.satCount += 1;
      entry.confSum += s.outcomeConfidence;
      entry.confCount += 1;
    }
  }

  return Array.from(monthMap.keys())
    .sort()
    .map((key) => {
      const entry = monthMap.get(key)!;
      const [year, month] = key.split("-");
      const label = new Date(
        Number(year),
        Number(month) - 1,
        1
      ).toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
      return {
        period: label,
        satisfaction:
          entry.satCount > 0
            ? Number((entry.satSum / entry.satCount).toFixed(2))
            : 0,
        outcomeConfidence:
          entry.confCount > 0
            ? Number((entry.confSum / entry.confCount).toFixed(2))
            : 0,
        sessions: entry.sessions,
        feedbackResponses: entry.feedbackResponses,
      };
    });
}

export function calculateGoalProgress(params: {
  goals: OutcomeGoal[];
  sessions: SessionRecord[];
}): GoalProgressSummary[] {
  const { goals, sessions } = params;
  const totalSessions = sessions.length || 1;

  return goals.map((goal) => {
    const matching = sessions.filter((s) => s.goalIds.includes(goal.id));
    const avgConfidence =
      matching.length > 0
        ? Number(
            (
              matching.reduce((sum, s) => sum + s.outcomeConfidence, 0) /
              matching.length
            ).toFixed(2)
          )
        : 0;
    return {
      goalId: goal.id,
      goalTitle: goal.title,
      sessionsCount: matching.length,
      avgConfidence,
      sharePercent:
        sessions.length > 0
          ? Math.round((matching.length / totalSessions) * 100)
          : 0,
    };
  });
}

/**
 * Deterministic Coordinator Pre-Review Summary (Business Plan Element E & Wireframe Fig. 4).
 * Generated strictly by rules—never uses AI.
 */
export function buildCoordinatorPreReviewSummary(params: {
  sessions: SessionRecord[];
  menteeFeedback: MenteeFeedback[];
  warnings: EarlyWarning[];
  checkIns: CoordinatorCheckIn[];
}): string[] {
  const { sessions, menteeFeedback, warnings, checkIns } = params;
  const bullets: string[] = [];

  if (sessions.length === 0 && menteeFeedback.length === 0) {
    return ["No session records or participant feedback logged yet."];
  }

  if (sessions.length > 0) {
    const sorted = [...sessions].sort((a, b) =>
      a.sessionDate.localeCompare(b.sessionDate)
    );
    const lastDate = sorted[sorted.length - 1].sessionDate;
    const days = Math.round(
      Math.abs(Date.now() - new Date(lastDate).getTime()) /
        (1000 * 60 * 60 * 24)
    );
    bullets.push(
      `${sessions.length} session(s) recorded; latest session on ${lastDate} (${days} day(s) ago).`
    );

    if (sorted.length >= 2) {
      const confDelta =
        sorted[sorted.length - 1].outcomeConfidence -
        sorted[0].outcomeConfidence;
      const sign = confDelta > 0 ? "+" : "";
      bullets.push(
        `Coach-logged outcome confidence moved from ${sorted[0].outcomeConfidence}/5 to ${sorted[sorted.length - 1].outcomeConfidence}/5 (${sign}${confDelta}).`
      );
    }
  }

  if (menteeFeedback.length < 3) {
    bullets.push(
      `Participant-direct responses: ${menteeFeedback.length} recorded (individual averages suppressed below 3 responses).`
    );
  } else {
    const sortedFb = [...menteeFeedback].sort((a, b) =>
      a.submittedAt.localeCompare(b.submittedAt)
    );
    const meanSat =
      sortedFb.reduce((sum, f) => sum + f.satisfaction, 0) / sortedFb.length;
    const latestSat = sortedFb[sortedFb.length - 1].satisfaction;
    bullets.push(
      `Participant-direct satisfaction mean: ${meanSat.toFixed(2)}/5 across ${sortedFb.length} responses (latest: ${latestSat}/5).`
    );
  }

  if (warnings.length > 0) {
    const w = warnings[0];
    bullets.push(
      `Active advisory flag (${getWarningLevelLabel(w.level)}): ${w.signals.map(getWarningReasonLabel).join(" + ")}.`
    );
  } else {
    bullets.push("No advisory flags currently active.");
  }

  if (checkIns.length > 0) {
    const latest = [...checkIns].sort((a, b) => a.date.localeCompare(b.date))[
      checkIns.length - 1
    ];
    bullets.push(
      `${checkIns.length} supportive check-in(s) recorded (latest on ${latest.date}: "${latest.outcome}").`
    );
  } else if (warnings.length > 0) {
    bullets.push("Suggested next step: record a supportive coordinator check-in.");
  }

  return bullets;
}
