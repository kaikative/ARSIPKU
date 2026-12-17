"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { BinderIcon } from "@/components/Icons";

interface SharedBundleView {
  title: string;
  watermarkText: string;
  expiresAt: string;
  items: Array<{
    documentId: string;
    title: string;
    attachments: Array<{
      id: string;
      fileName: string;
      mimeType: string;
      downloadUrl: string;
    }>;
  }>;
}

export default function PublicSharePage() {
  const params = useParams<{ token: string }>();
  const [loading, setLoading] = useState(true);
  const [requiresPassword, setRequiresPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [bundleTitle, setBundleTitle] = useState("");
  const [bundle, setBundle] = useState<SharedBundleView | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/share/${params.token}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Tautan berbagi tidak tersedia.");
          return;
        }
        if (data.requiresPassword) {
          setRequiresPassword(true);
          setBundleTitle(data.title || "Paket Berkas ARSIPKU");
        } else {
          setBundle(data.bundle);
        }
      })
      .catch(() => setError("Gagal menghubungi server."))
      .finally(() => setLoading(false));
  }, [params.token]);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch(`/api/share/${params.token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Password salah.");
      return;
    }
    setRequiresPassword(false);
    setBundle(data.bundle);
  }

  return (
    <div className="min-h-screen bg-background text-foreground p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-5">
        <header className="flex items-center gap-3 pb-4 border-b border-border">
          <span className="w-9 h-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
            <BinderIcon className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-base font-bold text-primary">ARSIPKU | Paket Berkas Berbagi</h1>
            <p className="text-xs text-muted-foreground">Tautan baca sementara dengan watermark keamanan</p>
          </div>
        </header>

        {loading ? (
          <div className="p-6 bg-card rounded-xl border border-border text-sm text-muted-foreground">
            Memuat paket berkas...
          </div>
        ) : error && !requiresPassword ? (
          <div role="alert" className="p-6 bg-card rounded-xl border border-destructive/30 text-sm text-destructive">
            {error}
          </div>
        ) : requiresPassword ? (
          <form onSubmit={handleUnlock} className="p-6 bg-card rounded-xl border border-border space-y-4 max-w-md">
            <h2 className="text-base font-bold">{bundleTitle}</h2>
            <p className="text-xs text-muted-foreground">
              Paket berkas ini dilindungi password. Masukkan password yang diberikan pengirim.
            </p>
            <div>
              <label htmlFor="share-pass" className="block text-xs font-semibold mb-1">
                Password Paket Berkas
              </label>
              <input
                id="share-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-border text-sm"
              />
            </div>
            {error && (
              <div role="alert" className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-xs text-destructive">
                {error}
              </div>
            )}
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
            >
              Buka Paket Berkas
            </button>
          </form>
        ) : bundle ? (
          <div className="space-y-4">
            <div className="p-5 bg-card rounded-xl border border-border space-y-1">
              <h2 className="text-lg font-bold text-foreground">{bundle.title}</h2>
              <p className="text-xs text-muted-foreground font-mono-code">
                Watermark: {bundle.watermarkText}
              </p>
              <p className="text-xs text-muted-foreground">
                Berlaku hingga: {new Date(bundle.expiresAt).toLocaleString("id-ID")}
              </p>
            </div>

            {bundle.items.map((item) => (
              <div key={item.documentId} className="p-5 bg-card rounded-xl border border-border space-y-3">
                <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
                {item.attachments.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Tidak ada lampiran file pada dokumen ini.</p>
                ) : (
                  <ul className="space-y-2">
                    {item.attachments.map((att) => (
                      <li key={att.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-background border border-border">
                        <span className="text-xs font-semibold text-foreground">{att.fileName}</span>
                        <a
                          href={att.downloadUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-[44px] inline-flex items-center px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
                        >
                          Buka / Unduh (Ter-watermark)
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
