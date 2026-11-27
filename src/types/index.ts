export type UserRole = "coordinator" | "coach";

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface StoredUserRecord extends User {
  passwordHash?: string;
  passwordSalt?: string;
}

export interface Organisation {
  id: string;
  name: string;
  type: "University" | "Charity" | "Corporate";
  safeguardingLeadName: string;
  safeguardingLeadEmail: string;
  safeguardingPhone: string;
  safeguardingPolicyConfirmed: boolean;
}

export interface OutcomeGoal {
  id: string;
  title: string;
  description?: string;
}

export interface Programme {
  id: string;
  organisationId: string;
  name: string;
  reportingPeriod: string;
  outcomeGoals: OutcomeGoal[];
}

export interface CoachProfile {
  id: string;
  name: string;
  email: string;
  specialty: string;
  externalToolUsed: string;
  createdAt: string;
}

export interface MenteeProfile {
  id: string;
  identifier: string; // Pseudonymised identifier (e.g. "M-101")
  cohort: string;
  isUnder18: boolean;
  createdAt: string;
}

export interface Relationship {
  id: string;
  coachId: string;
  menteeId: string;
  status: "active" | "inactive";
  startedAt: string;
}

export interface SessionRecord {
  id: string;
  relationshipId: string;
  coachId: string;
  sessionDate: string;
  durationMinutes: number;
  goalIds: string[];
  goalProgressRatings?: Record<string, number>;
  progressNote: string;
  satisfaction: number; // Coach-recorded session proxy (1-5)
  outcomeConfidence: number; // 1-5
  source: "manual" | "csv_import";
  completionSeconds?: number;
  createdAt: string;
}

export interface InstrumentScores {
  listening: number; // Item 1: I felt listened to and respected
  empowerment: number; // Item 2: I was supported to make my own choices
  authenticity: number; // Item 3: I could be open and trusted my mentor/coach
  directionFocus: number; // Item 4: Sessions stayed focused on what I want to achieve
  goalProgress: number; // Item 5: I have made progress on my goal since we started
  outcomeConfidence: number; // Item 6: I feel more confident I can achieve my goal
  overallSatisfaction: number; // Item 7: Overall, I am satisfied with this relationship
}

export interface MenteeFeedback {
  id: string;
  relationshipId: string;
  instrumentVersion: "v0.1";
  scores: InstrumentScores;
  compositeScore: number;
  // Convenience top-level fields kept for clean aggregation
  satisfaction: number;
  outcomeConfidence: number;
  optionalComment?: string;
  submittedAt: string;
}

export type WarningReason =
  | "falling_satisfaction"
  | "reduced_engagement"
  | "stalled_progress";

export type WarningLevel = "watch" | "review" | "priority_review";

export interface EarlyWarning {
  id: string;
  relationshipId: string;
  signals: WarningReason[];
  reason: WarningReason; // Primary signal for quick filtering
  level: WarningLevel;
  status: "open" | "reviewed";
  supportingInfo: string;
  evidenceTrace: string[];
  relevanceFeedback?: "relevant" | "not_relevant";
  detectedAt: string;
  reviewedAt?: string;
}

export interface CoordinatorCheckIn {
  id: string;
  relationshipId: string;
  date: string;
  notes: string;
  outcome: string;
  createdAt: string;
}

export interface GovernanceSettings {
  id: string;
  consentTitle: string;
  consentText: string;
  retentionMonthsAfterEnd: number;
  lastDeletionAt: string | null;
  deletedRecordCount: number;
}

export interface AuditEvent {
  id: string;
  actorName: string;
  actorRole: UserRole | "participant" | "system";
  action: string;
  targetEntity: string;
  targetId: string;
  detail: string;
  timestamp: string;
}
