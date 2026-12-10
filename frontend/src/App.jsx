import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ToastProvider } from "./context/ToastContext";
import AppLayout from "./components/AppLayout";
import { PublicOnly, RequireAuth, RequireRole } from "./components/RequireAuth";
import { Spinner } from "./components/States";

const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Startup = lazy(() => import("./pages/Startup"));
const Goals = lazy(() => import("./pages/Goals"));
const Tasks = lazy(() => import("./pages/Tasks"));
const Settings = lazy(() => import("./pages/Settings"));
const AI = lazy(() => import("./pages/AI"));
const Notes = lazy(() => import("./pages/Notes"));
const Documents = lazy(() => import("./pages/Documents"));
const CalendarView = lazy(() => import("./pages/CalendarView"));
const Team = lazy(() => import("./pages/Team"));
const Kanban = lazy(() => import("./pages/Kanban"));
const Financials = lazy(() => import("./pages/Financials"));
const CRM = lazy(() => import("./pages/CRM"));
const Whiteboard = lazy(() => import("./pages/Whiteboard"));
const Investor = lazy(() => import("./pages/Investor"));
const AuditLog = lazy(() => import("./pages/AuditLog"));

const BrainOverlay = import.meta.env.DEV ? lazy(() => import("../devtools/brain/BrainOverlay")) : () => null;

function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Suspense fallback={<Spinner />}>
          <Routes>
            <Route path="/" element={<PublicOnly><Login /></PublicOnly>} />
            <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />

            <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
              <Route element={<RequireRole role="founder" />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/startup" element={<Startup />} />
                <Route path="/goal" element={<Goals />} />
                <Route path="/task" element={<Tasks />} />
                <Route path="/ai" element={<AI />} />
                <Route path="/notes" element={<Notes />} />
                <Route path="/documents" element={<Documents />} />
                <Route path="/calendar" element={<CalendarView />} />
                <Route path="/team" element={<Team />} />
                <Route path="/kanban" element={<Kanban />} />
                <Route path="/financials" element={<Financials />} />
                <Route path="/crm" element={<CRM />} />
                <Route path="/whiteboard" element={<Whiteboard />} />
              </Route>
              <Route element={<RequireRole role="investor" />}>
                <Route path="/investor" element={<Investor />} />
              </Route>
              <Route path="/settings" element={<Settings />} />
              <Route path="/audit" element={<AuditLog />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <Suspense fallback={null}>
          {import.meta.env.DEV && <BrainOverlay />}
        </Suspense>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
