import { readdir, readFile } from 'node:fs/promises';

const directory = new URL('./public/data/fashion-addresses/',import.meta.url);
let catalog;

export async function fashionAddresses(district = '') {
  catalog ??= loadCatalog().catch(error => {
    catalog = undefined;
    throw error;
  });
  const groups = await catalog;
  return district ? groups.get(district) || [] : [...groups.values()].flat();
}

async function loadCatalog() {
  const files = (await readdir(directory)).sort();
  const parts = await Promise.all(files.map(async file => JSON.parse(await readFile(new URL(file,directory),'utf8'))));
  return Map.groupBy(parts.flat().map(([name,district,city,type,page,region]) => ({
    name,district,city,address:city,type,category:'fashion',
    source:'https://blog.esewa.com.np/assets/' + region + '.pdf#page=' + page
  })),place => place.district);
}
