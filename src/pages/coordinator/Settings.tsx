import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FileText,
  Lock,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UserCheck,
} from "lucide-react";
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
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useDemoUser } from "@/context/DemoUserContext";
import { useProgrammeData } from "@/context/ProgrammeDataContext";
import type { UserRole } from "@/types";

export function SettingsPage() {
  const navigate = useNavigate();
  const { currentUser, updateCurrentUser, deleteCurrentUser } = useDemoUser();
  const {
    organisation,
    governanceSettings,
    auditLogs,
    relationships,
    updateGovernanceSettings,
    updateOrganisationSafeguarding,
    runRetentionDeletion,
    resetProgrammeDataset,
  } = useProgrammeData();

  const [consentText, setConsentText] = useState(
    governanceSettings.consentText
  );
  const [retentionMonths, setRetentionMonths] = useState(
    governanceSettings.retentionMonthsAfterEnd
  );

  const [orgName, setOrgName] = useState(organisation.name);
  const [sgLeadName, setSgLeadName] = useState(
    organisation.safeguardingLeadName
  );
  const [sgLeadEmail, setSgLeadEmail] = useState(
    organisation.safeguardingLeadEmail
  );
  const [sgPhone, setSgPhone] = useState(organisation.safeguardingPhone);
  const [sgConfirmed, setSgConfirmed] = useState(
    organisation.safeguardingPolicyConfirmed
  );

  const [govMsg, setGovMsg] = useState<string | null>(null);
  const [profileName, setProfileName] = useState(currentUser?.fullName ?? "");
  const [profileRole, setProfileRole] = useState<UserRole>(
    currentUser?.role ?? "coordinator"
  );
  const [curPassword, setCurPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmDeleteAcc, setConfirmDeleteAcc] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setConsentText(governanceSettings.consentText);
    setRetentionMonths(governanceSettings.retentionMonthsAfterEnd);
  }, [governanceSettings]);

  useEffect(() => {
    setOrgName(organisation.name);
    setSgLeadName(organisation.safeguardingLeadName);
    setSgLeadEmail(organisation.safeguardingLeadEmail);
    setSgPhone(organisation.safeguardingPhone);
    setSgConfirmed(organisation.safeguardingPolicyConfirmed);
  }, [organisation]);

  const inactiveCount = relationships.filter(
    (r) => r.status === "inactive"
  ).length;

  const handleSaveGovernance = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateGovernanceSettings({
        consentText: consentText.trim(),
        retentionMonthsAfterEnd: Number(retentionMonths),
      });
      setGovMsg("Consent and retention settings saved to Firestore.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSafeguarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateOrganisationSafeguarding({
        name: orgName.trim() || organisation.name,
        safeguardingLeadName: sgLeadName.trim(),
        safeguardingLeadEmail: sgLeadEmail.trim(),
        safeguardingPhone: sgPhone.trim(),
        safeguardingPolicyConfirmed: sgConfirmed,
      });
      setGovMsg("Organisation & safeguarding contact settings saved to Firestore.");
    } finally {
      setBusy(false);
    }
  };

  const handleRetentionDelete = async () => {
    setBusy(true);
    try {
      const removed = await runRetentionDeletion();
      setGovMsg(
        removed > 0
          ? `Deleted ${removed} inactive relationship/session/feedback record(s) from Firestore.`
          : "No inactive records found for deletion."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetDataset = async () => {
    setBusy(true);
    try {
      await resetProgrammeDataset();
      setGovMsg(
        "All operational programme records (panel, sessions, feedback, warnings, check-ins) have been cleared from Firestore."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileName.trim()) {
      setProfileErr("Full name is required.");
      return;
    }
    setBusy(true);
    setProfileErr(null);
    setProfileMsg(null);
    try {
      const updated = await updateCurrentUser({
        fullName: profileName.trim(),
        role: profileRole,
        ...(newPassword ? { currentPassword: curPassword, newPassword } : {}),
      });
      setCurPassword("");
      setNewPassword("");
      setProfileMsg("Account profile updated in Firestore.");
      if (updated.role !== "coordinator") {
        navigate("/coach");
      }
    } catch (err) {
      setProfileErr(
        err instanceof Error ? err.message : "Failed to update profile."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProfile = async () => {
    setBusy(true);
    setProfileErr(null);
    try {
      await deleteCurrentUser();
      navigate("/login");
    } catch (err) {
      setProfileErr(
        err instanceof Error ? err.message : "Failed to delete profile."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <CoordinatorLayout>
      <div className="max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            Governance, Safeguarding &amp; Audit Settings
          </h1>
          <p className="text-sm text-muted-foreground">
            Element F controls persisted in Firestore for {organisation.name}.
          </p>
        </div>

        {govMsg && <Alert variant="success">{govMsg}</Alert>}

        {/* Safeguarding Configuration */}
        <Card className="border-amber-200 bg-amber-50/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-navy-900">
              <ShieldAlert className="h-4 w-4 text-amber-700" />
              Organisation &amp; Out-of-Platform Safeguarding Pathway
            </CardTitle>
            <CardDescription>
              MentorScope redirects safeguarding concerns to your named
              safeguarding lead outside the platform.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveSafeguarding} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="sg-org">Organisation Name</Label>
                  <Input
                    id="sg-org"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sg-lead">Named Safeguarding Lead</Label>
                  <Input
                    id="sg-lead"
                    value={sgLeadName}
                    onChange={(e) => setSgLeadName(e.target.value)}
                    placeholder="e.g. Claire Thornton"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sg-email">Safeguarding Email</Label>
                  <Input
                    id="sg-email"
                    type="email"
                    value={sgLeadEmail}
                    onChange={(e) => setSgLeadEmail(e.target.value)}
                    placeholder="safeguarding@organisation.ac.uk"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sg-phone">Safeguarding Phone</Label>
                  <Input
                    id="sg-phone"
                    value={sgPhone}
                    onChange={(e) => setSgPhone(e.target.value)}
                    placeholder="020 7946 0821"
                  />
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={sgConfirmed}
                  onChange={(e) => setSgConfirmed(e.target.checked)}
                  className="h-4 w-4 accent-teal-600"
                />
                <span>
                  Confirm organisation safeguarding policy &amp; escalation
                  procedure is active (required for under-18 programmes)
                </span>
              </label>
              <Button type="submit" size="sm" disabled={busy}>
                Save Safeguarding Settings
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Consent & Retention */}
        <Card>
          <CardHeader>
            <CardTitle>Consent &amp; Data Retention</CardTitle>
            <CardDescription>
              Displayed to participants before Instrument v0.1 feedback
              submission.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveGovernance} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="consent-text">
                  Participant Consent Information Text
                </Label>
                <Textarea
                  id="consent-text"
                  value={consentText}
                  onChange={(e) => setConsentText(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="retention-period">
                  Retention Period After Programme End
                </Label>
                <Select
                  id="retention-period"
                  value={String(retentionMonths)}
                  onChange={(e) => setRetentionMonths(Number(e.target.value))}
                >
                  <option value="12">12 months after programme end</option>
                  <option value="24">
                    24 months after programme end (Default)
                  </option>
                  <option value="36">36 months after programme end</option>
                </Select>
              </div>

              <Button type="submit" disabled={busy}>
                Save Consent &amp; Retention Settings
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Retention Deletion & Reset */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Trash2 className="h-4 w-4 text-destructive" />
              Retention Deletion &amp; Dataset Reset
            </CardTitle>
            <CardDescription>
              Remove concluded (inactive) relationship records ({inactiveCount}{" "}
              inactive) or reset the operational dataset to empty.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {governanceSettings.lastDeletionAt && (
              <p className="text-xs text-muted-foreground">
                Last deletion:{" "}
                {new Date(governanceSettings.lastDeletionAt).toLocaleString(
                  "en-GB"
                )}{" "}
                ({governanceSettings.deletedRecordCount} records deleted)
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRetentionDelete}
                disabled={inactiveCount === 0 || busy}
              >
                Delete Inactive Relationship Records
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleResetDataset}
                disabled={busy}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Operational Dataset to Empty
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Access Boundaries */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="h-4 w-4 text-teal-700" />
              Data Segregation &amp; Access Boundaries
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              <strong className="text-navy-900">Store 1:</strong> Coaches read
              and write only their own assigned relationships and session
              records.
            </p>
            <p>
              <strong className="text-navy-900">Store 2:</strong>{" "}
              Participant-direct Instrument v0.1 responses are persisted in a
              separate collection never queried in Coach Portal views.
            </p>
          </CardContent>
        </Card>

        {/* Append-Only Audit Log */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4 text-navy-700" />
              Append-Only Audit Log ({auditLogs.length})
            </CardTitle>
            <CardDescription>
              Records create, import, calibration, export, and deletion events.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {auditLogs.length === 0 ? (
              <p className="px-6 py-6 text-sm text-muted-foreground">
                No audit events recorded yet.
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-y bg-muted/70 font-semibold uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2">Timestamp</th>
                      <th className="px-4 py-2">Actor</th>
                      <th className="px-4 py-2">Action</th>
                      <th className="px-4 py-2">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {auditLogs.slice(0, 50).map((evt) => (
                      <tr key={evt.id}>
                        <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                          {new Date(evt.timestamp).toLocaleString("en-GB")}
                        </td>
                        <td className="px-4 py-2">
                          {evt.actorName} ({evt.actorRole})
                        </td>
                        <td className="px-4 py-2 font-mono">{evt.action}</td>
                        <td className="px-4 py-2 text-muted-foreground">
                          {evt.detail}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Current User Profile CRUD */}
        {currentUser && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserCheck className="h-4 w-4 text-navy-700" />
                Account Profile (Firestore <code>users</code>)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {profileMsg && (
                <Alert variant="success" className="mb-3">
                  {profileMsg}
                </Alert>
              )}
              {profileErr && (
                <Alert variant="error" className="mb-3">
                  {profileErr}
                </Alert>
              )}
              <form onSubmit={handleUpdateProfile} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="settings-profile-name">Full Name</Label>
                    <Input
                      id="settings-profile-name"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="settings-profile-role">Role</Label>
                    <Select
                      id="settings-profile-role"
                      value={profileRole}
                      onChange={(e) =>
                        setProfileRole(e.target.value as UserRole)
                      }
                    >
                      <option value="coordinator">Programme Coordinator</option>
                      <option value="coach">Coach / Mentor</option>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="settings-cur-pw">
                      Current Password (if changing)
                    </Label>
                    <Input
                      id="settings-cur-pw"
                      type="password"
                      value={curPassword}
                      onChange={(e) => setCurPassword(e.target.value)}
                      placeholder="Current password"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="settings-new-pw">
                      New Password (min 8 chars)
                    </Label>
                    <Input
                      id="settings-new-pw"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Leave blank to keep password"
                      minLength={newPassword ? 8 : undefined}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap justify-between gap-2 pt-2">
                  {confirmDeleteAcc ? (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={busy}
                        onClick={handleDeleteProfile}
                      >
                        Confirm Delete Account
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmDeleteAcc(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={busy}
                      onClick={() => setConfirmDeleteAcc(true)}
                    >
                      Delete Account Profile
                    </Button>
                  )}
                  <Button type="submit" size="sm" disabled={busy}>
                    {busy ? "Saving..." : "Update Account Profile"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </CoordinatorLayout>
  );
}
