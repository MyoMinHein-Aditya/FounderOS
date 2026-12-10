import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import api from "../api/axios";
import { homeFor, setToken, clearToken } from "../utils/auth";
import { getErrorMessage } from "../utils/errors";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required")
});

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState("");

  const loginMutation = useMutation({
    mutationFn: async (credentials) => {
      const { data } = await api.post("/auth/login", credentials);
      setToken(data.access_token);
      try {
        return (await api.get("/auth/me")).data;
      } catch (err) {
        clearToken();
        throw err;
      }
    },
    onSuccess: (user) => {
      window.location.href = homeFor(user.role);
    },
    onError: (err) => setFormError(getErrorMessage(err, "Login failed"))
  });

  function submit(e) {
    e.preventDefault();
    setFormError("");
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) return setFormError(parsed.error.errors[0].message);
    loginMutation.mutate(parsed.data);
  }

  return (
    <main className="min-h-screen flex flex-col justify-center items-center px-4 py-12">
      <div className="minimal-card p-6 sm:p-10 max-w-md w-full">
        <header className="mb-8">
          <p className="eyebrow mb-3">Venture workspace</p>
          <h1 className="text-4xl font-semibold tracking-tight">FounderOS</h1>
          <p className="text-muted-foreground text-sm mt-2">Sign in to your startup command center.</p>
        </header>

        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <label className="field">
            Email
            <input className="minimal-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={loginMutation.isPending} />
          </label>
          <label className="field">
            Password
            <input className="minimal-input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={loginMutation.isPending} />
          </label>
          {formError && <p role="alert" className="field-error">{formError}</p>}
          <button type="submit" className="btn-primary w-full mt-2" disabled={loginMutation.isPending}>
            {loginMutation.isPending ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="mt-8 pt-6 border-t border-border text-sm text-muted-foreground">
          Don't have an account?{" "}
          <Link to="/register" className="text-accent-strong font-semibold underline underline-offset-4">Create one</Link>
        </p>
      </div>
    </main>
  );
}
