import { nepalPicks } from '../nepal.js';

export function migrate({ db, run }) {
  db.exec(`
    ALTER TABLE places ADD COLUMN province TEXT NOT NULL DEFAULT '';
    ALTER TABLE places ADD COLUMN editorial_rank INTEGER NOT NULL DEFAULT 0;
    CREATE INDEX places_editorial ON places(province, editorial_rank) WHERE editorial_rank > 0;
  `);
  for (const place of nepalPicks) {
    run(`INSERT INTO places (name,category,city,address,lat,lon,description,state,province,editorial_rank)
      SELECT ?,?,?,?,?,?,?,'published',?,?
      WHERE NOT EXISTS (SELECT 1 FROM places WHERE name=? COLLATE NOCASE AND abs(lat-?)<0.03 AND abs(lon-?)<0.03)`,
    place.name,place.category,place.city,place.province,place.lat,place.lon,place.description,place.province,place.rank,
    place.name,place.lat,place.lon);
  }
}
