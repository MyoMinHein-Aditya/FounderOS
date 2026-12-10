import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import api from "../api/axios";
import PageHeader from "../components/PageHeader";
import { ErrorNotice, Spinner } from "../components/States";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/errors";

const teamSchema = z.object({ name: z.string().trim().min(1, "Team name is required") });
const inviteSchema = z.object({ email: z.string().email("Invalid email address") });

export default function Team() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [teamName, setTeamName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");

  const { data: team, isLoading, error, refetch } = useQuery({
    queryKey: ["team"],
    queryFn: async () => (await api.get("/collaboration/teams/my_team")).data || null
  });

  const { data: members = [], error: membersError } = useQuery({
    queryKey: ["teamMembers", team?.id],
    queryFn: async () => (await api.get(`/collaboration/teams/${team.id}/members`)).data,
    enabled: !!team?.id
  });

  const createTeam = useMutation({
    mutationFn: async (data) => api.post("/collaboration/teams/create", data),
    onSuccess: () => {
      showToast("Team created", "success");
      queryClient.invalidateQueries({ queryKey: ["team"] });
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to create team"), "error")
  });

  const invite = useMutation({
    mutationFn: async (data) => api.post(`/collaboration/teams/${team.id}/add_member`, { email: data.email, role: "Member" }),
    onSuccess: () => {
      showToast("Teammate added", "success");
      setInviteEmail("");
      queryClient.invalidateQueries({ queryKey: ["teamMembers", team.id] });
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to add teammate"), "error")
  });

  const leave = useMutation({
    mutationFn: async () => api.post(`/collaboration/teams/${team.id}/leave`),
    onSuccess: () => {
      showToast("You left the team", "success");
      queryClient.setQueryData(["team"], null);
    },
    onError: (err) => showToast(getErrorMessage(err, "Failed to leave the team"), "error")
  });

  function submit(schema, value, mutation) {
    return (e) => {
      e.preventDefault();
      const parsed = schema.safeParse(value);
      if (!parsed.success) return showToast(parsed.error.errors[0].message, "warning");
      mutation.mutate(parsed.data);
    };
  }

  return (
    <>
      <PageHeader title="Team Workspace" description="List your co-founders. Startups, goals and tasks are not shared with teammates yet." />

      {isLoading ? <Spinner /> : error ? <ErrorNotice error={error} onRetry={refetch} /> : !team ? (
        <form className="minimal-card p-6 max-w-md mx-auto flex flex-col gap-4" onSubmit={submit(teamSchema, { name: teamName }, createTeam)} noValidate>
          <h2 className="text-lg font-semibold">Create Team</h2>
          <p className="text-sm text-muted-foreground">Create a team to keep your co-founders in one place.</p>
          <label className="field">Team name<input className="minimal-input" value={teamName} onChange={(e) => setTeamName(e.target.value)} /></label>
          <button type="submit" className="btn-primary w-full" disabled={createTeam.isPending}>{createTeam.isPending ? "Creating..." : "Create Team"}</button>
        </form>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="minimal-card p-5 sm:p-6 h-fit flex flex-col gap-5 min-w-0">
            <div>
              <p className="eyebrow">Your team</p>
              <h2 className="text-2xl font-semibold mt-1 break-words">{team.name}</h2>
              <p className="text-xs text-muted-foreground">Role: {team.role}</p>
            </div>
            {team.role !== "Admin" && (
              <button type="button" className="btn-outline" onClick={() => leave.mutate()} disabled={leave.isPending}>
                {leave.isPending ? "Leaving..." : "Leave team"}
              </button>
            )}
            {team.role === "Admin" && (
              <form className="border-t border-border pt-5 flex flex-col gap-3" onSubmit={submit(inviteSchema, { email: inviteEmail }, invite)} noValidate>
                <label className="field">Teammate email<input className="minimal-input" type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} /></label>
                <button type="submit" className="btn-primary w-full" disabled={invite.isPending}>{invite.isPending ? "Adding..." : "Add Member"}</button>
              </form>
            )}
          </section>

          <section className="lg:col-span-2 minimal-card p-5 sm:p-6 min-w-0">
            <h2 className="text-lg font-semibold mb-4">Teammates</h2>
            {membersError ? <ErrorNotice error={membersError} /> : (
              <ul className="divide-y divide-border">
                {members.map((member) => (
                  <li key={member.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{member.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{member.email}</p>
                    </div>
                    <span className="chip">{member.role}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
