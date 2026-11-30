ALTER TABLE account_closure_cancellations
  ADD COLUMN token_ciphertext text,
  ADD COLUMN notification_attempts integer NOT NULL DEFAULT 0 CHECK (notification_attempts >= 0),
  ADD COLUMN notification_available_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN notification_sent_at timestamptz;

CREATE INDEX account_closure_notifications_ready_idx
  ON account_closure_cancellations (notification_available_at, created_at)
  WHERE notification_sent_at IS NULL AND token_ciphertext IS NOT NULL;
