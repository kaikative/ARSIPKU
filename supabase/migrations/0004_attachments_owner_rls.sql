-- ARSIPKU Migration 0004: Selaraskan RLS document_attachments dengan pemilik dokumen non-Brankas & Admin

DROP POLICY IF EXISTS "Attachments insert/update by family" ON document_attachments;

CREATE POLICY "Attachments insert/update by admin or non-vault owner"
  ON document_attachments FOR INSERT WITH CHECK (
    is_family_admin()
    OR EXISTS (
      SELECT 1 FROM documents d
      WHERE d.id = document_id
        AND d.is_vault = FALSE
        AND d.owner_id = (SELECT id FROM family_members WHERE auth_user_id = auth.uid() LIMIT 1)
    )
  );

CREATE POLICY "Attachments update by admin or non-vault owner"
  ON document_attachments FOR UPDATE USING (
    is_family_admin()
    OR EXISTS (
      SELECT 1 FROM documents d
      WHERE d.id = document_id
        AND d.is_vault = FALSE
        AND d.owner_id = (SELECT id FROM family_members WHERE auth_user_id = auth.uid() LIMIT 1)
    )
  );

CREATE POLICY "Attachments delete by admin or non-vault owner"
  ON document_attachments FOR DELETE USING (
    is_family_admin()
    OR EXISTS (
      SELECT 1 FROM documents d
      WHERE d.id = document_id
        AND d.is_vault = FALSE
        AND d.owner_id = (SELECT id FROM family_members WHERE auth_user_id = auth.uid() LIMIT 1)
    )
  );
