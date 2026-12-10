export const treks = [
  {
    id:'everest-base-camp',name:'Everest Base Camp',region:'Khumbu',district:'Solukhumbu',
    days:'12–14 days',highPoint:5364,terrain:'High altitude',
    source:'https://ntb.gov.np/everest-base-camp',
    note:'Allow acclimatization time in Namche and Dingboche. Lukla access is not a road leg; confirm your transfer separately.',
    stages:[
      ['Lukla',27.687,86.731],['Phakding',27.741,86.712],['Namche Bazaar',27.806,86.714],
      ['Tengboche',27.836,86.764],['Dingboche',27.892,86.831],['Lobuche',27.949,86.812],
      ['Gorak Shep',27.980,86.828],['Everest Base Camp',28.003,86.853],['Gorak Shep',27.980,86.828],
      ['Pheriche',27.895,86.818],['Namche Bazaar',27.806,86.714],['Lukla',27.687,86.731]
    ]
  },
  {
    id:'annapurna-base-camp',name:'Annapurna Base Camp',region:'Annapurna',district:'Kaski',
    days:'7–11 days',highPoint:4130,terrain:'High altitude',
    source:'https://ntb.gov.np/annapurnaregion',
    note:'This approach uses Jhinu and Chhomrong. Local trail, avalanche and bridge conditions can change the available stages.',
    stages:[
      ['Jhinu Danda',28.374,83.826],['Chhomrong',28.420,83.817],['Sinuwa',28.436,83.825],
      ['Bamboo',28.453,83.834],['Dovan',28.476,83.843],['Himalaya',28.489,83.854],
      ['Deurali',28.507,83.866],['Machhapuchhre Base Camp',28.526,83.894],['Annapurna Base Camp',28.530,83.879],
      ['Deurali',28.507,83.866],['Bamboo',28.453,83.834],['Chhomrong',28.420,83.817],['Jhinu Danda',28.374,83.826]
    ]
  },
  {
    id:'annapurna-circuit',name:'Annapurna Circuit',region:'Annapurna',district:'Manang',
    days:'12–18 days',highPoint:5416,terrain:'High pass',
    source:'https://trade.ntb.gov.np/tourist-destination/annapurna-region',
    note:'This variant ends at Jomsom via Muktinath. Plan acclimatization in Manang and confirm whether Thorong La is passable.',
    stages:[
      ['Besisahar',28.230,84.380],['Jagat',28.365,84.422],['Dharapani',28.513,84.354],
      ['Chame',28.552,84.241],['Upper Pisang',28.617,84.154],['Manang',28.668,84.020],
      ['Yak Kharka',28.710,83.997],['Thorong Phedi',28.744,83.992],['Thorong La',28.794,83.938],
      ['Muktinath',28.816,83.871],['Jomsom',28.782,83.729]
    ]
  },
  {
    id:'langtang-valley',name:'Langtang Valley',region:'Langtang',district:'Rasuwa',
    days:'6–9 days',highPoint:3870,terrain:'High altitude',
    source:'https://trade.ntb.gov.np/tourist-destination/langtang-region/',
    note:'This out-and-back overview ends at Kyanjin Gompa and does not include optional summit or viewpoint ascents.',
    stages:[
      ['Syabrubesi',28.163,85.339],['Lama Hotel',28.207,85.419],['Ghodatabela',28.216,85.463],
      ['Langtang Village',28.214,85.506],['Kyanjin Gompa',28.211,85.566],
      ['Langtang Village',28.214,85.506],['Lama Hotel',28.207,85.419],['Syabrubesi',28.163,85.339]
    ]
  },
  {
    id:'poon-hill',name:'Ghorepani & Poon Hill',region:'Annapurna',district:'Myagdi',
    days:'3–5 days',highPoint:3210,terrain:'Steep walking',
    source:'https://ntb.gov.np/annapurnaregion',
    note:'This loop uses the Ulleri approach and finishes at Ghandruk. Confirm vehicle access at the two ends.',
    stages:[
      ['Nayapul',28.306,83.692],['Tikhedhunga',28.347,83.702],['Ulleri',28.354,83.694],
      ['Ghorepani',28.400,83.699],['Poon Hill',28.403,83.689],['Ghorepani',28.400,83.699],
      ['Tadapani',28.395,83.758],['Ghandruk',28.376,83.808]
    ]
  },
  {
    id:'manaslu-circuit',name:'Manaslu Circuit',region:'Manaslu',district:'Gorkha',
    days:'13–18 days',highPoint:5106,terrain:'Remote high pass',
    source:'https://ntb.gov.np/manaslu-conservation-area',
    note:'Check restricted-area requirements, local permits, guide arrangements and Larkya La conditions before departure.',
    stages:[
      ['Machha Khola',28.238,84.875],['Jagat, Gorkha',28.347,84.875],['Deng',28.451,84.851],
      ['Namrung',28.531,84.781],['Lho',28.572,84.715],['Samagaun',28.586,84.642],
      ['Samdo',28.641,84.636],['Dharamsala',28.664,84.596],['Larkya La',28.677,84.551],
      ['Bimthang',28.654,84.483],['Tilije',28.541,84.380],['Dharapani',28.513,84.354]
    ]
  },
  {
    id:'rara-lake',name:'Rara Lake from Talcha',region:'Karnali',district:'Mugu',
    days:'2–4 days',highPoint:2990,terrain:'Remote lakeside trek',
    source:'https://ntb.gov.np/en/rara',
    note:'Talcha is the access point for this short variant; flights and surface transfers are separate.',
    stages:[
      ['Talcha Airport',29.521,82.215],['Rara Lake',29.529,82.087],['Talcha Airport',29.521,82.215]
    ]
  },
  {
    id:'phoksundo-lake',name:'Shey Phoksundo Lake',region:'Dolpo',district:'Dolpa',
    days:'7–10 days',highPoint:3611,terrain:'Remote high altitude',
    source:'https://ntb.gov.np/en/national-parks-of-nepal',
    note:'This Lower Dolpo variant returns to Juphal. Confirm trail and transport conditions and local access requirements.',
    stages:[
      ['Juphal',28.985,82.819],['Dunai',28.949,82.895],['Suligad',28.965,82.887],
      ['Chhepka',29.029,82.898],['Jharana',29.132,82.943],['Ringmo',29.190,82.951],
      ['Shey Phoksundo Lake',29.199,82.946],['Ringmo',29.190,82.951],['Chhepka',29.029,82.898],
      ['Dunai',28.949,82.895],['Juphal',28.985,82.819]
    ]
  }
];

export const featuredPeaks = [
  {name:'Everest / Sagarmatha',district:'Solukhumbu',height:8848.86,lat:27.9881,lon:86.9250,trek:'everest-base-camp'},
  {name:'Lhotse',district:'Solukhumbu',height:8516,lat:27.9617,lon:86.9330,trek:'everest-base-camp'},
  {name:'Ama Dablam',district:'Solukhumbu',height:6812,lat:27.8619,lon:86.8617,trek:'everest-base-camp'},
  {name:'Kanchenjunga',district:'Taplejung',height:8586,lat:27.7025,lon:88.1475},
  {name:'Makalu',district:'Sankhuwasabha',height:8485,lat:27.8897,lon:87.0886},
  {name:'Manaslu',district:'Gorkha',height:8163,lat:28.5497,lon:84.5597,trek:'manaslu-circuit'},
  {name:'Annapurna I',district:'Myagdi',height:8091,lat:28.5959,lon:83.8203,trek:'annapurna-base-camp'},
  {name:'Dhaulagiri I',district:'Myagdi',height:8167,lat:28.6967,lon:83.4931,trek:'poon-hill'},
  {name:'Machhapuchhre',district:'Kaski',height:6993,lat:28.4956,lon:83.9481,trek:'annapurna-base-camp'},
  {name:'Langtang Lirung',district:'Rasuwa',height:7227,lat:28.2561,lon:85.5183,trek:'langtang-valley'},
  {name:'Island Peak / Imja Tse',district:'Solukhumbu',height:6189,lat:27.9225,lon:86.9362,trek:'everest-base-camp'},
  {name:'Mera Peak',district:'Solukhumbu',height:6476,lat:27.7083,lon:86.8683}
];

// Approach stages from the Nepal Mountaineering Association's caravan-route table.
export const climbApproaches = [
  ['Chulu East','Manang','Besisahar · Ngadi · Jagat · Dharapani · Base camp'],
  ['Chulu West','Manang','Besisahar · Ngadi · Jagat · Dharapani'],
  ['Naya Kanga (Ghanja-la Chuli)','Rasuwa / Sindhupalchok','Dhunche · Syabru Gaon · Lama Hotel · Kyanjin Gompa · Ganja La base camp'],
  ['Hiunchuli','Kaski','Pokhara · Chhomrong · Bamboo · Base camp'],
  ['Imja Tse (Island Peak)','Solukhumbu','Lukla · Namche · Tengboche · Pangboche · Dingboche · Chhukung · Base camp'],
  ['Khongma Tse (Mehra)','Solukhumbu','Lukla · Namche · Dole · Machhermo · Gokyo · Dughla · Base camp'],
  ['Kusum Kanguru','Solukhumbu','Lukla · Namche · Thame · Khumjung · Base camp'],
  ['Kwangde','Solukhumbu','Lukla · Mera La · Randimng · Hunde · Base camp'],
  ['Lobuje East','Solukhumbu','Lukla · Namche · Thame · Rermo Pokhari · Gokyo · Dzonghla · Base camp'],
  ['Mera Peak','Solukhumbu','Lukla · Kothe · Khare · Mera High Camp; alternate approach via Bung and Panch Pokhari'],
  ['Abi','Solukhumbu','Lukla · Khumjung · Gokyo · Abi base camp'],
  ['Bokta','Taplejung','Taplejung · Ghunsa · Base camp · Taplejung'],
  ['Chekigo','Dolakha','Charikot · Simigaon · Beding · Base camp'],
  ['Chola Tse','Solukhumbu','Lukla · Namche · Pheriche · Base camp'],
  ['Kyazo Ri','Solukhumbu','Lukla · Namche · Gokyo · Base camp'],
  ['Langsisa Ri','Rasuwa','Dhunche · Langtang · Langshis base camp'],
  ['Larkya Peak','Manang / Gorkha','Gorkha · Samagaun · Lamjung base camp'],
  ['Lobuje West','Solukhumbu','Lukla · Mera La · Base camp'],
  ['Nirekha','Solukhumbu','Lukla · Namche · Gokyo · Base camp'],
  ['Ombigaichen','Solukhumbu','Lukla · Namche · Gokyo · Base camp'],
  ['Phari Lapcha','Solukhumbu','Lukla · Namche · Machhermo · Base camp'],
  ['Yubra Himal','Rasuwa','Dhunche · Legberi base camp'],
  ['Paldor Peak','Dhading / Rasuwa','Dhading · Ankhu Khola · Rigaon · Jharlang · Sertung · Krarka · Somdang'],
  ['Pharchamo','Dolakha / Solukhumbu','Dolakha · Siguti · Jagat · Simigaon · Chagebukharka · Beding · Na · Base camp'],
  ['Pisang Peak','Manang','Besisahar · Bahundanda · Chamje · Bagarchhap · Chame · Pisang base camp'],
  ['Ramdong Go','Ramechhap / Dolakha','Dolakha · Siguti · Gonger · Doranangbu · Beding · Na · Kabung · Kydug · Kongma · Drolmaban · Tashi Lapcha base camp'],
  ['Singu Chuli','Kaski','Pokhara · Tikhedhunga · Ghorepani · Tadapani']
];
