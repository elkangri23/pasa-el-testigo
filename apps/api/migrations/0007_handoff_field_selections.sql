CREATE TABLE handoff_recipient_selections (
  recipient_id uuid NOT NULL REFERENCES handoff_recipients(id) ON DELETE CASCADE,
  card_id uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  selected_fields text[] NOT NULL CHECK (cardinality(selected_fields) > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (recipient_id, card_id)
);

CREATE TABLE handoff_previews (
  recipient_id uuid PRIMARY KEY REFERENCES handoff_recipients(id) ON DELETE CASCADE,
  handoff_id uuid NOT NULL REFERENCES handoffs(id) ON DELETE CASCADE,
  handoff_revision integer NOT NULL CHECK (handoff_revision > 0),
  base_card_revisions jsonb NOT NULL,
  selection_fingerprint char(64) NOT NULL,
  snapshot_ciphertext text NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX handoff_previews_handoff_idx ON handoff_previews (handoff_id, generated_at DESC);
