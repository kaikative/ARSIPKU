"use client";

import React, { useEffect, useRef, useState } from "react";
import { PdfViewer } from "@/components/PdfViewer";

export interface MergeCandidateDoc {
  id: string;
  title: string;
  documentNumber?: string | null;
  attachmentCount?: number;
}

interface MergePdfModalProps {
  open: boolean;
  initialDocs: MergeCandidateDoc[];
  defaultWatermark?: string;
  defaultFileName?: string;
  onClose: () => void;
}

export function MergePdfModal({
  open,
  initialDocs,
  defaultWatermark = "",
  defaultFileName = "gabungan-arsipku",
  onClose,
}: MergePdfModalProps) {
  const [orderedDocs, setOrderedDocs] = useState<MergeCandidateDoc[]>(initialDocs);
  const [watermarkText, setWatermarkText] = useState(defaultWatermark);
  const [fileName, setFileName] = useState(defaultFileName);
  const [submitting, setSubmitting] = useState<"preview" | "download" | null>(null);
  const [error, setError] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewPageCount, setPreviewPageCount] = useState<number | null>(null);
  const activeUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (open) {
      setOrderedDocs(initialDocs);
      setWatermarkText(defaultWatermark);
      setFileName(defaultFileName);
      setError("");
      setPreviewPageCount(null);
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = null;
      }
      setPreviewUrl(null);
    }
  }, [open, initialDocs, defaultWatermark, defaultFileName]);

  useEffect(() => {
    return () => {
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function moveDoc(index: number, delta: -1 | 1) {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= orderedDocs.length) return;
    const copy = [...orderedDocs];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    setOrderedDocs(copy);
  }

  function removeDoc(id: string) {
    setOrderedDocs((prev) => prev.filter((d) => d.id !== id));
  }

  async function requestMergedPdf(mode: "preview" | "download") {
    if (orderedDocs.length === 0) {
      setError("Minimal pilih 1 dokumen untuk digabungkan.");
      return;
    }

    setSubmitting(mode);
    setError("");

    try {
      const res = await fetch("/api/documents/merge-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentIds: orderedDocs.map((d) => d.id),
          watermarkText: watermarkText.trim() || undefined,
          fileName: fileName.trim() || "gabungan-arsipku",
          inline: mode === "preview",
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Gagal menggabungkan berkas menjadi PDF.");
      }

      const pageHeader = Number(res.headers.get("X-Page-Count") || "0");
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);

      if (mode === "preview") {
        if (activeUrlRef.current) {
          URL.revokeObjectURL(activeUrlRef.current);
        }
        activeUrlRef.current = objUrl;
        setPreviewUrl(objUrl);
        setPreviewPageCount(Number.isFinite(pageHeader) && pageHeader > 0 ? pageHeader : null);
      } else {
        const cleanName = `${(fileName.trim() || "gabungan-arsipku").replace(/\.pdf$/i, "")}.pdf`;
        const a = document.createElement("a");
        a.href = objUrl;
        a.download = cleanName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memproses PDF gabungan.");
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="merge-pdf-title"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white rounded-t-2xl sm:rounded-xl border border-[#E5E0D8] w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-[#E5E0D8] px-5 py-4 shrink-0">
          <div className="min-w-0">
            <h2 id="merge-pdf-title" className="text-base font-bold text-[#1F2937] truncate">
              Gabung Dokumen jadi 1 PDF
            </h2>
            <p className="text-xs text-[#4B5563]">
              Atur urutan berkas, tambahkan watermark opsional, lalu pratinjau atau unduh.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-xs font-semibold shrink-0"
          >
            Tutup
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-5 space-y-4">
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
              {error}
            </div>
          )}

          {/* Daftar Urutan Dokumen */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#1F2937]">
              Urutan Dokumen ({orderedDocs.length} berkas)
            </div>
            {orderedDocs.length === 0 ? (
              <div className="p-4 rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] text-xs text-[#4B5563]">
                Belum ada dokumen terpilih. Tutup modal ini lalu pilih dokumen terlebih dahulu.
              </div>
            ) : (
              <ul className="space-y-2">
                {orderedDocs.map((doc, idx) => (
                  <li
                    key={doc.id}
                    className="p-3 rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#1E3A5F] text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#1F2937] truncate">{doc.title}</div>
                        <div className="text-[11px] font-mono-code text-[#4B5563] truncate">
                          {doc.documentNumber || "Tanpa nomor"}
                          {typeof doc.attachmentCount === "number" ? ` | ${doc.attachmentCount} file` : ""}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Naikkan ${doc.title}`}
                        disabled={idx === 0}
                        onClick={() => moveDoc(idx, -1)}
                        className="min-h-[44px] min-w-[44px] px-2 rounded-lg border border-[#E5E0D8] bg-white text-xs font-semibold disabled:opacity-40"
                      >
                        Naik
                      </button>
                      <button
                        type="button"
                        aria-label={`Turunkan ${doc.title}`}
                        disabled={idx === orderedDocs.length - 1}
                        onClick={() => moveDoc(idx, 1)}
                        className="min-h-[44px] min-w-[44px] px-2 rounded-lg border border-[#E5E0D8] bg-white text-xs font-semibold disabled:opacity-40"
                      >
                        Turun
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus ${doc.title} dari daftar`}
                        onClick={() => removeDoc(doc.id)}
                        className="min-h-[44px] px-2.5 rounded-lg border border-red-200 bg-white text-xs font-semibold text-[#B91C1C]"
                      >
                        Hapus
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Opsi Watermark & Nama File */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="merge-wm" className="block text-xs font-semibold mb-1 text-[#1F2937]">
                Watermark Dinamis (opsional)
              </label>
              <input
                id="merge-wm"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder="Kosongkan bila tanpa watermark"
                maxLength={120}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
              />
            </div>
            <div>
              <label htmlFor="merge-filename" className="block text-xs font-semibold mb-1 text-[#1F2937]">
                Nama File Output (.pdf)
              </label>
              <input
                id="merge-filename"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="gabungan-arsipku"
                maxLength={80}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm font-mono-code"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={submitting !== null || orderedDocs.length === 0}
              onClick={() => requestMergedPdf("preview")}
              className="min-h-[44px] px-4 rounded-lg border border-[#1E3A5F] bg-white text-[#1E3A5F] text-xs font-semibold hover:bg-[#FAF8F5] disabled:opacity-50"
            >
              {submitting === "preview" ? "Menyusun Pratinjau..." : "Pratinjau PDF"}
            </button>
            <button
              type="button"
              disabled={submitting !== null || orderedDocs.length === 0}
              onClick={() => requestMergedPdf("download")}
              className="min-h-[44px] px-4 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold hover:bg-[#162C48] disabled:opacity-50"
            >
              {submitting === "download" ? "Menyiapkan Unduhan..." : "Unduh 1 File PDF"}
            </button>
          </div>

          {previewUrl && (
            <div className="space-y-2 pt-2 border-t border-[#E5E0D8]">
              <div className="text-xs font-semibold text-[#1E3A5F]">
                Pratinjau Hasil Gabungan
                {previewPageCount ? ` (${previewPageCount} halaman A4)` : ""}
              </div>
              <PdfViewer url={previewUrl} title={`Pratinjau ${fileName || "Gabungan PDF"}`} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
