"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/PageHeader";
import { PageSkeleton } from "@/components/PageSkeleton";
import type { DocumentRecord, PublicFamilyMember } from "@/lib/types";

export default function KeluargaPage() {
  const [me, setMe] = useState<PublicFamilyMember | null>(null);
  const [members, setMembers] = useState<PublicFamilyMember[]>([]);
  const [selectedMember, setSelectedMember] = useState<PublicFamilyMember | null>(null);
  const [linkedDocs, setLinkedDocs] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Form tambah profil tanpa akun login
  const [profileName, setProfileName] = useState("");
  const [profileRel, setProfileRel] = useState("Anak");
  const [profileBirth, setProfileBirth] = useState("");

  // Form undangan akun baru
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRel, setInviteRel] = useState("Pasangan");
  const [inviteRole, setInviteRole] = useState<"member" | "admin">("member");
  const [inviteResult, setInviteResult] = useState("");
  const [actionError, setActionError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [meRes, memRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/members", { cache: "no-store" }),
      ]);
      if (!memRes.ok) throw new Error("Gagal memuat daftar anggota keluarga.");
      const meData = await meRes.json();
      const memData = await memRes.json();
      setMe(meData.member || null);
      setMembers(memData.members || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function selectMember(member: PublicFamilyMember) {
    setSelectedMember(member);
    const res = await fetch(`/api/members/${member.id}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setLinkedDocs(data.documents || []);
    }
  }

  async function handleAddProfile(e: React.FormEvent) {
    e.preventDefault();
    setActionError("");
    const res = await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: profileName,
        relationship: profileRel,
        birthDate: profileBirth || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionError(data.error || "Gagal menambah profil.");
      return;
    }
    setProfileName("");
    setProfileBirth("");
    await loadData();
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setActionError("");
    setInviteResult("");
    const res = await fetch("/api/auth/invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: inviteEmail,
        fullName: inviteName,
        relationship: inviteRel,
        role: inviteRole,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionError(data.error || "Gagal membuat undangan.");
      return;
    }
    setInviteEmail("");
    setInviteName("");
    setInviteResult(
      `Undangan dibuat. Bagikan tautan ini ke anggota keluarga: ${window.location.origin}${data.invitePath}`
    );
  }

  async function toggleRole(member: PublicFamilyMember) {
    setActionError("");
    const nextRole = member.role === "admin" ? "member" : "admin";
    const res = await fetch(`/api/members/${member.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionError(data.error || "Gagal mengubah peran.");
      return;
    }
    await loadData();
  }

  const isAdmin = me?.role === "admin";

  return (
    <AppShell title="Anggota Keluarga">
      <div className="space-y-5">
        <PageHeader
          title="Anggota Keluarga"
          description="Kelola profil keluarga, akun masuk, dan tautan dokumen per anggota."
        />
        {loading ? (
          <PageSkeleton variant="split" />
        ) : error ? (
        <div role="alert" className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-sm text-destructive">
          {error}
        </div>
      ) : (
        <div className="space-y-6">
          {actionError && (
            <div role="alert" className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-xs text-destructive">
              {actionError}
            </div>
          )}

          {inviteResult && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-300 break-all">
              {inviteResult}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-3">
              <h2 className="text-sm font-bold text-foreground">Daftar Profil & Akun Keluarga</h2>
              {members.length === 0 ? (
                <div className="p-6 bg-card rounded-xl border border-border text-sm text-muted-foreground">
                  Belum ada profil anggota keluarga.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {members.map((m) => (
                    <div
                      key={m.id}
                      className={`p-4 bg-card rounded-xl border transition-colors ${
                        selectedMember?.id === m.id
                          ? "border-primary"
                          : "border-border"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-sm text-foreground">{m.fullName}</div>
                          <div className="text-xs text-muted-foreground">
                            {m.relationship} • {m.hasLogin ? `Akun Aktif (${m.email})` : "Profil Tanpa Akun Login"}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-1 rounded-md ${
                              m.role === "admin"
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-foreground"
                            }`}
                          >
                            {m.role === "admin" ? "Admin Keluarga" : "Anggota"}
                          </span>
                          <button
                            type="button"
                            onClick={() => selectMember(m)}
                            className="min-h-[44px] px-3 py-1.5 rounded-lg border border-border text-xs font-semibold hover:bg-background"
                          >
                            Lihat Dokumen
                          </button>
                          {isAdmin && m.hasLogin && (
                            <button
                              type="button"
                              onClick={() => toggleRole(m)}
                              className="min-h-[44px] px-3 py-1.5 rounded-lg border border-border text-xs font-medium text-muted-foreground hover:bg-background"
                            >
                              Ubah Peran
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {selectedMember && (
                <div className="p-5 bg-card rounded-xl border border-border space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-foreground">
                      Dokumen Milik {selectedMember.fullName}
                    </h3>
                    <Link
                      href={`/dokumen?ownerId=${selectedMember.id}`}
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      Buka di Bantex Dokumen
                    </Link>
                  </div>
                  {linkedDocs.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Belum ada dokumen yang ditautkan ke anggota ini.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {linkedDocs.map((doc) => (
                        <li key={doc.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                          <div>
                            <div className="font-semibold text-foreground">{doc.title}</div>
                            <div className="text-muted-foreground tabular-nums">
                              {doc.documentNumber || "Tanpa nomor"} • {doc.physicalLocation || "Lokasi fisik belum diisi"}
                            </div>
                          </div>
                          <Link
                            href={`/dokumen?selected=${doc.id}`}
                            className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-border font-semibold text-primary"
                          >
                            Buka
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {isAdmin && (
              <div className="space-y-5">
                <form onSubmit={handleAddProfile} className="p-5 bg-card rounded-xl border border-border space-y-3">
                  <h2 className="text-sm font-bold text-foreground">Tambah Profil Tanpa Login</h2>
                  <p className="text-xs text-muted-foreground">
                    Untuk anak kecil atau lansia agar Akta, KIA, Rapor, dan Kartu Imunisasi tetap rapi.
                  </p>
                  <div>
                    <label htmlFor="prof-name" className="block text-xs font-semibold mb-1">
                      Nama Lengkap
                    </label>
                    <input
                      id="prof-name"
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      placeholder="Contoh: Raka Pratama"
                      className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-rel" className="block text-xs font-semibold mb-1">
                      Hubungan Keluarga
                    </label>
                    <input
                      id="prof-rel"
                      required
                      value={profileRel}
                      onChange={(e) => setProfileRel(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-birth" className="block text-xs font-semibold mb-1">
                      Tanggal Lahir (opsional)
                    </label>
                    <input
                      id="prof-birth"
                      type="date"
                      value={profileBirth}
                      onChange={(e) => setProfileBirth(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90"
                  >
                    Simpan Profil Anggota
                  </button>
                </form>

                <form onSubmit={handleInvite} className="p-5 bg-card rounded-xl border border-border space-y-3">
                  <h2 className="text-sm font-bold text-foreground">Undang Anggota (Akun Login)</h2>
                  <div>
                    <label htmlFor="inv-email" className="block text-xs font-semibold mb-1">
                      Email Anggota
                    </label>
                    <input
                      id="inv-email"
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="inv-name" className="block text-xs font-semibold mb-1">
                      Nama Lengkap
                    </label>
                    <input
                      id="inv-name"
                      required
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="inv-rel" className="block text-xs font-semibold mb-1">
                        Hubungan
                      </label>
                      <input
                        id="inv-rel"
                        required
                        value={inviteRel}
                        onChange={(e) => setInviteRel(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="inv-role" className="block text-xs font-semibold mb-1">
                        Peran
                      </label>
                      <select
                        id="inv-role"
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value as "admin" | "member")}
                        className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm bg-card"
                      >
                        <option value="member">Anggota</option>
                        <option value="admin">Admin Keluarga</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-lg border border-primary text-primary text-xs font-semibold hover:bg-muted"
                  >
                    Buat Tautan Undangan Privat
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
      </div>
    </AppShell>
  );
}
