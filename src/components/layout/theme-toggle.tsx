"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

type Theme = "light" | "dark" | "system";
const KEY = "theme";
const LABEL: Record<Theme, string> = {
  system: "Darstellung: automatisch",
  light: "Darstellung: hell",
  dark: "Darstellung: dunkel",
};

const listeners = new Set<() => void>();

function readTheme(): Theme {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

function applyTheme(theme: Theme) {
  const dark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onSystemChange = () => {
    applyTheme(readTheme());
    callback();
  };
  media.addEventListener("change", onSystemChange);
  return () => {
    listeners.delete(callback);
    media.removeEventListener("change", onSystemChange);
  };
}

/** Three visible choices: automatic, light, dark. Stored in this browser only. */
export function ThemeToggle() {
  const theme = useSyncExternalStore<Theme>(subscribe, readTheme, () => "system");

  function choose(next: Theme) {
    try {
      if (next === "system") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
    } catch {
      // Storage can be blocked; the theme then only applies until reload.
    }
    applyTheme(next);
    listeners.forEach((l) => l());
  }

  const options: { value: Theme; Icon: typeof Sun }[] = [
    { value: "system", Icon: Monitor },
    { value: "light", Icon: Sun },
    { value: "dark", Icon: Moon },
  ];

  return (
    <div role="group" aria-label="Darstellung" className="flex rounded-md border border-current/30 p-0.5">
      {options.map(({ value, Icon }) => (
        <button
          key={value}
          type="button"
          onClick={() => choose(value)}
          aria-label={LABEL[value]}
          aria-pressed={theme === value}
          title={LABEL[value]}
          className="inline-flex size-7 items-center justify-center rounded-sm opacity-70 transition aria-pressed:bg-background/25 aria-pressed:opacity-100"
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>
  );
}
