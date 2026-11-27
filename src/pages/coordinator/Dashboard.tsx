import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Info,
  PlusCircle,
  TrendingUp,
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { useProgrammeData } from "@/context/ProgrammeDataContext";
import {
  calculateDashboardMetrics,
  calculateMonthlyTrends,
} from "@/lib/analytics";
import {
  getWarningLevelLabel,
  getWarningReasonLabel,
} from "@/lib/warningRules";

export function CoordinatorDashboard() {
  const {
    programme,
    relationships,
    sessions,
    menteeFeedback,
    warnings,
    coaches,
    mentees,
  } = useProgrammeData();

  const [periodFilter, setPeriodFilter] = useState<"all" | "90d" | "30d">(
    "all"
  );

  const metrics = calculateDashboardMetrics({
    relationships,
    coaches,
    sessions,
    menteeFeedback,
    warnings,
    periodFilter,
  });

  const trendData = calculateMonthlyTrends({ sessions, menteeFeedback });
  const isEmpty = relationships.length === 0;

  return (
    <CoordinatorLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              Programme Dashboard
            </h1>
            <p className="text-sm text-muted-foreground">
              {programme.name} · {programme.reportingPeriod}
            </p>
          </div>
          <div className="w-full sm:w-48">
            <Select
              aria-label="Filter reporting period"
              value={periodFilter}
              onChange={(e) =>
                setPeriodFilter(e.target.value as "all" | "90d" | "30d")
              }
            >
              <option value="all">Full Reporting Period</option>
              <option value="90d">Last 90 Days</option>
              <option value="30d">Last 30 Days</option>
            </Select>
          </div>
        </div>

        {isEmpty && (
          <Card className="border-dashed border-teal-300 bg-teal-50/40">
            <CardHeader>
              <CardTitle className="text-navy-900">
                Ready for Live Programme Data
              </CardTitle>
              <CardDescription>
                This MVP starts with no mock data. Add coaches and mentoring
                relationships manually or import a CSV to populate real-time
                metrics and rule-based advisory insights.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Link to="/coordinator/goals">
                <Button variant="outline" size="sm">
                  1. Configure Outcome Goals
                </Button>
              </Link>
              <Link to="/coordinator/panel">
                <Button size="sm">
                  <PlusCircle className="h-4 w-4" />
                  2. Add Panel / Import CSV
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}

        {/* Core KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Active Relationships</CardDescription>
              <CardTitle className="text-3xl font-bold text-navy-900">
                {metrics.activeRelationships}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Across {coaches.length} panel practitioner(s)
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Sessions in Period</CardDescription>
              <CardTitle className="text-3xl font-bold text-navy-900">
                {metrics.sessionsInPeriod}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {metrics.practitionerLoggingRate}% coaches logged in last 30d
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Average Satisfaction</CardDescription>
              <CardTitle className="text-3xl font-bold text-teal-700">
                {metrics.avgSatisfaction > 0
                  ? metrics.avgSatisfaction.toFixed(1)
                  : "—"}{" "}
                {metrics.avgSatisfaction > 0 && (
                  <span className="text-base font-normal text-muted-foreground">
                    / 5
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {metrics.hasDirectSatisfaction
                ? `${metrics.feedbackCount} participant-direct response(s)`
                : metrics.sessionsInPeriod > 0
                  ? "Using coach proxy until participant feedback arrives"
                  : "Awaiting feedback"}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Outcome Confidence / Flags</CardDescription>
              <CardTitle className="flex items-baseline gap-2 text-3xl font-bold text-navy-900">
                <span>
                  {metrics.outcomeConfidenceDelta >= 0 ? "+" : ""}
                  {metrics.outcomeConfidenceDelta.toFixed(1)}
                </span>
                <span className="text-sm font-medium text-amber-700">
                  · {metrics.flaggedRelationshipsCount} flagged
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-center gap-1 text-xs text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5 text-teal-600" />
              <span>
                {metrics.openWarningsCount} warning(s) awaiting review
              </span>
            </CardContent>
          </Card>
        </div>

        {/* Satisfaction & Outcome-Confidence Trend Chart */}
        <Card>
          <CardHeader>
            <CardTitle>
              Satisfaction &amp; Outcome-Confidence Trend (Real-Time)
            </CardTitle>
            <CardDescription>
              Calculated dynamically from persisted Store 2 participant
              responses (falling back to Store 1 proxy ratings only where no
              participant response exists for that month).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {trendData.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted-foreground">
                No session or participant feedback records yet. Log sessions or
                import a CSV to see monthly trends.
              </p>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={trendData}
                    margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
                  >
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
                      dot={{ r: 4, fill: "#0e7c86" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="outcomeConfidence"
                      name="Outcome Confidence (1–5)"
                      stroke="#1e3a5f"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: "#1e3a5f" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Flagged Relationships */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Flagged Relationships (Rule-Based Advisory Engine)
              </CardTitle>
              <CardDescription>
                Generated in real time from deterministic thresholds—no AI and
                no coach rankings.
              </CardDescription>
            </div>
            <Link to="/coordinator/warnings">
              <Button variant="outline" size="sm">
                View All Warnings
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {warnings.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                No active advisory flags under the rule-based thresholds.
              </p>
            ) : (
              <div className="divide-y">
                {warnings.map((w) => {
                  const rel = relationships.find(
                    (r) => r.id === w.relationshipId
                  );
                  const mentee = mentees.find((m) => m.id === rel?.menteeId);
                  const coach = coaches.find((c) => c.id === rel?.coachId);

                  return (
                    <div
                      key={w.id}
                      className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-navy-900">
                            {mentee?.identifier ?? w.relationshipId}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            with {coach?.name ?? "Coach"}
                          </span>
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
                            {w.status === "open" ? "Needs Review" : "Reviewed"}
                          </Badge>
                          {w.signals.map((sig) => (
                            <Badge key={sig} variant="outline">
                              {getWarningReasonLabel(sig)}
                            </Badge>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {w.supportingInfo}
                        </p>
                      </div>
                      <Link
                        to={`/coordinator/relationships/${w.relationshipId}`}
                      >
                        <Button variant="outline" size="sm">
                          View Timeline
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex items-start gap-2.5 rounded-md border bg-card px-4 py-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
          <p>
            <strong>Advisory-Only Design:</strong> MentorScope never ranks
            coaches or issues automated disciplinary conclusions. All signals
            are deterministic and require human coordinator judgement.
          </p>
        </div>
      </div>
    </CoordinatorLayout>
  );
}
