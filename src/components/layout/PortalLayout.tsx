import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { LogOut, Menu, Phone, ShieldAlert, UserCog, X } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { useDemoUser } from "@/context/DemoUserContext";
import type { Organisation, UserRole } from "@/types";

export interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

export function PortalLayout({
  portalTitle,
  subtitle,
  organisation,
  navItems,
  children,
}: {
  portalTitle: string;
  subtitle: string;
  organisation?: Organisation;
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  const { currentUser, logout, updateCurrentUser, deleteCurrentUser } =
    useDemoUser();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [safeguardingOpen, setSafeguardingOpen] = useState(false);

  const [editName, setEditName] = useState(currentUser?.fullName ?? "");
  const [editRole, setEditRole] = useState<UserRole>(
    currentUser?.role ?? "coordinator"
  );
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const handleOpenProfile = () => {
    if (currentUser) {
      setEditName(currentUser.fullName);
      setEditRole(currentUser.role);
    }
    setCurrentPassword("");
    setNewPassword("");
    setConfirmDelete(false);
    setProfileMessage(null);
    setProfileError(null);
    setProfileOpen(true);
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) {
      setProfileError("Full name is required.");
      return;
    }
    setProfileBusy(true);
    setProfileError(null);
    setProfileMessage(null);
    try {
      const updated = await updateCurrentUser({
        fullName: editName.trim(),
        role: editRole,
        ...(newPassword
          ? { currentPassword, newPassword }
          : {}),
      });
      setCurrentPassword("");
      setNewPassword("");
      setProfileMessage("Account profile updated in Firestore.");
      if (updated.role !== currentUser?.role) {
        setProfileOpen(false);
        navigate(updated.role === "coordinator" ? "/coordinator" : "/coach");
      }
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Failed to update profile."
      );
    } finally {
      setProfileBusy(false);
    }
  };

  const handleDeleteProfile = async () => {
    setProfileBusy(true);
    setProfileError(null);
    try {
      await deleteCurrentUser();
      setProfileOpen(false);
      navigate("/login");
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Failed to delete profile."
      );
    } finally {
      setProfileBusy(false);
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <NavLink to="/" className="focus:outline-none">
            <BrandLogo />
          </NavLink>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-md border border-navy-100 bg-navy-50/70 px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-navy-900">
              {portalTitle}
            </span>
            <Badge variant="secondary" className="text-[10px]">
              MVP Live
            </Badge>
          </div>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {subtitle}
          </p>
        </div>

        <nav className="space-y-1" aria-label="Portal navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-navy-900 text-white"
                    : "text-navy-700 hover:bg-muted"
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="space-y-2 border-t pt-4">
        {/* Out-of-platform Safeguarding Pathway (Business Plan Section 4.5) */}
        <button
          type="button"
          onClick={() => setSafeguardingOpen(true)}
          className="flex w-full items-center gap-2 rounded-md border border-amber-200 bg-amber-50/70 px-3 py-2 text-left text-xs font-medium text-amber-900 hover:bg-amber-100/70"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
          <span>Concern about someone&apos;s safety?</span>
        </button>

        {currentUser && (
          <div className="rounded-md bg-muted/60 px-3 py-2 text-xs">
            <div className="truncate font-semibold text-navy-900">
              {currentUser.fullName}
            </div>
            <div className="truncate text-muted-foreground">
              {currentUser.email}
            </div>
          </div>
        )}
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1 justify-start"
            onClick={handleOpenProfile}
          >
            <UserCog className="h-3.5 w-3.5" />
            Profile
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleLogout}
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Top mobile header */}
      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-card px-4 lg:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="rounded-md p-1.5 text-navy-900 hover:bg-muted"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <BrandLogo />
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">MVP Live</Badge>
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <div className="flex min-h-screen w-full">
        {/* Desktop sidebar */}
        <aside className="no-print hidden w-64 shrink-0 border-r bg-card lg:block lg:min-h-screen">
          <div className="sticky top-0 h-screen overflow-y-auto">
            {sidebarContent}
          </div>
        </aside>

        {/* Mobile drawer */}
        {mobileMenuOpen && (
          <div className="no-print fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-navy-900/40"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-50 w-72 max-w-[85vw] bg-card shadow-xl">
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main content */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      {/* Safeguarding Pathway Modal (Out-of-Platform Escalation) */}
      {safeguardingOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-navy-900/50 p-4">
          <div className="w-full max-w-md rounded-lg border bg-card p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-navy-900">
                <ShieldAlert className="h-5 w-5 text-amber-700" />
                Safeguarding Escalation Pathway
              </h2>
              <button
                type="button"
                onClick={() => setSafeguardingOpen(false)}
                className="rounded p-1 text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-3 text-sm text-navy-800">
              <p>
                MentorScope does <strong>not</strong> log or escalate urgent
                safeguarding disclosures inside an internal queue. If a
                participant discloses risk of harm, follow your
                organisation&apos;s safeguarding procedure immediately outside
                this platform.
              </p>
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs">
                <p className="font-semibold text-navy-900">
                  Designated Safeguarding Lead (
                  {organisation?.name ?? "Commissioning Organisation"}):
                </p>
                <p className="mt-1">
                  {organisation?.safeguardingLeadName ||
                    "Not yet configured in Coordinator Settings"}
                </p>
                {(organisation?.safeguardingPhone ||
                  organisation?.safeguardingLeadEmail) && (
                  <p className="mt-1 inline-flex items-center gap-1.5 text-muted-foreground">
                    <Phone className="h-3 w-3" />
                    {organisation.safeguardingPhone}
                    {organisation.safeguardingPhone &&
                    organisation.safeguardingLeadEmail
                      ? " · "
                      : ""}
                    {organisation.safeguardingLeadEmail}
                  </p>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                In an immediate emergency in the UK, call <strong>999</strong>.
              </p>
            </div>
            <div className="mt-4 flex justify-end">
              <Button
                type="button"
                size="sm"
                onClick={() => setSafeguardingOpen(false)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Firestore User Profile CRUD Modal */}
      {profileOpen && currentUser && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-navy-900/50 p-4">
          <div className="w-full max-w-md rounded-lg border bg-card p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-navy-900">
                Account Profile (Firestore)
              </h2>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="rounded p-1 text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Profile stored in Firestore <code>users</code> collection.
            </p>

            {profileMessage && (
              <Alert variant="success" className="mt-3">
                {profileMessage}
              </Alert>
            )}
            {profileError && (
              <Alert variant="error" className="mt-3">
                {profileError}
              </Alert>
            )}

            <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="demo-profile-email">Email</Label>
                <Input
                  id="demo-profile-email"
                  value={currentUser.email}
                  disabled
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="demo-profile-name">Full Name</Label>
                <Input
                  id="demo-profile-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="demo-profile-role">Role</Label>
                <Select
                  id="demo-profile-role"
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                >
                  <option value="coordinator">Programme Coordinator</option>
                  <option value="coach">Coach / Mentor</option>
                </Select>
              </div>
              <div className="space-y-3 border-t pt-3">
                <p className="text-xs font-medium text-muted-foreground">
                  Change Password (optional)
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="profile-cur-pw">Current Password</Label>
                  <Input
                    id="profile-cur-pw"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Required only if changing password"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="profile-new-pw">
                    New Password (min 8 characters)
                  </Label>
                  <Input
                    id="profile-new-pw"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Leave blank to keep existing password"
                    minLength={newPassword ? 8 : undefined}
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                {confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={profileBusy}
                      onClick={handleDeleteProfile}
                    >
                      Confirm Delete
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Keep
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={profileBusy}
                    onClick={() => setConfirmDelete(true)}
                  >
                    Delete Account
                  </Button>
                )}
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setProfileOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={profileBusy}>
                    {profileBusy ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
