ALTER TABLE accounts ALTER COLUMN password_hash DROP NOT NULL;

ALTER TABLE account_sessions ADD COLUMN reauthenticated_at timestamptz;

CREATE TABLE account_google_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  subject text NOT NULL UNIQUE,
  email_at_link text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (account_id, subject),
  CHECK (length(subject) BETWEEN 1 AND 255)
);

CREATE UNIQUE INDEX account_google_identities_account_idx ON account_google_identities (account_id);

CREATE TABLE account_passkeys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  credential_id text NOT NULL UNIQUE,
  public_key bytea NOT NULL,
  sign_count bigint NOT NULL DEFAULT 0 CHECK (sign_count >= 0),
  transports text[] NOT NULL DEFAULT '{}',
  device_type text NOT NULL CHECK (device_type IN ('singleDevice', 'multiDevice')),
  backed_up boolean NOT NULL DEFAULT false,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);

CREATE INDEX account_passkeys_account_idx ON account_passkeys (account_id, created_at);

CREATE TABLE account_auth_flows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose text NOT NULL CHECK (purpose IN (
    'google_login', 'google_link', 'google_reauth',
    'passkey_login', 'passkey_register', 'passkey_reauth'
  )),
  state_hash char(64) UNIQUE,
  challenge_hash char(64),
  nonce_hash char(64),
  pkce_ciphertext text,
  account_id uuid REFERENCES accounts(id) ON DELETE CASCADE,
  session_id uuid REFERENCES account_sessions(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((purpose LIKE 'google_%' AND state_hash IS NOT NULL AND nonce_hash IS NOT NULL AND pkce_ciphertext IS NOT NULL)
      OR (purpose LIKE 'passkey_%' AND challenge_hash IS NOT NULL))
);

CREATE INDEX account_auth_flows_expiry_idx ON account_auth_flows (expires_at) WHERE consumed_at IS NULL;
