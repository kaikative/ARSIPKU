"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/PageHeader";
import { PageSkeleton } from "@/components/PageSkeleton";
import {
  loadEmergencyDocsOffline,
  saveEmergencyDocsOffline,
  type OfflineCachedAttachment,
  type OfflineEmergencyDoc,
} from "@/lib/client/offlineCache";
import type { Category, DocumentRecord, PublicFamilyMember } from "@/lib/types";

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export default function DaruratPage() {
  const [docs, setDocs] = useState<OfflineEmergencyDoc[]>([]);
  const [offlineMode, setOfflineMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncMessage, setSyncMessage] = useState("");

  const syncEmergencyDocs = useCallback(async () => {
    setLoading(true);
    setSyncMessage("");
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        throw new Error("offline");
      }
      const [docRes, catRes, memRes] = await Promise.all([
        fetch("/api/documents?emergencyOnly=1", { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
        fetch("/api/members", { cache: "no-store" }),
      ]);
      if (!docRes.ok) throw new Error("offline");

      const [docData, catData, memData] = await Promise.all([
        docRes.json(),
        catRes.json(),
        memRes.json(),
      ]);

      const catMap = new Map<string, string>(
        ((catData.categories || []) as Category[]).map((c) => [c.id, c.name])
      );
      const memMap = new Map<string, string>(
        ((memData.members || []) as PublicFamilyMember[]).map((m) => [m.id, m.fullName])
      );

      const list: OfflineEmergencyDoc[] = [];
      for (const d of (docData.documents || []) as DocumentRecord[]) {
        const detailRes = await fetch(`/api/documents/${d.id}`, { cache: "no-store" });
        const attachments: OfflineCachedAttachment[] = [];
        if (detailRes.ok) {
          const detail = await detailRes.json();
          for (const att of detail.attachments || []) {
            const fileRes = await fetch(att.previewUrl, { cache: "no-store" });
            if (fileRes.ok) {
              const blob = await fileRes.blob();
              const dataUrl = await blobToDataUrl(blob);
              attachments.push({
                id: att.id,
                fileName: att.fileName,
                mimeType: att.mimeType,
                dataUrl,
              });
            }
          }
        }
        list.push({
          id: d.id,
          title: d.title,
          documentNumber: d.documentNumber,
          ownerName: memMap.get(d.ownerId) || "Keluarga",
          categoryName: catMap.get(d.categoryId) || "Dokumen",
          physicalLocation: d.physicalLocation,
          expiryDate: d.expiryDate,
          updatedAt: d.updatedAt,
          attachments,
        });
      }

      await saveEmergencyDocsOffline(list);
      setDocs(list);
      setOfflineMode(false);
      setSyncMessage(`Tersinkron ke cache offline perangkat (${list.length} dokumen).`);
    } catch {
      const cached = await loadEmergencyDocsOffline();
      setDocs(cached);
      setOfflineMode(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncEmergencyDocs();
  }, [syncEmergencyDocs]);

  return (
    <AppShell title="Dokumen Darurat (Mode Offline)">
      <div className="space-y-5">
        <PageHeader
          title="Akses Darurat"
          description="Salinan dokumen penting yang tetap bisa dibuka saat perangkat sedang offline."
        />
        <div className="p-4 bg-card rounded-xl border border-border flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-foreground">
              {offlineMode ? "Mode Offline Aktif" : "Dokumen Siap Offline (KTP, KK, SIM, STNK)"}
            </div>
            <p className="text-xs text-muted-foreground">
              {offlineMode
                ? "Menampilkan salinan tercache dari perangkat Anda tanpa koneksi internet."
                : syncMessage || "Tandai dokumen sebagai Darurat Offline di halaman Bantex Dokumen."}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={syncEmergencyDocs}
              className="min-h-[44px] px-4 rounded-lg border border-primary text-primary text-xs font-semibold"
            >
              Sinkronkan Sekarang
            </button>
            <Link
              href="/dokumen"
              className="min-h-[44px] inline-flex items-center px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
            >
              Kelola Dokumen
            </Link>
          </div>
        </div>

        {loading ? (
          <PageSkeleton variant="grid" />
        ) : docs.length === 0 ? (
          <div className="p-6 bg-card rounded-xl border border-border text-sm text-muted-foreground">
            Belum ada dokumen yang ditandai sebagai Dokumen Darurat Offline.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {docs.map((doc) => (
              <div key={doc.id} className="p-5 bg-card rounded-xl border border-border space-y-3">
                <div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300">
                    {doc.categoryName}
                  </span>
                  <h2 className="text-base font-bold text-foreground mt-1.5">{doc.title}</h2>
                  <div className="text-xs tabular-nums text-muted-foreground">
                    No: {doc.documentNumber || "-"} • Pemilik: {doc.ownerName}
                  </div>
                  {doc.expiryDate && (
                    <div className="text-xs tabular-nums text-amber-700 dark:text-amber-400 mt-0.5">
                      Jatuh tempo: {doc.expiryDate}
                    </div>
                  )}
                </div>

                {doc.attachments.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Tidak ada lampiran visual.</p>
                ) : (
                  <div className="space-y-2">
                    {doc.attachments.map((att) => (
                      <div key={att.id} className="border border-border rounded-lg p-2 bg-background">
                        {att.mimeType.startsWith("image/") ? (
                          <img
                            src={att.dataUrl}
                            alt={att.fileName}
                            width={600}
                            height={400}
                            className="max-h-60 mx-auto object-contain rounded"
                          />
                        ) : (
                          <a
                            href={att.dataUrl}
                            download={att.fileName}
                            className="min-h-[44px] inline-flex items-center px-3 text-xs font-semibold text-primary underline"
                          >
                            Buka / Unduh {att.fileName}
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
