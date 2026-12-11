import { readdir, readFile } from 'node:fs/promises';

const data = new URL('./public/data/banking/',import.meta.url);
export const register = 'https://www.nrb.org.np/bank-list/';
let catalog;

async function loadCatalog() {
  const files = await readdir(data);
  const institutions = JSON.parse(await readFile(new URL('institutions.json',data),'utf8'));
  const byCode = new Map(institutions.map(([code,name,group]) => [code,{name,group}]));
  const parts = await Promise.all(files.filter(file => /^offices-\d+\.json$/.test(file)).sort()
    .map(async file => JSON.parse(await readFile(new URL(file,data),'utf8'))));
  const addresses = JSON.parse(await readFile(new URL('atm-addresses.json',data),'utf8'));
  const offices = parts.flat().map(([code,district,name,address,type]) => {
    const bankCode = code.slice(0,5);
    const institution = byCode.get(bankCode);
    return {name:institution.name + ' — ' + name,institution:institution.name,group:institution.group,district,
      address,city:address,category:'banking',type,addressOnly:true,code,
      source:register + '?download=csv&bank_code=' + bankCode};
  });
  const atms = addresses.map(([name,institution,district,address,source]) => ({
    name,institution,district,address,city:address,category:'banking',type:'atm',addressOnly:true,source
  }));
  return {entries:[...offices,...atms],institutions};
}

export async function bankingDirectory(district = '') {
  catalog ??= loadCatalog().catch(error => { catalog = undefined; throw error; });
  const {entries,institutions} = await catalog;
  return {entries:district ? entries.filter(place => place.district === district) : entries,institutions};
}
