import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  defaultGovernanceSettings,
  defaultOrganisation,
  defaultProgramme,
} from "@/data/defaults";
import type {
  AuditEvent,
  CoachProfile,
  CoordinatorCheckIn,
  EarlyWarning,
  GovernanceSettings,
  MenteeFeedback,
  MenteeProfile,
  Organisation,
  Programme,
  Relationship,
  SessionRecord,
} from "@/types";

/**
 * Segregated Firestore collection names (Business Plan Section 2.9):
 * - Config & Audit Store: organisations, programmes, governance, audit_logs
 * - Store 1 (Coach-readable & operational): coaches, mentees, relationships, sessions, warnings, checkins
 * - Store 2 (Participant-direct segregated): mentee_feedback
 */
const COLLECTIONS = {
  organisations: "mvp_organisations",
  programmes: "mvp_programmes",
  governance: "mvp_governance",
  auditLogs: "mvp_audit_logs",
  coaches: "mvp_coaches",
  mentees: "mvp_mentees",
  relationships: "mvp_relationships",
  sessions: "mvp_sessions",
  warnings: "mvp_warnings",
  checkIns: "mvp_checkins",
  menteeFeedback: "mvp_mentee_feedback",
} as const;

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      clean[k] = v;
    }
  }
  return clean as T;
}

export async function getOrInitOrganisation(): Promise<Organisation> {
  const ref = doc(db, COLLECTIONS.organisations, defaultOrganisation.id);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, defaultOrganisation);
    return defaultOrganisation;
  }
  return snap.data() as Organisation;
}

export async function saveOrganisation(org: Organisation): Promise<void> {
  const ref = doc(db, COLLECTIONS.organisations, org.id);
  await setDoc(ref, stripUndefined(org as unknown as Record<string, unknown>));
}

export async function getOrInitProgramme(): Promise<Programme> {
  const ref = doc(db, COLLECTIONS.programmes, defaultProgramme.id);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, defaultProgramme);
    return defaultProgramme;
  }
  return snap.data() as Programme;
}

export async function saveProgramme(programme: Programme): Promise<void> {
  const ref = doc(db, COLLECTIONS.programmes, programme.id);
  await setDoc(
    ref,
    stripUndefined(programme as unknown as Record<string, unknown>)
  );
}

export async function getOrInitGovernanceSettings(): Promise<GovernanceSettings> {
  const ref = doc(db, COLLECTIONS.governance, defaultGovernanceSettings.id);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, defaultGovernanceSettings);
    return defaultGovernanceSettings;
  }
  return snap.data() as GovernanceSettings;
}

export async function saveGovernanceSettings(
  settings: GovernanceSettings
): Promise<void> {
  const ref = doc(db, COLLECTIONS.governance, settings.id);
  await setDoc(
    ref,
    stripUndefined(settings as unknown as Record<string, unknown>)
  );
}

export async function appendAuditEvent(
  event: Omit<AuditEvent, "id" | "timestamp">
): Promise<AuditEvent> {
  const ref = doc(collection(db, COLLECTIONS.auditLogs));
  const fullEvent: AuditEvent = {
    id: ref.id,
    ...event,
    timestamp: new Date().toISOString(),
  };
  await setDoc(
    ref,
    stripUndefined(fullEvent as unknown as Record<string, unknown>)
  );
  return fullEvent;
}

export async function listAuditEvents(): Promise<AuditEvent[]> {
  const q = query(
    collection(db, COLLECTIONS.auditLogs),
    orderBy("timestamp", "desc")
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as AuditEvent);
}

// --- Store 1 CRUD ---

export async function listCoaches(): Promise<CoachProfile[]> {
  const snap = await getDocs(collection(db, COLLECTIONS.coaches));
  return snap.docs.map((d) => d.data() as CoachProfile);
}

export async function saveCoach(coach: CoachProfile): Promise<void> {
  await setDoc(
    doc(db, COLLECTIONS.coaches, coach.id),
    stripUndefined(coach as unknown as Record<string, unknown>)
  );
}

export async function listMentees(): Promise<MenteeProfile[]> {
  const snap = await getDocs(collection(db, COLLECTIONS.mentees));
  return snap.docs.map((d) => d.data() as MenteeProfile);
}

export async function saveMentee(mentee: MenteeProfile): Promise<void> {
  await setDoc(
    doc(db, COLLECTIONS.mentees, mentee.id),
    stripUndefined(mentee as unknown as Record<string, unknown>)
  );
}

export async function listRelationships(): Promise<Relationship[]> {
  const snap = await getDocs(collection(db, COLLECTIONS.relationships));
  return snap.docs.map((d) => d.data() as Relationship);
}

export async function saveRelationship(rel: Relationship): Promise<void> {
  await setDoc(
    doc(db, COLLECTIONS.relationships, rel.id),
    stripUndefined(rel as unknown as Record<string, unknown>)
  );
}

export async function listSessions(coachId?: string): Promise<SessionRecord[]> {
  const base = collection(db, COLLECTIONS.sessions);
  const q = coachId ? query(base, where("coachId", "==", coachId)) : base;
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as SessionRecord);
}

export async function saveSession(session: SessionRecord): Promise<void> {
  await setDoc(
    doc(db, COLLECTIONS.sessions, session.id),
    stripUndefined(session as unknown as Record<string, unknown>)
  );
}

export async function saveSessionsBatch(
  sessions: SessionRecord[]
): Promise<void> {
  const batch = writeBatch(db);
  for (const s of sessions) {
    batch.set(
      doc(db, COLLECTIONS.sessions, s.id),
      stripUndefined(s as unknown as Record<string, unknown>)
    );
  }
  await batch.commit();
}

export async function listWarnings(): Promise<EarlyWarning[]> {
  const snap = await getDocs(collection(db, COLLECTIONS.warnings));
  return snap.docs.map((d) => d.data() as EarlyWarning);
}

export async function syncWarningsInStore(
  nextWarnings: EarlyWarning[],
  previousWarnings: EarlyWarning[]
): Promise<void> {
  const batch = writeBatch(db);
  const nextIds = new Set(nextWarnings.map((w) => w.id));

  for (const oldW of previousWarnings) {
    if (!nextIds.has(oldW.id)) {
      batch.delete(doc(db, COLLECTIONS.warnings, oldW.id));
    }
  }
  for (const w of nextWarnings) {
    batch.set(
      doc(db, COLLECTIONS.warnings, w.id),
      stripUndefined(w as unknown as Record<string, unknown>)
    );
  }
  await batch.commit();
}

export async function updateWarningCalibration(
  warningId: string,
  relevanceFeedback: "relevant" | "not_relevant"
): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.warnings, warningId), {
    relevanceFeedback,
    status: "reviewed",
    reviewedAt: new Date().toISOString().slice(0, 10),
  });
}

export async function listCheckIns(): Promise<CoordinatorCheckIn[]> {
  const snap = await getDocs(collection(db, COLLECTIONS.checkIns));
  return snap.docs.map((d) => d.data() as CoordinatorCheckIn);
}

export async function saveCheckIn(checkIn: CoordinatorCheckIn): Promise<void> {
  await setDoc(
    doc(db, COLLECTIONS.checkIns, checkIn.id),
    stripUndefined(checkIn as unknown as Record<string, unknown>)
  );
}

// --- Store 2 (Participant-Direct Segregated Store) ---

export async function listMenteeFeedback(): Promise<MenteeFeedback[]> {
  const snap = await getDocs(collection(db, COLLECTIONS.menteeFeedback));
  return snap.docs.map((d) => d.data() as MenteeFeedback);
}

export async function saveMenteeFeedback(
  feedback: MenteeFeedback
): Promise<void> {
  await setDoc(
    doc(db, COLLECTIONS.menteeFeedback, feedback.id),
    stripUndefined(feedback as unknown as Record<string, unknown>)
  );
}

export async function getRelationshipById(
  relationshipId: string
): Promise<Relationship | null> {
  const snap = await getDoc(
    doc(db, COLLECTIONS.relationships, relationshipId)
  );
  return snap.exists() ? (snap.data() as Relationship) : null;
}

export async function getMenteeById(
  menteeId: string
): Promise<MenteeProfile | null> {
  const snap = await getDoc(doc(db, COLLECTIONS.mentees, menteeId));
  return snap.exists() ? (snap.data() as MenteeProfile) : null;
}

// --- Retention Deletion Helper ---

export async function deleteInactiveRelationshipsAndRecords(params: {
  inactiveRelationshipIds: string[];
  sessionIdsToDelete: string[];
  feedbackIdsToDelete: string[];
  warningIdsToDelete: string[];
  checkInIdsToDelete: string[];
}): Promise<void> {
  const batch = writeBatch(db);
  for (const id of params.inactiveRelationshipIds) {
    batch.delete(doc(db, COLLECTIONS.relationships, id));
  }
  for (const id of params.sessionIdsToDelete) {
    batch.delete(doc(db, COLLECTIONS.sessions, id));
  }
  for (const id of params.feedbackIdsToDelete) {
    batch.delete(doc(db, COLLECTIONS.menteeFeedback, id));
  }
  for (const id of params.warningIdsToDelete) {
    batch.delete(doc(db, COLLECTIONS.warnings, id));
  }
  for (const id of params.checkInIdsToDelete) {
    batch.delete(doc(db, COLLECTIONS.checkIns, id));
  }
  await batch.commit();
}

export async function resetAllOperationalData(): Promise<void> {
  const targets = [
    COLLECTIONS.coaches,
    COLLECTIONS.mentees,
    COLLECTIONS.relationships,
    COLLECTIONS.sessions,
    COLLECTIONS.warnings,
    COLLECTIONS.checkIns,
    COLLECTIONS.menteeFeedback,
  ];
  for (const colName of targets) {
    const snap = await getDocs(collection(db, colName));
    for (const d of snap.docs) {
      await deleteDoc(d.ref);
    }
  }
}
