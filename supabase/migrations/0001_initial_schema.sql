-- ARSIPKU Initial PostgreSQL Schema & Row Level Security (Supabase)
-- Ruang keluarga tunggal (invite-only) dengan isolasi peran Admin Keluarga & Anggota

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enumerations
CREATE TYPE family_role AS ENUM ('admin', 'member');
CREATE TYPE asset_type AS ENUM ('vehicle', 'property');
CREATE TYPE document_visibility AS ENUM ('family_shared', 'owner_only', 'vault_only');
CREATE TYPE renewal_cycle AS ENUM ('none', 'annual', 'five_year', 'custom_months');

-- 1. Family Members (termasuk profil tanpa akun login seperti anak/lansia)
CREATE TABLE family_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  email TEXT UNIQUE,
  full_name TEXT NOT NULL,
  relationship TEXT NOT NULL DEFAULT 'Anggota',
  birth_date DATE,
  role family_role NOT NULL DEFAULT 'member',
  has_login BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Private Invites (invite-only onboarding, tanpa public signup)
CREATE TABLE invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  relationship TEXT NOT NULL DEFAULT 'Anggota',
  role family_role NOT NULL DEFAULT 'member',
  token_hash TEXT NOT NULL UNIQUE,
  invited_by UUID REFERENCES family_members(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Categories (8 kategori bawaan Indonesia + kustom)
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  icon_key TEXT NOT NULL DEFAULT 'folder',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Household Assets (Kendaraan & Properti)
CREATE TABLE assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type asset_type NOT NULL,
  name TEXT NOT NULL,
  plate_number TEXT,
  year INTEGER,
  address TEXT,
  nop_pbb TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES family_members(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Documents
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  document_number TEXT NOT NULL DEFAULT '',
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  owner_id UUID NOT NULL REFERENCES family_members(id) ON DELETE RESTRICT,
  asset_id UUID REFERENCES assets(id) ON DELETE SET NULL,
  physical_location TEXT NOT NULL DEFAULT '',
  issue_date DATE,
  expiry_date DATE,
  renewal_cycle renewal_cycle NOT NULL DEFAULT 'none',
  custom_renewal_months INTEGER,
  reminder_offsets INTEGER[] NOT NULL DEFAULT ARRAY[30, 7, 1],
  tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  notes TEXT NOT NULL DEFAULT '',
  visibility document_visibility NOT NULL DEFAULT 'family_shared',
  is_vault BOOLEAN NOT NULL DEFAULT FALSE,
  is_emergency_offline BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES family_members(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Document Attachments (multi-halaman PDF/Gambar)
CREATE TABLE document_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  page_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Vault Config (PIN Brankas tersimpan sebagai hash aman)
CREATE TABLE vault_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  pin_hash TEXT NOT NULL,
  updated_by UUID REFERENCES family_members(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Share Bundles & Items
CREATE TABLE share_bundles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  watermark_text TEXT NOT NULL,
  password_hash TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_by UUID REFERENCES family_members(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE share_bundle_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bundle_id UUID NOT NULL REFERENCES share_bundles(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE
);

-- 9. Notification Settings & Reminder Deduplication Logs
CREATE TABLE notification_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  email_recipients TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  telegram_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  telegram_chat_id TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE reminder_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  expiry_date DATE NOT NULL,
  offset_days INTEGER NOT NULL,
  sent_date DATE NOT NULL DEFAULT CURRENT_DATE,
  channel TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (document_id, expiry_date, offset_days, channel)
);

-- Helper functions for RLS
CREATE OR REPLACE FUNCTION current_family_member()
RETURNS family_members
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT * FROM family_members WHERE auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION is_family_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM family_members
    WHERE auth_user_id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION is_family_member()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM family_members WHERE auth_user_id = auth.uid()
  );
$$;

-- Enable RLS on all tables
ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE vault_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE share_bundles ENABLE ROW LEVEL SECURITY;
ALTER TABLE share_bundle_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminder_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Family members readable by authenticated family"
  ON family_members FOR SELECT USING (is_family_member());
CREATE POLICY "Family members manageable by admin"
  ON family_members FOR ALL USING (is_family_admin()) WITH CHECK (is_family_admin());

CREATE POLICY "Invites manageable by admin"
  ON invites FOR ALL USING (is_family_admin()) WITH CHECK (is_family_admin());

CREATE POLICY "Categories readable by family"
  ON categories FOR SELECT USING (is_family_member());
CREATE POLICY "Categories manageable by admin"
  ON categories FOR ALL USING (is_family_admin()) WITH CHECK (is_family_admin());

CREATE POLICY "Assets readable by family"
  ON assets FOR SELECT USING (is_family_member());
CREATE POLICY "Assets insert/update by family"
  ON assets FOR INSERT WITH CHECK (is_family_member());
CREATE POLICY "Assets update by family"
  ON assets FOR UPDATE USING (is_family_member()) WITH CHECK (is_family_member());
CREATE POLICY "Assets delete by admin only"
  ON assets FOR DELETE USING (is_family_admin());

CREATE POLICY "Documents select by role and visibility"
  ON documents FOR SELECT USING (
    is_family_admin()
    OR (
      is_family_member()
      AND is_vault = FALSE
      AND visibility <> 'vault_only'
      AND (
        visibility = 'family_shared'
        OR owner_id = (SELECT id FROM family_members WHERE auth_user_id = auth.uid() LIMIT 1)
      )
    )
  );
CREATE POLICY "Documents insert by family (vault admin only)"
  ON documents FOR INSERT WITH CHECK (
    is_family_admin()
    OR (is_family_member() AND is_vault = FALSE AND visibility <> 'vault_only')
  );
CREATE POLICY "Documents update by admin or non-vault owner"
  ON documents FOR UPDATE USING (
    is_family_admin()
    OR (
      is_family_member()
      AND is_vault = FALSE
      AND owner_id = (SELECT id FROM family_members WHERE auth_user_id = auth.uid() LIMIT 1)
    )
  );
CREATE POLICY "Documents delete by admin only"
  ON documents FOR DELETE USING (is_family_admin());

CREATE POLICY "Attachments follow parent document select"
  ON document_attachments FOR SELECT USING (
    EXISTS (SELECT 1 FROM documents d WHERE d.id = document_id)
  );
CREATE POLICY "Attachments insert/update by family"
  ON document_attachments FOR ALL USING (is_family_member()) WITH CHECK (is_family_member());

CREATE POLICY "Vault config admin only"
  ON vault_config FOR ALL USING (is_family_admin()) WITH CHECK (is_family_admin());

CREATE POLICY "Share bundles readable by family"
  ON share_bundles FOR SELECT USING (is_family_member());
CREATE POLICY "Share bundles manageable by family/admin"
  ON share_bundles FOR ALL USING (is_family_member()) WITH CHECK (is_family_member());

CREATE POLICY "Share bundle items follow bundle"
  ON share_bundle_items FOR ALL USING (is_family_member()) WITH CHECK (is_family_member());

CREATE POLICY "Notification settings admin only"
  ON notification_settings FOR ALL USING (is_family_admin()) WITH CHECK (is_family_admin());

CREATE POLICY "Reminder logs readable by admin"
  ON reminder_logs FOR SELECT USING (is_family_admin());

-- Private Storage Bucket (never public)
INSERT INTO storage.buckets (id, name, public)
VALUES ('arsipku-private', 'arsipku-private', FALSE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Private bucket access for authenticated family only"
  ON storage.objects FOR ALL
  USING (bucket_id = 'arsipku-private' AND is_family_member())
  WITH CHECK (bucket_id = 'arsipku-private' AND is_family_member());
