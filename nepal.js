// District entries are approximate town or district headquarters centers for search.
const districts = {
  Koshi: [
    ['Bhojpur',27.17,87.05],['Dhankuta',26.98,87.34],['Ilam',26.91,87.93],['Jhapa',26.54,88.08,'Bhadrapur', 'Birtamod'],
    ['Khotang',27.21,86.79,'Diktel'],['Morang',26.45,87.27,'Biratnagar'],['Okhaldhunga',27.31,86.50],
    ['Panchthar',27.15,87.76,'Phidim'],['Sankhuwasabha',27.38,87.21,'Khandbari'],['Solukhumbu',27.50,86.58,'Salleri','Everest'],
    ['Sunsari',26.61,87.15,'Inaruwa'],['Taplejung',27.36,87.67,'Phungling'],['Terhathum',27.13,87.55,'Myanglung'],['Udayapur',26.79,86.70,'Gaighat']
  ],
  Madhesh: [
    ['Bara',27.04,85.00,'Kalaiya'],['Dhanusha',26.73,85.93,'Janakpur','Janakpurdham'],['Mahottari',26.65,85.80,'Jaleshwar'],
    ['Parsa',27.01,84.88,'Birgunj'],['Rautahat',26.77,85.27,'Gaur'],['Saptari',26.54,86.75,'Rajbiraj'],
    ['Sarlahi',26.86,85.56,'Malangwa'],['Siraha',26.65,86.21]
  ],
  Bagmati: [
    ['Bhaktapur',27.671,85.429],['Chitwan',27.68,84.43,'Bharatpur'],['Dhading',27.91,84.90,'Dhading Besi'],
    ['Dolakha',27.67,86.05,'Charikot'],['Kathmandu',27.712,85.316],['Kavrepalanchok',27.62,85.55,'Dhulikhel','Kavre'],
    ['Lalitpur',27.673,85.325,'Patan'],['Makwanpur',27.43,85.03,'Hetauda'],['Nuwakot',27.92,85.15,'Bidur'],
    ['Ramechhap',27.39,86.06,'Manthali'],['Rasuwa',28.11,85.30,'Dhunche'],['Sindhuli',27.21,85.91,'Sindhulimadhi'],
    ['Sindhupalchok',27.78,85.71,'Chautara']
  ],
  Gandaki: [
    ['Baglung',28.27,83.59],['Gorkha',27.99,84.63],['Kaski',28.209,83.959,'Pokhara'],['Lamjung',28.23,84.38,'Besisahar'],
    ['Manang',28.55,84.24,'Chame'],['Mustang',28.78,83.72,'Jomsom'],['Myagdi',28.35,83.57,'Beni'],
    ['Nawalpur',27.63,84.13,'Kawasoti','Nawalparasi East'],['Parbat',28.23,83.68,'Kusma'],
    ['Syangja',28.10,83.87,'Putalibazar'],['Tanahun',27.98,84.27,'Damauli']
  ],
  Lumbini: [
    ['Arghakhanchi',27.98,83.13,'Sandhikharka'],['Banke',28.05,81.62,'Nepalgunj'],['Bardiya',28.23,81.33,'Gulariya'],
    ['Dang',28.04,82.49,'Ghorahi'],['Gulmi',28.07,83.25,'Tamghas'],['Kapilvastu',27.55,83.05,'Taulihawa'],
    ['Palpa',27.87,83.55,'Tansen'],['Parasi',27.53,83.67,'Ramgram','Nawalparasi West'],['Pyuthan',28.10,82.88,'Khalanga'],
    ['Rolpa',28.30,82.64,'Liwang'],['Rukum East',28.63,82.63,'Rukumkot'],['Rupandehi',27.51,83.46,'Siddharthanagar','Bhairahawa']
  ],
  Karnali: [
    ['Dailekh',28.84,81.71,'Narayan'],['Dolpa',28.96,82.93,'Dunai'],['Humla',29.97,81.83,'Simikot'],
    ['Jajarkot',28.70,82.20,'Khalanga'],['Jumla',29.28,82.18,'Chandannath'],['Kalikot',29.16,81.61,'Manma'],
    ['Mugu',29.55,82.17,'Gamgadhi'],['Rukum West',28.63,82.49,'Musikot'],['Salyan',28.39,82.17,'Khalanga'],
    ['Surkhet',28.60,81.62,'Birendranagar']
  ],
  Sudurpashchim: [
    ['Achham',29.12,81.21,'Mangalsen'],['Baitadi',29.52,80.42,'Dasharathchand'],['Bajhang',29.55,81.19,'Chainpur'],
    ['Bajura',29.46,81.50,'Martadi'],['Dadeldhura',29.30,80.58,'Amargadhi'],['Darchula',29.85,80.54,'Khalanga'],
    ['Doti',29.26,80.94,'Dipayal Silgadhi'],['Kailali',28.70,80.60,'Dhangadhi'],['Kanchanpur',28.96,80.18,'Mahendranagar','Bhimdatta']
  ]
};
export const provinces = Object.keys(districts);
export const districtAreas = Object.entries(districts).flatMap(([province,rows]) =>
  rows.map(([district,lat,lon,town = district,alias = '']) => ({
    name: town, label: [...new Set([town,district,province])].join(' · '),
    district, province, lat, lon, aliases: alias
  }))
);
const hubs = [
  ['Kanyam','Ilam',26.87,88.05],['Antu','Ilam',26.90,88.10],['Dharan','Sunsari',26.81,87.28],
  ['Koshi Tappu','Sunsari',26.65,87.00],['Halesi','Khotang',27.19,86.63],['Namche Bazaar','Solukhumbu',27.806,86.714],
  ['Everest Base Camp','Solukhumbu',28.003,86.853,'EBC Sagarmatha'],['Pathibhara','Taplejung',27.420,87.775],
  ['Sindhuli Gadhi','Sindhuli',27.25,85.96],['Sauraha','Chitwan',27.575,84.495],['Nagarkot','Bhaktapur',27.715,85.520],
  ['Panauti','Kavrepalanchok',27.584,85.514],['Langtang','Rasuwa',28.213,85.50],['Gosaikunda','Rasuwa',28.083,85.413],
  ['Bandipur','Tanahun',27.937,84.405],['Sarangkot','Kaski',28.244,83.948],['Phewa Lake','Kaski',28.210,83.939,'Fewa Tal'],
  ['Lakeside','Kaski',28.211,83.957],['Ghandruk','Kaski',28.376,83.808],['Annapurna Base Camp','Kaski',28.530,83.879,'ABC Sanctuary'],
  ['Muktinath','Mustang',28.816,83.871],['Lo Manthang','Mustang',29.182,83.956],['Upper Pisang','Manang',28.617,84.154],
  ['Manang Village','Manang',28.668,84.020],['Tilicho Lake','Manang',28.687,83.854],['Kagbeni','Mustang',28.837,83.782],
  ['Lumbini','Rupandehi',27.47,83.275,'Birthplace of Buddha'],['Butwal','Rupandehi',27.70,83.46],
  ['Tilaurakot','Kapilvastu',27.58,83.05],['Bardiya National Park','Bardiya',28.47,81.25,'Bardia Thakurdwara'],
  ['Rara Lake','Mugu',29.529,82.087],['Shey Phoksundo Lake','Dolpa',29.199,82.946,'Phoksundo Ringmo'],
  ['Khaptad','Doti',29.36,81.14],['Shuklaphanta','Kanchanpur',28.86,80.16,'Suklaphanta']
];
export const visitorAreas = hubs.map(([name,district,lat,lon,aliases = '']) => {
  const { province } = districtAreas.find(area => area.district === district);
  return { name,label:[name,district,province].join(' · '),district,province,lat,lon,aliases };
});

// National picks are editorial selections, with no synthetic customer ratings.
const picks = {
  Koshi: [
    ['Everest Base Camp','activities','Everest Base Camp',28.003,86.853,'The south base camp is a high-altitude trek from the Khumbu. Plan acclimatization, permits, weather and evacuation options before departure.',1],
    ['Namche Bazaar','shops','Namche Bazaar',27.806,86.714,'A Sherpa market town on the Everest trekking route. Namche is a common acclimatization stop.',2],
    ['Kanyam Tea Gardens','nature','Kanyam',26.87,88.05,'See Ilam’s rolling tea gardens from established viewpoints and paths. Respect private plantations.',3],
    ['Koshi Tappu Wildlife Reserve','nature','Koshi Tappu',26.65,87.00,'A protected floodplain with wetland birds and wild water buffalo. Ask the reserve about entry and guided visits.',4],
    ['Antu Danda','nature','Antu',26.90,88.10,'A ridge above eastern Ilam known for sunrise views and tea country.',5],
    ['Halesi Mahadev Cave','visit','Halesi',27.19,86.63,'A cave shrine and pilgrimage site in Khotang. Dress respectfully and follow local guidance.',6],
    ['Pathibhara Devi Temple','visit','Pathibhara',27.420,87.775,'A hilltop pilgrimage site in Taplejung reached on foot. Prepare for a steep final climb.',7],
    ['Buddha Subba Temple','visit','Dharan',26.817,87.294,'A hilltop shrine in the Bijayapur area above Dharan.',8],
    ['Tengboche Monastery','visit','Namche Bazaar',27.836,86.764,'A Buddhist monastery on the Everest trail with views toward Ama Dablam in clear weather.',9],
    ['Sagarmatha National Park Visitor Centre','visit','Namche Bazaar',27.808,86.720,'A place to learn about the protected Khumbu landscape above Namche.',10]
  ],
  Madhesh: [
    ['Janaki Mandir','visit','Janakpur',26.730,85.925,'A landmark temple dedicated to Sita and a starting point for exploring Janakpur’s Mithila heritage.',1],
    ['Dhanushadham','visit','Janakpur',26.846,86.019,'A Mithila pilgrimage town northeast of Janakpur with a temple associated with the Ramayana.',2],
    ['Ganga Sagar','visit','Janakpur',26.729,85.928,'A sacred pond in central Janakpur near the temples. Use the public paths around the water.',3],
    ['Ram Mandir','visit','Janakpur',26.729,85.929,'A temple dedicated to Rama near the sacred ponds of central Janakpur.',4],
    ['Jaleshwar Mahadev Temple','visit','Jaleshwar',26.649,85.798,'A Shiva temple in Mahottari near the southern border.',5],
    ['Gadhimai Temple','visit','Kalaiya',27.00,85.12,'A major shrine in Bariyarpur, Bara. Check local advice before visiting during major festivals.',6],
    ['Ghadiarwa Pokhari','nature','Birgunj',27.015,84.880,'A central Birgunj pond with a public promenade.',7],
    ['Chhinnamasta Bhagawati Temple','visit','Rajbiraj',26.480,86.740,'A pilgrimage site near the Indian border in Saptari.',8]
  ],
  Bagmati: [
    ['Chitwan National Park, Sauraha gateway','nature','Sauraha',27.575,84.495,'Sauraha is one of the main gateways to the UNESCO-listed park. Arrange wildlife outings with an authorized guide.',1],
    ['Boudhanath Stupa','visit','Boudha',27.722,85.362,'Walk clockwise around the Buddhist stupa and explore the surrounding lanes and monasteries.',2],
    ['Pashupatinath Temple','visit','Kathmandu',27.710,85.349,'A major Hindu pilgrimage site beside the Bagmati. Respect restricted areas and funeral ceremonies.',3],
    ['Bhaktapur Durbar Square','visit','Bhaktapur',27.672,85.429,'Newar courtyards, pagodas and carved brick and timber architecture in Bhaktapur’s old town.',4],
    ['Nagarkot View Tower','nature','Nagarkot',27.687,85.520,'A ridge viewpoint for sunrise and Himalayan views when the skies are clear.',5],
    ['Kathmandu Durbar Square','visit','Kathmandu',27.704,85.307,'Explore the historic Hanuman Dhoka palace precinct and surrounding temple squares.',6],
    ['Gosaikunda Lake','nature','Gosaikunda',28.083,85.413,'A high-altitude sacred lake in Langtang National Park. Prepare for altitude and changing trail conditions.',7],
    ['Kyanjin Gompa','visit','Langtang',28.209,85.568,'A monastery and trekking village in the upper Langtang Valley.',8],
    ['Panauti Old Town','visit','Panauti',27.583,85.516,'A historic Newar town with temple courtyards near the confluence of two rivers.',9],
    ['Sindhuli Gadhi Fort','visit','Sindhuli Gadhi',27.25,85.96,'A hilltop fort site near the BP Highway with views over the surrounding hills.',10]
  ],
  Gandaki: [
    ['Phewa Lake, Lakeside waterfront','nature','Phewa Lake',28.209,83.954,'Walk the Lakeside shore or arrange a boat locally. Mountain reflections depend on the weather.',1],
    ['Sarangkot Viewpoint','nature','Sarangkot',28.244,83.948,'A ridge viewpoint overlooking Pokhara and the Annapurna range.',2],
    ['World Peace Pagoda, Pokhara','visit','Pokhara',28.202,83.945,'A hilltop Buddhist stupa above Phewa Lake, reachable by road or footpath.',3],
    ['Devi’s Falls','nature','Pokhara',28.190,83.959,'A waterfall where water from Phewa Lake drains into an underground passage.',4],
    ['Gupteshwor Mahadev Cave','visit','Pokhara',28.189,83.959,'A cave shrine across the road from Devi’s Falls. Steps can be slippery.',5],
    ['International Mountain Museum','visit','Pokhara',28.181,83.981,'Museum exhibits on Himalayan communities, expeditions and mountains.',6],
    ['Old Bandipur Bazaar','shops','Bandipur',27.937,84.405,'A hill town with a pedestrian main street, old Newar houses and valley overlooks.',7],
    ['Ghandruk Village','visit','Ghandruk',28.376,83.808,'A Gurung village on the Annapurna trails with mountain views and a heritage museum.',8],
    ['Muktinath Temple','visit','Muktinath',28.816,83.871,'A pilgrimage complex sacred to Hindus and Buddhists. The site is at high altitude.',9],
    ['Walled City of Lo Manthang','visit','Lo Manthang',29.182,83.956,'Historic alleys and monasteries in Upper Mustang. Check current permit requirements before travel.',10],
    ['Annapurna Base Camp','activities','Annapurna Base Camp',28.530,83.879,'The high-altitude endpoint of the Annapurna Sanctuary trek. Check permits and the route before setting out.',11],
    ['Tilicho Lake','nature','Tilicho Lake',28.687,83.854,'A high Himalayan lake off the Annapurna Circuit. The route requires acclimatization and careful planning.',12],
    ['Gorkha Durbar','visit','Gorkha',27.993,84.632,'A historic palace and temple complex on a ridge above Gorkha town.',13],
    ['Kusma Suspension Bridges','activities','Kusma',28.224,83.674,'Explore the bridges across the deep valleys around Kusma. Check local access for individual crossings.',14]
  ],
  Lumbini: [
    ['Maya Devi Temple','visit','Lumbini',27.470,83.275,'The temple and archaeological remains mark the traditional birthplace of the Buddha.',1],
    ['Lumbini Monastic Zone','visit','Lumbini',27.482,83.276,'Walk or cycle between monasteries and gardens north of the sacred garden.',2],
    ['World Peace Pagoda, Lumbini','visit','Lumbini',27.498,83.277,'A white Buddhist stupa near the northern end of the Lumbini development area.',3],
    ['Tilaurakot Archaeological Site','visit','Tilaurakot',27.58,83.05,'Explore the remains of a fortified ancient settlement associated with Kapilavastu.',4],
    ['Bardiya National Park, Thakurdwara gateway','nature','Bardiya National Park',28.47,81.25,'Thakurdwara is a base for guided outings into Bardiya’s forest and river habitats.',5],
    ['Tansen Old Town','visit','Tansen',27.87,83.55,'Steep streets, Newar buildings and a traditional market on the Palpa ridge.',6],
    ['Shreenagar Hill','nature','Tansen',27.878,83.547,'A wooded ridge above Tansen for walking and views in clear weather.',7],
    ['Rani Mahal','visit','Tansen',27.942,83.538,'A former palace on the Kali Gandaki River, below Tansen.',8],
    ['Swargadwari Temple','visit','Khalanga',28.094,82.729,'A hilltop pilgrimage site in Pyuthan. Check the road approach before traveling.',9],
    ['Siddha Baba Temple','visit','Butwal',27.72,83.465,'A Shiva shrine at the southern edge of the Siddhartha Highway’s hill section.',10]
  ],
  Karnali: [
    ['Rara Lake','nature','Rara Lake',29.529,82.087,'Nepal’s largest lake, within Rara National Park. Confirm weather, park entry and onward transport.',1],
    ['Shey Phoksundo Lake','nature','Shey Phoksundo Lake',29.199,82.946,'A deep turquoise lake in northern Dolpa, reached by trekking. Check permits and trail conditions.',2],
    ['Kankrebihar','visit','Birendranagar',28.570,81.639,'Stone temple ruins in a wooded area south of Birendranagar.',3],
    ['Deuti Bajai Temple','visit','Birendranagar',28.589,81.635,'A local pilgrimage site in the Surkhet Valley.',4],
    ['Chandannath Temple','visit','Chandannath',29.277,82.184,'A temple in Jumla’s district headquarters, within walking distance of the local market.',5],
    ['Panchakoshi pilgrimage area','visit','Narayan',28.854,81.694,'The Dailekh region contains several pilgrimage shrines. This pin is an approximate starting area.',6]
  ],
  Sudurpashchim: [
    ['Khaptad National Park plateau','nature','Khaptad',29.36,81.14,'High meadows and forest trails shared by several western districts. Arrange approach, entry and accommodation in advance.',1],
    ['Shuklaphanta National Park','nature','Shuklaphanta',28.86,80.16,'Grassland and wetland habitat in far-western Nepal. Confirm the correct gate and guide availability before travel.',2],
    ['Ugratara Temple','visit','Amargadhi',29.31,80.57,'A regional pilgrimage shrine near Dadeldhura.',3],
    ['Amargadhi Fort','visit','Amargadhi',29.30,80.59,'A historic stone fort above Dadeldhura town.',4],
    ['Ghodaghodi Lake','nature','Dhangadhi',28.686,80.939,'A Ramsar wetland and bird habitat in Kailali. Use designated viewing areas.',5],
    ['Tikapur Park','nature','Dhangadhi',28.53,81.13,'A riverside park by the Karnali near Tikapur, in eastern Kailali.',6],
    ['Badimalika Temple','visit','Martadi',29.40,81.30,'A remote high-altitude pilgrimage destination in Bajura. Confirm the route and season with local guides.',7]
  ]
};
export const nepalPicks = Object.entries(picks).flatMap(([province,rows]) =>
  rows.map(([name,category,city,lat,lon,description,rank]) => ({ name,category,city,province,lat,lon,description,rank }))
);
