"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

const ORDER = ["system", "light", "dark"] as const;
const LABEL = { system: "Tema: sistema", light: "Tema: claro", dark: "Tema: oscuro" } as const;

const subscribe = () => () => {};

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const current = (mounted && (theme as (typeof ORDER)[number])) || "system";
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
  const Icon = current === "light" ? Sun : current === "dark" ? Moon : Monitor;

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`${LABEL[current]}. Cambiar a ${LABEL[next].replace("Tema: ", "")}`}
      title={LABEL[current]}
      className="grid size-11 place-items-center rounded-full border border-line bg-surface text-ink-2 hover:text-ink"
    >
      <Icon size={18} strokeWidth={2} aria-hidden />
    </button>
  );
}
