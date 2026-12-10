import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../api/axios";
import PageHeader from "../components/PageHeader";
import StartupSelect from "../components/StartupSelect";
import TaskComments from "../components/TaskComments";
import { ErrorNotice, NoStartups, Spinner } from "../components/States";
import { useStartupSelection } from "../hooks/useStartups";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/errors";

export default function Kanban() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { startups, selectedId, setSelectedId, isLoading, error: startupsError, refetch: refetchStartups } = useStartupSelection();
  const [selectedTask, setSelectedTask] = useState(null);

  const { data: tasks = [], error, refetch } = useQuery({
    queryKey: ["tasks", selectedId, "board"],
    queryFn: async () => (await api.get(`/task/get_tasks/${selectedId}`, { params: { limit: 100 } })).data,
    enabled: !!selectedId
  });

  const completeTask = useMutation({
    mutationFn: async (taskId) => api.patch(`/task/${taskId}/finish_task`),
    onSuccess: () => {
      showToast("Task completed", "success");
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["dashboardStats"] });
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to update task"), "error")
  });

  const columns = [
    ["Pending", tasks.filter((t) => t.status !== "Completed")],
    ["Completed", tasks.filter((t) => t.status === "Completed")]
  ];

  return (
    <>
      <PageHeader title="Kanban Board" description="See what is pending and what is done.">
        <StartupSelect startups={startups} value={selectedId} onChange={setSelectedId} />
      </PageHeader>

      {startupsError ? <ErrorNotice error={startupsError} onRetry={refetchStartups} />
        : isLoading ? <Spinner />
        : !startups.length ? <NoStartups />
        : error ? <ErrorNotice error={error} onRetry={refetch} />
        : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {columns.map(([title, items]) => (
              <section key={title} className="minimal-card p-5 flex flex-col gap-3 min-w-0">
                <h2 className="text-lg font-semibold pb-3 border-b border-border">{title} ({items.length})</h2>
                {items.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">Nothing here.</p>}
                <ul className="flex flex-col gap-3">
                  {items.map((t) => (
                    <li key={t.id} className="p-4 rounded-lg border border-border bg-background flex flex-col gap-3">
                      <button type="button" className={`text-left text-sm font-semibold break-words cursor-pointer hover:text-accent-strong ${title === "Completed" ? "line-through text-muted-foreground" : ""}`} onClick={() => setSelectedTask(t)}>
                        {t.title}
                      </button>
                      {title === "Pending" && (
                        <button type="button" className="btn-primary text-xs" disabled={completeTask.isPending && completeTask.variables === t.id} onClick={() => completeTask.mutate(t.id)}>
                          {completeTask.isPending && completeTask.variables === t.id ? "Completing..." : "Complete"}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

      {selectedTask && <TaskComments task={selectedTask} onClose={() => setSelectedTask(null)} />}
    </>
  );
}
