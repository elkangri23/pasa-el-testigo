ALTER TABLE accounts
  ADD COLUMN closure_requested_at timestamptz;

CREATE INDEX accounts_closure_due_idx
  ON accounts (closure_requested_at)
  WHERE closure_requested_at IS NOT NULL;

CREATE TABLE account_closure_cancellations (
  account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE photo_purge_queue (
  photo_id uuid PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  available_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX photo_purge_queue_ready_idx
  ON photo_purge_queue (available_at, created_at);
