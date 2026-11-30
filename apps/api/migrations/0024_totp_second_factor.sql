CREATE TABLE account_totp_factors (
  account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  secret_ciphertext text NOT NULL,
  pending_expires_at timestamptz,
  enabled_at timestamptz,
  last_counter bigint NOT NULL DEFAULT -1 CHECK (last_counter >= -1),
  failed_attempts smallint NOT NULL DEFAULT 0 CHECK (failed_attempts BETWEEN 0 AND 5),
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((enabled_at IS NULL) OR pending_expires_at IS NULL)
);

CREATE TABLE account_recovery_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  code_digest char(64) NOT NULL,
  key_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  consumed_at timestamptz,
  UNIQUE (account_id, code_digest)
);

CREATE INDEX account_recovery_codes_available_idx
  ON account_recovery_codes (account_id, created_at) WHERE consumed_at IS NULL;

CREATE TABLE account_mfa_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX account_mfa_challenges_expiry_idx
  ON account_mfa_challenges (expires_at) WHERE consumed_at IS NULL;
