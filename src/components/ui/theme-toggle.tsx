"use client";

import {
  MonitorIcon,
  MoonIcon,
  PaletteIcon,
  SunIcon,
} from "lucide-react";
import { useTheme } from "@/components/ui/theme-provider";
import { cn } from "@/lib/utils";

const themes = [
  { value: "light", icon: SunIcon, label: "Terang" },
  { value: "dark", icon: MoonIcon, label: "Gelap" },
  { value: "system", icon: MonitorIcon, label: "Sistem" },
] as const;

interface ThemeToggleProps {
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const { theme, setTheme } = useTheme();

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  if (compact) {
    const Icon = theme === "dark" ? MoonIcon : SunIcon;
    const label = `Ganti ke mode ${theme === "dark" ? "terang" : "gelap"}`;

    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={label}
        title={label}
        className="flex size-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border bg-background text-foreground transition-colors hover:bg-muted md:size-8 md:min-h-0 md:min-w-0 md:border-0"
      >
        <Icon className="size-4" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2 px-2 py-1.5">
      <div className="flex items-center gap-2 text-sm">
        <PaletteIcon className="size-4 text-muted-foreground" aria-hidden="true" />
        <span className="font-medium">Tema</span>
      </div>

      <div className="relative flex items-center gap-0.5 rounded-full border bg-muted/50 p-0.5">
        {themes.map(({ value, icon: Icon, label }) => {
          const active = theme === value;

          return (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              aria-label={`Tema ${label}`}
              aria-pressed={active}
              title={`Tema ${label}`}
              className={cn(
                "relative flex size-11 items-center justify-center rounded-full transition-colors md:size-7",
                active
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {active && (
                <span className="absolute inset-0 rounded-full bg-background shadow-sm ring-1 ring-border" />
              )}

              <Icon className="relative size-3.5" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
