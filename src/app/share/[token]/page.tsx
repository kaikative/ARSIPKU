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
    <div className="min-h-screen bg-[#FAF8F5] text-[#1F2937] p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-5">
        <header className="flex items-center gap-3 pb-4 border-b border-[#E5E0D8]">
          <span className="w-9 h-9 rounded-lg bg-[#1E3A5F] text-white flex items-center justify-center">
            <BinderIcon className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-base font-bold text-[#1E3A5F]">ARSIPKU | Paket Berkas Berbagi</h1>
            <p className="text-xs text-[#4B5563]">Tautan baca sementara dengan watermark keamanan</p>
          </div>
        </header>

        {loading ? (
          <div className="p-6 bg-white rounded-xl border border-[#E5E0D8] text-sm text-[#4B5563]">
            Memuat paket berkas...
          </div>
        ) : error && !requiresPassword ? (
          <div role="alert" className="p-6 bg-white rounded-xl border border-red-200 text-sm text-[#B91C1C]">
            {error}
          </div>
        ) : requiresPassword ? (
          <form onSubmit={handleUnlock} className="p-6 bg-white rounded-xl border border-[#E5E0D8] space-y-4 max-w-md">
            <h2 className="text-base font-bold">{bundleTitle}</h2>
            <p className="text-xs text-[#4B5563]">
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
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#E5E0D8] text-sm"
              />
            </div>
            {error && (
              <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
                {error}
              </div>
            )}
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold"
            >
              Buka Paket Berkas
            </button>
          </form>
        ) : bundle ? (
          <div className="space-y-4">
            <div className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-1">
              <h2 className="text-lg font-bold text-[#1F2937]">{bundle.title}</h2>
              <p className="text-xs text-[#4B5563] font-mono-code">
                Watermark: {bundle.watermarkText}
              </p>
              <p className="text-xs text-[#4B5563]">
                Berlaku hingga: {new Date(bundle.expiresAt).toLocaleString("id-ID")}
              </p>
            </div>

            {bundle.items.map((item) => (
              <div key={item.documentId} className="p-5 bg-white rounded-xl border border-[#E5E0D8] space-y-3">
                <h3 className="text-sm font-bold text-[#1F2937]">{item.title}</h3>
                {item.attachments.length === 0 ? (
                  <p className="text-xs text-[#4B5563]">Tidak ada lampiran file pada dokumen ini.</p>
                ) : (
                  <ul className="space-y-2">
                    {item.attachments.map((att) => (
                      <li key={att.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[#FAF8F5] border border-[#E5E0D8]">
                        <span className="text-xs font-semibold text-[#1F2937]">{att.fileName}</span>
                        <a
                          href={att.downloadUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-[44px] inline-flex items-center px-3.5 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold"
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
