"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/PageHeader";
import { PageSkeleton } from "@/components/PageSkeleton";
import type { CalendarEventItem, CalendarEventSource } from "@/lib/calendar/events";

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function pad2(num: number): string {
  return String(num).padStart(2, "0");
}

function getMonthGridCells(year: number, monthIndex: number): (string | null)[] {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  // Monday-first index (Sen=0 .. Min=6)
  const leadingEmpty = (firstDay.getUTCDay() + 6) % 7;

  const cells: (string | null)[] = [];
  for (let i = 0; i < leadingEmpty; i++) {
    cells.push(null);
  }
  const monthPrefix = `${year}-${pad2(monthIndex + 1)}`;
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(`${monthPrefix}-${pad2(day)}`);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export default function KalenderPage() {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<"all" | CalendarEventSource>("all");
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = sourceFilter === "all" ? "" : `?source=${sourceFilter}`;
      const res = await fetch(`/api/calendar${qs}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Gagal memuat agenda kalender keluarga.");
      const data = await res.json();
      setEvents(data.events || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat kalender.");
    } finally {
      setLoading(false);
    }
  }, [sourceFilter]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  function changeMonth(delta: -1 | 1) {
    setSelectedDate(null);
    let nextMonth = viewMonth + delta;
    let nextYear = viewYear;
    if (nextMonth < 0) {
      nextMonth = 11;
      nextYear -= 1;
    } else if (nextMonth > 11) {
      nextMonth = 0;
      nextYear += 1;
    }
    setViewMonth(nextMonth);
    setViewYear(nextYear);
  }

  function jumpToToday() {
    const today = new Date();
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDate(null);
  }

  const monthPrefix = `${viewYear}-${pad2(viewMonth + 1)}`;
  const todayIso = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const ev of events) {
      const list = map.get(ev.date) || [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [events]);

  const monthCells = useMemo(
    () => getMonthGridCells(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const displayedEvents = useMemo(() => {
    if (selectedDate) {
      return events.filter((e) => e.date === selectedDate);
    }
    const inMonth = events.filter((e) => e.date.startsWith(monthPrefix));
    return inMonth.length > 0 ? inMonth : events.slice(0, 12);
  }, [events, selectedDate, monthPrefix]);

  const showingFallbackUpcoming =
    !selectedDate && !events.some((e) => e.date.startsWith(monthPrefix)) && events.length > 0;

  const icsHref =
    sourceFilter === "all" ? "/api/calendar/ics" : `/api/calendar/ics?source=${sourceFilter}`;

  function renderUrgencyBadge(urgency: CalendarEventItem["urgency"]) {
    if (urgency === "overdue") {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-destructive/15 text-destructive">
          Lewat Tempo
        </span>
      );
    }
    if (urgency === "due_soon") {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400">
          Segera (H-30)
        </span>
      );
    }
    return (
      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-muted text-primary">
        Terjadwal
      </span>
    );
  }

  return (
    <AppShell title="Kalender Jatuh Tempo">
      <div className="space-y-5">
        <PageHeader
          title="Kalender Jatuh Tempo"
          description="Pantau tenggat dokumen, jadwal servis kendaraan, dan garansi elektronik."
        />
        {/* Toolbar Filter & Ekspor .ics */}
        <div className="bg-card rounded-xl border border-border p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "all", label: "Semua Agenda" },
                { id: "document_expiry", label: "Jatuh Tempo Dokumen" },
                { id: "vehicle_service", label: "Servis Kendaraan" },
                { id: "electronics_warranty", label: "Garansi & Elektronik" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSourceFilter(opt.id)}
                className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold border transition-colors ${
                  sourceFilter === opt.id
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-foreground border-border hover:bg-muted"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <a
            href={icsHref}
            download="kalender-arsipku.ics"
            className="min-h-[44px] inline-flex items-center px-4 rounded-lg bg-amber-600 text-white dark:bg-amber-500 dark:text-slate-950 text-xs font-semibold hover:bg-amber-700 dark:hover:bg-amber-400"
          >
            Ekspor Kalender (.ics)
          </a>
        </div>

        {error && (
          <div role="alert" className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-xs text-destructive">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Grid Kalender Bulanan */}
          <section className="lg:col-span-7 bg-card rounded-xl border border-border p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-foreground">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => changeMonth(-1)}
                  aria-label="Bulan sebelumnya"
                  className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-border text-xs font-semibold hover:bg-background"
                >
                  Prev
                </button>
                <button
                  type="button"
                  onClick={jumpToToday}
                  className="min-h-[44px] px-3 rounded-lg border border-border text-xs font-semibold hover:bg-background"
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => changeMonth(1)}
                  aria-label="Bulan berikutnya"
                  className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-border text-xs font-semibold hover:bg-background"
                >
                  Next
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted-foreground">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-1">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {monthCells.map((isoDate, idx) => {
                if (!isoDate) {
                  return <div key={`empty-${idx}`} className="min-h-[52px] rounded-lg bg-background/60" />;
                }
                const dayEvents = eventsByDate.get(isoDate) || [];
                const isSelected = selectedDate === isoDate;
                const isToday = todayIso === isoDate;
                const hasOverdue = dayEvents.some((e) => e.urgency === "overdue");
                const hasDueSoon = dayEvents.some((e) => e.urgency === "due_soon");

                return (
                  <button
                    key={isoDate}
                    type="button"
                    onClick={() => setSelectedDate(isSelected ? null : isoDate)}
                    className={`min-h-[52px] rounded-xl p-1.5 border flex flex-col items-center justify-between transition-colors ${
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : isToday
                          ? "border-amber-500 bg-amber-100/50 dark:bg-amber-950/50 text-foreground"
                          : "border-border bg-card text-foreground hover:bg-background"
                    }`}
                  >
                    <span className="text-xs font-bold tabular-nums">
                      {Number(isoDate.slice(-2))}
                    </span>
                    {dayEvents.length > 0 && (
                      <div className="flex items-center gap-1">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isSelected
                              ? "bg-card"
                              : hasOverdue
                                ? "bg-destructive"
                                : hasDueSoon
                                  ? "bg-amber-600 dark:bg-amber-500"
                                  : "bg-primary text-primary-foreground"
                          }`}
                        />
                        {dayEvents.length > 1 && (
                          <span className="text-[10px] tabular-nums font-bold">
                            {dayEvents.length}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Daftar Agenda Bulan / Tanggal Terpilih */}
          <section className="lg:col-span-5 bg-card rounded-xl border border-border p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  {selectedDate
                    ? `Agenda Tanggal ${selectedDate}`
                    : showingFallbackUpcoming
                      ? "Agenda Terdekat Keluarga"
                      : `Agenda ${MONTH_NAMES[viewMonth]} ${viewYear}`}
                </h2>
                {showingFallbackUpcoming && (
                  <p className="text-[11px] text-muted-foreground">
                    Tidak ada agenda di bulan ini; menampilkan jadwal terdekat lainnya.
                  </p>
                )}
              </div>
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  className="min-h-[44px] px-3 rounded-lg border border-border text-xs font-semibold text-primary"
                >
                  Semua Bulan
                </button>
              )}
            </div>

            {loading ? (
              <PageSkeleton variant="list" />
            ) : displayedEvents.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4">
                Belum ada jatuh tempo dokumen atau jadwal servis kendaraan yang tercatat.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {displayedEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="p-3 rounded-xl border border-border bg-background space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs tabular-nums font-bold text-primary">
                        {ev.date}
                      </span>
                      {renderUrgencyBadge(ev.urgency)}
                    </div>
                    <Link
                      href={ev.href}
                      className="block text-sm font-bold text-foreground hover:underline"
                    >
                      {ev.title}
                    </Link>
                    <div className="text-xs text-muted-foreground">{ev.subtitle}</div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {ev.source === "document_expiry"
                          ? "Jatuh Tempo Dokumen"
                          : ev.source === "vehicle_service"
                            ? "Jadwal Servis Kendaraan"
                            : "Garansi & Elektronik"}
                      </span>
                      <Link
                        href={ev.href}
                        className="text-xs font-semibold text-primary hover:underline min-h-[32px] inline-flex items-center"
                      >
                        Buka Detail
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
