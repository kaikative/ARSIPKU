"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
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
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-[#B91C1C]">
          Lewat Tempo
        </span>
      );
    }
    if (urgency === "due_soon") {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E]">
          Segera (H-30)
        </span>
      );
    }
    return (
      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F2EFE9] text-[#1E3A5F]">
        Terjadwal
      </span>
    );
  }

  return (
    <AppShell title="Kalender Jatuh Tempo">
      <div className="space-y-5">
        {/* Toolbar Filter & Ekspor .ics */}
        <div className="bg-white rounded-xl border border-[#E5E0D8] p-4 flex flex-wrap items-center justify-between gap-3">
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
                    ? "bg-[#1E3A5F] text-white border-[#1E3A5F]"
                    : "bg-[#FAF8F5] text-[#1F2937] border-[#E5E0D8] hover:bg-[#F2EFE9]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <a
            href={icsHref}
            download="kalender-arsipku.ics"
            className="min-h-[44px] inline-flex items-center px-4 rounded-lg bg-[#B45309] text-white text-xs font-semibold hover:bg-[#92400E]"
          >
            Ekspor Kalender (.ics)
          </a>
        </div>

        {error && (
          <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Grid Kalender Bulanan */}
          <section className="lg:col-span-7 bg-white rounded-xl border border-[#E5E0D8] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#1F2937]">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => changeMonth(-1)}
                  aria-label="Bulan sebelumnya"
                  className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[#E5E0D8] text-xs font-semibold hover:bg-[#FAF8F5]"
                >
                  Prev
                </button>
                <button
                  type="button"
                  onClick={jumpToToday}
                  className="min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-xs font-semibold hover:bg-[#FAF8F5]"
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => changeMonth(1)}
                  aria-label="Bulan berikutnya"
                  className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[#E5E0D8] text-xs font-semibold hover:bg-[#FAF8F5]"
                >
                  Next
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#4B5563]">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-1">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {monthCells.map((isoDate, idx) => {
                if (!isoDate) {
                  return <div key={`empty-${idx}`} className="min-h-[52px] rounded-lg bg-[#FAF8F5]/60" />;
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
                        ? "border-[#1E3A5F] bg-[#1E3A5F] text-white"
                        : isToday
                          ? "border-[#B45309] bg-[#FEF3C7]/40 text-[#1F2937]"
                          : "border-[#E5E0D8] bg-white text-[#1F2937] hover:bg-[#FAF8F5]"
                    }`}
                  >
                    <span className="text-xs font-bold font-mono-code">
                      {Number(isoDate.slice(-2))}
                    </span>
                    {dayEvents.length > 0 && (
                      <div className="flex items-center gap-1">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isSelected
                              ? "bg-white"
                              : hasOverdue
                                ? "bg-[#B91C1C]"
                                : hasDueSoon
                                  ? "bg-[#B45309]"
                                  : "bg-[#1E3A5F]"
                          }`}
                        />
                        {dayEvents.length > 1 && (
                          <span className="text-[10px] font-mono-code font-bold">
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
          <section className="lg:col-span-5 bg-white rounded-xl border border-[#E5E0D8] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#E5E0D8] pb-3">
              <div>
                <h2 className="text-sm font-bold text-[#1F2937]">
                  {selectedDate
                    ? `Agenda Tanggal ${selectedDate}`
                    : showingFallbackUpcoming
                      ? "Agenda Terdekat Keluarga"
                      : `Agenda ${MONTH_NAMES[viewMonth]} ${viewYear}`}
                </h2>
                {showingFallbackUpcoming && (
                  <p className="text-[11px] text-[#4B5563]">
                    Tidak ada agenda di bulan ini; menampilkan jadwal terdekat lainnya.
                  </p>
                )}
              </div>
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#E5E0D8] text-xs font-semibold text-[#1E3A5F]"
                >
                  Semua Bulan
                </button>
              )}
            </div>

            {loading ? (
              <p className="text-xs text-[#4B5563] py-4">Memuat agenda kalender...</p>
            ) : displayedEvents.length === 0 ? (
              <p className="text-xs text-[#4B5563] py-4">
                Belum ada jatuh tempo dokumen atau jadwal servis kendaraan yang tercatat.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {displayedEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="p-3 rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono-code font-bold text-[#1E3A5F]">
                        {ev.date}
                      </span>
                      {renderUrgencyBadge(ev.urgency)}
                    </div>
                    <Link
                      href={ev.href}
                      className="block text-sm font-bold text-[#1F2937] hover:underline"
                    >
                      {ev.title}
                    </Link>
                    <div className="text-xs text-[#4B5563]">{ev.subtitle}</div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] font-medium text-[#4B5563]">
                        {ev.source === "document_expiry"
                          ? "Jatuh Tempo Dokumen"
                          : ev.source === "vehicle_service"
                            ? "Jadwal Servis Kendaraan"
                            : "Garansi & Elektronik"}
                      </span>
                      <Link
                        href={ev.href}
                        className="text-xs font-semibold text-[#1E3A5F] hover:underline min-h-[32px] inline-flex items-center"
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
