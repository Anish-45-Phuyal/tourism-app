ALTER TABLE users ADD COLUMN verified_at TEXT;
ALTER TABLE places ADD COLUMN verified_at TEXT;

CREATE TRIGGER clear_place_verification
AFTER UPDATE ON places
WHEN OLD.verified_at IS NOT NULL AND (
  NEW.state <> 'published' OR NEW.demo <> 0 OR NEW.district_guide <> 0 OR
  OLD.name IS NOT NEW.name OR OLD.category IS NOT NEW.category OR
  OLD.address IS NOT NEW.address OR OLD.city IS NOT NEW.city OR
  OLD.lat IS NOT NEW.lat OR OLD.lon IS NOT NEW.lon OR
  OLD.description IS NOT NEW.description OR OLD.photo IS NOT NEW.photo OR
  OLD.website IS NOT NEW.website OR OLD.phone IS NOT NEW.phone
)
BEGIN
  UPDATE places SET verified_at=NULL WHERE id=NEW.id;
END;
