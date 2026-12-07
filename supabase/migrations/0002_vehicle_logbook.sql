-- ARSIPKU Migration 0002: Logbook Servis, Ganti Oli, Sparepart & BBM Kendaraan
-- Seluruh anggota keluarga terautentikasi dapat mencatat & membaca; hapus khusus Admin Keluarga.

CREATE TYPE vehicle_service_category AS ENUM (
  'routine_service',
  'oil_change',
  'sparepart',
  'tire_battery',
  'repair'
);

CREATE TABLE vehicle_service_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  service_date DATE NOT NULL,
  odometer_km INTEGER,
  workshop_name TEXT NOT NULL,
  category vehicle_service_category NOT NULL DEFAULT 'routine_service',
  items JSONB NOT NULL DEFAULT '[]'::JSONB,
  total_cost BIGINT NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  receipt_storage_key TEXT,
  receipt_file_name TEXT,
  receipt_mime_type TEXT,
  next_service_date DATE,
  next_service_km INTEGER,
  created_by UUID REFERENCES family_members(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE vehicle_fuel_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  fuel_date DATE NOT NULL,
  station_name TEXT NOT NULL,
  fuel_type TEXT NOT NULL,
  total_cost BIGINT NOT NULL DEFAULT 0,
  liters NUMERIC(10, 2),
  odometer_km INTEGER,
  is_full_tank BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT NOT NULL DEFAULT '',
  receipt_storage_key TEXT,
  receipt_file_name TEXT,
  receipt_mime_type TEXT,
  created_by UUID REFERENCES family_members(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Perluas reminder_logs agar bisa melacak pengingat jadwal servis kendaraan tanpa duplikasi
ALTER TABLE reminder_logs
  DROP CONSTRAINT IF EXISTS reminder_logs_document_id_fkey;

ALTER TABLE reminder_logs
  ALTER COLUMN document_id TYPE TEXT USING document_id::TEXT;

ALTER TABLE vehicle_service_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicle_fuel_logs ENABLE ROW LEVEL SECURITY;

-- Kebijakan RLS: semua anggota keluarga dapat baca, tambah, & edit; hanya Admin yang dapat menghapus
CREATE POLICY "Vehicle services readable by family"
  ON vehicle_service_logs FOR SELECT USING (is_family_member());
CREATE POLICY "Vehicle services insertable by family"
  ON vehicle_service_logs FOR INSERT WITH CHECK (is_family_member());
CREATE POLICY "Vehicle services updatable by family"
  ON vehicle_service_logs FOR UPDATE USING (is_family_member()) WITH CHECK (is_family_member());
CREATE POLICY "Vehicle services deletable by admin only"
  ON vehicle_service_logs FOR DELETE USING (is_family_admin());

CREATE POLICY "Vehicle fuel logs readable by family"
  ON vehicle_fuel_logs FOR SELECT USING (is_family_member());
CREATE POLICY "Vehicle fuel logs insertable by family"
  ON vehicle_fuel_logs FOR INSERT WITH CHECK (is_family_member());
CREATE POLICY "Vehicle fuel logs updatable by family"
  ON vehicle_fuel_logs FOR UPDATE USING (is_family_member()) WITH CHECK (is_family_member());
CREATE POLICY "Vehicle fuel logs deletable by admin only"
  ON vehicle_fuel_logs FOR DELETE USING (is_family_admin());
