import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Info,
  ThumbsDown,
  ThumbsUp,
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
import { Input, Label, Textarea } from "@/components/ui/input";
import { useProgrammeData } from "@/context/ProgrammeDataContext";
import {
  MVP_WARNING_RULES,
  getWarningLevelLabel,
  getWarningReasonLabel,
} from "@/lib/warningRules";

export function EarlyWarnings() {
  const {
    warnings,
    relationships,
    coaches,
    mentees,
    checkIns,
    recordCheckIn,
    calibrateWarning,
  } = useProgrammeData();

  const [activeRelId, setActiveRelId] = useState<string | null>(null);
  const [checkInDate, setCheckInDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [checkInNotes, setCheckInNotes] = useState("");
  const [checkInOutcome, setCheckInOutcome] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const handleOpenCheckIn = (relationshipId: string) => {
    setActiveRelId(relationshipId);
    setCheckInDate(new Date().toISOString().slice(0, 10));
    setCheckInNotes("");
    setCheckInOutcome("");
    setConfirmation(null);
  };

  const handleSaveCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRelId || !checkInNotes.trim() || !checkInOutcome.trim()) return;
    setBusy(true);
    try {
      await recordCheckIn({
        relationshipId: activeRelId,
        date: checkInDate,
        notes: checkInNotes.trim(),
        outcome: checkInOutcome.trim(),
      });
      setConfirmation(
        `Supportive check-in saved to Firestore for ${activeRelId} and added to the relationship timeline.`
      );
      setActiveRelId(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <CoordinatorLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            Rule-Based Early Warnings
          </h1>
          <p className="text-sm text-muted-foreground">
            Deterministic, explainable signals evaluated in real time from
            session records and independent participant feedback. Advisory only
            — never punitive.
          </p>
        </div>

        {confirmation && <Alert variant="success">{confirmation}</Alert>}

        {/* Transparent Rule Engine Reference */}
        <Card className="border-navy-100 bg-navy-50/50">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm text-navy-900">
              <Info className="h-4 w-4 text-teal-600" />
              Rule-Based Engine Thresholds &amp; Escalation Levels (No AI)
            </CardTitle>
            <CardDescription className="text-xs">
              Levels: <strong>Watch</strong> (1 signal) ·{" "}
              <strong>Review</strong> (2 signals) ·{" "}
              <strong>Priority Review</strong> (3 signals or 2 signals for 8+
              weeks). Flags are suppressed below 3 data points.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            {MVP_WARNING_RULES.map((rule) => (
              <div
                key={rule.reason}
                className="rounded-md border bg-card p-3 text-xs"
              >
                <p className="font-semibold text-navy-900">{rule.label}</p>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  {rule.thresholdDescription}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Active / Reviewed Warnings */}
        <div className="space-y-4">
          {warnings.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                No advisory warnings currently triggered by the rule-based
                engine.
              </CardContent>
            </Card>
          ) : (
            warnings.map((w) => {
              const rel = relationships.find((r) => r.id === w.relationshipId);
              const coach = coaches.find((c) => c.id === rel?.coachId);
              const mentee = mentees.find((m) => m.id === rel?.menteeId);
              const relCheckIns = checkIns.filter(
                (c) => c.relationshipId === w.relationshipId
              );

              return (
                <Card key={w.id}>
                  <CardHeader className="pb-3">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <AlertTriangle className="h-4 w-4 text-amber-600" />
                          <CardTitle className="text-base">
                            {mentee?.identifier ?? w.relationshipId}
                          </CardTitle>
                          <Badge
                            variant={
                              w.level === "priority_review"
                                ? "danger"
                                : w.level === "review"
                                  ? "warning"
                                  : "outline"
                            }
                          >
                            {getWarningLevelLabel(w.level)}
                          </Badge>
                          <Badge
                            variant={
                              w.status === "open" ? "warning" : "success"
                            }
                          >
                            {w.status === "open"
                              ? "Open — For Review"
                              : "Reviewed"}
                          </Badge>
                          {w.signals.map((sig) => (
                            <Badge key={sig} variant="outline">
                              {getWarningReasonLabel(sig)}
                            </Badge>
                          ))}
                        </div>
                        <CardDescription>
                          Relationship: {w.relationshipId} · Coach:{" "}
                          {coach?.name ?? "Assigned Coach"} · Detected:{" "}
                          {w.detectedAt}
                        </CardDescription>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleOpenCheckIn(w.relationshipId)}
                        >
                          Record Check-in
                        </Button>
                        <Link
                          to={`/coordinator/relationships/${w.relationshipId}`}
                        >
                          <Button variant="outline" size="sm">
                            View Timeline
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <ul className="list-disc space-y-1 pl-5 text-sm text-navy-800">
                      {(w.evidenceTrace.length > 0
                        ? w.evidenceTrace
                        : [w.supportingInfo]
                      ).map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>

                    {/* Coordinator Calibration Loop */}
                    <div className="flex flex-wrap items-center gap-2 border-t pt-3 text-xs">
                      <span className="font-medium text-muted-foreground">
                        Threshold calibration feedback:
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          w.relevanceFeedback === "relevant"
                            ? "default"
                            : "outline"
                        }
                        onClick={() => calibrateWarning(w.id, "relevant")}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        Relevant
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          w.relevanceFeedback === "not_relevant"
                            ? "destructive"
                            : "outline"
                        }
                        onClick={() => calibrateWarning(w.id, "not_relevant")}
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                        Not Relevant
                      </Button>
                    </div>

                    {relCheckIns.length > 0 && (
                      <div className="rounded-md border border-emerald-200 bg-emerald-50/50 p-3 text-xs">
                        <p className="flex items-center gap-1.5 font-semibold text-emerald-900">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Latest Supportive Check-in (
                          {relCheckIns[relCheckIns.length - 1].date})
                        </p>
                        <p className="mt-1 text-emerald-800">
                          {relCheckIns[relCheckIns.length - 1].notes} —{" "}
                          <strong>Outcome:</strong>{" "}
                          {relCheckIns[relCheckIns.length - 1].outcome}
                        </p>
                      </div>
                    )}

                    {activeRelId === w.relationshipId && (
                      <form
                        onSubmit={handleSaveCheckIn}
                        className="mt-3 space-y-3 rounded-md border bg-muted/40 p-4"
                      >
                        <p className="text-sm font-semibold text-navy-900">
                          Record Supportive Coordinator Check-in
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label htmlFor={`ci-date-${w.id}`}>
                              Check-in Date
                            </Label>
                            <Input
                              id={`ci-date-${w.id}`}
                              type="date"
                              value={checkInDate}
                              onChange={(e) => setCheckInDate(e.target.value)}
                              required
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor={`ci-outcome-${w.id}`}>
                              Check-in Outcome
                            </Label>
                            <Input
                              id={`ci-outcome-${w.id}`}
                              value={checkInOutcome}
                              onChange={(e) =>
                                setCheckInOutcome(e.target.value)
                              }
                              placeholder="e.g. Supportive call held; goals clarified"
                              required
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`ci-notes-${w.id}`}>
                            Brief Check-in Notes
                          </Label>
                          <Textarea
                            id={`ci-notes-${w.id}`}
                            value={checkInNotes}
                            onChange={(e) => setCheckInNotes(e.target.value)}
                            placeholder="Supportive notes from coordinator review..."
                            required
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setActiveRelId(null)}
                          >
                            Cancel
                          </Button>
                          <Button type="submit" size="sm" disabled={busy}>
                            {busy ? "Saving..." : "Save Check-in"}
                          </Button>
                        </div>
                      </form>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </CoordinatorLayout>
  );
}
