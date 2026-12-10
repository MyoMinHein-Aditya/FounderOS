import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import api from "../api/axios";
import Modal from "../components/Modal";
import PageHeader from "../components/PageHeader";
import Pagination from "../components/Pagination";
import { Empty, ErrorNotice, Spinner } from "../components/States";
import { useDebounce } from "../hooks/useDebounce";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/errors";
import { dateTime, money, safeUrl, text } from "../utils/format";

const PAGE_SIZE = 12;
const TABS = [["discover", "Discover"], ["watchlist", "Watchlist"], ["requests", "My requests"], ["market", "Market"]];

const interestSchema = z.object({
  amount: z.number({ required_error: "Enter an amount", invalid_type_error: "Enter an amount" }).positive("Enter an amount greater than zero"),
  message: z.string().max(2000, "Message is too long")
});

function useWatchlistToggle() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  return useMutation({
    mutationFn: async ({ id, watchlisted }) =>
      watchlisted ? api.delete(`/investor/watchlist/${id}`) : api.post("/investor/watchlist", { startup_id: id }),
    onSuccess: (_, { watchlisted }) => {
      showToast(watchlisted ? "Removed from watchlist" : "Added to watchlist", "success");
      for (const key of ["discover", "watchlist", "startupDetail"]) queryClient.invalidateQueries({ queryKey: ["investor", key] });
    },
    onError: (err) => showToast(getErrorMessage(err, "Could not update the watchlist"), "error")
  });
}

function WatchButton({ id, name, watchlisted, toggle }) {
  return (
    <button
      type="button"
      className="btn-secondary text-xs"
      aria-label={watchlisted ? `Remove ${name} from watchlist` : `Save ${name} to watchlist`}
      disabled={toggle.isPending && toggle.variables?.id === id}
      onClick={() => toggle.mutate({ id, watchlisted })}
    >
      {watchlisted ? "Saved ✓" : "Save"}
    </button>
  );
}

function StartupCard({ startup, watchlisted, toggle, onOpen }) {
  return (
    <li className="minimal-card p-5 flex flex-col gap-3 min-w-0">
      <div className="flex flex-wrap gap-2">
        <span className="chip">{startup.industry || "Industry not provided"}</span>
        <span className="chip">{startup.stage || "Stage not provided"}</span>
      </div>
      <h2 className="text-xl font-semibold break-words">{startup.name}</h2>
      <p className="text-xs text-muted-foreground">Founder: {text(startup.founder_name)} · {text(startup.location)}</p>
      <p className="text-sm line-clamp-3 break-words">{startup.description || "No description provided."}</p>
      <dl className="grid grid-cols-2 gap-3 text-sm border-t border-border pt-3 mt-auto">
        <div className="min-w-0"><dt className="eyebrow">Revenue</dt><dd className="break-words">{money(startup.revenue)}</dd></div>
        <div className="min-w-0"><dt className="eyebrow">Seeking</dt><dd className="break-words">{money(startup.funding_sought)}</dd></div>
      </dl>
      <div className="flex gap-2">
        <button type="button" className="btn-primary text-xs flex-1" onClick={() => onOpen(startup.id)} aria-label={`View ${startup.name}`}>View profile</button>
        <WatchButton id={startup.id} name={startup.name} watchlisted={watchlisted} toggle={toggle} />
      </div>
    </li>
  );
}

function InterestForm({ startupId }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState("");

  const send = useMutation({
    mutationFn: async (body) => api.post("/investor/request", { startup_id: startupId, ...body }),
    onSuccess: () => {
      setAmount("");
      setMessage("");
      showToast("Interest sent to the founder", "success");
      queryClient.invalidateQueries({ queryKey: ["investor", "requests"] });
    },
    onError: (err) => setFormError(getErrorMessage(err, "Could not send your request"))
  });

  function submit(e) {
    e.preventDefault();
    setFormError("");
    const parsed = interestSchema.safeParse({ amount: amount === "" ? undefined : Number(amount), message: message.trim() });
    if (!parsed.success) return setFormError(parsed.error.errors[0].message);
    send.mutate({ amount: parsed.data.amount, message: parsed.data.message || undefined });
  }

  return (
    <form className="border-t border-border pt-5 mt-5 flex flex-col gap-4" onSubmit={submit} noValidate>
      <div>
        <h3 className="text-lg font-semibold">Express interest</h3>
        <p className="text-xs text-muted-foreground mt-1">This sends the founder your name, email, amount and message. No money is moved.</p>
      </div>
      <label className="field">
        Amount (₹)
        <input className="minimal-input" type="number" min="1" step="any" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <label className="field">
        Message (optional)
        <textarea className="minimal-input min-h-24" maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />
      </label>
      {formError && <p role="alert" className="field-error">{formError}</p>}
      <button type="submit" className="btn-accent self-start" disabled={send.isPending}>{send.isPending ? "Sending..." : "Send to founder"}</button>
    </form>
  );
}

function StartupDetail({ id, toggle, onClose }) {
  const { data: s, error, refetch } = useQuery({
    queryKey: ["investor", "startupDetail", id],
    queryFn: async () => (await api.get(`/investor/startup/${id}`)).data
  });
  const website = safeUrl(s?.website);
  const logo = safeUrl(s?.logo_url);

  return (
    <Modal title={s?.name || "Startup profile"} subtitle={s ? `Founded by ${text(s.founder_name)}` : undefined} onClose={onClose} wide>
      {error ? <ErrorNotice error={error} onRetry={refetch} /> : !s ? <Spinner /> : (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-4">
            {logo && <img src={logo} alt={`${s.name} logo`} className="w-12 h-12 rounded-md object-contain border border-border" referrerPolicy="no-referrer" />}
            <WatchButton id={s.id} name={s.name} watchlisted={!!s.is_watchlisted} toggle={toggle} />
            {website
              ? <a href={website} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-accent-strong underline break-all">{website}</a>
              : <span className="text-sm text-muted-foreground break-all">Website: {text(s.website)}</span>}
          </div>
          <p className="text-sm leading-relaxed mb-4 break-words">{s.description || "No description provided."}</p>
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm mb-4">
            {[
              ["Industry", text(s.industry)], ["Stage", text(s.stage)], ["Location", text(s.location)],
              ["Founded", text(s.founding_date)], ["Team size", text(s.team_size)], ["Customers", text(s.customers)],
              ["Revenue", money(s.revenue)], ["Funding sought", money(s.funding_sought)], ["Estimated valuation", money(s.estimated_valuation)]
            ].map(([label, value]) => (
              <div key={label} className="min-w-0"><dt className="eyebrow">{label}</dt><dd className="break-words">{value}</dd></div>
            ))}
          </dl>
          {[["Business model", s.business_model], ["Target market", s.target_market], ["Pitch", s.pitch]].map(([label, value]) => (
            <div key={label} className="mb-3">
              <p className="eyebrow">{label}</p>
              <p className="text-sm whitespace-pre-wrap break-words">{text(value)}</p>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">All figures are reported by the founder and not verified by FounderOS.</p>
          <InterestForm startupId={s.id} />
        </>
      )}
    </Modal>
  );
}

function Discover({ toggle, onOpen }) {
  const [search, setSearch] = useState("");
  const [industry, setIndustry] = useState("");
  const [stage, setStage] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);
  const query = useDebounce(search.trim());

  const { data: filters } = useQuery({
    queryKey: ["investor", "filters"],
    queryFn: async () => (await api.get("/investor/filters")).data
  });

  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ["investor", "discover", query, industry, stage, sortBy, page],
    queryFn: async () => {
      const params = { search: query || undefined, industry: industry || undefined, stage: stage || undefined, sort_by: sortBy, page, limit: PAGE_SIZE };
      return (await api.get("/investor/discover", { params })).data;
    },
    placeholderData: keepPreviousData
  });

  const set = (setter) => (e) => { setter(e.target.value); setPage(1); };

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <label className="field">
          Search
          <input className="minimal-input" type="search" placeholder="Name or description" value={search} onChange={set(setSearch)} />
        </label>
        <label className="field">
          Industry
          <select className="minimal-input" value={industry} onChange={set(setIndustry)}>
            <option value="">All industries</option>
            {(filters?.industries || []).map((i) => <option key={i} value={i}>{i}</option>)}
          </select>
        </label>
        <label className="field">
          Stage
          <select className="minimal-input" value={stage} onChange={set(setStage)}>
            <option value="">All stages</option>
            {(filters?.stages || []).map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label className="field">
          Sort by
          <select className="minimal-input" value={sortBy} onChange={set(setSortBy)}>
            <option value="newest">Newest</option>
            <option value="name">Name</option>
            <option value="revenue">Revenue</option>
          </select>
        </label>
      </div>

      {error ? <ErrorNotice error={error} onRetry={refetch} /> : isLoading || !data ? <Spinner label="Loading startups..." /> : data.items.length === 0 ? (
        <Empty title="No startups found">
          <p>{query || industry || stage ? "Try different search terms or filters." : "No founder has published a startup yet."}</p>
        </Empty>
      ) : (
        <>
          <p className="text-xs text-muted-foreground mb-3" aria-live="polite">{data.total} {data.total === 1 ? "startup" : "startups"}</p>
          <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.items.map((s) => <StartupCard key={s.id} startup={s} watchlisted={!!s.is_watchlisted} toggle={toggle} onOpen={onOpen} />)}
          </ul>
          <Pagination currentPage={page} totalPages={data.total_pages} onPageChange={setPage} />
        </>
      )}
    </>
  );
}

function Watchlist({ toggle, onOpen }) {
  const { data, error, refetch } = useQuery({
    queryKey: ["investor", "watchlist"],
    queryFn: async () => (await api.get("/investor/watchlist")).data
  });
  if (error) return <ErrorNotice error={error} onRetry={refetch} />;
  if (!data) return <Spinner />;
  const items = Array.isArray(data) ? data : data.items || [];
  if (!items.length) return <Empty title="Your watchlist is empty"><p>Save startups from Discover to follow them here.</p></Empty>;
  return (
    <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {items.map((s) => <StartupCard key={s.id} startup={s} watchlisted toggle={toggle} onOpen={onOpen} />)}
    </ul>
  );
}

function Requests() {
  const { data, error, refetch } = useQuery({
    queryKey: ["investor", "requests"],
    queryFn: async () => (await api.get("/investor/requests")).data
  });
  if (error) return <ErrorNotice error={error} onRetry={refetch} />;
  if (!data) return <Spinner />;
  if (!data.length) return <Empty title="No requests yet"><p>Open a startup and express interest to see it here.</p></Empty>;
  return (
    <ul className="minimal-card divide-y divide-border">
      {data.map((r) => (
        <li key={r.id} className="p-4 flex flex-col sm:flex-row sm:justify-between gap-2 text-sm">
          <div className="min-w-0">
            <p className="font-semibold break-words">{r.startup_name}</p>
            <p>{money(r.amount)}</p>
            {r.message && <p className="text-muted-foreground break-words">{r.message}</p>}
            <p className="text-xs text-muted-foreground">{dateTime(r.created_at)}</p>
          </div>
          <span className="chip capitalize self-start">{r.status}</span>
        </li>
      ))}
    </ul>
  );
}

function Breakdown({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section className="minimal-card p-5">
      <h2 className="text-lg font-semibold mb-4">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">No data yet.</p> : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.name || "none"} className="text-sm">
              <div className="flex justify-between gap-3 mb-1"><span className="break-words min-w-0">{r.name || "Not provided"}</span><span className="font-semibold">{r.count}</span></div>
              <div className="progress-bar" aria-hidden="true"><div className="progress-fill" style={{ width: `${(r.count / max) * 100}%` }}></div></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Market() {
  const { data, error, refetch } = useQuery({
    queryKey: ["investor", "market"],
    queryFn: async () => (await api.get("/investor/market")).data
  });
  if (error) return <ErrorNotice error={error} onRetry={refetch} />;
  if (!data) return <Spinner />;
  return (
    <>
      <p className="text-sm text-muted-foreground mb-4">Calculated from startups published on FounderOS. This is not wider market data.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
        <div className="minimal-card p-5"><p className="eyebrow mb-2">Published startups</p><p className="text-3xl font-heading font-semibold">{data.total_startups}</p></div>
        <div className="minimal-card p-5"><p className="eyebrow mb-2">Total funding sought</p><p className="text-3xl font-heading font-semibold break-words">{money(data.total_funding_sought)}</p></div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Breakdown title="By industry" rows={data.by_industry || []} />
        <Breakdown title="By stage" rows={data.by_stage || []} />
      </div>
    </>
  );
}

export default function Investor() {
  const [tab, setTab] = useState("discover");
  const [openId, setOpenId] = useState(null);
  const toggle = useWatchlistToggle();

  return (
    <>
      <PageHeader title="Investor Dashboard" description="Discover published startups, keep a watchlist and tell founders you're interested." />

      <div role="tablist" aria-label="Investor sections" className="flex overflow-x-auto border-b border-border mb-6">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="investor-panel" className="tab" onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      <div id="investor-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "discover" && <Discover toggle={toggle} onOpen={setOpenId} />}
        {tab === "watchlist" && <Watchlist toggle={toggle} onOpen={setOpenId} />}
        {tab === "requests" && <Requests />}
        {tab === "market" && <Market />}
      </div>

      {openId !== null && <StartupDetail id={openId} toggle={toggle} onClose={() => setOpenId(null)} />}
    </>
  );
}
