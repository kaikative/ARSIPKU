import type { DocumentRecord, FamilyMember } from "@/lib/types";

/**
 * Penegakan aturan Row Level Security (RLS) yang selaras dengan `0001_initial_schema.sql`.
 */
export function canReadDocument(
  actor: FamilyMember,
  doc: DocumentRecord,
  options: { vaultUnlocked?: boolean } = {}
): boolean {
  if (actor.role === "admin") {
    if (doc.isVault || doc.visibility === "vault_only") {
      return Boolean(options.vaultUnlocked);
    }
    return true;
  }

  if (doc.isVault || doc.visibility === "vault_only") {
    return false;
  }
  if (doc.visibility === "family_shared") {
    return true;
  }
  return doc.ownerId === actor.id;
}

/** Anggota biasa tidak boleh melihat dokumen Brankas bahkan pada daftar metadata tersembunyi. */
export function canListDocumentMetadata(
  actor: FamilyMember,
  doc: DocumentRecord
): boolean {
  if (actor.role === "admin") {
    return true;
  }
  if (doc.isVault || doc.visibility === "vault_only") {
    return false;
  }
  if (doc.visibility === "family_shared") {
    return true;
  }
  return doc.ownerId === actor.id;
}

export function canCreateDocument(
  actor: FamilyMember,
  input: { isVault: boolean; visibility: DocumentRecord["visibility"] }
): boolean {
  if (actor.role === "admin") return true;
  return !input.isVault && input.visibility !== "vault_only";
}

export function canUpdateDocument(actor: FamilyMember, doc: DocumentRecord): boolean {
  if (actor.role === "admin") return true;
  if (doc.isVault || doc.visibility === "vault_only") return false;
  return doc.ownerId === actor.id;
}

export function canDeleteDocument(actor: FamilyMember): boolean {
  return actor.role === "admin";
}

export function canManageCategories(actor: FamilyMember): boolean {
  return actor.role === "admin";
}

export function canManageMembers(actor: FamilyMember): boolean {
  return actor.role === "admin";
}

export function canDeleteAsset(actor: FamilyMember): boolean {
  return actor.role === "admin";
}
