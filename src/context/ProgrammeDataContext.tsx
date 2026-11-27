import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  defaultGovernanceSettings,
  defaultOrganisation,
  defaultProgramme,
} from "@/data/defaults";
import { useDemoUser } from "@/context/DemoUserContext";
import { evaluateEarlyWarnings } from "@/lib/warningRules";
import * as store from "@/services/mvpStoreService";
import type {
  AuditEvent,
  CoachProfile,
  CoordinatorCheckIn,
  EarlyWarning,
  GovernanceSettings,
  MenteeFeedback,
  MenteeProfile,
  Organisation,
  OutcomeGoal,
  Programme,
  Relationship,
  SessionRecord,
} from "@/types";

export interface PanelCsvRowInput {
  coachName: string;
  coachEmail: string;
  specialty: string;
  externalToolUsed: string;
  menteePseudonym: string;
  cohort: string;
  isUnder18: boolean;
  startedAt: string;
  status: "active" | "inactive";
}

export interface SessionCsvRowInput {
  relationshipId: string;
  coachId: string;
  sessionDate: string;
  durationMinutes: number;
  goalIds: string[];
  progressNote: string;
  outcomeConfidence: number;
  satisfaction: number;
}

interface ProgrammeDataContextValue {
  loading: boolean;
  loadError: string | null;
  organisation: Organisation;
  programme: Programme;
  coaches: CoachProfile[];
  mentees: MenteeProfile[];
  relationships: Relationship[];
  sessions: SessionRecord[];
  /** Only populated for Coordinator views; empty array for Coach role to enforce Store 2 segregation */
  menteeFeedback: MenteeFeedback[];
  warnings: EarlyWarning[];
  checkIns: CoordinatorCheckIn[];
  governanceSettings: GovernanceSettings;
  auditLogs: AuditEvent[];

  reloadAll: () => Promise<void>;

  // Coordinator mutations (persisted to Firestore + real-time rule engine)
  updateProgrammeConfig: (
    name: string,
    reportingPeriod: string,
    goals: OutcomeGoal[]
  ) => Promise<void>;
  updateOrganisationSafeguarding: (
    updates: Partial<Organisation>
  ) => Promise<void>;
  addManualPanelEntry: (input: PanelCsvRowInput) => Promise<Relationship>;
  importPanelCsv: (rows: PanelCsvRowInput[]) => Promise<number>;
  toggleRelationshipStatus: (relationshipId: string) => Promise<void>;
  recordCheckIn: (input: {
    relationshipId: string;
    date: string;
    notes: string;
    outcome: string;
  }) => Promise<void>;
  calibrateWarning: (
    warningId: string,
    relevance: "relevant" | "not_relevant"
  ) => Promise<void>;
  updateGovernanceSettings: (
    updates: Partial<
      Pick<GovernanceSettings, "consentText" | "retentionMonthsAfterEnd">
    >
  ) => Promise<void>;
  runRetentionDeletion: () => Promise<number>;
  resetProgrammeDataset: () => Promise<void>;
  logExportAudit: (detail: string) => Promise<void>;

  // Coach mutations (persisted to Firestore Store 1 + triggers server/service rule engine)
  addSessionRecord: (
    input: Omit<SessionRecord, "id" | "createdAt">
  ) => Promise<SessionRecord>;
  importSessionsCsv: (rows: SessionCsvRowInput[]) => Promise<number>;
  resolveCoachProfileForUser: (
    email?: string,
    fullName?: string
  ) => CoachProfile | null;

  // Mentee mutations (persisted to Firestore Store 2 + triggers rule engine)
  submitMenteeFeedback: (
    input: Omit<MenteeFeedback, "id" | "submittedAt">
  ) => Promise<MenteeFeedback>;
}

const ProgrammeDataContext = createContext<
  ProgrammeDataContextValue | undefined
>(undefined);

export function ProgrammeDataProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { currentUser } = useDemoUser();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [organisation, setOrganisation] =
    useState<Organisation>(defaultOrganisation);
  const [programme, setProgramme] = useState<Programme>(defaultProgramme);
  const [coaches, setCoaches] = useState<CoachProfile[]>([]);
  const [mentees, setMentees] = useState<MenteeProfile[]>([]);
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [menteeFeedback, setMenteeFeedback] = useState<MenteeFeedback[]>([]);
  const [warnings, setWarnings] = useState<EarlyWarning[]>([]);
  const [checkIns, setCheckIns] = useState<CoordinatorCheckIn[]>([]);
  const [governanceSettings, setGovernanceSettings] =
    useState<GovernanceSettings>(defaultGovernanceSettings);
  const [auditLogs, setAuditLogs] = useState<AuditEvent[]>([]);

  const reloadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const isCoordinator = currentUser?.role === "coordinator";
      const [
        orgData,
        progData,
        govData,
        coachData,
        menteeData,
        relData,
        sessionData,
        warningData,
        checkInData,
        feedbackData,
        auditData,
      ] = await Promise.all([
        store.getOrInitOrganisation(),
        store.getOrInitProgramme(),
        store.getOrInitGovernanceSettings(),
        store.listCoaches(),
        store.listMentees(),
        store.listRelationships(),
        store.listSessions(),
        store.listWarnings(),
        store.listCheckIns(),
        // Enforce Store 2 segregation: only load participant feedback into Coordinator state
        isCoordinator ? store.listMenteeFeedback() : Promise.resolve([]),
        isCoordinator ? store.listAuditEvents() : Promise.resolve([]),
      ]);

      setOrganisation(orgData);
      setProgramme(progData);
      setGovernanceSettings(govData);
      setCoaches(coachData);
      setMentees(menteeData);
      setRelationships(relData);
      setSessions(sessionData);
      setWarnings(warningData);
      setCheckIns(checkInData);
      setMenteeFeedback(feedbackData);
      setAuditLogs(auditData);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Unable to load programme records from Firestore."
      );
    } finally {
      setLoading(false);
    }
  }, [currentUser?.role]);

  useEffect(() => {
    void reloadAll();
  }, [reloadAll]);

  const recomputeWarnings = useCallback(
    async (params: {
      rels?: Relationship[];
      sess?: SessionRecord[];
      fb?: MenteeFeedback[];
      chks?: CoordinatorCheckIn[];
      prevWarns?: EarlyWarning[];
    }) => {
      const rels = params.rels ?? relationships;
      const sess = params.sess ?? sessions;
      // Always evaluate against authoritative Store 2 feedback records
      const fb =
        params.fb ??
        (currentUser?.role === "coordinator"
          ? menteeFeedback
          : await store.listMenteeFeedback());
      const chks = params.chks ?? checkIns;
      const prevWarns = params.prevWarns ?? warnings;

      const nextWarnings = evaluateEarlyWarnings({
        relationships: rels,
        sessions: sess,
        menteeFeedback: fb,
        existingWarnings: prevWarns,
        checkIns: chks,
      });

      await store.syncWarningsInStore(nextWarnings, prevWarns);
      setWarnings(nextWarnings);
      return nextWarnings;
    },
    [
      relationships,
      sessions,
      menteeFeedback,
      checkIns,
      warnings,
      currentUser?.role,
    ]
  );

  const recordAudit = useCallback(
    async (
      action: string,
      targetEntity: string,
      targetId: string,
      detail: string,
      overrideRole?: AuditEvent["actorRole"],
      overrideName?: string
    ) => {
      const evt = await store.appendAuditEvent({
        actorName: overrideName ?? currentUser?.fullName ?? "System",
        actorRole: overrideRole ?? currentUser?.role ?? "system",
        action,
        targetEntity,
        targetId,
        detail,
      });
      if (currentUser?.role === "coordinator") {
        setAuditLogs((prev) => [evt, ...prev]);
      }
    },
    [currentUser]
  );

  const updateProgrammeConfig = async (
    name: string,
    reportingPeriod: string,
    goals: OutcomeGoal[]
  ) => {
    const next: Programme = {
      ...programme,
      name: name.trim() || programme.name,
      reportingPeriod: reportingPeriod.trim() || programme.reportingPeriod,
      outcomeGoals: goals,
    };
    await store.saveProgramme(next);
    setProgramme(next);
    await recordAudit(
      "update_programme_framework",
      "programme",
      next.id,
      `Updated programme "${next.name}" with ${goals.length} outcome goal(s).`
    );
  };

  const updateOrganisationSafeguarding = async (
    updates: Partial<Organisation>
  ) => {
    const next: Organisation = { ...organisation, ...updates };
    await store.saveOrganisation(next);
    setOrganisation(next);
    await recordAudit(
      "update_safeguarding_config",
      "organisation",
      next.id,
      `Updated safeguarding configuration for ${next.name}.`
    );
  };

  const upsertPanelRows = async (
    rows: PanelCsvRowInput[]
  ): Promise<{
    nextCoaches: CoachProfile[];
    nextMentees: MenteeProfile[];
    nextRels: Relationship[];
    createdRels: Relationship[];
  }> => {
    const nextCoaches = [...coaches];
    const nextMentees = [...mentees];
    const nextRels = [...relationships];
    const createdRels: Relationship[] = [];
    const now = new Date().toISOString();

    for (const row of rows) {
      const normEmail = row.coachEmail.trim().toLowerCase();
      let coach = nextCoaches.find(
        (c) => c.email.toLowerCase() === normEmail
      );
      if (!coach) {
        coach = {
          id: `coach-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: row.coachName.trim(),
          email: normEmail,
          specialty: row.specialty.trim() || "General Mentoring",
          externalToolUsed: row.externalToolUsed.trim() || "Own Notes",
          createdAt: now,
        };
        await store.saveCoach(coach);
        nextCoaches.push(coach);
      }

      const normPseudo = row.menteePseudonym.trim();
      let mentee = nextMentees.find(
        (m) => m.identifier.toLowerCase() === normPseudo.toLowerCase()
      );
      if (!mentee) {
        mentee = {
          id: `mentee-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          identifier: normPseudo,
          cohort: row.cohort.trim() || "2026/27 Cohort",
          isUnder18: row.isUnder18,
          createdAt: now,
        };
        await store.saveMentee(mentee);
        nextMentees.push(mentee);
      }

      const existingRel = nextRels.find(
        (r) => r.coachId === coach!.id && r.menteeId === mentee!.id
      );
      if (!existingRel) {
        const rel: Relationship = {
          id: `rel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          coachId: coach.id,
          menteeId: mentee.id,
          status: row.status,
          startedAt: row.startedAt || now.slice(0, 10),
        };
        await store.saveRelationship(rel);
        nextRels.push(rel);
        createdRels.push(rel);
      }
    }

    setCoaches(nextCoaches);
    setMentees(nextMentees);
    setRelationships(nextRels);

    return { nextCoaches, nextMentees, nextRels, createdRels };
  };

  const addManualPanelEntry = async (input: PanelCsvRowInput) => {
    const { createdRels, nextRels } = await upsertPanelRows([input]);
    const rel =
      createdRels[0] ??
      nextRels[nextRels.length - 1];
    await recordAudit(
      "create_relationship",
      "relationship",
      rel.id,
      `Added relationship for ${input.coachName} & ${input.menteePseudonym}.`
    );
    await recomputeWarnings({ rels: nextRels });
    return rel;
  };

  const importPanelCsv = async (rows: PanelCsvRowInput[]) => {
    const { createdRels, nextRels } = await upsertPanelRows(rows);
    await recordAudit(
      "csv_import_panel",
      "relationship",
      "batch",
      `Imported ${rows.length} CSV panel row(s); created ${createdRels.length} new relationship(s).`
    );
    await recomputeWarnings({ rels: nextRels });
    return createdRels.length;
  };

  const toggleRelationshipStatus = async (relationshipId: string) => {
    const target = relationships.find((r) => r.id === relationshipId);
    if (!target) return;
    const updated: Relationship = {
      ...target,
      status: target.status === "active" ? "inactive" : "active",
    };
    await store.saveRelationship(updated);
    const nextRels = relationships.map((r) =>
      r.id === relationshipId ? updated : r
    );
    setRelationships(nextRels);
    await recordAudit(
      "update_relationship_status",
      "relationship",
      relationshipId,
      `Changed status to ${updated.status}.`
    );
    await recomputeWarnings({ rels: nextRels });
  };

  const addSessionRecord = async (
    input: Omit<SessionRecord, "id" | "createdAt">
  ) => {
    const newRecord: SessionRecord = {
      ...input,
      id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    await store.saveSession(newRecord);
    const nextSessions = [...sessions, newRecord];
    setSessions(nextSessions);
    await recordAudit(
      "create_session",
      "session",
      newRecord.id,
      `Logged session for relationship ${newRecord.relationshipId} (${newRecord.sessionDate}).`
    );
    await recomputeWarnings({ sess: nextSessions });
    return newRecord;
  };

  const importSessionsCsv = async (rows: SessionCsvRowInput[]) => {
    const now = new Date().toISOString();
    const newRecords: SessionRecord[] = rows.map((r, idx) => ({
      id: `sess-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      relationshipId: r.relationshipId,
      coachId: r.coachId,
      sessionDate: r.sessionDate,
      durationMinutes: r.durationMinutes,
      goalIds: r.goalIds,
      progressNote: r.progressNote,
      outcomeConfidence: r.outcomeConfidence,
      satisfaction: r.satisfaction,
      source: "csv_import",
      createdAt: now,
    }));

    await store.saveSessionsBatch(newRecords);
    const nextSessions = [...sessions, ...newRecords];
    setSessions(nextSessions);
    await recordAudit(
      "csv_import_sessions",
      "session",
      "batch",
      `Imported ${newRecords.length} session record(s) via CSV.`
    );
    await recomputeWarnings({ sess: nextSessions });
    return newRecords.length;
  };

  const submitMenteeFeedback = async (
    input: Omit<MenteeFeedback, "id" | "submittedAt">
  ) => {
    const newFeedback: MenteeFeedback = {
      ...input,
      id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      submittedAt: new Date().toISOString().slice(0, 10),
    };
    await store.saveMenteeFeedback(newFeedback);
    const allFeedback = await store.listMenteeFeedback();
    if (currentUser?.role === "coordinator") {
      setMenteeFeedback(allFeedback);
    }
    await recordAudit(
      "submit_participant_feedback",
      "mentee_feedback",
      newFeedback.id,
      `Participant submitted Instrument v0.1 feedback for relationship ${newFeedback.relationshipId}.`,
      "participant",
      "Participant (Pseudonymised)"
    );
    await recomputeWarnings({ fb: allFeedback });
    return newFeedback;
  };

  const recordCheckIn = async (input: {
    relationshipId: string;
    date: string;
    notes: string;
    outcome: string;
  }) => {
    const newCheckIn: CoordinatorCheckIn = {
      id: `chk-${Date.now()}`,
      ...input,
      createdAt: new Date().toISOString(),
    };
    await store.saveCheckIn(newCheckIn);
    const nextCheckIns = [...checkIns, newCheckIn];
    setCheckIns(nextCheckIns);
    await recordAudit(
      "record_coordinator_checkin",
      "checkin",
      newCheckIn.id,
      `Recorded supportive check-in for relationship ${input.relationshipId}.`
    );
    await recomputeWarnings({ chks: nextCheckIns });
  };

  const calibrateWarning = async (
    warningId: string,
    relevance: "relevant" | "not_relevant"
  ) => {
    await store.updateWarningCalibration(warningId, relevance);
    const nextWarnings = warnings.map((w) =>
      w.id === warningId
        ? {
            ...w,
            relevanceFeedback: relevance,
            status: "reviewed" as const,
            reviewedAt: new Date().toISOString().slice(0, 10),
          }
        : w
    );
    setWarnings(nextWarnings);
    await recordAudit(
      "calibrate_early_warning",
      "warning",
      warningId,
      `Marked advisory warning as "${relevance}".`
    );
  };

  const updateGovernanceSettings = async (
    updates: Partial<
      Pick<GovernanceSettings, "consentText" | "retentionMonthsAfterEnd">
    >
  ) => {
    const next: GovernanceSettings = {
      ...governanceSettings,
      ...updates,
    };
    await store.saveGovernanceSettings(next);
    setGovernanceSettings(next);
    await recordAudit(
      "update_governance_settings",
      "governance",
      next.id,
      `Updated consent text and retention policy (${next.retentionMonthsAfterEnd} months).`
    );
  };

  const runRetentionDeletion = async () => {
    const inactiveIds = new Set(
      relationships.filter((r) => r.status === "inactive").map((r) => r.id)
    );
    if (inactiveIds.size === 0) {
      return 0;
    }

    const sessIds = sessions
      .filter((s) => inactiveIds.has(s.relationshipId))
      .map((s) => s.id);
    const fbIds = menteeFeedback
      .filter((f) => inactiveIds.has(f.relationshipId))
      .map((f) => f.id);
    const warnIds = warnings
      .filter((w) => inactiveIds.has(w.relationshipId))
      .map((w) => w.id);
    const chkIds = checkIns
      .filter((c) => inactiveIds.has(c.relationshipId))
      .map((c) => c.id);

    await store.deleteInactiveRelationshipsAndRecords({
      inactiveRelationshipIds: Array.from(inactiveIds),
      sessionIdsToDelete: sessIds,
      feedbackIdsToDelete: fbIds,
      warningIdsToDelete: warnIds,
      checkInIdsToDelete: chkIds,
    });

    const totalRemoved = inactiveIds.size + sessIds.length + fbIds.length;
    const nextGov: GovernanceSettings = {
      ...governanceSettings,
      lastDeletionAt: new Date().toISOString(),
      deletedRecordCount: governanceSettings.deletedRecordCount + totalRemoved,
    };
    await store.saveGovernanceSettings(nextGov);

    setGovernanceSettings(nextGov);
    setRelationships((prev) => prev.filter((r) => !inactiveIds.has(r.id)));
    setSessions((prev) => prev.filter((s) => !inactiveIds.has(s.relationshipId)));
    setMenteeFeedback((prev) =>
      prev.filter((f) => !inactiveIds.has(f.relationshipId))
    );
    setWarnings((prev) => prev.filter((w) => !inactiveIds.has(w.relationshipId)));
    setCheckIns((prev) => prev.filter((c) => !inactiveIds.has(c.relationshipId)));

    await recordAudit(
      "run_retention_deletion",
      "governance",
      "retention_cleanup",
      `Deleted ${totalRemoved} inactive relationship/session/feedback record(s) under retention policy.`
    );

    return totalRemoved;
  };

  const resetProgrammeDataset = async () => {
    await store.resetAllOperationalData();
    setCoaches([]);
    setMentees([]);
    setRelationships([]);
    setSessions([]);
    setMenteeFeedback([]);
    setWarnings([]);
    setCheckIns([]);
    await recordAudit(
      "reset_programme_data",
      "programme",
      programme.id,
      "Cleared all operational panel, session, feedback, and warning records."
    );
  };

  const logExportAudit = async (detail: string) => {
    await recordAudit("export_report", "report", programme.id, detail);
  };

  const resolveCoachProfileForUser = useCallback(
    (email?: string, fullName?: string) => {
      if (coaches.length === 0) return null;
      if (email) {
        const byEmail = coaches.find(
          (c) => c.email.toLowerCase() === email.trim().toLowerCase()
        );
        if (byEmail) return byEmail;
      }
      if (fullName) {
        const byName = coaches.find(
          (c) => c.name.toLowerCase() === fullName.trim().toLowerCase()
        );
        if (byName) return byName;
      }
      return null;
    },
    [coaches]
  );

  const value = useMemo<ProgrammeDataContextValue>(
    () => ({
      loading,
      loadError,
      organisation,
      programme,
      coaches,
      mentees,
      relationships,
      sessions,
      menteeFeedback,
      warnings,
      checkIns,
      governanceSettings,
      auditLogs,
      reloadAll,
      updateProgrammeConfig,
      updateOrganisationSafeguarding,
      addManualPanelEntry,
      importPanelCsv,
      toggleRelationshipStatus,
      recordCheckIn,
      calibrateWarning,
      updateGovernanceSettings,
      runRetentionDeletion,
      resetProgrammeDataset,
      logExportAudit,
      addSessionRecord,
      importSessionsCsv,
      resolveCoachProfileForUser,
      submitMenteeFeedback,
    }),
    [
      loading,
      loadError,
      organisation,
      programme,
      coaches,
      mentees,
      relationships,
      sessions,
      menteeFeedback,
      warnings,
      checkIns,
      governanceSettings,
      auditLogs,
      reloadAll,
      resolveCoachProfileForUser,
    ]
  );

  return (
    <ProgrammeDataContext.Provider value={value}>
      {children}
    </ProgrammeDataContext.Provider>
  );
}

export function useProgrammeData() {
  const ctx = useContext(ProgrammeDataContext);
  if (!ctx) {
    throw new Error(
      "useProgrammeData must be used within ProgrammeDataProvider"
    );
  }
  return ctx;
}
