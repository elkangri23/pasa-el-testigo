ALTER TABLE handoff_recipients ADD COLUMN position smallint;

WITH ranked AS (
  SELECT id, row_number() OVER (PARTITION BY handoff_id ORDER BY created_at, id) AS slot
  FROM handoff_recipients
)
UPDATE handoff_recipients AS recipient
SET position = ranked.slot
FROM ranked
WHERE recipient.id = ranked.id;

ALTER TABLE handoff_recipients
  ALTER COLUMN position SET NOT NULL,
  ADD CONSTRAINT handoff_recipients_position_check CHECK (position BETWEEN 1 AND 2),
  ADD CONSTRAINT handoff_recipients_handoff_position_unique UNIQUE (handoff_id, position);
