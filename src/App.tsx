import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { DemoUserProvider, useDemoUser } from "@/context/DemoUserContext";
import { ProgrammeDataProvider } from "@/context/ProgrammeDataContext";
import { RegisterPage } from "@/pages/RegisterPage";
import { LoginPage } from "@/pages/LoginPage";
import { CoordinatorDashboard } from "@/pages/coordinator/Dashboard";
import { ProgrammeGoals } from "@/pages/coordinator/ProgrammeGoals";
import { MentoringPanel } from "@/pages/coordinator/MentoringPanel";
import { EarlyWarnings } from "@/pages/coordinator/EarlyWarnings";
import { RelationshipTimeline } from "@/pages/coordinator/RelationshipTimeline";
import { ImpactReport } from "@/pages/coordinator/ImpactReport";
import { SettingsPage } from "@/pages/coordinator/Settings";
import { MyRelationships } from "@/pages/coach/MyRelationships";
import { LogSession } from "@/pages/coach/LogSession";
import { SessionHistory } from "@/pages/coach/SessionHistory";
import { FeedbackPage } from "@/pages/mentee/FeedbackPage";

function RootRedirect() {
  const { currentUser } = useDemoUser();
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  return (
    <Navigate
      to={currentUser.role === "coordinator" ? "/coordinator" : "/coach"}
      replace
    />
  );
}

export function App() {
  return (
    <DemoUserProvider>
      <ProgrammeDataProvider>
        <BrowserRouter>
          <Routes>
            {/* Root & Auth */}
            <Route path="/" element={<RootRedirect />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />

            {/* Standalone Mentee Feedback (no login required) */}
            <Route
              path="/feedback/:relationshipId"
              element={<FeedbackPage />}
            />

            {/* Coordinator Portal */}
            <Route path="/coordinator" element={<CoordinatorDashboard />} />
            <Route path="/coordinator/goals" element={<ProgrammeGoals />} />
            <Route path="/coordinator/panel" element={<MentoringPanel />} />
            <Route path="/coordinator/warnings" element={<EarlyWarnings />} />
            <Route
              path="/coordinator/relationships/:relationshipId"
              element={<RelationshipTimeline />}
            />
            <Route path="/coordinator/report" element={<ImpactReport />} />
            <Route path="/coordinator/settings" element={<SettingsPage />} />

            {/* Coach Portal */}
            <Route path="/coach" element={<MyRelationships />} />
            <Route path="/coach/log-session" element={<LogSession />} />
            <Route path="/coach/history" element={<SessionHistory />} />

            {/* Fallback */}
            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </BrowserRouter>
      </ProgrammeDataProvider>
    </DemoUserProvider>
  );
}

export default App;
