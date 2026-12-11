import { districtGeometry, drawNepalAtlas } from './nepal-atlas.js';
import { businessPage, adminPage } from './dashboard.js';
import { directionsUrl, distance } from './distance.js';
import { saveTrip, tripPage, tripStops } from './trip.js';
import { mapJourney, mountainPage } from './mountains.js';
import { showcaseFor } from './showcase.js';

export const main = document.querySelector('#main');
const modal = document.querySelector('#modal');
const toastNode = document.querySelector('#toast');
const areaButton = document.querySelector('#area-button');
document.querySelector('.skip').onclick = event => {
  event.preventDefault();
  main.focus();
};
export const state = { session: null, area: null, position: null, radius: 5, category: '', query: '', open: false };
let currentRender = 0;
let toastTimer;
let locPending = false;
let routeMode = '';

const icons = {
  mountains:'<path d="m2 19 8-14 5 8 2-3 5 9H2Z"/><path d="m7 10 3 2 2-3"/>',
  explore:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
  saved:'<path d="M6 4h12v17l-6-4-6 4z"/>',
  profile:'<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  pin:'<path d="M19 10c0 4.3-7 10-7 10s-7-5.7-7-10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
  visit:'<path d="M3 9h18L12 3 3 9Zm2 0v10m5-10v10m4-10v10m5-10v10M3 21h18"/>',
  nature:'<path d="M2 20 9 7l4 7 3-5 6 11ZM7 11l2 2 2-2"/>',
  food:'<path d="M5 3v7a3 3 0 0 0 6 0V3M8 3v18m10-18c-3 3-4 7-3 10h3m0-10v18"/>',
  cafe:'<path d="M4 8h12v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zm12 1h2a3 3 0 0 1 0 6h-2M3 22h16M8 3v2m4-2v2"/>',
  stay:'<path d="M3 19V5m18 14v-6H3m5 0V8h9a4 4 0 0 1 4 4m-16-2h1"/>',
  night:'<path d="M4 4h16l-8 9zM12 13v7m-4 1h8"/>',
  essentials:'<path d="m3 9 2 12h14l2-12Zm4 0 3-5m7 5-3-5M9 13v4m6-4v4"/>',
  health:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  banking:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-14 5h4"/>',
  fashion:'<path d="m8 4 4 2 4-2 5 4-3 4-2-1v10H8V11l-2 1-3-4z"/>',
  shops:'<path d="M4 10v11h16V10M3 10l2-6h14l2 6-3 2-3-2-3 2-3-2-3 2zM9 21v-6h6v6"/>',
  activities:'<path d="m13 2-4 9H3l5 3-2 8 6-6 6 6-2-8 5-3h-6z"/>',
  arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
  list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1"/>',
  trip:'<rect x="4" y="7" width="16" height="14" rx="3"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M9 11v6m6-6v6"/>',
  target:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>'
};
export const icon = name => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (icons[name] || icons.pin) + '</svg>';
export const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const money = value => 'NPR ' + Number(value).toLocaleString('en-NP');
export const date = value => value ? new Intl.DateTimeFormat('en-NP', { dateStyle: 'medium', timeStyle: 'short', timeZone:'Asia/Kathmandu' })
  .format(new Date(String(value).includes('T') ? value : value.replace(' ','T') + 'Z')) : '';
export const category = key => state.session.categories.find(item => item[0] === key)?.[1] || key;
export const stateLabel = key => ({ draft:'Draft', review:'Under review', published:'Published', changes:'Changes requested', suspended:'Suspended', archived:'Archived' }[key] || key);
export const roleLabel = key => ({ admin:'Super Admin', moderator:'Place Admin', traveler:'Traveler', finance:'Finance', support:'Support' }[key] || key);
const commandRoles = ['admin','moderator','finance','support'];
export function photo(src) {
  return typeof src === 'string' && (/^\/images\/[a-z0-9-]+\.webp$/.test(src) || /^https:\/\//i.test(src)) ? esc(src) : '/images/trail.webp';
}
export async function api(path, body, method = 'POST') {
  const response = await fetch('/api' + path, body === undefined ? {} : {
    method, headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status });
  return result;
}
export function toast(text) {
  toastNode.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastNode.textContent = ''; }, 4500);
}
export const go = path => { if (location.hash === '#' + path) void render(); else location.hash = path; };
export function action(button, handler) {
  button?.addEventListener('click', async () => {
    button.disabled = true;
    try { await handler(); } catch (error) { toast(error.message); }
    finally { button.disabled = false; }
  });
}
export function form(node, handler) {
  node?.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = event.submitter;
    if (submit) submit.disabled = true;
    const errorNode = node.querySelector('.form-error');
    if (errorNode) errorNode.textContent = '';
    try { await handler(Object.fromEntries(new FormData(node)), submit); }
    catch (error) { if (errorNode) errorNode.textContent = error.message; else toast(error.message); }
    finally { if (submit) submit.disabled = false; }
  });
}
export function dialog(title, content) {
  modal.innerHTML = '<div class="dialog-head"><h2 id="modal-title">' + esc(title) + '</h2><button class="outline close" aria-label="Close dialog">×</button></div>' + content;
  modal.querySelector('.close').onclick = () => modal.close();
  if (!modal.open) modal.showModal();
  return modal;
}
export const closeDialog = () => modal.close();
export function promptForm(title, fields, label, callback) {
  const node = dialog(title,'<form class="form">' + fields + '<p class="form-error" role="alert"></p><button class="primary">' + esc(label) + '</button></form>');
  form(node.querySelector('form'), async data => {
    await callback(data);
    closeDialog();
  });
}
export const input = (label,name,type='text',value='',more='') => '<label>' + esc(label) +
  '<input type="' + type + '" name="' + name + '" value="' + esc(value) + '" ' + more + '></label>';
export const textarea = (label,name,value='',required=false) => '<label>' + esc(label) +
  '<textarea name="' + name + '" maxlength="3000" ' + (required ? 'required' : '') + '>' + esc(value) + '</textarea></label>';
export const select = (label,name,options,value='') => '<label>' + esc(label) + '<select name="' + name + '">' +
  options.map(([key,text]) => '<option value="' + esc(key) + '" ' + (String(key) === String(value) ? 'selected' : '') + '>' + esc(text) + '</option>').join('') + '</select></label>';
export const check = (label,name,on=false) => '<label class="check"><input type="checkbox" name="' + name + '" ' + (on ? 'checked' : '') + '>' + esc(label) + '</label>';
export const button = (label,id,style='outline') => '<button class="' + style + '" type="button" data-action="' + id + '">' + esc(label) + '</button>';
export const findAction = (root,id) => root.querySelector('[data-action="' + id + '"]');
export const reasonField = () => textarea('Reason','reason','',true);
export function savedLocal(key) {
  try { return JSON.parse(localStorage.getItem('roamly:' + key)); } catch { return null; }
}
function setLocal(key,value) {
  try { localStorage.setItem('roamly:' + key,JSON.stringify(value)); } catch {}
}
export async function refreshSession() {
  state.session = await api('/session');
}
function nav(page) {
  const tabs = [['explore','Explore'],['map','Map'],['saved','Saved'],['trip','Trip plan'],state.session.user ? ['profile','Profile'] : ['welcome','Sign in']];
  const active = ['nepal','mountains'].includes(page) ? 'map' : page === 'place' || Object.hasOwn(directories,page) ? 'explore' : page;
  const links = tabs.map(([key,label]) => '<a class="nav-link ' + (key === active ? 'active" aria-current="page' : '') + '" href="#' + key + '">' +
    icon(key === 'welcome' ? 'profile' : key) + esc(label) + '</a>').join('');
  document.querySelector('#desktop-nav').innerHTML = links;
  document.querySelector('#mobile-nav').innerHTML = links;
  areaButton.innerHTML = icon('pin') + '<span>' + esc(state.area.label) + '</span> <span aria-hidden="true">⌄</span>';
  areaButton.setAttribute('aria-label','Change area: ' + state.area.label);
}
function activateArea(area) {
  state.area = area;
  state.radius = state.session.radius;
  if (area.name !== 'Current location') setLocal('area',area);
  closeDialog();
  void render();
}
export function locate(quiet = false, changeArea = true) {
  if (locPending) return;
  if (!navigator.geolocation) {
    if (!quiet) toast('Location is unavailable. Choose an area or drop a pin.');
    return;
  }
  locPending = true;
  navigator.geolocation.getCurrentPosition(position => {
    locPending = false;
    const { latitude:lat,longitude:lon } = position.coords;
    state.position = { lat,lon };
    if (changeArea || state.area.name === 'Current location') {
      activateArea({ name:'Current location',label:'Current location',lat,lon });
    } else {
      void render();
    }
  }, () => {
    locPending = false;
    if (!quiet) {
      const note = modal.querySelector('#geo-note');
      if (modal.open && note) note.textContent = 'Location is unavailable. Search a neighborhood or drop a pin below.';
      else toast('Location is unavailable. You can choose an area manually.');
    }
  }, { timeout:8000,maximumAge:0,enableHighAccuracy:false });
}
function distanceFromHere(place) {
  if (!state.position) return '';
  const km = distance(state.position.lat,state.position.lon,place);
  return (km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km') + ' from you';
}
function locationDialog() {
  const node = dialog('Choose an area','<div class="stack"><p id="geo-note">Use your location to find worthwhile places close by.</p>' +
    button('Use my location','locate','primary') + '<label>Search Nepal<input class="standalone-input" id="area-search" type="search" placeholder="Try Pokhara, Rara, or a district"></label>' +
    '<div class="form area-province">' + select('Province','province',[['','All provinces'],...state.session.provinces.map(name => [name,name])]) + '</div>' +
    '<div class="area-results" id="area-results"></div><details><summary>Drop a pin</summary><div id="pin-map"></div><form class="form spacer"><div class="form-grid">' +
    input('Latitude','lat','number',state.area.lat,'step="any" required min="-90" max="90"') +
    input('Longitude','lon','number',state.area.lon,'step="any" required min="-180" max="180"') +
    '</div><p class="fine">Tap on the map to set the coordinates, then explore that area.</p><button class="primary">Explore this pin</button></form></details></div>');
  action(findAction(node,'locate'),() => { setLocal('askedLocation',true); locate(); });
  const field = node.querySelector('#area-search');
  const results = node.querySelector('#area-results');
  const localForm = node.querySelector('form');
  const province = node.querySelector('[name=province]');
  function showAreas() {
    const query = field.value.trim().toLowerCase();
    const matches = state.session.areas.filter(area =>
      (!province.value || province.value === area.province) &&
      [area.label,area.name,area.district,area.aliases].some(value => value?.toLowerCase().includes(query)));
    const suggested = new Set(['Kathmandu','Pokhara','Sauraha','Janakpur','Lumbini','Rara Lake','Namche Bazaar','Khaptad']);
    const display = query || province.value ? matches : matches.filter(area => suggested.has(area.name));
    results.innerHTML = display.length ? display.map((area,index) =>
      button(area.label,'area-' + index)).join('') : '<p class="muted">No matching area. Try another district or drop a pin.</p>';
    for (const [index,item] of display.entries()) action(findAction(results,'area-' + index),() => activateArea(item));
  }
  showAreas();
  field.oninput = showAreas;
  province.onchange = showAreas;
  const pin = node.querySelector('details');
  pin.addEventListener('toggle',() => {
    if (!pin.open) return;
    mapView(node.querySelector('#pin-map'), state.area, [], { small:true,onPick:(lat,lon) => {
      localForm.elements.lat.value = lat.toFixed(5);
      localForm.elements.lon.value = lon.toFixed(5);
    }});
  });
  form(localForm, data => activateArea({ name:'Dropped pin',label:'Dropped pin',lat:Number(data.lat),lon:Number(data.lon) }));
}
areaButton.onclick = locationDialog;
function coordinates(lat,lon,zoom) {
  const adjusted = Math.max(-85,Math.min(85,lat))*Math.PI/180;
  const scale = (2 ** zoom) * 256;
  return [(lon+180)/360*scale,(1-Math.asinh(Math.tan(adjusted))/Math.PI)/2*scale];
}
export function mapView(host, center, places, { small = false, radius = 5, onPick, onSelect, path = [], mapped = false, nearby = [], active = -1, fit = [] } = {}) {
  host.innerHTML = '<div class="map' + (small ? ' small' : '') + '" aria-label="Map"><span class="map-key">' + esc(center.label || center.name || 'Map pin') + '</span><span class="map-offline" hidden>Map tiles unavailable · pins use real coordinates</span><a class="attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></div>';
  const map = host.firstElementChild;
  let zoom = small ? 14 : radius > 50 ? 9 : radius > 20 ? 10 : radius > 9 ? 11 : 12;
  let offsetX;
  let offsetY;
  const draw = () => {
    const w = map.clientWidth;
    const h = map.clientHeight;
    if (!w || !h || map.dataset.width === String(w)) return;
    map.dataset.width = String(w);
    let [cx,cy] = coordinates(center.lat,center.lon,zoom);
    if (path.length > 1 || fit.length > 1) {
      const projected = [...path,...fit].map(point => coordinates(point.lat,point.lon,0));
      const xs = projected.map(([x]) => x);
      const ys = projected.map(([,y]) => y);
      const left = Math.min(...xs),right = Math.max(...xs),top = Math.min(...ys),bottom = Math.max(...ys);
      const scale = Math.min((w-60)/Math.max(right-left,0.00001),(h-60)/Math.max(bottom-top,0.00001));
      zoom = Math.max(2,Math.min(14,Math.floor(Math.log2(Math.max(1,scale)))));
      cx = (left+right)/2 * 2 ** zoom;
      cy = (top+bottom)/2 * 2 ** zoom;
    }
    offsetX = cx-w/2;
    offsetY = cy-h/2;
    map.querySelectorAll('.tile,.marker,.route-overlay').forEach(item => item.remove());
    const n = 2 ** zoom;
    for (let x=Math.floor(offsetX/256); x<=Math.floor((offsetX+w)/256);x++) {
      for (let y=Math.floor(offsetY/256);y<=Math.floor((offsetY+h)/256);y++) {
        if (y<0 || y>=n) continue;
        const tile = document.createElement('img');
        tile.alt = '';
        tile.className = 'tile';
        tile.referrerPolicy = 'strict-origin-when-cross-origin';
        tile.src = 'https://tile.openstreetmap.org/' + zoom + '/' + ((x%n+n)%n) + '/' + y + '.png';
        tile.onerror = () => {
          map.querySelector('.map-offline').hidden = false;
          tile.remove();
        };
        tile.style.left = (x*256-offsetX) + 'px';
        tile.style.top = (y*256-offsetY) + 'px';
        map.append(tile);
      }
    }
    if (path.length > 1) {
      const ns = 'http://www.w3.org/2000/svg';
      const overlay = document.createElementNS(ns,'svg');
      overlay.setAttribute('class','route-overlay');
      overlay.setAttribute('viewBox','0 0 ' + w + ' ' + h);
      overlay.setAttribute('aria-hidden','true');
      const line = document.createElementNS(ns,'polyline');
      line.setAttribute('points',path.map(point => {
        const [x,y] = coordinates(point.lat,point.lon,zoom);
        return (x-offsetX) + ',' + (y-offsetY);
      }).join(' '));
      if (!mapped) line.setAttribute('stroke-dasharray','7 5');
      overlay.append(line);
      map.append(overlay);
    }
    const marker = document.createElement('span');
    marker.className = 'marker center';
    const [centerX,centerY] = coordinates(center.lat,center.lon,zoom);
    marker.style.left = (centerX-offsetX) + 'px';
    marker.style.top = (centerY-offsetY) + 'px';
    marker.innerHTML = icon('pin');
    if (!path.length) map.append(marker);
    for (const place of nearby.toReversed()) {
      const [x,y] = coordinates(place.lat,place.lon,zoom);
      if (x-offsetX < 8 || x-offsetX > w-8 || y-offsetY < 8 || y-offsetY > h-8) continue;
      const link = document.createElement('a');
      link.className = 'marker route-poi';
      link.dataset.category = place.category;
      link.href = '#place/' + place.id;
      link.title = placeTypeLabel(place) + ': ' + place.name;
      link.setAttribute('aria-label',link.title);
      link.style.left = (x-offsetX) + 'px';
      link.style.top = (y-offsetY) + 'px';
      link.innerHTML = icon(place.category);
      map.append(link);
    }
    for (const [index,place] of places.entries()) {
      const [x,y] = coordinates(place.lat,place.lon,zoom);
      if (x-offsetX < 8 || x-offsetX > w-8 || y-offsetY < 8 || y-offsetY > h-8) continue;
      const link = document.createElement('a');
      link.className = 'marker' + (index === active ? ' active-waypoint' : '');
      link.href = onSelect ? '#map' : '#place/' + place.id;
      link.setAttribute('aria-label',place.name);
      link.style.left = (x-offsetX) + 'px';
      link.style.top = (y-offsetY) + 'px';
      link.textContent = index + 1;
      if (onSelect) link.onclick = event => {
        event.preventDefault();
        onSelect(place,index);
      };
      map.append(link);
    }
    if (onPick) map.onclick = event => {
      if (event.target.closest('a')) return;
      const bounds = map.getBoundingClientRect();
      const factor = 256 * 2 ** zoom;
      const lon = ((event.clientX - bounds.left + offsetX)/factor)*360-180;
      const lat = Math.atan(Math.sinh(Math.PI*(1-2*(event.clientY-bounds.top+offsetY)/factor)))*180/Math.PI;
      onPick(lat,lon);
      marker.style.left = (event.clientX - bounds.left) + 'px';
      marker.style.top = (event.clientY - bounds.top) + 'px';
    };
  };
  draw();
  if (!map.clientWidth) requestAnimationFrame(draw);
}
function signIn(next) {
  return authDialog(false,next);
}
export function needUser(next) {
  if (state.session.user) return true;
  signIn(next);
  return false;
}
function authForm(register) {
  return '<form class="form" method="post">' +
    (register ? input('Name','name','text','','required autocomplete="name"') : '') +
    input('Email','email','email','','required autocomplete="email"') +
    input('Password','password','password','','required minlength="12" maxlength="200" autocomplete="' + (register ? 'new-password' : 'current-password') + '"') +
    (register ? '' : '<details><summary>Super Admin verification</summary>' + input('Authenticator code','code','text','','inputmode="numeric" maxlength="6" autocomplete="one-time-code"') + '</details>') +
    '<p class="form-error" role="alert"></p><button class="primary">' + (register ? 'Create account' : 'Sign in') + '</button></form>';
}
function authDialog(register, next) {
  const node = dialog(register ? 'Create a Roamly account' : 'Sign in to Roamly', authForm(register) + '<div class="spacer">' +
    button(register ? 'Already have an account? Sign in' : 'Create an account','auth-switch','ghost') + '</div>');
  action(findAction(node,'auth-switch'),() => authDialog(!register,next));
  form(node.querySelector('form'),async data => {
    await api(register ? '/register' : '/login',data);
    closeDialog();
    await refreshSession();
    await render();
    if (next) await next();
  });
}
function welcomePage(register = false) {
  main.innerHTML = '<div class="welcome-layout"><section class="hero"><img class="hero-image" src="/images/trail.webp" alt="">' +
    '<div class="hero-copy"><h1>Find somewhere worth going.</h1><p>Discover places, food, and things to do across Nepal.</p>' +
    '<div class="spacer"><a class="outline welcome-guest" href="#explore">Explore as a guest</a></div></div></section>' +
    '<section class="panel stack"><h2>' + (register ? 'Create a traveler account' : 'Sign in to Roamly') + '</h2>' +
    (register ? '' : '<p class="muted">Travelers and admins sign in here. Your account determines what you can access.</p>') +
    authForm(register) + button(register ? 'Back to sign in' : 'Create a traveler account','auth-switch','ghost') + '</section></div>';
  action(findAction(main,'auth-switch'),() => {
    welcomePage(!register);
    main.querySelector('form input').focus();
  });
  form(main.querySelector('form'),async data => {
    await api(register ? '/register' : '/login',data);
    await refreshSession();
    go(commandRoles.includes(state.session.user?.role) ? 'admin' : 'explore');
  });
}
let showcasePhotos = {};
let showcaseScenes = {};

function showcaseCredit(image) {
  return image.source ? 'Adapted photo: <a href="' + esc(image.source) + '" target="_blank" rel="noopener">' +
    esc(image.author) + '</a> · <a href="' + esc(image.licenseUrl) + '" target="_blank" rel="noopener">' + esc(image.license) + '</a>' : '';
}

export function placeArtwork(place, detail = false) {
  const image = showcaseFor(place,showcasePhotos,showcaseScenes);
  const fallback = image.fallback?.image || '';
  const description = image.kind === 'place' && detail ? place.name : '';
  return '<figure class="place-showcase' + (detail ? ' showcase-detail' : '') + '" data-photo-kind="' + image.kind +
    '"><div class="showcase-media"><img loading="' + (detail ? 'eager' : 'lazy') + '" decoding="async" referrerpolicy="no-referrer" alt="' +
    esc(description) + '" src="' + esc(image.image) + '" data-showcase-fallback="' + esc(fallback) +
    '"><span class="showcase-label">' + esc(image.label) + '</span></div>' +
    (detail && image.source ? '<figcaption class="fine showcase-credit">' + showcaseCredit(image) + '</figcaption>' : '') + '</figure>';
}

document.addEventListener('error',event => {
  const image = event.target;
  if (!image.matches?.('[data-showcase-fallback]')) return;
  const container = image.closest('.place-showcase');
  const label = container.querySelector('.showcase-label');
  const fallback = image.dataset.showcaseFallback;
  container.querySelector('.showcase-credit')?.remove();
  image.alt = '';
  if (fallback) {
    image.dataset.showcaseFallback = '';
    container.dataset.photoKind = 'example';
    label.textContent = 'Category image';
    image.src = fallback;
  } else {
    image.hidden = true;
    container.dataset.photoKind = 'missing';
    label.textContent = 'Photo unavailable';
  }
},true);

function photoCreditsPage() {
  const images = [...Object.values(showcasePhotos),...Object.values(showcaseScenes)];
  main.innerHTML = '<section class="panel stack"><h1>Photo credits</h1>' +
    '<p>Place photos depict the named location. Category images are examples, not photos of that specific listing.</p>' +
    '<ul class="showcase-credits-list">' + images.map(image => '<li>' + esc(image.landmark || decodeURIComponent(
      image.source.split('/').at(-1).replace(/^File:/,'').replaceAll('_',' '))) + ' — ' + showcaseCredit(image) + '</li>').join('') + '</ul></section>';
}
function card(place) {
  const open = place.open === null || place.open === undefined ? '' : '<span class="' + (place.open ? 'open' : '') + '">' + (place.open ? 'Open now' : 'Closed now') + '</span>';
  return '<article class="card"><a href="#place/' + place.id + '"><div class="card-image">' + placeArtwork(place) +
    (place.sponsored ? '<span class="badge amber">Sponsored</span>' : place.demo ? '<span class="badge">Demo</span>' :
      place.district_guide ? '<span class="badge">District guide</span>' : place.editorial_rank ? '<span class="badge">Curated</span>' :
        place.osm_source ? '<span class="badge">Mapped place</span>' : '') +
    '</div><div class="card-content"><p class="fine">' + esc(place.routeLabel || (['health','banking'].includes(place.category) ? placeTypeLabel(place) : category(place.category))) + (place.verified_at ? ' &middot; Verified place' : '') +
    '</p><h3>' + esc(place.name) + '</h3><div class="card-meta">' +
    (place.review_count ? '<span><span class="star">★</span> ' + place.rating.toFixed(1) + ' (' + place.review_count + ')</span>' :
      '<span>' + (place.editorial_rank || place.osm_source ? 'No reviews yet' : 'New') + '</span>') +
    (place.stageDistance ? '<span>&middot; ' + esc(place.stageDistance) + '</span>' :
      state.position ? '<span>&middot; ' + distanceFromHere(place) + '</span>' :
      Number.isFinite(place.km) ? '<span>&middot; ' + place.km.toFixed(1) + ' km</span>' : '') +
    (open ? '<span>·</span>' + open : '') + '</div><p class="fine">' +
    (place.category === 'banking' ? esc(place.address) : place.price ? money(place.price) : place.district_guide ? 'Approximate town centre' :
      place.editorial_rank || place.osm_source ? 'Check prices locally' : 'Free / price varies') + '</p></div></a></article>';
}
export function cards(places) {
  return '<div class="cards">' + places.map(card).join('') + '</div>';
}
function expansion() {
  if (state.radius >= 100) return '';
  const next = Math.min(state.radius * 2,100);
  return '<button class="outline expand-search" type="button">Expand search to ' + next + ' km ' + icon('arrow') + '</button>';
}
let nepalFilters = {};
let lastRouteHash;
let nepalMapPlaces = false;
let districtScenesRequest;
export function districtScenes() {
  districtScenesRequest ??= fetch('/data/district-scenes.json').then(response => {
    if (!response.ok) throw new Error('District photos unavailable.');
    return response.json();
  }).catch(() => {
    districtScenesRequest = undefined;
    return {};
  });
  return districtScenesRequest;
}
function sceneImage(scene) {
  return scene ? '<img class="hero-image" alt="" fetchpriority="high" src="' + esc(scene.image) + '">' : '';
}
function sceneCredit(scene) {
  return scene ? '<div class="scene-credit"><strong>' + esc(scene.landmark) + '</strong><span>Adapted photo: <a href="' +
    esc(scene.source) + '" target="_blank" rel="noopener">' + esc(scene.author) + '</a> &middot; <a href="' +
    esc(scene.licenseUrl) + '" target="_blank" rel="noopener">' + esc(scene.license) + '</a></span></div>' : '';
}
export function districtBanner(scene,heading,description,actions) {
  return '<section class="hero district-hero district-banner">' + sceneImage(scene) + '<div class="hero-copy"><h1>' + esc(heading) +
    '</h1><p>' + esc(description) + '</p>' + actions + '</div>' + sceneCredit(scene) + '</section>';
}
const directories = {
  nightlife:{ category:'night',title:'Clubs & Pubs',description:'Browse clubs, pubs, bars and other nightlife listings across Nepal.',
    search:'Find a venue',terms:'clubs and pubs',plural:'venues',suggest:'Suggest a club or pub' },
  stays:{ category:'stay',title:'Stays',description:'Find lodges, resorts, hotels and other places to stay by district.',
    search:'Find a stay',terms:'lodges, resorts and hotels',plural:'stays',suggest:'Suggest a stay' },
  cafes:{ category:'cafe',title:'Cafés & Bakeries',description:'Find coffee shops, cafés and bakeries by district.',
    search:'Find a café or bakery',terms:'cafés and bakeries',plural:'cafés and bakeries',suggest:'Suggest a café or bakery' },
  food:{ category:'food',title:'Food & Dining',description:'Find restaurants, local eateries and hotels listed as places to eat.',
    search:'Find a place to eat',terms:'restaurants and dining hotels',plural:'dining places',suggest:'Suggest a place to eat' },
  essentials:{ category:'essentials',title:'Essentials',description:'Find Bhat-Bhateni branches, marts, groceries, pharmacies and everyday shops.',
    search:'Find an essential shop',terms:'supermarkets, marts and grocery shops',plural:'essential shops',suggest:'Suggest an essential shop' },
  healthcare:{ category:'health',title:'Healthcare',description:'Find listed hospitals and pharmacies by district.',
    search:'Find a hospital or pharmacy',terms:'hospitals and pharmacies',plural:'healthcare facilities',suggest:'Suggest a healthcare facility' },
  fashion:{ category:'fashion',title:'Fashion',description:'Find clothing and fancy shops, footwear, accessories and tailoring by district.',
    search:'Find a fashion shop',terms:'clothing, fancy stores and fashion accessories',plural:'fashion shops',suggest:'Suggest a fashion shop' },
  banking:{ category:'banking',title:'Banking services',description:'Find bank branches, extension counters and ATMs across Nepal.',
    search:'Find a bank, branch or ATM',terms:'banks and ATMs',plural:'banking locations',suggest:'Suggest a banking location' }
};
const directoryLink = (path,district,type) => '#' + path + (district || type ? '/' + encodeURIComponent(district || 'all') : '') +
  (type ? '/' + type : '');
const directoryPath = category => Object.keys(directories).find(path => directories[path].category === category);
const stayTypes = [['lodge','Lodges'],['resort','Resorts'],['hotel','Hotels'],['guest','Guesthouses & homestays'],['other','Other stays']];
const foodTypes = [['hotel','Hotels listed for dining'],['eatery','Restaurants & other eateries']];
const bankingTypes = [['branch','Branches'],['counter','Extension counters'],['office','Head & regional offices'],['atm','ATMs']];
const bankingType = place => place.type || (/\bATM\b/i.test(place.name + ' ' + place.description) ? 'atm' : 'branch');
const bankName = name => name.toLowerCase().replace(/\s+(?:limited|ltd\.?)$/,'');
const fashionTypes = [['clothes','Clothing & fancy stores'],['shoes','Footwear'],['accessories','Jewellery & accessories'],['tailor','Fabric & tailoring']];
function fashionType(place) {
  if (place.type) return place.type;
  const text = place.name + ' ' + (place.description || '');
  if (/shoes?|footwear|जूत्ता|जुत्ता|चप्पल/iu.test(text)) return 'shoes';
  if (/jewell?e?r[sy]?|accessor|watch shop|handbags?|sunchandi|सुनचाँदी|ज्वेलर्स/iu.test(text)) return 'accessories';
  if (/tailor|textile|fabric|सिलाइ|टेलर/iu.test(text)) return 'tailor';
  return 'clothes';
}
const nightlifeTypes = [['club','Nightclubs & dance bars'],['pub','Pubs'],['bar','Bars & lounges'],['other','Other nightlife']];
const nonVenueNames = new Set(['Pokhrel Wine and Liquor Shop','Asmita drug House','सामखुशी वाइन सेन्टर',
  'Sakura Apiary & Honey Product','Babu cold store','rijal store','manahari coldstore']);
function nightlifeType(place) {
  if (place.type) return place.type;
  const feature = /^Mapped as (nightclub|pub|bar|biergarten)\b/i.exec(place.description || '')?.[1];
  if (feature === 'nightclub' || /\b(?:night\s*club|dance bar|club k|club catwalk)\b|नृत्य बार/iu.test(place.name)) return 'club';
  if (feature === 'pub' || /\bpub\b|पब/iu.test(place.name)) return 'pub';
  if (feature === 'bar' || feature === 'biergarten' || /\b(?:bar|lounge)\b|बार|लाउन्ज/iu.test(place.name)) return 'bar';
  return 'other';
}
const healthTypes = [['hospital','Hospitals'],['pharmacy','Pharmacies'],['other','Other healthcare']];
function healthType(place) {
  if (place.type) return place.type;
  if (/^Mapped as (?:pharmacy|chemist)\b|\b(?:pharmacy|medical hall)\b|औषधि/iu.test(place.description + ' ' + place.name)) return 'pharmacy';
  if (/\bhospital\b|अस्पताल/iu.test(place.name)) return 'hospital';
  if (/health[\s-]*post|birth(?:ing)? cent(?:er|re)|स्वास्थ्य चौकी|स्वास्थ चौकी/iu.test(place.name)) return 'other';
  return /^Mapped as hospital\b/i.test(place.description) ? 'hospital' : 'other';
}
export function placeTypeLabel(place) {
  if (place.category === 'stay') return ({lodge:'Lodge',resort:'Resort',hotel:'Hotel',guest:'Guesthouse or homestay',other:'Stay'})[stayType(place)];
  if (place.category === 'cafe') return /bakery/i.test(place.name + ' ' + place.description) ? 'Bakery' : 'Café';
  if (place.category === 'health') return ({hospital:'Hospital',pharmacy:'Pharmacy',other:'Healthcare'})[healthType(place)];
  if (place.category === 'fashion') return ({clothes:'Clothing & fancy store',shoes:'Footwear',accessories:'Jewellery & accessories',tailor:'Fabric & tailoring'})[fashionType(place)];
  if (place.category === 'banking') return ({branch:'Bank branch',counter:'Extension counter',office:'Bank office',atm:'ATM'})[bankingType(place)];
  if (place.category === 'night') return ({club:'Nightclub',pub:'Pub',bar:'Bar or lounge',other:'Nightlife'})[nightlifeType(place)] || 'Nightlife';
  if (place.category === 'essentials' && essentialsType(place) === 'pharmacy') return 'Pharmacy';
  if (place.category === 'food' && foodType(place) === 'hotel') return 'Hotel dining';
  return category(place.category);
}
const essentialsTypes = [['bhat','Bhat-Bhateni'],['mart','Supermarkets & marts'],['grocery','Groceries & fresh food'],
  ['pharmacy','Pharmacies'],['other','Other everyday shops']];
const hotelName = name => /\bhotels?\b|होटल|होटेल/iu.test(name);
function stayType(place) {
  if (place.addressOnly && place.type) return place.type;
  if (/\bresorts?\b|रिसोर्ट|रिजोर्ट/iu.test(place.name) || /^(?:A|Mapped as) resort\b/i.test(place.description)) return 'resort';
  if (/\blodges?\b|लज/iu.test(place.name)) return 'lodge';
  if (/\b(guest\s*house|home\s*stay)s?\b|होमस्टे|गेस्ट हाउस/iu.test(place.name) ||
      /^Mapped as guest[ _]?house in OpenStreetMap/i.test(place.description)) return 'guest';
  if (hotelName(place.name) || place.description === 'Mapped as hotel in OpenStreetMap.') return 'hotel';
  return 'other';
}
const foodType = place => hotelName(place.name) ? 'hotel' : 'eatery';
function essentialsType(place) {
  if (place.officialBranch) return 'bhat';
  if (place.addressOnly) return place.type;
  if (/^Mapped as (pharmacy|chemist)\b|pharmacy|medical hall|औषधि/iu.test(place.description + ' ' + place.name)) return 'pharmacy';
  if (/^Mapped as supermarket\b|\b(?:super ?market|mart)\b|सुपरमार्केट|मार्ट/iu.test(place.description + ' ' + place.name)) return 'mart';
  if (/^Mapped as (convenience|general|greengrocer|butcher|beverages)\b|\b(?:grocery|groceries|kirana)\b|किराना/iu.test(place.description + ' ' + place.name)) return 'grocery';
  return 'other';
}
async function loadAddresses(file,enabled) {
  if (!enabled) return [];
  const response = await fetch('/data/' + file);
  if (!response.ok) throw new Error('Directory addresses are unavailable.');
  return response.json();
}
const venueKey = place => place.district + '|' + place.category + '|' +
  place.name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,'');
function directoryCard(place) {
  if (!place.officialBranch && !place.addressOnly) {
    if (place.category !== 'banking') return card(place);
    const pin = 'https://www.google.com/maps/search/?' + new URLSearchParams({api:'1',query:place.lat + ',' + place.lon});
    return '<article class="card branch-card"><div class="card-image">' + placeArtwork(place) +
      '</div><div class="card-content"><p class="fine">' + esc(placeTypeLabel(place)) + ' · Mapped pin</p>' +
      '<h3><a class="text-link" href="#place/' + place.id + '">' + esc(place.name) + '</a></h3><p>' +
      esc(place.address) + '</p><div class="actions spacer"><a class="outline" href="' + esc(pin) +
      '" target="_blank" rel="noopener">Open pin</a><a class="outline" href="' + esc(directionsUrl(place,state.position)) +
      '" target="_blank" rel="noopener">Directions</a></div></div></article>';
  }
  const map = place.maps || 'https://www.google.com/maps/search/?' +
    new URLSearchParams({api:'1',query:[...new Set([place.name,place.address,place.city,place.district,'Nepal'].filter(Boolean))].join(', ')});
  const addressRoute = ['banking','night'].includes(place.category) ? 'https://www.google.com/maps/dir/?' +
    new URLSearchParams({api:'1',destination:[place.name,place.address,place.district,'Nepal'].join(', ')}) : '';
  return '<article class="card branch-card"><div class="card-image">' + placeArtwork(place) +
    '</div><div class="card-content"><p class="fine">' +
    (place.officialBranch ? 'Bhat-Bhateni store directory' : ['health','fashion','banking','night'].includes(place.category) ? esc(placeTypeLabel(place)) + ' · address only' : 'Address listing') + '</p><h3>' +
    esc(place.name) + '</h3><p>' + esc(place.category === 'night' && !place.address.toLowerCase().includes(place.city.toLowerCase()) ?
      place.address + ', ' + place.city : place.address) + '</p><div class="actions spacer"><a class="outline" href="' +
    esc(map) + '" target="_blank" rel="noopener">Find on Google Maps</a><a class="text-link" href="' +
    esc(place.source) + '" target="_blank" rel="noopener">' + (place.officialBranch ? 'Official branch page' : place.code ? 'NRB branch register (CSV)' : 'Listing source') +
    '</a>' + (addressRoute ? '<a class="text-link" href="' + esc(addressRoute) + '" target="_blank" rel="noopener">Directions by address</a>' : '') +
    '</div></div></article>';
}
async function districtDirectory(path,districtId,generation,initialType) {
  const config = directories[path];
  const isStay = path === 'stays';
  const isFood = path === 'food';
  const isEssentials = path === 'essentials';
  const isHealth = path === 'healthcare';
  const isNightlife = path === 'nightlife';
  const isFashion = path === 'fashion';
  const isBanking = path === 'banking';
  const types = isStay ? stayTypes : isFood ? foodTypes : isEssentials ? essentialsTypes : isHealth ? healthTypes : isNightlife ? nightlifeTypes : isFashion ? fashionTypes : isBanking ? bankingTypes : null;
  const classify = isStay ? stayType : isEssentials ? essentialsType : isHealth ? healthType : isNightlife ? nightlifeType : isFashion ? fashionType : isBanking ? bankingType : foodType;
  const selectedType = types?.some(([key]) => key === initialType) ? initialType : '';
  const districts = [...state.session.districts].sort((a,b) => a.district.localeCompare(b.district));
  const selected = districts.find(area => encodeURIComponent(area.district) === districtId);
  const [places,scenes,branches,localShops,healthAddresses,nightlifeAddresses,sunsari,fashion,banking,localities] = await Promise.all([
    api('/nepal?category=' + config.category), selected ? districtScenes() : {},
    loadAddresses('bhat-bhateni-branches.json',isEssentials),loadAddresses('essentials-local.json',isEssentials),
    loadAddresses('health-addresses.json',isHealth),loadAddresses('nightlife-addresses.json',isNightlife),
    loadAddresses('sunsari-addresses.json',!isNightlife && (!selected || selected.district === 'Sunsari')),
    isFashion ? api('/fashion-addresses') : [],
    isBanking ? api('/banking-directory') : {entries:[],institutions:[]},
    isBanking && selected ? api('/banking-localities?' + new URLSearchParams({district:selected.district})) : {levels:[],settlements:[]}
  ]);
  const mapped = new Set(places.filter(place => !place.demo && !place.district_guide).map(venueKey));
  const entries = [
    ...banking.entries,
    ...branches.map(place => ({...place,officialBranch:true,city:place.address})),
    ...localShops.map(place => ({...place,addressOnly:true,city:place.address})),
    ...healthAddresses.map(place => ({...place,category:'health',addressOnly:true,city:place.address})),
    ...[...nightlifeAddresses.map(place => ({...place,category:'night'})),...sunsari,...fashion]
      .filter(place => place.category === config.category && !mapped.has(venueKey(place)))
      .map(place => ({...place,addressOnly:true})),
    ...places.filter(place => !place.demo && !place.district_guide &&
      (!isNightlife || !place.osm_source || !nonVenueNames.has(place.name)) &&
      (!isEssentials || !/^(?:bhat[\s-]*bhateni|भाट[\s-]*भटेनी)(?:\s|$)/iu.test(place.name)))
  ];
  if (generation !== currentRender) return;
  const byDistrict = Map.groupBy(entries,place => place.district);
  const venues = selected ? byDistrict.get(selected.district) || [] : entries;
  const typeCounts = types ? Map.groupBy(venues,classify) : null;
  const institutionOptions = banking.institutions.map(([,name,group]) => [name,name + ' · ' + group])
    .sort((a,b) => a[0].localeCompare(b[0]));
  main.innerHTML = districtBanner(scenes[selected?.district],config.title,selected ?
    selected.district + ' · ' + selected.province : config.description,
    '<div class="actions spacer"><a class="outline" href="#explore">Nearby places</a>' +
    (isBanking ? '<a class="primary" href="#map/banking' + (selected ? '/' + encodeURIComponent(selected.district) : '') + '">Find nearby ATMs</a>' : '') +
    (selected ? '<a class="outline" href="#nepal/' + encodeURIComponent(selected.district) + '">All district categories</a>' : '') +
    (isFood ? '<a class="outline" href="' + directoryLink('stays',selected?.district,'hotel') + '">Hotels for overnight stays</a>' : '') +
    (isEssentials ? '<a class="outline" href="' + directoryLink('essentials',undefined,'bhat') + '">All Bhat-Bhateni branches</a>' : '') +
    button(state.position ? 'Refresh my location' : 'Use my location for distances','night-location') + '</div>') +
    '<div class="nightlife-layout spacer"><section class="panel stack"><h2>District directory</h2>' +
    '<p class="fine">' + districts.length + ' districts &middot; ' + districts.filter(area => byDistrict.has(area.district)).length +
    ' with listed ' + esc(config.plural) + '</p>' +
    '<label for="night-district-search">Find a district</label><input id="night-district-search" class="standalone-input" type="search" placeholder="District or province">' +
    '<div id="night-district-list" class="night-district-list"></div></section>' +
    '<section class="stack" aria-labelledby="night-title"><div class="section-head"><div><h2 id="night-title">' +
    esc(selected?.district || 'All listed venues') + '</h2><p>' + (selected ? esc(selected.province) + ' &middot; ' : '') +
    venues.length.toLocaleString('en-NP') + (venues.length === 1 ? ' listing' : ' listings') + (state.position ? ' &middot; Straight-line distances' : '') +
    (localities.levels.length ? ' · ' + localities.levels.length + ' local levels · ' + localities.settlements.length + ' mapped settlements' : '') +
    '</p></div></div>' + (isEssentials ? '<p class="fine">Bhat-Bhateni listings link to the <a class="text-link" href="https://www.bbsm.com.np/stores" target="_blank" rel="noopener">official store directory</a>. Upcoming branches are not counted.</p>' : '') + (venues.length ?
      '<div class="form form-grid"><label>' + esc(config.search) + '<input id="night-venue-search" type="search" placeholder="Name, town or district"></label>' +
      (types ? select(isStay ? 'Stay type' : isEssentials || isFashion ? 'Shop type' : isHealth ? 'Facility type' : isNightlife ? 'Venue type' : isBanking ? 'Service type' : 'Dining type','directory-type',[['',isStay ? 'All stays' : isEssentials ? 'All essential shops' : isFashion ? 'All fashion shops' : isHealth ? 'All facilities' : isNightlife ? 'All venues' : isBanking ? 'All services' : 'All dining places'],...types.map(([key,label]) =>
        [key,label + ' (' + (typeCounts.get(key)?.length ?? 0) + ')'])],selectedType) : '') +
      (isBanking ? select('Institution','bank-institution',[['','All institutions'],...institutionOptions]) : '') +
      (localities.levels.length ? select('Municipality or rural municipality','bank-locality',[['','All local levels'],...localities.levels.map(area => [area.code,area.name])]) +
        select('Town or village','bank-settlement',[['','All mapped settlements']]) : '') + '</div>' +
      (localities.levels.length ? '<div id="bank-location-map" class="stack"></div>' : '') +
      '<p id="directory-result-count" class="fine" role="status"></p><div id="night-venues"></div><div>' + button('Show more','more-venues') + '</div>' :
      '<p class="empty">No ' + esc(config.plural) + ' are listed here yet.</p><div><a class="outline" href="https://www.google.com/maps/search/?' +
      esc(new URLSearchParams({api:'1',query:config.terms + ' in ' + (selected ? selected.district + ', ' : '') + 'Nepal'}).toString()) +
      '" target="_blank" rel="noopener">Search in Google Maps</a></div>') +
    '<div>' + button(config.suggest,'suggest-nightlife') + '</div>' +
    '<p class="fine">Counts are Roamly listings, not a complete registry. ' + (isStay ? 'Confirm availability and prices with the property. ' :
      isHealth ? 'Confirm hours and services before traveling. Check the <a class="text-link" href="https://nhfr.mohp.gov.np/home" target="_blank" rel="noopener">Nepal Health Facility Registry</a> or the <a class="text-link" href="https://dams.dda.gov.np/manLogin/searchPharmacy" target="_blank" rel="noopener">Department of Drug Administration pharmacy search</a> for official records. ' :
      'Confirm hours with the venue before going. ') +
    (isBanking ? 'Branch and institution records: <a class="text-link" href="https://www.nrb.org.np/bank-list/" target="_blank" rel="noopener">Nepal Rastra Bank register</a>. ' +
      'Mapped pins and register addresses are separate source records; the same branch may appear in both. ' +
      'ATM pins are not a live signal of cash, hours or accessibility. ' : '') +
    'Map listings: <a class="text-link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>.</p></section></div>';
  const districtSearch = main.querySelector('#night-district-search');
  const directory = main.querySelector('#night-district-list');
  function drawDistricts() {
    const query = districtSearch.value.trim().toLowerCase();
    const matches = districts.filter(area => [area.district,area.province,area.name,area.aliases]
      .some(value => value?.toLowerCase().includes(query)));
    const activeType = main.querySelector('[name="directory-type"]')?.value ?? selectedType;
    directory.innerHTML = '<a href="' + directoryLink(path,undefined,activeType) + '"' + (!selected ? ' aria-current="page"' : '') + '>All districts</a>' +
      matches.map(area => '<a href="' + directoryLink(path,area.district,activeType) + '"' +
        (area === selected ? ' aria-current="page"' : '') + '>' + esc(area.district) +
        '<span>' + ((byDistrict.get(area.district) || []).filter(place => !activeType || classify(place) === activeType).length) + '</span></a>').join('') +
      (matches.length ? '' : '<p class="fine">No districts match.</p>');
  }
  districtSearch.oninput = drawDistricts;
  drawDistricts();
  const venueSearch = main.querySelector('#night-venue-search');
  if (venueSearch) {
    const results = main.querySelector('#night-venues');
    const type = main.querySelector('[name="directory-type"]');
    const institution = main.querySelector('[name="bank-institution"]');
    const locality = main.querySelector('[name="bank-locality"]');
    const settlement = main.querySelector('[name="bank-settlement"]');
    const localMap = main.querySelector('#bank-location-map');
    const more = findAction(main,'more-venues');
    const count = main.querySelector('#directory-result-count');
    const pageSize = 36;
    let shown = 0;
    let matches = [];
    function showMore() {
      const next = matches.slice(shown,shown + pageSize);
      results.querySelector('.cards').insertAdjacentHTML('beforeend',next.map(directoryCard).join(''));
      shown += next.length;
      count.textContent = shown.toLocaleString('en-NP') + ' of ' + matches.length.toLocaleString('en-NP') + ' matching listings';
      more.hidden = shown >= matches.length;
    }
    function drawVenues() {
      const query = venueSearch.value.trim().toLowerCase();
      const area = localities.levels.find(item => item.code === locality?.value);
      const town = settlement?.value ? localities.settlements[Number(settlement.value)] : undefined;
      matches = venues.filter(place => (!type?.value || classify(place) === type.value) &&
        (!area || place.localityCode === area.code) &&
        (!town || (Number.isFinite(place.lat) ? distance(town.lat,town.lon,place) <= 3 :
          [place.address,place.officeName,place.name].some(value => value?.toLowerCase().includes(town.name.toLowerCase())))) &&
        (!institution?.value || (place.institution ? bankName(place.institution) === bankName(institution.value) :
          place.name.toLowerCase().includes(bankName(institution.value)))) &&
        [place.name,place.city,place.district,place.address,place.group,place.code].some(value => value?.toLowerCase().includes(query)));
      results.innerHTML = matches.length ? '<div class="cards"></div>' : '<p class="empty">No listings match these filters.</p>';
      shown = 0;
      count.textContent = '';
      more.hidden = !matches.length;
      if (matches.length) showMore();
      if (localMap) {
        localMap.replaceChildren();
        if (town || area) {
          const service = type?.value === 'atm' ? 'ATMs' : 'banks and ATMs';
          const label = town?.name || area.name;
          const external = 'https://www.google.com/maps/search/?' + new URLSearchParams({api:'1',query:service + ' near ' + label +
            ', ' + selected.district + ', Nepal'});
          const pins = matches.filter(place => Number.isFinite(place.lat) && Number.isFinite(place.lon));
          const center = town || (Number.isFinite(area?.lat) ? area : pins[0]);
          localMap.innerHTML = '<p class="fine">' + (town ? 'Pins within 3 km by straight-line distance; address records match by name. ' : '') +
            'Showing ' + Math.min(pins.length,80) + ' of ' + pins.length + ' matched pins. ' +
            '<a class="text-link" href="' + esc(external) + '" target="_blank" rel="noopener">Search this area in Google Maps</a></p>' +
            '<div class="bank-pin-map"></div>';
          if (center && pins.length) {
            const visible = pins.slice(0,80);
            mapView(localMap.querySelector('.bank-pin-map'),center,visible,{fit:[center,...visible]});
          }
        }
      }
    }
    function updateSettlements() {
      const options = localities.settlements.map((place,i) => ({...place,i}))
        .filter(place => !locality.value || place.localityCode === locality.value)
        .sort((a,b) => a.name.localeCompare(b.name));
      const byName = Map.groupBy(options,place => place.name);
      settlement.replaceChildren(new Option('All mapped settlements',''),...options.map(place =>
        new Option(place.name + ' · ' + place.type + (byName.get(place.name).length > 1 ?
          ' (' + place.lat.toFixed(3) + ', ' + place.lon.toFixed(3) + ')' : ''),String(place.i))));
      drawVenues();
    }
    venueSearch.oninput = drawVenues;
    if (type) type.onchange = () => { drawVenues(); drawDistricts(); };
    if (institution) institution.onchange = drawVenues;
    if (locality && settlement) {
      locality.onchange = updateSettlements;
      settlement.onchange = drawVenues;
      updateSettlements();
    } else drawVenues();
    action(more,showMore);
  }
  action(findAction(main,'night-location'),() => locate(false,false));
  action(findAction(main,'suggest-nightlife'),() => {
    const suggest = () => suggestPlace(selected || state.area,config.category);
    if (needUser(suggest)) suggest();
  });
}
async function nepalPage(generation) {
  const districts = state.session.districts;
  const { province, district, category: chosenCategory, q } = nepalFilters;
  const categoryDirectory = directoryPath(chosenCategory);
  const target = districts.find(area => area.district === district);
  const visibleDistricts = districts.filter(area => !province || area.province === province)
    .sort((a,b) => a.district.localeCompare(b.district));
  const [entries,geometry,scenes,nightlife,sunsari,fashion,banking] = await Promise.all([
    api('/nepal?' + new URLSearchParams(nepalFilters)),
    districtGeometry().catch(() => null),
    target ? districtScenes() : {},
    loadAddresses('nightlife-addresses.json',Boolean(target) && (!chosenCategory || chosenCategory === 'night')),
    loadAddresses('sunsari-addresses.json',district === 'Sunsari'),
    target && (!chosenCategory || chosenCategory === 'fashion') ? api('/fashion-addresses?' + new URLSearchParams({district})) : [],
    target && (!chosenCategory || chosenCategory === 'banking') ? api('/banking-directory?' + new URLSearchParams({district})) : {entries:[]}
  ]);
  if (generation !== currentRender) return;
  const picks = entries.filter(place => !place.district_guide && !place.demo);
  const mapped = new Set(picks.map(venueKey));
  const query = (q || '').trim().toLowerCase();
  const supplemental = [
    ...nightlife.map(place => ({...place,category:'night'})),
    ...sunsari,...fashion,...banking.entries
  ].filter(place => place.district === district && (!chosenCategory || chosenCategory === place.category) &&
    [place.name,place.city,place.address,place.district].some(value => value.toLowerCase().includes(query)) &&
    !mapped.has(venueKey(place)))
    .map(place => ({...place,addressOnly:true}));
  const districtEntries = [...picks,...supplemental];
  const categoryGroups = Map.groupBy(districtEntries,place => place.category);
  const guide = target && entries.find(place => place.district_guide);
  const topSections = state.session.categories.filter(([key]) => !chosenCategory || key === chosenCategory).map(([key,label]) => {
    const matching = categoryGroups.get(key) || [];
    const directory = directoryPath(key);
    return '<section class="stack atlas-category" id="atlas-category-' + esc(key) + '"><div class="section-head"><h2>' +
      (target ? esc(label) + ' (' + matching.length + ')' : 'Top ' + esc(label)) + '</h2>' +
      (target && directory ? '<a class="text-link" href="' + directoryLink(directory,district) + '">Open directory</a>' : '') +
      '</div>' + (matching.length ? '<div class="cards">' + matching.slice(0,5).map(directoryCard).join('') + '</div>' :
        '<p class="muted">No named places are listed in this category for the selected filters.</p>') +
      (target && matching.length > 5 ? '<details class="panel" data-atlas-category="' + esc(key) + '"><summary>Show ' +
        (matching.length - 5) + ' more ' + esc(label.toLowerCase()) + '</summary><div class="spacer"></div></details>' : '') +
      '</section>';
  }).join('');
  main.innerHTML = (target ? districtBanner(scenes[target.district],target.district,target.province,
    '<div class="actions spacer"><a class="outline" href="#explore">Back to nearby</a><a class="outline" href="#mountains">Mountains &amp; Treks</a></div>') :
    '<div class="section-head"><div><h1>Explore Nepal</h1><p>77 districts across seven provinces.</p></div><div class="actions"><a class="outline" href="#explore">Back to nearby</a><a class="primary" href="#mountains">Mountains &amp; Treks</a></div></div>') +
    '<form class="form panel spacer"><div class="form-grid">' + input('Search destinations','q','search',q || '') +
    select('Province','province',[['','All provinces'],...state.session.provinces.map(name => [name,name])],province) +
    select('District','district',[['','All districts'],...visibleDistricts.map(area => [area.district,area.district])],district) +
    select('Category','category',[['','All categories'],...state.session.categories.map(([key,label]) => [key,label])],chosenCategory) +
    '</div><div class="actions"><button class="primary">Show destinations</button>' +
    button(state.position ? 'Refresh my location' : 'Use my location for distances','atlas-location') +
    ((province || district || chosenCategory || q) ? button('Reset filters','reset-nepal','ghost') : '') + '</div></form>' +
    '<section class="panel stack spacer" aria-labelledby="atlas-title"><div class="section-head"><div><h2 id="atlas-title">Nepal district map</h2><p>' +
    (target ? esc(target.district + ' · ' + target.province) : visibleDistricts.length + ' districts · Select a district to explore') +
    '</p></div><div class="actions"><button type="button" class="chip ' + (!nepalMapPlaces ? 'on' : '') +
    '" aria-pressed="' + !nepalMapPlaces + '" data-atlas="districts">Districts</button><button type="button" class="chip ' + (nepalMapPlaces ? 'on' : '') +
    '" aria-pressed="' + nepalMapPlaces + '" data-atlas="places">Places</button>' +
    (target ? button('Search nearby from district centre','district-nearby') : '') + '</div></div>' +
    '<div class="atlas-layout"><div class="nepal-atlas" id="nepal-atlas">' + (geometry ? '' : '<p>The map is unavailable. Select a district from the list.</p>') +
    '</div><div class="atlas-directory"><label for="district-lookup">Find a district</label><input class="standalone-input" id="district-lookup" type="search" placeholder="Search districts or towns">' +
    '<p class="fine" id="district-count" role="status"></p><div id="atlas-list" class="atlas-list"></div></div></div>' +
    '<p class="fine">District colours indicate provinces. Place pins follow the selected filters. Boundaries are simplified for orientation. ' +
    '<a class="text-link" href="https://github.com/mesaugat/geoJSON-Nepal" target="_blank" rel="noopener">Boundary data</a> · ' +
    '<a class="text-link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></p></section>' +
    '<div class="section-head spacer"><div><h2>' + (target ? 'Explore ' + esc(district) + ' by category' : 'Top places by category') + '</h2><p role="status">' +
    districtEntries.length + (districtEntries.length === 1 ? ' listed place' : ' listed places') +
    (supplemental.length ? ' · ' + supplemental.length + ' address-only' : '') + (state.position ? ' · Distances are straight-line' : '') +
    '</p></div>' + (categoryDirectory ? '<a class="outline" href="' + directoryLink(categoryDirectory,district) + '">' +
      esc(directories[categoryDirectory].title) + ' directory</a>' : '') +
    (guide ? '<a class="outline" href="#place/' + guide.id + '">District guide</a>' : '') +
    '</div><div class="stack">' + topSections + '</div>' +
    (!target && picks.length ? '<details class="panel spacer" id="all-nepal-places"><summary>All ' + picks.length + ' listed places</summary><div class="spacer"></div></details>' : '');
  for (const section of main.querySelectorAll('[data-atlas-category]')) section.ontoggle = () => {
    const results = section.lastElementChild;
    if (section.open && !results.childElementCount) {
      results.innerHTML = '<div class="cards">' + categoryGroups.get(section.dataset.atlasCategory).slice(5).map(directoryCard).join('') + '</div>';
    }
  };
  const allPlaces = main.querySelector('#all-nepal-places');
  if (allPlaces) allPlaces.ontoggle = () => {
    const results = allPlaces.querySelector('div');
    if (allPlaces.open && !results.childElementCount) results.innerHTML = cards(picks);
  };
  function choose(area) {
    nepalFilters = { ...nepalFilters,province:area.province,district:area.district };
    void render();
  }
  const map = main.querySelector('#nepal-atlas');
  function draw() {
    const mapPicks = district ? picks : state.session.categories.flatMap(([key]) => picks.filter(place => place.category === key).slice(0,10));
    if (geometry) drawNepalAtlas(map,geometry,districts,mapPicks,{ district,province,showPlaces:nepalMapPlaces,choose });
  }
  draw();
  for (const toggle of main.querySelectorAll('[data-atlas]')) action(toggle,() => {
    nepalMapPlaces = toggle.dataset.atlas === 'places';
    for (const item of main.querySelectorAll('[data-atlas]')) {
      const active = (item.dataset.atlas === 'places') === nepalMapPlaces;
      item.classList.toggle('on',active);
      item.setAttribute('aria-pressed',String(active));
    }
    draw();
  });
  const districtInput = main.querySelector('#district-lookup');
  const directory = main.querySelector('#atlas-list');
  function listDistricts() {
    const lookup = districtInput.value.trim().toLowerCase();
    const matches = visibleDistricts.filter(area => [area.district,area.name,area.aliases]
      .some(value => value?.toLowerCase().includes(lookup)));
    main.querySelector('#district-count').textContent = matches.length + ' of ' + visibleDistricts.length + ' districts';
    directory.replaceChildren(...matches.map(area => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'outline';
      item.textContent = area.district + ' · ' + area.province;
      item.setAttribute('aria-pressed',String(district === area.district));
      action(item,() => choose(area));
      return item;
    }));
  }
  listDistricts();
  districtInput.oninput = listDistricts;
  const filters = main.querySelector('form');
  action(findAction(main,'atlas-location'),() => locate(false,false));
  filters.elements.province.onchange = () => {
    const values = Object.fromEntries(new FormData(filters));
    nepalFilters = { ...values,district:'' };
    void render();
  };
  form(filters,values => { nepalFilters = values; return render(); });
  action(findAction(main,'reset-nepal'),() => { nepalFilters = {}; return render(); });
  action(findAction(main,'district-nearby'),() => {
    state.category = chosenCategory || '';
    state.query = '';
    state.open = false;
    activateArea(target);
    go('explore');
  });
}
async function discoveryPage(page, generation) {
  const params = new URLSearchParams({ lat:state.area.lat,lon:state.area.lon,radius:state.radius,category:state.category,q:state.query,open:state.open ? 1 : 0,area:state.area.name });
  if (page === 'map' && state.category === 'banking' && location.hash.startsWith('#map/banking')) params.set('service','atm');
  const [result,scenes] = await Promise.all([api('/discover?' + params),districtScenes()]);
  const district = state.area.district || result.district;
  const showFashionAddresses = state.category === 'fashion' && !state.open && Boolean(district);
  const [fashion,sunsari,nightlife] = await Promise.all([
    showFashionAddresses ? api('/fashion-addresses?' + new URLSearchParams({district})) : [],
    loadAddresses('sunsari-addresses.json',showFashionAddresses && district === 'Sunsari'),
    loadAddresses('nightlife-addresses.json',state.category === 'night' && Boolean(district))
  ]);
  if (generation !== currentRender) return;
  const display = [...result.top,...result.rest,...result.sponsored];
  const displayedNames = new Set(display.map(venueKey));
  const query = state.query.toLowerCase();
  const districtFashion = [...fashion,...sunsari].filter(place => place.category === 'fashion' && place.district === district &&
    !displayedNames.has(venueKey(place)) && [place.name,place.city,place.address].some(value => value.toLowerCase().includes(query)));
  const localNightlife = nightlife.filter(place => place.district === district &&
    !displayedNames.has(venueKey({...place,category:'night'})) &&
    [place.name,place.city,place.address].some(value => value.toLowerCase().includes(query)))
    .sort((a,b) => Number(b.city === state.area.name) - Number(a.city === state.area.name));
  const featured = state.session.featured;
  const collection = !state.category && !state.query && featured?.name ?
    [...result.top,...result.rest].filter(place => place.category === featured.category).slice(0,4) : [];
  const filterTitle = state.category ? 'Top ' + (result.top.length || 'results') + ' · ' + category(state.category) : 'Top 5 Near You';
  const categoryDirectory = directoryPath(state.category);
  const scene = scenes[state.area.district || result.district];
  main.innerHTML = '<section class="hero district-hero discovery-hero">' + sceneImage(scene) + '<div class="hero-copy"><span class="location-note">' + icon('pin') + esc(state.area.label) +
    '</span><h1>Find somewhere<br>worth going.</h1><p>Explore places, food, and things to do near you.</p><form class="search" role="search">' +
    icon('search') + '<input name="q" type="search" placeholder="Try momos, coffee, or a viewpoint" aria-label="Search nearby places" value="' +
    esc(state.query) + '"><button class="primary">Search</button></form></div>' + sceneCredit(scene) + '</section>' +
    (state.session.announcement ? '<p class="announcement">' + esc(state.session.announcement) + '</p>' : '') +
    '<div class="section-head"><a class="outline" href="#nepal">' + icon('map') + 'Nepal map · 77 districts</a></div>' +
    (!savedLocal('askedLocation') && state.area.name === 'Kathmandu' ?
      '<div class="location-banner"><span>' + esc(state.session.onboarding || 'Use your current location to explore nearby.') + '</span>' +
      button('Use my location','first-location') + '</div>' : '') +
    '<nav class="categories" aria-label="Place categories">' + [['','All'],['mountains','Mountains & Treks'],...state.session.categories].map(([key,label]) =>
      key === 'mountains' ? '<a class="category-link" href="#mountains">' + icon(key) + esc(label) + '</a>' :
      '<button type="button" data-category="' + esc(key) + '" aria-pressed="' + (state.category === key) + '">' + icon(key || 'explore') + esc(label) + '</button>').join('') +
    '</nav>' + (categoryDirectory ? '<div class="actions spacer">' +
      (district ? '<a class="outline" href="' + directoryLink(categoryDirectory,district) + '">' +
      esc(directories[categoryDirectory].title + ' in ' + district) + '</a>' : '') +
      '<a class="outline" href="' + directoryLink(categoryDirectory) + '">' +
      esc(directories[categoryDirectory].title) + ' in all 77 districts</a></div>' : '') +
    '<section aria-labelledby="top-title"><div class="section-head"><div><h2 id="top-title">' + esc(filterTitle) +
    '</h2><p>Within ' + state.radius + ' km · straight-line distance</p></div>' + (result.top.length < 5 ? expansion() : '') + '</div>' +
    (page === 'map' ? '<div id="map-journey"></div>' : result.top.length ? cards(result.top) :
      '<p class="empty">' + (state.open ? 'No mapped places within this radius are listed as open now.' :
        localNightlife.length ? 'No mapped venues match this radius. See address listings below.' : 'No nearby places match these filters.') + '</p>') +
    '</section><div class="filters"><button id="open-now" class="chip ' + (state.open ? 'on' : '') + '" aria-pressed="' + state.open + '">Open now</button>' +
    (state.query ? button('Clear search','clear-search','ghost') : '') +
    (state.radius !== state.session.radius ? button('Reset radius','reset-radius','ghost') : '') +
    (state.category === 'banking' ? button('Use my location for nearby ATMs','banking-location') : '') +
    '<a class="outline push" href="#' + (page === 'map' ? 'explore' : 'map') + '">' + icon(page === 'map' ? 'list' : 'map') + (page === 'map' ? 'List view' : 'Map view') + '</a></div>' +
    (page === 'map' ? (display.length ? '<section><div class="section-head"><h2>Places on the map</h2></div>' + cards(display) + '</section>' :
      '<p class="empty">No places match these filters. Expand the radius or change the area.</p>') :
      (result.rest.length ? '<section class="spacer"><div class="section-head"><h2>More nearby</h2></div>' + cards(result.rest) + '</section>' : '') +
      (collection.length ? '<section class="spacer"><div class="section-head"><h2>' + esc(featured.name) + '</h2></div>' + cards(collection) + '</section>' : '') +
      (result.sponsored.length ? '<section class="spacer"><div class="section-head"><h2>Sponsored</h2></div>' + cards(result.sponsored) + '</section>' : '')) +
    (districtFashion.length ? '<section class="spacer"><div class="section-head"><div><h2>More fashion shops in ' + esc(district) +
    '</h2><p>Address listings · not filtered by distance</p></div><a class="outline" href="' + directoryLink('fashion',district) +
    '">See all district shops</a></div><div class="cards">' + districtFashion.slice(0,12).map(place =>
      directoryCard({...place,addressOnly:true})).join('') + '</div></section>' : '') +
    (localNightlife.length ? '<section class="spacer" aria-labelledby="night-address-title"><div class="section-head"><div>' +
      '<h2 id="night-address-title">Clubs &amp; pubs in ' + esc(district) + '</h2>' +
      '<p>Address listings · not filtered by distance or Open now. Check hours with the venue.</p></div>' +
      '<a class="outline" href="' + directoryLink('nightlife',district) + '">See district nightlife</a></div><div class="cards">' +
      localNightlife.slice(0,12).map(place => directoryCard({...place,category:'night',addressOnly:true})).join('') + '</div></section>' : '');
  if (page === 'map') mapJourney(main.querySelector('#map-journey'),display.slice(0,80),() => generation === currentRender);
  const categoryBar = main.querySelector('.categories');
  const activeCategory = categoryBar.querySelector('[aria-pressed=true]');
  if (activeCategory) categoryBar.scrollLeft = Math.max(0,activeCategory.offsetLeft - categoryBar.offsetLeft - categoryBar.clientWidth / 3);
  form(main.querySelector('.search'), data => { state.query = data.q.trim(); return render(); });
  for (const item of main.querySelectorAll('[data-category]')) action(item,() => { state.category = item.dataset.category; return render(); });
  for (const item of main.querySelectorAll('.expand-search')) action(item,() => { state.radius = Math.min(state.radius * 2,100); return render(); });
  action(main.querySelector('#open-now'),() => { state.open = !state.open; return render(); });
  action(findAction(main,'clear-search'),() => { state.query = ''; return render(); });
  action(findAction(main,'reset-radius'),() => { state.radius = state.session.radius; return render(); });
  action(findAction(main,'first-location'),() => { setLocal('askedLocation',true); locate(); });
  action(findAction(main,'banking-location'),() => locate());
}
export function report(kind,target) {
  if (!needUser(() => report(kind,target))) return;
  promptForm('Report ' + (kind === 'review-report' ? 'a review' : 'a listing'),reasonField(),'Send report',async data => {
    await api('/report',{ kind,target,reason:data.reason });
    toast('Report sent for moderation.');
  });
}
async function placePage(id,generation) {
  const place = await api('/places/' + id);
  if (generation !== currentRender) return;
  if (place.redirect) return go('place/' + place.redirect);
  const user = state.session.user;
  const own = place.reviews.find(review => review.user_id === user?.id);
  const addReview = () => {
    if (!needUser(() => go('place/' + id))) return;
    promptForm(own ? 'Edit your review' : 'Write a review',
      select('Rating','stars',[[5,'5 stars'],[4,'4 stars'],[3,'3 stars'],[2,'2 stars'],[1,'1 star']],own?.stars || 5) +
      textarea('Review','body',own?.body || '',true) + input('Photo URL (optional)','photo','url',own?.photo || ''),'Publish review',
      async data => { await api('/places/' + id + '/review',data); await render(); toast('Review published.'); });
  };
  const breakdown = [5,4,3,2,1].map(stars => {
    const total = place.reviews.filter(item => item.stars === stars).length;
    return '<label>' + stars + ' <progress value="' + total + '" max="' + Math.max(place.reviews.length,1) + '"></progress><span>' + total + '</span></label>';
  }).join('');
  const slots = place.slots.filter(slot => slot.remaining > 0);
  const planned = tripStops().some(stop => Number(stop.id) === Number(id));
  const categoryDirectory = directoryPath(place.category);
  const back = categoryDirectory ? directoryLink(categoryDirectory,place.district) : place.editorial_rank || place.osm_source ? '#nepal' : '#explore';
  main.innerHTML = '<a class="text-link" href="' + back + '">← ' + (categoryDirectory ? esc(directories[categoryDirectory].title) : 'Back to Explore') +
    '</a><div class="spacer">' + placeArtwork(place,true) + '</div>' +
    '<div class="detail-summary"><div class="row"><span class="badge">' + esc(category(place.category)) + '</span>' +
    (place.verified_at ? '<span class="badge">Verified place</span>' : '') +
    (place.demo ? '<span class="badge amber">Demo listing</span>' : '') + (place.sponsored ? '<span class="badge amber">Sponsored</span>' : '') +
    (place.editorial_rank ? '<span class="badge">Curated · ' + esc(place.province) + '</span>' : '') +
    (place.osm_source ? '<span class="badge">Mapped place</span>' : '') +
    '</div><h1 class="detail-title">' + esc(place.name) + '</h1><p class="muted">' + esc(place.address + ', ' + place.city) + '</p><div class="actions">' +
    '<a class="primary" data-track="directions" id="place-directions" href="' + esc(directionsUrl(place,state.position,routeMode)) + '" target="_blank" rel="noopener">' + icon('pin') + 'Directions</a>' +
    (place.editorial_rank || place.osm_source ? button('Explore nearby','nearby-from-place') : '') +
    (planned ? '<a class="outline" href="#trip">View trip plan</a>' : button('Add to trip','add-trip')) +
    (place.bookable && slots.length && state.session.sandbox ? button('Book','book','primary') : '') +
    (place.phone ? '<a class="outline" data-track="contact" href="tel:' + esc(place.phone) + '">Call ' + esc(place.phone) + '</a>' : '') +
    (place.website ? '<a class="outline" data-track="contact" target="_blank" rel="noopener" href="' + esc(place.website) + '">' +
      (place.category === 'banking' && bankingType(place) === 'atm' ? 'ATM locator source' : 'Website') + '</a>' : '') +
    button(place.saved ? 'Remove from My Day' : 'Save to My Day','save') + '</div>' +
    '<div class="actions spacer">' + select('Travel mode','route-mode',[['','Choose in Maps'],['driving','Driving'],['walking','Walking'],['bicycling','Cycling']],routeMode) +
    button(state.position ? 'Refresh my location' : 'Use my location','place-location') + '</div><p class="fine">' +
    (state.position ? distanceFromHere(place) + ' in a straight line. ' : '') + 'Google Maps shows route distance and travel time where available.</p></div>' +
    '<div class="detail-layout"><div class="stack"><section class="panel stack"><h2>About this place</h2><p>' + esc(place.description) + '</p>' +
    (place.osm_source ? '<p class="fine">Source: <a class="text-link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">' +
      '© OpenStreetMap contributors</a>. Confirm opening hours and access before visiting.</p>' : '') +
    (place.amenities ? '<p><strong>Amenities</strong> ' + esc(place.amenities) + '</p>' : '') +
    (place.offer ? '<p class="badge amber">' + esc(place.offer) + '</p>' : '') + '</section><section class="panel stack"><div class="section-head"><div><h2>Reviews</h2><p>' +
    (place.review_count ? place.rating.toFixed(1) + ' ★ · ' + place.review_count + ' ratings' : 'No ratings yet') + '</p></div>' + button(own ? 'Edit review' : 'Write review','review') + '</div>' +
    (place.demo ? '<p class="fine">Demo ratings are illustrative. The breakdown counts reviews posted here.</p>' : '') + '<div class="breakdown" aria-label="Rating breakdown">' + breakdown + '</div>' +
    place.reviews.map(review => '<article class="review"><div class="row"><strong>' + esc(review.name) + '</strong><span class="star">' + '★'.repeat(review.stars) + '</span>' +
    (review.verified ? '<span class="badge">Verified booking</span>' : '') + '</div><p class="fine">' + esc(date(review.created)) + '</p><p>' + esc(review.body) + '</p>' +
    (review.photo ? '<img src="' + photo(review.photo) + '" alt="Review photo" referrerpolicy="no-referrer" loading="lazy">' : '') + (review.reply ? '<p class="reply"><strong>Owner reply</strong><br>' + esc(review.reply) + '</p>' : '') +
    '<div class="actions">' + (review.user_id === user?.id ? button('Delete my review','delete-review') : button('Report review','report-' + review.id,'ghost')) + '</div></article>').join('') +
    '</section></div><aside class="panel stack"><h2>Visit details</h2><p><strong>Price</strong> ' +
    (place.price ? 'From ' + money(place.price) : place.editorial_rank || place.osm_source ? 'Confirm local prices and fees' : 'Free / price varies') +
    '</p><p><strong>Hours</strong> ' + (place.opens && place.closes ? (place.opens === place.closes ? 'Open 24 hours' : esc(place.opens + '–' + place.closes)) : 'Hours unavailable') +
    '</p><div id="detail-map"></div>' + button('Report listing','report-listing','ghost') +
    (!place.editorial_rank && !place.business_id && !['visit','nature'].includes(place.category) ? button('Claim this business','claim','ghost') : '') + '</aside></div>';
  mapView(main.querySelector('#detail-map'),place,[],{small:true});
  action(findAction(main,'place-location'),() => locate(false,false));
  main.querySelector('[name="route-mode"]').onchange = event => {
    routeMode = event.target.value;
    main.querySelector('#place-directions').href = directionsUrl(place,state.position,routeMode);
  };
  action(findAction(main,'nearby-from-place'),() => {
    state.category = '';
    state.query = '';
    state.open = false;
    activateArea({ name:place.name,label:place.name + ' · ' + place.province,district:place.district,lat:place.lat,lon:place.lon });
    go('explore');
  });
  action(findAction(main,'add-trip'),async () => {
    const stops = tripStops();
    if (!stops.some(stop => Number(stop.id) === Number(id)) &&
        !saveTrip([...stops,{id:place.id,name:place.name,city:place.city,lat:place.lat,lon:place.lon}])) return;
    await render();
    main.querySelector('a[href="#trip"]')?.focus();
    toast('Added to your trip plan.');
  });
  for (const item of main.querySelectorAll('[data-track]')) item.onclick = () => { void api('/places/' + id + '/activity',{kind:item.dataset.track}).catch(() => {}); };
  const save = async () => {
    if (!needUser(save)) return;
    await api('/places/' + id + '/save',{saved:!place.saved});
    await render();
    toast(place.saved ? 'Removed from My Day.' : 'Saved to My Day.');
  };
  action(findAction(main,'save'),save);
  action(findAction(main,'review'),addReview);
  action(findAction(main,'delete-review'),() => promptForm('Delete your review','<p>Your rating will be removed from this listing.</p>','Delete review',async () => {
    await api('/places/' + id + '/review',{},'DELETE'); await render();
  }));
  action(findAction(main,'report-listing'),() => report('listing-report',id));
  for (const review of place.reviews) action(findAction(main,'report-' + review.id),() => report('review-report',review.id));
  action(findAction(main,'claim'),async () => {
    if (!needUser()) return;
    if (!state.session.business) return toast('Apply for business access from your profile first.');
    const businesses = await api('/business');
    promptForm('Claim this business',select('Business','business',businesses.filter(item => item.role === 'owner').map(item => [item.id,item.name])) +
      textarea('Evidence of ownership','reason','',true),'Submit claim',async data => {
      await api('/places/' + id + '/claim',data);
      toast('Claim sent for review.');
    });
  });
  const book = () => {
    if (!needUser(book)) return;
    promptForm('Reserve a time',select('Available time in Nepal','slot',slots.map(slot => [slot.id,date(slot.starts) + ' · ' + slot.remaining + ' remaining'])) +
      input('Coupon (optional)','coupon','text','','maxlength="32"') +
      '<p class="fine">Sandbox booking · ' + money(place.price) + ' · No funds move.</p>','Continue to sandbox checkout',async data => {
      const payment = await api('/book',data);
      go('payment/' + payment.id);
    });
  };
  action(findAction(main,'book'),book);
}
async function savedPage(generation) {
  if (!state.session.user) return guestPage('My Day','Sign in to save places and plan a local outing.');
  const saved = await api('/saved');
  if (generation !== currentRender) return;
  main.innerHTML = '<div class="section-head"><div><h1>My Day</h1><p>Your saved places for a local outing.</p></div><a class="outline" href="#explore">Explore nearby</a></div>' +
    (saved.length ? cards(saved) : '<p class="empty">Your list is empty. Save a place from its detail page.</p>');
}
function guestPage(title,description) {
  main.innerHTML = '<div class="panel stack"><h1>' + esc(title) + '</h1><p>' + esc(description) + '</p><div class="actions">' +
    button('Sign in','sign-in','primary') + button('Create an account','register') + '</div></div>';
  action(findAction(main,'sign-in'),() => signIn());
  action(findAction(main,'register'),() => authDialog(true));
}
function suggestPlace(area,venueCategory = '') {
  const path = directoryPath(venueCategory);
  promptForm(path ? directories[path].suggest : 'Suggest a public place',
    input('Place name','name','text','','required') +
    (path ? '<p class="fine">Enter the property’s exact map coordinates so it appears in the right district.</p>' :
      select('Category','category',[['visit','Sightseeing'],['nature','Nature'],['activities','Activities']])) +
    input('City','city','text',area.name,'required') + input('Address','address','text','','required') +
    '<div class="form-grid">' + input('Latitude','lat','number',path ? '' : area.lat,'step="any" min="-90" max="90" required') +
    input('Longitude','lon','number',path ? '' : area.lon,'step="any" min="-180" max="180" required') + '</div>' +
    textarea('Description','description','',true) + input('Photo URL (optional)','photo','url'),'Send suggestion',async data => {
      await api('/suggest',path ? {...data,category:venueCategory} : data);
      await render();
      toast('Suggestion sent for moderation.');
    });
}
async function profilePage(generation) {
  const user = state.session.user;
  if (!user) return guestPage('Your profile','Sign in to keep track of trips, reviews, and bookings.');
  const profile = await api('/profile');
  if (generation !== currentRender) return;
  const details = profile.details;
  const initials = details.name.trim().split(/\s+/u).slice(0,2).map(word => [...word][0]).join('').toLocaleUpperCase();
  const rows = [['Email',details.email],['Phone',details.phone],['Hometown',details.hometown],
    ['Account role',roleLabel(details.role)],['Account status',details.status === 'active' ? 'Active' : details.status],
    ['Member since',date(details.created)],
    ['Account verification',details.verified_at ? 'Verified' : 'Not verified'],
    ['Travel interest',details.favoriteCategory ? category(details.favoriteCategory) : '']];
  main.innerHTML = '<div class="stack profile-dashboard"><section class="page-banner profile-banner"><div class="profile-heading">' +
    '<div class="profile-avatar" aria-hidden="true">' + esc(initials) + '</div><div><p>Your Roamly profile</p><h1>' +
    esc(details.name) + '</h1></div></div><div class="actions">' + button('Edit profile','edit-profile') +
    button('Sign out','logout') + '</div></section>' +
    '<nav class="profile-shortcuts" aria-label="Travel shortcuts"><a class="panel" href="#saved">' + icon('saved') +
    '<strong>Saved places</strong><span>' + profile.savedCount + ' saved</span></a><a class="panel" href="#trip">' + icon('trip') +
    '<strong>Trip plan</strong><span>' + tripStops().length + ' stops on this device</span></a>' +
    '<a class="panel" href="#nepal">' + icon('map') + '<strong>Explore Nepal</strong><span>Browse 77 districts</span></a></nav>' +
    '<div class="profile-grid"><section class="panel stack"><h2>Account details</h2><dl class="profile-details">' +
    rows.map(([label,value]) => '<div><dt>' + esc(label) + '</dt><dd>' + esc(value || 'Not added') + '</dd></div>').join('') +
    '</dl><div><h3>About me</h3><p class="profile-bio">' + esc(details.bio || 'No bio yet.') + '</p></div>' +
    (details.favoriteCategory ? '<div>' + button('Explore ' + category(details.favoriteCategory),'explore-interest') + '</div>' : '') +
    '</section><div class="stack"><section class="panel stack"><h2>PAN reference</h2><p>' +
    (details.panLast4 ? 'Ending in <strong>' + esc(details.panLast4) + '</strong>' : 'Not added') +
    '</p><p class="fine">Optional. Only the last four digits are stored. This is private and does not verify your PAN.</p><div class="actions">' +
    button(details.panLast4 ? 'Update PAN reference' : 'Add PAN reference','edit-pan') +
    (details.panLast4 ? button('Remove PAN reference','remove-pan','ghost') : '') + '</div></section>' +
    '<section class="panel stack"><h2>Help &amp; access</h2><div class="actions">' + (state.session.business ? '<a class="primary" href="#business">Business Dashboard</a>' : button('Apply for business access','apply')) +
    (commandRoles.includes(user.role) ? '<a class="primary" href="#admin">Command Center</a>' : '') +
    button('Suggest a public place','suggest') + button('Contact support','support') + '</div>' +
    (state.session.help ? '<details><summary>Help</summary><p>' + esc(state.session.help) + '</p></details>' : '') + '</section></div></div>' +
    '<section class="panel stack"><h2>Bookings</h2>' + (profile.bookings.length ? profile.bookings.map(item =>
      '<div class="dash-card"><strong>' + esc(item.name) + '</strong><p>' + esc(date(item.starts)) + ' · ' + money(item.amount) + ' · ' + esc(item.state) +
      '</p><div class="actions">' + (item.state === 'pending' ? '<a class="outline" href="#payment/' + item.payment_id + '">Continue payment</a>' : '') +
      (item.state === 'confirmed' ? button('Cancel booking','cancel-' + item.id) : '') + '</div></div>').join('') : '<p class="muted">You have no bookings.</p>') +
    '</section><section class="panel stack"><h2>Recent reviews</h2>' +
    (profile.recentReviews.length ? profile.recentReviews.map(review => '<div class="dash-card"><a class="text-link" href="#place/' +
      review.place_id + '">' + esc(review.name) + '</a><p class="fine">' + review.stars + '/5 &middot; ' + esc(date(review.updated)) +
      '</p><p>' + esc(review.body) + '</p></div>').join('') : '<p class="muted">You haven’t posted any public reviews yet.</p>') +
    '</section>' + (profile.moderatedReviews.length ? '<section class="panel stack"><h2>Moderated reviews</h2>' +
      profile.moderatedReviews.map(item => '<div class="dash-card"><strong>' + esc(item.name) + '</strong><p>' + esc(item.body) + '</p><div>' +
        button('Appeal review decision','appeal-' + item.id) + '</div></div>').join('') + '</section>' : '') +
    '<section class="panel stack"><h2>Requests and notifications</h2>' +
    [...profile.requests.map(item => ({message:item.kind + ' · ' + item.state + (item.reason ? ' · ' + item.reason : ''),created:item.created})),
      ...profile.notifications].map(item => '<div class="dash-card"><p>' + esc(item.message) + '</p><p class="fine">' + esc(date(item.created)) + '</p></div>').join('') +
    (!profile.notifications.length && !profile.requests.length ? '<p class="muted">No updates yet.</p>' : '') + '</section></div>';
  action(findAction(main,'logout'),async () => { await api('/logout',{}); await refreshSession(); go('welcome'); });
  action(findAction(main,'edit-profile'),() => promptForm('Edit profile',
    '<p class="fine">Your name also appears on reviews you post. The other details here are private.</p>' +
    input('Name','name','text',details.name,'required maxlength="120" autocomplete="name"') +
    input('Phone (optional)','phone','tel',details.phone,'maxlength="35" autocomplete="tel"') +
    input('Hometown (optional)','hometown','text',details.hometown,'maxlength="100"') +
    '<label>About me<textarea name="bio" maxlength="500">' + esc(details.bio) + '</textarea></label>' +
    select('Travel interest','favoriteCategory',[['','No preference'],...state.session.categories.map(([key,label]) => [key,label])],details.favoriteCategory),
    'Save profile',async values => {
      await api('/profile',values,'PUT');
      await refreshSession();
      await render();
      toast('Profile saved.');
    }));
  const savePan = async last4 => {
    await api('/profile/pan',{last4},'PUT');
    await render();
    toast(last4 ? 'PAN reference saved.' : 'PAN reference removed.');
  };
  action(findAction(main,'edit-pan'),() => promptForm('PAN reference',
    '<p>For your privacy, enter only the last four digits of your PAN.</p>' +
    input('Last four PAN digits','last4','text','','required pattern="[0-9]{4}" maxlength="4" inputmode="numeric" autocomplete="off"'),
    'Save PAN reference',values => savePan(values.last4)));
  action(findAction(main,'remove-pan'),() => promptForm('Remove PAN reference',
    '<p>This clears the saved PAN ending from your profile.</p>','Remove reference',() => savePan('')));
  action(findAction(main,'explore-interest'),() => {
    state.category = details.favoriteCategory;
    state.query = '';
    state.open = false;
    go('explore');
  });
  for (const item of profile.moderatedReviews) action(findAction(main,'appeal-' + item.id),() =>
    promptForm('Appeal the review decision',reasonField(),'Send appeal',async data => {
      await api('/reviews/' + item.id + '/appeal',data);
      await render();
      toast('Appeal sent for review.');
    }));
  action(findAction(main,'apply'),() => promptForm('Apply for business access',input('Business name','name','text','','required'),'Submit application',async data => {
    await api('/application',data); await render(); toast('Application sent.');
  }));
  action(findAction(main,'support'),() => promptForm('Contact support',textarea('How can we help? Include the record or report ID if you have one.','reason','',true),'Send to support',async data => {
    await api('/support',data); await render(); toast('Support request sent.');
  }));
  action(findAction(main,'suggest'),() => suggestPlace(state.area));
  for (const item of profile.bookings) action(findAction(main,'cancel-' + item.id),() => promptForm('Cancel booking',
    '<p>This releases your spot and creates a refund request for review.</p>','Cancel booking',async () => {
      await api('/bookings/' + item.id + '/status',{state:'canceled'}); await render();
    }));
}
async function paymentPage(id,generation) {
  const payment = await api('/payment/' + id);
  if (generation !== currentRender) return;
  main.innerHTML = '<section class="panel stack"><div><span class="badge amber">Local sandbox · no real charge</span></div><h1>Sandbox checkout</h1><p>' +
    esc(payment.kind) + ' · ' + money(payment.amount) + (payment.discount ? ' after ' + money(payment.discount) + ' discount' : '') +
    '</p><p role="status"><strong>Payment status</strong> ' + esc(payment.state) + '</p>' +
    (payment.state === 'succeeded' ? '<p class="fine">Sandbox receipt #' + payment.id + ' · ' + esc(date(payment.created)) + '</p>' : '') + '<div class="actions">' +
    (payment.state === 'pending' ? [['succeeded','Simulate successful payment'],['failed','Simulate failure'],['canceled','Cancel payment'],['expired','Simulate expiry']]
      .map(([key,label]) => button(label,key,key === 'succeeded' ? 'primary' : 'outline')).join('') : '<a class="primary" href="#profile">View bookings and updates</a>') + '</div></section>';
  for (const outcome of ['succeeded','failed','canceled','expired']) action(findAction(main,outcome),async () => {
    await api('/payment/' + id + '/simulate',{outcome}); await render();
  });
}
export async function render() {
  const generation = ++currentRender;
  const routeChanged = lastRouteHash !== location.hash;
  lastRouteHash = location.hash;
  const [page,id,type] = (location.hash.slice(1) || (state.session.user ? 'explore' : 'welcome')).split('/');
  nav(page);
  try {
    if (page === 'welcome') {
      if (state.session.user) go('profile');
      else welcomePage();
    }
    else if (page === 'explore' || page === 'map') {
      if (routeChanged && id === 'banking') {
        state.category = 'banking';
        state.query = '';
        state.open = false;
        const area = state.session.districts.find(district => encodeURIComponent(district.district) === type);
        if (area) { activateArea(area); return; }
      }
      await discoveryPage(page,generation);
    }
    else if (page === 'nepal') {
      const selected = id && state.session.districts.find(area => encodeURIComponent(area.district) === id);
      if (selected && routeChanged) {
        nepalFilters = {district:selected.district,province:selected.province};
      }
      await nepalPage(generation);
    }
    else if (page === 'mountains') await mountainPage(id,() => generation === currentRender);
    else if (page === 'photo-credits') photoCreditsPage();
    else if (Object.hasOwn(directories,page)) await districtDirectory(page,id,generation,type);
    else if (page === 'place' && /^\d+$/.test(id)) await placePage(id,generation);
    else if (page === 'saved') await savedPage(generation);
    else if (page === 'trip') await tripPage(() => generation === currentRender);
    else if (page === 'profile') await profilePage(generation);
    else if (page === 'payment' && /^\d+$/.test(id)) await paymentPage(id,generation);
    else if (page === 'business') await businessPage(() => generation === currentRender);
    else if (page === 'admin') await adminPage(() => generation === currentRender);
    else go('explore');
  } catch (error) {
    if (generation !== currentRender) return;
    if (error.status === 401) guestPage('Sign in to continue',error.message);
    else main.innerHTML = '<section class="panel stack"><h1>' + (error.status === 403 ? 'Access denied' : 'Unable to load this page') +
      '</h1><p>' + esc(error.message) + '</p><div><a class="outline" href="#explore">Back to Explore</a></div></section>';
  }
}
async function start() {
  try {
    const [, photos, scenes] = await Promise.all([refreshSession(),fetch('/data/showcase-photos.json')
      .then(response => response.ok ? response.json() : {}).catch(() => ({})),districtScenes()]);
    showcasePhotos = photos;
    showcaseScenes = scenes;
    const savedArea = savedLocal('area');
    if (savedArea?.name === 'Current location') setLocal('area',null);
    state.area = savedArea?.name !== 'Current location' && savedArea ? savedArea : state.session.areas[0];
    state.radius = state.session.radius;
    window.addEventListener('hashchange', () => { window.scrollTo(0,0); void render(); });
    await render();
    if (navigator.permissions) {
      const permission = await navigator.permissions.query({name:'geolocation'}).catch(() => null);
      if (permission?.state === 'granted') locate(true,false);
    }
    if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => {});
  } catch {
    main.innerHTML = '<section class="panel stack"><h1>Roamly is offline</h1><p>Connect to the server and reload to browse places.</p></section>';
  }
}
void start();
