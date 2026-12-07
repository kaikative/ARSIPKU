-- ARSIPKU Migration 0003: QR Code Stiker Kendaraan
-- Menambahkan qr_token unik khusus aset bertipe vehicle dan kebijakan rotasi Admin.

ALTER TABLE assets
  ADD COLUMN IF NOT EXISTS qr_token TEXT UNIQUE;

UPDATE assets
SET qr_token = encode(gen_random_bytes(16), 'hex')
WHERE type = 'vehicle' AND qr_token IS NULL;

CREATE INDEX IF NOT EXISTS idx_assets_qr_token
  ON assets (qr_token)
  WHERE qr_token IS NOT NULL;
