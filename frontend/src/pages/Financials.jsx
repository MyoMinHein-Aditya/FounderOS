import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import api from "../api/axios";
import Markdown from "../components/Markdown";
import PageHeader from "../components/PageHeader";
import StartupSelect from "../components/StartupSelect";
import { Spinner } from "../components/States";
import { useStartupSelection } from "../hooks/useStartups";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/errors";

const amount = (label) => z.number({ invalid_type_error: `Enter ${label}`, required_error: `Enter ${label}` }).min(0, `${label} cannot be negative`);
const financialsSchema = z.object({
  cash: amount("Cash"),
  mrr: amount("MRR"),
  burn: amount("Burn"),
  cac: amount("CAC"),
  ltv: amount("LTV")
});

const FIELDS = [["cash", "Cash Balance ($)"], ["mrr", "Monthly MRR ($)"], ["burn", "Monthly Burn ($)"], ["cac", "CAC ($)"], ["ltv", "LTV ($)"]];

export default function Financials() {
  const { showToast } = useToast();
  const { startups, selectedId, setSelectedId } = useStartupSelection();
  // Left blank on purpose: no example figures that could be mistaken for the user's own.
  const [form, setForm] = useState({ cash: "", mrr: "", burn: "", cac: "", ltv: "" });
  const num = (key) => (form[key] === "" ? undefined : Number(form[key]));

  const runway = num("cash") !== undefined && num("burn") > 0 ? (num("cash") / num("burn")).toFixed(1) : "—";
  const ratio = num("ltv") !== undefined && num("cac") > 0 ? `${(num("ltv") / num("cac")).toFixed(1)}x` : "—";

  const analyze = useMutation({
    mutationFn: async (metrics_data) => (await api.post(`/ai-features/analyst/${selectedId}`, { metrics_data })).data,
    onError: (err) => showToast(getErrorMessage(err, "Failed to compile AI analysis"), "error")
  });

  function run() {
    if (!selectedId) return showToast("Create a startup first", "warning");
    const parsed = financialsSchema.safeParse(Object.fromEntries(FIELDS.map(([k]) => [k, num(k)])));
    if (!parsed.success) return showToast(parsed.error.errors[0].message, "warning");
    const { cash, mrr, burn, cac, ltv } = parsed.data;
    analyze.mutate(`Cash: $${cash}, MRR: $${mrr}, Burn Rate: $${burn}, CAC: $${cac}, LTV: $${ltv}`);
  }

  return (
    <>
      <PageHeader title="Financial Dashboard" description="Compute runway and unit economics from your own figures. Nothing here is saved.">
        <StartupSelect startups={startups} value={selectedId} onChange={setSelectedId} />
      </PageHeader>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <section className="minimal-card p-5 sm:p-6 flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Venture Ledger</h2>
          {FIELDS.map(([key, label]) => (
            <label key={key} className="field">
              {label}
              <input className="minimal-input" type="number" min="0" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </label>
          ))}
        </section>

        <section className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="minimal-card p-6 flex flex-col justify-between gap-4">
            <div>
              <p className="eyebrow">Runway Projection</p>
              <p className="text-5xl font-semibold font-heading mt-3 break-words">{runway}</p>
              <p className="text-xs text-muted-foreground mt-2">months of cash remaining</p>
            </div>
            <p className="text-xs text-muted-foreground pt-4 border-t border-border">Keep runway above 12-18 months for fundraising cycles.</p>
          </div>
          <div className="minimal-card p-6 flex flex-col justify-between gap-4">
            <div>
              <p className="eyebrow">LTV to CAC Ratio</p>
              <p className="text-5xl font-semibold font-heading mt-3 break-words">{ratio}</p>
              <p className="text-xs text-muted-foreground mt-2">customer acquisition return</p>
            </div>
            <p className="text-xs text-muted-foreground pt-4 border-t border-border">Healthy startups target an LTV:CAC ratio above 3.0x.</p>
          </div>
        </section>
      </div>

      <section className="minimal-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4">
          <h2 className="text-lg font-semibold">AI Financial Analysis</h2>
          <button type="button" className="btn-primary" onClick={run} disabled={analyze.isPending}>
            {analyze.isPending ? "Analyzing..." : "Generate report"}
          </button>
        </div>
        <div className="bg-muted p-5 rounded-lg">
          {analyze.isPending ? <Spinner label="Analyzing your figures..." /> : analyze.data ? <Markdown text={analyze.data.analysis} /> : (
            <p className="text-muted-foreground text-sm text-center py-4">Request an AI report on your runway and unit economics.</p>
          )}
        </div>
      </section>
    </>
  );
}
