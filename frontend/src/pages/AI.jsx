import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../api/axios";
import Markdown from "../components/Markdown";
import PageHeader from "../components/PageHeader";
import StartupSelect from "../components/StartupSelect";
import { ErrorNotice, Spinner } from "../components/States";
import { useStartupSelection } from "../hooks/useStartups";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/errors";

const TABS = ["Chat", "Strategy & SWOT", "Meetings", "Doc Writer"];
const DOC_TYPES = [
  ["PRD", "Product Requirement Document (PRD)"],
  ["Pitch", "Pitch Deck Outline"],
  ["Vision", "Venture Vision statement"],
  ["Canvas", "Business Model Canvas (BMC)"]
];

function Output({ pending, pendingLabel, text, placeholder }) {
  return (
    <div className="flex-1 min-h-48 overflow-y-auto bg-muted p-4 rounded-lg">
      {pending ? <Spinner label={pendingLabel} /> : text ? <Markdown text={text} /> : (
        <p className="text-muted-foreground text-sm text-center py-8">{placeholder}</p>
      )}
    </div>
  );
}

function Chat() {
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const endRef = useRef(null);

  const { data: history, error, refetch } = useQuery({
    queryKey: ["chatHistory"],
    queryFn: async () => (await api.get("/chat/history")).data
  });

  const send = useMutation({
    mutationFn: async (message) => (await api.post("/chat/chat", { message })).data.response,
    onSuccess: (response, message) => {
      queryClient.setQueryData(["chatHistory"], (old = []) => [...old, { role: "user", content: message }, { role: "assistant", content: response }]);
    },
    onError: (_, message) => setInput(message)
  });

  const messages = [...(history || []), ...(send.isPending ? [{ role: "user", content: send.variables }] : [])];

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [messages.length]);

  function submit(e) {
    e.preventDefault();
    if (!input.trim() || send.isPending) return;
    send.mutate(input);
    setInput("");
  }

  return (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-3 mb-4" aria-live="polite">
        {error ? <ErrorNotice error={error} onRetry={refetch} /> : !history ? <Spinner /> : messages.length === 0 ? (
          <div className="m-auto text-center max-w-md p-4">
            <h2 className="text-lg font-semibold mb-2">Start a conversation</h2>
            <p className="text-sm text-muted-foreground">Ask about startup ideas, strategy, marketing or metrics.</p>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-xl px-4 py-3 ${msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                <Markdown text={msg.content} />
              </div>
            </div>
          ))
        )}
        {send.isPending && <Spinner label="Thinking..." />}
        <div ref={endRef} />
      </div>
      {send.isError && <p role="alert" className="field-error mb-2">{getErrorMessage(send.error, "The message could not be sent.")}</p>}
      <form onSubmit={submit} className="flex gap-2">
        <input aria-label="Message" placeholder="Ask your AI co-founder..." className="minimal-input flex-1 min-w-0" value={input} onChange={(e) => setInput(e.target.value)} disabled={send.isPending} />
        <button type="submit" className="btn-primary" disabled={send.isPending || !input.trim()}>Send</button>
      </form>
    </>
  );
}

export default function AI() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { startups, selectedId, setSelectedId } = useStartupSelection();
  const [activeTab, setActiveTab] = useState("Chat");
  const [rawNotes, setRawNotes] = useState("");
  const [docType, setDocType] = useState("PRD");

  const failed = (fallback) => (err) => showToast(getErrorMessage(err, fallback), "error");

  const swot = useMutation({
    mutationFn: async () => (await api.post(`/ai-features/strategy/${selectedId}`)).data.analysis,
    onError: failed("Failed to generate SWOT")
  });
  const meetings = useMutation({
    mutationFn: async (notes_text) => (await api.post("/ai-features/meetings/extract", { notes_text })).data.analysis,
    onError: failed("Failed to extract minutes")
  });
  const writer = useMutation({
    mutationFn: async ({ doc_type, startup_id }) => {
      const { data } = await api.post("/ai-features/writer/generate", { doc_type, startup_id });
      return { content: data.content, doc_type, startup_id };
    },
    onError: failed("Failed to draft document")
  });
  const exportDoc = useMutation({
    mutationFn: async (draft) => api.post("/documents/save", { startup_id: draft.startup_id, type: draft.doc_type, content: draft.content }),
    onSuccess: (_, draft) => {
      showToast("Saved to documents", "success");
      queryClient.invalidateQueries({ queryKey: ["document", String(draft.startup_id), draft.doc_type] });
    },
    onError: failed("Failed to export document")
  });

  function requireStartup(action) {
    if (!selectedId) return showToast("Create a startup first", "warning");
    action();
  }

  // Saving replaces the stored document, so say so first.
  function saveDraft() {
    if (window.confirm(`Replace the saved ${writer.data.doc_type} document with this draft?`)) exportDoc.mutate(writer.data);
  }

  return (
    <div className="flex flex-col h-[calc(100dvh-9rem)] min-h-[36rem]">
      <PageHeader title="AI Workspace" description="Co-founder chat, SWOT analysis, meeting notes and document drafts.">
        {activeTab !== "Meetings" && <StartupSelect startups={startups} value={selectedId} onChange={(id) => { setSelectedId(id); swot.reset(); writer.reset(); }} />}
      </PageHeader>

      <div role="group" aria-label="AI tools" className="flex overflow-x-auto border-b border-border mb-4 shrink-0">
        {TABS.map((tab) => (
          <button key={tab} type="button" aria-pressed={activeTab === tab} className="tab" onClick={() => setActiveTab(tab)}>{tab}</button>
        ))}
      </div>

      <div className="flex-1 min-h-0 minimal-card p-4 md:p-6 flex flex-col overflow-y-auto">
        {activeTab === "Chat" && <Chat />}

        {activeTab === "Strategy & SWOT" && (
          <div className="flex-1 flex flex-col gap-4 min-h-0">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <h2 className="font-semibold">SWOT Report</h2>
              <button type="button" className="btn-primary text-xs" onClick={() => requireStartup(() => swot.mutate())} disabled={swot.isPending}>
                {swot.isPending ? "Generating..." : "Generate SWOT"}
              </button>
            </div>
            <Output pending={swot.isPending} pendingLabel="Assembling the analysis..." text={swot.data} placeholder="Generate a SWOT analysis for the selected startup." />
          </div>
        )}

        {activeTab === "Meetings" && (
          <div className="flex-1 flex flex-col lg:flex-row gap-4 min-h-0">
            <div className="flex-1 flex flex-col gap-3 min-w-0">
              <label htmlFor="raw-notes" className="font-semibold">Raw Meeting Notes</label>
              <textarea id="raw-notes" className="minimal-input flex-1 min-h-40 resize-none" placeholder="Paste notes or chat logs here..." value={rawNotes} onChange={(e) => setRawNotes(e.target.value)} disabled={meetings.isPending} />
              <button type="button" className="btn-primary w-full" disabled={meetings.isPending} onClick={() => rawNotes.trim() ? meetings.mutate(rawNotes) : showToast("Please input raw meeting notes", "warning")}>
                {meetings.isPending ? "Extracting..." : "Parse Meeting Notes"}
              </button>
            </div>
            <div className="flex-1 flex flex-col gap-3 min-w-0 min-h-0">
              <h2 className="font-semibold">Parsed Action Items</h2>
              <Output pending={meetings.isPending} pendingLabel="Parsing..." text={meetings.data} placeholder="Action items, decisions and deadlines appear here." />
            </div>
          </div>
        )}

        {activeTab === "Doc Writer" && (
          <div className="flex-1 flex flex-col lg:flex-row gap-4 min-h-0">
            <div className="w-full lg:w-1/3 flex flex-col gap-3">
              <label className="field">
                Document type
                <select className="minimal-input" value={docType} onChange={(e) => setDocType(e.target.value)} disabled={writer.isPending}>
                  {DOC_TYPES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
              <button type="button" className="btn-primary w-full" disabled={writer.isPending} onClick={() => requireStartup(() => writer.mutate({ doc_type: docType, startup_id: Number(selectedId) }))}>
                {writer.isPending ? "Writing Draft..." : "AI Write Document"}
              </button>
              {writer.data && (
                <button type="button" className="btn-secondary w-full" onClick={saveDraft} disabled={exportDoc.isPending}>
                  {exportDoc.isPending ? "Saving..." : "Save to Documents"}
                </button>
              )}
            </div>
            <div className="flex-1 flex flex-col gap-3 min-w-0 min-h-0">
              <h2 className="font-semibold">Draft Preview</h2>
              <Output pending={writer.isPending} pendingLabel="Writing..." text={writer.data?.content} placeholder="The draft preview loads here." />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
