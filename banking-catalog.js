import { readdir, readFile } from 'node:fs/promises';

const data = new URL('./public/data/banking/',import.meta.url);
export const register = 'https://www.nrb.org.np/bank-list/';
let catalog;
let geography;

async function readParts(files,pattern) {
  const parts = await Promise.all(files.filter(file => pattern.test(file)).sort()
    .map(async file => JSON.parse(await readFile(new URL(file,data),'utf8'))));
  return parts.flat();
}

const words = value => String(value || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
const localName = value => words(value).replace(/\s+(?:(?:rural )?municipality|(?:sub )?metropolitan city)$/,'');
const pointKey = (lat,lon) => lat + '|' + lon;

async function loadGeography() {
  const files = await readdir(data);
  const [raw,points,settlements] = await Promise.all([
    readFile(new URL('local-levels.json',data),'utf8').then(JSON.parse),
    readParts(files,/^pin-localities-\d+\.json$/),
    readParts(files,/^settlements-\d+\.json$/)
  ]);
  const levels = raw.map(([code,district,name,lat,lon,aliases]) => ({code,district,name,lat,lon,aliases}));
  return {
    levels,
    byDistrict:Map.groupBy(levels,area => area.district),
    pins:new Map(points.map(([lat,lon,code]) => [pointKey(lat,lon),code])),
    settlements:Map.groupBy(settlements,row => row[1])
  };
}

function localGeography() {
  geography ??= loadGeography().catch(error => { geography = undefined; throw error; });
  return geography;
}

function addressLocality(place,geo) {
  const candidates = geo.byDistrict.get(place.district) || [];
  for (const input of [place.address,place.officeName]) {
    const address = ' ' + words(input) + ' ';
    const possible = candidates.flatMap(area => [localName(area.name),...area.aliases.map(words)]
      .filter(name => name.length >= 3 && address.includes(' ' + name + ' '))
      .map(name => ({code:area.code,length:name.length}))).sort((a,b) => b.length-a.length);
    if (!possible.length) continue;
    const best = possible[0];
    if (!possible.some(row => row.code !== best.code && row.length === best.length)) return best.code;
    return '';
  }
  return '';
}

async function loadCatalog() {
  const files = await readdir(data);
  const institutions = JSON.parse(await readFile(new URL('institutions.json',data),'utf8'));
  const byCode = new Map(institutions.map(([code,name,group]) => [code,{name,group}]));
  const records = await readParts(files,/^offices-\d+\.json$/);
  const geo = await localGeography();
  const addresses = JSON.parse(await readFile(new URL('atm-addresses.json',data),'utf8'));
  const offices = records.map(([code,district,name,address,type]) => {
    const bankCode = code.slice(0,5);
    const institution = byCode.get(bankCode);
    return {name:institution.name + ' — ' + name,institution:institution.name,group:institution.group,district,
      address,city:address,category:'banking',type,addressOnly:true,code,officeName:name,
      source:register + '?download=csv&bank_code=' + bankCode};
  });
  const atms = addresses.map(([name,institution,district,address,source]) => ({
    name,institution,district,address,city:address,category:'banking',type:'atm',addressOnly:true,source
  }));
  return {entries:[...offices,...atms].map(place => ({...place,localityCode:addressLocality(place,geo)})),institutions};
}

export async function bankingLocalities(district = '') {
  const geo = await localGeography();
  return {
    levels:district ? geo.byDistrict.get(district) || [] : geo.levels,
    settlements:(geo.settlements.get(district) || []).map(([name,,lat,lon,type,localityCode,source]) =>
      ({name,lat,lon,type,localityCode,source}))
  };
}

export async function withBankingLocalities(places) {
  const {pins} = await localGeography();
  return places.map(place => ({...place,localityCode:pins.get(pointKey(place.lat,place.lon)) || ''}));
}

export async function bankingDirectory(district = '') {
  catalog ??= loadCatalog().catch(error => { catalog = undefined; throw error; });
  const {entries,institutions} = await catalog;
  return {entries:district ? entries.filter(place => place.district === district) : entries,institutions};
}
