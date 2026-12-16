import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { get, run, all, setting, transaction } from './db.js';
import { digest, randomToken, passwordHash, verifyPassword, verifyTotp, validPassword } from './auth.js';
import { categories, areas, distance, rank, openNow } from './discovery.js';
import { provinces } from './nepal.js';
import { districtAt, nepalDistricts, nationwidePlaces } from './nepal-map.js';
import { availableSlots, createPayment, receiveSandboxWebhook, sandboxEnabled, simulate } from './payments.js';
import { routedJourney } from './trip-routing.js';
import { fashionAddresses } from './fashion-catalog.js';
import { bankingDirectory, bankingLocalities, withBankingLocalities } from './banking-catalog.js';

const activeCategories = () => {
  const configured = JSON.parse(setting('categories') || 'null') || categories;
  return [...configured,...categories.filter(([key]) => ['health','banking'].includes(key) &&
    !configured.some(([configuredKey]) => configuredKey === key))];
};
const activeAreas = () => [...new Map([...areas,...(JSON.parse(setting('areas') || '[]') || [])]
  .map(area => [area.label.toLowerCase(),area])).values()];
const sixHours = 6 * 60 * 60 * 1000;
const production = process.env.NODE_ENV === 'production';
const secureCookies = production || process.env.ROAMLY_SECURE_COOKIES === '1';
const configuredOrigin = process.env.ROAMLY_ORIGIN;
if (production && (!configuredOrigin || !URL.canParse(configuredOrigin) ||
    new URL(configuredOrigin).protocol !== 'https:' || new URL(configuredOrigin).origin !== configuredOrigin)) {
  throw new Error('Production requires ROAMLY_ORIGIN set to the public HTTPS origin, without a trailing slash.');
}
const sessionCookie = secureCookies ? '__Host-roamly' : 'roamly';
const sessionPattern = new RegExp('(?:^|;\\s*)' + sessionCookie + '=([a-f0-9]{64})(?:;|$)');
const routes = [];
const route = (method, pattern, action) => routes.push({ method, pattern: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[0-9]+)') + '$'), action });
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const str = (value, max = 200) => typeof value === 'string' ? value.trim().slice(0, max) : '';
function number(value, min, max) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) fail(400,'Check the numeric fields.');
  const result = Number(value);
  if (!Number.isFinite(result) || result < min || result > max) {
    fail(400, 'Check the numeric fields.');
  }
  return result;
}
function integer(value, min, max) {
  const result = number(value, min, max);
  if (!Number.isInteger(result)) fail(400, 'Enter a whole number.');
  return result;
}
function httpsLink(value) {
  const link = str(value, 1500);
  if (!link) return '';
  try {
    const url = new URL(link);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {}
  fail(400, 'Use an HTTPS link.');
}
const publicUser = user => user && ({ id: user.id, name: user.name, email: user.email, role: user.role, verified_at: user.verified_at });
function session(req) {
  const token = req.headers.cookie?.match(sessionPattern)?.[1];
  return token && get(`SELECT u.*, s.token session_token FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token=? AND s.expires>? AND u.status='active'`, digest(token), Date.now());
}
function cookie(ctx, userId) {
  const token = randomToken();
  run('DELETE FROM sessions WHERE expires<?', Date.now());
  if (ctx.user) run('DELETE FROM sessions WHERE token=?', ctx.user.session_token);
  if (userId) run('INSERT INTO sessions VALUES (?,?,?)', digest(token), userId, Date.now() + sixHours);
  ctx.res.setHeader('Set-Cookie', sessionCookie + '=' + (userId ? token : '') + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' +
    (userId ? sixHours / 1000 : 0) + (secureCookies ? '; Secure' : ''));
}
function signed(ctx) {
  if (!ctx.user) fail(401, 'Sign in to continue.');
  return ctx.user;
}
function access(ctx, ...roles) {
  const user = signed(ctx);
  if (!roles.includes(user.role)) fail(403, 'You do not have access to this area.');
  return user;
}
function admin(ctx, ...staff) {
  return access(ctx, 'admin', ...staff);
}
function owner(ctx, businessId, ownerOnly = false, placeId = null) {
  const user = signed(ctx);
  const membership = get('SELECT role,place_id FROM members WHERE business_id=? AND user_id=?', businessId, user.id);
  if (!membership || (ownerOnly && membership.role !== 'owner') || (membership.place_id && membership.place_id !== placeId)) {
    fail(403, 'You do not manage this business or listing.');
  }
  return membership;
}
function managed(ctx, id) {
  const place = get('SELECT * FROM places WHERE id=?', id);
  if (!place?.business_id) fail(404, 'Business listing not found.');
  owner(ctx, place.business_id, false, place.id);
  return place;
}
function record(actor, action, target, reason) {
  run('INSERT INTO audit (actor,action,target,reason) VALUES (?,?,?,?)', actor, action, String(target), reason);
}
function sensitive(ctx) {
  const actor = admin(ctx);
  throttle(ctx, 'admin-confirm', 15, 300);
  if (!verifyTotp(actor.totp, str(ctx.body.code))) fail(403, 'Confirm with a current authenticator code.');
  return actor;
}
function reason(ctx) {
  const value = str(ctx.body.reason, 1000);
  if (value.length < 3) fail(400, 'Enter a reason for this decision.');
  return value;
}
function notify(userId, message) {
  if (userId) run('INSERT INTO notifications (user_id,message) VALUES (?,?)', userId, message);
}
const statsSql = `SELECT p.*, p.seed_count+coalesce(r.total,0) review_count,
 CASE WHEN p.seed_count+coalesce(r.total,0)>0 THEN (p.seed_count*p.seed_rating+coalesce(r.points,0))/(p.seed_count+coalesce(r.total,0)) ELSE 0 END rating,
 coalesce(r.recent,0) recent FROM places p LEFT JOIN (SELECT place_id,count(*) total,sum(stars) points,
 sum(created>=datetime('now','-90 days')) recent FROM reviews WHERE state='visible' GROUP BY place_id) r ON r.place_id=p.id`;
const published = id => get(statsSql + " WHERE p.id=? AND p.state='published'", id) || fail(404, 'This place is unavailable.');
const tripRouters = {
  driving:process.env.ROAMLY_ROUTER_DRIVING,
  walking:process.env.ROAMLY_ROUTER_WALKING,
  bicycling:process.env.ROAMLY_ROUTER_CYCLING
};
function views(place, user) {
  const reviews = all(`SELECT r.id,r.user_id,r.stars,r.body,r.photo,r.reply,r.created,u.name,
    EXISTS(SELECT 1 FROM bookings b JOIN slots s ON s.id=b.slot_id
      WHERE b.user_id=r.user_id AND s.place_id=r.place_id AND b.state='completed') verified
    FROM reviews r JOIN users u ON u.id=r.user_id WHERE r.place_id=? AND r.state='visible' ORDER BY r.created DESC`, place.id);
  return { ...place, open: openNow(place), reviews, slots: place.bookable ? availableSlots(place.id) : [],
    saved: !!(user && get('SELECT 1 FROM saved WHERE user_id=? AND place_id=?', user.id, place.id)) };
}
function listing(value) {
  const name = str(value.name);
  const category = str(value.category);
  const city = str(value.city);
  const address = str(value.address);
  if (!name || !city || !address || !activeCategories().some(item => item[0] === category)) fail(400, 'Name, category, city and address are required.');
  const hours = key => {
    const time = str(value[key]);
    if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) fail(400, 'Enter opening hours as HH:MM.');
    return time;
  };
  return {
    name, category, city, address, lat: number(value.lat, -90, 90), lon: number(value.lon, -180, 180),
    description: str(value.description, 3000), photo: /^\/images\/[a-z0-9-]+\.webp$/.test(value.photo || '') ? value.photo : httpsLink(value.photo), phone: str(value.phone, 40).replace(/[^+0-9() -]/g, ''),
    website: httpsLink(value.website), price: integer(value.price ?? 0, 0, 10000000),
    opens: hours('opens'), closes: hours('closes'), amenities: str(value.amenities, 500),
    bookable: value.bookable ? 1 : 0, offer: str(value.offer, 500)
  };
}
const listingFields = ['name','category','city','address','lat','lon','description','photo','phone','website','price','opens','closes','amenities','bookable','offer'];
function duplicate(data, id = 0) {
  return all("SELECT id,lat,lon FROM places WHERE lower(name)=lower(?) AND id<>? AND state IN ('published','review')", data.name, id)
    .find(place => distance(data.lat, data.lon, place) < 0.25);
}
function insertPlace(data, userId, businessId, state) {
  return run(`INSERT INTO places (creator,business_id,state,${listingFields.join(',')})
    VALUES (?,?,?,${listingFields.map(() => '?').join(',')})`,
  userId, businessId, state, ...listingFields.map(key => data[key])).lastInsertRowid;
}
function enqueue(kind, userId, target, detail) {
  if (get("SELECT id FROM queue WHERE kind=? AND user_id=? AND target IS ? AND state='pending'", kind, userId, target)) {
    fail(409, 'You already have an open request for this item.');
  }
  return run('INSERT INTO queue (kind,user_id,target,detail) VALUES (?,?,?,?)', kind, userId, target, detail).lastInsertRowid;
}

const attempts = new Map();
function throttle(ctx, key, max, seconds) {
  const now = Date.now();
  const id = key + ':' + ctx.req.socket.remoteAddress;
  if (attempts.size > 1000) for (const [attemptId, value] of attempts) if (value.until < now) attempts.delete(attemptId);
  const value = attempts.get(id);
  if (!value || value.until < now) attempts.set(id, { count: 1, until: now + seconds * 1000 });
  else if (++value.count > max) fail(429, 'Too many requests. Try again shortly.');
}

route('GET','/api/session', ({user}) => ({
  user: publicUser(user) || null, sandbox: sandboxEnabled(), categories:activeCategories(), areas:activeAreas(), provinces, districts:nepalDistricts,
  routeModes:Object.keys(tripRouters).filter(mode => tripRouters[mode]),
  help:setting('help'), onboarding:setting('onboarding'),
  featured:{ name:setting('featuredName'),category:setting('featuredCategory') },
  radius: Number(setting('radius')), announcement: setting('announcement'),
  business: !!(user && get('SELECT 1 FROM members WHERE user_id=?', user.id))
}));
route('POST','/api/register', ctx => {
  throttle(ctx, 'register', 10, 600);
  const email = str(ctx.body.email).toLowerCase();
  const name = str(ctx.body.name, 120);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !validPassword(ctx.body.password)) fail(400, 'Enter a name, valid email, and password of 12–200 characters.');
  if (get('SELECT id FROM users WHERE email=?', email)) fail(409, 'This email is already registered.');
  const { lastInsertRowid } = run('INSERT INTO users (name,email,password) VALUES (?,?,?)', name, email, passwordHash(ctx.body.password));
  cookie(ctx, lastInsertRowid);
  return { ok: true };
});
const dummyPassword = passwordHash(randomToken());
route('POST','/api/login', ctx => {
  throttle(ctx, 'login', 30, 300);
  const user = get('SELECT * FROM users WHERE email=?', str(ctx.body.email).toLowerCase());
  const password = typeof ctx.body.password === 'string' ? ctx.body.password.slice(0, 201) : '';
  const passwordOk = verifyPassword(password, user?.password || dummyPassword);
  if (!user || !passwordOk || user.status !== 'active') fail(401, 'Email or password is incorrect, or the account is suspended.');
  if (user.role === 'admin' && !verifyTotp(user.totp, str(ctx.body.code))) fail(401, 'Enter your current authenticator code.');
  cookie(ctx, user.id);
  return { ok: true };
});
route('POST','/api/logout', ctx => { cookie(ctx); return { ok: true }; });
route('GET','/api/discover', ctx => {
  const preview = ctx.url.searchParams.get('preview') === '1';
  if (preview) admin(ctx);
  const options = {
    lat: number(ctx.url.searchParams.get('lat'), -90, 90), lon: number(ctx.url.searchParams.get('lon'), -180, 180),
    radius: number(ctx.url.searchParams.get('radius') ?? setting('radius'), 1, 100),
    category: str(ctx.url.searchParams.get('category')), query: str(ctx.url.searchParams.get('q'), 120),
    open: ctx.url.searchParams.get('open') === '1',
    priorCount: preview ? integer(ctx.url.searchParams.get('prior') ?? setting('priorCount'),1,100) : Number(setting('priorCount'))
  };
  const atmsOnly = options.category === 'banking' && ctx.url.searchParams.get('service') === 'atm';
  const response = rank(all(statsSql + " WHERE p.state='published'" +
    (atmsOnly ? " AND p.category='banking' AND p.description IN ('Mapped as ATM in OpenStreetMap.','ATM location published by the bank.')" : '')),options);
  if (preview) return response;
  run("INSERT INTO activity (kind,city,query,results) VALUES ('search',?,?,?)", str(ctx.url.searchParams.get('area'), 80),
    options.query || options.category, response.top.length + response.rest.length);
  return { ...response,district:districtAt(options.lat,options.lon)?.district || null };
});
route('GET','/api/nepal', ctx => {
  const category = str(ctx.url.searchParams.get('category'),40);
  const places = nationwidePlaces(all(statsSql + " WHERE p.state='published' AND p.sponsored=0"),{
    province:str(ctx.url.searchParams.get('province'),40),
    district:str(ctx.url.searchParams.get('district'),70),
    category,
    query:str(ctx.url.searchParams.get('q'),120)
  });
  return category === 'banking' ? withBankingLocalities(places) : places;
});
route('GET','/api/fashion-addresses', ctx => fashionAddresses(str(ctx.url.searchParams.get('district'),70)));
route('GET','/api/banking-directory', ctx => bankingDirectory(str(ctx.url.searchParams.get('district'),70)));
route('GET','/api/banking-localities', ctx => bankingLocalities(str(ctx.url.searchParams.get('district'),70)));
function nearbyResults(places, category) {
  const sorted = places.sort((a,b) => a.km - b.km || a.id - b.id);
  const healthcareSources = new Set(sorted.filter(place => place.category === 'health' && place.osm_source).map(place => place.osm_source));
  const seen = new Set();
  const unique = sorted.filter(place => {
    const source = place.osm_source;
    if (place.category === 'essentials' && healthcareSources.has(source)) return false;
    if (source && seen.has(source)) return false;
    if (source) seen.add(source);
    return true;
  });
  const groups = [...Map.groupBy(unique,place => place.category).values()];
  const visible = category ? unique.slice(0,40) : groups.flatMap(group => group.slice(0,4));
  return {total:unique.length,places:visible.sort((a,b) => a.km - b.km)};
}
route('GET','/api/trails/nearby', ctx => {
  const lat = number(ctx.url.searchParams.get('lat'),-90,90);
  const lon = number(ctx.url.searchParams.get('lon'),-180,180);
  const radius = number(ctx.url.searchParams.get('radius') ?? 5,1,25);
  const category = str(ctx.url.searchParams.get('category'),36);
  const latDelta = radius / 110;
  const lonDelta = Math.min(180,radius / (110 * Math.max(0.001,Math.cos((Math.abs(lat) + latDelta) * Math.PI / 180))));
  const places = all(statsSql + ` WHERE p.state='published' AND p.demo=0 AND p.district_guide=0
    AND p.lat BETWEEN ? AND ? AND (abs(p.lon-?)<=? OR abs(p.lon-?)>=360-?)
    AND (?='' OR p.category=?)`,lat-latDelta,lat+latDelta,lon,lonDelta,lon,lonDelta,category,category)
    .map(place => ({...place,km:distance(lat,lon,place)})).filter(place => place.km <= radius);
  return nearbyResults(places,category);
});
route('POST','/api/trails/corridor', ctx => {
  throttle(ctx,'trail-corridor',40,60);
  const { path } = ctx.body;
  const category = str(ctx.body.category,36);
  if (!Array.isArray(path) || path.length < 2 || path.length > 6000) fail(400,'Choose a mapped route.');
  const points = path.map(point => ({lat:number(point?.lat,26,31),lon:number(point?.lon,79,89)}));
  const radius = 2;
  const latitudes = points.map(point => point.lat);
  const longitudes = points.map(point => point.lon);
  const east = 111.2 * Math.cos(points[0].lat * Math.PI / 180);
  const north = 111.2;
  const segments = points.slice(1).map((end,i) => {
    const start = points[i];
    const x = (end.lon - start.lon) * east, y = (end.lat - start.lat) * north;
    return {start,x,y,squared:x*x+y*y,minX:Math.min(0,x)-radius,maxX:Math.max(0,x)+radius,
      minY:Math.min(0,y)-radius,maxY:Math.max(0,y)+radius};
  });
  if (segments.reduce((sum,segment) => sum + Math.sqrt(segment.squared),0) > 5000) fail(400,'The mapped route is too long.');
  const bandFor = lat => Math.floor(lat / 0.04);
  const segmentsByBand = new Map();
  for (const segment of segments) {
    const low = bandFor(segment.start.lat + segment.minY / north);
    const high = bandFor(segment.start.lat + segment.maxY / north);
    for (let band=low;band<=high;band++) {
      if (!segmentsByBand.has(band)) segmentsByBand.set(band,[]);
      segmentsByBand.get(band).push(segment);
    }
  }
  const places = all(statsSql + ` WHERE p.state='published' AND p.demo=0 AND p.district_guide=0
    AND p.lat BETWEEN ? AND ? AND p.lon BETWEEN ? AND ? AND (?='' OR p.category=?)`,
    Math.min(...latitudes)-0.02,Math.max(...latitudes)+0.02,Math.min(...longitudes)-0.023,Math.max(...longitudes)+0.023,category,category);
  const nearby = [];
  for (const place of places) {
    let best = radius * radius;
    let match = false;
    for (const {start,x,y,squared,minX,maxX,minY,maxY} of segmentsByBand.get(bandFor(place.lat)) || []) {
      const px = (place.lon - start.lon)*east, py = (place.lat - start.lat)*north;
      if (px < minX || px > maxX || py < minY || py > maxY) continue;
      const along = squared ? Math.max(0,Math.min(1,(px*x+py*y)/squared)) : 0;
      const offset = (px-along*x)**2+(py-along*y)**2;
      if (offset <= best) {
        best = offset;
        match = true;
      }
    }
    if (match) nearby.push({...place,km:Math.sqrt(best)});
  }
  return nearbyResults(nearby,category);
});
route('POST','/api/trip/stops', ctx => {
  const { ids } = ctx.body;
  if (!Array.isArray(ids) || ids.length > 25 || !ids.every(id => Number.isSafeInteger(id) && id > 0)) {
    fail(400,'Choose up to 25 places.');
  }
  return ids.map(id => get(`SELECT id,name,city,lat,lon,category,district,photo,demo,district_guide FROM places WHERE state='published' AND id=
    coalesce((SELECT destination FROM listing_aliases WHERE source=?),?)`,id,id) || null);
});
route('POST','/api/trip/route', async ctx => {
  throttle(ctx,'trip-route',30,60);
  const { mode,points } = ctx.body;
  if (!Object.hasOwn(tripRouters,mode) || !Array.isArray(points) || points.length < 2 || points.length > 27) {
    fail(400,'Choose a valid travel mode and itinerary.');
  }
  const routePoints = points.map(point => ({
    lat:number(point?.lat,-90,90),lon:number(point?.lon,-180,180)
  }));
  return await routedJourney(tripRouters[mode],routePoints,ctx.body.geometry === true,ctx.body.alternatives === true) ??
    {legs:null,path:null};
});
route('GET','/api/places/:id', ctx => {
  const alias = get('SELECT destination FROM listing_aliases WHERE source=?',ctx.ids.id);
  if (alias) return { redirect:alias.destination };
  const place = published(ctx.ids.id);
  run("INSERT INTO activity (kind,place_id,city) VALUES ('view',?,?)", place.id, place.city);
  return views(place, ctx.user);
});
route('POST','/api/places/:id/activity', ctx => {
  const place = published(ctx.ids.id);
  const kind = str(ctx.body.kind);
  if (!['directions','contact'].includes(kind)) fail(400, 'Unknown action.');
  run('INSERT INTO activity (kind,place_id,city) VALUES (?,?,?)', kind, place.id, place.city);
  return { ok: true };
});
route('GET','/api/saved', ctx => all(statsSql + ` JOIN saved s ON s.place_id=p.id WHERE p.state='published' AND s.user_id=? ORDER BY p.name`, signed(ctx).id));
route('POST','/api/places/:id/save', ctx => {
  const user = signed(ctx);
  const place = published(ctx.ids.id);
  const saved = ctx.body.saved === true;
  if (saved) {
    const change = run('INSERT OR IGNORE INTO saved VALUES (?,?)', user.id, place.id);
    if (change.changes) run("INSERT INTO activity (kind,place_id,city) VALUES ('save',?,?)", place.id, place.city);
  } else run('DELETE FROM saved WHERE user_id=? AND place_id=?', user.id, place.id);
  return { saved };
});
route('POST','/api/places/:id/review', ctx => {
  throttle(ctx, 'review', 30, 600);
  const user = signed(ctx);
  const place = published(ctx.ids.id);
  const stars = integer(ctx.body.stars, 1, 5);
  const body = str(ctx.body.body, 2500);
  if (body.length < 5) fail(400, 'Write at least five characters.');
  const photo = httpsLink(ctx.body.photo);
  const previous = get('SELECT state FROM reviews WHERE place_id=? AND user_id=?', place.id, user.id);
  if (previous?.state === 'hidden') fail(409, 'This review is moderated. Contact support to appeal.');
  run(`INSERT INTO reviews (place_id,user_id,stars,body,photo) VALUES (?,?,?,?,?)
    ON CONFLICT(place_id,user_id) DO UPDATE SET stars=excluded.stars,body=excluded.body,photo=excluded.photo,state='visible',updated=CURRENT_TIMESTAMP`,
  place.id, user.id, stars, body, photo);
  if (place.business_id) for (const member of all('SELECT user_id FROM members WHERE business_id=? AND (place_id IS NULL OR place_id=?)',place.business_id,place.id)) {
    notify(member.user_id, 'New or updated review for ' + place.name + '.');
  }
  return { ok: true };
});
route('DELETE','/api/places/:id/review', ctx => {
  run("UPDATE reviews SET state='deleted' WHERE state='visible' AND place_id=? AND user_id=?", ctx.ids.id, signed(ctx).id);
  return { ok: true };
});
route('POST','/api/report', ctx => {
  const user = signed(ctx);
  throttle(ctx, 'report', 20, 600);
  const target = integer(ctx.body.target, 1, Number.MAX_SAFE_INTEGER);
  const kind = str(ctx.body.kind);
  if (kind === 'listing-report') published(target);
  else if (kind !== 'review-report' || !get("SELECT r.id FROM reviews r JOIN places p ON p.id=r.place_id WHERE r.id=? AND r.state='visible' AND p.state='published'", target)) fail(404, 'Report target not found.');
  const detail = reason(ctx);
  return { id: enqueue(kind, user.id, target, detail) };
});
route('POST','/api/reviews/:id/appeal', ctx => {
  const user = signed(ctx);
  if (!get("SELECT id FROM reviews WHERE id=? AND user_id=? AND state='hidden'",ctx.ids.id,user.id)) {
    fail(404,'Moderated review not found.');
  }
  return { id:enqueue('review-appeal',user.id,ctx.ids.id,reason(ctx)) };
});
route('POST','/api/suggest', ctx => {
  const user = signed(ctx);
  throttle(ctx, 'suggest', 10, 600);
  const data = listing(ctx.body);
  if (!['visit','nature','activities','night','stay','cafe','food','essentials','health','fashion','shops','banking'].includes(data.category)) fail(400, 'Choose a supported category for the place suggestion.');
  if (duplicate(data)) fail(409, 'A nearby listing already has this name.');
  return transaction(() => {
    const id = insertPlace({ ...data, bookable: 0 }, user.id, null, 'review');
    enqueue('listing', user.id, id, 'Public place suggestion');
    return { id };
  });
});
route('POST','/api/application', ctx => {
  const user = signed(ctx);
  const name = str(ctx.body.name);
  if (!name) fail(400, 'Enter your business name.');
  return { id: enqueue('business', user.id, null, name) };
});
route('POST','/api/places/:id/claim', ctx => {
  const user = signed(ctx);
  const place = published(ctx.ids.id);
  if (place.editorial_rank) fail(409,'This is a public destination guide entry.');
  if (place.business_id) fail(409, 'This listing already has a verified business.');
  if (['visit','nature'].includes(place.category)) fail(400, 'Public attractions use the suggestion workflow.');
  const businessId = integer(ctx.body.business, 1, Number.MAX_SAFE_INTEGER);
  owner(ctx, businessId, true);
  return { id: enqueue('claim', user.id, place.id, JSON.stringify({ businessId, evidence: reason(ctx) })) };
});
route('POST','/api/support', ctx => ({ id: enqueue('support', signed(ctx).id, null, reason(ctx)) }));
route('GET','/api/profile', ctx => {
  const user = signed(ctx);
  return {
    details:{ name:user.name,email:user.email,role:user.role,status:user.status,created:user.created,
      verified_at:user.verified_at,phone:user.phone,hometown:user.hometown,bio:user.bio,
      favoriteCategory:user.favorite_category,panLast4:user.pan_last4 },
    savedCount:get('SELECT count(*) count FROM saved s JOIN places p ON p.id=s.place_id WHERE s.user_id=? AND p.state=\'published\'',user.id).count,
    recentReviews:all(`SELECT r.stars,r.body,r.updated,p.id place_id,p.name FROM reviews r JOIN places p ON p.id=r.place_id
      WHERE r.user_id=? AND r.state='visible' AND p.state='published' ORDER BY r.updated DESC,r.id DESC LIMIT 5`,user.id),
    notifications: all('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 50', user.id),
    requests: all('SELECT * FROM queue WHERE user_id=? ORDER BY id DESC LIMIT 50', user.id),
    moderatedReviews: all("SELECT r.id,p.name,r.body FROM reviews r JOIN places p ON p.id=r.place_id WHERE r.user_id=? AND r.state='hidden'",user.id),
    bookings: all(`SELECT b.*,p.name,s.starts,pay.id payment_id FROM bookings b JOIN slots s ON s.id=b.slot_id
      JOIN places p ON p.id=s.place_id JOIN payments pay ON pay.booking_id=b.id WHERE b.user_id=? ORDER BY b.id DESC`, user.id)
  };
});
route('PUT','/api/profile', ctx => {
  const user = signed(ctx);
  const name = str(ctx.body.name,120);
  const phone = str(ctx.body.phone,35);
  const hometown = str(ctx.body.hometown,100);
  const bio = str(ctx.body.bio,500);
  const favorite = str(ctx.body.favoriteCategory,36);
  if (!name) fail(400,'Enter your name.');
  if (phone && (!/^\+?[0-9 ()-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g,'')))) {
    fail(400,'Enter a valid phone number.');
  }
  if (favorite && !activeCategories().some(([key]) => key === favorite)) fail(400,'Choose an available travel interest.');
  run('UPDATE users SET name=?,phone=?,hometown=?,bio=?,favorite_category=? WHERE id=?',name,phone,hometown,bio,favorite,user.id);
  return { ok:true };
});
route('PUT','/api/profile/pan', ctx => {
  const user = signed(ctx);
  const { last4 } = ctx.body;
  if (typeof last4 !== 'string' || (last4 !== '' && !/^\d{4}$/.test(last4))) fail(400,'Enter the last four digits of your PAN.');
  run('UPDATE users SET pan_last4=? WHERE id=?',last4,user.id);
  return { ok:true };
});
route('GET','/api/business', ctx => {
  const user = signed(ctx);
  const businesses = all('SELECT b.*,m.role,m.place_id FROM businesses b JOIN members m ON m.business_id=b.id WHERE m.user_id=?', user.id);
  if (!businesses.length) fail(403, 'Business access requires approval.');
  return businesses.map(business => ({
    ...business,
    team: business.role === 'owner' ? all(`SELECT u.id,u.name,u.email,m.role,p.name listing FROM members m
      JOIN users u ON u.id=m.user_id LEFT JOIN places p ON p.id=m.place_id WHERE m.business_id=?`, business.id) : [],
    payments: business.role === 'owner' ? all('SELECT id,kind,state,amount,currency,created,platform_fee,discount FROM payments WHERE business_id=? ORDER BY id DESC', business.id) : [],
    places: all(statsSql + ' WHERE p.business_id=? AND (? IS NULL OR p.id=?) ORDER BY p.updated DESC',
      business.id,business.place_id,business.place_id).map(place => ({
      ...views(place, user),
      analytics: all('SELECT kind,count(*) total FROM activity WHERE place_id=? GROUP BY kind', place.id),
      ratingTrend: all(`SELECT strftime('%Y-%m',created) month,count(*) total,avg(stars) average
        FROM reviews WHERE place_id=? AND state='visible' GROUP BY month ORDER BY month DESC LIMIT 12`,place.id),
      bookings: all(`SELECT b.id,b.state,b.amount,s.starts,u.name FROM bookings b JOIN slots s ON s.id=b.slot_id
        JOIN users u ON u.id=b.user_id WHERE s.place_id=? ORDER BY s.starts DESC`, place.id)
    }))
  }));
});
route('POST','/api/business/:id/place', ctx => {
  owner(ctx, ctx.ids.id);
  const data = listing(ctx.body);
  return transaction(() => {
    const id = insertPlace(data, ctx.user.id, ctx.ids.id, 'draft');
    return { id, duplicate: !!duplicate(data, id) };
  });
});
route('PUT','/api/business/place/:id', ctx => {
  const place = managed(ctx, ctx.ids.id);
  if (!['draft','changes'].includes(place.state)) fail(409, 'This listing is locked. Start an edit draft to revise a published listing.');
  const data = listing(ctx.body);
  run(`UPDATE places SET ${listingFields.map(key => key + '=?').join(',')},updated=CURRENT_TIMESTAMP WHERE id=?`,
    ...listingFields.map(key => data[key]), place.id);
  return { id: place.id, duplicate: !!duplicate(data, place.id) };
});
route('POST','/api/business/place/:id/edit', ctx => {
  const place = managed(ctx, ctx.ids.id);
  if (place.state !== 'published') fail(409, 'Only published listings can be opened for editing.');
  run("UPDATE places SET state='draft',updated=CURRENT_TIMESTAMP WHERE id=?", place.id);
  return { ok: true };
});
route('POST','/api/business/place/:id/submit', ctx => {
  const place = managed(ctx, ctx.ids.id);
  if (!['draft','changes'].includes(place.state)) fail(409, 'This listing cannot be submitted.');
  if (!place.description) fail(400, 'Add a description before sending for review.');
  if (duplicate(place, place.id)) fail(409, 'A nearby listing already has this name. Claim it or contact support.');
  transaction(() => {
    enqueue('listing', ctx.user.id, place.id, 'Business listing submission');
    run("UPDATE places SET state='review',updated=CURRENT_TIMESTAMP WHERE id=?", place.id);
  });
  return { ok: true };
});
route('POST','/api/business/place/:id/slot', ctx => {
  const place = managed(ctx, ctx.ids.id);
  if (!place.bookable) fail(400, 'Enable booking for this listing first.');
  const starts = new Date(str(ctx.body.starts));
  if (!Number.isFinite(+starts) || +starts <= Date.now()) fail(400, 'Choose a future time.');
  const capacity = integer(ctx.body.capacity, 1, 500);
  return transaction(() => {
    const existing = get('SELECT id FROM slots WHERE place_id=? AND starts=?', place.id, starts.toISOString());
    if (existing) {
      const held = get(`SELECT count(*) c FROM bookings WHERE slot_id=? AND
        (state IN ('confirmed','completed') OR (state='pending' AND expires>?))`, existing.id, Date.now()).c;
      if (capacity < held) fail(409, 'Capacity cannot be lower than existing reservations.');
    }
    run(`INSERT INTO slots (place_id,starts,capacity) VALUES (?,?,?)
      ON CONFLICT(place_id,starts) DO UPDATE SET capacity=excluded.capacity`, place.id, starts.toISOString(), capacity);
    return { ok: true };
  });
});
route('POST','/api/business/review/:id/reply', ctx => {
  const review = get("SELECT * FROM reviews WHERE id=? AND state='visible'", ctx.ids.id);
  if (!review) fail(404, 'Review not found.');
  const place = managed(ctx, review.place_id);
  run('UPDATE reviews SET reply=? WHERE id=?', reason(ctx), review.id);
  notify(review.user_id, place.name + ' replied to your review.');
  return { ok: true };
});
route('POST','/api/business/:id/staff', ctx => {
  owner(ctx, ctx.ids.id, true);
  const person = get("SELECT id FROM users WHERE email=? AND status='active' AND role='traveler'", str(ctx.body.email));
  if (!person) fail(404, 'Staff member must already have an active traveler account.');
  if (ctx.body.remove) run("DELETE FROM members WHERE business_id=? AND user_id=? AND role='staff'", ctx.ids.id, person.id);
  else {
    const placeId = ctx.body.place ? integer(ctx.body.place, 1, Number.MAX_SAFE_INTEGER) : null;
    if (placeId && !get('SELECT id FROM places WHERE id=? AND business_id=?',placeId,ctx.ids.id)) fail(400,'Choose a listing in this business.');
    run(`INSERT INTO members (business_id,user_id,role,place_id) VALUES (?,?,'staff',?)
      ON CONFLICT(business_id,user_id) DO UPDATE SET place_id=excluded.place_id WHERE members.role='staff'`,ctx.ids.id,person.id,placeId);
  }
  record(ctx.user.id, ctx.body.remove ? 'staff.remove' : 'staff.add', ctx.ids.id + ':' + person.id, 'Owner changed team access');
  notify(person.id, ctx.body.remove ? 'Your business access was removed.' : 'You were added to a business team.');
  return { ok: true };
});
route('POST','/api/business/:id/payment', ctx => {
  owner(ctx, ctx.ids.id, true);
  return createPayment({ userId: ctx.user.id, businessId: ctx.ids.id, plan: str(ctx.body.plan) }, fail);
});
route('POST','/api/book', ctx => createPayment({
  userId: signed(ctx).id, slotId: integer(ctx.body.slot, 1, Number.MAX_SAFE_INTEGER), coupon:str(ctx.body.coupon,32)
}, fail));
route('GET','/api/payment/:id', ctx => {
  const user = signed(ctx);
  const payment = get('SELECT id,user_id,kind,amount,currency,state,provider,created,discount,platform_fee FROM payments WHERE id=?', ctx.ids.id);
  if (!payment || payment.user_id !== user.id) fail(404, 'Payment not found.');
  return payment;
});
route('POST','/api/payment/:id/simulate', ctx => {
  const user = signed(ctx);
  const payment = get('SELECT * FROM payments WHERE id=? AND user_id=?', ctx.ids.id, user.id);
  if (!payment) fail(404, 'Payment not found.');
  return simulate(payment, str(ctx.body.outcome), fail);
});
route('POST','/api/payments/webhooks/local-sandbox', ctx => {
  throttle(ctx,'sandbox-webhook',120,60);
  return receiveSandboxWebhook(str(ctx.body.reference,64),str(ctx.body.outcome,20),ctx.req.headers['x-roamly-signature'],fail);
});
route('POST','/api/bookings/:id/status', ctx => {
  const user = signed(ctx);
  const booking = get('SELECT b.*,s.place_id,s.starts,p.business_id,p.name FROM bookings b JOIN slots s ON s.id=b.slot_id JOIN places p ON p.id=s.place_id WHERE b.id=?', ctx.ids.id);
  if (!booking) fail(404, 'Booking not found.');
  const state = str(ctx.body.state);
  if (booking.user_id !== user.id) {
    const manager = get(`SELECT 1 FROM members WHERE business_id=? AND user_id=? AND (place_id IS NULL OR place_id=?)`,
      booking.business_id,user.id,booking.place_id);
    if (!manager) fail(404,'Booking not found.');
  } else if (state === 'completed') owner(ctx, booking.business_id, false, booking.place_id);
  if (state === 'canceled' && booking.state === 'confirmed') {
    transaction(() => {
      run("UPDATE bookings SET state='canceled' WHERE id=?", booking.id);
      enqueue('refund', booking.user_id, booking.id, 'Booking cancellation for ' + booking.name);
    });
  } else if (state === 'completed' && booking.state === 'confirmed') {
    if (booking.starts > new Date().toISOString()) fail(409,'This reservation has not started yet.');
    run("UPDATE bookings SET state='completed' WHERE id=?", booking.id);
  } else fail(409, 'This booking cannot change to that status.');
  notify(booking.user_id, 'Booking for ' + booking.name + ' is ' + state + '.');
  if (booking.business_id) for (const member of all(`SELECT user_id FROM members WHERE business_id=? AND user_id<>?
    AND (place_id IS NULL OR place_id=?)`,booking.business_id,booking.user_id,booking.place_id)) {
    notify(member.user_id, 'Booking for ' + booking.name + ' is ' + state + '.');
  }
  return { ok: true };
});

const queuePermissions = {
  admin: ['listing','claim','business','review-report','review-appeal','listing-report','support','refund'],
  moderator: ['listing','review-report','review-appeal','listing-report'],
  support: ['support'],
  finance: ['refund']
};
route('GET','/api/admin', ctx => {
  const user = admin(ctx, 'moderator','support','finance');
  const query = str(ctx.url.searchParams.get('q'),120);
  const city = str(ctx.url.searchParams.get('city'));
  const category = str(ctx.url.searchParams.get('category'));
  const since = str(ctx.url.searchParams.get('since'));
  const showAll = user.role === 'admin';
  const accountQuery = str(ctx.url.searchParams.get('accountQuery'),200);
  const accountStatus = str(ctx.url.searchParams.get('accountStatus'),20);
  const accountRole = str(ctx.url.searchParams.get('accountRole'),20);
  const filter = key => str(ctx.url.searchParams.get(key),120);
  const listingState = filter('listingState');
  const listingVerified = filter('listingVerified');
  const accountVerified = filter('accountVerified');
  const paymentId = filter('paymentId');
  const paymentState = filter('paymentState');
  const paymentKind = filter('paymentKind');
  const auditQuery = filter('auditQuery');
  const auditSince = filter('auditSince');
  const caseId = filter('caseId');
  const queue = all(`SELECT q.*,u.name actor FROM queue q LEFT JOIN users u ON u.id=q.user_id
    WHERE q.kind IN (${queuePermissions[user.role].map(() => '?').join(',')}) AND (?='' OR CAST(q.id AS TEXT)=?)
    ORDER BY q.state='pending' DESC,q.id DESC LIMIT 200`, ...queuePermissions[user.role],caseId,caseId);
  const finance = showAll || user.role === 'finance';
  const transactions = finance ? all(`SELECT id,kind,amount,currency,state,provider,booking_id,created,discount,platform_fee
    FROM payments WHERE created>=? AND (?='' OR CAST(id AS TEXT)=?) AND (?='' OR state=?) AND (?='' OR kind=?)
    ORDER BY id DESC LIMIT 200`, since,paymentId,paymentId,paymentState,paymentState,paymentKind,paymentKind) : [];
  return {
    role: user.role, queue, transactions,
    failedPayments: finance ? get("SELECT count(*) c FROM payments WHERE state='failed' AND created>=?",since).c : 0,
    migrations: showAll ? all('SELECT name FROM migrations ORDER BY name DESC').map(item => item.name) : [],
    listings: (showAll || user.role === 'moderator') ? all(`SELECT id,name,city,category,state,sponsored,description,address,price,photo,lat,lon,opens,closes,
      verified_at,demo,district_guide FROM places WHERE (?='' OR city=?) AND (?='' OR category=?) AND updated>=?
      AND (?='' OR instr(lower(name),lower(?))>0 OR CAST(id AS TEXT)=?)
      AND (?='' OR state=?) AND (?='' OR (verified_at IS NOT NULL)=CAST(? AS INTEGER))
      ORDER BY id DESC LIMIT 250`, city,city,category,category,since,query,query,query,
      listingState,listingState,listingVerified,listingVerified) : [],
    users: showAll ? all(`SELECT id,name,email,role,status,created,verified_at FROM users
      WHERE (?='' OR instr(lower(name),lower(?))>0 OR instr(lower(email),lower(?))>0 OR CAST(id AS TEXT)=?)
      AND (?='' OR status=?) AND (?='' OR role=?) AND (?='' OR (verified_at IS NOT NULL)=CAST(? AS INTEGER))
      ORDER BY id DESC LIMIT 200`,
    accountQuery,accountQuery,accountQuery,accountQuery,accountStatus,accountStatus,accountRole,accountRole,
    accountVerified,accountVerified) : [],
    audit: showAll ? all(`SELECT a.*,u.email FROM audit a JOIN users u ON u.id=a.actor WHERE a.created>=?
      AND (?='' OR instr(lower(u.email || ' ' || a.action || ' ' || a.target || ' ' || a.reason),lower(?))>0)
      ORDER BY a.id DESC LIMIT 300`,auditSince,auditQuery,auditQuery) : [],
    coverage: showAll ? all(`SELECT city,query,count(*) searches,sum(results=0) zero_results FROM activity
      WHERE kind='search' AND (?='' OR city=?) AND created>=? GROUP BY city,query ORDER BY zero_results DESC,searches DESC LIMIT 100`, city,city,since) : [],
    settings: showAll ? { ...Object.fromEntries(all('SELECT * FROM settings').map(item => [item.key,item.value])),
      categories:JSON.stringify(activeCategories()),areas:setting('areas') || '[]' } : {},
    metrics: showAll ? {
      users: get("SELECT count(*) c FROM users WHERE status='active'").c,
      places: get("SELECT count(*) c FROM places WHERE state='published' AND (?='' OR city=?) AND (?='' OR category=?) AND updated>=?",city,city,category,category,since).c,
      bookings: get(`SELECT count(*) c FROM bookings b JOIN slots s ON s.id=b.slot_id JOIN places p ON p.id=s.place_id
        WHERE b.state IN ('confirmed','completed') AND (?='' OR p.city=?) AND (?='' OR p.category=?) AND b.created>=?`,city,city,category,category,since).c,
      sandboxVolume: get("SELECT coalesce(sum(amount),0) c FROM payments WHERE state='succeeded' AND created>=?",since).c,
      sandboxFees: get("SELECT coalesce(sum(platform_fee),0) c FROM payments WHERE state='succeeded' AND created>=?",since).c,
      cities: get("SELECT count(DISTINCT city) c FROM places WHERE state='published' AND (?='' OR city=?) AND (?='' OR category=?) AND updated>=?",city,city,category,category,since).c
    } : {}
  };
});
route('POST','/api/admin/queue/:id', ctx => {
  const actor = admin(ctx,'moderator','support','finance');
  const item = get('SELECT * FROM queue WHERE id=?', ctx.ids.id);
  if (!item || !queuePermissions[actor.role].includes(item.kind)) fail(404, 'Queue item not found.');
  if (item.state !== 'pending') fail(409, 'This item already has a decision.');
  const decision = str(ctx.body.decision);
  if (!['approved','rejected','changes','dismissed'].includes(decision)) fail(400, 'Choose a decision.');
  const detail = reason(ctx);
  transaction(() => {
    if (item.kind === 'listing') {
      const target = get('SELECT * FROM places WHERE id=?', item.target);
      if (target?.state !== 'review') {
        if (!['rejected','dismissed'].includes(decision)) fail(409,'This listing is no longer awaiting review.');
      } else {
        if (decision === 'approved' && duplicate(target, target.id)) fail(409, 'A nearby listing already has this name.');
        const state = decision === 'approved' ? 'published' : decision === 'changes' ? 'changes' : 'suspended';
        run('UPDATE places SET state=?,reason=?,updated=CURRENT_TIMESTAMP WHERE id=?', state,detail,item.target);
      }
    }
    if (item.kind === 'business' && decision === 'approved') {
      const { lastInsertRowid } = run('INSERT INTO businesses (name) VALUES (?)', item.detail);
      run("INSERT INTO members (business_id,user_id,role) VALUES (?,?,'owner')",lastInsertRowid,item.user_id);
      notify(item.user_id,setting('businessApprovalMessage'));
    }
    if (item.kind === 'claim' && decision === 'approved') {
      const claim = JSON.parse(item.detail);
      const claimant = get(`SELECT 1 FROM members m JOIN users u ON u.id=m.user_id
        WHERE m.business_id=? AND m.user_id=? AND m.role='owner' AND m.place_id IS NULL AND u.status='active'`,
      claim.businessId,item.user_id);
      if (!claimant) fail(409,'The claimant no longer has active ownership of this business.');
      const changed = run(`UPDATE places SET business_id=? WHERE id=? AND business_id IS NULL AND state='published'
        AND category NOT IN ('visit','nature') AND editorial_rank=0`,claim.businessId,item.target);
      if (!changed.changes) fail(409, 'This listing is no longer eligible to be claimed.');
    }
    if (item.kind === 'review-report' && decision === 'approved') run("UPDATE reviews SET state='hidden' WHERE id=?",item.target);
    if (item.kind === 'review-appeal' && decision === 'approved') run("UPDATE reviews SET state='visible' WHERE id=? AND state='hidden'",item.target);
    if (item.kind === 'listing-report' && decision === 'approved') run("UPDATE places SET state='suspended',reason=? WHERE id=?",detail,item.target);
    if (item.kind === 'refund' && decision === 'approved') fail(400, 'Authorize the refund from the transaction record.');
    run('UPDATE queue SET state=?,reason=? WHERE id=?',decision,detail,item.id);
    record(actor.id,item.kind + '.' + decision,item.target || item.id,detail);
    notify(item.user_id,'Roamly decision: ' + item.kind + ' ' + decision + '. ' + detail);
    if (item.kind === 'review-report' && decision === 'approved') notify(get('SELECT user_id FROM reviews WHERE id=?',item.target)?.user_id,
      'Your review was moderated. ' + detail + ' You can appeal through support.');
  });
  return { ok: true };
});
route('GET','/api/admin/queue/:id/evidence', ctx => {
  const actor = admin(ctx,'moderator','support','finance');
  const item = get('SELECT * FROM queue WHERE id=?',ctx.ids.id);
  if (!item || !queuePermissions[actor.role].includes(item.kind)) fail(404,'Queue item not found.');
  if (['review-report','review-appeal'].includes(item.kind)) return get('SELECT stars,body,photo,reply,created,state FROM reviews WHERE id=?',item.target) || {};
  if (['listing','listing-report','claim'].includes(item.kind)) return get('SELECT name,description,address,city,photo,state FROM places WHERE id=?',item.target) || {};
  return { detail: item.detail };
});
route('POST','/api/admin/users/:id', ctx => {
  const actor = sensitive(ctx);
  const detail = reason(ctx);
  const target = get('SELECT * FROM users WHERE id=?',ctx.ids.id);
  if (!target || target.role === 'admin') fail(403,'The Super Admin cannot be changed here.');
  const role = str(ctx.body.role);
  const status = str(ctx.body.status);
  if (!['traveler','moderator','support','finance'].includes(role) || !['active','suspended'].includes(status)) fail(400,'Choose a valid role and status.');
  transaction(() => {
    run('UPDATE users SET role=?,status=? WHERE id=?',role,status,target.id);
    run('DELETE FROM sessions WHERE user_id=?',target.id);
    record(actor.id,'user.access',target.id,detail);
  });
  return { ok: true };
});
route('POST','/api/admin/users/:id/inspect', ctx => {
  const actor = admin(ctx);
  const detail = reason(ctx);
  const account = get('SELECT id,name,email,role,status,created FROM users WHERE id=?',ctx.ids.id);
  if (!account) fail(404,'Account not found.');
  record(actor.id,'support.inspect-user',account.id,detail);
  return {
    account, memberships: all('SELECT b.name,m.role FROM businesses b JOIN members m ON m.business_id=b.id WHERE m.user_id=?',account.id),
    requests: all('SELECT kind,state,created FROM queue WHERE user_id=? ORDER BY id DESC LIMIT 30',account.id)
  };
});
route('POST','/api/admin/users/:id/verification', ctx => {
  const actor = sensitive(ctx);
  const detail = reason(ctx);
  const { verified } = ctx.body;
  if (typeof verified !== 'boolean') fail(400,'Choose a verification status.');
  const target = get('SELECT id,role,status FROM users WHERE id=?',ctx.ids.id);
  if (!target) fail(404,'Account not found.');
  if (target.role === 'admin') fail(403,'The Super Admin cannot be changed here.');
  if (verified && target.status !== 'active') fail(409,'Only active accounts can be verified.');
  transaction(() => {
    run('UPDATE users SET verified_at=CASE WHEN ? THEN coalesce(verified_at,CURRENT_TIMESTAMP) ELSE NULL END WHERE id=?',Number(verified),target.id);
    record(actor.id,verified ? 'user.verify' : 'user.unverify',target.id,detail);
  });
  return { ok: true };
});
route('POST','/api/admin/listings/:id/verification', ctx => {
  const actor = admin(ctx,'moderator');
  const detail = reason(ctx);
  const { verified } = ctx.body;
  if (typeof verified !== 'boolean') fail(400,'Choose a verification status.');
  const place = get('SELECT state,demo,district_guide FROM places WHERE id=?',ctx.ids.id);
  if (!place) fail(404,'Listing not found.');
  if (verified && (place.state !== 'published' || place.demo || place.district_guide)) {
    fail(409,'Only published, non-demo places can be verified. District guides are not individual places.');
  }
  transaction(() => {
    run('UPDATE places SET verified_at=CASE WHEN ? THEN coalesce(verified_at,CURRENT_TIMESTAMP) ELSE NULL END WHERE id=?',Number(verified),ctx.ids.id);
    record(actor.id,verified ? 'listing.verify' : 'listing.unverify',ctx.ids.id,detail);
  });
  return { ok: true };
});
route('POST','/api/admin/listings', ctx => {
  const actor = admin(ctx);
  const data = listing(ctx.body);
  const detail = reason(ctx);
  return transaction(() => {
    if (duplicate(data)) fail(409,'A nearby listing already has this name.');
    const id = insertPlace(data,actor.id,null,'published');
    record(actor.id,'listing.create',id,detail);
    return { id };
  });
});
route('PUT','/api/admin/listings/:id', ctx => {
  const actor = admin(ctx);
  const current = get('SELECT id FROM places WHERE id=?',ctx.ids.id);
  if (!current) fail(404,'Listing not found.');
  const detail = reason(ctx);
  const data = listing(ctx.body);
  if (duplicate(data,current.id)) fail(409,'A nearby listing already has this name.');
  transaction(() => {
    run(`UPDATE places SET ${listingFields.map(key => key + '=?').join(',')},updated=CURRENT_TIMESTAMP WHERE id=?`,
      ...listingFields.map(key => data[key]),current.id);
    record(actor.id,'listing.edit',current.id,detail);
  });
  return { ok: true };
});
route('POST','/api/admin/listings/:id', ctx => {
  const actor = admin(ctx);
  const current = get('SELECT * FROM places WHERE id=?',ctx.ids.id);
  if (!current) fail(404,'Listing not found.');
  const detail = reason(ctx);
  const state = str(ctx.body.state);
  if (!['published','suspended','archived','changes'].includes(state)) fail(400,'Choose a listing status.');
  transaction(() => {
    if (state === 'published' && duplicate(current,current.id)) fail(409,'Resolve the duplicate before publishing.');
    if (state === 'published') run('DELETE FROM listing_aliases WHERE source=?',current.id);
    run('UPDATE places SET state=?,reason=?,sponsored=?,updated=CURRENT_TIMESTAMP WHERE id=?',state,detail,ctx.body.sponsored ? 1 : 0,current.id);
    record(actor.id,'listing.' + state,current.id,detail);
    notify(current.creator,current.name + ' is ' + state + '. ' + detail);
  });
  return { ok: true };
});
route('POST','/api/admin/listings/:id/merge', ctx => {
  const actor = admin(ctx);
  const detail = reason(ctx);
  const targetId = integer(ctx.body.destination,1,Number.MAX_SAFE_INTEGER);
  if (targetId === ctx.ids.id) fail(400,'Choose a different destination listing.');
  transaction(() => {
    const source = get('SELECT * FROM places WHERE id=?',ctx.ids.id);
    const target = get("SELECT * FROM places WHERE id=? AND state='published'",targetId);
    if (!source || !target || source.state === 'archived' || source.business_id !== target.business_id) {
      fail(409,'Merge into a published listing with the same business ownership.');
    }
    if (get(`SELECT 1 FROM slots a JOIN slots b ON a.starts=b.starts
      WHERE a.place_id=? AND b.place_id=? LIMIT 1`,source.id,target.id)) fail(409,'Resolve overlapping availability before merging.');
    run('INSERT OR IGNORE INTO saved (user_id,place_id) SELECT user_id,? FROM saved WHERE place_id=?',target.id,source.id);
    run('DELETE FROM saved WHERE place_id=?',source.id);
    run(`UPDATE reviews SET place_id=? WHERE place_id=? AND user_id NOT IN
      (SELECT user_id FROM reviews WHERE place_id=?)`,target.id,source.id,target.id);
    run('UPDATE slots SET place_id=? WHERE place_id=?',target.id,source.id);
    run('UPDATE members SET place_id=? WHERE place_id=?',target.id,source.id);
    run('UPDATE activity SET place_id=? WHERE place_id=?',target.id,source.id);
    run("UPDATE queue SET target=? WHERE target=? AND kind='listing-report' AND state='pending'",target.id,source.id);
    run("UPDATE places SET state='archived',reason=?,updated=CURRENT_TIMESTAMP WHERE id=?",detail,source.id);
    run('UPDATE listing_aliases SET destination=? WHERE destination=?',target.id,source.id);
    run('INSERT INTO listing_aliases VALUES (?,?)',source.id,target.id);
    record(actor.id,'listing.merge',source.id + ' → ' + target.id,detail);
  });
  return { ok:true };
});
route('POST','/api/admin/settings', ctx => {
  const actor = admin(ctx);
  const detail = reason(ctx);
  const changes = {
    radius: String(number(ctx.body.radius,1,50)),
    priorCount: String(integer(ctx.body.priorCount,1,100)),
    sandbox: ctx.body.sandbox ? '1' : '0',
    subscriptionPrice:String(integer(ctx.body.subscriptionPrice ?? setting('subscriptionPrice'),0,100000)),
    promotionPrice:String(integer(ctx.body.promotionPrice ?? setting('promotionPrice'),0,100000)),
    commissionPercent:String(integer(ctx.body.commissionPercent ?? setting('commissionPercent'),0,100)),
    couponCode:str(ctx.body.couponCode ?? setting('couponCode'),32).toUpperCase(),
    couponPercent:String(integer(ctx.body.couponPercent ?? setting('couponPercent'),0,100)),
    announcement: str(ctx.body.announcement,400)
  };
  transaction(() => {
    for (const [key,value] of Object.entries(changes)) run('UPDATE settings SET value=? WHERE key=?',value,key);
    record(actor.id,'settings.update','discovery and sandbox',detail);
  });
  return { ok: true };
});
function catalogJson(value, label) {
  try {
    const result = JSON.parse(str(value,10000));
    if (Array.isArray(result) && result.length > 0 && result.length <= 80) return result;
  } catch {}
  fail(400,'Enter a valid JSON list for ' + label + '.');
}
route('POST','/api/admin/catalog', ctx => {
  const actor = admin(ctx);
  const detail = reason(ctx);
  const nextCategories = catalogJson(ctx.body.categories,'categories').map(row => {
    if (!Array.isArray(row) || row.length !== 4 || !/^[a-z][a-z0-9-]{0,35}$/.test(row[0]) || !str(row[1],50) || !str(row[2],100)) {
      fail(400,'Categories require a unique lowercase key, short label, full label and icon key.');
    }
    return [row[0],str(row[1],50),str(row[2],100),str(row[3],30)];
  });
  const keys = new Set(nextCategories.map(row => row[0]));
  if (keys.size !== nextCategories.length) fail(400,'Category keys must be unique.');
  if (all('SELECT DISTINCT category FROM places').some(row => !keys.has(row.category))) fail(409,'Keep any category currently in use.');
  const nextAreas = (str(ctx.body.areas) === '[]' ? [] : catalogJson(ctx.body.areas,'areas')).map(row => {
    if (!row || !str(row.name,70) || !str(row.label,100)) fail(400,'Every area needs a name and label.');
    return { name:str(row.name,70),label:str(row.label,100),lat:number(row.lat,-90,90),lon:number(row.lon,-180,180),
      province:str(row.province,40),district:str(row.district,60),aliases:str(row.aliases,100) };
  });
  if (new Set(nextAreas.map(row => row.name.toLowerCase())).size !== nextAreas.length) fail(400,'Area names must be unique.');
  const featuredName = str(ctx.body.featuredName,80);
  const featuredCategory = str(ctx.body.featuredCategory,36);
  if (featuredName && !keys.has(featuredCategory)) fail(400,'Choose a valid collection category.');
  const content = {
    categories:JSON.stringify(nextCategories),areas:JSON.stringify(nextAreas),
    onboarding:str(ctx.body.onboarding,350),help:str(ctx.body.help,1000),
    businessApprovalMessage:str(ctx.body.businessApprovalMessage,350),
    featuredName,featuredCategory
  };
  transaction(() => {
    for (const [key,value] of Object.entries(content)) run('UPDATE settings SET value=? WHERE key=?',value,key);
    record(actor.id,'catalog.update','areas, categories and content',detail);
  });
  return { ok:true };
});
route('POST','/api/admin/refund/:id', ctx => {
  const actor = sensitive(ctx);
  const detail = reason(ctx);
  transaction(() => {
    const payment = get('SELECT * FROM payments WHERE id=?',ctx.ids.id);
    if (!payment || payment.state !== 'succeeded' || payment.provider !== 'local-sandbox') fail(409,'Only successful sandbox payments can be refunded.');
    run("UPDATE payments SET state='refunded' WHERE id=?",payment.id);
    if (payment.booking_id) {
      run("UPDATE bookings SET state='refunded' WHERE id=?",payment.booking_id);
      run("UPDATE queue SET state='approved',reason=? WHERE kind='refund' AND target=? AND state='pending'",detail,payment.booking_id);
    }
    record(actor.id,'payment.refund',payment.id,detail);
    notify(payment.user_id,'Sandbox refund recorded. ' + detail);
  });
  return { ok: true };
});

const root = resolve('public');
const media = { '.json':'application/json; charset=utf-8', '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.ttf':'font/ttf','.woff2':'font/woff2','.webmanifest':'application/manifest+json' };
async function readBody(req,maxBytes = 24000) {
  if (req.headers['content-type']?.split(';',1)[0].trim().toLowerCase() !== 'application/json') fail(415,'Send JSON.');
  if (Number(req.headers['content-length']) > maxBytes) fail(413,'This request is too large.');
  let size = 0;
  const chunks = [];
  for await (const chunk of req.iterator({destroyOnReturn:false})) {
    size += chunk.length;
    if (size > maxBytes) fail(413,'This request is too large.');
    chunks.push(chunk);
  }
  try {
    const result = JSON.parse(Buffer.concat(chunks).toString());
    if (!result || typeof result !== 'object' || Array.isArray(result)) fail(400,'Expected a JSON object.');
    return result;
  } catch { fail(400,'Invalid JSON request.'); }
}
function json(res,status,body) {
  res.writeHead(status,{ 'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store' });
  res.end(JSON.stringify(body));
}
const server = createServer(async (req,res) => {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy','geolocation=(self)');
  res.setHeader('X-Frame-Options','DENY');
  if (production) res.setHeader('Strict-Transport-Security','max-age=31536000');
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  try {
    const url = new URL(req.url,'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      const endpoint = routes.find(item => req.method === item.method && item.pattern.test(url.pathname));
      if (!endpoint) fail(404,'Endpoint not found.');
      const ctx = { req,res,url,ids:Object.fromEntries(Object.entries(endpoint.pattern.exec(url.pathname).groups || {}).map(([key,value]) => [key,Number(value)])) };
      if (req.method !== 'GET') {
        const origin = configuredOrigin || ((secureCookies ? 'https://' : 'http://') + req.headers.host);
        const requestOrigin = req.headers.origin;
        const fetchSite = req.headers['sec-fetch-site'];
        if (fetchSite === 'cross-site' || fetchSite === 'same-site' ||
            (requestOrigin !== undefined && requestOrigin !== origin)) {
          fail(403,'This request must come from Roamly.');
        }
        ctx.body = await readBody(req,url.pathname === '/api/trails/corridor' ? 360000 : undefined);
      }
      ctx.user = session(req);
      return json(res,200,await endpoint.action(ctx));
    }
    if (!['GET','HEAD'].includes(req.method)) fail(405,'Method not allowed.');
    let path;
    try { path = decodeURIComponent(url.pathname); } catch { fail(400,'Invalid page URL.'); }
    const filename = resolve(root,'.' + (path === '/' ? '/index.html' : path));
    if (!filename.startsWith(root + sep) || !media[extname(filename)]) fail(404,'Page not found.');
    let contents;
    try { contents = await readFile(filename); } catch { fail(404,'File not found.'); }
    res.writeHead(200,{ 'Content-Type':media[extname(filename)], 'Cache-Control':filename.endsWith('.html') ? 'no-cache' : 'public,max-age=300' });
    res.end(req.method === 'HEAD' ? undefined : contents);
  } catch (error) {
    if (!error.status) console.error(error);
    if (error.status === 413) res.setHeader('Connection','close');
    if (!res.headersSent) json(res,error.status || 500,{ error:error.status ? error.message : 'Something went wrong. Try again.' });
  }
});
server.requestTimeout = 20000;
server.headersTimeout = 10000;
server.listen(Number(process.env.PORT || 3000),process.env.HOST || '127.0.0.1',() => console.log('Roamly listening on port ' + server.address().port));
