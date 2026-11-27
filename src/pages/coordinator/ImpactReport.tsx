import { useState } from "react";
import { Download, FileBarChart2, Printer, ShieldCheck } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CoordinatorLayout } from "@/components/layout/CoordinatorLayout";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useProgrammeData } from "@/context/ProgrammeDataContext";
import {
  calculateDashboardMetrics,
  calculateGoalProgress,
  calculateInstrumentDimensions,
  calculateMonthlyTrends,
} from "@/lib/analytics";
import { buildCsvContent, downloadCsvFile } from "@/lib/csv";

export function ImpactReport() {
  const {
    organisation,
    programme,
    coaches,
    mentees,
    relationships,
    sessions,
    menteeFeedback,
    warnings,
    checkIns,
    logExportAudit,
  } = useProgrammeData();

  const [generatedAt, setGeneratedAt] = useState<string>(() =>
    new Date().toLocaleString("en-GB")
  );

  const metrics = calculateDashboardMetrics({
    relationships,
    coaches,
    sessions,
    menteeFeedback,
    warnings,
    periodFilter: "all",
  });

  const trends = calculateMonthlyTrends({ sessions, menteeFeedback });
  const goalProgress = calculateGoalProgress({
    goals: programme.outcomeGoals,
    sessions,
  });
  const dimensions = calculateInstrumentDimensions(menteeFeedback);

  const reviewedWarnings = warnings.filter(
    (w) => w.status === "reviewed"
  ).length;
  const relevantWarnings = warnings.filter(
    (w) => w.relevanceFeedback === "relevant"
  ).length;

  const handleGenerate = () => {
    setGeneratedAt(new Date().toLocaleString("en-GB"));
  };

  const handleExportCsv = async () => {
    const csv = buildCsvContent(
      ["section", "metric", "value", "notes"],
      [
        ["Programme Summary", "Programme Name", programme.name, programme.reportingPeriod],
        ["Programme Summary", "Active Relationships", metrics.activeRelationships, `${coaches.length} practitioners, ${mentees.length} participants`],
        ["Participation", "Sessions Recorded", metrics.totalSessions, `${metrics.practitionerLoggingRate}% coaches logged in 30d`],
        ["Participation", "Participant Response Rate", `${metrics.participantResponseRate}%`, `${metrics.feedbackCount} Instrument v0.1 responses`],
        ["Satisfaction", "Mean Satisfaction (1-5)", metrics.feedbackCount >= 3 ? metrics.avgSatisfaction : "Suppressed (n < 3)", `n=${metrics.feedbackCount}`],
        ["Outcome Confidence", "Outcome Confidence Change", metrics.outcomeConfidenceDelta, "Mean delta from first to latest rating"],
        ["Early Warnings", "Advisory Flags Raised", warnings.length, `${reviewedWarnings} reviewed, ${checkIns.length} check-ins held`],
        ...goalProgress.map((g) => [
          "Programme Goals",
          g.goalTitle,
          g.sessionsCount < 5 && g.sessionsCount > 0 ? "<5 (suppressed)" : g.sessionsCount,
          g.sessionsCount >= 5 ? `Mean confidence ${g.avgConfidence}/5` : "Small-cell suppression applied",
        ]),
      ]
    );
    downloadCsvFile("mentorscope-board-impact-report.csv", csv);
    await logExportAudit("Exported anonymised Board Impact Report CSV.");
  };

  const handlePrint = async () => {
    await logExportAudit("Opened print/PDF export for Board Impact Report.");
    window.print();
  };

  return (
    <CoordinatorLayout>
      <div className="space-y-6">
        <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              Board-Ready Programme Impact Report
            </h1>
            <p className="text-sm text-muted-foreground">
              Consolidated, anonymised report (Appendix F) derived in real
              time from Firestore records.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={handleGenerate}>
              <FileBarChart2 className="h-4 w-4" />
              Refresh Report
            </Button>
            <Button type="button" variant="outline" onClick={handleExportCsv}>
              <Download className="h-4 w-4" />
              Export Anonymised CSV
            </Button>
            <Button type="button" variant="outline" onClick={handlePrint}>
              <Printer className="h-4 w-4" />
              Print Report
            </Button>
          </div>
        </div>

        <Alert variant="info" className="no-print">
          Report compiled from live persisted dataset on {generatedAt}.
        </Alert>

        <div className="space-y-6 rounded-lg border bg-card p-6 sm:p-8">
          {/* 1. Programme Summary */}
          <div className="flex flex-col justify-between gap-4 border-b pb-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                MentorScope · Board Impact Report (Appendix F)
              </p>
              <h2 className="mt-1 text-2xl font-bold text-navy-900">
                {programme.name}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {organisation.name} · {programme.reportingPeriod} ·{" "}
                {coaches.length} practitioner(s) · {mentees.length}{" "}
                participant(s)
              </p>
            </div>
            <div className="text-xs text-muted-foreground sm:text-right">
              <p>Generated: {generatedAt}</p>
              <p>Format: Anonymised &amp; Traceable</p>
            </div>
          </div>

          {/* 2. Participation & Headline Metrics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-md border p-4">
              <p className="text-xs text-muted-foreground">
                Active Relationships
              </p>
              <p className="mt-1 text-2xl font-bold text-navy-900">
                {metrics.activeRelationships}
              </p>
            </div>
            <div className="rounded-md border p-4">
              <p className="text-xs text-muted-foreground">
                Sessions Recorded
              </p>
              <p className="mt-1 text-2xl font-bold text-navy-900">
                {metrics.totalSessions}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {metrics.practitionerLoggingRate}% practitioners logged (30d)
              </p>
            </div>
            <div className="rounded-md border p-4">
              <p className="text-xs text-muted-foreground">
                Participant Satisfaction (v0.1)
              </p>
              <p className="mt-1 text-2xl font-bold text-teal-700">
                {metrics.feedbackCount >= 3
                  ? `${metrics.avgSatisfaction.toFixed(2)} / 5`
                  : "Suppressed (<3)"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                n = {metrics.feedbackCount} ({metrics.participantResponseRate}% response rate)
              </p>
            </div>
            <div className="rounded-md border p-4">
              <p className="text-xs text-muted-foreground">
                Outcome Confidence Change
              </p>
              <p className="mt-1 text-2xl font-bold text-navy-900">
                {metrics.outcomeConfidenceDelta >= 0 ? "+" : ""}
                {metrics.outcomeConfidenceDelta.toFixed(2)} pts
              </p>
              <p className="text-[11px] text-muted-foreground">
                Mean first-to-latest delta
              </p>
            </div>
          </div>

          {/* 3. Standardised Instrument Dimensions */}
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-navy-900">
              Standardised Satisfaction &amp; Instrument Dimensions (v0.1)
            </h3>
            {menteeFeedback.length < 3 ? (
              <p className="rounded-md border bg-muted/30 p-4 text-xs text-muted-foreground">
                Dimension averages are suppressed until at least 3
                participant-direct responses are collected (currently{" "}
                {menteeFeedback.length}).
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {dimensions.map((d) => (
                  <div key={d.key} className="rounded-md border p-3 text-xs">
                    <p className="text-muted-foreground">{d.label}</p>
                    <p className="mt-1 text-lg font-bold text-navy-900">
                      {d.mean.toFixed(2)} / 5
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      n = {d.count}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Trend Chart */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Satisfaction &amp; Outcome-Confidence Trends
              </CardTitle>
              <CardDescription>
                Monthly programme trajectory.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {trends.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No trend data recorded yet.
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                      <YAxis
                        domain={[1, 5]}
                        ticks={[1, 2, 3, 4, 5]}
                        tick={{ fontSize: 12 }}
                      />
                      <Tooltip />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="satisfaction"
                        name="Satisfaction (1–5)"
                        stroke="#0e7c86"
                        strokeWidth={2.5}
                      />
                      <Line
                        type="monotone"
                        dataKey="outcomeConfidence"
                        name="Outcome Confidence (1–5)"
                        stroke="#1e3a5f"
                        strokeWidth={2.5}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 4. Programme Goal Progress (Small-Cell Suppression < 5) */}
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-navy-900">
              Outcomes — Programme Goal Progress
            </h3>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Outcome Goal</th>
                    <th className="px-4 py-2.5">Sessions Addressing Goal</th>
                    <th className="px-4 py-2.5">Share</th>
                    <th className="px-4 py-2.5">Mean Confidence (1–5)</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {goalProgress.map((g) => (
                    <tr key={g.goalId}>
                      <td className="px-4 py-2.5 font-medium text-navy-900">
                        {g.goalTitle}
                      </td>
                      <td className="px-4 py-2.5">
                        {g.sessionsCount > 0 && g.sessionsCount < 5
                          ? "<5 (suppressed)"
                          : g.sessionsCount}
                      </td>
                      <td className="px-4 py-2.5">{g.sharePercent}%</td>
                      <td className="px-4 py-2.5">
                        {g.sessionsCount >= 5
                          ? g.avgConfidence.toFixed(2)
                          : g.sessionsCount === 0
                            ? "—"
                            : "Suppressed (n < 5)"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 6. Early-Warning & Check-in Summary */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-md border p-4">
              <h3 className="text-sm font-semibold text-navy-900">
                Advisory Early-Warning Summary
              </h3>
              <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
                <li>
                  Advisory flags raised:{" "}
                  <strong className="text-navy-900">{warnings.length}</strong>
                </li>
                <li>
                  Flags reviewed:{" "}
                  <strong className="text-navy-900">{reviewedWarnings}</strong>
                </li>
                <li>
                  Judged relevant in calibration:{" "}
                  <strong className="text-navy-900">{relevantWarnings}</strong>
                </li>
              </ul>
            </div>

            <div className="rounded-md border p-4">
              <h3 className="text-sm font-semibold text-navy-900">
                Coordinator Supportive Check-ins
              </h3>
              <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
                <li>
                  Supportive check-ins held:{" "}
                  <strong className="text-navy-900">{checkIns.length}</strong>
                </li>
                <li>
                  Latest check-in:{" "}
                  <strong className="text-navy-900">
                    {checkIns.length > 0
                      ? checkIns[checkIns.length - 1].date
                      : "None recorded"}
                  </strong>
                </li>
              </ul>
            </div>
          </div>

          {/* 8 & 9. Method, Suppression & Safeguarding */}
          <div className="flex items-start gap-2.5 rounded-md border bg-muted/40 p-4 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <div className="space-y-1">
              <p>
                <strong>Method, Suppression &amp; Traceability:</strong> All
                figures trace directly to Store 1 ({sessions.length} session
                records) and Store 2 ({menteeFeedback.length} participant
                responses). Small-cell suppression applies below 5 sessions per
                goal and below 3 participant responses. No practitioner rankings
                or disciplinary conclusions are included.
              </p>
              <p>
                <strong>Safeguarding Statement:</strong> Urgent welfare and
                safeguarding concerns operate exclusively through{" "}
                {organisation.name}&apos;s own safeguarding procedure (
                {organisation.safeguardingLeadName || "Named Lead to be confirmed"}
                ) outside MentorScope.
              </p>
            </div>
          </div>
        </div>
      </div>
    </CoordinatorLayout>
  );
}
