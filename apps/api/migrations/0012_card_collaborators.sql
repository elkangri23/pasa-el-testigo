CREATE TABLE card_collaborators (
  card_id uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  permission text NOT NULL CHECK (permission IN ('read', 'edit')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (card_id, account_id)
);

CREATE INDEX card_collaborators_account_idx ON card_collaborators (account_id, card_id);
