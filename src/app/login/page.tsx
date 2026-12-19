"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArchiveIcon } from "lucide-react";
import { PasswordInput } from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { clearSessionCache } from "@/lib/client/sessionCache";
import { cn } from "@/lib/utils";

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
      clearSessionCache();
      router.replace(safeNext);
    } catch {
      setError("Koneksi ke server gagal. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  if (initialized === null) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-background p-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="size-4 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-foreground" />
          Memeriksa status ruang keluarga...
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh flex flex-col items-center justify-center bg-background p-4">
      <div className="absolute right-4 top-4">
        <ThemeToggle compact />
      </div>

      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
              <ArchiveIcon className="size-5" />
            </span>
            <div>
              <CardTitle className="text-xl font-semibold tracking-tight">
                <h1>ARSIPKU</h1>
              </CardTitle>
              <CardDescription className="text-xs">
                Bantex Digital Pribadi Keluarga
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {initialized && (
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className={cn(
                  "min-h-[40px] rounded-md text-xs font-medium transition-colors",
                  mode === "login"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Masuk Akun
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("invite");
                  setError("");
                }}
                className={cn(
                  "min-h-[40px] rounded-md text-xs font-medium transition-colors",
                  mode === "invite"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Terima Undangan
              </button>
            </div>
          )}

          {mode === "bootstrap" && (
            <div className="rounded-lg border bg-muted/50 p-3 text-xs text-foreground">
              Ruang keluarga belum disiapkan. Buat akun{" "}
              <strong>Admin Keluarga pertama</strong> untuk memulai.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "bootstrap" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="fullName" className="text-xs">
                    Nama Lengkap Admin
                  </Label>
                  <Input
                    id="fullName"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    className="min-h-[44px] text-base md:text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="relationship" className="text-xs">
                    Hubungan di Keluarga
                  </Label>
                  <Input
                    id="relationship"
                    type="text"
                    required
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    className="min-h-[44px]"
                  />
                </div>
              </>
            )}

            {mode === "invite" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="inviteToken" className="text-xs">
                    Token Undangan Privat
                  </Label>
                  <Input
                    id="inviteToken"
                    type="text"
                    required
                    value={inviteToken}
                    onChange={(e) => setInviteToken(e.target.value)}
                    placeholder="Tempel token undangan dari Admin"
                    className="min-h-[44px] font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inviteName" className="text-xs">
                    Nama Tampilan (opsional)
                  </Label>
                  <Input
                    id="inviteName"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Sesuai undangan bila dikosongkan"
                    className="min-h-[44px]"
                  />
                </div>
              </>
            )}

            {mode !== "invite" && (
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs">
                  Email Keluarga
                </Label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@keluarga.id"
                  className="min-h-[44px] text-base md:text-sm"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs">
                Password {mode !== "login" ? "(minimal 8 karakter)" : ""}
              </Label>
              <PasswordInput
                id="password"
                required
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                minLength={mode === "login" ? 1 : 8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              >
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] w-full text-sm font-medium"
            >
              {submitting
                ? "Memproses..."
                : mode === "bootstrap"
                  ? "Siapkan Ruang Keluarga"
                  : mode === "invite"
                    ? "Aktifkan Akun Undangan"
                    : "Masuk ke ARSIPKU"}
            </Button>
          </form>

          <p className="border-t pt-4 text-[11px] leading-relaxed text-muted-foreground">
            Akses hanya melalui undangan Admin Keluarga. Tidak ada pendaftaran publik.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center bg-background p-6">
          <p className="text-sm text-muted-foreground">Memuat halaman masuk...</p>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
