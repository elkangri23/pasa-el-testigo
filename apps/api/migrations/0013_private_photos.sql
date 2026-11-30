CREATE TABLE photos (
  id uuid PRIMARY KEY,
  card_id uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  width integer NOT NULL CHECK (width > 0 AND width <= 2048),
  height integer NOT NULL CHECK (height > 0 AND height <= 2048),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (card_id, id)
);

CREATE TABLE card_photos (
  card_id uuid PRIMARY KEY REFERENCES cards(id) ON DELETE CASCADE,
  photo_id uuid NOT NULL UNIQUE,
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (card_id, photo_id) REFERENCES photos(card_id, id) ON DELETE CASCADE
);

CREATE TABLE invitation_version_photos (
  invitation_id uuid NOT NULL,
  version integer NOT NULL,
  photo_id uuid NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  PRIMARY KEY (invitation_id, version, photo_id),
  FOREIGN KEY (invitation_id, version) REFERENCES invitation_versions(invitation_id, version) ON DELETE CASCADE
);

CREATE INDEX invitation_version_photos_photo_idx ON invitation_version_photos (photo_id);
