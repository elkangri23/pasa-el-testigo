CREATE TABLE invitation_reminders (
  invitation_id uuid PRIMARY KEY REFERENCES invitations(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT true,
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  available_at timestamptz NOT NULL DEFAULT now(),
  processing_started_at timestamptz,
  sent_at timestamptz,
  error_code text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX invitation_reminders_due_idx
  ON invitation_reminders (available_at)
  WHERE enabled AND sent_at IS NULL;
