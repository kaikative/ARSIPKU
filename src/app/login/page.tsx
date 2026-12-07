"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BinderIcon } from "@/components/Icons";

function getSafeNextPath(rawNext: string | null): string {
  if (!rawNext) return "/";
  if (!rawNext.startsWith("/") || rawNext.startsWith("//")) return "/";
  return rawNext;
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteParam = searchParams.get("invite") || "";
  const safeNext = getSafeNextPath(searchParams.get("next"));

  const [initialized, setInitialized] = useState<boolean | null>(null);
  const [mode, setMode] = useState<"login" | "bootstrap" | "invite">(
    inviteParam ? "invite" : "login"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [relationship, setRelationship] = useState("Kepala Keluarga");
  const [inviteToken, setInviteToken] = useState(inviteParam);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.authenticated) {
          router.replace(safeNext);
          return;
        }
        setInitialized(Boolean(data.initialized));
        if (!data.initialized && !inviteParam) {
          setMode("bootstrap");
        }
      })
      .catch(() => {
        setInitialized(true);
      });
  }, [inviteParam, router, safeNext]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      let endpoint = "/api/auth/login";
      let payload: Record<string, string> = { email, password };

      if (mode === "bootstrap") {
        endpoint = "/api/auth/bootstrap";
        payload = { email, password, fullName, relationship };
      } else if (mode === "invite") {
        endpoint = "/api/auth/accept-invite";
        payload = { token: inviteToken, password, ...(fullName ? { fullName } : {}) };
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memproses permintaan.");
        return;
      }
      router.replace(safeNext);
    } catch {
      setError("Koneksi ke server gagal. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  if (initialized === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5] p-6">
        <p className="text-sm text-[#4B5563]">Memeriksa status ruang keluarga...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#E5E0D8] rounded-xl p-6 md:p-8 shadow-xs">
        <div className="flex items-center gap-3 mb-4">
          <span className="w-10 h-10 rounded-lg bg-[#1E3A5F] text-white flex items-center justify-center">
            <BinderIcon className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-[#1F2937]">ARSIPKU</h1>
            <p className="text-xs text-[#4B5563]">Bantex Digital Pribadi Keluarga</p>
          </div>
        </div>

        {initialized && (
          <div className="grid grid-cols-2 gap-2 p-1 bg-[#F2EFE9] rounded-lg mb-5">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className={`min-h-[44px] text-xs font-semibold rounded-md ${
                mode === "login" ? "bg-white text-[#1E3A5F] shadow-xs" : "text-[#4B5563]"
              }`}
            >
              Masuk Akun
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("invite");
                setError("");
              }}
              className={`min-h-[44px] text-xs font-semibold rounded-md ${
                mode === "invite" ? "bg-white text-[#1E3A5F] shadow-xs" : "text-[#4B5563]"
              }`}
            >
              Terima Undangan
            </button>
          </div>
        )}

        {mode === "bootstrap" && (
          <div className="mb-4 p-3 rounded-lg bg-[#F2EFE9] border border-[#E5E0D8] text-xs text-[#1F2937]">
            Ruang keluarga belum disiapkan. Buat akun <strong>Admin Keluarga pertama</strong> untuk memulai.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "bootstrap" && (
            <>
              <div>
                <label htmlFor="fullName" className="block text-xs font-semibold text-[#1F2937] mb-1">
                  Nama Lengkap Admin
                </label>
                <input
                  id="fullName"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#E5E0D8] bg-white text-sm"
                />
              </div>
              <div>
                <label htmlFor="relationship" className="block text-xs font-semibold text-[#1F2937] mb-1">
                  Hubungan di Keluarga
                </label>
                <input
                  id="relationship"
                  type="text"
                  required
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#E5E0D8] bg-white text-sm"
                />
              </div>
            </>
          )}

          {mode === "invite" && (
            <>
              <div>
                <label htmlFor="inviteToken" className="block text-xs font-semibold text-[#1F2937] mb-1">
                  Token Undangan Privat
                </label>
                <input
                  id="inviteToken"
                  type="text"
                  required
                  value={inviteToken}
                  onChange={(e) => setInviteToken(e.target.value)}
                  placeholder="Tempel token undangan dari Admin"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#E5E0D8] bg-white text-sm font-mono-code"
                />
              </div>
              <div>
                <label htmlFor="inviteName" className="block text-xs font-semibold text-[#1F2937] mb-1">
                  Nama Tampilan (opsional)
                </label>
                <input
                  id="inviteName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Sesuai undangan bila dikosongkan"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#E5E0D8] bg-white text-sm"
                />
              </div>
            </>
          )}

          {mode !== "invite" && (
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-[#1F2937] mb-1">
                Email Keluarga
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@keluarga.id"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#E5E0D8] bg-white text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="password" className="block text-xs font-semibold text-[#1F2937] mb-1">
              Password {mode !== "login" ? "(minimal 8 karakter)" : ""}
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={mode === "login" ? 1 : 8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[#E5E0D8] bg-white text-sm"
            />
          </div>

          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-semibold hover:bg-[#162C48] disabled:opacity-60"
          >
            {submitting
              ? "Memproses..."
              : mode === "bootstrap"
                ? "Buat Ruang Keluarga & Masuk"
                : mode === "invite"
                  ? "Aktifkan Undangan & Masuk"
                  : "Masuk ke ARSIPKU"}
          </button>
        </form>

        <p className="mt-5 text-[11px] text-[#4B5563] text-center">
          Sistem ini bersifat pribadi (invite-only). Tidak ada pendaftaran publik terbuka.
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5] text-sm text-[#4B5563]">
          Memuat halaman masuk...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
