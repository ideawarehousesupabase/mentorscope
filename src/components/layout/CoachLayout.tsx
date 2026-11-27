import React from "react";
import { Navigate } from "react-router-dom";
import { ClipboardPlus, History, Users } from "lucide-react";
import { PortalLayout, type NavItem } from "@/components/layout/PortalLayout";
import { useDemoUser } from "@/context/DemoUserContext";
import { useProgrammeData } from "@/context/ProgrammeDataContext";

const COACH_NAV: NavItem[] = [
  {
    to: "/coach",
    label: "My Relationships",
    icon: <Users className="h-4 w-4" />,
    end: true,
  },
  {
    to: "/coach/log-session",
    label: "Log Session",
    icon: <ClipboardPlus className="h-4 w-4" />,
  },
  {
    to: "/coach/history",
    label: "Session History",
    icon: <History className="h-4 w-4" />,
  },
];

export function CoachLayout({ children }: { children: React.ReactNode }) {
  const { currentUser } = useDemoUser();
  const { organisation, resolveCoachProfileForUser, loading, loadError } =
    useProgrammeData();

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (currentUser.role !== "coach") {
    return <Navigate to="/coordinator" replace />;
  }

  const matchedCoach = resolveCoachProfileForUser(
    currentUser.email,
    currentUser.fullName
  );

  return (
    <PortalLayout
      portalTitle="Coach Portal"
      subtitle={
        matchedCoach
          ? `Panel profile: ${matchedCoach.name}`
          : `User: ${currentUser.email}`
      }
      organisation={organisation}
      navItems={COACH_NAV}
    >
      {loadError && (
        <div className="mb-4 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          {loadError}
        </div>
      )}
      {loading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading assigned relationships from Firestore...
        </div>
      ) : (
        children
      )}
    </PortalLayout>
  );
}
