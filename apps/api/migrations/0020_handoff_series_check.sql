ALTER TABLE handoffs
  DROP CONSTRAINT handoffs_series_occurrence_check,
  ADD CONSTRAINT handoffs_series_occurrence_check CHECK (
    (series_id IS NULL AND occurrence_date IS NULL AND occurrence_number IS NULL) OR
    (series_id IS NOT NULL AND occurrence_date IS NOT NULL AND occurrence_number IS NOT NULL AND occurrence_number > 0)
  );
