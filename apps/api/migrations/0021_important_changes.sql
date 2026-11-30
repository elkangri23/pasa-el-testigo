ALTER TABLE handoff_recipient_selections
  ADD COLUMN important_fields text[] NOT NULL DEFAULT '{}',
  ADD CONSTRAINT handoff_recipient_selection_important_subset_check
    CHECK (important_fields <@ selected_fields);

ALTER TABLE invitation_versions
  ADD COLUMN requires_receipt boolean NOT NULL DEFAULT true,
  ADD COLUMN change_fingerprint char(64);

ALTER TABLE invitation_outbox
  ADD COLUMN notification_kind text NOT NULL DEFAULT 'invitation'
    CHECK (notification_kind IN ('invitation', 'change'));

CREATE TABLE invitation_version_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id uuid NOT NULL,
  version integer NOT NULL,
  field_label text NOT NULL,
  important boolean NOT NULL DEFAULT false,
  FOREIGN KEY (invitation_id, version)
    REFERENCES invitation_versions(invitation_id, version)
    ON DELETE CASCADE
);

CREATE INDEX invitation_version_changes_lookup_idx
  ON invitation_version_changes (invitation_id, version, important DESC);
