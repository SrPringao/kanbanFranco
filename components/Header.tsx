"use client";

import { CalendarDays, FolderKanban, LogOut, Monitor, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { capitalize, dayNumber, isoWeekNumber, longDate, monthShort, weekdayName } from "@/lib/dates";
import { headerSummary } from "@/lib/views";
import { useBoard } from "./BoardContext";
import { ThemeToggle } from "./ThemeToggle";

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export function AvatarMenu() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const item = "flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm hover:bg-surface-2";
  const themeItem = (value: string, label: string, icon: ReactNode) => (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={theme === value}
      onClick={() => setTheme(value)}
      className={`${item} sm:hidden ${theme === value ? "font-semibold" : ""}`}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div ref={wrapper} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menú de la cuenta"
        className="grid size-11 place-items-center rounded-full bg-primary text-base font-semibold text-on-primary"
      >
        F
      </button>
      {open ? (
        <div role="menu" className="card anim-fade absolute right-0 top-13 z-40 w-48 rounded-2xl p-1.5">
          {themeItem("system", "Tema del sistema", <Monitor size={16} aria-hidden />)}
          {themeItem("light", "Tema claro", <Sun size={16} aria-hidden />)}
          {themeItem("dark", "Tema oscuro", <Moon size={16} aria-hidden />)}
          <Link href="/proyectos" role="menuitem" className={item} onClick={() => setOpen(false)}>
            <FolderKanban size={16} aria-hidden />
            Proyectos
          </Link>
          <button type="button" role="menuitem" onClick={logout} className={item}>
            <LogOut size={16} aria-hidden />
            Salir
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function Header() {
  const { today, tasks } = useBoard();
  const { pending, beforeMonday } = headerSummary(tasks, today);
  const summary = [plural(pending, "pendiente para hoy", "pendientes para hoy")];
  if (beforeMonday) summary.push(plural(beforeMonday, "vence esta semana", "vencen esta semana"));

  return (
    <header className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="hidden text-sm text-ink-3 sm:block">
          {capitalize(weekdayName(today))} · semana {isoWeekNumber(today)}
        </p>
        <p className="text-sm font-medium text-ink-3 sm:hidden">{capitalize(weekdayName(today))}</p>
        <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] sm:text-[36px]">
          <span className="hidden sm:inline">{longDate(today)}</span>
          <span className="sm:hidden">
            {dayNumber(today)} {monthShort(today)}
          </span>
        </h1>
        <p className="mt-1 hidden text-[15px] text-ink-2 sm:block">{summary.join(" · ")}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Link
          href="/semana"
          className="hidden h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink-2 hover:text-ink sm:inline-flex"
        >
          <CalendarDays size={18} aria-hidden />
          Semana
        </Link>
        <span className="hidden sm:block">
          <ThemeToggle />
        </span>
        <AvatarMenu />
      </div>
    </header>
  );
}
