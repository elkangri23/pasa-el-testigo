CREATE TABLE cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('pet')),
  subtype text NOT NULL CHECK (subtype IN ('dog', 'cat', 'other')),
  payload_ciphertext text NOT NULL,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);

CREATE INDEX cards_owner_updated_idx ON cards (owner_id, updated_at DESC)
  WHERE archived_at IS NULL;
