import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import api from "../api/axios";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/errors";

const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(["founder", "investor"])
});

export default function Register() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "founder" });
  const [formError, setFormError] = useState("");

  const registerMutation = useMutation({
    mutationFn: async (data) => (await api.post("/auth/register", data)).data,
    onSuccess: () => {
      showToast("Account created. Please sign in.", "success");
      navigate("/");
    },
    onError: (err) => setFormError(getErrorMessage(err, "Registration failed"))
  });

  const loading = registerMutation.isPending;
  const field = (key) => ({
    value: form[key],
    onChange: (e) => setForm({ ...form, [key]: e.target.value }),
    disabled: loading
  });

  function submit(e) {
    e.preventDefault();
    setFormError("");
    const parsed = registerSchema.safeParse(form);
    if (!parsed.success) return setFormError(parsed.error.errors[0].message);
    registerMutation.mutate(parsed.data);
  }

  return (
    <main className="min-h-screen flex flex-col justify-center items-center px-4 py-12">
      <div className="minimal-card p-6 sm:p-10 max-w-md w-full">
        <header className="mb-8">
          <p className="eyebrow mb-3">FounderOS</p>
          <h1 className="text-3xl font-semibold tracking-tight">Create your account</h1>
        </header>

        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <label className="field">
            I am a
            <select className="minimal-input" {...field("role")}>
              <option value="founder">Founder</option>
              <option value="investor">Investor</option>
            </select>
          </label>
          <label className="field">
            Full name
            <input className="minimal-input" autoComplete="name" {...field("name")} />
          </label>
          <label className="field">
            Email
            <input className="minimal-input" type="email" autoComplete="email" {...field("email")} />
          </label>
          <label className="field">
            Password
            <input className="minimal-input" type="password" autoComplete="new-password" {...field("password")} />
          </label>
          {formError && <p role="alert" className="field-error">{formError}</p>}
          <button type="submit" className="btn-primary w-full mt-2" disabled={loading}>
            {loading ? "Creating..." : "Create account"}
          </button>
        </form>

        <p className="mt-8 pt-6 border-t border-border text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/" className="text-accent-strong font-semibold underline underline-offset-4">Sign in</Link>
        </p>
      </div>
    </main>
  );
}
