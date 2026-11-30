ALTER TABLE cards DROP CONSTRAINT cards_category_check;
ALTER TABLE cards DROP CONSTRAINT cards_subtype_check;

ALTER TABLE cards
  ADD CONSTRAINT cards_category_check CHECK (category IN ('pet', 'person', 'space', 'item')),
  ADD CONSTRAINT cards_subtype_check CHECK (
    (category = 'pet' AND subtype IN ('dog', 'cat', 'other')) OR
    (category = 'person' AND subtype IN ('adult', 'older_adult', 'child')) OR
    (category = 'space' AND subtype IN ('plant', 'home', 'business')) OR
    (category = 'item' AND subtype IN ('vehicle', 'object', 'custom'))
  );

ALTER TABLE handoffs ADD COLUMN asset_details_ciphertext text NOT NULL DEFAULT '';
