import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import api from "../api/axios";
import PageHeader from "../components/PageHeader";
import StartupSelect from "../components/StartupSelect";
import { Empty, ErrorNotice, NoStartups, Spinner } from "../components/States";
import { useStartupSelection } from "../hooks/useStartups";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/errors";

const eventSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  description: z.string().optional(),
  date: z.string().min(1, "Date is required")
});

const EMPTY = { title: "", description: "", date: "" };

export default function CalendarView() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { startups, selectedId, setSelectedId, isLoading, error: startupsError, refetch: refetchStartups } = useStartupSelection();
  const [form, setForm] = useState(EMPTY);

  const { data: events = [], error, refetch } = useQuery({
    queryKey: ["events", selectedId],
    queryFn: async () => (await api.get(`/calendar/get_events/${selectedId}`)).data,
    enabled: !!selectedId
  });

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ["events", selectedId] });
    queryClient.invalidateQueries({ queryKey: ["dashboardStats"] });
  }

  const addEvent = useMutation({
    mutationFn: async (data) => api.post("/calendar/create", { ...data, startup_id: Number(selectedId) }),
    onSuccess: () => {
      showToast("Event added to calendar", "success");
      setForm(EMPTY);
      refresh();
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to add event"), "error")
  });

  const deleteEvent = useMutation({
    mutationFn: async (id) => api.delete(`/calendar/${id}/delete`),
    onSuccess: () => {
      showToast("Event deleted", "success");
      refresh();
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to delete event"), "error")
  });

  function submit(e) {
    e.preventDefault();
    const parsed = eventSchema.safeParse(form);
    if (!parsed.success) return showToast(parsed.error.errors[0].message, "warning");
    addEvent.mutate(parsed.data);
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <>
      <PageHeader title="Venture Calendar" description="Launch targets, investor calls and deadlines.">
        <StartupSelect startups={startups} value={selectedId} onChange={setSelectedId} />
      </PageHeader>

      {startupsError ? <ErrorNotice error={startupsError} onRetry={refetchStartups} /> : isLoading ? <Spinner /> : !startups.length ? <NoStartups /> : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="minimal-card p-5 sm:p-6 h-fit">
            <h2 className="text-lg font-semibold mb-5">Add Event</h2>
            <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
              <label className="field">Title<input className="minimal-input" value={form.title} onChange={set("title")} /></label>
              <label className="field">Description<input className="minimal-input" value={form.description} onChange={set("description")} /></label>
              <label className="field">Date<input className="minimal-input" type="date" value={form.date} onChange={set("date")} /></label>
              <button type="submit" className="btn-primary w-full" disabled={addEvent.isPending}>{addEvent.isPending ? "Adding..." : "Add Event"}</button>
            </form>
          </section>

          <section className="lg:col-span-2 minimal-card p-5 sm:p-6 min-w-0">
            <h2 className="text-lg font-semibold mb-4">Timeline Events</h2>
            {error ? <ErrorNotice error={error} onRetry={refetch} /> : events.length === 0 ? (
              <Empty title="No events yet"><p>Schedule your first milestone with the form.</p></Empty>
            ) : (
              <ul className="divide-y divide-border">
                {events.map((event) => (
                  <li key={event.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold break-words">{event.title}</p>
                      {event.description && <p className="text-xs text-muted-foreground break-words">{event.description}</p>}
                      <p className="text-xs text-muted-foreground mt-1">Date: {event.date}</p>
                    </div>
                    <button type="button" className="btn-danger text-xs" aria-label={`Delete ${event.title}`} onClick={() => window.confirm("Delete this event?") && deleteEvent.mutate(event.id)}>
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
