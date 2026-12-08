CREATE TABLE users (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL COLLATE NOCASE, name TEXT NOT NULL,
  password TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'traveler', status TEXT NOT NULL DEFAULT 'active',
  totp TEXT, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE sessions (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
);
CREATE TABLE businesses (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE members (
  business_id INTEGER REFERENCES businesses(id), user_id INTEGER REFERENCES users(id),
  role TEXT NOT NULL DEFAULT 'owner', PRIMARY KEY (business_id,user_id)
);
CREATE TABLE places (
  id INTEGER PRIMARY KEY, business_id INTEGER REFERENCES businesses(id), creator INTEGER REFERENCES users(id),
  name TEXT NOT NULL, category TEXT NOT NULL, city TEXT NOT NULL, address TEXT NOT NULL,
  lat REAL NOT NULL, lon REAL NOT NULL, description TEXT NOT NULL DEFAULT '', photo TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '', website TEXT NOT NULL DEFAULT '', price INTEGER NOT NULL DEFAULT 0,
  opens TEXT NOT NULL DEFAULT '', closes TEXT NOT NULL DEFAULT '', amenities TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'draft', reason TEXT NOT NULL DEFAULT '', demo INTEGER NOT NULL DEFAULT 0,
  sponsored INTEGER NOT NULL DEFAULT 0, seed_rating REAL NOT NULL DEFAULT 0, seed_count INTEGER NOT NULL DEFAULT 0,
  bookable INTEGER NOT NULL DEFAULT 0, offer TEXT NOT NULL DEFAULT '', updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX places_discovery ON places(state, category, lat, lon);
CREATE TABLE reviews (
  id INTEGER PRIMARY KEY, place_id INTEGER NOT NULL REFERENCES places(id), user_id INTEGER NOT NULL REFERENCES users(id),
  stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5), body TEXT NOT NULL, photo TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'visible', reply TEXT NOT NULL DEFAULT '', created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE (place_id,user_id)
);
CREATE TABLE saved (
  user_id INTEGER REFERENCES users(id), place_id INTEGER REFERENCES places(id), PRIMARY KEY(user_id,place_id)
);
CREATE TABLE queue (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL, user_id INTEGER REFERENCES users(id), target INTEGER,
  detail TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'pending', reason TEXT NOT NULL DEFAULT '',
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE slots (
  id INTEGER PRIMARY KEY, place_id INTEGER NOT NULL REFERENCES places(id), starts TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK(capacity > 0), UNIQUE(place_id,starts)
);
CREATE TABLE bookings (
  id INTEGER PRIMARY KEY, slot_id INTEGER NOT NULL REFERENCES slots(id), user_id INTEGER NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'NPR', state TEXT NOT NULL DEFAULT 'pending',
  expires INTEGER NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX bookings_capacity ON bookings(slot_id,state,expires);
CREATE TABLE payments (
  id INTEGER PRIMARY KEY, booking_id INTEGER UNIQUE REFERENCES bookings(id), user_id INTEGER NOT NULL REFERENCES users(id),
  business_id INTEGER REFERENCES businesses(id), kind TEXT NOT NULL, amount INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'NPR', state TEXT NOT NULL DEFAULT 'pending', provider TEXT NOT NULL,
  reference TEXT UNIQUE NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE payment_events (id TEXT PRIMARY KEY, payment_id INTEGER REFERENCES payments(id), outcome TEXT NOT NULL);
CREATE TABLE notifications (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), message TEXT NOT NULL,
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE activity (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL, place_id INTEGER REFERENCES places(id),
  city TEXT NOT NULL DEFAULT '', query TEXT NOT NULL DEFAULT '', results INTEGER,
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE audit (
  id INTEGER PRIMARY KEY, actor INTEGER NOT NULL REFERENCES users(id), action TEXT NOT NULL,
  target TEXT NOT NULL, reason TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO settings VALUES ('radius','5'),('priorCount','20'),('country','NP'),('currency','NPR'),('language','en'),('sandbox','1'),('announcement','');
