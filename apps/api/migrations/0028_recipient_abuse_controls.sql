CREATE TABLE recipient_sender_blocks (
  owner_account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  recipient_email_digest char(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (owner_account_id, recipient_email_digest)
);

CREATE INDEX recipient_sender_blocks_expiry_idx
  ON recipient_sender_blocks (expires_at);

CREATE TABLE abuse_rate_limits (
  operation text NOT NULL CHECK (operation IN ('abuse_report', 'sender_block')),
  subject_digest char(64) NOT NULL,
  window_date date NOT NULL,
  request_count integer NOT NULL CHECK (request_count > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (operation, subject_digest, window_date)
);

CREATE INDEX abuse_rate_limits_expiry_idx
  ON abuse_rate_limits (window_date);

CREATE TABLE abuse_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id uuid NOT NULL UNIQUE,
  category text NOT NULL CHECK (category IN ('no-solicitada', 'contenido-inadecuado', 'suplantacion', 'otro')),
  details_ciphertext text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '180 days'
);

CREATE INDEX abuse_reports_expiry_idx
  ON abuse_reports (expires_at);
