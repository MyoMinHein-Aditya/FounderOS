import PageHeader from "../components/PageHeader";
import { useMe } from "../hooks/useMe";
import { logout, roleOf } from "../utils/auth";

export default function Settings() {
  const { data: user } = useMe();
  const rows = user
    ? [["Name", user.name], ["Email", user.email], ["Role", roleOf(user)], ["User ID", user.id]]
    : [];

  return (
    <>
      <PageHeader title="Settings" description="Your account." />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="minimal-card p-5 sm:p-6 lg:col-span-2">
          <h2 className="text-lg font-semibold mb-4">Account Information</h2>
          <dl className="divide-y divide-border">
            {rows.map(([label, value]) => (
              <div key={label} className="py-3">
                <dt className="eyebrow mb-1">{label}</dt>
                <dd className={`break-words ${label === "Role" ? "capitalize" : ""}`}>{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="minimal-card p-5 sm:p-6 h-fit flex flex-col gap-3">
          <h2 className="text-lg font-semibold mb-1">Session</h2>
          <button type="button" className="btn-secondary" onClick={() => window.dispatchEvent(new Event("open-notifications"))}>
            Notifications
          </button>
          <button type="button" className="btn-danger" onClick={logout}>Logout</button>
        </section>
      </div>
    </>
  );
}
