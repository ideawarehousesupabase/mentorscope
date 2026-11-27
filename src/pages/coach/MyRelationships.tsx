import { Link } from "react-router-dom";
import { ArrowRight, ClipboardPlus, Info } from "lucide-react";
import { CoachLayout } from "@/components/layout/CoachLayout";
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
import { useDemoUser } from "@/context/DemoUserContext";
import { useProgrammeData } from "@/context/ProgrammeDataContext";
import { formatUkDate } from "@/lib/utils";

export function MyRelationships() {
  const { currentUser } = useDemoUser();
  const {
    relationships,
    mentees,
    sessions,
    resolveCoachProfileForUser,
  } = useProgrammeData();

  const coachProfile = resolveCoachProfileForUser(
    currentUser?.email,
    currentUser?.fullName
  );

  const myRelationships = coachProfile
    ? relationships.filter((r) => r.coachId === coachProfile.id)
    : [];

  return (
    <CoachLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              My Mentoring Relationships
            </h1>
            <p className="text-sm text-muted-foreground">
              Showing only mentoring relationships assigned to your practitioner
              email ({currentUser?.email}).
            </p>
          </div>
          <Link to="/coach/log-session">
            <Button disabled={myRelationships.length === 0}>
              <ClipboardPlus className="h-4 w-4" />
              Log Session
            </Button>
          </Link>
        </div>

        {!coachProfile ? (
          <Alert variant="info" className="space-y-1">
            <p className="flex items-center gap-1.5 font-semibold">
              <Info className="h-4 w-4" />
              No Panel Relationships Assigned Yet
            </p>
            <p>
              Your practitioner email (<code>{currentUser?.email}</code>) has
              not been added to the Mentoring Panel yet. Ask your Programme
              Coordinator to add you manually or via CSV in the Coordinator
              Panel.
            </p>
          </Alert>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>
                Assigned Relationships ({myRelationships.length})
              </CardTitle>
              <CardDescription>
                Select View History to inspect your own session records.
                Participant-direct feedback is segregated and never exposed to
                coaches.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-y bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Mentee Pseudonym</th>
                      <th className="px-4 py-3">Sessions Recorded</th>
                      <th className="px-4 py-3">Last Session Date</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {myRelationships.map((rel) => {
                      const mentee = mentees.find((m) => m.id === rel.menteeId);
                      const relSessions = sessions
                        .filter((s) => s.relationshipId === rel.id)
                        .sort((a, b) =>
                          b.sessionDate.localeCompare(a.sessionDate)
                        );
                      const lastSession = relSessions[0];

                      return (
                        <tr key={rel.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3 font-medium text-navy-900">
                            {mentee?.identifier ?? rel.menteeId}
                          </td>
                          <td className="px-4 py-3">{relSessions.length}</td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {lastSession
                              ? formatUkDate(lastSession.sessionDate)
                              : "No sessions yet"}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant={
                                rel.status === "active" ? "success" : "outline"
                              }
                            >
                              {rel.status === "active" ? "Active" : "Inactive"}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link to={`/coach/history?relationship=${rel.id}`}>
                              <Button variant="outline" size="sm">
                                View History
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Button>
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                    {myRelationships.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-8 text-center text-muted-foreground"
                        >
                          No relationships assigned to this practitioner yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </CoachLayout>
  );
}
