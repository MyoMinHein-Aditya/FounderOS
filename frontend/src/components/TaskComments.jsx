import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "../api/axios";
import Modal from "./Modal";
import { ErrorNotice, Spinner } from "./States";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/errors";
import { parseServerDate } from "../utils/format";
import { openSocket } from "../utils/ws";

export default function TaskComments({ task, onClose }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [content, setContent] = useState("");

  const { data: comments, error, refetch } = useQuery({
    queryKey: ["comments", task.id],
    queryFn: async () => (await api.get(`/collaboration/tasks/${task.id}/comments`)).data
  });

  // Live updates: refetch rather than trusting the pushed payload.
  useEffect(() => openSocket((data) => {
    if (data.type === "new_comment" && data.task_id === task.id) {
      queryClient.invalidateQueries({ queryKey: ["comments", task.id] });
    }
  }), [task.id, queryClient]);

  const send = useMutation({
    mutationFn: async (text) => api.post(`/collaboration/tasks/${task.id}/comments`, { content: text }),
    onSuccess: () => {
      setContent("");
      queryClient.invalidateQueries({ queryKey: ["comments", task.id] });
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to send comment"), "error")
  });

  function submit(e) {
    e.preventDefault();
    if (content.trim()) send.mutate(content.trim());
  }

  return (
    <Modal title={task.title} subtitle="Discussion" onClose={onClose} drawer>
      <div className="flex flex-col gap-3 mb-4">
        {error ? <ErrorNotice error={error} onRetry={refetch} /> : !comments ? <Spinner /> : comments.length === 0 ? (
          <p className="text-muted-foreground text-sm text-center py-8">No comments yet.</p>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="p-3 bg-muted rounded-lg">
              <div className="flex justify-between gap-3 text-xs mb-1">
                <span className="font-bold break-all">{c.username}</span>
                <span className="text-muted-foreground shrink-0">{parseServerDate(c.created_at)?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
              </div>
              <p className="text-sm break-words">{c.content}</p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={submit} className="flex gap-2">
        <input aria-label="Write a comment" placeholder="Write a comment..." className="minimal-input flex-1 min-w-0" value={content} onChange={(e) => setContent(e.target.value)} />
        <button type="submit" className="btn-primary" disabled={!content.trim() || send.isPending}>{send.isPending ? "Sending..." : "Send"}</button>
      </form>
    </Modal>
  );
}
