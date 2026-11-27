import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, Lock, ShieldAlert } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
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
import { Label, Textarea } from "@/components/ui/input";
import { useProgrammeData } from "@/context/ProgrammeDataContext";
import { detectSafeguardingCautionKeyword } from "@/lib/safeguarding";
import { getMenteeById, getRelationshipById } from "@/services/mvpStoreService";
import type { InstrumentScores, MenteeProfile, Relationship } from "@/types";

const INSTRUMENT_ITEMS: Array<{
  key: keyof InstrumentScores;
  number: number;
  prompt: string;
  dimension: string;
}> = [
  {
    key: "listening",
    number: 1,
    prompt: "I felt listened to and respected in our sessions.",
    dimension: "Listening & acceptance",
  },
  {
    key: "empowerment",
    number: 2,
    prompt: "I was supported to make my own choices.",
    dimension: "Empowerment & development",
  },
  {
    key: "authenticity",
    number: 3,
    prompt: "I could be open and trusted my mentor/coach.",
    dimension: "Authenticity & trust",
  },
  {
    key: "directionFocus",
    number: 4,
    prompt: "Our sessions stayed focused on what I want to achieve.",
    dimension: "Direction & accountability",
  },
  {
    key: "goalProgress",
    number: 5,
    prompt: "I have made progress on my goal since we started.",
    dimension: "Direction & accountability",
  },
  {
    key: "outcomeConfidence",
    number: 6,
    prompt: "I feel more confident that I can achieve my goal.",
    dimension: "Outcome confidence",
  },
  {
    key: "overallSatisfaction",
    number: 7,
    prompt: "Overall, I am satisfied with this mentoring/coaching relationship.",
    dimension: "Overall satisfaction",
  },
];

export function FeedbackPage() {
  const { relationshipId } = useParams<{ relationshipId: string }>();
  const {
    organisation,
    programme,
    relationships,
    mentees,
    governanceSettings,
    submitMenteeFeedback,
  } = useProgrammeData();

  const [relationship, setRelationship] = useState<Relationship | null>(null);
  const [mentee, setMentee] = useState<MenteeProfile | null>(null);
  const [resolving, setResolving] = useState(true);

  const [scores, setScores] = useState<Partial<InstrumentScores>>({});
  const [optionalComment, setOptionalComment] = useState("");
  const [consentAgreed, setConsentAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    async function resolveTarget() {
      if (!relationshipId) {
        if (active) setResolving(false);
        return;
      }
      const inCtx = relationships.find((r) => r.id === relationshipId);
      if (inCtx) {
        if (active) {
          setRelationship(inCtx);
          setMentee(mentees.find((m) => m.id === inCtx.menteeId) ?? null);
          setResolving(false);
        }
        return;
      }
      try {
        const fetchedRel = await getRelationshipById(relationshipId);
        if (fetchedRel && active) {
          setRelationship(fetchedRel);
          const fetchedMentee = await getMenteeById(fetchedRel.menteeId);
          if (active) setMentee(fetchedMentee);
        }
      } finally {
        if (active) setResolving(false);
      }
    }
    void resolveTarget();
    return () => {
      active = false;
    };
  }, [relationshipId, relationships, mentees]);

  const showSafeguardingBanner =
    detectSafeguardingCautionKeyword(optionalComment);

  const handleSetScore = (key: keyof InstrumentScores, val: number) => {
    setScores((prev) => ({ ...prev, [key]: val }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!relationship) {
      setError("Invalid feedback link.");
      return;
    }

    if (!consentAgreed) {
      setError("Please confirm the participant consent notice before submitting.");
      return;
    }

    const missing = INSTRUMENT_ITEMS.filter(
      (item) => scores[item.key] === undefined
    );
    if (missing.length > 0) {
      setError(
        `Please rate all 7 statements (missing item ${missing.map((m) => m.number).join(", ")}).`
      );
      return;
    }

    const completeScores = scores as InstrumentScores;
    const values = Object.values(completeScores);
    const compositeScore = Number(
      (values.reduce((sum, v) => sum + v, 0) / values.length).toFixed(2)
    );

    setSubmitting(true);
    try {
      await submitMenteeFeedback({
        relationshipId: relationship.id,
        instrumentVersion: "v0.1",
        scores: completeScores,
        compositeScore,
        satisfaction: completeScores.overallSatisfaction,
        outcomeConfidence: completeScores.outcomeConfidence,
        optionalComment: optionalComment.trim() || undefined,
      });
      setSubmitted(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save feedback to Firestore."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-xl space-y-5">
        <div className="flex items-center justify-between">
          <BrandLogo />
          <Badge variant="secondary">Instrument v0.1 · 1-Min Check-in</Badge>
        </div>

        {resolving ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Loading feedback form...
            </CardContent>
          </Card>
        ) : !relationship ? (
          <Card>
            <CardHeader>
              <CardTitle>Feedback Link Not Found</CardTitle>
              <CardDescription>
                No mentoring relationship matched identifier{" "}
                <code>{relationshipId}</code>. Ask your programme coordinator
                for a valid relationship link from the Mentoring Panel.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Link to="/login" className="block">
                <Button variant="outline" className="w-full">
                  Go to Portal Sign In
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-xl text-navy-900">
                Mentoring Session Feedback
              </CardTitle>
              <CardDescription>
                {programme.name} ·{" "}
                {mentee?.identifier ?? relationship.id}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-start gap-2.5 rounded-md border border-teal-200 bg-teal-50/70 p-3 text-xs text-teal-900">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                <div>
                  <p className="font-semibold">
                    Your answers go to the programme team, not your mentor/coach.
                  </p>
                  <p className="mt-1 text-teal-800">
                    {governanceSettings.consentText}
                  </p>
                </div>
              </div>

              {submitted ? (
                <div className="space-y-4 py-4 text-center">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-teal-600" />
                  <div className="space-y-1">
                    <h2 className="text-lg font-semibold text-navy-900">
                      Thank You — Feedback Recorded
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Your independent response has been saved securely in the
                      segregated participant store and immediately updates
                      programme-level trends and rule-based advisory checks.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setScores({});
                        setOptionalComment("");
                        setConsentAgreed(false);
                        setSubmitted(false);
                      }}
                    >
                      Submit Another Check-in
                    </Button>
                    <Link to="/login">
                      <Button variant="secondary" className="w-full sm:w-auto">
                        Coordinator Login
                      </Button>
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  {error && <Alert variant="error">{error}</Alert>}

                  <p className="text-xs text-muted-foreground">
                    Scale: <strong>1</strong> = Strongly disagree ·{" "}
                    <strong>3</strong> = Neutral · <strong>5</strong> = Strongly
                    agree
                  </p>

                  {INSTRUMENT_ITEMS.map((item) => {
                    const selected = scores[item.key];
                    return (
                      <div key={item.key} className="space-y-2 border-b pb-4">
                        <Label className="block text-sm font-semibold text-navy-900">
                          {item.number}. {item.prompt}
                        </Label>
                        <div className="grid grid-cols-5 gap-2">
                          {[1, 2, 3, 4, 5].map((value) => (
                            <button
                              key={value}
                              type="button"
                              onClick={() => handleSetScore(item.key, value)}
                              className={`rounded-md border py-2.5 text-sm font-semibold transition-colors ${
                                selected === value
                                  ? "border-teal-600 bg-teal-600 text-white"
                                  : "border-input bg-background text-navy-900 hover:bg-muted"
                              }`}
                            >
                              {value}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}

                  {/* Optional Item 8 */}
                  <div className="space-y-1.5">
                    <Label htmlFor="mentee-comment">
                      8. Is there anything that would make these sessions more
                      useful? (optional)
                    </Label>
                    <Textarea
                      id="mentee-comment"
                      value={optionalComment}
                      onChange={(e) => setOptionalComment(e.target.value)}
                      placeholder="Optional note for the programme team (never shown to your mentor). Please avoid health or sensitive personal details."
                      maxLength={400}
                    />
                  </div>

                  {showSafeguardingBanner && (
                    <Alert variant="warning" className="space-y-1">
                      <p className="flex items-center gap-1.5 font-semibold">
                        <ShieldAlert className="h-4 w-4" />
                        Safeguarding Reminder
                      </p>
                      <p className="text-xs">
                        MentorScope is not monitored as an emergency or
                        safeguarding channel. If you or someone else is unsafe,
                        please contact{" "}
                        <strong>
                          {organisation.safeguardingLeadName ||
                            "your organisation's safeguarding team"}
                        </strong>{" "}
                        ({organisation.safeguardingPhone || "or call 999 in an emergency"}).
                      </p>
                    </Alert>
                  )}

                  <label className="flex cursor-pointer items-start gap-2.5 rounded-md border bg-muted/30 p-3 text-xs">
                    <input
                      type="checkbox"
                      checked={consentAgreed}
                      onChange={(e) => setConsentAgreed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-teal-600"
                    />
                    <span>
                      I understand that my feedback goes directly to the
                      programme team separately from my mentor&apos;s notes and
                      will be used in anonymised programme reporting.
                    </span>
                  </label>

                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={submitting}
                  >
                    {submitting ? "Submitting..." : "Submit Feedback"}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
