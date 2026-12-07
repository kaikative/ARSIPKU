"use client";

import React, { useEffect, useRef, useState } from "react";

interface PdfViewerProps {
  url: string;
  title: string;
}

interface PdfPageHandle {
  getViewport: (opts: { scale: number }) => { width: number; height: number };
  render: (opts: {
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
    canvas?: HTMLCanvasElement;
  }) => { promise: Promise<void>; cancel?: () => void };
}

interface PdfDocHandle {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfPageHandle>;
  destroy?: () => Promise<void> | void;
}

export function PdfViewer({ url, title }: PdfViewerProps) {
  const inlineCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fullCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [pdfDoc, setPdfDoc] = useState<PdfDocHandle | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && fullscreen) {
        setFullscreen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreen]);

  // Muat berkas PDF melalui fetch agar cookie sesi & blob URL bekerja mulus di HP dan Desktop
  useEffect(() => {
    let cancelled = false;
    let activeDoc: PdfDocHandle | null = null;

    async function loadPdf() {
      setLoading(true);
      setError("");
      setPdfDoc(null);
      setNumPages(0);
      setPageNumber(1);

      try {
        let pdfBytes: Uint8Array;
        if (url.startsWith("/api/files/")) {
          const jsonUrl = `${url}${url.includes("?") ? "&" : "?"}encoding=base64`;
          const res = await fetch(jsonUrl, {
            credentials: "same-origin",
            cache: "no-store",
          });
          if (!res.ok) {
            throw new Error("Berkas PDF gagal dimuat atau sesi sudah kedaluwarsa.");
          }
          const payload = (await res.json()) as { data?: string };
          if (!payload.data) {
            throw new Error("Data PDF kosong atau tidak valid.");
          }
          const binaryStr = atob(payload.data);
          pdfBytes = new Uint8Array(binaryStr.length);
          for (let i = 0; i < binaryStr.length; i++) {
            pdfBytes[i] = binaryStr.charCodeAt(i);
          }
        } else {
          const res = await fetch(url, { credentials: "same-origin" });
          if (!res.ok) {
            throw new Error("Berkas PDF gagal dimuat atau sesi sudah kedaluwarsa.");
          }
          pdfBytes = new Uint8Array(await res.arrayBuffer());
        }

        if (pdfBytes.byteLength === 0) {
          throw new Error("Berkas PDF kosong (0 byte).");
        }
        if (cancelled) return;

        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const loadingTask = pdfjs.getDocument({ data: pdfBytes });
        const loaded = (await loadingTask.promise) as unknown as PdfDocHandle;
        if (cancelled) {
          await loaded.destroy?.();
          return;
        }
        activeDoc = loaded;
        setPdfDoc(loaded);
        setNumPages(loaded.numPages || 1);
      } catch (e) {
        if (!cancelled) {
          setError(
            e instanceof Error
              ? e.message
              : "Tidak dapat merender PDF di perangkat ini."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPdf();

    return () => {
      cancelled = true;
      activeDoc?.destroy?.();
    };
  }, [url]);

  // Render halaman aktif ke canvas (inline atau modal layar penuh)
  useEffect(() => {
    if (!pdfDoc) return;
    const canvas = fullscreen ? fullCanvasRef.current : inlineCanvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    let renderTask: { promise: Promise<void>; cancel?: () => void } | null = null;

    async function renderPage() {
      if (!pdfDoc || !canvas) return;
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const containerWidth = canvas.parentElement?.clientWidth || 640;
        const fitScale = Math.min(1.5, Math.max(0.6, (containerWidth - 16) / baseViewport.width));
        const effectiveScale = fitScale * scale;
        const viewport = page.getViewport({ scale: effectiveScale });
        const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        renderTask = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        });
        await renderTask.promise;
      } catch {
        // Abaikan pembatalan render saat pengguna berpindah halaman cepat
      }
    }

    renderPage();

    return () => {
      cancelled = true;
      renderTask?.cancel?.();
    };
  }, [pdfDoc, pageNumber, scale, fullscreen]);

  function renderToolbar(isModal: boolean) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#F2EFE9] border-b border-[#E5E0D8]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={pageNumber <= 1 || loading}
            onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
            className="min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] bg-white text-xs font-semibold disabled:opacity-40"
          >
            Sebelumnya
          </button>
          <span className="px-2 text-xs font-mono-code font-semibold text-[#1F2937]">
            Hal. {numPages > 0 ? pageNumber : 0} / {numPages}
          </span>
          <button
            type="button"
            disabled={pageNumber >= numPages || loading}
            onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
            className="min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] bg-white text-xs font-semibold disabled:opacity-40"
          >
            Berikutnya
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-label="Perkecil PDF"
            disabled={scale <= 0.75}
            onClick={() => setScale((s) => Math.max(0.75, Number((s - 0.25).toFixed(2))))}
            className="min-h-[44px] min-w-[44px] rounded-lg border border-[#E5E0D8] bg-white text-xs font-bold disabled:opacity-40"
          >
            -
          </button>
          <button
            type="button"
            onClick={() => setScale(1)}
            className="min-h-[44px] px-2.5 rounded-lg border border-[#E5E0D8] bg-white text-xs font-mono-code"
          >
            {Math.round(scale * 100)}%
          </button>
          <button
            type="button"
            aria-label="Perbesar PDF"
            disabled={scale >= 2}
            onClick={() => setScale((s) => Math.min(2, Number((s + 0.25).toFixed(2))))}
            className="min-h-[44px] min-w-[44px] rounded-lg border border-[#E5E0D8] bg-white text-xs font-bold disabled:opacity-40"
          >
            +
          </button>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-[#E5E0D8] bg-white text-xs font-semibold text-[#1E3A5F]"
          >
            Buka di Tab Baru
          </a>
          {isModal ? (
            <button
              type="button"
              onClick={() => setFullscreen(false)}
              className="min-h-[44px] px-3 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold"
            >
              Tutup Layar Penuh
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              className="min-h-[44px] px-3 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold"
            >
              Layar Penuh
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full rounded-lg border border-[#E5E0D8] bg-white overflow-hidden">
      {renderToolbar(false)}

      <div className="p-2 bg-[#FAF8F5] overflow-auto max-h-[520px] flex justify-center">
        {loading ? (
          <div className="py-12 text-xs text-[#4B5563]">Merender dokumen PDF...</div>
        ) : error ? (
          <div role="alert" className="p-4 text-center space-y-2">
            <p className="text-xs font-semibold text-[#B91C1C]">{error}</p>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-[#1E3A5F] text-xs font-semibold text-[#1E3A5F]"
            >
              Buka PDF di Tab Baru
            </a>
          </div>
        ) : (
          <canvas
            ref={inlineCanvasRef}
            aria-label={`Pratinjau PDF ${title}`}
            className="block rounded border border-[#E5E0D8] bg-white"
          />
        )}
      </div>

      {fullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Layar penuh ${title}`}
          className="fixed inset-0 z-50 bg-black/75 flex flex-col"
        >
          {renderToolbar(true)}
          <div className="flex-1 overflow-auto p-4 flex justify-center items-start">
            <canvas
              ref={fullCanvasRef}
              aria-label={`Layar penuh PDF ${title}`}
              className="block rounded bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
