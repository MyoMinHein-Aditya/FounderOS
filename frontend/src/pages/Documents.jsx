import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../api/axios";
import PageHeader from "../components/PageHeader";
import StartupSelect from "../components/StartupSelect";
import { ErrorNotice, NoStartups, Spinner } from "../components/States";
import { useStartupSelection } from "../hooks/useStartups";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/errors";

const TABS = [
  { id: "Canvas", label: "Business Model Canvas" },
  { id: "PRD", label: "Product Requirement Document" },
  { id: "Pitch", label: "Pitch Deck Outline" },
  { id: "Vision", label: "Venture Vision" }
];

// Mounted per startup and tab (see key), so one document's draft can never be saved into another.
function Editor({ startupId, type, label, initial }) {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [content, setContent] = useState(initial);

  const save = useMutation({
    mutationFn: async () => api.post("/documents/save", { startup_id: Number(startupId), type, content }),
    onSuccess: () => {
      showToast("Document saved", "success");
      queryClient.setQueryData(["document", startupId, type], content);
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to save document"), "error")
  });

  return (
    <div className="minimal-card p-5 sm:p-6 flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <h2 className="text-lg font-semibold">{label}</h2>
        <button type="button" className="btn-primary" onClick={() => save.mutate()} disabled={save.isPending}>
          {save.isPending ? "Saving..." : "Save Changes"}
        </button>
      </div>
      <textarea
        aria-label={label}
        className="minimal-input min-h-[450px] resize-y leading-relaxed"
        placeholder="Draft document contents here..."
        value={content}
        onChange={(e) => setContent(e.target.value)}
      />
    </div>
  );
}

export default function Documents() {
  const { startups, selectedId, setSelectedId, isLoading, error: startupsError, refetch: refetchStartups } = useStartupSelection();
  const [activeTab, setActiveTab] = useState("Canvas");
  const label = TABS.find((t) => t.id === activeTab).label;

  const { data, error, refetch } = useQuery({
    queryKey: ["document", selectedId, activeTab],
    queryFn: async () => (await api.get(`/documents/get_document/${selectedId}/${activeTab}`)).data?.content || "",
    enabled: !!selectedId,
    gcTime: 0, // the editor seeds once, so it must never start from a cached copy
    refetchOnWindowFocus: false
  });

  return (
    <>
      <PageHeader title="Venture Documents" description="Draft and maintain blueprints, strategy guides and pitches.">
        <StartupSelect startups={startups} value={selectedId} onChange={setSelectedId} />
      </PageHeader>

      {startupsError ? <ErrorNotice error={startupsError} onRetry={refetchStartups} /> : isLoading ? <Spinner /> : !startups.length ? <NoStartups /> : (
        <>
          <div role="group" aria-label="Document type" className="flex overflow-x-auto border-b border-border mb-6">
            {TABS.map((tab) => (
              <button key={tab.id} type="button" aria-pressed={activeTab === tab.id} className="tab" onClick={() => setActiveTab(tab.id)}>
                {tab.label}
              </button>
            ))}
          </div>

          {error ? <ErrorNotice error={error} onRetry={refetch} /> : data === undefined ? <Spinner /> : (
            <Editor key={`${selectedId}-${activeTab}`} startupId={selectedId} type={activeTab} label={label} initial={data} />
          )}
        </>
      )}
    </>
  );
}
