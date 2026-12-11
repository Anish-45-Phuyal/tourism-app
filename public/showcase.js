const key = name => String(name || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,'');

const landmarks = [
  ['Surkhet','Ghantaghar','surkhet-clock'],
  ['Kathmandu','Ghanta Ghar','kathmandu-clock'],
  ['Sunsari','Dharan Clock Tower','dharan-clock'],
  ['Parsa','Birgunj Clock Tower','birgunj-clock'],
  ['Kathmandu','Garden of Dreams','garden-of-dreams'],
  ['Kathmandu',"Dwarika's Hotel",'dwarikas-hotel'],
  ['Kathmandu','Hotel Shanker','hotel-shanker'],
  ['Kathmandu','Bir Hospital','bir-hospital'],
  ['Kathmandu','Yak & Yeti','yak-yeti'],
  ['Sunsari','Barahakshetra Temple','barahakshetra'],
  ['Sunsari','Dantakali Temple','dantakali'],
  ['Sunsari','Buddha Subba Temple','buddha-subba'],
  ['Kathmandu','Bhat-Bhateni · Koteshwor','bhat-koteshwor']
];
const byPlace = new Map(landmarks.map(([district,name,asset]) => [district + '|' + key(name),asset]));
const verifiedSceneAliases = new Map([
  ['Kathmandu','Swayambhunath Stupa'],
  ['Kaski','Phewa Lake, Lakeside waterfront'],
  ['Manang','Tilicho Lake'],
  ['Rasuwa','Gosaikunda Lake'],
  ['Rupandehi','Maya Devi Temple'],
  ['Baglung','Kalika Temple'],
  ['Kapilvastu','Kapilavastu (I) Tilaurakot']
].map(([district,name]) => [district,key(name)]));

const examples = {
  visit:'/images/stupa.webp',
  nature:'/images/trail.webp',
  food:'/images/food.webp',
  cafe:'/images/cafe.webp',
  stay:'hotel-room',
  night:'nightlife',
  essentials:'grocery',
  health:'pharmacy',
  banking:'bank',
  fashion:'fashion',
  shops:'/images/market.webp',
  activities:'activities'
};

function listingPhoto(value) {
  return typeof value === 'string' && (/^\/images\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.webp$/i.test(value) || /^https:\/\//i.test(value)) ? value : '';
}

export function showcaseFor(place,photos,scenes) {
  const terms = place.name + ' ' + (place.description || '');
  const asset = place.category === 'banking' && (place.type === 'atm' || /\bATM\b/i.test(terms)) ? 'atm' :
    place.category === 'health' && (place.type === 'hospital' || /\bhospital\b|अस्पताल/iu.test(terms)) ? 'bir-hospital' :
      examples[place.category];
  const illustration = photos[asset] || {image:asset?.startsWith('/') ? asset : '/images/trail.webp'};
  const fallback = {...illustration,kind:'example',label:'Category image'};
  const district = place.district;
  const name = key(place.name);
  const exact = photos[byPlace.get(district + '|' + name)];
  const scene = scenes[district];
  const matchesScene = scene && (key(scene.landmark) === name || verifiedSceneAliases.get(district) === name);
  const supplied = listingPhoto(place.photo);
  if (supplied && !place.demo) return {image:supplied,kind:'listing',label:'Listing photo',fallback};
  if (exact || matchesScene && !place.district_guide) {
    return {...(exact || scene),kind:'place',label:'Place photo',fallback};
  }
  if (scene && place.district_guide) return {...scene,kind:'district',label:'District photo',fallback};
  return place.demo && supplied ? {image:supplied,kind:'demo',label:'Demo image',fallback} : fallback;
}
