CREATE TABLE handoffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  time_zone text NOT NULL,
  note_ciphertext text NOT NULL,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);

CREATE INDEX handoffs_owner_updated_idx ON handoffs (owner_id, updated_at DESC);

CREATE TABLE handoff_cards (
  handoff_id uuid NOT NULL REFERENCES handoffs(id) ON DELETE CASCADE,
  card_id uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  PRIMARY KEY (handoff_id, card_id)
);

CREATE TABLE handoff_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  handoff_id uuid NOT NULL REFERENCES handoffs(id) ON DELETE CASCADE,
  name_ciphertext text NOT NULL,
  email_ciphertext text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX handoff_recipients_handoff_idx ON handoff_recipients (handoff_id, created_at);
