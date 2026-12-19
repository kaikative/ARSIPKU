"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/PageHeader";
import { PageSkeleton } from "@/components/PageSkeleton";
import type { Category, PublicFamilyMember } from "@/lib/types";

export default function KategoriPage() {
  const [me, setMe] = useState<PublicFamilyMember | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [meRes, catRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
      ]);
      if (!catRes.ok) throw new Error("Gagal memuat daftar kategori Bantex.");
      const meData = await meRes.json();
      const catData = await catRes.json();
      setMe(meData.member || null);
      setCategories(catData.categories || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Gagal menambah kategori.");
      return;
    }
    setNewName("");
    await loadData();
  }

  async function handleRename(id: string) {
    setError("");
    const res = await fetch(`/api/categories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editName }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Gagal mengubah kategori.");
      return;
    }
    setEditingId(null);
    await loadData();
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= categories.length) return;
    const current = categories[index];
    const target = categories[targetIdx];

    await Promise.all([
      fetch(`/api/categories/${current.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sortOrder: target.sortOrder }),
      }),
      fetch(`/api/categories/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sortOrder: current.sortOrder }),
      }),
    ]);
    await loadData();
  }

  async function handleDelete(id: string) {
    setError("");
    const res = await fetch(`/api/categories/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Gagal menghapus kategori.");
      return;
    }
    await loadData();
  }

  const isAdmin = me?.role === "admin";

  return (
    <AppShell title="Kategori Bantex Indonesia">
      <div className="space-y-5">
        <PageHeader
          title="Kategori Bantex"
          description="Atur map kategori dokumen sesuai kebutuhan administrasi keluarga."
        />
        {loading ? (
          <PageSkeleton variant="grid" />
        ) : (
          <div className="space-y-6">
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-xs text-destructive">
              {error}
            </div>
          )}

          {isAdmin && (
            <form onSubmit={handleAdd} className="p-4 bg-card rounded-xl border border-border flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <label htmlFor="cat-name" className="sr-only">
                  Nama Kategori Kustom Baru
                </label>
                <input
                  id="cat-name"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Tambah kategori kustom (misal: Haji & Umrah, Koleksi)"
                  className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90"
              >
                + Tambah Kategori
              </button>
            </form>
          )}

          {categories.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-6 text-center space-y-1.5">
              <p className="text-sm font-semibold text-foreground">
                Belum ada kategori Bantex.
              </p>
              <p className="text-xs text-muted-foreground">
                {isAdmin
                  ? "Gunakan formulir di atas untuk menambahkan kategori map pertama keluarga."
                  : "Hubungi Admin Keluarga untuk menambahkan kategori map dokumen."}
              </p>
            </div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {categories.map((cat, idx) => (
              <div
                key={cat.id}
                className="p-4 bg-card rounded-xl border border-border flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  {editingId === cat.id ? (
                    <div className="flex gap-2">
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        aria-label="Ubah nama kategori"
                        className="flex-1 min-h-[44px] px-2.5 rounded-lg border border-border text-base md:text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => handleRename(cat.id)}
                        className="min-h-[44px] px-3 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
                      >
                        Simpan
                      </button>
                    </div>
                  ) : (
                    <>
                      <Link
                        href={`/dokumen?categoryId=${cat.id}`}
                        className="font-semibold text-sm text-foreground hover:text-primary block truncate"
                      >
                        {idx + 1}. {cat.name}
                      </Link>
                      <span className="text-[11px] text-muted-foreground">
                        {cat.isDefault ? "Kategori Standar Indonesia" : "Kategori Kustom"}
                      </span>
                    </>
                  )}
                </div>

                {isAdmin && editingId !== cat.id && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleMove(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Naikkan urutan ${cat.name}`}
                      className="min-h-[44px] min-w-[44px] rounded-lg border border-border text-xs font-semibold disabled:opacity-40"
                    >
                      Naik
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(idx, 1)}
                      disabled={idx === categories.length - 1}
                      aria-label={`Turunkan urutan ${cat.name}`}
                      className="min-h-[44px] min-w-[44px] rounded-lg border border-border text-xs font-semibold disabled:opacity-40"
                    >
                      Turun
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(cat.id);
                        setEditName(cat.name);
                      }}
                      className="min-h-[44px] px-3 rounded-lg border border-border text-xs font-semibold"
                    >
                      Ubah
                    </button>
                    {!cat.isDefault && (
                      <button
                        type="button"
                        onClick={() => handleDelete(cat.id)}
                        className="min-h-[44px] px-3 rounded-lg border border-destructive/30 text-xs font-semibold text-destructive"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
          )}
        </div>
      )}
      </div>
    </AppShell>
  );
}
