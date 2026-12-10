import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../api/axios";
import Card from "../components/Card";
import ProgressBar from "../components/ProgressBar";
import PageHeader from "../components/PageHeader";
import { ErrorNotice, Spinner } from "../components/States";
import { useMe } from "../hooks/useMe";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/errors";

function Section({ title, empty, children }) {
  return (
    <section className="minimal-card p-5 sm:p-6 flex flex-col gap-4 min-w-0">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children.length ? <ul className="flex flex-col divide-y divide-border">{children}</ul> : <p className="text-muted-foreground text-sm py-4">{empty}</p>}
    </section>
  );
}

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { data: user } = useMe();

  const { data: stats, error, refetch, isLoading } = useQuery({
    queryKey: ["dashboardStats"],
    queryFn: async () => (await api.get("/dashboard/get_stats")).data
  });

  const finishTask = useMutation({
    mutationFn: async (taskId) => api.patch(`/task/${taskId}/finish_task`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboardStats"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: (err) => showToast(getErrorMessage(err, "Could not complete the task"), "error")
  });

  const exportCsv = useMutation({
    mutationFn: async () => (await api.get("/export/goals/csv", { responseType: "blob" })).data,
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "goals_export.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    },
    onError: (err) => showToast(getErrorMessage(err, "Export failed"), "error")
  });

  const pct = (done, total) => (total > 0 ? Math.round((done / total) * 100) : 0);

  return (
    <>
      <PageHeader title={`Hey ${user?.name || "Founder"}`} description="Track progress, manage goals and execute milestones.">
        <button type="button" className="btn-secondary" onClick={() => exportCsv.mutate()} disabled={exportCsv.isPending}>
          {exportCsv.isPending ? "Exporting..." : "Export goals CSV"}
        </button>
      </PageHeader>

      {isLoading && <Spinner />}
      {error && <ErrorNotice error={error} onRetry={refetch} />}

      {stats && (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6" aria-label="Summary">
            <Card title="Total Startups" value={stats.total_startups} />
            <Card title="Goals Completed" value={`${stats.completed_goals}/${stats.total_goals}`} />
            <Card title="Tasks Completed" value={`${stats.completed_tasks}/${stats.total_tasks}`} />
            <Card title="Overall Progress" value={`${Math.round((pct(stats.completed_goals, stats.total_goals) + pct(stats.completed_tasks, stats.total_tasks)) / 2)}%`} subtext="Average of goal and task completion" />
          </section>

          <section className="minimal-card p-5 sm:p-6 mb-6 grid grid-cols-1 md:grid-cols-2 gap-6" aria-label="Completion status">
            <ProgressBar percentage={pct(stats.completed_goals, stats.total_goals)} showPercent label="Goals Progress" />
            <ProgressBar percentage={pct(stats.completed_tasks, stats.total_tasks)} showPercent label="Tasks Progress" />
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Section title="Daily Focus" empty="No active goals. Set one to start your focus.">
              {(stats.pending_goals_list || []).map((goal) => (
                <li key={goal.id} className="py-3 text-sm">
                  <p className="font-semibold break-words">{goal.title}</p>
                  <p className="text-xs text-muted-foreground">{goal.startup_name}</p>
                </li>
              ))}
            </Section>

            <Section title="Upcoming Milestones" empty="No upcoming dates scheduled.">
              {(stats.events_list || []).map((event) => (
                <li key={event.id} className="py-3 text-sm flex justify-between items-center gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{event.title}</p>
                    <p className="text-xs text-muted-foreground">{event.startup_name}</p>
                  </div>
                  <span className="chip whitespace-nowrap">{event.date}</span>
                </li>
              ))}
            </Section>

            <Section title="Recent Activity" empty="No recent activity. Start by creating a goal.">
              {(stats.recent_stuff || []).map((item) => (
                <li key={`${item.type}-${item.id}`} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.type === "goal" ? "Goal" : "Task"}</p>
                  </div>
                  <span className="chip">{item.status === "Completed" ? "Done" : "Pending"}</span>
                </li>
              ))}
            </Section>

            <Section title="Pending Tasks" empty="All tasks completed.">
              {(stats.todos || []).map((task) => (
                <li key={task.id} className="py-3 flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold truncate min-w-0">{task.title}</p>
                  <button type="button" className="btn-secondary text-xs" onClick={() => finishTask.mutate(task.id)} disabled={finishTask.isPending}>
                    Complete
                  </button>
                </li>
              ))}
            </Section>
          </div>
        </>
      )}
    </>
  );
}
