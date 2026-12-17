"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import type { Asset } from "@/lib/types";

interface VehicleQrStickerModalProps {
  asset: Asset;
  isAdmin: boolean;
  onClose: () => void;
  onQrReset: (newToken: string) => void;
}

export function VehicleQrStickerModal({
  asset,
  isAdmin,
  onClose,
  onQrReset,
}: VehicleQrStickerModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!asset.qrToken || typeof window === "undefined") return;
    const url = `${window.location.origin}/q/${asset.qrToken}`;
    setShareUrl(url);
    QRCode.toDataURL(url, {
      width: 320,
      margin: 2,
      color: { dark: "#1E3A5F", light: "#FFFFFF" },
    })
      .then((dataUrl) => setQrDataUrl(dataUrl))
      .catch(() => setError("Gagal membuat gambar QR Code."));
  }, [asset.qrToken]);

  async function handleDownloadStickerPng() {
    if (!qrDataUrl) return;
    const canvas = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = 600;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#FAF8F5";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#1E3A5F";
    ctx.lineWidth = 8;
    ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

    ctx.fillStyle = "#1E3A5F";
    ctx.fillRect(16, 16, canvas.width - 32, 76);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("ARSIPKU | KARTU KENDARAAN", canvas.width / 2, 62);

    const qrImg = new Image();
    qrImg.onload = () => {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(80, 118, 320, 320);
      ctx.drawImage(qrImg, 80, 118, 320, 320);

      ctx.fillStyle = "#1F2937";
      ctx.font = "bold 24px sans-serif";
      ctx.fillText(asset.name.slice(0, 30), canvas.width / 2, 480);

      ctx.fillStyle = "#B45309";
      ctx.font = "bold 20px monospace";
      ctx.fillText(asset.plateNumber || "Tanpa Plat Nomor", canvas.width / 2, 514);

      ctx.fillStyle = "#4B5563";
      ctx.font = "15px sans-serif";
      ctx.fillText(
        "Scan QR ini untuk Catat Servis, Oli & BBM",
        canvas.width / 2,
        552
      );

      const link = document.createElement("a");
      const safeName = asset.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      link.download = `stiker-qr-${safeName}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    qrImg.src = qrDataUrl;
  }

  async function handleResetQr() {
    setResetting(true);
    setError("");
    try {
      const res = await fetch(`/api/assets/${asset.id}/qr-reset`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal me-reset QR Code.");
        return;
      }
      onQrReset(data.qrToken);
    } finally {
      setResetting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto print:bg-card print:p-0"
    >
      <div className="bg-card rounded-xl border border-border w-full max-w-md p-5 space-y-4 print:border-0 print:shadow-none">
        <div className="flex items-center justify-between print:hidden">
          <h2 id="qr-modal-title" className="text-base font-bold text-foreground">
            Stiker QR Kendaraan
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-3 rounded-lg border border-border text-xs font-semibold"
          >
            Tutup
          </button>
        </div>

        {/* Kartu Stiker Siap Cetak */}
        <div className="rounded-xl border-2 border-primary bg-background overflow-hidden text-center">
          <div className="bg-primary text-primary-foreground py-2.5 px-4 text-xs font-bold tracking-wide">
            ARSIPKU | STIKER KENDARAAN
          </div>
          <div className="p-5 space-y-3">
            {qrDataUrl ? (
              <div className="inline-block p-2.5 bg-card rounded-lg border border-border">
                <img
                  src={qrDataUrl}
                  alt={`QR Code untuk ${asset.name}`}
                  width={220}
                  height={220}
                  className="w-52 h-52 mx-auto"
                />
              </div>
            ) : (
              <div className="py-12 text-xs text-muted-foreground">Menyiapkan QR Code...</div>
            )}

            <div>
              <div className="text-base font-bold text-foreground">{asset.name}</div>
              <div className="text-sm font-bold font-mono-code text-amber-700 dark:text-amber-400">
                {asset.plateNumber || "Tanpa Nomor Polisi"}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Scan dengan kamera HP untuk Catat Servis, Ganti Oli & Isi Bensin
              </p>
            </div>
          </div>
        </div>

        {shareUrl && (
          <div className="text-[11px] font-mono-code text-muted-foreground bg-background p-2.5 rounded-lg border border-border break-all print:hidden">
            {shareUrl}
          </div>
        )}

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-xs text-destructive print:hidden">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 print:hidden">
          <button
            type="button"
            onClick={handleDownloadStickerPng}
            disabled={!qrDataUrl}
            className="min-h-[44px] px-3 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-50"
          >
            Unduh Stiker (PNG)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-3 rounded-lg border border-primary text-primary text-xs font-semibold hover:bg-background"
          >
            Cetak Stiker
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 print:hidden">
          {asset.qrToken && (
            <Link
              href={`/q/${asset.qrToken}`}
              className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-border text-xs font-semibold text-foreground"
            >
              Buka Halaman Catat Cepat
            </Link>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={handleResetQr}
              disabled={resetting}
              className="min-h-[44px] px-3 rounded-lg border border-destructive/30 text-xs font-semibold text-destructive"
            >
              {resetting ? "Mereset..." : "Reset QR Code"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
