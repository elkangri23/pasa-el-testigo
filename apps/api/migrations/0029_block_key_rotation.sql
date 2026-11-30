ALTER TABLE recipient_sender_blocks
  ADD COLUMN key_id text NOT NULL DEFAULT 'legacy';

ALTER TABLE recipient_sender_blocks
  ALTER COLUMN key_id DROP DEFAULT;
