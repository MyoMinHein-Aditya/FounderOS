import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import api from "../api/axios";
import PageHeader from "../components/PageHeader";
import StartupSelect from "../components/StartupSelect";
import { ErrorNotice, NoStartups, Spinner } from "../components/States";
import { useStartupSelection } from "../hooks/useStartups";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/errors";

const leadSchema = z.object({
  name: z.string().trim().min(1, "Lead name is required"),
  amount: z.number().min(0, "Amount must be a non-negative number"),
  stage: z.string()
});

const STAGES = ["Lead", "Contacted", "Term Sheet", "Closed"];
const EMPTY = { name: "", amount: "", stage: "Lead" };

export default function CRM() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { startups, selectedId, setSelectedId, isLoading, error: startupsError, refetch: refetchStartups } = useStartupSelection();
  const [form, setForm] = useState(EMPTY);

  const { data: leads = [], error, refetch } = useQuery({
    queryKey: ["leads", selectedId],
    queryFn: async () => (await api.get(`/crm/get_leads/${selectedId}`)).data,
    enabled: !!selectedId
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["leads", selectedId] });

  const addLead = useMutation({
    mutationFn: async (data) => api.post("/crm/create", { ...data, startup_id: Number(selectedId) }),
    onSuccess: () => {
      showToast("Lead added", "success");
      setForm(EMPTY);
      refresh();
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to add lead"), "error")
  });

  const moveLead = useMutation({
    mutationFn: async ({ id, stage }) => api.patch(`/crm/${id}/stage`, { stage }),
    onSuccess: refresh,
    onError: (err) => showToast(getErrorMessage(err, "Failed to update lead"), "error")
  });

  const deleteLead = useMutation({
    mutationFn: async (id) => api.delete(`/crm/${id}/delete`),
    onSuccess: () => {
      showToast("Lead deleted", "success");
      refresh();
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to delete lead"), "error")
  });

  function submit(e) {
    e.preventDefault();
    const parsed = leadSchema.safeParse({ ...form, amount: Number(form.amount) });
    if (!parsed.success) return showToast(parsed.error.errors[0].message, "warning");
    addLead.mutate(parsed.data);
  }

  const total = leads.reduce((sum, lead) => sum + (lead.amount || 0), 0);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <>
      <PageHeader title="Investor CRM" description="Track fundraise rounds, pipeline stages and commitments.">
        {startups.length > 0 && <span className="chip">Pipeline Target: ${total.toLocaleString()}</span>}
        <StartupSelect startups={startups} value={selectedId} onChange={setSelectedId} />
      </PageHeader>

      {startupsError ? <ErrorNotice error={startupsError} onRetry={refetchStartups} /> : isLoading ? <Spinner /> : !startups.length ? <NoStartups /> : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <section className="minimal-card p-5 h-fit">
            <h2 className="text-lg font-semibold mb-4">Add Lead</h2>
            <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
              <label className="field">Investor or firm<input className="minimal-input" value={form.name} onChange={set("name")} /></label>
              <label className="field">Target amount ($)<input className="minimal-input" type="number" min="0" value={form.amount} onChange={set("amount")} /></label>
              <label className="field">
                Stage
                <select className="minimal-input" value={form.stage} onChange={set("stage")}>
                  {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <button type="submit" className="btn-primary w-full" disabled={addLead.isPending}>{addLead.isPending ? "Adding..." : "Add Lead"}</button>
            </form>
          </section>

          <div className="lg:col-span-3 min-w-0">
            {error ? <ErrorNotice error={error} onRetry={refetch} /> : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {STAGES.map((column) => (
                  <section key={column} className="minimal-card p-3 flex flex-col gap-3 min-w-0">
                    <h3 className="font-semibold text-sm pb-2 border-b border-border">{column}</h3>
                    <ul className="flex flex-col gap-3 sm:min-h-60">
                      {leads.filter((l) => l.stage === column).map((lead) => (
                        <li key={lead.id} className="p-3 bg-background rounded-lg border border-border flex flex-col gap-2">
                          <p className="font-semibold text-sm break-words">{lead.name}</p>
                          <p className="text-xs text-muted-foreground">${(lead.amount || 0).toLocaleString()}</p>
                          <select aria-label={`Stage for ${lead.name}`} className="minimal-input text-xs" value={lead.stage} onChange={(e) => moveLead.mutate({ id: lead.id, stage: e.target.value })}>
                            {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                          <button type="button" className="btn-danger text-xs" aria-label={`Delete ${lead.name}`} onClick={() => window.confirm("Delete this lead?") && deleteLead.mutate(lead.id)}>
                            Delete
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
