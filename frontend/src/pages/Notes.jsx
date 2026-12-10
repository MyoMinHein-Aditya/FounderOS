import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import api from "../api/axios";
import EmptyState from "../components/EmptyState";
import PageHeader from "../components/PageHeader";
import StartupSelect from "../components/StartupSelect";
import { ErrorNotice, NoStartups, Spinner } from "../components/States";
import { useStartupSelection } from "../hooks/useStartups";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/errors";

const noteSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  content: z.string().trim().min(1, "Content is required"),
  tags: z.string().optional()
});

const EMPTY = { title: "", content: "", tags: "" };

export default function Notes() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { startups, selectedId, setSelectedId, isLoading, error: startupsError, refetch: refetchStartups } = useStartupSelection();
  const [activeNote, setActiveNote] = useState(null);
  const [form, setForm] = useState(EMPTY);

  const { data: notes = [], error, refetch } = useQuery({
    queryKey: ["notes", selectedId],
    queryFn: async () => (await api.get(`/notes/get_notes/${selectedId}`, { params: { limit: 100 } })).data,
    enabled: !!selectedId
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["notes", selectedId] });
  const isNew = activeNote?.id === "new";

  function select(note) {
    setActiveNote(note);
    setForm({ title: note.title || "", content: note.content || "", tags: note.tags || "" });
  }

  function createNew() {
    setActiveNote({ id: "new" });
    setForm(EMPTY);
  }

  function close() {
    setActiveNote(null);
    setForm(EMPTY);
  }

  const save = useMutation({
    mutationFn: async (data) =>
      isNew
        ? (await api.post("/notes/create", { ...data, startup_id: Number(selectedId) })).data
        : (await api.put(`/notes/${activeNote.id}/update`, data)).data,
    onSuccess: (note) => {
      showToast(isNew ? "Note created" : "Note updated", "success");
      refresh();
      setActiveNote(note);
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to save note"), "error")
  });

  const togglePin = useMutation({
    mutationFn: async (id) => api.patch(`/notes/${id}/toggle_pin`),
    onSuccess: refresh,
    onError: (err) => showToast(getErrorMessage(err, "Failed to pin note"), "error")
  });

  const remove = useMutation({
    mutationFn: async (id) => api.delete(`/notes/${id}/delete`),
    onSuccess: () => {
      showToast("Note deleted", "success");
      refresh();
      close();
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to delete note"), "error")
  });

  const summarize = useMutation({
    mutationFn: async (id) => (await api.post(`/notes/${id}/summarize`)).data,
    onSuccess: (data) => {
      setForm((prev) => ({ ...prev, content: `${prev.content}\n\nSummary:\n${data.summary}` }));
      showToast("Summary appended. Save the note to keep it.", "success");
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to generate summary"), "error")
  });

  function submit(e) {
    e.preventDefault();
    const parsed = noteSchema.safeParse(form);
    if (!parsed.success) return showToast(parsed.error.errors[0].message, "warning");
    save.mutate(form);
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <>
      <PageHeader title="Notes" description="Capture ideas and decisions.">
        <StartupSelect startups={startups} value={selectedId} onChange={(id) => { setSelectedId(id); close(); }} />
        {startups.length > 0 && <button type="button" className="btn-primary" onClick={createNew}>New Note</button>}
      </PageHeader>

      {startupsError ? <ErrorNotice error={startupsError} onRetry={refetchStartups} /> : isLoading ? <Spinner /> : !startups.length ? <NoStartups /> : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="minimal-card p-5 h-fit flex flex-col gap-3 min-w-0">
            <h2 className="text-lg font-semibold">Saved Notes</h2>
            {error ? <ErrorNotice error={error} onRetry={refetch} /> : notes.length === 0 ? (
              <p className="text-muted-foreground text-sm text-center py-6">No notes yet.</p>
            ) : (
              <ul className="flex flex-col gap-2 max-h-[50vh] overflow-y-auto">
                {notes.map((note) => (
                  <li key={note.id} className={`rounded-lg border flex items-center gap-2 pr-2 ${activeNote?.id === note.id ? "border-accent bg-background" : "border-border"}`}>
                    <button type="button" className="flex-1 min-w-0 text-left p-3 cursor-pointer" onClick={() => select(note)} aria-current={activeNote?.id === note.id}>
                      <span className="block font-semibold text-sm truncate">{note.title}</span>
                      {note.tags && <span className="block text-xs text-muted-foreground truncate">{note.tags}</span>}
                    </button>
                    <button type="button" className="chip cursor-pointer" aria-pressed={!!note.is_pinned} aria-label={`${note.is_pinned ? "Unpin" : "Pin"} ${note.title}`} onClick={() => togglePin.mutate(note.id)} disabled={togglePin.isPending}>
                      {note.is_pinned ? "Pinned" : "Pin"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="lg:col-span-2 min-w-0">
            {activeNote ? (
              <form className="minimal-card p-5 sm:p-6 flex flex-col gap-4" onSubmit={submit} noValidate>
                <h2 className="text-lg font-semibold">{isNew ? "Create Note" : "Edit Note"}</h2>
                <label className="field">Title<input className="minimal-input" value={form.title} onChange={set("title")} /></label>
                <label className="field">Tags (comma-separated)<input className="minimal-input" value={form.tags} onChange={set("tags")} /></label>
                <label className="field">Content<textarea className="minimal-input min-h-64 resize-y" value={form.content} onChange={set("content")} /></label>
                <div className="flex flex-wrap gap-3 pt-2 border-t border-border">
                  <button type="submit" className="btn-primary flex-1" disabled={save.isPending}>{save.isPending ? "Saving..." : "Save Note"}</button>
                  {!isNew && (
                    <>
                      <button type="button" className="btn-secondary flex-1" onClick={() => summarize.mutate(activeNote.id)} disabled={summarize.isPending}>
                        {summarize.isPending ? "Summarizing..." : "AI Summarize"}
                      </button>
                      <button type="button" className="btn-danger" disabled={remove.isPending} onClick={() => window.confirm("Delete this note?") && remove.mutate(activeNote.id)}>
                        {remove.isPending ? "Deleting..." : "Delete"}
                      </button>
                    </>
                  )}
                </div>
              </form>
            ) : (
              <EmptyState title="No note selected" description="Select a note from the list, or create a new one." actionText="Create Note" onAction={createNew} />
            )}
          </section>
        </div>
      )}
    </>
  );
}
