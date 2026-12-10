import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import api from "../api/axios";
import PageHeader from "../components/PageHeader";
import Pagination from "../components/Pagination";
import { Empty, ErrorNotice, Spinner } from "../components/States";
import { dateTime } from "../utils/format";

const PAGE_SIZE = 20;

// Mirrors the codes the backend services record.
const ACTIONS = [
  "REGISTER", "LOGIN", "LOGIN_FAILED",
  "CREATE_STARTUP", "UPDATE_STARTUP", "PUBLISH_STARTUP", "UNPUBLISH_STARTUP",
  "CREATE_GOAL", "UPDATE_GOAL", "COMPLETE_GOAL",
  "CREATE_TASK", "COMPLETE_TASK", "GENERATE_TASKS",
  "CREATE_NOTE", "UPDATE_NOTE", "PIN_NOTE", "UNPIN_NOTE", "DELETE_NOTE",
  "SAVE_DOCUMENT", "CREATE_EVENT", "DELETE_EVENT",
  "CREATE_LEAD", "UPDATE_LEAD_STAGE", "DELETE_LEAD",
  "CREATE_TEAM", "ADD_TEAM_MEMBER", "LEAVE_TEAM", "ADD_COMMENT",
  "ADD_WATCHLIST", "REMOVE_WATCHLIST",
  "CREATE_INVESTMENT_REQUEST", "ACCEPT_INVESTMENT_REQUEST", "DECLINE_INVESTMENT_REQUEST"
];
const RESOURCE_TYPES = ["User", "Startup", "Goal", "Task", "Note", "Document", "CalendarEvent", "CRMLead", "Team", "InvestmentRequest"];

export function readableAction(action = "") {
  const words = action.replace(/[._-]+/g, " ").trim().toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1) : "Activity";
}

function Metadata({ data }) {
  if (!data || typeof data !== "object" || Object.keys(data).length === 0) return null;
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-xs font-semibold text-accent-strong">Details</summary>
      <dl className="mt-2 grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
        {Object.entries(data).map(([key, value]) => (
          <div key={key} className="contents">
            <dt className="font-semibold text-muted-foreground">{key.replace(/_/g, " ")}</dt>
            <dd className="break-all">{typeof value === "object" && value !== null ? JSON.stringify(value) : String(value)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export default function AuditLog() {
  const [action, setAction] = useState("");
  const [resourceType, setResourceType] = useState("");
  const [page, setPage] = useState(1);

  const fetchPage = async (n) => {
    const params = { page: n, limit: PAGE_SIZE, action: action || undefined, resource_type: resourceType || undefined };
    return (await api.get("/audit/my_logs", { params })).data;
  };

  const { data: logs = [], isLoading, error, refetch } = useQuery({
    queryKey: ["auditLogs", action, resourceType, page],
    queryFn: () => fetchPage(page),
    placeholderData: keepPreviousData
  });

  // The API returns a plain list, so a full page is followed by a look at the next one.
  const { data: nextPage = [] } = useQuery({
    queryKey: ["auditLogs", action, resourceType, page + 1],
    queryFn: () => fetchPage(page + 1),
    enabled: logs.length === PAGE_SIZE
  });

  const filtered = action || resourceType;

  return (
    <>
      <PageHeader title="Audit Trail" description="A record of your account's activity, newest first." />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6 max-w-xl">
        <label className="field">
          Action
          <select className="minimal-input" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>
            <option value="">All actions</option>
            {ACTIONS.map((a) => <option key={a} value={a}>{readableAction(a)}</option>)}
          </select>
        </label>
        <label className="field">
          Resource type
          <select className="minimal-input" value={resourceType} onChange={(e) => { setResourceType(e.target.value); setPage(1); }}>
            <option value="">All resources</option>
            {RESOURCE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
      </div>

      {error ? (
        <ErrorNotice error={error} onRetry={refetch} />
      ) : isLoading ? (
        <Spinner label="Loading activity..." />
      ) : logs.length === 0 ? (
        <Empty title="No activity found">{filtered && <p>Try clearing the filters.</p>}</Empty>
      ) : (
        <ol className="minimal-card divide-y divide-border">
          {logs.map((log) => (
            <li key={log.id} className="p-4 text-sm">
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <div className="min-w-0">
                  <p className="font-semibold">{readableAction(log.action)}</p>
                  <p className="text-xs text-muted-foreground">{log.resource_type} #{log.resource_id}</p>
                </div>
                <time className="text-xs text-muted-foreground shrink-0">{dateTime(log.timestamp)}</time>
              </div>
              <Metadata data={log.metadata} />
            </li>
          ))}
        </ol>
      )}

      <Pagination currentPage={page} hasNext={logs.length === PAGE_SIZE && nextPage.length > 0} onPageChange={setPage} />
    </>
  );
}
