import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { CoachLayout } from "@/components/layout/CoachLayout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useDemoUser } from "@/context/DemoUserContext";
import {
  type SessionCsvRowInput,
  useProgrammeData,
} from "@/context/ProgrammeDataContext";
import {
  SESSION_CSV_TEMPLATE,
  downloadCsvFile,
  parseCsvText,
} from "@/lib/csv";
import { detectSafeguardingCautionKeyword } from "@/lib/safeguarding";

export function LogSession() {
  const { currentUser } = useDemoUser();
  const {
    organisation,
    programme,
    relationships,
    mentees,
    resolveCoachProfileForUser,
    addSessionRecord,
    importSessionsCsv,
  } = useProgrammeData();

  const coachProfile = resolveCoachProfileForUser(
    currentUser?.email,
    currentUser?.fullName
  );
  const myRelationships = coachProfile
    ? relationships.filter((r) => r.coachId === coachProfile.id)
    : [];

  const draftKey = `mentorscope_session_draft_${currentUser?.email ?? "anon"}`;
  const startTimeRef = useRef<number>(Date.now());

  const [mode, setMode] = useState<"manual" | "csv">("manual");
  const [relationshipId, setRelationshipId] = useState(
    myRelationships[0]?.id ?? ""
  );
  const [sessionDate, setSessionDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [durationMinutes, setDurationMinutes] = useState("45");
  const [selectedGoalIds, setSelectedGoalIds] = useState<string[]>([]);
  const [progressNote, setProgressNote] = useState("");
  const [satisfaction, setSatisfaction] = useState<number | null>(null);
  const [outcomeConfidence, setOutcomeConfidence] = useState<number | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState<string | null>(null);

  // CSV import state
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [csvReadyRows, setCsvReadyRows] = useState<SessionCsvRowInput[]>([]);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);

  useEffect(() => {
    if (!relationshipId && myRelationships.length > 0) {
      setRelationshipId(myRelationships[0].id);
    }
  }, [myRelationships, relationshipId]);

  // Restore local draft on mount (offline tolerance)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const draft = JSON.parse(raw) as {
          relationshipId?: string;
          sessionDate?: string;
          durationMinutes?: string;
          selectedGoalIds?: string[];
          progressNote?: string;
        };
        if (draft.relationshipId) setRelationshipId(draft.relationshipId);
        if (draft.sessionDate) setSessionDate(draft.sessionDate);
        if (draft.durationMinutes) setDurationMinutes(draft.durationMinutes);
        if (draft.selectedGoalIds) setSelectedGoalIds(draft.selectedGoalIds);
        if (draft.progressNote) setProgressNote(draft.progressNote);
      }
    } catch {
      // Ignore storage error
    }
  }, [draftKey]);

  // Autosave draft locally
  useEffect(() => {
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          relationshipId,
          sessionDate,
          durationMinutes,
          selectedGoalIds,
          progressNote,
        })
      );
    } catch {
      // Ignore storage error
    }
  }, [
    draftKey,
    relationshipId,
    sessionDate,
    durationMinutes,
    selectedGoalIds,
    progressNote,
  ]);

  const showSafeguardingBanner =
    detectSafeguardingCautionKeyword(progressNote);

  const toggleGoal = (goalId: string) => {
    setSelectedGoalIds((prev) =>
      prev.includes(goalId)
        ? prev.filter((id) => id !== goalId)
        : [...prev, goalId]
    );
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedSuccess(null);

    if (!coachProfile || !relationshipId) {
      setError("Please select an assigned mentoring relationship.");
      return;
    }
    if (!sessionDate) {
      setError("Please select the session date.");
      return;
    }
    const parsedDuration = Number(durationMinutes);
    if (!Number.isFinite(parsedDuration) || parsedDuration <= 0) {
      setError("Please enter a valid session duration in minutes.");
      return;
    }
    if (selectedGoalIds.length === 0) {
      setError("Please select at least one programme goal discussed.");
      return;
    }
    if (!progressNote.trim()) {
      setError("Please enter a concise progress note.");
      return;
    }
    if (satisfaction === null || outcomeConfidence === null) {
      setError(
        "Please select both an outcome-confidence rating and a session satisfaction rating."
      );
      return;
    }

    const completionSeconds = Math.max(
      1,
      Math.round((Date.now() - startTimeRef.current) / 1000)
    );

    setSaving(true);
    try {
      await addSessionRecord({
        relationshipId,
        coachId: coachProfile.id,
        sessionDate,
        durationMinutes: parsedDuration,
        goalIds: selectedGoalIds,
        progressNote: progressNote.trim(),
        satisfaction,
        outcomeConfidence,
        source: "manual",
        completionSeconds,
      });

      localStorage.removeItem(draftKey);
      startTimeRef.current = Date.now();
      setSelectedGoalIds([]);
      setProgressNote("");
      setSatisfaction(null);
      setOutcomeConfidence(null);
      setSavedSuccess(
        `Session record persisted to Firestore in ${completionSeconds}s. Real-time metrics and advisory rule checks have been updated.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save session record."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCsvFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setError(null);
    setSavedSuccess(null);
    setCsvErrors([]);
    setCsvReadyRows([]);

    const file = e.target.files?.[0];
    if (!file || !coachProfile) return;
    setCsvFileName(file.name);

    const text = await file.text();
    const { rows } = parseCsvText(text);
    if (rows.length === 0) {
      setCsvErrors(["CSV file is empty or missing data rows."]);
      return;
    }

    const goalByTitle = new Map(
      programme.outcomeGoals.map((g) => [g.title.toLowerCase(), g.id])
    );

    const valid: SessionCsvRowInput[] = [];
    const errors: string[] = [];

    rows.forEach((row, idx) => {
      const lineNum = idx + 2;
      const relIdCol = row.relationship_id;
      const pseudo = row.mentee_pseudonym || row.mentee || "";
      const sessionDateCol = row.session_date || row.date || "";
      const durationCol = Number(row.duration_minutes || row.duration || "45");
      const goalsRaw = row.goals_discussed || row.goals || "";
      const note = row.progress_note || row.note || "";
      const conf = Number(row.outcome_confidence || row.confidence || "");
      const sat = Number(
        row.satisfaction_proxy || row.satisfaction || conf || ""
      );

      let matchedRel = relIdCol
        ? myRelationships.find((r) => r.id === relIdCol)
        : undefined;
      if (!matchedRel && pseudo) {
        const matchedMentee = mentees.find(
          (m) => m.identifier.toLowerCase() === pseudo.toLowerCase()
        );
        if (matchedMentee) {
          matchedRel = myRelationships.find(
            (r) => r.menteeId === matchedMentee.id
          );
        }
      }

      if (!matchedRel) {
        errors.push(
          `Row ${lineNum}: No assigned relationship matched "${relIdCol || pseudo}".`
        );
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(sessionDateCol)) {
        errors.push(
          `Row ${lineNum}: session_date must be YYYY-MM-DD (got "${sessionDateCol}").`
        );
        return;
      }
      if (!Number.isFinite(durationCol) || durationCol <= 0) {
        errors.push(`Row ${lineNum}: invalid duration_minutes.`);
        return;
      }
      if (!Number.isInteger(conf) || conf < 1 || conf > 5) {
        errors.push(
          `Row ${lineNum}: outcome_confidence must be an integer 1–5.`
        );
        return;
      }
      if (!Number.isInteger(sat) || sat < 1 || sat > 5) {
        errors.push(
          `Row ${lineNum}: satisfaction_proxy must be an integer 1–5.`
        );
        return;
      }

      const goalTokens = goalsRaw
        .split(/[;|]/)
        .map((t) => t.trim())
        .filter(Boolean);
      const goalIds = goalTokens
        .map((t) => goalByTitle.get(t.toLowerCase()))
        .filter((id): id is string => Boolean(id));

      if (goalIds.length === 0 && programme.outcomeGoals.length > 0) {
        errors.push(
          `Row ${lineNum}: none of "${goalsRaw}" matched configured programme goals.`
        );
        return;
      }

      valid.push({
        relationshipId: matchedRel.id,
        coachId: coachProfile.id,
        sessionDate: sessionDateCol,
        durationMinutes: durationCol,
        goalIds,
        progressNote: note.trim() || "Imported session record.",
        outcomeConfidence: conf,
        satisfaction: sat,
      });
    });

    setCsvErrors(errors);
    setCsvReadyRows(valid);
  };

  const handleConfirmCsvImport = async () => {
    if (csvReadyRows.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      const count = await importSessionsCsv(csvReadyRows);
      setSavedSuccess(
        `Imported ${count} session record(s) from CSV into Firestore and triggered real-time rule checks.`
      );
      setCsvReadyRows([]);
      setCsvErrors([]);
      setCsvFileName(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to import CSV sessions."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <CoachLayout>
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              Log Mentoring Session
            </h1>
            <p className="text-sm text-muted-foreground">
              {programme.name} · Target under 3 minutes (autosaved locally)
            </p>
          </div>
          <div className="flex rounded-md border bg-card p-1">
            <button
              type="button"
              onClick={() => setMode("manual")}
              className={`rounded px-3 py-1.5 text-xs font-medium ${
                mode === "manual"
                  ? "bg-navy-900 text-white"
                  : "text-muted-foreground hover:text-navy-900"
              }`}
            >
              Manual Form
            </button>
            <button
              type="button"
              onClick={() => setMode("csv")}
              className={`rounded px-3 py-1.5 text-xs font-medium ${
                mode === "csv"
                  ? "bg-navy-900 text-white"
                  : "text-muted-foreground hover:text-navy-900"
              }`}
            >
              CSV Import
            </button>
          </div>
        </div>

        {!coachProfile || myRelationships.length === 0 ? (
          <Alert variant="info">
            No assigned relationships found for{" "}
            <code>{currentUser?.email}</code>. Ask your Coordinator to add your
            practitioner profile and relationship on the Mentoring Panel.
          </Alert>
        ) : null}

        {savedSuccess && (
          <Alert variant="success" className="space-y-2">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4" />
              Saved &amp; Calculated in Real Time
            </div>
            <p>{savedSuccess}</p>
            <Link to="/coach/history" className="inline-block">
              <Button size="sm" variant="outline">
                View Session History
              </Button>
            </Link>
          </Alert>
        )}

        {error && <Alert variant="error">{error}</Alert>}

        {mode === "manual" ? (
          <Card>
            <CardHeader>
              <CardTitle>Structured Session Record</CardTitle>
              <CardDescription>
                Works alongside whatever coaching platform or notes you already
                use.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleManualSubmit} className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="session-rel">Mentoring Relationship</Label>
                  <Select
                    id="session-rel"
                    value={relationshipId}
                    onChange={(e) => setRelationshipId(e.target.value)}
                    disabled={myRelationships.length === 0}
                    required
                  >
                    {myRelationships.map((rel) => {
                      const mentee = mentees.find(
                        (m) => m.id === rel.menteeId
                      );
                      return (
                        <option key={rel.id} value={rel.id}>
                          {mentee?.identifier ?? rel.menteeId} ({rel.status})
                        </option>
                      );
                    })}
                  </Select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="session-date">Session Date</Label>
                    <Input
                      id="session-date"
                      type="date"
                      value={sessionDate}
                      onChange={(e) => setSessionDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="session-duration">Duration (minutes)</Label>
                    <Input
                      id="session-duration"
                      type="number"
                      min={5}
                      max={240}
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>
                    Goals Discussed (from Programme Outcome Framework)
                  </Label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {programme.outcomeGoals.map((goal) => {
                      const checked = selectedGoalIds.includes(goal.id);
                      return (
                        <label
                          key={goal.id}
                          className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-3 text-sm transition-colors ${
                            checked
                              ? "border-teal-600 bg-teal-50/70"
                              : "border-input bg-background hover:bg-muted/40"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleGoal(goal.id)}
                            className="mt-0.5 h-4 w-4 accent-teal-600"
                          />
                          <div>
                            <div className="font-medium text-navy-900">
                              {goal.title}
                            </div>
                            {goal.description && (
                              <div className="text-xs text-muted-foreground">
                                {goal.description}
                              </div>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="session-note">
                    Brief Progress Note (no sensitive details)
                  </Label>
                  <Textarea
                    id="session-note"
                    value={progressNote}
                    onChange={(e) => setProgressNote(e.target.value)}
                    placeholder="2–3 concise sentences on progress and agreed next steps..."
                    maxLength={500}
                    required
                  />
                </div>

                {showSafeguardingBanner && (
                  <Alert variant="warning" className="space-y-1">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <ShieldAlert className="h-4 w-4" />
                      Safeguarding Procedure Reminder
                    </p>
                    <p className="text-xs">
                      Do not rely on MentorScope to escalate safeguarding
                      concerns. Contact{" "}
                      <strong>
                        {organisation.safeguardingLeadName ||
                          "your organisation's safeguarding lead"}
                      </strong>{" "}
                      immediately ({organisation.safeguardingPhone || "use your organisation procedure"}).
                    </p>
                  </Alert>
                )}

                <div className="space-y-2">
                  <Label>Outcome-Confidence Rating (1–5)</Label>
                  <div className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setOutcomeConfidence(num)}
                        className={`rounded-md border py-2.5 text-sm font-semibold transition-colors ${
                          outcomeConfidence === num
                            ? "border-navy-900 bg-navy-900 text-white"
                            : "border-input bg-background hover:bg-muted"
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>
                    Coach Session Reflection / Satisfaction Proxy (1–5)
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Marked as proxy evidence alongside independent participant
                    check-ins.
                  </p>
                  <div className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setSatisfaction(num)}
                        className={`rounded-md border py-2.5 text-sm font-semibold transition-colors ${
                          satisfaction === num
                            ? "border-teal-600 bg-teal-600 text-white"
                            : "border-input bg-background hover:bg-muted"
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={saving || myRelationships.length === 0}
                >
                  {saving ? "Saving to Firestore..." : "Save Session"}
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-teal-700" />
                Import Sessions from CSV
              </CardTitle>
              <CardDescription>
                Upload session records exported from your own practice software
                or spreadsheet.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 p-3 text-xs">
                <span>
                  Required columns: <code>mentee_pseudonym</code> (or{" "}
                  <code>relationship_id</code>), <code>session_date</code>,{" "}
                  <code>goals_discussed</code>, <code>outcome_confidence</code>
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadCsvFile(
                      "mentorscope-sessions-template.csv",
                      SESSION_CSV_TEMPLATE
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Template
                </Button>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="coach-csv-upload">Select CSV File</Label>
                <Input
                  id="coach-csv-upload"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileChange}
                  disabled={!coachProfile || myRelationships.length === 0}
                />
                {csvFileName && (
                  <p className="text-xs text-muted-foreground">
                    Selected: {csvFileName}
                  </p>
                )}
              </div>

              {csvErrors.length > 0 && (
                <Alert variant="error" className="space-y-1">
                  <p className="font-semibold">CSV Validation Issues:</p>
                  <ul className="list-disc pl-4 text-xs">
                    {csvErrors.slice(0, 8).map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </Alert>
              )}

              {csvReadyRows.length > 0 && (
                <Alert variant="info" className="space-y-2">
                  <p className="font-semibold">
                    {csvReadyRows.length} valid session row(s) ready to import.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleConfirmCsvImport}
                    disabled={saving}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {saving ? "Importing..." : "Import Sessions Now"}
                  </Button>
                </Alert>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </CoachLayout>
  );
}
