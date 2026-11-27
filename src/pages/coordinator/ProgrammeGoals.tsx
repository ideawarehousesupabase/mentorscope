import React, { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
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
import { Input, Label } from "@/components/ui/input";
import { useProgrammeData } from "@/context/ProgrammeDataContext";
import type { OutcomeGoal } from "@/types";

export function ProgrammeGoals() {
  const { programme, updateProgrammeConfig } = useProgrammeData();

  const [programmeName, setProgrammeName] = useState(programme.name);
  const [reportingPeriod, setReportingPeriod] = useState(
    programme.reportingPeriod
  );
  const [goals, setGoals] = useState<OutcomeGoal[]>(programme.outcomeGoals);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setProgrammeName(programme.name);
    setReportingPeriod(programme.reportingPeriod);
    setGoals(programme.outcomeGoals);
  }, [programme]);

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const next: OutcomeGoal = {
      id: `goal-${Date.now()}`,
      title: newTitle.trim(),
      description: newDesc.trim() || undefined,
    };
    setGoals((prev) => [...prev, next]);
    setNewTitle("");
    setNewDesc("");
    setSavedNotice(false);
  };

  const startEdit = (goal: OutcomeGoal) => {
    setEditingId(goal.id);
    setEditTitle(goal.title);
    setEditDesc(goal.description ?? "");
  };

  const confirmEdit = (id: string) => {
    if (!editTitle.trim()) return;
    setGoals((prev) =>
      prev.map((g) =>
        g.id === id
          ? {
              ...g,
              title: editTitle.trim(),
              description: editDesc.trim() || undefined,
            }
          : g
      )
    );
    setEditingId(null);
    setSavedNotice(false);
  };

  const removeGoal = (id: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== id));
    setSavedNotice(false);
  };

  const handleSaveChanges = async () => {
    setSaving(true);
    setError(null);
    try {
      await updateProgrammeConfig(programmeName, reportingPeriod, goals);
      setSavedNotice(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to save programme framework."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <CoordinatorLayout>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            Programme Outcome Framework
          </h1>
          <p className="text-sm text-muted-foreground">
            Persisted in Firestore. Saved goals immediately populate the Coach
            session logging form and CSV goal validation.
          </p>
        </div>

        {savedNotice && (
          <Alert variant="success">
            Programme outcome framework saved to Firestore and logged to the
            audit trail.
          </Alert>
        )}
        {error && <Alert variant="error">{error}</Alert>}

        <Card>
          <CardHeader>
            <CardTitle>Programme Details</CardTitle>
            <CardDescription>
              Configurable outcome layer paired with the fixed Instrument v0.1
              core.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prog-name">Programme Name</Label>
                <Input
                  id="prog-name"
                  value={programmeName}
                  onChange={(e) => {
                    setProgrammeName(e.target.value);
                    setSavedNotice(false);
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prog-period">Reporting Period</Label>
                <Input
                  id="prog-period"
                  value={reportingPeriod}
                  onChange={(e) => {
                    setReportingPeriod(e.target.value);
                    setSavedNotice(false);
                  }}
                />
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <Label>Outcome Goals ({goals.length})</Label>

              {goals.length === 0 ? (
                <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
                  No outcome goals configured yet. Add a goal below.
                </p>
              ) : (
                <div className="space-y-2">
                  {goals.map((goal) => (
                    <div
                      key={goal.id}
                      className="rounded-md border bg-background p-3"
                    >
                      {editingId === goal.id ? (
                        <div className="space-y-2">
                          <Input
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            placeholder="Goal title"
                          />
                          <Input
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                            placeholder="Optional short description"
                          />
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => confirmEdit(goal.id)}
                            >
                              Apply
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setEditingId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-navy-900">
                              {goal.title}
                            </p>
                            {goal.description && (
                              <p className="text-xs text-muted-foreground">
                                {goal.description}
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Edit ${goal.title}`}
                              onClick={() => startEdit(goal)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Remove ${goal.title}`}
                              onClick={() => removeGoal(goal.id)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end border-t pt-4">
              <Button
                type="button"
                onClick={handleSaveChanges}
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add Goal</CardTitle>
            <CardDescription>
              Add a new outcome goal, then click Save Changes above to persist.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddGoal} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="new-goal-title">Goal Title</Label>
                  <Input
                    id="new-goal-title"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g. Placement Applications"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="new-goal-desc">Description (Optional)</Label>
                  <Input
                    id="new-goal-desc"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="Short description for coaches"
                  />
                </div>
              </div>
              <Button type="submit" variant="secondary" size="sm">
                <Plus className="h-4 w-4" />
                Add Goal
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </CoordinatorLayout>
  );
}
