ALTER TABLE handoffs
  ADD COLUMN publication_key text,
  ADD COLUMN publication_fingerprint char(64),
  ADD COLUMN published_at timestamptz,
  ADD CONSTRAINT handoffs_publication_state_check CHECK (
    (status = 'draft' AND publication_key IS NULL AND publication_fingerprint IS NULL AND published_at IS NULL)
    OR
    (status = 'published' AND publication_key IS NOT NULL AND publication_fingerprint IS NOT NULL AND published_at IS NOT NULL)
    OR status = 'cancelled'
  );

CREATE TABLE invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  handoff_id uuid NOT NULL REFERENCES handoffs(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL UNIQUE REFERENCES handoff_recipients(id) ON DELETE CASCADE,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  token_hash char(64) NOT NULL UNIQUE,
  token_ciphertext text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  UNIQUE (handoff_id, recipient_id)
);

CREATE TABLE invitation_versions (
  invitation_id uuid NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version > 0),
  snapshot_ciphertext text NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (invitation_id, version)
);

CREATE TABLE invitation_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id uuid NOT NULL REFERENCES invitations(id) ON DELETE CASCADE,
  version integer NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sending', 'sent', 'failed')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  available_at timestamptz NOT NULL DEFAULT now(),
  processing_started_at timestamptz,
  sent_at timestamptz,
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (invitation_id, version) REFERENCES invitation_versions(invitation_id, version) ON DELETE CASCADE,
  UNIQUE (invitation_id, version)
);

CREATE INDEX invitation_outbox_ready_idx ON invitation_outbox (available_at, created_at)
  WHERE status IN ('queued', 'failed');
