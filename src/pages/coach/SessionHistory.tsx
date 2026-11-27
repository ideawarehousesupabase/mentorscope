import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronDown, ChevronUp, Lock } from "lucide-react";
import { CoachLayout } from "@/components/layout/CoachLayout";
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
import { useDemoUser } from "@/context/DemoUserContext";
import { useProgrammeData } from "@/context/ProgrammeDataContext";
import { formatUkDate } from "@/lib/utils";

export function SessionHistory() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedRelParam = searchParams.get("relationship") ?? "all";

  const { currentUser } = useDemoUser();
  const {
    relationships,
    mentees,
    sessions,
    programme,
    resolveCoachProfileForUser,
  } = useProgrammeData();

  const coachProfile = resolveCoachProfileForUser(
    currentUser?.email,
    currentUser?.fullName
  );
  const myRelationships = coachProfile
    ? relationships.filter((r) => r.coachId === coachProfile.id)
    : [];
  const myRelationshipIds = new Set(myRelationships.map((r) => r.id));

  const [expandedId, setExpandedId] = useState<string | null>(null);

  const goalMap = new Map(
    programme.outcomeGoals.map((g) => [g.id, g.title])
  );

  const mySessions = sessions
    .filter((s) => myRelationshipIds.has(s.relationshipId))
    .filter((s) =>
      selectedRelParam === "all" ? true : s.relationshipId === selectedRelParam
    )
    .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));

  return (
    <CoachLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              My Session History
            </h1>
            <p className="text-sm text-muted-foreground">
              Persisted session records logged by you (manual or CSV import).
            </p>
          </div>
          <div className="w-full sm:w-64">
            <Select
              aria-label="Filter by assigned relationship"
              value={selectedRelParam}
              onChange={(e) => {
                const val = e.target.value;
                if (val === "all") {
                  setSearchParams({});
                } else {
                  setSearchParams({ relationship: val });
                }
              }}
            >
              <option value="all">All Assigned Relationships</option>
              {myRelationships.map((rel) => {
                const mentee = mentees.find((m) => m.id === rel.menteeId);
                return (
                  <option key={rel.id} value={rel.id}>
                    {mentee?.identifier ?? rel.menteeId}
                  </option>
                );
              })}
            </Select>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-md border bg-card px-4 py-2.5 text-xs text-muted-foreground">
          <Lock className="h-3.5 w-3.5 shrink-0 text-teal-700" />
          <span>
            Store 1 access only: your session records are shown here;
            independent participant responses in Store 2 remain hidden.
          </span>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Recorded Sessions ({mySessions.length})</CardTitle>
            <CardDescription>
              Select View Note to read your progress note.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {mySessions.length === 0 ? (
              <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                No session records logged yet.
              </p>
            ) : (
              <div className="divide-y">
                {mySessions.map((sess) => {
                  const rel = myRelationships.find(
                    (r) => r.id === sess.relationshipId
                  );
                  const mentee = mentees.find((m) => m.id === rel?.menteeId);
                  const isOpen = expandedId === sess.id;

                  return (
                    <div key={sess.id} className="p-4">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-navy-900">
                              {formatUkDate(sess.sessionDate)}
                            </span>
                            <span className="text-sm text-muted-foreground">
                              · {mentee?.identifier ?? sess.relationshipId}
                            </span>
                            <Badge variant="outline">
                              {sess.durationMinutes} min
                            </Badge>
                            {sess.source === "csv_import" && (
                              <Badge variant="secondary">CSV Import</Badge>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {sess.goalIds.map((gid) => (
                              <Badge key={gid} variant="secondary">
                                {goalMap.get(gid) ?? gid}
                              </Badge>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <div className="text-xs text-muted-foreground">
                            Proxy Sat:{" "}
                            <strong className="text-navy-900">
                              {sess.satisfaction}/5
                            </strong>{" "}
                            · Confidence:{" "}
                            <strong className="text-navy-900">
                              {sess.outcomeConfidence}/5
                            </strong>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setExpandedId(isOpen ? null : sess.id)
                            }
                          >
                            {isOpen ? (
                              <>
                                Hide Note
                                <ChevronUp className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              <>
                                View Note
                                <ChevronDown className="h-3.5 w-3.5" />
                              </>
                            )}
                          </Button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="mt-3 rounded-md border bg-muted/40 p-3 text-sm text-navy-800">
                          <p className="text-xs font-semibold uppercase text-muted-foreground">
                            Progress Note
                          </p>
                          <p className="mt-1">{sess.progressNote}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </CoachLayout>
  );
}
