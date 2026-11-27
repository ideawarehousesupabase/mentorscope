import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Lock,
  MessageSquareHeart,
} from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { useProgrammeData } from "@/context/ProgrammeDataContext";
import { buildCoordinatorPreReviewSummary } from "@/lib/analytics";
import { formatUkDate } from "@/lib/utils";
import {
  getWarningLevelLabel,
  getWarningReasonLabel,
} from "@/lib/warningRules";

interface TimelineEvent {
  id: string;
  date: string;
  type: "session" | "feedback" | "warning" | "checkin";
  title: string;
  detail: string;
  meta?: string;
}

export function RelationshipTimeline() {
  const { relationshipId } = useParams<{ relationshipId: string }>();
  const {
    relationships,
    coaches,
    mentees,
    programme,
    sessions,
    menteeFeedback,
    warnings,
    checkIns,
    recordCheckIn,
  } = useProgrammeData();

  const relationship = relationships.find((r) => r.id === relationshipId);
  const coach = coaches.find((c) => c.id === relationship?.coachId);
  const mentee = mentees.find((m) => m.id === relationship?.menteeId);

  const relSessions = sessions
    .filter((s) => s.relationshipId === relationshipId)
    .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate));

  const relFeedback = menteeFeedback
    .filter((f) => f.relationshipId === relationshipId)
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));

  const relWarnings = warnings.filter(
    (w) => w.relationshipId === relationshipId
  );

  const relCheckIns = checkIns
    .filter((c) => c.relationshipId === relationshipId)
    .sort((a, b) => a.date.localeCompare(b.date));

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [outcome, setOutcome] = useState("");
  const [busy, setBusy] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  if (!relationship) {
    return (
      <CoordinatorLayout>
        <Card>
          <CardHeader>
            <CardTitle>Relationship Not Found</CardTitle>
            <CardDescription>
              No relationship matched ID <code>{relationshipId}</code>.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/coordinator/panel">
              <Button variant="outline">Back to Mentoring Panel</Button>
            </Link>
          </CardContent>
        </Card>
      </CoordinatorLayout>
    );
  }

  const goalLookup = new Map(
    programme.outcomeGoals.map((g) => [g.id, g.title])
  );

  const preReviewSummary = buildCoordinatorPreReviewSummary({
    sessions: relSessions,
    menteeFeedback: relFeedback,
    warnings: relWarnings,
    checkIns: relCheckIns,
  });

  const feedbackSuppressed = relFeedback.length > 0 && relFeedback.length < 3;

  const timelineEvents: TimelineEvent[] = [
    ...relSessions.map((s) => ({
      id: s.id,
      date: s.sessionDate,
      type: "session" as const,
      title: `Coach Session Record (${s.durationMinutes} min${s.source === "csv_import" ? " · CSV" : ""})`,
      detail: s.progressNote,
      meta: `Goals: ${
        s.goalIds.map((id) => goalLookup.get(id) ?? id).join(", ") || "None"
      } · Confidence ${s.outcomeConfidence}/5 · Proxy Sat ${s.satisfaction}/5`,
    })),
    ...relFeedback.map((f) => ({
      id: f.id,
      date: f.submittedAt,
      type: "feedback" as const,
      title: "Independent Participant Check-in (Store 2)",
      detail: f.optionalComment
        ? `Comment: "${f.optionalComment}"`
        : "No optional comment submitted.",
      meta:
        relFeedback.length >= 3
          ? `Satisfaction ${f.satisfaction}/5 · Outcome Confidence ${f.outcomeConfidence}/5 · Instrument mean ${f.compositeScore}/5`
          : "Individual response count logged (scores suppressed below 3 responses for confidentiality).",
    })),
    ...relWarnings.map((w) => ({
      id: w.id,
      date: w.detectedAt,
      type: "warning" as const,
      title: `Advisory Warning (${getWarningLevelLabel(w.level)}): ${w.signals.map(getWarningReasonLabel).join(" + ")}`,
      detail: w.supportingInfo,
      meta: `Status: ${w.status === "open" ? "Open" : "Reviewed"}`,
    })),
    ...relCheckIns.map((c) => ({
      id: c.id,
      date: c.date,
      type: "checkin" as const,
      title: "Coordinator Supportive Check-in",
      detail: c.notes,
      meta: `Outcome: ${c.outcome}`,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const trendSeries = relSessions.map((s, i) => ({
    label: `S${i + 1} (${s.sessionDate.slice(5)})`,
    coachProxy: s.satisfaction,
    outcomeConfidence: s.outcomeConfidence,
  }));

  const feedbackSeries =
    relFeedback.length >= 3
      ? relFeedback.map((f, i) => ({
          label: `F${i + 1} (${f.submittedAt.slice(5)})`,
          menteeSatisfaction: f.satisfaction,
          menteeConfidence: f.outcomeConfidence,
        }))
      : [];

  const handleRecordCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim() || !outcome.trim()) return;
    setBusy(true);
    try {
      await recordCheckIn({
        relationshipId: relationship.id,
        date,
        notes: notes.trim(),
        outcome: outcome.trim(),
      });
      setNotes("");
      setOutcome("");
      setSavedMsg(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <CoordinatorLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <Link
              to="/coordinator/panel"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-navy-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Mentoring Panel
            </Link>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              Relationship Timeline · {mentee?.identifier}
            </h1>
            <p className="text-sm text-muted-foreground">
              ID: {relationship.id} · Coach: {coach?.name} · Started{" "}
              {formatUkDate(relationship.startedAt)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant={
                relationship.status === "active" ? "success" : "outline"
              }
            >
              {relationship.status === "active" ? "Active" : "Inactive"}
            </Badge>
            <Link to={`/feedback/${relationship.id}`}>
              <Button variant="outline" size="sm">
                Open Mentee Feedback Link
              </Button>
            </Link>
          </div>
        </div>

        {/* Rule-Based Coordinator Pre-Review Summary (Business Plan Element E) */}
        <Card className="border-navy-200 bg-navy-50/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-navy-900">
              Coordinator Pre-Review Summary (Rule-Generated)
            </CardTitle>
            <CardDescription>
              Automatic deterministic summary compiled from Store 1 &amp; Store
              2 records.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1 pl-5 text-sm text-navy-800">
              {preReviewSummary.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* Architectural Separation Notice */}
        <div className="flex items-start gap-2.5 rounded-md border border-teal-200 bg-teal-50/70 px-4 py-3 text-xs text-teal-900">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
          <p>
            <strong>Store Separation &amp; Small-Number Protection:</strong>{" "}
            Coach session notes (Store 1) and participant feedback (Store 2) are
            stored separately. Relationship-level participant score averages are
            suppressed whenever fewer than 3 participant responses exist.
          </p>
        </div>

        {/* Trends Row */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                Session Ratings Trend (Store 1)
              </CardTitle>
              <CardDescription>
                Outcome confidence and coach reflection proxy per session
              </CardDescription>
            </CardHeader>
            <CardContent>
              {trendSeries.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No sessions recorded yet.
                </p>
              ) : (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis
                        domain={[1, 5]}
                        ticks={[1, 2, 3, 4, 5]}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line
                        type="monotone"
                        dataKey="outcomeConfidence"
                        name="Outcome Confidence"
                        stroke="#14919b"
                        strokeWidth={2}
                      />
                      <Line
                        type="monotone"
                        dataKey="coachProxy"
                        name="Coach Proxy"
                        stroke="#1e3a5f"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                Independent Participant Trend (Store 2)
              </CardTitle>
              <CardDescription>
                Direct participant ratings (hidden from coach)
              </CardDescription>
            </CardHeader>
            <CardContent>
              {feedbackSuppressed ? (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  {relFeedback.length} participant response(s) recorded.
                  Individual scores are suppressed below 3 responses.
                </div>
              ) : feedbackSeries.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No participant-direct feedback submitted yet.
                </p>
              ) : (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={feedbackSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis
                        domain={[1, 5]}
                        ticks={[1, 2, 3, 4, 5]}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line
                        type="monotone"
                        dataKey="menteeSatisfaction"
                        name="Mentee Satisfaction"
                        stroke="#0e7c86"
                        strokeWidth={2}
                      />
                      <Line
                        type="monotone"
                        dataKey="menteeConfidence"
                        name="Mentee Confidence"
                        stroke="#d97706"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Chronological Timeline + Check-in Form */}
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Chronological History</CardTitle>
              <CardDescription>
                Sessions, independent feedback, advisory warnings and
                coordinator check-ins.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {timelineEvents.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No timeline events recorded yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {timelineEvents.map((ev) => {
                    const icon = {
                      session: (
                        <ClipboardList className="h-4 w-4 text-navy-700" />
                      ),
                      feedback: (
                        <MessageSquareHeart className="h-4 w-4 text-teal-600" />
                      ),
                      warning: (
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                      ),
                      checkin: (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ),
                    }[ev.type];

                    const borderClass = {
                      session: "border-l-navy-700",
                      feedback: "border-l-teal-600 bg-teal-50/30",
                      warning: "border-l-amber-500 bg-amber-50/40",
                      checkin: "border-l-emerald-600 bg-emerald-50/30",
                    }[ev.type];

                    return (
                      <div
                        key={ev.id}
                        className={`rounded-md border border-l-4 p-3.5 ${borderClass}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                            {icon}
                            <span>{ev.title}</span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <Calendar className="h-3 w-3" />
                            {formatUkDate(ev.date)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm text-navy-800">
                          {ev.detail}
                        </p>
                        {ev.meta && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {ev.meta}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="h-fit">
            <CardHeader>
              <CardTitle>Record Supportive Check-in</CardTitle>
              <CardDescription>
                Persisted to Firestore; marks open warnings reviewed.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {savedMsg && (
                <Alert variant="success" className="mb-4">
                  Check-in saved to timeline.
                </Alert>
              )}
              <form onSubmit={handleRecordCheckIn} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="tl-checkin-date">Check-in Date</Label>
                  <Input
                    id="tl-checkin-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tl-checkin-notes">Check-in Notes</Label>
                  <Textarea
                    id="tl-checkin-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Summary of supportive check-in..."
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tl-checkin-outcome">Check-in Outcome</Label>
                  <Input
                    id="tl-checkin-outcome"
                    value={outcome}
                    onChange={(e) => setOutcome(e.target.value)}
                    placeholder="e.g. Next session scheduled; goals realigned"
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Saving..." : "Save Check-in"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </CoordinatorLayout>
  );
}
