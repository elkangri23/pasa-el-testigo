CREATE TABLE invitation_receipts (
  invitation_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (invitation_id, version),
  FOREIGN KEY (invitation_id, version)
    REFERENCES invitation_versions(invitation_id, version)
    ON DELETE CASCADE
);
