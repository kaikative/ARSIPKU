"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/PageHeader";
import { PageSkeleton } from "@/components/PageSkeleton";
import { CameraScanIcon } from "@/components/Icons";
import { MergePdfModal, type MergeCandidateDoc } from "@/components/MergePdfModal";
import { PdfViewer } from "@/components/PdfViewer";
import { Button } from "@/components/ui/button";
import { CreatableCombobox } from "@/components/ui/creatable-combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { compressImageIfNeeded } from "@/lib/client/compressImage";
import type {
  Asset,
  AssetType,
  Category,
  DocumentAttachment,
  DocumentRecord,
  DocumentVisibility,
  PublicFamilyMember,
  RenewalCycle,
  VehicleCategory,
} from "@/lib/types";

interface DocumentListItem extends DocumentRecord {
  attachmentCount: number;
  expiryStatus: "none" | "overdue" | "due_soon" | "active";
}

interface AttachmentWithUrls extends DocumentAttachment {
  previewUrl: string;
  downloadUrl: string;
}

function formatExpiryBadge(status: DocumentListItem["expiryStatus"], expiryDate: string | null) {
  if (!expiryDate) return null;
  if (status === "overdue") {
    return (
      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-destructive/15 text-destructive">
        Lewat Jatuh Tempo ({expiryDate})
      </span>
    );
  }
  if (status === "due_soon") {
    return (
      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-700 dark:text-amber-400">
        Segera Jatuh Tempo ({expiryDate})
      </span>
    );
  }
  return (
    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-muted text-muted-foreground">
      Berlaku s.d. {expiryDate}
    </span>
  );
}

function DokumenContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("categoryId") || "";
  const initialOwner = searchParams.get("ownerId") || "";
  const initialAsset = searchParams.get("assetId") || "";
  const initialSelected = searchParams.get("selected") || "";
  const initialQuery = searchParams.get("q") || "";
  const openNewParam = searchParams.get("new") === "1";

  const [me, setMe] = useState<PublicFamilyMember | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [members, setMembers] = useState<PublicFamilyMember[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [documents, setDocuments] = useState<DocumentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Pencarian & Filter
  const [searchQ, setSearchQ] = useState(initialQuery);
  const [filterCategory, setFilterCategory] = useState(initialCategory);
  const [filterOwner, setFilterOwner] = useState(initialOwner);
  const [filterAsset, setFilterAsset] = useState(initialAsset);
  const [filterExpiry, setFilterExpiry] = useState("all");

  useEffect(() => {
    setSearchQ(initialQuery);
  }, [initialQuery]);

  // Detail & Pratinjau (Split-view Desktop)
  const [selectedId, setSelectedId] = useState<string>(initialSelected);
  const [detailDoc, setDetailDoc] = useState<DocumentListItem | null>(null);
  const [detailAttachments, setDetailAttachments] = useState<AttachmentWithUrls[]>([]);
  const [detailError, setDetailError] = useState("");
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Modal Tambah / Edit Dokumen
  const [docModalMode, setDocModalMode] = useState<"create" | "edit" | null>(null);
  const [title, setTitle] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [assetId, setAssetId] = useState(initialAsset);
  const [physicalLocation, setPhysicalLocation] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [renewalCycle, setRenewalCycle] = useState<RenewalCycle>("none");
  const [tagsText, setTagsText] = useState("");
  const [notes, setNotes] = useState("");
  const [visibility, setVisibility] = useState<DocumentVisibility>("family_shared");
  const [isVault, setIsVault] = useState(false);
  const [isEmergencyOffline, setIsEmergencyOffline] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState("");

  // Konfirmasi Hapus Lampiran
  const [confirmDeleteAtt, setConfirmDeleteAtt] = useState<AttachmentWithUrls | null>(null);
  const [deletingAtt, setDeletingAtt] = useState(false);

  // Modal Watermark
  const [watermarkTargetAtt, setWatermarkTargetAtt] = useState<AttachmentWithUrls | null>(null);
  const [watermarkText, setWatermarkText] = useState("");
  const [watermarkPreviewUrl, setWatermarkPreviewUrl] = useState<string | null>(null);

  // Mode Pilih Multi-Dokumen untuk Gabung PDF
  const [selectMode, setSelectMode] = useState(false);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [showMergeModal, setShowMergeModal] = useState(false);

  // Dialog Tambah Cepat (TomSelect-style) untuk Pemilik Anggota & Aset
  const [newMemberModalOpen, setNewMemberModalOpen] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberRel, setNewMemberRel] = useState("Anggota Keluarga");
  const [savingNewMember, setSavingNewMember] = useState(false);

  const [newAssetModalOpen, setNewAssetModalOpen] = useState(false);
  const [newAssetType, setNewAssetType] = useState<AssetType>("vehicle");
  const [newAssetVehicleCat, setNewAssetVehicleCat] = useState<VehicleCategory>("motorcycle");
  const [newAssetName, setNewAssetName] = useState("");
  const [newAssetExtra, setNewAssetExtra] = useState("");
  const [savingNewAsset, setSavingNewAsset] = useState(false);

  async function handleQuickCreateCategory(name: string) {
    const res = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFormError(data.error || "Gagal menambah kategori Bantex.");
      return;
    }
    setCategories((prev) => [...prev, data.category]);
    setCategoryId(data.category.id);
  }

  async function handleQuickCreateMember(e: React.FormEvent) {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    setSavingNewMember(true);
    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: newMemberName.trim(),
          relationship: newMemberRel.trim() || "Anggota Keluarga",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Gagal menambah anggota keluarga.");
        return;
      }
      setMembers((prev) => [...prev, data.member]);
      setOwnerId(data.member.id);
      setNewMemberModalOpen(false);
      setNewMemberName("");
    } finally {
      setSavingNewMember(false);
    }
  }

  async function handleQuickCreateAsset(e: React.FormEvent) {
    e.preventDefault();
    if (!newAssetName.trim()) return;
    setSavingNewAsset(true);
    try {
      const payload = {
        type: newAssetType,
        vehicleCategory: newAssetType === "vehicle" ? newAssetVehicleCat : null,
        name: newAssetName.trim(),
        plateNumber: newAssetType === "vehicle" ? newAssetExtra.trim() || null : null,
        address: newAssetType === "property" ? newAssetExtra.trim() || null : null,
        brandModel: newAssetType === "electronics" ? newAssetExtra.trim() || null : null,
      };
      const res = await fetch("/api/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Gagal menambah aset.");
        return;
      }
      setAssets((prev) => [...prev, data.asset]);
      setAssetId(data.asset.id);
      setNewAssetModalOpen(false);
      setNewAssetName("");
      setNewAssetExtra("");
    } finally {
      setSavingNewAsset(false);
    }
  }

  function toggleSelectDoc(docId: string) {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  }

  const docLookupMap = new Map(documents.map((d) => [d.id, d]));
  const selectedMergeDocs: MergeCandidateDoc[] = selectedDocIds
    .map((id) => docLookupMap.get(id))
    .filter((d): d is DocumentListItem => Boolean(d))
    .map((d) => ({
      id: d.id,
      title: d.title,
      documentNumber: d.documentNumber,
      attachmentCount: d.attachmentCount,
    }));

  useEffect(() => {
    const today = new Date().toLocaleDateString("id-ID");
    setWatermarkText(`KHUSUS UNTUK KEPERLUAN ADMINISTRASI - ${today}`);
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDocModalMode(null);
        setConfirmDeleteAtt(null);
        setWatermarkTargetAtt(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const loadReferenceAndDocs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (searchQ.trim()) qs.set("q", searchQ.trim());
      if (filterCategory) qs.set("categoryId", filterCategory);
      if (filterOwner) qs.set("ownerId", filterOwner);
      if (filterAsset) qs.set("assetId", filterAsset);
      if (filterExpiry !== "all") qs.set("expiryStatus", filterExpiry);

      const [meRes, catRes, memRes, assetRes, docRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
        fetch("/api/members", { cache: "no-store" }),
        fetch("/api/assets", { cache: "no-store" }),
        fetch(`/api/documents?${qs.toString()}`, { cache: "no-store" }),
      ]);

      if (!docRes.ok) throw new Error("Gagal memuat daftar dokumen.");
      const [meData, catData, memData, assetData, docData] = await Promise.all([
        meRes.json(),
        catRes.json(),
        memRes.json(),
        assetRes.json(),
        docRes.json(),
      ]);

      setMe(meData.member || null);
      const cats: Category[] = catData.categories || [];
      const mems: PublicFamilyMember[] = memData.members || [];
      setCategories(cats);
      setMembers(mems);
      setAssets(assetData.assets || []);
      setDocuments(docData.documents || []);

      if (!categoryId && cats.length > 0) setCategoryId(cats[0].id);
      if (!ownerId && meData.member?.id) setOwnerId(meData.member.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan saat memuat arsip.");
    } finally {
      setLoading(false);
    }
  }, [searchQ, filterCategory, filterOwner, filterAsset, filterExpiry, categoryId, ownerId]);

  useEffect(() => {
    loadReferenceAndDocs();
  }, [loadReferenceAndDocs]);

  const loadDetail = useCallback(async (id: string) => {
    if (!id) {
      setDetailDoc(null);
      setDetailAttachments([]);
      return;
    }
    setLoadingDetail(true);
    setDetailError("");
    try {
      const res = await fetch(`/api/documents/${id}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setDetailDoc(null);
        setDetailAttachments([]);
        setDetailError(data.error || "Dokumen tidak dapat dibuka.");
        return;
      }
      setDetailDoc(data.document);
      setDetailAttachments(data.attachments || []);
    } catch {
      setDetailError("Gagal mengambil detail dokumen.");
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    if (selectedId) {
      loadDetail(selectedId);
    }
  }, [selectedId, loadDetail]);

  async function handleFileSelect(files: FileList | null) {
    if (!files || files.length === 0) return;
    const processed: File[] = [];
    for (const file of Array.from(files)) {
      processed.push(await compressImageIfNeeded(file));
    }
    setPendingFiles((prev) => [...prev, ...processed]);
  }

  async function handleAiAutofill() {
    if (pendingFiles.length === 0) {
      setAiNotice("Unggah minimal 1 foto atau PDF dokumen dulu agar AI bisa membaca isinya.");
      return;
    }
    setAiLoading(true);
    setAiNotice("");
    try {
      const fd = new FormData();
      fd.append("file", pendingFiles[0]);
      const res = await fetch("/api/ai/extract", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setAiNotice(data.error || "Pembacaan AI tidak tersedia. Silakan isi data secara manual.");
        return;
      }
      const draft = data.draft;
      if (draft.title && !title) setTitle(draft.title);
      if (draft.documentNumber) setDocumentNumber(draft.documentNumber);
      if (draft.issueDate) setIssueDate(draft.issueDate);
      if (draft.expiryDate) setExpiryDate(draft.expiryDate);
      if (draft.categorySlug) {
        const matchedCat = categories.find((c) => c.slug === draft.categorySlug);
        if (matchedCat) setCategoryId(matchedCat.id);
      }
      if (draft.ownerName) {
        const matchedOwner = members.find((m) =>
          m.fullName.toLowerCase().includes(draft.ownerName.toLowerCase())
        );
        if (matchedOwner) setOwnerId(matchedOwner.id);
      }
      setAiNotice("Draf hasil scan AI sudah diisikan. Harap periksa kembali sebelum menyimpan.");
    } catch {
      setAiNotice("Koneksi ke AI Vision gagal. Silakan lanjutkan pengisian manual.");
    } finally {
      setAiLoading(false);
    }
  }

  const openCreateModal = useCallback(() => {
    setFormError("");
    setAiNotice("");
    setTitle("");
    setDocumentNumber("");
    setCategoryId((prev) => categories[0]?.id || prev);
    setOwnerId((prev) => me?.id || members[0]?.id || prev);
    setAssetId(initialAsset);
    setPhysicalLocation("");
    setIssueDate("");
    setExpiryDate("");
    setRenewalCycle("none");
    setTagsText("");
    setNotes("");
    setVisibility("family_shared");
    setIsVault(false);
    setIsEmergencyOffline(false);
    setPendingFiles([]);
    setDocModalMode("create");
  }, [categories, initialAsset, me?.id, members]);

  useEffect(() => {
    if (!openNewParam) return;
    openCreateModal();
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("new");
    const nextQs = nextParams.toString();
    router.replace(nextQs ? `/dokumen?${nextQs}` : "/dokumen", { scroll: false });
  }, [openNewParam, openCreateModal, router, searchParams]);

  function openEditModal(doc: DocumentListItem) {
    setFormError("");
    setAiNotice("");
    setTitle(doc.title);
    setDocumentNumber(doc.documentNumber);
    setCategoryId(doc.categoryId);
    setOwnerId(doc.ownerId);
    setAssetId(doc.assetId || "");
    setPhysicalLocation(doc.physicalLocation);
    setIssueDate(doc.issueDate || "");
    setExpiryDate(doc.expiryDate || "");
    setRenewalCycle(doc.renewalCycle);
    setTagsText(doc.tags.join(", "));
    setNotes(doc.notes);
    setVisibility(doc.visibility === "vault_only" ? "family_shared" : doc.visibility);
    setIsVault(doc.isVault);
    setIsEmergencyOffline(doc.isEmergencyOffline);
    setPendingFiles([]);
    setDocModalMode("edit");
  }

  async function handleDocModalSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const isEdit = docModalMode === "edit" && detailDoc;
      const endpoint = isEdit
        ? `/api/documents/${detailDoc.id}`
        : "/api/documents";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          documentNumber,
          categoryId,
          ownerId,
          assetId: assetId || null,
          physicalLocation,
          issueDate: issueDate || null,
          expiryDate: expiryDate || null,
          renewalCycle,
          tags,
          notes,
          visibility: isVault ? "vault_only" : visibility,
          isVault,
          isEmergencyOffline: isVault ? false : isEmergencyOffline,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Gagal menyimpan dokumen.");
        return;
      }

      const targetDocId = (isEdit ? detailDoc.id : data.document.id) as string;
      if (pendingFiles.length > 0) {
        const fd = new FormData();
        pendingFiles.forEach((f) => fd.append("files", f));
        const upRes = await fetch(`/api/documents/${targetDocId}/attachments`, {
          method: "POST",
          body: fd,
        });
        if (!upRes.ok) {
          const upData = await upRes.json();
          setFormError(upData.error || "Dokumen tersimpan tetapi gagal mengunggah lampiran.");
        }
      }

      setPendingFiles([]);
      setAiNotice("");
      setDocModalMode(null);
      await loadReferenceAndDocs();
      if (isEdit) {
        await loadDetail(targetDocId);
      } else {
        setSelectedId(targetDocId);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDeleteAttachment() {
    if (!detailDoc || !confirmDeleteAtt) return;
    setDeletingAtt(true);
    setDetailError("");
    try {
      const res = await fetch(
        `/api/documents/${detailDoc.id}/attachments?attachmentId=${encodeURIComponent(
          confirmDeleteAtt.id
        )}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setDetailError(data.error || "Gagal menghapus lampiran.");
        setConfirmDeleteAtt(null);
        return;
      }
      setConfirmDeleteAtt(null);
      await loadDetail(detailDoc.id);
      await loadReferenceAndDocs();
    } finally {
      setDeletingAtt(false);
    }
  }

  async function handleAddAttachmentToSelected(files: FileList | null) {
    if (!selectedId || !files || files.length === 0) return;
    const fd = new FormData();
    for (const f of Array.from(files)) {
      fd.append("files", await compressImageIfNeeded(f));
    }
    const res = await fetch(`/api/documents/${selectedId}/attachments`, {
      method: "POST",
      body: fd,
    });
    if (res.ok) {
      await loadDetail(selectedId);
      await loadReferenceAndDocs();
    }
  }

  async function handleMoveAttachment(idx: number, direction: -1 | 1) {
    if (!selectedId) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= detailAttachments.length) return;
    const reordered = [...detailAttachments];
    const [item] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, item);
    await fetch(`/api/documents/${selectedId}/attachments`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attachmentIds: reordered.map((a) => a.id) }),
    });
    await loadDetail(selectedId);
  }

  async function handleRenew(docId: string) {
    const res = await fetch(`/api/documents/${docId}/renew`, { method: "POST" });
    if (res.ok) {
      await loadDetail(docId);
      await loadReferenceAndDocs();
    }
  }

  async function handleToggleEmergency(doc: DocumentListItem) {
    const res = await fetch(`/api/documents/${doc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isEmergencyOffline: !doc.isEmergencyOffline }),
    });
    if (res.ok) {
      await loadDetail(doc.id);
      await loadReferenceAndDocs();
    }
  }

  async function handleDeleteDoc(docId: string) {
    const res = await fetch(`/api/documents/${docId}`, { method: "DELETE" });
    if (res.ok) {
      setSelectedId("");
      setDetailDoc(null);
      setDetailAttachments([]);
      await loadReferenceAndDocs();
    }
  }

  async function handleGenerateWatermarkPreview() {
    if (!detailDoc || !watermarkTargetAtt) return;
    const res = await fetch(`/api/documents/${detailDoc.id}/watermark`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        attachmentId: watermarkTargetAtt.id,
        watermarkText,
      }),
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    setWatermarkPreviewUrl(url);
  }

  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));
  const memberNameById = new Map(members.map((m) => [m.id, m.fullName]));
  const assetNameById = new Map(assets.map((a) => [a.id, a.name]));
  const isAdmin = me?.role === "admin";
  const canEditDetail = Boolean(
    detailDoc && (isAdmin || (!detailDoc.isVault && detailDoc.ownerId === me?.id))
  );

  return (
    <AppShell title="Bantex Dokumen Keluarga">
      <div className="space-y-4">
        <PageHeader
          title="Semua Dokumen"
          description="Cari, pratinjau, gabungkan PDF, dan kelola seluruh Bantex digital keluarga."
        />
        {/* Baris Pencarian & Filter */}
        <div className="p-4 bg-card rounded-xl border border-border space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1">
              <label htmlFor="doc-search" className="sr-only">
                Cari judul, nomor dokumen, tag, atau lokasi fisik
              </label>
              <input
                id="doc-search"
                type="search"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Cari judul, nomor dokumen, tag, atau lokasi Bantex..."
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-border text-base md:text-sm"
              />
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[44px] px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 inline-flex items-center justify-center gap-2"
            >
              <CameraScanIcon className="w-4 h-4" />
              <span>Scan / Unggah Dokumen</span>
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <select
              aria-label="Filter Kategori"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="min-h-[44px] px-2.5 rounded-lg border border-border text-base md:text-xs bg-card"
            >
              <option value="">Semua Kategori Bantex</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Pemilik"
              value={filterOwner}
              onChange={(e) => setFilterOwner(e.target.value)}
              className="min-h-[44px] px-2.5 rounded-lg border border-border text-base md:text-xs bg-card"
            >
              <option value="">Semua Anggota</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Aset"
              value={filterAsset}
              onChange={(e) => setFilterAsset(e.target.value)}
              className="min-h-[44px] px-2.5 rounded-lg border border-border text-base md:text-xs bg-card"
            >
              <option value="">Semua Aset</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Status Jatuh Tempo"
              value={filterExpiry}
              onChange={(e) => setFilterExpiry(e.target.value)}
              className="min-h-[44px] px-2.5 rounded-lg border border-border text-base md:text-xs bg-card"
            >
              <option value="all">Semua Status Jatuh Tempo</option>
              <option value="upcoming_or_overdue">Perlu Diurus (Lewat & H-30)</option>
              <option value="overdue">Sudah Lewat Jatuh Tempo</option>
              <option value="due_soon">Segera Jatuh Tempo</option>
            </select>
          </div>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-xs text-destructive">
            {error}
          </div>
        )}

        {/* Split-view Desktop & Daftar Mobile */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-2.5">
            {documents.length > 0 && (
              <div className="p-3 bg-card rounded-xl border border-border flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectMode((prev) => !prev);
                    setSelectedDocIds([]);
                  }}
                  className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold transition-colors ${
                    selectMode
                      ? "bg-muted border-primary text-primary"
                      : "bg-background border-border text-foreground hover:bg-muted"
                  }`}
                >
                  {selectMode ? "Batal Pilih" : "Pilih & Gabung PDF"}
                </button>
                {selectMode && (
                  <button
                    type="button"
                    disabled={selectedMergeDocs.length === 0}
                    onClick={() => setShowMergeModal(true)}
                    className="min-h-[44px] px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-50"
                  >
                    Gabung ({selectedMergeDocs.length}) jadi 1 PDF
                  </button>
                )}
              </div>
            )}

            {loading ? (
              <PageSkeleton variant="list" />
            ) : documents.length === 0 ? (
              <div className="p-6 bg-card rounded-xl border border-border text-center space-y-2">
                <p className="text-sm font-semibold text-foreground">Belum ada dokumen yang cocok.</p>
                <p className="text-xs text-muted-foreground">
                  Klik tombol Scan / Unggah Dokumen untuk mulai mengisi Bantex Digital keluarga Anda.
                </p>
              </div>
            ) : (
              documents.map((doc) => {
                const active = selectedId === doc.id;
                const pickIndex = selectedDocIds.indexOf(doc.id);
                const isPicked = pickIndex !== -1;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => (selectMode ? toggleSelectDoc(doc.id) : setSelectedId(doc.id))}
                    className={`w-full text-left p-4 rounded-xl border transition-colors ${
                      selectMode && isPicked
                        ? "bg-amber-50/60 dark:bg-amber-950/40 border-amber-500 ring-1 ring-amber-500"
                        : active
                          ? "bg-card border-primary ring-1 ring-primary"
                          : "bg-card border-border hover:bg-background"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {selectMode && (
                          <span
                            className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 border ${
                              isPicked
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-card text-muted-foreground border-border"
                            }`}
                          >
                            {isPicked ? pickIndex + 1 : "+"}
                          </span>
                        )}
                        <div className="font-bold text-sm text-foreground">{doc.title}</div>
                      </div>
                      {doc.isVault && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-700 dark:text-amber-400 shrink-0">
                          BRANKAS
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground tabular-nums">
                      {doc.documentNumber || "Tanpa nomor"} • {doc.attachmentCount} lampiran
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5 items-center">
                      <span className="text-[11px] px-2 py-0.5 rounded bg-muted text-primary font-medium">
                        {categoryNameById.get(doc.categoryId) || "Kategori"}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-muted text-foreground">
                        {memberNameById.get(doc.ownerId) || "Pemilik"}
                      </span>
                      {doc.isEmergencyOffline && (
                        <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 font-semibold">
                          Darurat Offline
                        </span>
                      )}
                      {formatExpiryBadge(doc.expiryStatus, doc.expiryDate)}
                    </div>
                    {doc.physicalLocation && (
                      <div className="mt-2 text-[11px] text-muted-foreground">
                        Lokasi Fisik: <span className="font-semibold">{doc.physicalLocation}</span>
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Panel Pratinjau & Detail Dokumen */}
          <div className="lg:col-span-7 bg-card rounded-xl border border-border p-5">
            {!selectedId ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                Pilih salah satu dokumen di daftar untuk melihat pratinjau lampiran, lokasi fisik, dan opsi watermark.
              </div>
            ) : loadingDetail ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                Memuat pratinjau berkas...
              </div>
            ) : detailError ? (
              <div role="alert" className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-sm text-amber-700 dark:text-amber-400">
                {detailError}
              </div>
            ) : detailDoc ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">{detailDoc.title}</h2>
                    <p className="text-xs text-muted-foreground tabular-nums mt-0.5">
                      No: {detailDoc.documentNumber || "-"} • Fisik: {detailDoc.physicalLocation || "-"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canEditDetail && (
                      <button
                        type="button"
                        onClick={() => openEditModal(detailDoc)}
                        className="min-h-[44px] px-3 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90"
                      >
                        Edit Dokumen
                      </button>
                    )}
                    {!detailDoc.isVault && (
                      <button
                        type="button"
                        onClick={() => handleToggleEmergency(detailDoc)}
                        className="min-h-[44px] px-3 rounded-lg border border-border text-xs font-semibold text-foreground"
                      >
                        {detailDoc.isEmergencyOffline ? "Hapus dari Darurat" : "Simpan Darurat Offline"}
                      </button>
                    )}
                    {detailDoc.expiryDate && (
                      <button
                        type="button"
                        onClick={() => handleRenew(detailDoc.id)}
                        className="min-h-[44px] px-3 rounded-lg border border-primary text-xs font-semibold text-primary"
                      >
                        Sudah Diperpanjang
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(detailDoc.id)}
                        className="min-h-[44px] px-3 rounded-lg border border-destructive/30 text-xs font-semibold text-destructive"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </div>

                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Kategori</dt>
                    <dd className="font-semibold">{categoryNameById.get(detailDoc.categoryId) || "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Pemilik</dt>
                    <dd className="font-semibold">{memberNameById.get(detailDoc.ownerId) || "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Aset Terkait</dt>
                    <dd className="font-semibold">
                      {detailDoc.assetId ? assetNameById.get(detailDoc.assetId) || "-" : "Tidak ada"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Tanggal Terbit</dt>
                    <dd className="tabular-nums">{detailDoc.issueDate || "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Jatuh Tempo</dt>
                    <dd className="tabular-nums">{detailDoc.expiryDate || "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Visibilitas</dt>
                    <dd className="font-semibold">
                      {detailDoc.isVault
                        ? "Brankas PIN"
                        : detailDoc.visibility === "owner_only"
                          ? "Khusus Pemilik"
                          : "Bersama Keluarga"}
                    </dd>
                  </div>
                </dl>

                {detailDoc.notes && (
                  <p className="text-xs text-muted-foreground bg-background p-3 rounded-lg border border-border">
                    {detailDoc.notes}
                  </p>
                )}

                {/* Lampiran & Urutan Halaman */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-foreground">
                      Lampiran Halaman ({detailAttachments.length})
                    </h3>
                    <label className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-border text-xs font-semibold text-primary hover:bg-background">
                      <span>+ Tambah Halaman</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*,application/pdf"
                        className="sr-only"
                        onChange={(e) => handleAddAttachmentToSelected(e.target.files)}
                      />
                    </label>
                  </div>

                  {detailAttachments.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Belum ada file lampiran di dokumen ini.</p>
                  ) : (
                    <div className="space-y-4">
                      {detailAttachments.map((att, idx) => (
                        <div key={att.id} className="border border-border rounded-xl overflow-hidden">
                          <div className="px-3.5 py-2.5 bg-muted flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs font-semibold text-foreground truncate">
                              Hal. {idx + 1}: {att.fileName}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveAttachment(idx, -1)}
                                className="min-h-[44px] px-2.5 rounded border border-border bg-card text-xs disabled:opacity-40"
                              >
                                Naik
                              </button>
                              <button
                                type="button"
                                disabled={idx === detailAttachments.length - 1}
                                onClick={() => handleMoveAttachment(idx, 1)}
                                className="min-h-[44px] px-2.5 rounded border border-border bg-card text-xs disabled:opacity-40"
                              >
                                Turun
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setWatermarkPreviewUrl(null);
                                  setWatermarkTargetAtt(att);
                                }}
                                className="min-h-[44px] px-3 rounded bg-primary text-primary-foreground text-xs font-semibold"
                              >
                                Watermark & Unduh
                              </button>
                              <a
                                href={att.downloadUrl}
                                className="min-h-[44px] inline-flex items-center px-3 rounded border border-border bg-card text-xs font-semibold text-foreground"
                              >
                                Unduh Asli
                              </a>
                              {canEditDetail && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteAtt(att)}
                                  className="min-h-[44px] px-3 rounded border border-destructive/30 bg-card text-xs font-semibold text-destructive"
                                >
                                  Hapus
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="bg-background p-3 flex justify-center">
                            {att.mimeType.startsWith("image/") ? (
                              <img
                                src={att.previewUrl}
                                alt={`${detailDoc.title} halaman ${idx + 1}`}
                                width={800}
                                height={600}
                                className="max-h-96 w-auto object-contain rounded border border-border"
                              />
                            ) : (
                              <PdfViewer
                                url={att.previewUrl}
                                title={`${detailDoc.title} halaman ${idx + 1}`}
                              />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Modal Tambah / Edit Dokumen */}
      {docModalMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-doc-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-card rounded-t-2xl sm:rounded-xl border border-border w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-4 shrink-0">
              <h2 id="create-doc-title" className="text-base font-bold text-foreground">
                {docModalMode === "edit" ? "Edit Metadata Dokumen" : "Arsipkan Dokumen Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setDocModalMode(null)}
                className="min-h-[44px] px-3 rounded-lg border border-border text-xs font-semibold"
              >
                Tutup
              </button>
            </div>

            <form onSubmit={handleDocModalSubmit} className="overflow-y-auto flex-1 p-5 md:p-6 space-y-4">
              {/* Input Kamera HP & Multi-File */}
              <div className="p-4 rounded-xl bg-muted border border-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-foreground">
                    Lampiran Foto / PDF ({pendingFiles.length} file dipilih)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="min-h-[44px] inline-flex items-center px-3 rounded-lg bg-primary text-primary-foreground text-xs font-semibold">
                      <span>Foto Kamera HP</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="sr-only"
                        onChange={(e) => handleFileSelect(e.target.files)}
                      />
                    </label>
                    <label className="min-h-[44px] inline-flex items-center px-3 rounded-lg border border-border bg-card text-xs font-semibold text-foreground">
                      <span>Pilih File / PDF</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*,application/pdf"
                        className="sr-only"
                        onChange={(e) => handleFileSelect(e.target.files)}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={handleAiAutofill}
                      disabled={aiLoading}
                      className="min-h-[44px] px-3 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 text-xs font-semibold"
                    >
                      {aiLoading ? "Membaca..." : "Scan Otomatis AI"}
                    </button>
                  </div>
                </div>
                {aiNotice && (
                  <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 p-2 rounded border border-amber-200 dark:border-amber-900">
                    {aiNotice}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-title" className="block text-xs font-semibold mb-1">
                    Judul Dokumen
                  </label>
                  <input
                    id="new-title"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: STNK Avanza Hitam"
                    className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="new-number" className="block text-xs font-semibold mb-1">
                    Nomor Dokumen
                  </label>
                  <input
                    id="new-number"
                    value={documentNumber}
                    onChange={(e) => setDocumentNumber(e.target.value)}
                    placeholder="NIK / No. Sertifikat / No. Polisi"
                    className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Kategori Bantex
                  </label>
                  <CreatableCombobox
                    ariaLabel="Kategori Bantex"
                    options={categories.map((c) => ({ value: c.id, label: c.name }))}
                    value={categoryId}
                    onChange={setCategoryId}
                    placeholder="Pilih kategori Bantex..."
                    searchPlaceholder="Cari kategori Bantex..."
                    allowCreate={me?.role === "admin"}
                    createLabel={(q) => `Tambah Kategori "${q}"`}
                    onCreateNew={handleQuickCreateCategory}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Pemilik Dokumen
                  </label>
                  <CreatableCombobox
                    ariaLabel="Pemilik Dokumen"
                    options={members.map((m) => ({
                      value: m.id,
                      label: m.fullName,
                      description: m.relationship,
                    }))}
                    value={ownerId}
                    onChange={setOwnerId}
                    placeholder="Pilih pemilik dokumen..."
                    searchPlaceholder="Cari anggota keluarga..."
                    allowCreate={me?.role === "admin"}
                    createLabel={(q) => `Tambah Anggota "${q}"`}
                    onCreateNew={(q) => {
                      setNewMemberName(q);
                      setNewMemberRel("Anggota Keluarga");
                      setNewMemberModalOpen(true);
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Aset Terkait (opsional)
                  </label>
                  <CreatableCombobox
                    ariaLabel="Aset Terkait"
                    options={[
                      { value: "", label: "Tidak ditautkan ke aset" },
                      ...assets.map((a) => ({
                        value: a.id,
                        label: a.name,
                        description:
                          a.type === "vehicle"
                            ? a.plateNumber || "Kendaraan"
                            : a.type === "property"
                              ? a.address || "Properti"
                              : a.brandModel || "Elektronik",
                      })),
                    ]}
                    value={assetId}
                    onChange={setAssetId}
                    placeholder="Tidak ditautkan ke aset"
                    searchPlaceholder="Cari kendaraan, rumah, elektronik..."
                    allowCreate
                    createLabel={(q) => `Tambah Aset "${q}"`}
                    onCreateNew={(q) => {
                      setNewAssetName(q);
                      setNewAssetExtra("");
                      setNewAssetType("vehicle");
                      setNewAssetVehicleCat("motorcycle");
                      setNewAssetModalOpen(true);
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="new-loc" className="block text-xs font-semibold mb-1">
                    Lokasi Fisik Asli
                  </label>
                  <input
                    id="new-loc"
                    value={physicalLocation}
                    onChange={(e) => setPhysicalLocation(e.target.value)}
                    placeholder="Contoh: Bantex Biru - Sekat 2"
                    className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="new-issue" className="block text-xs font-semibold mb-1">
                    Tanggal Terbit (opsional)
                  </label>
                  <input
                    id="new-issue"
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="new-expiry" className="block text-xs font-semibold mb-1">
                    Tanggal Jatuh Tempo (opsional)
                  </label>
                  <input
                    id="new-expiry"
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="new-cycle" className="block text-xs font-semibold mb-1">
                    Siklus Perpanjangan
                  </label>
                  <select
                    id="new-cycle"
                    value={renewalCycle}
                    onChange={(e) => setRenewalCycle(e.target.value as RenewalCycle)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm bg-card"
                  >
                    <option value="none">Sekali / Tidak Berulang</option>
                    <option value="annual">Tahunan (STNK, PBB, Asuransi)</option>
                    <option value="five_year">5 Tahunan (SIM, Paspor, Plat)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="new-vis" className="block text-xs font-semibold mb-1">
                    Hak Lihat Keluarga
                  </label>
                  <select
                    id="new-vis"
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as DocumentVisibility)}
                    disabled={isVault}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm bg-card disabled:opacity-50"
                  >
                    <option value="family_shared">Bisa Dilihat Semua Keluarga</option>
                    <option value="owner_only">Khusus Pemilik & Admin</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="new-tags" className="block text-xs font-semibold mb-1">
                  Tag Pencarian (pisahkan dengan koma)
                </label>
                <input
                  id="new-tags"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="pajak, kpr, prioritas"
                  className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                {isAdmin && (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold min-h-[44px]">
                    <input
                      type="checkbox"
                      checked={isVault}
                      onChange={(e) => setIsVault(e.target.checked)}
                      className="w-4 h-4"
                    />
                    <span>Kunci di Brankas PIN (Sangat Sensitif)</span>
                  </label>
                )}
                {!isVault && (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold min-h-[44px]">
                    <input
                      type="checkbox"
                      checked={isEmergencyOffline}
                      onChange={(e) => setIsEmergencyOffline(e.target.checked)}
                      className="w-4 h-4"
                    />
                    <span>Simpan untuk Mode Offline Darurat</span>
                  </label>
                )}
              </div>

              {formError && (
                <div role="alert" className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-xs text-destructive">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDocModalMode(null)}
                  className="min-h-[44px] px-4 rounded-lg border border-border text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90"
                >
                  {saving
                    ? "Menyimpan..."
                    : docModalMode === "edit"
                      ? "Simpan Perubahan"
                      : "Simpan Dokumen"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Lampiran */}
      {confirmDeleteAtt && detailDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="del-att-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-card rounded-xl border border-border w-full max-w-md p-5 space-y-4">
            <h2 id="del-att-title" className="text-sm font-bold text-foreground">
              Hapus Lampiran Halaman?
            </h2>
            <p className="text-xs text-muted-foreground">
              File <span className="font-semibold text-foreground">{confirmDeleteAtt.fileName}</span> akan dihapus permanen dari dokumen{" "}
              <span className="font-semibold text-foreground">{detailDoc.title}</span>. Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingAtt}
                onClick={() => setConfirmDeleteAtt(null)}
                className="min-h-[44px] px-4 rounded-lg border border-border text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingAtt}
                onClick={handleConfirmDeleteAttachment}
                className="min-h-[44px] px-4 rounded-lg bg-destructive text-white text-xs font-semibold"
              >
                {deletingAtt ? "Menghapus..." : "Ya, Hapus Lampiran"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Watermark */}
      {watermarkTargetAtt && detailDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wm-modal-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-card rounded-t-2xl sm:rounded-xl border border-border w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-4 shrink-0">
              <h2 id="wm-modal-title" className="text-sm font-bold text-foreground truncate">
                Watermark Dinamis: {watermarkTargetAtt.fileName}
              </h2>
              <button
                type="button"
                onClick={() => setWatermarkTargetAtt(null)}
                className="min-h-[44px] px-3 rounded-lg border border-border text-xs font-semibold shrink-0"
              >
                Tutup
              </button>
            </div>
            <div className="overflow-y-auto flex-1 p-5 space-y-4">
              <div>
                <label htmlFor="wm-text" className="block text-xs font-semibold mb-1">
                  Teks Watermark
                </label>
                <input
                  id="wm-text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-border text-base md:text-sm tabular-nums"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleGenerateWatermarkPreview}
                  className="min-h-[44px] px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
                >
                  Buat Pratinjau Watermark
                </button>
                {watermarkPreviewUrl && (
                  <a
                    href={watermarkPreviewUrl}
                    download={`watermark-${watermarkTargetAtt.fileName}`}
                    className="min-h-[44px] inline-flex items-center px-4 rounded-lg border border-primary text-primary text-xs font-semibold"
                  >
                    Unduh Hasil Watermark
                  </a>
                )}
              </div>
              {watermarkPreviewUrl && (
                <PdfViewer
                  url={watermarkPreviewUrl}
                  title={`Watermark ${watermarkTargetAtt.fileName}`}
                />
              )}
            </div>
          </div>
        </div>
      )}

      <MergePdfModal
        open={showMergeModal}
        initialDocs={selectedMergeDocs}
        onClose={() => setShowMergeModal(false)}
      />

      {/* Dialog Tambah Anggota Baru (Detail Sesuai Menu Keluarga) */}
      <Dialog open={newMemberModalOpen} onOpenChange={setNewMemberModalOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Tambah Profil Anggota Baru</DialogTitle>
            <DialogDescription>
              Tambahkan profil anggota keluarga baru sebagai pemilik dokumen.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleQuickCreateMember} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Nama Lengkap</Label>
              <Input
                required
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                className="min-h-[44px]"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Hubungan Keluarga</Label>
              <Input
                required
                value={newMemberRel}
                onChange={(e) => setNewMemberRel(e.target.value)}
                placeholder="Contoh: Anak, Pasangan, Orang Tua"
                className="min-h-[44px]"
              />
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setNewMemberModalOpen(false)}
                className="min-h-[44px]"
              >
                Batal
              </Button>
              <Button type="submit" disabled={savingNewMember} className="min-h-[44px]">
                {savingNewMember ? "Menyimpan..." : "Simpan Anggota"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Tambah Aset Baru (Detail Sesuai Menu Aset) */}
      <Dialog open={newAssetModalOpen} onOpenChange={setNewAssetModalOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Daftarkan Aset Baru</DialogTitle>
            <DialogDescription>
              Buat aset keluarga baru agar langsung tertaut pada dokumen ini.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleQuickCreateAsset} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Jenis Aset</Label>
              <select
                value={newAssetType}
                onChange={(e) => setNewAssetType(e.target.value as AssetType)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-border bg-card text-base md:text-sm"
              >
                <option value="vehicle">Kendaraan</option>
                <option value="property">Properti</option>
                <option value="electronics">Elektronik &amp; Garansi</option>
              </select>
            </div>
            {newAssetType === "vehicle" && (
              <div className="space-y-1">
                <Label className="text-xs">Kategori Kendaraan</Label>
                <select
                  value={newAssetVehicleCat}
                  onChange={(e) => setNewAssetVehicleCat(e.target.value as VehicleCategory)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-border bg-card text-base md:text-sm"
                >
                  <option value="motorcycle">Motor</option>
                  <option value="car">Mobil</option>
                </select>
              </div>
            )}
            <div className="space-y-1">
              <Label className="text-xs">Nama Aset</Label>
              <Input
                required
                value={newAssetName}
                onChange={(e) => setNewAssetName(e.target.value)}
                className="min-h-[44px]"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">
                {newAssetType === "vehicle"
                  ? "Nomor Polisi (opsional)"
                  : newAssetType === "property"
                    ? "Alamat Singkat (opsional)"
                    : "Merk / Model (opsional)"}
              </Label>
              <Input
                value={newAssetExtra}
                onChange={(e) => setNewAssetExtra(e.target.value)}
                className="min-h-[44px]"
              />
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setNewAssetModalOpen(false)}
                className="min-h-[44px]"
              >
                Batal
              </Button>
              <Button type="submit" disabled={savingNewAsset} className="min-h-[44px]">
                {savingNewAsset ? "Menyimpan..." : "Simpan Aset"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

export default function DokumenPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center bg-background text-sm text-muted-foreground">
          Memuat Bantex Dokumen...
        </div>
      }
    >
      <DokumenContent />
    </Suspense>
  );
}
