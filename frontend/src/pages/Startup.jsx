import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import api from "../api/axios";
import Badge from "../components/Badge";
import ProgressBar from "../components/ProgressBar";
import Markdown from "../components/Markdown";
import Modal from "../components/Modal";
import PageHeader from "../components/PageHeader";
import { Empty, ErrorNotice, Spinner } from "../components/States";
import { useStartups } from "../hooks/useStartups";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/errors";
import { dateTime, money, safeUrl } from "../utils/format";

const startupSchema = z.object({
  name: z.string().trim().min(1, "Startup Name is required"),
  description: z.string(),
  stage: z.string(),
  industry: z.string()
});

const EMPTY_FORM = { name: "", description: "", stage: "", industry: "" };

// [key, label, kind]
const PROFILE_FIELDS = [
  ["name", "Startup name", "text"],
  ["description", "Description", "area"],
  ["stage", "Stage", "text"],
  ["industry", "Industry", "text"],
  ["website", "Website (https://...)", "url"],
  ["logo_url", "Logo image URL (https://...)", "url"],
  ["location", "Location", "text"],
  ["founding_date", "Founding date", "text"],
  ["team_size", "Team size", "int"],
  ["customers", "Customers", "text"],
  ["revenue", "Revenue (₹)", "number"],
  ["funding_sought", "Funding sought (₹)", "number"],
  ["estimated_valuation", "Estimated valuation (₹)", "number"],
  ["business_model", "Business model", "area"],
  ["target_market", "Target market", "area"],
  ["pitch", "Pitch", "area"]
];

// Returns only the changed fields, or an error message.
export function profileChanges(startup, form) {
  const changes = {};
  for (const [key, label, kind] of PROFILE_FIELDS) {
    const raw = String(form[key] ?? "").trim();
    if (raw === String(startup[key] ?? "").trim()) continue;
    if (key === "name" && !raw) return { error: "Startup name is required" };
    // The API ignores a null revenue, so a blank would look saved but change nothing.
    if (key === "revenue" && !raw) return { error: "Revenue cannot be blank. Enter 0 if there is none." };
    if (kind === "url" && raw && !safeUrl(raw)) return { error: `${label}: enter a full http or https address` };
    if (kind === "int" || kind === "number") {
      const n = raw === "" ? null : Number(raw);
      if (n !== null && (!Number.isFinite(n) || n < 0 || (kind === "int" && !Number.isInteger(n)))) {
        return { error: `${label}: enter a ${kind === "int" ? "whole " : ""}number of zero or more` };
      }
      changes[key] = n;
    } else {
      changes[key] = raw;
    }
  }
  return { changes };
}

function useRefreshStartups() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ["startups"] });
    queryClient.invalidateQueries({ queryKey: ["dashboardStats"] });
  };
}

function EditProfile({ startup, onClose }) {
  const { showToast } = useToast();
  const refresh = useRefreshStartups();
  const [form, setForm] = useState(() => Object.fromEntries(PROFILE_FIELDS.map(([k]) => [k, startup[k] ?? ""])));
  const [formError, setFormError] = useState("");

  const save = useMutation({
    mutationFn: async (changes) => (await api.patch(`/startup/${startup.id}`, changes)).data,
    onSuccess: () => {
      showToast("Profile saved", "success");
      refresh();
      onClose();
    },
    onError: (err) => setFormError(getErrorMessage(err, "Failed to save the profile"))
  });

  function submit(e) {
    e.preventDefault();
    setFormError("");
    const { changes, error } = profileChanges(startup, form);
    if (error) return setFormError(error);
    if (!Object.keys(changes).length) return onClose();
    save.mutate(changes);
  }

  return (
    <Modal title={`Edit ${startup.name}`} subtitle={startup.is_published ? "Published: investors see these details." : "Not published: only you see these details."} onClose={onClose} wide>
      <form onSubmit={submit} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {PROFILE_FIELDS.map(([key, label, kind]) => (
          <label key={key} className={`field ${kind === "area" ? "sm:col-span-2" : ""}`}>
            {label}
            {kind === "area" ? (
              <textarea className="minimal-input min-h-20" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            ) : (
              <input
                className="minimal-input"
                type={kind === "int" || kind === "number" ? "number" : kind === "url" ? "url" : "text"}
                min={kind === "int" || kind === "number" ? 0 : undefined}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
            )}
          </label>
        ))}
        {formError && <p role="alert" className="field-error sm:col-span-2">{formError}</p>}
        <div className="sm:col-span-2 flex justify-end gap-3">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={save.isPending}>{save.isPending ? "Saving..." : "Save profile"}</button>
        </div>
      </form>
    </Modal>
  );
}

function InvestmentRequests() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { data, error, refetch } = useQuery({
    queryKey: ["startupRequests"],
    queryFn: async () => (await api.get("/startup/investment-requests")).data
  });

  const respond = useMutation({
    mutationFn: async ({ id, status }) => api.patch(`/startup/investment-requests/${id}`, { status }),
    onSuccess: (_, { status }) => {
      showToast(`Request ${status}`, "success");
      queryClient.invalidateQueries({ queryKey: ["startupRequests"] });
    },
    onError: (err) => showToast(getErrorMessage(err, "Could not update the request"), "error")
  });

  function answer(request, status) {
    const verb = status === "accepted" ? "Accept" : "Decline";
    if (window.confirm(`${verb} the request from ${request.investor_name}?`)) respond.mutate({ id: request.id, status });
  }

  return (
    <section className="mt-10" aria-labelledby="requests-heading">
      <h2 id="requests-heading" className="text-xl font-semibold mb-1">Investment requests</h2>
      <p className="text-sm text-muted-foreground mb-4">Expressions of interest from investors. Accepting records your answer; no money moves.</p>
      {error ? <ErrorNotice error={error} onRetry={refetch} /> : !data ? <Spinner /> : data.length === 0 ? (
        <Empty title="No requests yet"><p>Investors can only find startups you have published.</p></Empty>
      ) : (
        <ul className="minimal-card divide-y divide-border">
          {data.map((r) => (
            <li key={r.id} className="p-4 flex flex-col sm:flex-row sm:justify-between gap-3 text-sm">
              <div className="min-w-0">
                <p className="eyebrow">{r.startup_name}</p>
                <p className="font-semibold break-words">{r.investor_name} · {money(r.amount)}</p>
                <a href={`mailto:${r.investor_email}`} className="text-accent-strong underline break-all">{r.investor_email}</a>
                {r.message && <p className="mt-1 break-words">{r.message}</p>}
                <p className="text-xs text-muted-foreground mt-1">{dateTime(r.created_at)}</p>
              </div>
              <div className="flex gap-2 items-start">
                {r.status === "pending" ? (
                  <>
                    <button type="button" className="btn-primary text-xs" disabled={respond.isPending} onClick={() => answer(r, "accepted")}>Accept</button>
                    <button type="button" className="btn-secondary text-xs" disabled={respond.isPending} onClick={() => answer(r, "declined")}>Decline</button>
                  </>
                ) : <span className="chip capitalize">{r.status}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Startup() {
  const { showToast } = useToast();
  const refresh = useRefreshStartups();
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [report, setReport] = useState(null);

  const { data: startups = [], error, isLoading, refetch } = useStartups();
  const editing = startups.find((s) => s.id === editingId);

  const createStartup = useMutation({
    mutationFn: async (data) => (await api.post("/startup/create", data)).data,
    onSuccess: () => {
      showToast("Startup created", "success");
      setForm(EMPTY_FORM);
      refresh();
    },
    onError: (err) => setFormError(getErrorMessage(err, "Failed to create startup"))
  });

  const publish = useMutation({
    mutationFn: async ({ id, is_published }) => api.patch(`/startup/${id}`, { is_published }),
    onSuccess: (_, { is_published }) => {
      showToast(is_published ? "Published. Investors can now see this startup." : "Unpublished. Investors can no longer see it.", "success");
      refresh();
    },
    onError: (err) => showToast(getErrorMessage(err, "Could not change visibility"), "error")
  });

  function togglePublish(startup) {
    if (!startup.is_published && !window.confirm(`Publish "${startup.name}"? Its profile, including revenue and funding figures, becomes visible to every investor on FounderOS.`)) return;
    publish.mutate({ id: startup.id, is_published: !startup.is_published });
  }

  function submit(e) {
    e.preventDefault();
    setFormError("");
    const parsed = startupSchema.safeParse(form);
    if (!parsed.success) return setFormError(parsed.error.errors[0].message);
    createStartup.mutate(parsed.data);
  }

  async function analyze(startup, type) {
    const title = type === "analyze" ? "AI Venture Metrics Analysis" : "AI Strategic Recommendations";
    setReport({ title, loading: true });
    try {
      const res = await api.get(`/startup/${startup.id}/${type}`);
      setReport((prev) => prev && { title, content: type === "analyze" ? res.data.analysis : res.data.strategy });
    } catch (err) {
      setReport((prev) => prev && { title, error: getErrorMessage(err, "The AI report is unavailable right now.") });
    }
  }

  const input = (key, label) => (
    <label className="field">
      {label}
      <input className="minimal-input" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );

  return (
    <>
      <PageHeader title="My Startups" description="Manage your ventures and choose which ones investors can see." />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="minimal-card p-5 sm:p-6 h-fit lg:sticky lg:top-20">
          <h2 className="text-lg font-semibold mb-5">Create Startup</h2>
          <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
            {input("name", "Startup name")}
            {input("description", "Description")}
            {input("stage", "Stage (Idea, Seed, Series A)")}
            {input("industry", "Industry")}
            {formError && <p role="alert" className="field-error">{formError}</p>}
            <button type="submit" className="btn-primary w-full" disabled={createStartup.isPending}>
              {createStartup.isPending ? "Creating..." : "Create Startup"}
            </button>
          </form>
        </section>

        <section className="lg:col-span-2 min-w-0">
          <h2 className="text-lg font-semibold mb-4">Your Portfolio</h2>
          {error ? <ErrorNotice error={error} onRetry={refetch} /> : isLoading ? <Spinner /> : startups.length === 0 ? (
            <Empty title="No startups yet"><p>Create your first venture with the form.</p></Empty>
          ) : (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {startups.map((s) => (
                <li key={s.id} className="minimal-card p-5 flex flex-col gap-4 min-w-0">
                  <div>
                    <h3 className="text-xl font-semibold break-words mb-2">{s.name}</h3>
                    <p className="text-sm text-muted-foreground mb-3 break-words">{s.description}</p>
                    <div className="flex flex-wrap gap-2">
                      <Badge status={s.is_published ? "active" : "pending"} label={s.is_published ? "Visible to investors" : "Private"} />
                      {s.stage && <Badge status="default" label={s.stage} />}
                      {s.industry && <Badge status="default" label={s.industry} />}
                    </div>
                  </div>
                  <ProgressBar percentage={s.goal_pct || 0} showPercent label="Goals Progress" />
                  <ProgressBar percentage={s.task_pct || 0} showPercent label="Tasks Progress" />
                  <div className="mt-auto grid grid-cols-2 gap-2 border-t border-border pt-4">
                    <button type="button" className="btn-secondary text-xs" onClick={() => setEditingId(s.id)}>Edit profile</button>
                    <button type="button" className={`text-xs ${s.is_published ? "btn-secondary" : "btn-accent"}`} disabled={publish.isPending} onClick={() => togglePublish(s)}>
                      {s.is_published ? "Unpublish" : "Publish"}
                    </button>
                    <button type="button" className="btn-secondary text-xs" onClick={() => analyze(s, "analyze")}>Metrics Analysis</button>
                    <button type="button" className="btn-secondary text-xs" onClick={() => analyze(s, "strategy")}>Strategy Move</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <InvestmentRequests />

      {editing && <EditProfile startup={editing} onClose={() => setEditingId(null)} />}

      {report && (
        <Modal title={report.title} onClose={() => setReport(null)} wide>
          {report.loading ? <Spinner label="Analyzing..." /> : report.error ? <ErrorNotice message={report.error} /> : <Markdown text={report.content} />}
        </Modal>
      )}
    </>
  );
}
