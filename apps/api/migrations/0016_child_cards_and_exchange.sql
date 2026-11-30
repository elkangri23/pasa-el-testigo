ALTER TABLE cards DROP CONSTRAINT cards_category_check;
ALTER TABLE cards DROP CONSTRAINT cards_subtype_check;

ALTER TABLE cards
  ADD CONSTRAINT cards_category_check CHECK (category IN ('pet', 'person')),
  ADD CONSTRAINT cards_subtype_check CHECK (
    (category = 'pet' AND subtype IN ('dog', 'cat', 'other')) OR
    (category = 'person' AND subtype IN ('adult', 'older_adult', 'child'))
  );

ALTER TABLE handoffs ADD COLUMN exchange_ciphertext text NOT NULL DEFAULT '';
