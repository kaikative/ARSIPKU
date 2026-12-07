"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { MergePdfModal, type MergeCandidateDoc } from "@/components/MergePdfModal";
import { CHECKLIST_TEMPLATES, matchChecklistDocuments } from "@/lib/checklist/templates";
import type { Category, DocumentRecord } from "@/lib/types";

interface DocumentWithCount extends DocumentRecord {
  attachmentCount: number;
}

export default function CeklisPage() {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(CHECKLIST_TEMPLATES[0].id);
  const [documents, setDocuments] = useState<DocumentWithCount[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [manualSelectionByItem, setManualSelectionByItem] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showMergeModal, setShowMergeModal] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [docRes, catRes] = await Promise.all([
        fetch("/api/documents", { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
      ]);
      if (!docRes.ok) throw new Error("Gagal memuat daftar dokumen.");
      const [docData, catData] = await Promise.all([docRes.json(), catRes.json()]);
      setDocuments(docData.documents || []);
      setCategories(catData.categories || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data ceklis.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeTemplate = useMemo(
    () => CHECKLIST_TEMPLATES.find((t) => t.id === selectedTemplateId) || CHECKLIST_TEMPLATES[0],
    [selectedTemplateId]
  );

  const matchSummary = useMemo(
    () => matchChecklistDocuments(activeTemplate, documents, categories),
    [activeTemplate, documents, categories]
  );

  const docById = useMemo(() => new Map(documents.map((d) => [d.id, d])), [documents]);

  const resolvedItems = useMemo(() => {
    return matchSummary.items.map((entry) => {
      const hasOverride = Object.prototype.hasOwnProperty.call(
        manualSelectionByItem,
        entry.item.id
      );
      const chosenId = hasOverride
        ? manualSelectionByItem[entry.item.id]
        : entry.matchedDocumentId || "";
      const chosenDoc = chosenId ? docById.get(chosenId) || null : null;
      return {
        ...entry,
        chosenId,
        chosenDoc,
      };
    });
  }, [matchSummary.items, manualSelectionByItem, docById]);

  const readyDocsForMerge: MergeCandidateDoc[] = useMemo(() => {
    const seen = new Set<string>();
    const list: MergeCandidateDoc[] = [];
    for (const row of resolvedItems) {
      if (row.chosenDoc && !seen.has(row.chosenDoc.id)) {
        seen.add(row.chosenDoc.id);
        list.push({
          id: row.chosenDoc.id,
          title: row.chosenDoc.title,
          documentNumber: row.chosenDoc.documentNumber,
          attachmentCount: row.chosenDoc.attachmentCount,
        });
      }
    }
    return list;
  }, [resolvedItems]);

  const completedCount = resolvedItems.filter((r) => Boolean(r.chosenDoc)).length;
  const progressPct =
    resolvedItems.length > 0 ? Math.round((completedCount / resolvedItems.length) * 100) : 0;

  return (
    <AppShell title="Ceklis Administrasi">
      <div className="space-y-5">
        {/* Pilihan 5 Template Indonesia */}
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-[#1F2937]">Pilih Keperluan Administrasi</h2>
          <div className="flex gap-2.5 overflow-x-auto pb-2 snap-x md:grid md:grid-cols-5 md:overflow-visible">
            {CHECKLIST_TEMPLATES.map((tpl) => {
              const active = tpl.id === activeTemplate.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTemplateId(tpl.id)}
                  className={`shrink-0 w-52 md:w-auto snap-start text-left p-3.5 rounded-xl border transition-colors min-h-[76px] ${
                    active
                      ? "bg-[#1E3A5F] text-white border-[#1E3A5F]"
                      : "bg-white text-[#1F2937] border-[#E5E0D8] hover:bg-[#FAF8F5]"
                  }`}
                >
                  <div className="text-xs font-bold leading-snug">{tpl.title}</div>
                  <div
                    className={`text-[11px] mt-1 ${
                      active ? "text-white/80" : "text-[#4B5563]"
                    }`}
                  >
                    {tpl.items.length} syarat berkas
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {error && (
          <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
            {error}
          </div>
        )}

        {/* Ringkasan Progres & Tombol 1-Klik Gabung PDF */}
        <section className="bg-white rounded-xl border border-[#E5E0D8] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#1F2937]">{activeTemplate.title}</h2>
              <p className="text-xs text-[#4B5563] mt-0.5">{activeTemplate.subtitle}</p>
            </div>
            <button
              type="button"
              disabled={readyDocsForMerge.length === 0}
              onClick={() => setShowMergeModal(true)}
              className="min-h-[44px] px-4 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold hover:bg-[#162C48] disabled:opacity-50"
            >
              Gabung {readyDocsForMerge.length} Berkas jadi 1 PDF
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#1F2937]">
                Kelengkapan: {completedCount} dari {resolvedItems.length} syarat siap
              </span>
              <span className="font-mono-code font-bold text-[#1E3A5F]">{progressPct}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#F2EFE9] overflow-hidden">
              <div
                className="h-full bg-[#1E3A5F] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Daftar Syarat & Pilihan Dokumen */}
        {loading ? (
          <div className="p-5 bg-white rounded-xl border border-[#E5E0D8] text-xs text-[#4B5563]">
            Memindai kecocokan dokumen di Bantex Digital...
          </div>
        ) : (
          <div className="space-y-3">
            {resolvedItems.map((row, idx) => {
              const isReady = Boolean(row.chosenDoc);
              return (
                <div
                  key={row.item.id}
                  className={`p-4 rounded-xl border bg-white space-y-3 ${
                    isReady ? "border-[#E5E0D8]" : "border-amber-200 bg-amber-50/30"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono-code font-bold text-[#4B5563]">
                          #{idx + 1}
                        </span>
                        <h3 className="text-sm font-bold text-[#1F2937]">{row.item.label}</h3>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            row.item.required
                              ? "bg-[#F2EFE9] text-[#1E3A5F]"
                              : "bg-[#FAF8F5] text-[#4B5563] border border-[#E5E0D8]"
                          }`}
                        >
                          {row.item.required ? "Wajib" : "Opsional"}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${
                        isReady
                          ? "bg-emerald-100 text-emerald-900"
                          : "bg-[#FEF3C7] text-[#92400E]"
                      }`}
                    >
                      {isReady ? "Berkas Siap" : "Belum Ada"}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                    <div className="flex-1">
                      <label htmlFor={`pick-${row.item.id}`} className="sr-only">
                        Pilih dokumen untuk {row.item.label}
                      </label>
                      <select
                        id={`pick-${row.item.id}`}
                        value={row.chosenId}
                        onChange={(e) =>
                          setManualSelectionByItem((prev) => ({
                            ...prev,
                            [row.item.id]: e.target.value,
                          }))
                        }
                        className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-xs bg-white text-[#1F2937]"
                      >
                        <option value="">Tidak ditautkan / Pilih dari arsip...</option>
                        {documents.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title}
                            {d.documentNumber ? ` (${d.documentNumber})` : ""}
                            {row.candidateIds.includes(d.id) ? " [Cocok Otomatis]" : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    {row.chosenDoc ? (
                      <Link
                        href={`/dokumen?selected=${row.chosenDoc.id}`}
                        className="min-h-[44px] inline-flex items-center justify-center px-3.5 rounded-lg border border-[#E5E0D8] bg-[#FAF8F5] text-xs font-semibold text-[#1E3A5F] shrink-0"
                      >
                        Lihat Berkas ({row.chosenDoc.attachmentCount} file)
                      </Link>
                    ) : (
                      <Link
                        href="/dokumen?new=1"
                        className="min-h-[44px] inline-flex items-center justify-center px-3.5 rounded-lg bg-[#B45309] text-white text-xs font-semibold hover:bg-[#92400E] shrink-0"
                      >
                        + Upload Berkas
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <MergePdfModal
        open={showMergeModal}
        initialDocs={readyDocsForMerge}
        defaultWatermark={activeTemplate.defaultWatermark}
        defaultFileName={`berkas-${activeTemplate.id}`}
        onClose={() => setShowMergeModal(false)}
      />
    </AppShell>
  );
}
