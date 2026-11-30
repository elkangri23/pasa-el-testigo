CREATE TABLE account_password_resets (
  account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  last_sent_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE account_email_changes (
  account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  pending_email text NOT NULL UNIQUE,
  token_hash char(64) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  last_sent_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX account_password_resets_expiry_idx ON account_password_resets (expires_at);
CREATE INDEX account_email_changes_expiry_idx ON account_email_changes (expires_at);
