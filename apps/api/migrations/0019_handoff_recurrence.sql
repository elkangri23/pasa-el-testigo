CREATE TABLE handoff_series (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  frequency text NOT NULL CHECK (frequency IN ('daily', 'selected_days', 'weekly', 'biweekly')),
  weekdays smallint[] NOT NULL DEFAULT '{}',
  until_date date NOT NULL,
  time_zone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (frequency = 'selected_days' AND cardinality(weekdays) BETWEEN 1 AND 7) OR
    (frequency <> 'selected_days' AND cardinality(weekdays) = 0)
  )
);

ALTER TABLE handoffs
  ADD COLUMN recurrence_rule jsonb,
  ADD COLUMN recurrence_until_date date,
  ADD CONSTRAINT handoffs_recurrence_draft_fields_check CHECK (
    (recurrence_rule IS NULL AND recurrence_until_date IS NULL) OR
    (recurrence_rule IS NOT NULL AND recurrence_until_date IS NOT NULL)
  );

ALTER TABLE handoffs
  ADD COLUMN series_id uuid REFERENCES handoff_series(id) ON DELETE CASCADE,
  ADD COLUMN occurrence_date date,
  ADD COLUMN occurrence_number integer,
  ADD CONSTRAINT handoffs_series_occurrence_check CHECK (
    (series_id IS NULL AND occurrence_date IS NULL AND occurrence_number IS NULL) OR
    (series_id IS NOT NULL AND occurrence_date IS NOT NULL AND occurrence_number IS NOT NULL AND occurrence_number > 0)
  );

CREATE UNIQUE INDEX handoffs_series_occurrence_unique
  ON handoffs (series_id, occurrence_date)
  WHERE series_id IS NOT NULL;

CREATE INDEX handoffs_series_order_idx
  ON handoffs (series_id, occurrence_number)
  WHERE series_id IS NOT NULL;
