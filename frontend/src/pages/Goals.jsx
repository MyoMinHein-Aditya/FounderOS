import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import api from "../api/axios";
import Badge from "../components/Badge";
import PageHeader from "../components/PageHeader";
import { Empty, ErrorNotice, Spinner } from "../components/States";
import { useStartups } from "../hooks/useStartups";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/errors";

const goalSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  description: z.string().trim().min(1, "Description is required"),
  startup_id: z.string().min(1, "Please select a startup before creating a goal.")
});

const EMPTY_FORM = { title: "", description: "", startup_id: "" };

export default function Goals() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [startupFilter, setStartupFilter] = useState("");

  const startupsQuery = useStartups();
  const startups = startupsQuery.data || [];
  const startupName = (id) => startups.find((s) => s.id === id)?.name || `Startup #${id}`;
  // With exactly one startup there is nothing to choose.
  const selectedStartupId = form.startup_id || (startups.length === 1 ? String(startups[0].id) : "");

  const goalsQuery = useQuery({
    queryKey: ["goals", startupFilter],
    queryFn: async () => {
      const params = { limit: 100, startup_id: startupFilter || undefined };
      return (await api.get("/goal/get_my_goals", { params })).data;
    }
  });
  const goals = goalsQuery.data || [];

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ["goals"] });
    queryClient.invalidateQueries({ queryKey: ["dashboardStats"] });
    queryClient.invalidateQueries({ queryKey: ["startups"] });
  }

  const createGoal = useMutation({
    mutationFn: async (goal) => api.post("/goal/create", { ...goal, startup_id: Number(goal.startup_id) }),
    onSuccess: () => {
      setForm(EMPTY_FORM);
      showToast("Goal created", "success");
      refresh();
    },
    onError: (err) => setFormError(getErrorMessage(err, "Failed to create goal"))
  });

  const finishGoal = useMutation({
    mutationFn: async (goalId) => api.patch(`/goal/${goalId}/finish_goal`),
    onSuccess: () => {
      showToast("Goal completed", "success");
      refresh();
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to complete goal"), "error")
  });

  const generateTasks = useMutation({
    mutationFn: async (goalId) => (await api.post(`/task/generate_from_goal/${goalId}`)).data,
    onSuccess: (data) => {
      showToast(`Created ${data.tasks.length} tasks. See them on the Tasks page.`, "success");
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["dashboardStats"] });
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to generate tasks"), "error")
  });

  function submit(e) {
    e.preventDefault();
    setFormError("");
    const parsed = goalSchema.safeParse({ ...form, startup_id: selectedStartupId });
    if (!parsed.success) return setFormError(parsed.error.errors[0].message);
    createGoal.mutate(parsed.data);
  }

  return (
    <>
      <PageHeader title="Strategic Goals" description="Define and track goals for each startup." />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="minimal-card p-5 sm:p-6 h-fit lg:sticky lg:top-20">
          <h2 className="text-lg font-semibold mb-5">Create Goal</h2>
          {startupsQuery.error ? (
            <ErrorNotice error={startupsQuery.error} onRetry={startupsQuery.refetch} />
          ) : startupsQuery.isLoading ? (
            <Spinner label="Loading startups..." />
          ) : startups.length === 0 ? (
            <Empty title="No startups yet">
              <p className="mb-4">A goal belongs to a startup. Create one first.</p>
              <Link to="/startup" className="btn-primary">Create a startup</Link>
            </Empty>
          ) : (
            <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
              <label className="field">
                Startup
                <select aria-label="Startup" className="minimal-input cursor-pointer" value={selectedStartupId} onChange={(e) => setForm({ ...form, startup_id: e.target.value })}>
                  <option value="">Select Startup</option>
                  {startups.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
              <label className="field">
                Title
                <input className="minimal-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </label>
              <label className="field">
                Description
                <textarea className="minimal-input min-h-24 resize-y" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </label>
              {formError && <p role="alert" className="field-error">{formError}</p>}
              <button type="submit" className="btn-primary w-full" disabled={createGoal.isPending}>
                {createGoal.isPending ? "Creating..." : "Create Goal"}
              </button>
            </form>
          )}
        </section>

        <section className="lg:col-span-2 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h2 className="text-lg font-semibold">Goals</h2>
            {startups.length > 0 && (
              <select aria-label="Filter goals by startup" className="minimal-input sm:w-56" value={startupFilter} onChange={(e) => setStartupFilter(e.target.value)}>
                <option value="">All startups</option>
                {startups.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            )}
          </div>

          {goalsQuery.error ? (
            <ErrorNotice error={goalsQuery.error} onRetry={goalsQuery.refetch} />
          ) : goalsQuery.isLoading ? (
            <Spinner />
          ) : goals.length === 0 ? (
            <Empty title="No goals yet"><p>{startupFilter ? "This startup has no goals." : "Create your first strategic goal."}</p></Empty>
          ) : (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {goals.map((goal) => {
                const done = goal.status === "Completed";
                const generating = generateTasks.isPending && generateTasks.variables === goal.id;
                const finishing = finishGoal.isPending && finishGoal.variables === goal.id;
                return (
                  <li key={goal.id} className="minimal-card p-5 flex flex-col gap-3 min-w-0">
                    <p className="eyebrow">{startupName(goal.startup_id)}</p>
                    <h3 className="text-lg font-semibold break-words">{goal.title}</h3>
                    <p className="text-sm text-muted-foreground break-words">{goal.description}</p>
                    <div><Badge status={done ? "completed" : "pending"} label={done ? "Completed" : "Pending"} /></div>
                    {!done && (
                      <div className="mt-auto flex flex-col gap-2 pt-2">
                        <button type="button" className="btn-secondary w-full text-xs" onClick={() => generateTasks.mutate(goal.id)} disabled={generateTasks.isPending}>
                          {generating ? "Generating..." : "AI Generate Tasks"}
                        </button>
                        <button type="button" className="btn-primary w-full text-xs" onClick={() => finishGoal.mutate(goal.id)} disabled={finishing}>
                          {finishing ? "Completing..." : "Complete Goal"}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
