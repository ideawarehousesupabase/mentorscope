import React from "react";
import { Navigate } from "react-router-dom";
import {
  AlertTriangle,
  FileBarChart2,
  LayoutDashboard,
  Settings,
  Target,
  Users,
} from "lucide-react";
import { PortalLayout, type NavItem } from "@/components/layout/PortalLayout";
import { useDemoUser } from "@/context/DemoUserContext";
import { useProgrammeData } from "@/context/ProgrammeDataContext";

const COORDINATOR_NAV: NavItem[] = [
  {
    to: "/coordinator",
    label: "Dashboard",
    icon: <LayoutDashboard className="h-4 w-4" />,
    end: true,
  },
  {
    to: "/coordinator/goals",
    label: "Programme Goals",
    icon: <Target className="h-4 w-4" />,
  },
  {
    to: "/coordinator/panel",
    label: "Mentoring Panel",
    icon: <Users className="h-4 w-4" />,
  },
  {
    to: "/coordinator/warnings",
    label: "Early Warnings",
    icon: <AlertTriangle className="h-4 w-4" />,
  },
  {
    to: "/coordinator/report",
    label: "Impact Report",
    icon: <FileBarChart2 className="h-4 w-4" />,
  },
  {
    to: "/coordinator/settings",
    label: "Settings",
    icon: <Settings className="h-4 w-4" />,
  },
];

export function CoordinatorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { currentUser } = useDemoUser();
  const { organisation, loading, loadError } = useProgrammeData();

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (currentUser.role !== "coordinator") {
    return <Navigate to="/coach" replace />;
  }

  return (
    <PortalLayout
      portalTitle="Coordinator Portal"
      subtitle={organisation.name}
      organisation={organisation}
      navItems={COORDINATOR_NAV}
    >
      {loadError && (
        <div className="mb-4 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          {loadError}
        </div>
      )}
      {loading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading real-time programme data from Firestore...
        </div>
      ) : (
        children
      )}
    </PortalLayout>
  );
}
