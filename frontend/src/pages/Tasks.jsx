import { useState } from "react";
import { keepPreviousData, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import api from "../api/axios";
import Badge from "../components/Badge";
import PageHeader from "../components/PageHeader";
import Pagination from "../components/Pagination";
import TaskComments from "../components/TaskComments";
import { Empty, ErrorNotice, NoStartups, Spinner } from "../components/States";
import { useStartupSelection } from "../hooks/useStartups";
import { useDebounce } from "../hooks/useDebounce";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/errors";

const PAGE_SIZE = 6;

const createTaskSchema = z.object({
  title: z.string().trim().min(1, "Task title is required"),
  startup_id: z.string().min(1, "Select a startup before creating a task."),
  goal_id: z.string().min(1, "Select a goal before creating a task.")
});

export default function Tasks() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { startups, selectedId, setSelectedId, isLoading: loadingStartups, error: startupsError, refetch: refetchStartups } = useStartupSelection();
  const [title, setTitle] = useState("");
  const [goalId, setGoalId] = useState("");
  const [formError, setFormError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [selectedTask, setSelectedTask] = useState(null);
  const query = useDebounce(search.trim());

  const { data: goals = [] } = useQuery({
    queryKey: ["goals", selectedId],
    queryFn: async () => (await api.get("/goal/get_my_goals", { params: { startup_id: selectedId, limit: 100 } })).data,
    enabled: !!selectedId
  });
  const startupGoals = goals.filter((g) => g.startup_id === Number(selectedId));

  const fetchPage = async (n) => {
    const params = { search: query || undefined, status: statusFilter || undefined, page: n, limit: PAGE_SIZE };
    return (await api.get(`/task/get_tasks/${selectedId}`, { params })).data;
  };

  const { data: tasks = [], isLoading, error, refetch } = useQuery({
    queryKey: ["tasks", selectedId, query, statusFilter, page],
    queryFn: () => fetchPage(page),
    enabled: !!selectedId,
    placeholderData: keepPreviousData
  });

  // The API returns a plain list, so a full page is followed by a look at the next one.
  const { data: nextPage = [] } = useQuery({
    queryKey: ["tasks", selectedId, query, statusFilter, page + 1],
    queryFn: () => fetchPage(page + 1),
    enabled: !!selectedId && tasks.length === PAGE_SIZE
  });

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ["tasks"] });
    queryClient.invalidateQueries({ queryKey: ["dashboardStats"] });
    queryClient.invalidateQueries({ queryKey: ["startups"] });
  }

  const createTask = useMutation({
    mutationFn: async (data) => api.post("/task/create", { title: data.title, startup_id: Number(data.startup_id), goal_id: Number(data.goal_id) }),
    onSuccess: () => {
      setTitle("");
      setGoalId("");
      showToast("Task created", "success");
      refresh();
    },
    onError: (err) => setFormError(getErrorMessage(err, "Failed to create task"))
  });

  const finishTask = useMutation({
    mutationFn: async (taskId) => api.patch(`/task/${taskId}/finish_task`),
    onSuccess: () => {
      showToast("Task completed", "success");
      refresh();
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to complete task"), "error")
  });

  function submit(e) {
    e.preventDefault();
    setFormError("");
    const parsed = createTaskSchema.safeParse({ title, startup_id: selectedId, goal_id: goalId });
    if (!parsed.success) return setFormError(parsed.error.errors[0].message);
    createTask.mutate(parsed.data);
  }

  return (
    <>
      <PageHeader title="Venture Tasks" description="Execute milestones and discuss them with your team." />

      {startupsError ? <ErrorNotice error={startupsError} onRetry={refetchStartups} /> : loadingStartups ? <Spinner /> : !startups.length ? <NoStartups /> : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="minimal-card p-5 sm:p-6 h-fit">
            <h2 className="text-lg font-semibold mb-5">Create Task</h2>
            <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
              <label className="field">
                Startup
                <select className="minimal-input" value={selectedId} onChange={(e) => { setSelectedId(e.target.value); setGoalId(""); setPage(1); }}>
                  {startups.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
              <label className="field">
                Task title
                <input className="minimal-input" value={title} onChange={(e) => setTitle(e.target.value)} />
              </label>
              <label className="field">
                Goal
                <select className="minimal-input" value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                  <option value="">Select Goal</option>
                  {startupGoals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
                </select>
              </label>
              {formError && <p role="alert" className="field-error">{formError}</p>}
              <button type="submit" className="btn-primary w-full" disabled={createTask.isPending}>
                {createTask.isPending ? "Creating..." : "Create Task"}
              </button>
            </form>
          </section>

          <section className="lg:col-span-2 flex flex-col gap-4 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Tasks List</h2>
              <div className="flex flex-col sm:flex-row gap-2">
                <input type="search" aria-label="Search tasks" className="minimal-input sm:w-48" placeholder="Search tasks..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
                <select aria-label="Filter by status" className="minimal-input sm:w-36" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
                  <option value="">All</option>
                  <option value="Pending">Pending</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
            </div>

            {error ? <ErrorNotice error={error} onRetry={refetch} /> : isLoading ? <Spinner /> : tasks.length === 0 ? (
              <Empty title="No matching tasks"><p>Change the filters or create a task.</p></Empty>
            ) : (
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {tasks.map((task) => (
                  <li key={task.id} className="minimal-card p-5 flex flex-col gap-3 min-w-0">
                    <h3 className="text-lg font-semibold break-words">{task.title}</h3>
                    <div><Badge status={task.status === "Completed" ? "completed" : "pending"} label={task.status === "Completed" ? "Complete" : "Pending"} /></div>
                    <div className="mt-auto flex gap-2 pt-2">
                      <button type="button" className="btn-secondary text-xs flex-1" onClick={() => setSelectedTask(task)} aria-label={`Open discussion for ${task.title}`}>Discuss</button>
                      {task.status !== "Completed" && (
                        <button type="button" className="btn-primary text-xs flex-1" disabled={finishTask.isPending && finishTask.variables === task.id} onClick={() => finishTask.mutate(task.id)}>
                          Complete Task
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <Pagination currentPage={page} hasNext={tasks.length === PAGE_SIZE && nextPage.length > 0} onPageChange={setPage} />
          </section>
        </div>
      )}

      {selectedTask && <TaskComments task={selectedTask} onClose={() => setSelectedTask(null)} />}
    </>
  );
}
