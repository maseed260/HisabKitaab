"use client";

import { useState } from "react";
import { Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function AuthGate({
  onContinueLocal,
}: {
  onContinueLocal: () => void;
}) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const supabase = createClient();
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setMessage({
          kind: "ok",
          text: "Account created. Check your email if confirmation is enabled, or sign in.",
        });
      }
    } catch (err) {
      setMessage({
        kind: "error",
        text: err instanceof Error ? err.message : "Authentication failed",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--background)] p-4">
      <div className="surface-card w-full max-w-sm rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)]">
            <Wallet className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-base font-semibold leading-tight">HisabKitaab</h1>
            <p className="text-xs text-[var(--muted-foreground)]">
              Sync income, spending &amp; investments across devices
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border)] bg-[var(--background)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setMessage(null);
            }}
            className={`h-8 rounded-md text-xs font-medium transition-colors ${
              mode === "signin"
                ? "border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                : "border border-transparent text-[var(--muted-foreground)]"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setMessage(null);
            }}
            className={`h-8 rounded-md text-xs font-medium transition-colors ${
              mode === "signup"
                ? "border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                : "border border-transparent text-[var(--muted-foreground)]"
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-xs font-medium text-[var(--muted-foreground)]">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="block text-xs font-medium text-[var(--muted-foreground)]">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm focus:border-[var(--primary)] focus:outline-none"
            />
          </div>

          {message && (
            <p
              className="text-xs"
              style={{
                color: message.kind === "error" ? "var(--error)" : "var(--success)",
              }}
            >
              {message.text}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="h-10 w-full rounded-lg bg-[var(--primary)] text-xs font-medium text-[var(--primary-foreground)] hover:opacity-90 disabled:opacity-60"
          >
            {busy
              ? "Please wait..."
              : mode === "signin"
                ? "Sign in"
                : "Create account"}
          </button>
        </form>

        <div className="border-t border-[var(--border)] pt-3 text-center">
          <button
            type="button"
            onClick={onContinueLocal}
            className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] underline-offset-2 hover:underline"
          >
            Continue in local demo mode
          </button>
        </div>
      </div>
    </div>
  );
}
