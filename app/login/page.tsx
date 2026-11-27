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
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    setSending(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "La contraseña no coincide");
      return;
    }
    router.push("/");
  }

  return (
    <main className="login">
      <div className="login-card">
        <h1>Semana</h1>
        <p>Qualytech y Cuantiva, por día.</p>
        <form onSubmit={submit}>
          <label htmlFor="password">Contraseña</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button className="primary" type="submit" disabled={sending}>
            Entrar
          </button>
          {error ? <p className="alert">{error}</p> : null}
        </form>
      </div>
    </main>
  );
}
