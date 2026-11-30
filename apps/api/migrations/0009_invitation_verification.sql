ALTER TABLE invitations
  ADD COLUMN failed_verification_attempts smallint NOT NULL DEFAULT 0
    CHECK (failed_verification_attempts BETWEEN 0 AND 10);

CREATE TABLE invitation_challenges (
  id uuid PRIMARY KEY,
  invitation_id uuid NOT NULL UNIQUE REFERENCES invitations(id) ON DELETE CASCADE,
  code_digest char(64) NOT NULL,
  key_id text NOT NULL,
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  sent_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);

CREATE TABLE invitation_challenge_email_limits (
  email_digest char(64) PRIMARY KEY,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  send_count smallint NOT NULL CHECK (send_count BETWEEN 1 AND 5),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE invitation_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id uuid NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);

CREATE INDEX invitation_sessions_invitation_idx ON invitation_sessions (invitation_id, expires_at);
