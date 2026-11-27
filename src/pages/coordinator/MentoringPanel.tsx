import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Plus,
  Search,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { CoordinatorLayout } from "@/components/layout/CoordinatorLayout";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import {
  type PanelCsvRowInput,
  type SessionCsvRowInput,
  useProgrammeData,
} from "@/context/ProgrammeDataContext";
import {
  PANEL_CSV_TEMPLATE,
  SESSION_CSV_TEMPLATE,
  downloadCsvFile,
  parseCsvText,
} from "@/lib/csv";

export function MentoringPanel() {
  const {
    organisation,
    programme,
    coaches,
    mentees,
    relationships,
    sessions,
    warnings,
    addManualPanelEntry,
    importPanelCsv,
    importSessionsCsv,
    toggleRelationshipStatus,
  } = useProgrammeData();

  const [search, setSearch] = useState("");
  const [activeTool, setActiveTool] = useState<
    "none" | "manual" | "panel_csv" | "session_csv"
  >("none");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Manual entry state
  const [coachName, setCoachName] = useState("");
  const [coachEmail, setCoachEmail] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [externalTool, setExternalTool] = useState("Own Notes");
  const [menteePseudo, setMenteePseudo] = useState("");
  const [cohort, setCohort] = useState("2026/27 Cohort");
  const [isUnder18, setIsUnder18] = useState(false);
  const [startedAt, setStartedAt] = useState(
    new Date().toISOString().slice(0, 10)
  );

  // Panel CSV state
  const [panelCsvRows, setPanelCsvRows] = useState<PanelCsvRowInput[]>([]);
  const [panelCsvErrors, setPanelCsvErrors] = useState<string[]>([]);

  // Session CSV state
  const [sessionCsvRows, setSessionCsvRows] = useState<SessionCsvRowInput[]>(
    []
  );
  const [sessionCsvErrors, setSessionCsvErrors] = useState<string[]>([]);

  const hasUnder18Unconfirmed =
    mentees.some((m) => m.isUnder18) &&
    !organisation.safeguardingPolicyConfirmed;

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const rel = await addManualPanelEntry({
        coachName,
        coachEmail,
        specialty,
        externalToolUsed: externalTool,
        menteePseudonym: menteePseudo,
        cohort,
        isUnder18,
        startedAt,
        status: "active",
      });
      setMessage(
        `Added ${coachName} & ${menteePseudo} (Relationship ID: ${rel.id}).`
      );
      setCoachName("");
      setCoachEmail("");
      setSpecialty("");
      setMenteePseudo("");
      setIsUnder18(false);
      setActiveTool("none");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to add relationship."
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePanelCsvSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setPanelCsvRows([]);
    setPanelCsvErrors([]);
    setError(null);
    setMessage(null);

    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const { rows } = parseCsvText(text);
    if (rows.length === 0) {
      setPanelCsvErrors(["CSV file contains no data rows."]);
      return;
    }

    const valid: PanelCsvRowInput[] = [];
    const errs: string[] = [];

    rows.forEach((row, idx) => {
      const lineNum = idx + 2;
      const cName = row.coach_name || row.coach || "";
      const cEmail = row.coach_email || row.email || "";
      const spec = row.specialty || "General Mentoring";
      const tool = row.external_tool || row.tool || "Own Notes";
      const pseudo = row.mentee_pseudonym || row.mentee || "";
      const coh = row.cohort || "2026/27 Cohort";
      const u18 = (row.is_under_18 || "false").toLowerCase() === "true";
      const start = row.started_at || new Date().toISOString().slice(0, 10);
      const st = (row.status || "active").toLowerCase();

      if (!cName || !cEmail || !cEmail.includes("@")) {
        errs.push(`Row ${lineNum}: valid coach_name and coach_email required.`);
        return;
      }
      if (!pseudo) {
        errs.push(`Row ${lineNum}: mentee_pseudonym is required.`);
        return;
      }
      if (st !== "active" && st !== "inactive") {
        errs.push(`Row ${lineNum}: status must be "active" or "inactive".`);
        return;
      }

      valid.push({
        coachName: cName,
        coachEmail: cEmail,
        specialty: spec,
        externalToolUsed: tool,
        menteePseudonym: pseudo,
        cohort: coh,
        isUnder18: u18,
        startedAt: start,
        status: st,
      });
    });

    setPanelCsvErrors(errs);
    setPanelCsvRows(valid);
  };

  const handleConfirmPanelCsv = async () => {
    if (panelCsvRows.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const created = await importPanelCsv(panelCsvRows);
      setMessage(
        `CSV import complete: processed ${panelCsvRows.length} row(s), created ${created} new relationship(s).`
      );
      setPanelCsvRows([]);
      setPanelCsvErrors([]);
      setActiveTool("none");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to import panel CSV."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSessionCsvSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setSessionCsvRows([]);
    setSessionCsvErrors([]);
    setError(null);
    setMessage(null);

    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const { rows } = parseCsvText(text);
    if (rows.length === 0) {
      setSessionCsvErrors(["CSV file contains no data rows."]);
      return;
    }

    const goalByTitle = new Map(
      programme.outcomeGoals.map((g) => [g.title.toLowerCase(), g.id])
    );

    const valid: SessionCsvRowInput[] = [];
    const errs: string[] = [];

    rows.forEach((row, idx) => {
      const lineNum = idx + 2;
      const relId = row.relationship_id;
      const cEmail = (row.coach_email || "").toLowerCase();
      const pseudo = (row.mentee_pseudonym || row.mentee || "").toLowerCase();
      const sDate = row.session_date || row.date || "";
      const dur = Number(row.duration_minutes || row.duration || "45");
      const goalsRaw = row.goals_discussed || row.goals || "";
      const note = row.progress_note || row.note || "";
      const conf = Number(row.outcome_confidence || row.confidence || "");
      const sat = Number(
        row.satisfaction_proxy || row.satisfaction || conf || ""
      );

      let matchedRel = relId
        ? relationships.find((r) => r.id === relId)
        : undefined;
      if (!matchedRel && cEmail && pseudo) {
        const coach = coaches.find((c) => c.email.toLowerCase() === cEmail);
        const mentee = mentees.find(
          (m) => m.identifier.toLowerCase() === pseudo
        );
        if (coach && mentee) {
          matchedRel = relationships.find(
            (r) => r.coachId === coach.id && r.menteeId === mentee.id
          );
        }
      }

      if (!matchedRel) {
        errs.push(
          `Row ${lineNum}: no panel relationship matched (${relId || `${cEmail} + ${pseudo}`}).`
        );
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(sDate)) {
        errs.push(`Row ${lineNum}: session_date must be YYYY-MM-DD.`);
        return;
      }
      if (!Number.isInteger(conf) || conf < 1 || conf > 5) {
        errs.push(`Row ${lineNum}: outcome_confidence must be 1–5.`);
        return;
      }
      if (!Number.isInteger(sat) || sat < 1 || sat > 5) {
        errs.push(`Row ${lineNum}: satisfaction_proxy must be 1–5.`);
        return;
      }

      const goalIds = goalsRaw
        .split(/[;|]/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => goalByTitle.get(t.toLowerCase()))
        .filter((id): id is string => Boolean(id));

      if (goalIds.length === 0 && programme.outcomeGoals.length > 0) {
        errs.push(
          `Row ${lineNum}: no goals in "${goalsRaw}" matched configured Programme Goals.`
        );
        return;
      }

      valid.push({
        relationshipId: matchedRel.id,
        coachId: matchedRel.coachId,
        sessionDate: sDate,
        durationMinutes: Number.isFinite(dur) && dur > 0 ? dur : 45,
        goalIds,
        progressNote: note.trim() || "Imported session record.",
        outcomeConfidence: conf,
        satisfaction: sat,
      });
    });

    setSessionCsvErrors(errs);
    setSessionCsvRows(valid);
  };

  const handleConfirmSessionCsv = async () => {
    if (sessionCsvRows.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const count = await importSessionsCsv(sessionCsvRows);
      setMessage(
        `Imported ${count} session record(s) into Firestore and evaluated real-time advisory warnings.`
      );
      setSessionCsvRows([]);
      setSessionCsvErrors([]);
      setActiveTool("none");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to import sessions CSV."
      );
    } finally {
      setBusy(false);
    }
  };

  const copyFeedbackLink = async (relationshipId: string) => {
    const url = `${window.location.origin}/feedback/${relationshipId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(relationshipId);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const rows = relationships.map((rel) => {
    const coach = coaches.find((c) => c.id === rel.coachId);
    const mentee = mentees.find((m) => m.id === rel.menteeId);
    const sessionCount = sessions.filter(
      (s) => s.relationshipId === rel.id
    ).length;
    const hasWarning = warnings.some((w) => w.relationshipId === rel.id);
    return { rel, coach, mentee, sessionCount, hasWarning };
  });

  const filtered = rows.filter((row) => {
    if (!search.trim()) return true;
    const term = search.trim().toLowerCase();
    return (
      row.coach?.name.toLowerCase().includes(term) ||
      row.coach?.email.toLowerCase().includes(term) ||
      row.mentee?.identifier.toLowerCase().includes(term) ||
      row.rel.id.toLowerCase().includes(term)
    );
  });

  return (
    <CoordinatorLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              Mentoring Panel
            </h1>
            <p className="text-sm text-muted-foreground">
              {coaches.length} independent practitioner(s) ·{" "}
              {relationships.length} relationship(s) persisted in Firestore
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={activeTool === "manual" ? "default" : "outline"}
              onClick={() =>
                setActiveTool(activeTool === "manual" ? "none" : "manual")
              }
            >
              <Plus className="h-4 w-4" />
              Add Relationship
            </Button>
            <Button
              size="sm"
              variant={activeTool === "panel_csv" ? "default" : "outline"}
              onClick={() =>
                setActiveTool(activeTool === "panel_csv" ? "none" : "panel_csv")
              }
            >
              <FileSpreadsheet className="h-4 w-4" />
              Import Panel CSV
            </Button>
            <Button
              size="sm"
              variant={activeTool === "session_csv" ? "default" : "outline"}
              onClick={() =>
                setActiveTool(
                  activeTool === "session_csv" ? "none" : "session_csv"
                )
              }
            >
              <Upload className="h-4 w-4" />
              Import Sessions CSV
            </Button>
          </div>
        </div>

        {hasUnder18Unconfirmed && (
          <Alert variant="warning" className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">
                Safeguarding Set-Up Gate Required for Under-18 Participants
              </p>
              <p className="text-xs">
                One or more mentees are flagged as under 18. Please confirm your
                organisation&apos;s named safeguarding lead and policy in{" "}
                <Link
                  to="/coordinator/settings"
                  className="font-semibold underline"
                >
                  Settings
                </Link>
                .
              </p>
            </div>
          </Alert>
        )}

        {message && <Alert variant="success">{message}</Alert>}
        {error && <Alert variant="error">{error}</Alert>}

        {/* Manual Entry Form */}
        {activeTool === "manual" && (
          <Card>
            <CardHeader>
              <CardTitle>Add Coach &amp; Mentoring Relationship</CardTitle>
              <CardDescription>
                Persists practitioner, pseudonymised mentee, and relationship to
                Firestore Store 1.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleManualSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="m-coach-name">Coach Name</Label>
                    <Input
                      id="m-coach-name"
                      value={coachName}
                      onChange={(e) => setCoachName(e.target.value)}
                      placeholder="e.g. Dr. Hannah Patel"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="m-coach-email">Coach Email</Label>
                    <Input
                      id="m-coach-email"
                      type="email"
                      value={coachEmail}
                      onChange={(e) => setCoachEmail(e.target.value)}
                      placeholder="coach@example.org"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="m-spec">Specialty</Label>
                    <Input
                      id="m-spec"
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      placeholder="e.g. Graduate Careers"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="m-tool">Coach&apos;s Own Tool</Label>
                    <Select
                      id="m-tool"
                      value={externalTool}
                      onChange={(e) => setExternalTool(e.target.value)}
                    >
                      <option value="Own Notes">Own Notes</option>
                      <option value="CoachAccountable">CoachAccountable</option>
                      <option value="Delenta">Delenta</option>
                      <option value="Spreadsheets">Spreadsheets</option>
                      <option value="Notion">Notion</option>
                    </Select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="m-pseudo">Mentee Pseudonym</Label>
                    <Input
                      id="m-pseudo"
                      value={menteePseudo}
                      onChange={(e) => setMenteePseudo(e.target.value)}
                      placeholder="e.g. Mentee M-101"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="m-cohort">Cohort</Label>
                    <Input
                      id="m-cohort"
                      value={cohort}
                      onChange={(e) => setCohort(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="m-start">Start Date</Label>
                    <Input
                      id="m-start"
                      type="date"
                      value={startedAt}
                      onChange={(e) => setStartedAt(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={isUnder18}
                    onChange={(e) => setIsUnder18(e.target.checked)}
                    className="h-4 w-4 accent-teal-600"
                  />
                  <span>
                    Participant is under 18 (triggers safeguarding set-up check)
                  </span>
                </label>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveTool("none")}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={busy}>
                    {busy ? "Saving..." : "Save Relationship"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Panel CSV Import */}
        {activeTool === "panel_csv" && (
          <Card>
            <CardHeader>
              <CardTitle>Bulk Import Coaches &amp; Relationships (CSV)</CardTitle>
              <CardDescription>
                Upload a CSV of practitioners, pseudonymised mentees, and
                mentoring relationships.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 p-3 text-xs">
                <span>
                  Columns: <code>coach_name, coach_email, specialty, external_tool, mentee_pseudonym, cohort, is_under_18, started_at, status</code>
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadCsvFile(
                      "mentorscope-panel-template.csv",
                      PANEL_CSV_TEMPLATE
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Template
                </Button>
              </div>
              <Input
                type="file"
                accept=".csv,text/csv"
                onChange={handlePanelCsvSelect}
              />
              {panelCsvErrors.length > 0 && (
                <Alert variant="error" className="text-xs">
                  {panelCsvErrors.slice(0, 6).map((err, i) => (
                    <p key={i}>{err}</p>
                  ))}
                </Alert>
              )}
              {panelCsvRows.length > 0 && (
                <Alert variant="info" className="space-y-2">
                  <p className="font-semibold">
                    {panelCsvRows.length} valid panel row(s) ready to import.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleConfirmPanelCsv}
                    disabled={busy}
                  >
                    {busy ? "Importing..." : "Confirm Panel Import"}
                  </Button>
                </Alert>
              )}
            </CardContent>
          </Card>
        )}

        {/* Sessions CSV Import */}
        {activeTool === "session_csv" && (
          <Card>
            <CardHeader>
              <CardTitle>Import Session Records (CSV)</CardTitle>
              <CardDescription>
                Import structured session logs from external practitioner tools
                or spreadsheets and trigger rule-based calculations immediately.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 p-3 text-xs">
                <span>
                  Columns: <code>coach_email, mentee_pseudonym, session_date, duration_minutes, goals_discussed, progress_note, outcome_confidence, satisfaction_proxy</code>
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
              <Input
                type="file"
                accept=".csv,text/csv"
                onChange={handleSessionCsvSelect}
                disabled={relationships.length === 0}
              />
              {sessionCsvErrors.length > 0 && (
                <Alert variant="error" className="text-xs">
                  {sessionCsvErrors.slice(0, 6).map((err, i) => (
                    <p key={i}>{err}</p>
                  ))}
                </Alert>
              )}
              {sessionCsvRows.length > 0 && (
                <Alert variant="info" className="space-y-2">
                  <p className="font-semibold">
                    {sessionCsvRows.length} valid session row(s) ready to
                    import.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleConfirmSessionCsv}
                    disabled={busy}
                  >
                    {busy ? "Importing..." : "Confirm Session Import"}
                  </Button>
                </Alert>
              )}
            </CardContent>
          </Card>
        )}

        {/* Search + Table */}
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search coach, email, or pseudonym..."
            className="pl-9"
            aria-label="Search mentoring panel"
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Commissioned Panel Relationships</CardTitle>
            <CardDescription>
              No practitioner rankings or comparative league tables exist in
              MentorScope.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-y bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Coach</th>
                    <th className="px-4 py-3">Mentee Pseudonym</th>
                    <th className="px-4 py-3">Sessions</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map(
                    ({ rel, coach, mentee, sessionCount, hasWarning }) => (
                      <tr key={rel.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3">
                          <div className="font-medium text-navy-900">
                            {coach?.name ?? rel.coachId}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {coach?.email} · {coach?.externalToolUsed}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-navy-900">
                            {mentee?.identifier ?? rel.menteeId}
                            {mentee?.isUnder18 ? " (U18)" : ""}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {rel.id}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium">
                          {sessionCount}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleRelationshipStatus(rel.id)}
                              title="Click to toggle Active / Inactive"
                            >
                              <Badge
                                variant={
                                  rel.status === "active"
                                    ? "success"
                                    : "outline"
                                }
                              >
                                {rel.status === "active"
                                  ? "Active"
                                  : "Inactive"}
                              </Badge>
                            </button>
                            {hasWarning && (
                              <Badge variant="warning">Advisory Flag</Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => copyFeedbackLink(rel.id)}
                              title="Copy participant feedback link"
                            >
                              {copiedId === rel.id ? (
                                <Check className="h-3.5 w-3.5 text-teal-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              {copiedId === rel.id ? "Copied" : "Copy Link"}
                            </Button>
                            <Link to={`/feedback/${rel.id}`}>
                              <Button variant="ghost" size="sm">
                                <ExternalLink className="h-3.5 w-3.5" />
                                Feedback
                              </Button>
                            </Link>
                            <Link to={`/coordinator/relationships/${rel.id}`}>
                              <Button variant="outline" size="sm">
                                Timeline
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Button>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    )
                  )}
                  {filtered.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-muted-foreground"
                      >
                        {relationships.length === 0
                          ? "No relationships added yet. Use Add Relationship or Import Panel CSV above."
                          : "No mentoring relationships matched your search."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </CoordinatorLayout>
  );
}
