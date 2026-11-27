import type { GovernanceSettings, Organisation, Programme } from "@/types";

export const defaultOrganisation: Organisation = {
  id: "org-default",
  name: "Commissioning Organisation",
  type: "University",
  safeguardingLeadName: "",
  safeguardingLeadEmail: "",
  safeguardingPhone: "",
  safeguardingPolicyConfirmed: false,
};

export const defaultProgramme: Programme = {
  id: "prog-default",
  organisationId: "org-default",
  name: "Mentoring Programme 2026/27",
  reportingPeriod: "Current Reporting Cycle",
  outcomeGoals: [
    {
      id: "goal-default-1",
      title: "Career Readiness",
      description: "Clarifying pathways, applications and next steps.",
    },
    {
      id: "goal-default-2",
      title: "Communication Skills",
      description: "Building confidence in professional communication.",
    },
    {
      id: "goal-default-3",
      title: "Interview Confidence",
      description: "Preparing structured examples and interview practice.",
    },
    {
      id: "goal-default-4",
      title: "Personal Development",
      description: "Goal setting, reflection and self-efficacy.",
    },
  ],
};

export const defaultGovernanceSettings: GovernanceSettings = {
  id: "gov-default",
  consentTitle: "Participant Information & Feedback Consent",
  consentText:
    "Your feedback is collected independently from your mentor/coach to help the programme team monitor mentoring quality and support relationships. Individual responses are stored separately from coach notes, are never shown to your mentor/coach, and are reported to boards only in anonymised, aggregated form.",
  retentionMonthsAfterEnd: 24,
  lastDeletionAt: null,
  deletedRecordCount: 0,
};
