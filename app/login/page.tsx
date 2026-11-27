"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setError("");
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    }).catch(() => null);
    setSending(false);
    if (!response?.ok) {
      const body = (await response?.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "No se pudo entrar. Intenta de nuevo.");
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="card w-full max-w-sm rounded-3xl p-8">
        <h1 className="text-[28px] font-bold tracking-[-0.02em]">Semana</h1>
        <p className="mt-1 text-[15px] text-ink-2">Qualytech y Cuantiva, día por día.</p>
        <form onSubmit={submit} className="mt-6">
          <label htmlFor="password" className="text-[13px] font-medium text-ink-3">
            Contraseña
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 h-[52px] w-full rounded-2xl bg-surface-2 px-4 text-base text-ink"
          />
          <button
            type="submit"
            disabled={sending || !password}
            className="mt-4 h-[52px] w-full rounded-2xl bg-primary text-[15px] font-semibold text-on-primary disabled:opacity-50"
          >
            {sending ? "Entrando…" : "Entrar"}
          </button>
          {error ? (
            <p role="alert" className="mt-3 text-sm font-medium text-warn">
              {error}
            </p>
          ) : null}
        </form>
      </div>
    </main>
  );
}
