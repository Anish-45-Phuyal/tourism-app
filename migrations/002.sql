ALTER TABLE members ADD COLUMN place_id INTEGER REFERENCES places(id);
CREATE TABLE listing_aliases (
  source INTEGER PRIMARY KEY REFERENCES places(id),
  destination INTEGER NOT NULL REFERENCES places(id)
);
