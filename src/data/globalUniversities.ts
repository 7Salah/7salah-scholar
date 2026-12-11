export interface CountryMeta {
  code: string;
  ar: string;
  en: string;
  fr: string;
}

export interface SocialLinks {
  facebook?: string;
  linkedin?: string;
  x?: string;
  youtube?: string;
}

export interface UnivEnrichment {
  coverPath?: string;
  coords?: [number, number];
  campusAr?: string;
  campusEn?: string;
  campusFr?: string;
  social?: SocialLinks;
  distinctionAr?: string;
  distinctionEn?: string;
  distinctionFr?: string;
  achievementsAr?: string;
  achievementsEn?: string;
  achievementsFr?: string;
  majorsAr?: string[];
  majorsEn?: string[];
  majorsFr?: string[];
  mapQuery?: string;
}

export interface GlobalUniversity extends UnivEnrichment {
  isGlobal: true;
  slug: string;
  shortName: string;
  nameAr: string;
  nameEn: string;
  nameFr: string;
  countryCode: string;
  countryAr: string;
  countryEn: string;
  countryFr: string;
  cityAr: string;
  cityEn: string;
  cityFr: string;
  establishedYear: number;
  coverPath: string;
  officialWebsite: string;
  mapQuery: string;
  distinctionAr: string;
  distinctionEn: string;
  distinctionFr: string;
  achievementsAr: string;
  achievementsEn: string;
  achievementsFr: string;
  majorsAr: string[];
  majorsEn: string[];
  majorsFr: string[];
}

export const GLOBAL_COUNTRIES: CountryMeta[] = [
  {
    "code": "US",
    "ar": "الولايات المتحدة الأمريكية",
    "en": "United States",
    "fr": "États-Unis"
  },
  {
    "code": "GB",
    "ar": "المملكة المتحدة",
    "en": "United Kingdom",
    "fr": "Royaume-Uni"
  },
  {
    "code": "FR",
    "ar": "فرنسا",
    "en": "France",
    "fr": "France"
  },
  {
    "code": "DE",
    "ar": "ألمانيا",
    "en": "Germany",
    "fr": "Allemagne"
  },
  {
    "code": "CH",
    "ar": "سويسرا",
    "en": "Switzerland",
    "fr": "Suisse"
  },
  {
    "code": "CA",
    "ar": "كندا",
    "en": "Canada",
    "fr": "Canada"
  },
  {
    "code": "JP",
    "ar": "اليابان",
    "en": "Japan",
    "fr": "Japon"
  },
  {
    "code": "MENA",
    "ar": "العالم العربي والخليج",
    "en": "Arab World & Gulf",
    "fr": "Monde arabe & Golfe"
  }
];

export const ORAN_ENRICHMENTS: Record<string, UnivEnrichment> = {
  "univ-oran-1": {
    "coverPath": "campus-covers/oran-mediterranean.jpg",
    "coords": [
      35.6508,
      -0.6256
    ],
    "campusAr": "القطب الجامعي السانيا، وهران",
    "campusEn": "Es Sénia University Campus, Oran",
    "campusFr": "Pôle universitaire d'Es Sénia, Oran",
    "social": {
      "facebook": "https://www.facebook.com/UnivOran1Officiel/",
      "linkedin": "https://www.linkedin.com/school/universite-d-oran-1-ahmed-ben-bella/",
      "x": "https://x.com/UnivOran1",
      "youtube": "https://www.youtube.com/@universiteoran1ahmedbenbella"
    },
    "distinctionAr": "أعرق قطب جامعي بغرب البلاد، يجمع بين العلوم الطبية، البيوتكنولوجيا، والعلوم الدقيقة.",
    "distinctionEn": "Historic flagship university of Western Algeria known for medicine, biotechnology, and exact sciences.",
    "distinctionFr": "Pôle historique de l'Ouest algérien reconnu pour la médecine, la biotechnologie et les sciences exactes.",
    "achievementsAr": "مخابر بحث معتمدة في الطب والجينوميك وشراكات دولية في التكوين العلمي.",
    "achievementsEn": "Accredited medical and genomics research labs with active international academic exchange.",
    "achievementsFr": "Laboratoires de recherche médicaux et génomiques agréés et coopérations internationales.",
    "majorsAr": [
      "الطب والصيدلة",
      "البيوتكنولوجيا",
      "العلوم الدقيقة والإعلام الآلي",
      "الآداب والحضارة"
    ],
    "majorsEn": [
      "Medicine & Pharmacy",
      "Biotechnology",
      "Exact Sciences & CS",
      "Arts & Civilization"
    ],
    "majorsFr": [
      "Médecine & Pharmacie",
      "Biotechnologie",
      "Sciences Exactes & Info",
      "Lettres & Civilisation"
    ],
    "mapQuery": "Université Oran 1 Ahmed Ben Bella Es Senia Oran Algeria"
  },
  "usto-mb": {
    "coverPath": "campus-covers/oran-usto-tower.jpg",
    "coords": [
      35.7061,
      -0.5795
    ],
    "campusAr": "برج إيسطو، بئر الجير، وهران",
    "campusEn": "USTO Tower Campus, Bir El Djir, Oran",
    "campusFr": "Campus USTO, Bir El Djir, Oran",
    "social": {
      "facebook": "https://www.facebook.com/USTO.MB.Officiel/",
      "linkedin": "https://www.linkedin.com/school/universite-des-sciences-et-de-la-technologie-d-oran-mohamed-boudiaf/",
      "x": "https://x.com/USTOMBOfficiel",
      "youtube": "https://www.youtube.com/@ustombofficiel"
    },
    "distinctionAr": "جامعة تكنولوجية رائدة بحرم معماري فريد يركّز على الهندسة، الفيزياء، والعمارة.",
    "distinctionEn": "Leading technological university famed for its modern campus, engineering, physics, and architecture.",
    "distinctionFr": "Université technologique majeure reconnue pour l'ingénierie, la physique et l'architecture.",
    "achievementsAr": "مراكز بحث متقدمة في الطاقات المتجددة، الروبوتيك، وهندسة المواد والهيدروليك.",
    "achievementsEn": "Advanced R&D centers in renewable energy, robotics, materials science, and civil engineering.",
    "achievementsFr": "Centres avancés en énergies renouvelables, robotique et sciences des matériaux.",
    "majorsAr": [
      "الهندسة الميكانيكية والكهربائية",
      "الإعلام الآلي والذكاء الاصطناعي",
      "العمارة والهندسة المدنية",
      "الفيزياء والطاقات المتجددة"
    ],
    "majorsEn": [
      "Mechanical & Electrical Eng.",
      "Computer Science & AI",
      "Architecture & Civil Eng.",
      "Physics & Renewables"
    ],
    "majorsFr": [
      "Génie Mécanique & Électrique",
      "Informatique & IA",
      "Architecture & Génie Civil",
      "Physique & Énergies"
    ],
    "mapQuery": "Université des Sciences et de la Technologie d'Oran Mohamed Boudiaf USTO Oran Algeria"
  },
  "univ-oran-2": {
    "coverPath": "campus-covers/oran-belgaid-campus.jpg",
    "coords": [
      35.7369,
      -0.5284
    ],
    "campusAr": "القطب الجامعي بلقايد، بئر الجير، وهران",
    "campusEn": "Belgaïd Campus, Bir El Djir, Oran",
    "campusFr": "Campus de Belgaïd, Bir El Djir, Oran",
    "social": {
      "facebook": "https://www.facebook.com/UnivOran2MohamedBenAhmed/",
      "linkedin": "https://www.linkedin.com/school/universite-d-oran-2-mohamed-ben-ahmed/",
      "x": "https://x.com/UnivOran2",
      "youtube": "https://www.youtube.com/@universiteoran2mohamedbenahmed"
    },
    "distinctionAr": "قطب متكامل للعلوم الاقتصادية والقانونية وعلوم الأرض واللغات الأجنبية.",
    "distinctionEn": "Comprehensive hub for law, economics, earth sciences, engineering, and foreign languages.",
    "distinctionFr": "Pôle intégré dédié au droit, à l'économie, aux sciences de la terre et aux langues.",
    "achievementsAr": "إسهامات بحثية في الجيولوجيا التطبيقية والاقتصاد القياسي والحوكمة القانونية.",
    "achievementsEn": "Applied research programs in geology, econometrics, industrial safety, and legal studies.",
    "achievementsFr": "Recherche appliquée en géologie, économétrie, sécurité industrielle et droit.",
    "majorsAr": [
      "العلوم الاقتصادية والتجارية",
      "الحقوق والعلوم السياسية",
      "علوم الأرض والكون",
      "اللغات والعلوم الاجتماعية"
    ],
    "majorsEn": [
      "Economics & Management",
      "Law & Political Science",
      "Earth & Universe Sciences",
      "Languages & Social Sciences"
    ],
    "majorsFr": [
      "Sciences Économiques",
      "Droit & Sciences Politiques",
      "Sciences de la Terre",
      "Langues & Sciences Sociales"
    ],
    "mapQuery": "Université Oran 2 Mohamed Ben Ahmed Belgaid Oran Algeria"
  },
  "enpo-ma-oran": {
    "coverPath": "campus-covers/oran-polytech-campus.jpg",
    "coords": [
      35.6472,
      -0.6184
    ],
    "campusAr": "السانيا، وهران (قرب القطب التكنولوجي)",
    "campusEn": "Es Sénia Engineering Hub, Oran",
    "campusFr": "Pôle d'Es Sénia, Oran",
    "social": {
      "facebook": "https://www.facebook.com/ENPOran/",
      "linkedin": "https://www.linkedin.com/school/ecole-nationale-polytechnique-d-oran-maurice-audin/",
      "x": "https://x.com/ENPOran",
      "youtube": "https://www.youtube.com/@enporanmauriceaudin"
    },
    "distinctionAr": "مدرسة وطنية كبرى بنخبة من طلبة الأقسام التحضيرية لتخريج مهندسي دولة في الصناعة والتقنية.",
    "distinctionEn": "Selective national polytechnic engineering school training top graduates in industrial tech.",
    "distinctionFr": "Grande école polytechnique sélective formant des ingénieurs d'État d'élite.",
    "achievementsAr": "مشاريع تخرج تطبيقية مرتبطة بالقطاع الصناعي والطاقوي ومسابقات وطنية للابتكار.",
    "achievementsEn": "Industry-linked capstone R&D projects and national engineering innovation awards.",
    "achievementsFr": "Projets industriels appliqués et distinctions nationales en innovation.",
    "majorsAr": [
      "الهندسة الكيميائية والطرائق",
      "الهندسة الصناعية والأنظمة",
      "الهندسة المدنية والميكانيكية",
      "الأوتوماتيك والأنظمة المدمجة"
    ],
    "majorsEn": [
      "Process & Chemical Eng.",
      "Industrial & Systems Eng.",
      "Civil & Mechanical Eng.",
      "Automation & Embedded Systems"
    ],
    "majorsFr": [
      "Génie des Procédés",
      "Génie Industriel",
      "Génie Civil & Mécanique",
      "Automatique & Systèmes"
    ],
    "mapQuery": "École Nationale Polytechnique d'Oran Maurice Audin Oran Algeria"
  },
  "ese-oran": {
    "coverPath": "campus-covers/oran-mediterranean.jpg",
    "coords": [
      35.7294,
      -0.5418
    ],
    "campusAr": "حي الصباح / بلقايد، وهران",
    "campusEn": "Bir El Djir / Belgaïd Campus, Oran",
    "campusFr": "Campus Bir El Djir, Oran",
    "social": {
      "facebook": "https://www.facebook.com/eseoran.officiel/",
      "linkedin": "https://www.linkedin.com/school/ecole-superieure-d-economie-d-oran/",
      "x": "https://x.com/ESE_Oran",
      "youtube": "https://www.youtube.com/@eseoran"
    },
    "distinctionAr": "مدرسة عليا متخصصة في الاقتصاد الكمي والمالية والبنوك والتجارة الدولية.",
    "distinctionEn": "Higher school specializing in quantitative economics, corporate finance, and global trade.",
    "distinctionFr": "École supérieure dédiée à l'économie quantitative, à la finance et au commerce international.",
    "achievementsAr": "تكوين نوعي في الهندسة المالية وتحليل البيانات الاقتصادية باللغتين الإنجليزية والفرنسية.",
    "achievementsEn": "Specialized quantitative modeling and financial engineering tracks with strong employability.",
    "achievementsFr": "Formation pointue en ingénierie financière et modélisation économique.",
    "majorsAr": [
      "المالية والمحاسبة",
      "الاقتصاد الكمي والإحصاء",
      "النقد والبنوك",
      "إدارة الأعمال الاستراتيجية"
    ],
    "majorsEn": [
      "Finance & Accounting",
      "Quantitative Economics",
      "Banking & Monetary Policy",
      "Strategic Management"
    ],
    "majorsFr": [
      "Finance & Comptabilité",
      "Économie Quantitative",
      "Monnaie & Banque",
      "Management Stratégique"
    ],
    "mapQuery": "École Supérieure d'Économie d'Oran Oran Algeria"
  },
  "esgee-oran": {
    "coverPath": "campus-covers/polytech-lab.jpg",
    "coords": [
      35.7135,
      -0.5621
    ],
    "campusAr": "القطب العلمي بئر الجير، وهران",
    "campusEn": "Bir El Djir Energy Hub, Oran",
    "campusFr": "Pôle Bir El Djir, Oran",
    "social": {
      "facebook": "https://www.facebook.com/ESGEE.Oran/",
      "linkedin": "https://www.linkedin.com/school/esgee-oran/",
      "x": "https://x.com/ESGEE_Oran",
      "youtube": "https://www.youtube.com/@esgeeoran"
    },
    "distinctionAr": "مدرسة وطنية متفردة في هندسة الشبكات الكهربائية، الإلكترونيك، والطاقات النظيفة.",
    "distinctionEn": "National higher school dedicated strictly to electrical power grids, electronics, and energy.",
    "distinctionFr": "École nationale spécialisée en réseaux électriques, électronique et énergies propres.",
    "achievementsAr": "أبحاث رائدة في الشبكات الذكية وتحسين كفاءة الطاقة والتحكم في الأنظمة الكهربائية.",
    "achievementsEn": "Applied R&D in smart grids, power electronics, and high-voltage energy efficiency.",
    "achievementsFr": "Recherche en réseaux intelligents, électronique de puissance et efficacité énergétique.",
    "majorsAr": [
      "هندسة الشبكات الكهربائية",
      "الإلكترونيك الصناعي",
      "الطاقات النظيفة والمتجددة",
      "التحكم الآلي والأوتوماتيك"
    ],
    "majorsEn": [
      "Electrical Power Grids",
      "Industrial Electronics",
      "Clean & Renewable Energy",
      "Control & Automation"
    ],
    "majorsFr": [
      "Réseaux Électriques",
      "Électronique Industrielle",
      "Énergies Renouvelables",
      "Automatique"
    ],
    "mapQuery": "ESGEE Ecole Superieure en Genie Electrique et Energetique Oran Algeria"
  },
  "essbo-oran": {
    "coverPath": "campus-covers/biomed-research.jpg",
    "coords": [
      35.7248,
      -0.5382
    ],
    "campusAr": "بئر الجير - بلقايد، وهران",
    "campusEn": "Bir El Djir Biotech Pole, Oran",
    "campusFr": "Pôle biotech de Bir El Djir, Oran",
    "social": {
      "facebook": "https://www.facebook.com/ESSBOran/",
      "linkedin": "https://www.linkedin.com/school/ecole-superieure-des-sciences-biologiques-d-oran/",
      "x": "https://x.com/ESSB_Oran",
      "youtube": "https://www.youtube.com/@essboran"
    },
    "distinctionAr": "قطب امتياز وطني في العلوم البيولوجية الجزيئية والبيوتكنولوجيا الطبية والصناعية.",
    "distinctionEn": "Center of excellence in molecular biology, bioengineering, and biomedical biotechnology.",
    "distinctionFr": "Pôle d'excellence national en biologie moléculaire et biotechnologie médicale.",
    "achievementsAr": "تجهيزات مخبرية دقيقة في علم الوراثة، الميكروبيولوجيا، واكتشاف الجزيئات الحيوية.",
    "achievementsEn": "Precision genomic, microbiology, and bioactive biomolecule discovery research facilities.",
    "achievementsFr": "Équipements de pointe en génomique, microbiologie et bio-ingénierie.",
    "majorsAr": [
      "البيولوجيا الجزيئية والخلوية",
      "البيوتكنولوجيا الطبية",
      "هندسة الأنزيمات والميكروبيولوجيا",
      "المعلوماتية الحيوية"
    ],
    "majorsEn": [
      "Molecular & Cell Biology",
      "Medical Biotechnology",
      "Microbiology & Bioengineering",
      "Bioinformatics"
    ],
    "majorsFr": [
      "Biologie Moléculaire",
      "Biotechnologie Médicale",
      "Microbiologie",
      "Bio-informatique"
    ],
    "mapQuery": "École Supérieure des Sciences Biologiques d'Oran ESSBO Oran Algeria"
  },
  "ens-oran": {
    "coverPath": "campus-covers/oran-belgaid-campus.jpg",
    "coords": [
      35.7341,
      -0.5315
    ],
    "campusAr": "بلقايد - بئر الجير، وهران",
    "campusEn": "Belgaïd Campus, Oran",
    "campusFr": "Campus Belgaïd, Oran",
    "social": {
      "facebook": "https://www.facebook.com/ENSOranAmmourAhmed/",
      "linkedin": "https://www.linkedin.com/school/ecole-normale-superieure-d-oran/",
      "x": "https://x.com/ENSOran",
      "youtube": "https://www.youtube.com/@ensoran"
    },
    "distinctionAr": "مؤسسة مرجعية لتكوين أساتذة التعليم الثانوي والمتوسط في العلوم واللغات والتكنولوجيا.",
    "distinctionEn": "Premier teacher-training institution forming certified STEM, humanities, and language educators.",
    "distinctionFr": "Établissement de référence formant les professeurs certifiés en sciences et lettres.",
    "achievementsAr": "برامج بيداغوجية حديثة ومخابر تعليمية تدمج الذكاء التربوي والوسائط التعليمية.",
    "achievementsEn": "Modern pedagogy labs integrating educational research and digital classroom methodologies.",
    "achievementsFr": "Pédagogie moderne et laboratoires didactiques intégrant les outils numériques.",
    "majorsAr": [
      "الرياضيات والإعلام الآلي",
      "الفيزياء والكيمياء",
      "اللغة العربية وآدابها",
      "اللغات الأجنبية والعلوم الطبيعية"
    ],
    "majorsEn": [
      "Mathematics & Computing",
      "Physics & Chemistry",
      "Arabic Literature",
      "Foreign Languages & Life Sciences"
    ],
    "majorsFr": [
      "Maths & Informatique",
      "Physique & Chimie",
      "Lettres Arabes",
      "Langues & Sciences de la Vie"
    ],
    "mapQuery": "École Normale Supérieure d'Oran Ammour Ahmed Oran Algeria"
  }
};

export const WILAYA_COORDS: Record<string, [number, number]> = {
  "10": [
    36.3749,
    3.902
  ],
  "11": [
    22.785,
    5.5228
  ],
  "12": [
    35.4042,
    8.1242
  ],
  "13": [
    34.8783,
    -1.315
  ],
  "14": [
    35.371,
    1.317
  ],
  "15": [
    36.7169,
    4.0497
  ],
  "16": [
    36.7538,
    3.0588
  ],
  "17": [
    34.6728,
    3.263
  ],
  "18": [
    36.8206,
    5.7667
  ],
  "19": [
    36.1911,
    5.4137
  ],
  "20": [
    34.8303,
    0.1517
  ],
  "21": [
    36.8762,
    6.9092
  ],
  "22": [
    35.1899,
    -0.6308
  ],
  "23": [
    36.9,
    7.7667
  ],
  "24": [
    36.4621,
    7.4261
  ],
  "25": [
    36.365,
    6.6147
  ],
  "26": [
    36.2642,
    2.7539
  ],
  "27": [
    35.9312,
    0.0892
  ],
  "28": [
    35.7058,
    4.5419
  ],
  "29": [
    35.3966,
    0.1403
  ],
  "30": [
    31.9493,
    5.325
  ],
  "31": [
    35.6971,
    -0.6308
  ],
  "32": [
    33.6832,
    1.0193
  ],
  "33": [
    26.505,
    8.483
  ],
  "34": [
    36.0732,
    4.7611
  ],
  "35": [
    36.7525,
    3.4772
  ],
  "36": [
    36.7667,
    8.3167
  ],
  "37": [
    27.6742,
    -8.1474
  ],
  "38": [
    35.6072,
    1.8108
  ],
  "39": [
    33.3683,
    6.8674
  ],
  "40": [
    35.4358,
    7.1433
  ],
  "41": [
    36.2864,
    7.9511
  ],
  "42": [
    36.5897,
    2.4475
  ],
  "43": [
    36.4503,
    6.2644
  ],
  "44": [
    36.2641,
    1.9679
  ],
  "45": [
    33.2667,
    -0.3167
  ],
  "46": [
    35.2975,
    -1.1404
  ],
  "47": [
    32.4909,
    3.6735
  ],
  "48": [
    35.7373,
    0.556
  ],
  "49": [
    29.2631,
    0.2309
  ],
  "50": [
    21.3269,
    0.9462
  ],
  "51": [
    34.4,
    5.0667
  ],
  "52": [
    30.5797,
    2.8794
  ],
  "53": [
    27.1935,
    2.4607
  ],
  "54": [
    19.5669,
    5.7722
  ],
  "55": [
    33.1067,
    6.058
  ],
  "56": [
    24.5542,
    9.484
  ],
  "57": [
    33.9,
    5.9667
  ],
  "58": [
    30.5789,
    2.88
  ],
  "59": [
    35.1667,
    1.8333
  ],
  "60": [
    35.8167,
    4.7833
  ],
  "61": [
    34.4833,
    0.5667
  ],
  "62": [
    34.7167,
    2.5833
  ],
  "63": [
    36.7667,
    2.8833
  ],
  "64": [
    34.8167,
    -1.7333
  ],
  "65": [
    33.6667,
    -0.9667
  ],
  "66": [
    35.95,
    5.6833
  ],
  "67": [
    36.6833,
    5.9333
  ],
  "68": [
    36.2833,
    7.5667
  ],
  "69": [
    35.1667,
    2.75
  ],
  "01": [
    27.8742,
    -0.2939
  ],
  "02": [
    36.1653,
    1.3345
  ],
  "03": [
    33.8,
    2.8651
  ],
  "04": [
    35.8754,
    7.1135
  ],
  "05": [
    35.556,
    6.1741
  ],
  "06": [
    36.7509,
    5.0567
  ],
  "07": [
    34.8504,
    5.728
  ],
  "08": [
    31.6167,
    -2.2167
  ],
  "09": [
    36.47,
    2.8277
  ]
};

export const GLOBAL_UNIVERSITIES: GlobalUniversity[] = [
  {
    "isGlobal": true,
    "slug": "mit-usa",
    "shortName": "MIT",
    "nameAr": "معهد ماساتشوستس للتكنولوجيا (MIT)",
    "nameEn": "Massachusetts Institute of Technology (MIT)",
    "nameFr": "Massachusetts Institute of Technology (MIT)",
    "countryCode": "US",
    "countryAr": "الولايات المتحدة",
    "countryEn": "United States",
    "countryFr": "États-Unis",
    "cityAr": "كامبريدج، ماساتشوستس",
    "cityEn": "Cambridge, MA",
    "cityFr": "Cambridge, MA",
    "establishedYear": 1861,
    "coverPath": "campus-covers/polytech-lab.jpg",
    "officialWebsite": "https://www.mit.edu",
    "mapQuery": "Massachusetts Institute of Technology Cambridge MA",
    "distinctionAr": "المؤسسة الأولى عالمياً في الهندسة والذكاء الاصطناعي والابتكار التطبيقي.",
    "distinctionEn": "Global leader in engineering, computer science, AI research, and deep-tech entrepreneurship.",
    "distinctionFr": "Leader mondial en ingénierie, informatique, intelligence artificielle et innovation.",
    "achievementsAr": "أكثر من 100 جائزة نوبل، رواد في الحوسبة الكمية وبيولوجيا الأعصاب عبر مختبرات CSAIL وميديا لاب.",
    "achievementsEn": "100+ Nobel laureates; breakthroughs in quantum computing and AI at CSAIL and Media Lab.",
    "achievementsFr": "Plus de 100 prix Nobel et avancées majeures au CSAIL et au Media Lab.",
    "majorsAr": [
      "علوم الحاسوب والذكاء الاصطناعي",
      "الهندسة الكهربائية والميكانيكية",
      "الفيزياء والرياضيات",
      "الاقتصاد القياسي والهندسة الحيوية"
    ],
    "majorsEn": [
      "Computer Science & AI",
      "Electrical & Mechanical Eng.",
      "Physics & Mathematics",
      "Econometrics & Bioengineering"
    ],
    "majorsFr": [
      "Informatique & IA",
      "Génie Électrique",
      "Physique & Maths",
      "Économétrie & Bio-ingénierie"
    ],
    "coords": [
      42.3601,
      -71.0942
    ],
    "campusAr": "كامبريدج، ماساتشوستس",
    "campusEn": "Cambridge Main Campus",
    "campusFr": "Campus principal de Cambridge",
    "social": {
      "facebook": "https://www.facebook.com/MITnews/",
      "linkedin": "https://www.linkedin.com/school/mit/",
      "x": "https://x.com/MIT",
      "youtube": "https://www.youtube.com/@mit"
    }
  },
  {
    "isGlobal": true,
    "slug": "stanford-usa",
    "shortName": "Stanford",
    "nameAr": "جامعة ستانفورد",
    "nameEn": "Stanford University",
    "nameFr": "Université Stanford",
    "countryCode": "US",
    "countryAr": "الولايات المتحدة",
    "countryEn": "United States",
    "countryFr": "États-Unis",
    "cityAr": "ستانفورد، كاليفورنيا",
    "cityEn": "Stanford, CA",
    "cityFr": "Stanford, CA",
    "establishedYear": 1885,
    "coverPath": "campus-covers/oran-mediterranean.jpg",
    "officialWebsite": "https://www.stanford.edu",
    "mapQuery": "Stanford University California",
    "distinctionAr": "القلب البحثي لوادي السيليكون ومنصة تأسيس أبرز الشركات التكنولوجية والأبحاث البيوطبية.",
    "distinctionEn": "Research powerhouse of Silicon Valley uniting AI, biomedical science, and startup creation.",
    "distinctionFr": "Cœur académique de la Silicon Valley alliant IA, médecine et entrepreneuriat.",
    "achievementsAr": "أبحاث رائدة في التعلم العميق وطب الجينوم مع أكثر من 36 جائزة نوبل وتورينغ.",
    "achievementsEn": "Pioneered deep learning, genomic medicine, and dozens of Nobel & Turing distinctions.",
    "achievementsFr": "Pionnière en apprentissage profond et médecine génomique.",
    "majorsAr": [
      "علوم الحاسوب",
      "الهندسة الطبية الحيوية",
      "إدارة الأعمال والابتكار",
      "العلوم السياسية والدولية"
    ],
    "majorsEn": [
      "Computer Science",
      "Biomedical Engineering",
      "Business & Innovation",
      "Political Science"
    ],
    "majorsFr": [
      "Informatique",
      "Génie Biomédical",
      "Commerce & Innovation",
      "Sciences Politiques"
    ],
    "coords": [
      37.4275,
      -122.1697
    ],
    "campusAr": "وادي السيليكون، كاليفورنيا",
    "campusEn": "Stanford Main Quad, CA",
    "campusFr": "Campus de Stanford, CA",
    "social": {
      "facebook": "https://www.facebook.com/stanford/",
      "linkedin": "https://www.linkedin.com/school/stanford-university/",
      "x": "https://x.com/Stanford",
      "youtube": "https://www.youtube.com/@stanford"
    }
  },
  {
    "isGlobal": true,
    "slug": "harvard-usa",
    "shortName": "Harvard",
    "nameAr": "جامعة هارفارد",
    "nameEn": "Harvard University",
    "nameFr": "Université Harvard",
    "countryCode": "US",
    "countryAr": "الولايات المتحدة",
    "countryEn": "United States",
    "countryFr": "États-Unis",
    "cityAr": "كامبريدج، ماساتشوستس",
    "cityEn": "Cambridge, MA",
    "cityFr": "Cambridge, MA",
    "establishedYear": 1636,
    "coverPath": "campus-covers/oxford-heritage.jpg",
    "officialWebsite": "https://www.harvard.edu",
    "mapQuery": "Harvard University Cambridge MA",
    "distinctionAr": "أقدم جامعة أمريكية وأكبر مكتبة أكاديمية في العالم بمرجعية عالمية في الطب والقانون والإدارة.",
    "distinctionEn": "Oldest US university housing the world's largest academic library across law, medicine, and policy.",
    "distinctionFr": "Plus ancienne université américaine, référence mondiale en droit, médecine et sciences sociales.",
    "achievementsAr": "أكثر من 160 حائزاً على نوبل، وإنجازات طبية حاسمة عبر مستشفيات ومدرسة طب هارفارد.",
    "achievementsEn": "160+ Nobel affiliations and landmark biomedical discoveries through Harvard Medical School.",
    "achievementsFr": "Plus de 160 lauréats Nobel et découvertes médicales majeures.",
    "majorsAr": [
      "الطب والعلوم الصحية",
      "القانون والسياسات العامة",
      "الاقتصاد والعلوم الاجتماعية",
      "البيولوجيا الجزيئية وعلوم البيانات"
    ],
    "majorsEn": [
      "Medicine & Public Health",
      "Law & Public Policy",
      "Economics & Social Sciences",
      "Molecular Biology & Data Science"
    ],
    "majorsFr": [
      "Médecine & Santé",
      "Droit & Politique",
      "Économie & Sociologie",
      "Biologie & Data Science"
    ],
    "coords": [
      42.377,
      -71.1167
    ],
    "campusAr": "ساحة هارفارد، كامبريدج",
    "campusEn": "Harvard Yard, Cambridge",
    "campusFr": "Harvard Yard, Cambridge",
    "social": {
      "facebook": "https://www.facebook.com/Harvard/",
      "linkedin": "https://www.linkedin.com/school/harvard-university/",
      "x": "https://x.com/Harvard",
      "youtube": "https://www.youtube.com/@harvard"
    }
  },
  {
    "isGlobal": true,
    "slug": "caltech-usa",
    "shortName": "Caltech",
    "nameAr": "معهد كاليفورنيا للتكنولوجيا (Caltech)",
    "nameEn": "California Institute of Technology (Caltech)",
    "nameFr": "California Institute of Technology",
    "countryCode": "US",
    "countryAr": "الولايات المتحدة",
    "countryEn": "United States",
    "countryFr": "États-Unis",
    "cityAr": "باسادينا، كاليفورنيا",
    "cityEn": "Pasadena, CA",
    "cityFr": "Pasadena, CA",
    "establishedYear": 1891,
    "coverPath": "campus-covers/biomed-research.jpg",
    "officialWebsite": "https://www.caltech.edu",
    "mapQuery": "Caltech Pasadena California",
    "distinctionAr": "نخبة البحث الأساسي في الفيزياء الفلكية والهندسة الفضائية وإدارة مختبر الدفع النفاث لـ NASA.",
    "distinctionEn": "Ultra-focused research institute managing NASA's JPL with world-leading physics and astrophysics.",
    "distinctionFr": "Institut de pointe gérant le JPL de la NASA, leader en physique et astrophysique.",
    "achievementsAr": "رصد موجات الجاذبية عبر مرصد LIGO ونسبة قياسية من جوائز نوبل مقارنة بعدد الطلبة.",
    "achievementsEn": "Co-led LIGO gravitational wave discovery and holds one of the highest Nobel-per-faculty ratios.",
    "achievementsFr": "Co-découvreur des ondes gravitationnelles (LIGO) et ratio exceptionnel de prix Nobel.",
    "majorsAr": [
      "الفيزياء والفيزياء الفلكية",
      "الهندسة الفضائية والطيران",
      "الكيمياء الكمية",
      "الجيولوجيا وعلوم الكواكب"
    ],
    "majorsEn": [
      "Physics & Astrophysics",
      "Aerospace Engineering",
      "Quantum Chemistry",
      "Planetary Sciences"
    ],
    "majorsFr": [
      "Physique & Astrophysique",
      "Génie Aérospatial",
      "Chimie Quantique",
      "Sciences Planétaires"
    ],
    "coords": [
      34.1377,
      -118.1253
    ],
    "campusAr": "باسادينا، كاليفورنيا",
    "campusEn": "Pasadena Campus, CA",
    "campusFr": "Campus de Pasadena, CA",
    "social": {
      "facebook": "https://www.facebook.com/CaliforniaInstituteofTechnology/",
      "linkedin": "https://www.linkedin.com/school/california-institute-of-technology/",
      "x": "https://x.com/Caltech",
      "youtube": "https://www.youtube.com/@caltech"
    }
  },
  {
    "isGlobal": true,
    "slug": "berkeley-usa",
    "shortName": "UC Berkeley",
    "nameAr": "جامعة كاليفورنيا في بيركلي",
    "nameEn": "University of California, Berkeley",
    "nameFr": "Université de Californie à Berkeley",
    "countryCode": "US",
    "countryAr": "الولايات المتحدة",
    "countryEn": "United States",
    "countryFr": "États-Unis",
    "cityAr": "بيركلي، كاليفورنيا",
    "cityEn": "Berkeley, CA",
    "cityFr": "Berkeley, CA",
    "establishedYear": 1868,
    "coverPath": "campus-covers/oran-mediterranean.jpg",
    "officialWebsite": "https://www.berkeley.edu",
    "mapQuery": "University of California Berkeley",
    "distinctionAr": "الجامعة الحكومية الأبرز عالمياً في البرمجيات مفتوحة المصدر، الكيمياء، والفيزياء النووية.",
    "distinctionEn": "Top public research university known for open-source computing, CRISPR, and nuclear science.",
    "distinctionFr": "Université publique majeure reconnue pour l'informatique, CRISPR et la chimie.",
    "achievementsAr": "تطوير تقنية تعديل الجينات CRISPR-Cas9 واكتشاف 16 عنصراً كيميائياً في الجدول الدوري.",
    "achievementsEn": "Pioneered CRISPR gene editing and contributed to discovering 16 chemical elements.",
    "achievementsFr": "Pionnière de CRISPR-Cas9 et découverte de 16 éléments chimiques.",
    "majorsAr": [
      "علوم الحاسوب EECS",
      "الهندسة الكيميائية والبيولوجيا",
      "الاقتصاد والرياضيات",
      "العلوم البيئية والطاقة"
    ],
    "majorsEn": [
      "EECS & Computer Science",
      "Bioengineering & Chemistry",
      "Economics & Mathematics",
      "Environmental Energy"
    ],
    "majorsFr": [
      "Informatique EECS",
      "Bio-ingénierie & Chimie",
      "Économie & Maths",
      "Énergie & Environnement"
    ],
    "coords": [
      37.8719,
      -122.2585
    ],
    "campusAr": "تلال بيركلي، كاليفورنيا",
    "campusEn": "Berkeley Hills Campus, CA",
    "campusFr": "Campus de Berkeley, CA",
    "social": {
      "facebook": "https://www.facebook.com/UCBerkeley/",
      "linkedin": "https://www.linkedin.com/school/uc-berkeley/",
      "x": "https://x.com/UCBerkeley",
      "youtube": "https://www.youtube.com/@UCBerkeley"
    }
  },
  {
    "isGlobal": true,
    "slug": "princeton-usa",
    "shortName": "Princeton",
    "nameAr": "جامعة برينستون",
    "nameEn": "Princeton University",
    "nameFr": "Université de Princeton",
    "countryCode": "US",
    "countryAr": "الولايات المتحدة",
    "countryEn": "United States",
    "countryFr": "États-Unis",
    "cityAr": "برينستون، نيوجيرسي",
    "cityEn": "Princeton, NJ",
    "cityFr": "Princeton, NJ",
    "establishedYear": 1746,
    "coverPath": "campus-covers/oxford-heritage.jpg",
    "officialWebsite": "https://www.princeton.edu",
    "mapQuery": "Princeton University New Jersey",
    "distinctionAr": "مركز عالمي للرياضيات النظرية والفيزياء والعلوم السياسية والتركيز الفردي على البحث الأكاديمي.",
    "distinctionEn": "Renowned for theoretical physics, pure mathematics, and faculty-mentored undergraduate research.",
    "distinctionFr": "Excellence mondiale en mathématiques pures, physique théorique et affaires publiques.",
    "achievementsAr": "موطن أبحاث آلان تورينغ وجون ناش وحاصلة على عشرات ميداليات فيلدز ونوبل.",
    "achievementsEn": "Legacy of John Nash and Alan Turing alongside multiple Fields Medals and Nobel Prizes.",
    "achievementsFr": "Berceau des travaux de John Nash et de nombreuses médailles Fields.",
    "majorsAr": [
      "الرياضيات البحتة والتطبيقية",
      "الفيزياء الفلكية والنظرية",
      "علوم الحاسوب",
      "العلاقات الدولية والاقتصاد"
    ],
    "majorsEn": [
      "Mathematics",
      "Theoretical Physics",
      "Computer Science",
      "International Affairs & Economics"
    ],
    "majorsFr": [
      "Mathématiques",
      "Physique Théorique",
      "Informatique",
      "Affaires Internationales"
    ],
    "coords": [
      40.3431,
      -74.6551
    ],
    "campusAr": "حرم ناساو التاريخي، برينستون",
    "campusEn": "Nassau Hall Campus, NJ",
    "campusFr": "Campus de Princeton, NJ",
    "social": {
      "facebook": "https://www.facebook.com/princetonu/",
      "linkedin": "https://www.linkedin.com/school/princeton-university/",
      "x": "https://x.com/Princeton",
      "youtube": "https://www.youtube.com/@princeton"
    }
  },
  {
    "isGlobal": true,
    "slug": "oxford-uk",
    "shortName": "Oxford",
    "nameAr": "جامعة أكسفورد",
    "nameEn": "University of Oxford",
    "nameFr": "Université d'Oxford",
    "countryCode": "GB",
    "countryAr": "المملكة المتحدة",
    "countryEn": "United Kingdom",
    "countryFr": "Royaume-Uni",
    "cityAr": "أكسفورد",
    "cityEn": "Oxford",
    "cityFr": "Oxford",
    "establishedYear": 1096,
    "coverPath": "campus-covers/oxford-heritage.jpg",
    "officialWebsite": "https://www.ox.ac.uk",
    "mapQuery": "University of Oxford United Kingdom",
    "distinctionAr": "أقدم جامعة في العالم الناطق بالإنجليزية بنظام تعليمي فردي فريد (Tutorials) وإرث علمي عريق.",
    "distinctionEn": "Oldest English-speaking university renowned for bespoke tutorial teaching and global research impact.",
    "distinctionFr": "Plus ancienne université anglophone, célèbre pour ses tutorats et son excellence globale.",
    "achievementsAr": "تطوير لقاحات عالمية، قيادة أبحاث العلوم الطبية والإنسانية، ومكتبة بودليان التاريخية.",
    "achievementsEn": "Developed global vaccines, houses the Bodleian Libraries, and leads global medical & humanities citations.",
    "achievementsFr": "Recherche médicale de pointe, bibliothèques Bodléiennes et plus de 70 prix Nobel.",
    "majorsAr": [
      "الطب والعلوم الحيوية",
      "الفلسفة والسياسة والاقتصاد PPE",
      "الرياضيات وعلوم الحاسوب",
      "القانون والتاريخ"
    ],
    "majorsEn": [
      "Medicine & Life Sciences",
      "Philosophy, Politics & Economics",
      "Mathematics & CS",
      "Law & History"
    ],
    "majorsFr": [
      "Médecine & Biologie",
      "PPE (Philo-Pol-Éco)",
      "Maths & Informatique",
      "Droit & Histoire"
    ],
    "coords": [
      51.7548,
      -1.2544
    ],
    "campusAr": "مجمع كليات أكسفورد التاريخي",
    "campusEn": "Radcliffe Square & Oxford Colleges",
    "campusFr": "Collèges historiques d'Oxford",
    "social": {
      "facebook": "https://www.facebook.com/the.university.of.oxford/",
      "linkedin": "https://www.linkedin.com/school/oxforduni/",
      "x": "https://x.com/UniofOxford",
      "youtube": "https://www.youtube.com/@oxford"
    }
  },
  {
    "isGlobal": true,
    "slug": "cambridge-uk",
    "shortName": "Cambridge",
    "nameAr": "جامعة كامبريدج",
    "nameEn": "University of Cambridge",
    "nameFr": "Université de Cambridge",
    "countryCode": "GB",
    "countryAr": "المملكة المتحدة",
    "countryEn": "United Kingdom",
    "countryFr": "Royaume-Uni",
    "cityAr": "كامبريدج",
    "cityEn": "Cambridge",
    "cityFr": "Cambridge",
    "establishedYear": 1209,
    "coverPath": "campus-covers/oxford-heritage.jpg",
    "officialWebsite": "https://www.cam.ac.uk",
    "mapQuery": "University of Cambridge United Kingdom",
    "distinctionAr": "مركز تاريخي لاكتشاف بنية الحمض النووي والفيزياء الكلاسيكية والحوسبة والذكاء الاصطناعي.",
    "distinctionEn": "Historic cradle of DNA structure discovery, physics breakthroughs, and Cambridge Silicon Fen.",
    "distinctionFr": "Berceau historique de la découverte de l'ADN, de la physique et du pôle technologique Silicon Fen.",
    "achievementsAr": "أكثر من 120 حائزاً على جائزة نوبل، وإنجازات ممتدة من نيوتن وهوكينغ إلى الحوسبة الحديثة.",
    "achievementsEn": "120+ Nobel laureates spanning from Newton and Hawking to modern AI and biotechnology.",
    "achievementsFr": "Plus de 120 prix Nobel, de Newton et Hawking à l'IA moderne.",
    "majorsAr": [
      "العلوم الطبيعية والفيزياء",
      "الرياضيات والهندسة",
      "علوم الحاسوب",
      "البيولوجيا والطب السريري"
    ],
    "majorsEn": [
      "Natural Sciences & Physics",
      "Mathematics & Engineering",
      "Computer Science",
      "Clinical Medicine"
    ],
    "majorsFr": [
      "Sciences Naturelles",
      "Maths & Ingénierie",
      "Informatique",
      "Médecine Clinique"
    ],
    "coords": [
      52.2043,
      0.1149
    ],
    "campusAr": "حرم كامبريدج الجامعي التاريخي",
    "campusEn": "Senate House & Cambridge Colleges",
    "campusFr": "Collèges de Cambridge",
    "social": {
      "facebook": "https://www.facebook.com/cambridge.university/",
      "linkedin": "https://www.linkedin.com/school/university-of-cambridge/",
      "x": "https://x.com/Cambridge_Uni",
      "youtube": "https://www.youtube.com/@cambridgeuniversity"
    }
  },
  {
    "isGlobal": true,
    "slug": "imperial-uk",
    "shortName": "Imperial",
    "nameAr": "كلية إمبريال لندن",
    "nameEn": "Imperial College London",
    "nameFr": "Imperial College London",
    "countryCode": "GB",
    "countryAr": "المملكة المتحدة",
    "countryEn": "United Kingdom",
    "countryFr": "Royaume-Uni",
    "cityAr": "لندن",
    "cityEn": "London",
    "cityFr": "Londres",
    "establishedYear": 1907,
    "coverPath": "campus-covers/biomed-research.jpg",
    "officialWebsite": "https://www.imperial.ac.uk",
    "mapQuery": "Imperial College London South Kensington",
    "distinctionAr": "الجامعة البريطانية الوحيدة المتخصصة حصرياً في العلوم، الهندسة، الطب، وإدارة الأعمال التقنية.",
    "distinctionEn": "UK institution dedicated exclusively to science, engineering, medicine, and technology-led business.",
    "distinctionFr": "Université britannique dédiée uniquement aux sciences, à l'ingénierie et à la médecine.",
    "achievementsAr": "أبحاث رائدة في الوبائيات، الروبوتيك الجراحي، وهندسة الطيران في قلب ساوث كنسينغتون.",
    "achievementsEn": "Global leadership in infectious disease modeling, surgical robotics, and clean-energy engineering.",
    "achievementsFr": "Leadership en épidémiologie, robotique chirurgicale et énergie propre.",
    "majorsAr": [
      "الهندسة الفضائية والميكانيكية",
      "الحوسبة والذكاء الاصطناعي",
      "الطب الحيوي",
      "الرياضيات المالية"
    ],
    "majorsEn": [
      "Aeronautical & Mechanical Eng.",
      "Computing & AI",
      "Biomedical Sciences",
      "Financial Mathematics"
    ],
    "majorsFr": [
      "Génie Aéronautique",
      "Informatique & IA",
      "Sciences Biomédicales",
      "Maths Financières"
    ],
    "coords": [
      51.4988,
      -0.1749
    ],
    "campusAr": "ساوث كينسينغتون، لندن",
    "campusEn": "South Kensington Campus, London",
    "campusFr": "South Kensington, Londres",
    "social": {
      "facebook": "https://www.facebook.com/imperialcollegelondon/",
      "linkedin": "https://www.linkedin.com/school/imperial-college-london/",
      "x": "https://x.com/imperialcollege",
      "youtube": "https://www.youtube.com/@imperialcollegevideo"
    }
  },
  {
    "isGlobal": true,
    "slug": "ucl-uk",
    "shortName": "UCL",
    "nameAr": "كلية لندن الجامعية (UCL)",
    "nameEn": "University College London (UCL)",
    "nameFr": "University College London (UCL)",
    "countryCode": "GB",
    "countryAr": "المملكة المتحدة",
    "countryEn": "United Kingdom",
    "countryFr": "Royaume-Uni",
    "cityAr": "لندن",
    "cityEn": "London",
    "cityFr": "Londres",
    "establishedYear": 1826,
    "coverPath": "campus-covers/biomed-research.jpg",
    "officialWebsite": "https://www.ucl.ac.uk",
    "mapQuery": "University College London Bloomsbury London",
    "distinctionAr": "مؤسسة شاملة في قلب لندن تجمع العمارة والعلوم العصبية والذكاء الاصطناعي.",
    "distinctionEn": "Multi-faculty London powerhouse spanning architecture (Bartlett), neuroscience, and AI.",
    "distinctionFr": "Grande université londonienne réputée en architecture, neurosciences et IA.",
    "achievementsAr": "أكثر من 30 جائزة نوبل، وإسهامات رائدة في تعلم الآلة (DeepMind alumni) والأعصاب.",
    "achievementsEn": "30+ Nobel laureates and global acclaim in neuroscience and machine learning research.",
    "achievementsFr": "Plus de 30 lauréats Nobel et pôle majeur en neurosciences.",
    "majorsAr": [
      "العلوم العصبية والطب",
      "العمارة والتخطيط الحضري",
      "علوم الحاسوب",
      "الاقتصاد والقانون"
    ],
    "majorsEn": [
      "Neuroscience & Medicine",
      "Architecture & Bartlett",
      "Computer Science",
      "Economics & Law"
    ],
    "majorsFr": [
      "Neurosciences",
      "Architecture",
      "Informatique",
      "Économie & Droit"
    ],
    "coords": [
      51.5246,
      -0.134
    ],
    "campusAr": "بلومزبري، وسط لندن",
    "campusEn": "Bloomsbury Campus, London",
    "campusFr": "Bloomsbury, Londres",
    "social": {
      "facebook": "https://www.facebook.com/uclofficial/",
      "linkedin": "https://www.linkedin.com/school/university-college-london/",
      "x": "https://x.com/ucl",
      "youtube": "https://www.youtube.com/@UCLTV"
    }
  },
  {
    "isGlobal": true,
    "slug": "edinburgh-uk",
    "shortName": "Edinburgh",
    "nameAr": "جامعة إدنبرة",
    "nameEn": "University of Edinburgh",
    "nameFr": "Université d'Édimbourg",
    "countryCode": "GB",
    "countryAr": "المملكة المتحدة",
    "countryEn": "United Kingdom",
    "countryFr": "Royaume-Uni",
    "cityAr": "إدنبرة، اسكتلندا",
    "cityEn": "Edinburgh, Scotland",
    "cityFr": "Édimbourg",
    "establishedYear": 1583,
    "coverPath": "campus-covers/oxford-heritage.jpg",
    "officialWebsite": "https://www.ed.ac.uk",
    "mapQuery": "University of Edinburgh Scotland",
    "distinctionAr": "عاصمة الذكاء الاصطناعي والأنظمة الموزعة في أوروبا ومهد أبحاث الوراثة السريرية.",
    "distinctionEn": "Historic Scottish university and premier European center for Informatics, AI, and genetics.",
    "distinctionFr": "Université écossaise majeure et centre européen d'excellence en informatique et génétique.",
    "achievementsAr": "إسهامات مفصلية في الاستنساخ الجيني، نظرية الكم (بوزون هيغز)، ومعالجة اللغات الطبيعية.",
    "achievementsEn": "Milestone breakthroughs in genetics, Higgs mechanism physics, and natural language processing.",
    "achievementsFr": "Découvertes clés en génétique, physique (boson de Higgs) et traitement du langage.",
    "majorsAr": [
      "المعلوماتية والذكاء الاصطناعي",
      "الطب البيطري والحيوي",
      "الفيزياء والفلك",
      "اللغويات والعلوم الإنسانية"
    ],
    "majorsEn": [
      "Informatics & AI",
      "Medicine & Genetics",
      "Physics & Astronomy",
      "Linguistics & Humanities"
    ],
    "majorsFr": [
      "Informatique & IA",
      "Médecine & Génétique",
      "Physique",
      "Linguistique"
    ],
    "coords": [
      55.9445,
      -3.1892
    ],
    "campusAr": "الساحة القديمة وجورج سكوير، إدنبرة",
    "campusEn": "Old College & George Square",
    "campusFr": "Old College, Édimbourg",
    "social": {
      "facebook": "https://www.facebook.com/UniversityOfEdinburgh/",
      "linkedin": "https://www.linkedin.com/school/university-of-edinburgh/",
      "x": "https://x.com/EdinburghUni",
      "youtube": "https://www.youtube.com/@EdinburghUniversity"
    }
  },
  {
    "isGlobal": true,
    "slug": "lse-uk",
    "shortName": "LSE",
    "nameAr": "كلية لندن للاقتصاد والعلوم السياسية (LSE)",
    "nameEn": "London School of Economics (LSE)",
    "nameFr": "London School of Economics (LSE)",
    "countryCode": "GB",
    "countryAr": "المملكة المتحدة",
    "countryEn": "United Kingdom",
    "countryFr": "Royaume-Uni",
    "cityAr": "لندن",
    "cityEn": "London",
    "cityFr": "Londres",
    "establishedYear": 1895,
    "coverPath": "campus-covers/oxford-heritage.jpg",
    "officialWebsite": "https://www.lse.ac.uk",
    "mapQuery": "London School of Economics Houghton Street London",
    "distinctionAr": "المدرسة المرجعية عالمياً في الاقتصاد، السياسات العامة، القانون الدولي، وعلم الاجتماع.",
    "distinctionEn": "World-leading specialist university in economics, global governance, law, and social research.",
    "distinctionFr": "Institution de référence mondiale en économie, relations internationales et sciences sociales.",
    "achievementsAr": "18 حائزاً على جائزة نوبل وأكثر من 35 رئيس دولة وحكومة بين خريجيها.",
    "achievementsEn": "18 Nobel laureates and over 35 former or current heads of state among alumni.",
    "achievementsFr": "18 prix Nobel et plus de 35 chefs d'État parmi ses anciens étudiants.",
    "majorsAr": [
      "الاقتصاد والمالية",
      "العلاقات الدولية",
      "علم الاجتماع والسياسة الاجتماعية",
      "القانون الدولي والبيانات"
    ],
    "majorsEn": [
      "Economics & Finance",
      "International Relations",
      "Sociology & Social Policy",
      "International Law"
    ],
    "majorsFr": [
      "Économie & Finance",
      "Relations Internationales",
      "Sociologie",
      "Droit International"
    ],
    "coords": [
      51.5144,
      -0.1165
    ],
    "campusAr": "هوتون ستريت، لندن",
    "campusEn": "Houghton Street Campus, London",
    "campusFr": "Houghton Street, Londres",
    "social": {
      "facebook": "https://www.facebook.com/lseps/",
      "linkedin": "https://www.linkedin.com/school/london-school-of-economics/",
      "x": "https://x.com/LSEnews",
      "youtube": "https://www.youtube.com/@LSE"
    }
  },
  {
    "isGlobal": true,
    "slug": "sorbonne-fr",
    "shortName": "Sorbonne",
    "nameAr": "جامعة السوربون (Sorbonne Université)",
    "nameEn": "Sorbonne University",
    "nameFr": "Sorbonne Université",
    "countryCode": "FR",
    "countryAr": "فرنسا",
    "countryEn": "France",
    "countryFr": "France",
    "cityAr": "باريس",
    "cityEn": "Paris",
    "cityFr": "Paris",
    "establishedYear": 1257,
    "coverPath": "campus-covers/sorbonne-paris-campus.jpg",
    "officialWebsite": "https://www.sorbonne-universite.fr",
    "mapQuery": "Sorbonne Université Campus Pierre et Marie Curie Paris",
    "distinctionAr": "جامعة فرنسية متعددة التخصصات تجمع العلوم الدقيقة والطب والآداب في قلب الحي اللاتيني.",
    "distinctionEn": "Historic Parisian research university uniting sciences, medicine (Pierre et Marie Curie), and arts.",
    "distinctionFr": "Université pluridisciplinaire parisienne alliant sciences, médecine et humanités.",
    "achievementsAr": "33 جائزة نوبل وميدالية فيلدز مع مختبرات رائدة في الرياضيات، علوم البحار، والطب.",
    "achievementsEn": "33 Nobel and Fields Medal winners across pure mathematics, oceanography, and medicine.",
    "achievementsFr": "33 prix Nobel et médailles Fields en mathématiques, physique et médecine.",
    "majorsAr": [
      "الرياضيات والإعلام الآلي",
      "الطب وعلوم الحياة",
      "الفيزياء والكيمياء",
      "الآداب واللغات والحضارة"
    ],
    "majorsEn": [
      "Mathematics & CS",
      "Medicine & Life Sciences",
      "Physics & Chemistry",
      "Literature & Humanities"
    ],
    "majorsFr": [
      "Maths & Informatique",
      "Médecine",
      "Physique & Chimie",
      "Lettres & Humanités"
    ],
    "coords": [
      48.8486,
      2.3435
    ],
    "campusAr": "الحي اللاتيني وحرم بيير وماري كوري، باريس",
    "campusEn": "Quartier Latin & Jussieu, Paris",
    "campusFr": "Quartier Latin & Campus Jussieu, Paris",
    "social": {
      "facebook": "https://www.facebook.com/sorbonne.univ.paris/",
      "linkedin": "https://www.linkedin.com/school/sorbonne-universite/",
      "x": "https://x.com/Sorbonne_Univ_",
      "youtube": "https://www.youtube.com/@SorbonneUniversite"
    }
  },
  {
    "isGlobal": true,
    "slug": "polytechnique-fr",
    "shortName": "École Polytechnique",
    "nameAr": "المدرسة متعددة التقنيات بفرنسا (X)",
    "nameEn": "École Polytechnique (IP Paris)",
    "nameFr": "École Polytechnique (l'X)",
    "countryCode": "FR",
    "countryAr": "فرنسا",
    "countryEn": "France",
    "countryFr": "France",
    "cityAr": "باليزو، باريس",
    "cityEn": "Palaiseau, Paris",
    "cityFr": "Palaiseau",
    "establishedYear": 1794,
    "coverPath": "campus-covers/polytech-lab.jpg",
    "officialWebsite": "https://www.polytechnique.edu",
    "mapQuery": "École Polytechnique Palaiseau France",
    "distinctionAr": "أرقى مدرسة هندسة وعلوم تطبيقية في فرنسا لتكوين النخبة العلمية والصناعية.",
    "distinctionEn": "France's top Grande École combining rigorous mathematics, physics, and engineering leadership.",
    "distinctionFr": "Première école d'ingénieurs de France alliant mathématiques, physique et innovation.",
    "achievementsAr": "مراكز بحث متطورة في الليزر (أبحاث نوبل للفيزياء)، الذكاء الاصطناعي، والطاقات المستدامة.",
    "achievementsEn": "Nobel-winning ultrafast optics research and leadership across Institut Polytechnique de Paris.",
    "achievementsFr": "Recherches primées par le Nobel en optique et excellence de l'IP Paris.",
    "majorsAr": [
      "الرياضيات التطبيقية",
      "الهندسة والفيزياء",
      "الذكاء الاصطناعي وعلوم البيانات",
      "الاقتصاد الكمي"
    ],
    "majorsEn": [
      "Applied Mathematics",
      "Engineering Physics",
      "AI & Data Science",
      "Quantitative Economics"
    ],
    "majorsFr": [
      "Maths Appliquées",
      "Physique & Ingénierie",
      "IA & Data",
      "Économie Quantitative"
    ],
    "coords": [
      48.7131,
      2.2102
    ],
    "campusAr": "هضبة ساكلي، باليزو",
    "campusEn": "Plateau de Saclay, Palaiseau",
    "campusFr": "Plateau de Saclay, Palaiseau",
    "social": {
      "facebook": "https://www.facebook.com/EcolePolytechnique/",
      "linkedin": "https://www.linkedin.com/school/ecole-polytechnique/",
      "x": "https://x.com/Polytechnique",
      "youtube": "https://www.youtube.com/@EcolePolytechnique"
    }
  },
  {
    "isGlobal": true,
    "slug": "psl-fr",
    "shortName": "Université PSL",
    "nameAr": "جامعة باريس للعلوم والآداب (PSL)",
    "nameEn": "Université PSL (Paris Sciences & Lettres)",
    "nameFr": "Université PSL",
    "countryCode": "FR",
    "countryAr": "فرنسا",
    "countryEn": "France",
    "countryFr": "France",
    "cityAr": "باريس",
    "cityEn": "Paris",
    "cityFr": "Paris",
    "establishedYear": 2010,
    "coverPath": "campus-covers/sorbonne-paris-campus.jpg",
    "officialWebsite": "https://psl.eu",
    "mapQuery": "Université PSL Rue Mazarine Paris",
    "distinctionAr": "تجمّع نخبوي يضم ENS ومين باريس ومرصد باريس ومعهد كوري في أعلى التصنيفات العالمية.",
    "distinctionEn": "Collegiate university uniting ENS Paris, Mines Paris, Curie Institute, and Dauphine.",
    "distinctionFr": "Université fédérant l'ENS, Mines Paris, l'Institut Curie et Paris-Dauphine.",
    "achievementsAr": "أعلى تصنيف فرنسي عالمياً مع 28 جائزة نوبل و10 ميداليات فيلدز في الفيزياء والرياضيات.",
    "achievementsEn": "28 Nobel Prizes and 10 Fields Medals across constituent institutions.",
    "achievementsFr": "28 prix Nobel et 10 médailles Fields parmi ses établissements membres.",
    "majorsAr": [
      "الفيزياء الكمية والفلك",
      "الرياضيات وعلوم البيانات",
      "الاقتصاد والمالية (دوفين)",
      "البيولوجيا والفيزياء الحيوية"
    ],
    "majorsEn": [
      "Quantum Physics & Astronomy",
      "Math & Data Science",
      "Finance (Dauphine)",
      "Biophysics"
    ],
    "majorsFr": [
      "Physique Quantique",
      "Maths & Data",
      "Finance (Dauphine)",
      "Biophysique"
    ],
    "coords": [
      48.8422,
      2.3444
    ],
    "campusAr": "الحي اللاتيني، وسط باريس",
    "campusEn": "Quartier Latin, Paris",
    "campusFr": "Quartier Latin, Paris",
    "social": {
      "facebook": "https://www.facebook.com/PSL.Univ/",
      "linkedin": "https://www.linkedin.com/school/psl-research-university/",
      "x": "https://x.com/PSL_univ",
      "youtube": "https://www.youtube.com/@UniversitePSL"
    }
  },
  {
    "isGlobal": true,
    "slug": "paris-saclay-fr",
    "shortName": "Paris-Saclay",
    "nameAr": "جامعة باريس-ساكلاي",
    "nameEn": "Université Paris-Saclay",
    "nameFr": "Université Paris-Saclay",
    "countryCode": "FR",
    "countryAr": "فرنسا",
    "countryEn": "France",
    "countryFr": "France",
    "cityAr": "جيف-سور-إيفيت، باريس",
    "cityEn": "Gif-sur-Yvette",
    "cityFr": "Gif-sur-Yvette",
    "establishedYear": 2019,
    "coverPath": "campus-covers/biomed-research.jpg",
    "officialWebsite": "https://www.universite-paris-saclay.fr",
    "mapQuery": "Université Paris Saclay Gif sur Yvette",
    "distinctionAr": "القطب الأول أوروبياً وعالمياً في الرياضيات والفيزياء المكثفة والبحث التعاوني مع CNRS وCEA.",
    "distinctionEn": "Ranked globally among the very top in mathematics, partnering deeply with CNRS and CEA labs.",
    "distinctionFr": "Première mondiale en mathématiques selon Shanghai, adossée au CNRS et au CEA.",
    "achievementsAr": "تحتضن 13% من إجمالي قدرات البحث العلمي في فرنسا وميداليات فيلدز متتالية.",
    "achievementsEn": "Concentrates over 13% of France's public research output with consecutive Fields Medals.",
    "achievementsFr": "Concentré majeur de la recherche française et plusieurs médailles Fields.",
    "majorsAr": [
      "الرياضيات البحثية",
      "الهندسة (CentraleSupélec)",
      "الفيزياء النووية والبصريات",
      "الصيدلة والبيوتكنولوجيا"
    ],
    "majorsEn": [
      "Pure & Applied Math",
      "Engineering (CentraleSupélec)",
      "Nuclear Physics & Optics",
      "Pharmacy & Biotech"
    ],
    "majorsFr": [
      "Mathématiques",
      "Ingénierie (CentraleSupélec)",
      "Physique & Optique",
      "Pharmacie"
    ],
    "coords": [
      48.7099,
      2.167
    ],
    "campusAr": "جيف-سور-إيفيت، باريس ساكلي",
    "campusEn": "Plateau de Saclay Campus",
    "campusFr": "Plateau de Saclay, Gif-sur-Yvette",
    "social": {
      "facebook": "https://www.facebook.com/UParisSaclay/",
      "linkedin": "https://www.linkedin.com/school/universite-paris-saclay/",
      "x": "https://x.com/UnivParisSaclay",
      "youtube": "https://www.youtube.com/@UnivParisSaclay"
    }
  },
  {
    "isGlobal": true,
    "slug": "sciencespo-fr",
    "shortName": "Sciences Po",
    "nameAr": "معهد الدراسات السياسية بباريس (Sciences Po)",
    "nameEn": "Sciences Po Paris",
    "nameFr": "Sciences Po Paris",
    "countryCode": "FR",
    "countryAr": "فرنسا",
    "countryEn": "France",
    "countryFr": "France",
    "cityAr": "باريس",
    "cityEn": "Paris",
    "cityFr": "Paris",
    "establishedYear": 1872,
    "coverPath": "campus-covers/sorbonne-paris-campus.jpg",
    "officialWebsite": "https://www.sciencespo.fr",
    "mapQuery": "Sciences Po 27 Rue Saint Guillaume Paris",
    "distinctionAr": "المرجع الفرنكوفوني والدولي الأول في العلوم السياسية، العلاقات الدولية، والقانون العام.",
    "distinctionEn": "International benchmark university for political science, diplomacy, sociology, and law.",
    "distinctionFr": "Grande école internationale dédiée aux sciences politiques, à la diplomatie et au droit.",
    "achievementsAr": "تخرّج منها معظم رؤساء فرنسا وقادة المنظمات الدولية مع شبكة شراكة مع 470 جامعة.",
    "achievementsEn": "Trained leaders of international organizations and offers dual degrees across 470 partner schools.",
    "achievementsFr": "Réseau de 470 universités partenaires et référence européenne en politique publique.",
    "majorsAr": [
      "العلوم السياسية والعلاقات الدولية",
      "القانون العام والاقتصادي",
      "الصحافة والسياسات البيئية",
      "علم الاجتماع"
    ],
    "majorsEn": [
      "Politics & International Affairs",
      "Public & Economic Law",
      "Environmental Policy",
      "Sociology"
    ],
    "majorsFr": [
      "Sciences Politiques",
      "Droit Public",
      "Politiques Environnementales",
      "Sociologie"
    ],
    "coords": [
      48.854,
      2.3284
    ],
    "campusAr": "سان جيرمان دي بري، باريس",
    "campusEn": "Saint-Germain-des-Prés, Paris",
    "campusFr": "Saint-Germain-des-Prés, Paris",
    "social": {
      "facebook": "https://www.facebook.com/SciencesPo/",
      "linkedin": "https://www.linkedin.com/school/sciences-po/",
      "x": "https://x.com/sciencespo",
      "youtube": "https://www.youtube.com/@SciencesPo"
    }
  },
  {
    "isGlobal": true,
    "slug": "lyon1-fr",
    "shortName": "Lyon 1",
    "nameAr": "جامعة كلود برنار ليون 1",
    "nameEn": "Claude Bernard University Lyon 1",
    "nameFr": "Université Claude Bernard Lyon 1",
    "countryCode": "FR",
    "countryAr": "فرنسا",
    "countryEn": "France",
    "countryFr": "France",
    "cityAr": "ليون — فيلوربان",
    "cityEn": "Lyon / Villeurbanne",
    "cityFr": "Lyon / Villeurbanne",
    "establishedYear": 1971,
    "coverPath": "campus-covers/biomed-research.jpg",
    "officialWebsite": "https://www.univ-lyon1.fr",
    "mapQuery": "Université Claude Bernard Lyon 1 Villeurbanne",
    "distinctionAr": "قطب فرنسي بارز في الصحة والسرطانيات وعلوم الأحياء والفيزياء والكيمياء التطبيقية.",
    "distinctionEn": "Major French science and health research hub famous for oncology, chemistry, and mathematics.",
    "distinctionFr": "Grand pôle français en sciences et santé, réputé en cancérologie et chimie.",
    "achievementsAr": "أكثر من 60 مختبراً بحثياً مشتركاً ووجهة مفضلة للباحثين والطلبة المغاربيين في العلوم والطب.",
    "achievementsEn": "60+ joint national research laboratories and leading Mediterranean academic collaboration.",
    "achievementsFr": "Plus de 60 laboratoires associés et fort rayonnement en santé et chimie.",
    "majorsAr": [
      "الطب والصيدلة",
      "البيولوجيا الخلوية والمناعة",
      "الإعلام الآلي والرياضيات",
      "الكيمياء والهندسة الحيوية"
    ],
    "majorsEn": [
      "Medicine & Pharmacy",
      "Immunology & Cell Biology",
      "Computer Science & Math",
      "Chemistry & Bioeng."
    ],
    "majorsFr": [
      "Médecine & Pharmacie",
      "Biologie Cellulaire",
      "Informatique & Maths",
      "Chimie"
    ],
    "coords": [
      45.7815,
      4.8686
    ],
    "campusAr": "حرم لا دوا العلمي، فيلوربان - ليون",
    "campusEn": "Campus de la Doua, Lyon",
    "campusFr": "Campus de la Doua, Villeurbanne",
    "social": {
      "facebook": "https://www.facebook.com/UnivLyon1/",
      "linkedin": "https://www.linkedin.com/school/universite-claude-bernard-lyon-1/",
      "x": "https://x.com/UnivLyon1",
      "youtube": "https://www.youtube.com/@UniversiteLyon1"
    }
  },
  {
    "isGlobal": true,
    "slug": "tum-de",
    "shortName": "TUM",
    "nameAr": "جامعة ميونخ التقنية (TUM)",
    "nameEn": "Technical University of Munich (TUM)",
    "nameFr": "Université technique de Munich (TUM)",
    "countryCode": "DE",
    "countryAr": "ألمانيا",
    "countryEn": "Germany",
    "countryFr": "Allemagne",
    "cityAr": "ميونخ، بافاريا",
    "cityEn": "Munich",
    "cityFr": "Munich",
    "establishedYear": 1868,
    "coverPath": "campus-covers/polytech-lab.jpg",
    "officialWebsite": "https://www.tum.de",
    "mapQuery": "Technical University of Munich Germany",
    "distinctionAr": "الجامعة التقنية الأولى في ألمانيا وشريك استراتيجي لأكبر مختبرات الروبوتيك والسيارات والطب.",
    "distinctionEn": "Germany's top technical university driving robotics, automotive AI, aerospace, and biomedicine.",
    "distinctionFr": "Première université technique allemande en robotique, IA et ingénierie.",
    "achievementsAr": "18 حائزاً على جائزة نوبل وأقوى منظومة لنقل التكنولوجيا والشركات المنبثقة في أوروبا.",
    "achievementsEn": "18 Nobel laureates and one of Europe's strongest deep-tech spin-off ecosystems.",
    "achievementsFr": "18 prix Nobel et écosystème leader d'innovation technologique en Europe.",
    "majorsAr": [
      "الذكاء الاصطناعي والروبوتيك",
      "الهندسة الميكانيكية والفضائية",
      "الفيزياء والتقنيات الكمية",
      "التكنولوجيا الحيوية والطب"
    ],
    "majorsEn": [
      "Robotics & AI",
      "Mechanical & Aerospace Eng.",
      "Quantum Physics",
      "Biotechnology & Medicine"
    ],
    "majorsFr": [
      "Robotique & IA",
      "Génie Mécanique",
      "Physique Quantique",
      "Biotechnologie"
    ],
    "coords": [
      48.1497,
      11.5679
    ],
    "campusAr": "أركيس شتراسه وغارشينغ، ميونخ",
    "campusEn": "Main & Garching Research Campus",
    "campusFr": "Campus principal & Garching, Munich",
    "social": {
      "facebook": "https://www.facebook.com/TU.Muenchen/",
      "linkedin": "https://www.linkedin.com/school/technische-universitat-munchen/",
      "x": "https://x.com/TU_Muenchen",
      "youtube": "https://www.youtube.com/@TUMuenchen"
    }
  },
  {
    "isGlobal": true,
    "slug": "lmu-de",
    "shortName": "LMU Munich",
    "nameAr": "جامعة لودفيغ ماكسيميليان في ميونخ (LMU)",
    "nameEn": "LMU Munich",
    "nameFr": "Université Louis-et-Maximilien de Munich",
    "countryCode": "DE",
    "countryAr": "ألمانيا",
    "countryEn": "Germany",
    "countryFr": "Allemagne",
    "cityAr": "ميونخ",
    "cityEn": "Munich",
    "cityFr": "Munich",
    "establishedYear": 1472,
    "coverPath": "campus-covers/oxford-heritage.jpg",
    "officialWebsite": "https://www.lmu.de",
    "mapQuery": "LMU Munich Geschwister Scholl Platz",
    "distinctionAr": "أعرق جامعات ألمانيا البحثية في العلوم الأساسية والطب والفلسفة والقانون.",
    "distinctionEn": "Historic German Excellence University excelling across medicine, physics, and humanities.",
    "distinctionFr": "Université d'excellence allemande reconnue en médecine, physique et droit.",
    "achievementsAr": "أكثر من 40 جائزة نوبل ارتبطت بأعلامها أمثال بلانك وهايزنبرغ ورونتغن.",
    "achievementsEn": "40+ Nobel laureates including Planck, Heisenberg, and Röntgen.",
    "achievementsFr": "Plus de 40 lauréats Nobel dont Max Planck et Werner Heisenberg.",
    "majorsAr": [
      "الطب والعلوم العصبية",
      "الفيزياء والنانو",
      "القانون والاقتصاد",
      "اللغويات والعلوم الاجتماعية"
    ],
    "majorsEn": [
      "Medicine & Neuroscience",
      "Physics & Nanoscience",
      "Law & Economics",
      "Linguistics & Sociology"
    ],
    "majorsFr": [
      "Médecine",
      "Physique",
      "Droit & Économie",
      "Sciences Sociales"
    ],
    "coords": [
      48.1508,
      11.5802
    ],
    "campusAr": "غيشفيستر-شول-بلاتس، ميونخ",
    "campusEn": "Geschwister-Scholl-Platz, Munich",
    "campusFr": "Geschwister-Scholl-Platz, Munich",
    "social": {
      "facebook": "https://www.facebook.com/lmu.muenchen/",
      "linkedin": "https://www.linkedin.com/school/lmu-munich/",
      "x": "https://x.com/LMU_Muenchen",
      "youtube": "https://www.youtube.com/@LMUMuenchen"
    }
  },
  {
    "isGlobal": true,
    "slug": "heidelberg-de",
    "shortName": "Heidelberg",
    "nameAr": "جامعة هايدلبرغ",
    "nameEn": "Heidelberg University",
    "nameFr": "Université de Heidelberg",
    "countryCode": "DE",
    "countryAr": "ألمانيا",
    "countryEn": "Germany",
    "countryFr": "Allemagne",
    "cityAr": "هايدلبرغ",
    "cityEn": "Heidelberg",
    "cityFr": "Heidelberg",
    "establishedYear": 1386,
    "coverPath": "campus-covers/oxford-heritage.jpg",
    "officialWebsite": "https://www.uni-heidelberg.de",
    "mapQuery": "Heidelberg University Germany",
    "distinctionAr": "أقدم جامعة في ألمانيا ومركز عالمي في أبحاث السرطان وعلم الأحياء الجزيئي والعلوم الإنسانية.",
    "distinctionEn": "Germany's oldest university and premier center for oncology, molecular biology, and law.",
    "distinctionFr": "Plus ancienne université d'Allemagne, phare en oncologie et biologie moléculaire.",
    "achievementsAr": "شراكة وثيقة مع المركز الألماني لأبحاث السرطان (DKFZ) ومختبر EMBL الأوروبي.",
    "achievementsEn": "Integrated with German Cancer Research Center (DKFZ) and EMBL Heidelberg.",
    "achievementsFr": "Partenaire clé du centre DKFZ et du laboratoire européen EMBL.",
    "majorsAr": [
      "الطب وأبحاث السرطان",
      "البيولوجيا الجزيئية",
      "الفيزياء الفلكية",
      "القانون والفلسفة"
    ],
    "majorsEn": [
      "Medicine & Oncology",
      "Molecular Biology",
      "Astrophysics",
      "Law & Philosophy"
    ],
    "majorsFr": [
      "Médecine & Oncologie",
      "Biologie Moléculaire",
      "Astrophysique",
      "Droit"
    ],
    "coords": [
      49.4104,
      8.7064
    ],
    "campusAr": "المدينة القديمة ونوينهايمر فيلد",
    "campusEn": "Altstadt & Neuenheimer Feld",
    "campusFr": "Altstadt & Neuenheimer Feld",
    "social": {
      "facebook": "https://www.facebook.com/uniheidelberg/",
      "linkedin": "https://www.linkedin.com/school/university-of-heidelberg/",
      "x": "https://x.com/UniHeidelberg",
      "youtube": "https://www.youtube.com/@uniheidelberg"
    }
  },
  {
    "isGlobal": true,
    "slug": "rwth-de",
    "shortName": "RWTH Aachen",
    "nameAr": "جامعة RWTH آخن التقنية",
    "nameEn": "RWTH Aachen University",
    "nameFr": "Université RWTH d'Aix-la-Chapelle",
    "countryCode": "DE",
    "countryAr": "ألمانيا",
    "countryEn": "Germany",
    "countryFr": "Allemagne",
    "cityAr": "آخن",
    "cityEn": "Aachen",
    "cityFr": "Aix-la-Chapelle",
    "establishedYear": 1870,
    "coverPath": "campus-covers/polytech-lab.jpg",
    "officialWebsite": "https://www.rwth-aachen.de",
    "mapQuery": "RWTH Aachen University Germany",
    "distinctionAr": "أكبر حرم هندسي وصناعي في ألمانيا، متصدرة في الهندسة الميكانيكية والإنتاج والأتمتة.",
    "distinctionEn": "Germany's largest engineering powerhouse specializing in manufacturing, automotive, and energy.",
    "distinctionFr": "Plus grande université d'ingénierie d'Allemagne, leader en mécanique et industrie 4.0.",
    "achievementsAr": "تعاون صناعي واسع عبر حديقة آخن التقنية وأعلى حجم تمويل بحثي هندسي في البلاد.",
    "achievementsEn": "Top industrial R&D funding among German engineering institutions.",
    "achievementsFr": "Premier pôle allemand de recherche industrielle partenariale.",
    "majorsAr": [
      "الهندسة الميكانيكية والإنتاج",
      "الهندسة الكهربائية والبطاريات",
      "علوم الحاسوب وهندسة البيانات",
      "العمارة والتعدين"
    ],
    "majorsEn": [
      "Mechanical & Production Eng.",
      "Electrical Eng. & Battery Tech",
      "Computer Science",
      "Architecture"
    ],
    "majorsFr": [
      "Génie Mécanique",
      "Génie Électrique",
      "Informatique",
      "Architecture"
    ],
    "coords": [
      50.7779,
      6.078
    ],
    "campusAr": "الحرم المركزي وحرم ميلتن، آخن",
    "campusEn": "Central & Melaten Campus, Aachen",
    "campusFr": "Campus central d'Aix-la-Chapelle",
    "social": {
      "facebook": "https://www.facebook.com/RWTHAachenUniversity/",
      "linkedin": "https://www.linkedin.com/school/rwth-aachen-university/",
      "x": "https://x.com/RWTH",
      "youtube": "https://www.youtube.com/@RWTHAachen"
    }
  },
  {
    "isGlobal": true,
    "slug": "humboldt-de",
    "shortName": "HU Berlin",
    "nameAr": "جامعة هومبولت في برلين",
    "nameEn": "Humboldt University of Berlin",
    "nameFr": "Université Humboldt de Berlin",
    "countryCode": "DE",
    "countryAr": "ألمانيا",
    "countryEn": "Germany",
    "countryFr": "Allemagne",
    "cityAr": "برلين",
    "cityEn": "Berlin",
    "cityFr": "Berlin",
    "establishedYear": 1810,
    "coverPath": "campus-covers/oxford-heritage.jpg",
    "officialWebsite": "https://www.hu-berlin.de",
    "mapQuery": "Humboldt University Unter den Linden Berlin",
    "distinctionAr": "نموذج الجامعة البحثية الحديثة (النموذج الهومبولتي) التي جمعت بين البحث والتدريس.",
    "distinctionEn": "Originator of the modern Humboldtian research-university ideal spanning humanities and sciences.",
    "distinctionFr": "Berceau du modèle universitaire moderne associant recherche et enseignement.",
    "achievementsAr": "ضمّت أساتذة مثل أينشتاين وهيغل وبنهايم وارتبطت بـ 57 جائزة نوبل ومستشفى شاريتيه.",
    "achievementsEn": "57 Nobel connections and shared medical excellence with Charité Berlin.",
    "achievementsFr": "57 prix Nobel liés et partenariat médical avec la Charité.",
    "majorsAr": [
      "علم الاجتماع والفلسفة",
      "الفيزياء والرياضيات",
      "علوم الحياة والطب",
      "القانون والتاريخ"
    ],
    "majorsEn": [
      "Sociology & Philosophy",
      "Physics & Mathematics",
      "Life Sciences & Medicine",
      "Law & History"
    ],
    "majorsFr": [
      "Sociologie & Philosophie",
      "Physique & Maths",
      "Sciences de la Vie",
      "Droit"
    ],
    "coords": [
      52.5186,
      13.3936
    ],
    "campusAr": "أونتر دن ليندن، برلين",
    "campusEn": "Unter den Linden Campus, Berlin",
    "campusFr": "Unter den Linden, Berlin",
    "social": {
      "facebook": "https://www.facebook.com/HumboldtUniversitaet/",
      "linkedin": "https://www.linkedin.com/school/humboldt-universitat-zu-berlin/",
      "x": "https://x.com/HumboldtUni",
      "youtube": "https://www.youtube.com/@HumboldtUni"
    }
  },
  {
    "isGlobal": true,
    "slug": "kit-de",
    "shortName": "KIT",
    "nameAr": "معهد كارلسروه للتكنولوجيا (KIT)",
    "nameEn": "Karlsruhe Institute of Technology (KIT)",
    "nameFr": "Institut de technologie de Karlsruhe (KIT)",
    "countryCode": "DE",
    "countryAr": "ألمانيا",
    "countryEn": "Germany",
    "countryFr": "Allemagne",
    "cityAr": "كارلسروه",
    "cityEn": "Karlsruhe",
    "cityFr": "Karlsruhe",
    "establishedYear": 1825,
    "coverPath": "campus-covers/biomed-research.jpg",
    "officialWebsite": "https://www.kit.edu",
    "mapQuery": "Karlsruhe Institute of Technology Germany",
    "distinctionAr": "دمج فريد بين جامعة بحثية ومركز هلمهولتز القومي لأبحاث الطاقة والمعلوماتية.",
    "distinctionEn": "Unique merger of a technical university and Helmholtz National Research Center for Energy & IT.",
    "distinctionFr": "Fusion unique d'une université et d'un centre national Helmholtz en énergie et informatique.",
    "achievementsAr": "مكتشف الموجات الكهرومغناطيسية (هيرتز) وأول كلية ألمانية لعلوم الحاسوب.",
    "achievementsEn": "Home of Heinrich Hertz's discovery of radio waves and Germany's first Computer Science faculty.",
    "achievementsFr": "Lieu des découvertes de Hertz et première faculté d'informatique d'Allemagne.",
    "majorsAr": [
      "المعلوماتية والهندسة الصناعية",
      "تخزين الطاقة والهندسة الكيميائية",
      "الفيزياء النووية والجسيمات",
      "الهندسة المعمارية"
    ],
    "majorsEn": [
      "Informatics & Industrial Eng.",
      "Energy Storage & Chemical Eng.",
      "Particle Physics",
      "Architecture"
    ],
    "majorsFr": [
      "Informatique",
      "Énergie & Génie Chimique",
      "Physique des Particules",
      "Architecture"
    ],
    "coords": [
      49.0119,
      8.417
    ],
    "campusAr": "الحرم الجنوبي والشمالي، كارلسروه",
    "campusEn": "Campus South & North, Karlsruhe",
    "campusFr": "Campus Sud & Nord, Karlsruhe",
    "social": {
      "facebook": "https://www.facebook.com/KITKarlsruhe/",
      "linkedin": "https://www.linkedin.com/school/karlsruhe-institute-of-technology/",
      "x": "https://x.com/KITKarlsruhe",
      "youtube": "https://www.youtube.com/@KITKarlsruhe"
    }
  },
  {
    "isGlobal": true,
    "slug": "ethz-ch",
    "shortName": "ETH Zurich",
    "nameAr": "المعهد الفيدرالي للتكنولوجيا في زيورخ (ETH)",
    "nameEn": "ETH Zurich",
    "nameFr": "École polytechnique fédérale de Zurich (ETHZ)",
    "countryCode": "CH",
    "countryAr": "سويسرا",
    "countryEn": "Switzerland",
    "countryFr": "Suisse",
    "cityAr": "زيورخ",
    "cityEn": "Zurich",
    "cityFr": "Zurich",
    "establishedYear": 1855,
    "coverPath": "campus-covers/polytech-lab.jpg",
    "officialWebsite": "https://ethz.ch",
    "mapQuery": "ETH Zurich Switzerland",
    "distinctionAr": "أفضل جامعة في قارة أوروبا في العلوم الهندسية والرياضيات، تخرّج منها ألبرت أينشتاين.",
    "distinctionEn": "Continental Europe's highest-ranked STEM institution and alma mater of Albert Einstein.",
    "distinctionFr": "Première université d'Europe continentale en sciences et ingénierie.",
    "achievementsAr": "22 جائزة نوبل وتطورات رائدة في الروبوتات المستقلة، التشفير، وعلم المناخ.",
    "achievementsEn": "22 Nobel laureates and global breakthroughs in robotics, cryptography, and climate modeling.",
    "achievementsFr": "22 prix Nobel et percées mondiales en robotique et cryptographie.",
    "majorsAr": [
      "علوم الحاسوب والروبوتيك",
      "الفيزياء والرياضيات",
      "الهندسة المدنية والمعمارية",
      "العلوم الكيميائية والبيولوجية"
    ],
    "majorsEn": [
      "CS & Robotics",
      "Physics & Mathematics",
      "Architecture & Civil Eng.",
      "Chemistry & Biosciences"
    ],
    "majorsFr": [
      "Informatique & Robotique",
      "Physique & Maths",
      "Architecture",
      "Biosciences"
    ],
    "coords": [
      47.3763,
      8.548
    ],
    "campusAr": "الحرم المركزي وهونغر بيرغ، زيورخ",
    "campusEn": "Zentrum & Hönggerberg Campus",
    "campusFr": "Campus Zentrum & Hönggerberg",
    "social": {
      "facebook": "https://www.facebook.com/eth/",
      "linkedin": "https://www.linkedin.com/school/eth-zurich/",
      "x": "https://x.com/ETH_en",
      "youtube": "https://www.youtube.com/@ethzurich"
    }
  },
  {
    "isGlobal": true,
    "slug": "epfl-ch",
    "shortName": "EPFL",
    "nameAr": "المعهد الفيدرالي للتكنولوجيا في لوزان (EPFL)",
    "nameEn": "EPFL (École Polytechnique Fédérale de Lausanne)",
    "nameFr": "École polytechnique fédérale de Lausanne (EPFL)",
    "countryCode": "CH",
    "countryAr": "سويسرا",
    "countryEn": "Switzerland",
    "countryFr": "Suisse",
    "cityAr": "لوزان",
    "cityEn": "Lausanne",
    "cityFr": "Lausanne",
    "establishedYear": 1853,
    "coverPath": "campus-covers/oran-mediterranean.jpg",
    "officialWebsite": "https://www.epfl.ch",
    "mapQuery": "EPFL Lausanne Switzerland",
    "distinctionAr": "قطب فرنكوفوني عالمي مطل على بحيرة ليمان، متميز في الروبوتيك والطاقات المتجددة وعلوم الدماغ.",
    "distinctionEn": "Francophone and international tech campus excelling in bio-robotics, neuroscience, and solar tech.",
    "distinctionFr": "Pôle francophone mondial d'excellence en robotique, neurosciences et énergie solaire.",
    "achievementsAr": "يضم مركز Blue Brain وحاضنة أبحاث دولية تخرّج عشرات الشركات الناشئة سنوياً.",
    "achievementsEn": "Home to the Blue Brain Project and one of Europe's most international faculty bodies.",
    "achievementsFr": "Abrite le Blue Brain Project et un campus très international.",
    "majorsAr": [
      "أنظمة الاتصالات والمعلوماتية",
      "الهندسة الميكروتقنية والروبوتيك",
      "علوم الحياة والأعصاب",
      "الطاقات المتجددة والعمارة"
    ],
    "majorsEn": [
      "Computer & Communication Sys.",
      "Microengineering & Robotics",
      "Life Sciences & Neuro",
      "Sustainable Energy"
    ],
    "majorsFr": [
      "Informatique & Télécoms",
      "Microtechnique & Robotique",
      "Sciences de la Vie",
      "Énergie Durable"
    ],
    "coords": [
      46.5191,
      6.5668
    ],
    "campusAr": "إيكوبلينس، بحيرة جنيف، لوزان",
    "campusEn": "Écublens Lakeside Campus, Lausanne",
    "campusFr": "Campus d'Écublens, Lausanne",
    "social": {
      "facebook": "https://www.facebook.com/epflcampus/",
      "linkedin": "https://www.linkedin.com/school/epfl/",
      "x": "https://x.com/EPFL_en",
      "youtube": "https://www.youtube.com/@epflnews"
    }
  },
  {
    "isGlobal": true,
    "slug": "uzh-ch",
    "shortName": "UZH",
    "nameAr": "جامعة زيورخ",
    "nameEn": "University of Zurich (UZH)",
    "nameFr": "Université de Zurich",
    "countryCode": "CH",
    "countryAr": "سويسرا",
    "countryEn": "Switzerland",
    "countryFr": "Suisse",
    "cityAr": "زيورخ",
    "cityEn": "Zurich",
    "cityFr": "Zurich",
    "establishedYear": 1833,
    "coverPath": "campus-covers/biomed-research.jpg",
    "officialWebsite": "https://www.uzh.ch",
    "mapQuery": "University of Zurich Rämistrasse",
    "distinctionAr": "أكبر جامعة بحثية في سويسرا ومركز مرجعي في الطب السريري والمناعة والعلوم الاقتصادية.",
    "distinctionEn": "Switzerland's largest comprehensive university excelling in clinical medicine, biology, and finance.",
    "distinctionFr": "Plus grande université suisse, référence en médecine clinique et économie.",
    "achievementsAr": "12 حائزاً على نوبل، وأبحاث متقدمة في علم الوراثة وتجديد الأنسجة والدماغ.",
    "achievementsEn": "12 Nobel laureates and leading translational neuroscience and finance programs.",
    "achievementsFr": "12 prix Nobel et recherches avancées en neurosciences.",
    "majorsAr": [
      "الطب وعلوم الأحياء",
      "المالية والاقتصاد الكمي",
      "القانون وعلم النفس",
      "العلوم الحاسوبية"
    ],
    "majorsEn": [
      "Medicine & Biosciences",
      "Quantitative Finance",
      "Law & Psychology",
      "Computational Science"
    ],
    "majorsFr": [
      "Médecine",
      "Finance Quantitative",
      "Droit & Psychologie",
      "Sciences Computationnelles"
    ],
    "coords": [
      47.3744,
      8.5487
    ],
    "campusAr": "حرم ريمي وإيرخل، زيورخ",
    "campusEn": "Rämi & Irchel Campus, Zurich",
    "campusFr": "Campus Rämi & Irchel, Zurich",
    "social": {
      "facebook": "https://www.facebook.com/uzh.ch/",
      "linkedin": "https://www.linkedin.com/school/university-of-zurich/",
      "x": "https://x.com/UZH_en",
      "youtube": "https://www.youtube.com/@UniversityofZurich"
    }
  },
  {
    "isGlobal": true,
    "slug": "unige-ch",
    "shortName": "UNIGE",
    "nameAr": "جامعة جنيف",
    "nameEn": "University of Geneva",
    "nameFr": "Université de Genève",
    "countryCode": "CH",
    "countryAr": "سويسرا",
    "countryEn": "Switzerland",
    "countryFr": "Suisse",
    "cityAr": "جنيف",
    "cityEn": "Geneva",
    "cityFr": "Genève",
    "establishedYear": 1559,
    "coverPath": "campus-covers/oxford-heritage.jpg",
    "officialWebsite": "https://www.unige.ch",
    "mapQuery": "Université de Genève Rue du Général Dufour",
    "distinctionAr": "موقع استراتيجي بجوار الأمم المتحدة ومختبر CERN، متفوقة في الفيزياء والترجمة والقانون الدولي.",
    "distinctionEn": "Partnered closely with CERN and UN Geneva; renowned for physics, translation, and international law.",
    "distinctionFr": "Partenaire du CERN et des organisations internationales, phare en physique et traduction.",
    "achievementsAr": "اكتشاف أول كوكب خارج المجموعة الشمسية (نوبل 2019) وبرامج دولية متعددة اللغات.",
    "achievementsEn": "Co-discovered the first exoplanet around a solar-type star (Nobel Prize 2019).",
    "achievementsFr": "Co-découverte de la première exoplanète (Prix Nobel 2019).",
    "majorsAr": [
      "الفيزياء الجزيئية والفلك",
      "القانون الدولي والدبلوماسية",
      "الترجمة التحريرية والفورية",
      "العلوم الصيدلانية والوراثة"
    ],
    "majorsEn": [
      "Astronomy & Particle Physics",
      "International Law",
      "Translation & Interpreting",
      "Pharmaceutical Sciences"
    ],
    "majorsFr": [
      "Astronomie & Physique",
      "Droit International",
      "Traduction & Interprétation",
      "Pharmacie"
    ],
    "coords": [
      46.1986,
      6.1449
    ],
    "campusAr": "أوني باستيون وأوني ميل، جنيف",
    "campusEn": "Uni Bastions & Uni Mail, Geneva",
    "campusFr": "Uni Bastions & Uni Mail, Genève",
    "social": {
      "facebook": "https://www.facebook.com/unige/",
      "linkedin": "https://www.linkedin.com/school/university-of-geneva/",
      "x": "https://x.com/UNIGEnews",
      "youtube": "https://www.youtube.com/@unigeneve"
    }
  },
  {
    "isGlobal": true,
    "slug": "unibas-ch",
    "shortName": "Basel",
    "nameAr": "جامعة بازل",
    "nameEn": "University of Basel",
    "nameFr": "Université de Bâle",
    "countryCode": "CH",
    "countryAr": "سويسرا",
    "countryEn": "Switzerland",
    "countryFr": "Suisse",
    "cityAr": "بازل",
    "cityEn": "Basel",
    "cityFr": "Bâle",
    "establishedYear": 1460,
    "coverPath": "campus-covers/biomed-research.jpg",
    "officialWebsite": "https://www.unibas.ch",
    "mapQuery": "University of Basel Switzerland",
    "distinctionAr": "أقدم جامعة في سويسرا وعاصمة علوم الصيدلة والنانو والبيولوجيا الجزيئية (Biozentrum).",
    "distinctionEn": "Switzerland's oldest university and hub of pharmaceutical life sciences and nanoscience.",
    "distinctionFr": "Plus ancienne université suisse, pôle majeur de la pharmacologie et des nanosciences.",
    "achievementsAr": "تعاون مباشر مع كبرى مختبرات الصناعة الدوائية السويسرية واكتشافات نوبل في الإنزيمات.",
    "achievementsEn": "Strong translational pipeline with Basel life-science institutes and Biozentrum.",
    "achievementsFr": "Synergie directe avec le pôle pharmaceutique suisse et le Biozentrum.",
    "majorsAr": [
      "علوم الصيدلة والحياة",
      "النانوتكنولوجيا والفيزياء",
      "الطب الانتقالي",
      "العلوم الإنسانية"
    ],
    "majorsEn": [
      "Pharmacy & Life Sciences",
      "Nanoscience & Physics",
      "Translational Medicine",
      "Humanities"
    ],
    "majorsFr": [
      "Pharmacie & Biologie",
      "Nanosciences",
      "Médecine Translationnelle",
      "Humanités"
    ],
    "coords": [
      47.5584,
      7.5835
    ],
    "campusAr": "كوليجيينهاوس، وسط بازل",
    "campusEn": "Kollegienhaus Campus, Basel",
    "campusFr": "Kollegienhaus, Bâle",
    "social": {
      "facebook": "https://www.facebook.com/unibasel/",
      "linkedin": "https://www.linkedin.com/school/university-of-basel/",
      "x": "https://x.com/UniBasel_en",
      "youtube": "https://www.youtube.com/@UniBasel"
    }
  },
  {
    "isGlobal": true,
    "slug": "utoronto-ca",
    "shortName": "U of T",
    "nameAr": "جامعة تورونتو",
    "nameEn": "University of Toronto",
    "nameFr": "Université de Toronto",
    "countryCode": "CA",
    "countryAr": "كندا",
    "countryEn": "Canada",
    "countryFr": "Canada",
    "cityAr": "تورونتو، أونتاريو",
    "cityEn": "Toronto, ON",
    "cityFr": "Toronto",
    "establishedYear": 1827,
    "coverPath": "campus-covers/oxford-heritage.jpg",
    "officialWebsite": "https://www.utoronto.ca",
    "mapQuery": "University of Toronto St George Campus",
    "distinctionAr": "الجامعة الأولى في كندا ومهد أبحاث التعلم العميق الحديثة (مجموعة جيفري هينتون) واكتشاف الأنسولين.",
    "distinctionEn": "Canada's #1 research university, birthplace of insulin discovery and modern deep learning.",
    "distinctionFr": "Première université du Canada, berceau de l'insuline et du deep learning moderne.",
    "achievementsAr": "أبحاث رائدة في معهد Vector للذكاء الاصطناعي وتصنيف متقدم عالمياً في الطب والهندسة.",
    "achievementsEn": "Anchored Vector Institute for AI and global clinical breakthroughs.",
    "achievementsFr": "Partenaire fondateur du Vector Institute en IA.",
    "majorsAr": [
      "علوم الحاسوب والذكاء الاصطناعي",
      "الهندسة الطبية والمدنية",
      "الطب والصيدلة",
      "العلوم الإدارية (Rotman)"
    ],
    "majorsEn": [
      "CS & Deep Learning",
      "Biomedical & Civil Eng.",
      "Medicine & Pharmacy",
      "Commerce (Rotman)"
    ],
    "majorsFr": [
      "Informatique & IA",
      "Génie Biomédical",
      "Médecine",
      "Gestion"
    ],
    "coords": [
      43.6629,
      -79.3957
    ],
    "campusAr": "سانت جورج، وسط تورونتو",
    "campusEn": "St. George Campus, Toronto",
    "campusFr": "Campus St. George, Toronto",
    "social": {
      "facebook": "https://www.facebook.com/universitytoronto/",
      "linkedin": "https://www.linkedin.com/school/university-of-toronto/",
      "x": "https://x.com/UofT",
      "youtube": "https://www.youtube.com/@universitytoronto"
    }
  },
  {
    "isGlobal": true,
    "slug": "mcgill-ca",
    "shortName": "McGill",
    "nameAr": "جامعة ماكجيل",
    "nameEn": "McGill University",
    "nameFr": "Université McGill",
    "countryCode": "CA",
    "countryAr": "كندا",
    "countryEn": "Canada",
    "countryFr": "Canada",
    "cityAr": "مونتريال، كيبيك",
    "cityEn": "Montreal, QC",
    "cityFr": "Montréal",
    "establishedYear": 1821,
    "coverPath": "campus-covers/biomed-research.jpg",
    "officialWebsite": "https://www.mcgill.ca",
    "mapQuery": "McGill University Montreal Canada",
    "distinctionAr": "مؤسسة دولية مرموقة في مونتريال تشتهر بأبحاث الأعصاب (The Neuro) والذكاء الاصطناعي والقانون.",
    "distinctionEn": "Renowned international research university leading in neuroscience (The Neuro) and Mila AI.",
    "distinctionFr": "Université internationale de Montréal célèbre pour The Neuro et ses recherches en IA.",
    "achievementsAr": "أعلى نسبة طلبة دوليين وحائزي نوبل في كندا وأبحاث متقدمة في الفضاء والطيران.",
    "achievementsEn": "12 Nobel laureates and globally admired biomedical & aerospace research centers.",
    "achievementsFr": "12 lauréats Nobel et centres de recherche médicale reconnus mondialement.",
    "majorsAr": [
      "الطب وعلم الأعصاب",
      "الهندسة والذكاء الاصطناعي",
      "القانون المقارن",
      "الاقتصاد والإدارة"
    ],
    "majorsEn": [
      "Medicine & Neuroscience",
      "Engineering & AI",
      "Comparative Law",
      "Economics & Management"
    ],
    "majorsFr": [
      "Médecine & Neurosciences",
      "Ingénierie & IA",
      "Droit Comparé",
      "Économie"
    ],
    "coords": [
      45.5048,
      -73.5772
    ],
    "campusAr": "جبل رويال، وسط مونتريال",
    "campusEn": "Downtown Mount Royal Campus",
    "campusFr": "Campus du Mont-Royal, Montréal",
    "social": {
      "facebook": "https://www.facebook.com/McGillUniversity/",
      "linkedin": "https://www.linkedin.com/school/mcgill-university/",
      "x": "https://x.com/mcgillu",
      "youtube": "https://www.youtube.com/@McGillUniversity"
    }
  },
  {
    "isGlobal": true,
    "slug": "ubc-ca",
    "shortName": "UBC",
    "nameAr": "جامعة كولومبيا البريطانية (UBC)",
    "nameEn": "University of British Columbia (UBC)",
    "nameFr": "Université de la Colombie-Britannique",
    "countryCode": "CA",
    "countryAr": "كندا",
    "countryEn": "Canada",
    "countryFr": "Canada",
    "cityAr": "فانكوفر",
    "cityEn": "Vancouver, BC",
    "cityFr": "Vancouver",
    "establishedYear": 1908,
    "coverPath": "campus-covers/oran-mediterranean.jpg",
    "officialWebsite": "https://www.ubc.ca",
    "mapQuery": "University of British Columbia Vancouver",
    "distinctionAr": "حرم جامعي محيطي مميز يجمع الاستدامة البيئية، علوم الغابات والبحار، والهندسة النظيفة.",
    "distinctionEn": "Pacific-coast research leader specializing in climate sustainability, quantum science, and biotech.",
    "distinctionFr": "Université côtière reconnue pour le développement durable, les biosciences et l'ingénierie.",
    "achievementsAr": "استضافت مختبر TRIUMF الوطني للفيزياء دون الذرية وأبحاث تقنيات mRNA الحديثة.",
    "achievementsEn": "Home to TRIUMF particle physics lab and lipid nanoparticle mRNA breakthroughs.",
    "achievementsFr": "Abrite le laboratoire TRIUMF et des recherches clés en biotechnologie.",
    "majorsAr": [
      "العلوم البيئية والمحيطات",
      "علوم البيانات والحاسوب",
      "الهندسة التطبيقية",
      "البيوتكنولوجيا والصيدلة"
    ],
    "majorsEn": [
      "Ocean & Climate Sciences",
      "Data & Computer Science",
      "Applied Engineering",
      "Biotech & Pharmacy"
    ],
    "majorsFr": [
      "Sciences Climatiques",
      "Informatique & Data",
      "Génie Appliqué",
      "Biotechnologie"
    ],
    "coords": [
      49.2606,
      -123.246
    ],
    "campusAr": "بوينت غري، فانكوفر",
    "campusEn": "Point Grey Campus, Vancouver",
    "campusFr": "Campus Point Grey, Vancouver",
    "social": {
      "facebook": "https://www.facebook.com/universityofbc/",
      "linkedin": "https://www.linkedin.com/school/university-of-british-columbia/",
      "x": "https://x.com/UBC",
      "youtube": "https://www.youtube.com/@UBC"
    }
  },
  {
    "isGlobal": true,
    "slug": "waterloo-ca",
    "shortName": "Waterloo",
    "nameAr": "جامعة واترلو",
    "nameEn": "University of Waterloo",
    "nameFr": "Université de Waterloo",
    "countryCode": "CA",
    "countryAr": "كندا",
    "countryEn": "Canada",
    "countryFr": "Canada",
    "cityAr": "واترلو، أونتاريو",
    "cityEn": "Waterloo, ON",
    "cityFr": "Waterloo",
    "establishedYear": 1957,
    "coverPath": "campus-covers/polytech-lab.jpg",
    "officialWebsite": "https://uwaterloo.ca",
    "mapQuery": "University of Waterloo Ontario Canada",
    "distinctionAr": "رائدة التعليم التعاوني (Co-op) والهندسة الرقمية والحوسبة الكمية في أمريكا الشمالية.",
    "distinctionEn": "North America's powerhouse for co-op engineering, mathematics, and quantum computing.",
    "distinctionFr": "Leader nord-américain de l'enseignement coopératif en informatique et calcul quantique.",
    "achievementsAr": "تضم معهد الحوسبة الكمية (IQC) ومصنعاً كبيراً لكفاءات شركات التكنولوجيا العالمية.",
    "achievementsEn": "Hosts the Institute for Quantum Computing and top global tech talent pipelines.",
    "achievementsFr": "Abrite l'Institut d'informatique quantique (IQC).",
    "majorsAr": [
      "الرياضيات وعلوم الحاسوب",
      "هندسة البرمجيات والميكاترونيكس",
      "الحوسبة الكمية",
      "العلوم الاكتوارية"
    ],
    "majorsEn": [
      "Math & Computer Science",
      "Software & Mechatronics Eng.",
      "Quantum Computing",
      "Actuarial Science"
    ],
    "majorsFr": [
      "Maths & Informatique",
      "Génie Logiciel",
      "Calcul Quantique",
      "Actuariat"
    ],
    "coords": [
      43.4723,
      -80.5449
    ],
    "campusAr": "الحرم الرئيسي، واترلو",
    "campusEn": "Waterloo Main Campus, ON",
    "campusFr": "Campus principal de Waterloo",
    "social": {
      "facebook": "https://www.facebook.com/university.waterloo/",
      "linkedin": "https://www.linkedin.com/school/uwaterloo/",
      "x": "https://x.com/UWaterloo",
      "youtube": "https://www.youtube.com/@uwaterloo"
    }
  },
  {
    "isGlobal": true,
    "slug": "udem-ca",
    "shortName": "UdeM",
    "nameAr": "جامعة مونتريال (UdeM)",
    "nameEn": "Université de Montréal (UdeM)",
    "nameFr": "Université de Montréal (UdeM)",
    "countryCode": "CA",
    "countryAr": "كندا",
    "countryEn": "Canada",
    "countryFr": "Canada",
    "cityAr": "مونتريال، كيبيك",
    "cityEn": "Montreal, QC",
    "cityFr": "Montréal",
    "establishedYear": 1878,
    "coverPath": "campus-covers/biomed-research.jpg",
    "officialWebsite": "https://www.umontreal.ca",
    "mapQuery": "Université de Montréal Canada",
    "distinctionAr": "كبرى الجامعات البحثية الناطقة بالفرنسية في أمريكا الشمالية وموطن معهد MILA للذكاء الاصطناعي.",
    "distinctionEn": "Leading French-language research university in North America anchoring the Mila AI Institute.",
    "distinctionFr": "Plus grande université francophone de recherche en Amérique du Nord et berceau de Mila.",
    "achievementsAr": "يقودها يوشوا بنجيو الحائز على جائزة تورينغ في الذكاء الاصطناعي وأبحاث الطب التطبيقي.",
    "achievementsEn": "Home to Turing laureate Yoshua Bengio's deep learning group andPolytechnique Montréal.",
    "achievementsFr": "Accueille l'institut d'IA Mila (Yoshua Bengio) et de grands hôpitaux universitaires.",
    "majorsAr": [
      "الذكاء الاصطناعي (MILA)",
      "العلوم الطبية والصيدلة",
      "الرياضيات التطبيقية",
      "علم الاجتماع والقانون"
    ],
    "majorsEn": [
      "AI & Machine Learning (Mila)",
      "Medicine & Pharmacy",
      "Applied Math",
      "Law & Sociology"
    ],
    "majorsFr": [
      "Intelligence Artificielle",
      "Médecine & Pharmacie",
      "Maths Appliquées",
      "Droit"
    ],
    "coords": [
      45.5017,
      -73.6159
    ],
    "campusAr": "جبل رويال وميل، مونتريال",
    "campusEn": "Mont-Royal & MIL Campus, Montreal",
    "campusFr": "Campus de la Montagne & MIL, Montréal",
    "social": {
      "facebook": "https://www.facebook.com/umontreal/",
      "linkedin": "https://www.linkedin.com/school/universite-de-montreal/",
      "x": "https://x.com/UMontreal",
      "youtube": "https://www.youtube.com/@umontreal"
    }
  },
  {
    "isGlobal": true,
    "slug": "utokyo-jp",
    "shortName": "UTokyo",
    "nameAr": "جامعة طوكيو (UTokyo)",
    "nameEn": "The University of Tokyo",
    "nameFr": "Université de Tokyo",
    "countryCode": "JP",
    "countryAr": "اليابان",
    "countryEn": "Japan",
    "countryFr": "Japon",
    "cityAr": "بونكيو، طوكيو",
    "cityEn": "Tokyo",
    "cityFr": "Tokyo",
    "establishedYear": 1877,
    "coverPath": "campus-covers/tokyo-modern.jpg",
    "officialWebsite": "https://www.u-tokyo.ac.jp",
    "mapQuery": "University of Tokyo Hongo Campus Japan",
    "distinctionAr": "الجامعة البحثية الأولى في اليابان، تتصدر أبحاث الروبوتات، علوم المواد، والفيزياء النووية.",
    "distinctionEn": "Japan's flagship university renowned for robotics, materials science, and fundamental physics.",
    "distinctionFr": "Première université du Japon, phare en robotique, physique et ingénierie.",
    "achievementsAr": "مكتشف نيوترينو أوسيليشن (نوبل 2015)، مرصد كاميوكا، وعدد قياسي من جوائز نوبل الآسيوية.",
    "achievementsEn": "Kamiokande neutrino research (Nobel Prize) and robotics innovation leaders.",
    "achievementsFr": "Recherches Nobel sur les neutrinos et leadership en robotique.",
    "majorsAr": [
      "الهندسة الروبوتية والميكانيكية",
      "الفيزياء الفلكية والرياضيات",
      "علوم الحاسوب والمعلوماتية",
      "العلوم الطبية الحيوية"
    ],
    "majorsEn": [
      "Robotics & Mechanical Eng.",
      "Physics & Mathematics",
      "Information Science",
      "Biomedical Research"
    ],
    "majorsFr": [
      "Robotique",
      "Physique & Maths",
      "Sciences de l'Information",
      "Biomédecine"
    ],
    "coords": [
      35.7127,
      139.762
    ],
    "campusAr": "حرم هونغو التاريخي وكومابا، طوكيو",
    "campusEn": "Hongo & Komaba Campus, Tokyo",
    "campusFr": "Campus Hongo & Komaba, Tokyo",
    "social": {
      "facebook": "https://www.facebook.com/UTokyo.News/",
      "linkedin": "https://www.linkedin.com/school/university-of-tokyo/",
      "x": "https://x.com/UTokyo_News_en",
      "youtube": "https://www.youtube.com/@UTokyoOfficial"
    }
  },
  {
    "isGlobal": true,
    "slug": "kyoto-jp",
    "shortName": "KyotoU",
    "nameAr": "جامعة كيوتو",
    "nameEn": "Kyoto University",
    "nameFr": "Université de Kyoto",
    "countryCode": "JP",
    "countryAr": "اليابان",
    "countryEn": "Japan",
    "countryFr": "Japon",
    "cityAr": "كيوتو",
    "cityEn": "Kyoto",
    "cityFr": "Kyoto",
    "establishedYear": 1897,
    "coverPath": "campus-covers/tokyo-modern.jpg",
    "officialWebsite": "https://www.kyoto-u.ac.jp",
    "mapQuery": "Kyoto University Yoshida Campus Japan",
    "distinctionAr": "قلعة الحرية الأكاديمية في اليابان ومنتجة العدد الأكبر من جوائز نوبل في الكيمياء والطب بآسيا.",
    "distinctionEn": "Famed for academic freedom and generating Asia's highest count of Nobel Prizes in science.",
    "distinctionFr": "Célèbre pour son autonomie académique et son record asiatique de prix Nobel scientifiques.",
    "achievementsAr": "ابتكار الخلايا الجذعية المستحثة (iPS cells - نوبل شينيا ياماناكا 2012) وأبحاث البطاريات.",
    "achievementsEn": "Pioneered iPS stem cells (Shinya Yamanaka Nobel) and advanced lithium battery science.",
    "achievementsFr": "Découverte des cellules iPS (Nobel 2012) et recherche sur les batteries.",
    "majorsAr": [
      "البيولوجيا والخلايا الجذعية",
      "الكيمياء والهندسة الكيميائية",
      "الرياضيات البحتة",
      "علوم البيئة والزراعة"
    ],
    "majorsEn": [
      "Stem Cell & Life Sciences",
      "Chemistry & Chemical Eng.",
      "Pure Mathematics",
      "Environmental Science"
    ],
    "majorsFr": [
      "Biologie & Cellules Souches",
      "Chimie",
      "Mathématiques Pures",
      "Environnement"
    ],
    "coords": [
      35.0262,
      135.7808
    ],
    "campusAr": "حرم يوشيدا، كيوتو",
    "campusEn": "Yoshida Main Campus, Kyoto",
    "campusFr": "Campus Yoshida, Kyoto",
    "social": {
      "facebook": "https://www.facebook.com/Kyoto.Univ.E/",
      "linkedin": "https://www.linkedin.com/school/kyoto-university/",
      "x": "https://x.com/KyotoU_News",
      "youtube": "https://www.youtube.com/@KyotoUniversity"
    }
  },
  {
    "isGlobal": true,
    "slug": "sciencetokyo-jp",
    "shortName": "Science Tokyo",
    "nameAr": "معهد طوكيو للعلوم (Tokyo Tech سابقاً)",
    "nameEn": "Institute of Science Tokyo",
    "nameFr": "Institut des sciences de Tokyo",
    "countryCode": "JP",
    "countryAr": "اليابان",
    "countryEn": "Japan",
    "countryFr": "Japon",
    "cityAr": "طوكيو",
    "cityEn": "Tokyo",
    "cityFr": "Tokyo",
    "establishedYear": 1881,
    "coverPath": "campus-covers/polytech-lab.jpg",
    "officialWebsite": "https://www.isct.ac.jp",
    "mapQuery": "Institute of Science Tokyo Ookayama Campus Japan",
    "distinctionAr": "اندماج رائد بين طوكيو تيك وجامعة طوكيو الطبية لتحويل الهندسة والطب نحو تطبيقات متكاملة.",
    "distinctionEn": "Landmark merger of Tokyo Tech and TMDU uniting advanced engineering, AI, and dental/medical tech.",
    "distinctionFr": "Fusion entre Tokyo Tech et l'université médicale, leader en ingénierie et bio-tech.",
    "achievementsAr": "أبحاث رائدة في الموصلات الفائقة، البوليمرات الموصلة (نوبل 2000)، والحوسبة الفائقة (TSUBAME).",
    "achievementsEn": "Home to TSUBAME supercomputers and Nobel-winning conductive polymer science.",
    "achievementsFr": "Supercalculateurs TSUBAME et découvertes Nobel en matériaux.",
    "majorsAr": [
      "الهندسة الكهربائية والاتصالات",
      "الحوسبة الفائقة والذكاء الاصطناعي",
      "هندسة المواد والنانو",
      "التقنيات الطبية الحيوية"
    ],
    "majorsEn": [
      "Electrical & Telecom Eng.",
      "Supercomputing & AI",
      "Materials & Nano Eng.",
      "Medical Engineering"
    ],
    "majorsFr": [
      "Génie Électrique",
      "Supercalcul & IA",
      "Matériaux & Nano",
      "Génie Médical"
    ],
    "coords": [
      35.605,
      139.6836
    ],
    "campusAr": "أووكاياما وسوزوكاكيداي، طوكيو",
    "campusEn": "Ookayama Campus, Tokyo",
    "campusFr": "Campus Ookayama, Tokyo",
    "social": {
      "facebook": "https://www.facebook.com/ScienceTokyo.en/",
      "linkedin": "https://www.linkedin.com/school/institute-of-science-tokyo/",
      "x": "https://x.com/ScienceTokyo_en",
      "youtube": "https://www.youtube.com/@ScienceTokyo"
    }
  },
  {
    "isGlobal": true,
    "slug": "osaka-jp",
    "shortName": "Osaka",
    "nameAr": "جامعة أوساكا",
    "nameEn": "Osaka University",
    "nameFr": "Université d'Osaka",
    "countryCode": "JP",
    "countryAr": "اليابان",
    "countryEn": "Japan",
    "countryFr": "Japon",
    "cityAr": "سويتا، أوساكا",
    "cityEn": "Osaka",
    "cityFr": "Osaka",
    "establishedYear": 1931,
    "coverPath": "campus-covers/biomed-research.jpg",
    "officialWebsite": "https://www.osaka-u.ac.jp",
    "mapQuery": "Osaka University Suita Campus Japan",
    "distinctionAr": "شريك تاريخي للجامعات الجزائرية (كـ USTO وهران) ومتصدرة في المناعة، الليزر، والروبوتات البشرية.",
    "distinctionEn": "Historic academic partner of Algerian STEM campuses excelling in immunology, lasers, and robotics.",
    "distinctionFr": "Partenaire historique d'universités algériennes, leader en immunologie et robotique.",
    "achievementsAr": "أحد أهم المراكز العالمية في علم المناعة (نوبل هونجو) وهندسة الروبوتات التفاعلية.",
    "achievementsEn": "Global hub for immunology and Ishiguro interactive humanoid robotics.",
    "achievementsFr": "Pôle mondial d'immunologie et de robotique humanoïde.",
    "majorsAr": [
      "علم المناعة والأحياء",
      "الروبوتات الميكاترونيك",
      "فيزياء الليزر والبلازما",
      "العلوم الهندسية التطبيقية"
    ],
    "majorsEn": [
      "Immunology & Biology",
      "Humanoid Robotics",
      "Laser & Plasma Physics",
      "Applied Engineering"
    ],
    "majorsFr": [
      "Immunologie",
      "Robotique",
      "Physique des Lasers",
      "Génie Appliqué"
    ],
    "coords": [
      34.8213,
      135.5242
    ],
    "campusAr": "سويتا وتويوناكا، أوساكا",
    "campusEn": "Suita & Toyonaka Campus, Osaka",
    "campusFr": "Campus Suita & Toyonaka, Osaka",
    "social": {
      "facebook": "https://www.facebook.com/OsakaUniversity.en/",
      "linkedin": "https://www.linkedin.com/school/osaka-university/",
      "x": "https://x.com/OsakaUniv_E",
      "youtube": "https://www.youtube.com/@OsakaUniversity"
    }
  },
  {
    "isGlobal": true,
    "slug": "tohoku-jp",
    "shortName": "Tohoku",
    "nameAr": "جامعة توهوكو",
    "nameEn": "Tohoku University",
    "nameFr": "Université de Tōhoku",
    "countryCode": "JP",
    "countryAr": "اليابان",
    "countryEn": "Japan",
    "countryFr": "Japon",
    "cityAr": "سينداي",
    "cityEn": "Sendai",
    "cityFr": "Sendai",
    "establishedYear": 1907,
    "coverPath": "campus-covers/tokyo-modern.jpg",
    "officialWebsite": "https://www.tohoku.ac.jp",
    "mapQuery": "Tohoku University Sendai Japan",
    "distinctionAr": "رائدة اليابان في علم المعادن والمواد المغناطيسية والأبحاث المتاحة بالكامل باللغة الإنجليزية.",
    "distinctionEn": "Pioneer of open-door policy in Japan, globally top-ranked in materials science and spintronics.",
    "distinctionFr": "Pionnière japonaise en science des matériaux, spintronique et programmes anglophones.",
    "achievementsAr": "أول جامعة يابانية تمنح شهادة تميز بحثي شاملة وإسهامات تاريخية في الموصلات والمغناطيس.",
    "achievementsEn": "First Japanese University for International Research Excellence; pioneered Yagi-Uda & spintronics.",
    "achievementsFr": "Première université japonaise labellisée pour l'excellence internationale en recherche.",
    "majorsAr": [
      "علم المواد والسبائك",
      "السبينترونيك والإلكترونيات",
      "هندسة الكوارث والزلازل",
      "الكيمياء والفيزياء"
    ],
    "majorsEn": [
      "Materials Science",
      "Spintronics & Electronics",
      "Disaster & Seismic Eng.",
      "Chemistry & Physics"
    ],
    "majorsFr": [
      "Science des Matériaux",
      "Spintronique",
      "Génie Sismique",
      "Chimie"
    ],
    "coords": [
      38.2546,
      140.8742
    ],
    "campusAr": "كاتاهيرا وأوباياما، سينداي",
    "campusEn": "Katahira & Aobayama Campus, Sendai",
    "campusFr": "Campus Katahira & Aobayama, Sendai",
    "social": {
      "facebook": "https://www.facebook.com/Tohoku.University/",
      "linkedin": "https://www.linkedin.com/school/tohoku-university/",
      "x": "https://x.com/TohokuUniPR",
      "youtube": "https://www.youtube.com/@TohokuUniversity"
    }
  },
  {
    "isGlobal": true,
    "slug": "kfupm-sa",
    "shortName": "KFUPM",
    "nameAr": "جامعة الملك فهد للبترول والمعادن",
    "nameEn": "King Fahd University of Petroleum & Minerals (KFUPM)",
    "nameFr": "Université du Pétrole et des Minéraux (KFUPM)",
    "countryCode": "MENA",
    "countryAr": "المملكة العربية السعودية",
    "countryEn": "Saudi Arabia",
    "countryFr": "Arabie saoudite",
    "cityAr": "الظهران",
    "cityEn": "Dhahran",
    "cityFr": "Dhahran",
    "establishedYear": 1963,
    "coverPath": "campus-covers/polytech-lab.jpg",
    "officialWebsite": "https://www.kfupm.edu.sa",
    "mapQuery": "King Fahd University of Petroleum and Minerals Dhahran",
    "distinctionAr": "الجامعة الهندسية الأولى في العالم العربي في الطاقة، البترول، الذكاء الاصطناعي، وبراءات الاختراع.",
    "distinctionEn": "Arab world's highest-ranked engineering institution leading in energy, computing, and US patents.",
    "distinctionFr": "Première université d'ingénierie du monde arabe en énergie, pétrole et brevets.",
    "achievementsAr": "ضمن أفضل جامعات العالم في تسجيل براءات الاختراع الأمريكية والهندسة البترولية والكيماوية.",
    "achievementsEn": "Top 10 worldwide in US utility patents and #1 regionally in petroleum engineering.",
    "achievementsFr": "Top 10 mondial en brevets américains et leader régional en génie pétrolier.",
    "majorsAr": [
      "هندسة البترول والطاقة",
      "علوم الحاسوب والأمن السيبراني",
      "الهندسة الكيميائية",
      "الرياضيات وعلوم البيانات"
    ],
    "majorsEn": [
      "Petroleum & Energy Eng.",
      "Computer Science & Cyber",
      "Chemical Engineering",
      "Data Science"
    ],
    "majorsFr": [
      "Génie Pétrolier",
      "Informatique & Cyber",
      "Génie Chimique",
      "Data Science"
    ],
    "coords": [
      26.3071,
      50.1459
    ],
    "campusAr": "جبل الظهران، المنطقة الشرقية",
    "campusEn": "Dhahran Hill Campus",
    "campusFr": "Campus de Dhahran",
    "social": {
      "facebook": "https://www.facebook.com/KFUPM/",
      "linkedin": "https://www.linkedin.com/school/king-fahd-university-of-petroleum-minerals/",
      "x": "https://x.com/KFUPM",
      "youtube": "https://www.youtube.com/@KFUPM"
    }
  },
  {
    "isGlobal": true,
    "slug": "kaust-sa",
    "shortName": "KAUST",
    "nameAr": "جامعة الملك عبد الله للعلوم والتقنية (KAUST)",
    "nameEn": "King Abdullah University of Science & Technology (KAUST)",
    "nameFr": "KAUST",
    "countryCode": "MENA",
    "countryAr": "المملكة العربية السعودية",
    "countryEn": "Saudi Arabia",
    "countryFr": "Arabie saoudite",
    "cityAr": "ثول، البحر الأحمر",
    "cityEn": "Thuwal",
    "cityFr": "Thuwal",
    "establishedYear": 2009,
    "coverPath": "campus-covers/oran-mediterranean.jpg",
    "officialWebsite": "https://www.kaust.edu.sa",
    "mapQuery": "King Abdullah University of Science and Technology Thuwal",
    "distinctionAr": "جامعة دراسات عليا وبحث علمي عالمية المستوى بمنح كاملة ومختبرات متقدمة على البحر الأحمر.",
    "distinctionEn": "Graduate-only international research powerhouse offering full fellowships across Red Sea STEM labs.",
    "distinctionFr": "Université internationale de recherche postgrade dédiée aux sciences, à l'IA et aux mers.",
    "achievementsAr": "تضم أحد أسرع الحواسيب الفائقة في الشرق الأوسط (شاهين) وأبحاث الطاقة الشمسية وتحلية المياه.",
    "achievementsEn": "Operates the Shaheen supercomputer and leads global solar cell and desalination research.",
    "achievementsFr": "Héberge le supercalculateur Shaheen et excelle en énergie solaire et dessalement.",
    "majorsAr": [
      "الذكاء الاصطناعي والرؤية الحاسوبية",
      "علوم البحار والجينوم",
      "الطاقات النظيفة والمياه",
      "الفيزياء التطبيقية والكيمياء"
    ],
    "majorsEn": [
      "AI & Computer Vision",
      "Marine & Genomic Science",
      "Clean Energy & Water",
      "Applied Physics & Chemistry"
    ],
    "majorsFr": [
      "IA & Vision",
      "Sciences Marines",
      "Énergie & Eau",
      "Physique Appliquée"
    ],
    "coords": [
      22.3095,
      39.1047
    ],
    "campusAr": "حرم ثول الساحلي، البحر الأحمر",
    "campusEn": "Thuwal Red Sea Campus",
    "campusFr": "Campus de Thuwal",
    "social": {
      "facebook": "https://www.facebook.com/KAUSTofficial/",
      "linkedin": "https://www.linkedin.com/school/kaust/",
      "x": "https://x.com/KAUST_News",
      "youtube": "https://www.youtube.com/@KAUSTOfficial"
    }
  },
  {
    "isGlobal": true,
    "slug": "ksu-sa",
    "shortName": "KSU",
    "nameAr": "جامعة الملك سعود",
    "nameEn": "King Saud University (KSU)",
    "nameFr": "Université du Roi-Saoud",
    "countryCode": "MENA",
    "countryAr": "المملكة العربية السعودية",
    "countryEn": "Saudi Arabia",
    "countryFr": "Arabie saoudite",
    "cityAr": "الرياض",
    "cityEn": "Riyadh",
    "cityFr": "Riyad",
    "establishedYear": 1957,
    "coverPath": "campus-covers/biomed-research.jpg",
    "officialWebsite": "https://ksu.edu.sa",
    "mapQuery": "King Saud University Riyadh Saudi Arabia",
    "distinctionAr": "أقدم وأشمل جامعة بحثية في الجزيرة العربية بمدينة طبية متكاملة ومراكز للنانو والصيدلة.",
    "distinctionEn": "Comprehensive research flagship with extensive medical city hospitals and nanoscience labs.",
    "distinctionFr": "Université complète de référence au Moyen-Orient, forte en médecine et nanosciences.",
    "achievementsAr": "مخرجات نشر بحثي عالمية مرتفعة في الطب السريري، الصيدلة، واللغويات الحاسوبية.",
    "achievementsEn": "High-impact clinical medicine, pharmacology, and Arabic NLP research outputs.",
    "achievementsFr": "Publications majeures en médecine clinique, pharmacie et traitement de la langue arabe.",
    "majorsAr": [
      "الطب وطب الأسنان والصيدلة",
      "الهندسة والعمارة",
      "علوم الحاسب والمعلومات",
      "الشريعة والقانون والإدارة"
    ],
    "majorsEn": [
      "Medicine, Dentistry & Pharmacy",
      "Engineering & Architecture",
      "Computer & Info Sciences",
      "Law & Management"
    ],
    "majorsFr": [
      "Médecine & Pharmacie",
      "Ingénierie",
      "Informatique",
      "Droit & Gestion"
    ],
    "coords": [
      24.7254,
      46.6256
    ],
    "campusAr": "الدرعية، شمال غرب الرياض",
    "campusEn": "Diriyah Main Campus, Riyadh",
    "campusFr": "Campus de Diriyah, Riyad",
    "social": {
      "facebook": "https://www.facebook.com/KingSaudUniversity/",
      "linkedin": "https://www.linkedin.com/school/king-saud-university/",
      "x": "https://x.com/_KSU",
      "youtube": "https://www.youtube.com/@KSU_Channel"
    }
  },
  {
    "isGlobal": true,
    "slug": "khalifa-ae",
    "shortName": "Khalifa Univ.",
    "nameAr": "جامعة خليفة للعلوم والتكنولوجيا",
    "nameEn": "Khalifa University",
    "nameFr": "Université Khalifa",
    "countryCode": "MENA",
    "countryAr": "الإمارات العربية المتحدة",
    "countryEn": "United Arab Emirates",
    "countryFr": "Émirats arabes unis",
    "cityAr": "أبوظبي",
    "cityEn": "Abu Dhabi",
    "cityFr": "Abou Dabi",
    "establishedYear": 2007,
    "coverPath": "campus-covers/polytech-lab.jpg",
    "officialWebsite": "https://www.ku.ac.ae",
    "mapQuery": "Khalifa University Abu Dhabi UAE",
    "distinctionAr": "المركز الإماراتي الأول في أبحاث الفضاء، الذكاء الاصطناعي، والهندسة النووية والطاقوية.",
    "distinctionEn": "UAE's #1 STEM university driving aerospace, robotics, nuclear energy, and AI systems.",
    "distinctionFr": "Première université STEM des Émirats en aérospatial, robotique et énergie.",
    "achievementsAr": "مشاركات بحثية وتقنية في مهمات استكشاف المريخ (مسبار الأمل) والروبوتات الصناعية.",
    "achievementsEn": "Contributed instruments and research to UAE space and sustainable energy initiatives.",
    "achievementsFr": "Contributions majeures aux programmes spatiaux et robotiques des Émirats.",
    "majorsAr": [
      "هندسة الطيران والفضاء",
      "الروبوتات والذكاء الاصطناعي",
      "الهندسة النووية والبتروكيماوية",
      "الطب والعلوم الصحية"
    ],
    "majorsEn": [
      "Aerospace Engineering",
      "Robotics & AI",
      "Nuclear & Chemical Eng.",
      "Medicine & Health Sciences"
    ],
    "majorsFr": [
      "Génie Aérospatial",
      "Robotique & IA",
      "Génie Nucléaire",
      "Médecine"
    ],
    "coords": [
      24.4472,
      54.3958
    ],
    "campusAr": "المدينة الرئيسية وساس النخل، أبوظبي",
    "campusEn": "Main & SAN Campus, Abu Dhabi",
    "campusFr": "Campus principal d'Abou Dabi",
    "social": {
      "facebook": "https://www.facebook.com/KhalifaUniversity/",
      "linkedin": "https://www.linkedin.com/school/khalifa-university-/",
      "x": "https://x.com/KhalifaUni",
      "youtube": "https://www.youtube.com/@KhalifaUniversity"
    }
  },
  {
    "isGlobal": true,
    "slug": "qu-qa",
    "shortName": "Qatar Univ.",
    "nameAr": "جامعة قطر",
    "nameEn": "Qatar University",
    "nameFr": "Université du Qatar",
    "countryCode": "MENA",
    "countryAr": "قطر",
    "countryEn": "Qatar",
    "countryFr": "Qatar",
    "cityAr": "الدوحة",
    "cityEn": "Doha",
    "cityFr": "Doha",
    "establishedYear": 1973,
    "coverPath": "campus-covers/oran-mediterranean.jpg",
    "officialWebsite": "https://www.qu.edu.qa",
    "mapQuery": "Qatar University Doha Qatar",
    "distinctionAr": "مؤسسة وطنية شاملة ببرامج متميزة في الهندسة الكيميائية، القانون، والدراسات الخليجية والعربية.",
    "distinctionEn": "Flagship national university known for gas processing, environmental sciences, and Arabic scholarship.",
    "distinctionFr": "Université nationale phare en ingénierie, sciences marines et études arabes.",
    "achievementsAr": "أكثر من 17 مركزاً بحثياً متقدماً في المواد المتقدمة، الطاقة النظيفة، والعلوم الطبية الحيوية.",
    "achievementsEn": "17+ specialized research centers spanning advanced materials, clean energy, and biomedicine.",
    "achievementsFr": "Plus de 17 centres de recherche en matériaux avancés et biomédecine.",
    "majorsAr": [
      "الهندسة والذكاء الاصطناعي",
      "الطب والعلوم الصحية",
      "القانون والدراسات الدولية",
      "الشريعة واللغويات العربية"
    ],
    "majorsEn": [
      "Engineering & Computing",
      "Medicine & Health",
      "Law & Gulf Studies",
      "Arabic Linguistics"
    ],
    "majorsFr": [
      "Ingénierie",
      "Médecine",
      "Droit",
      "Linguistique Arabe"
    ],
    "coords": [
      25.3773,
      51.4912
    ],
    "campusAr": "حرم جامعة قطر، شمال الدوحة",
    "campusEn": "Qatar University Campus, Doha",
    "campusFr": "Campus de l'Université du Qatar, Doha",
    "social": {
      "facebook": "https://www.facebook.com/qataruniversity/",
      "linkedin": "https://www.linkedin.com/school/qatar-university/",
      "x": "https://x.com/QatarUniversity",
      "youtube": "https://www.youtube.com/@QatarUniversity"
    }
  },
  {
    "isGlobal": true,
    "slug": "nyuad-ae",
    "shortName": "NYU Abu Dhabi",
    "nameAr": "جامعة نيويورك أبوظبي",
    "nameEn": "New York University Abu Dhabi",
    "nameFr": "NYU Abu Dhabi",
    "countryCode": "MENA",
    "countryAr": "الإمارات العربية المتحدة",
    "countryEn": "United Arab Emirates",
    "countryFr": "Émirats arabes unis",
    "cityAr": "جزيرة السعديات، أبوظبي",
    "cityEn": "Abu Dhabi",
    "cityFr": "Abou Dabi",
    "establishedYear": 2010,
    "coverPath": "campus-covers/tokyo-modern.jpg",
    "officialWebsite": "https://nyuad.nyu.edu",
    "mapQuery": "New York University Abu Dhabi Saadiyat Island",
    "distinctionAr": "حرم دولي نخبة يجمع أكثر من 120 جنسية بمنهج أمريكي في العلوم، الآداب، والحوسبة.",
    "distinctionEn": "Selective liberal-arts and research campus uniting 120+ nationalities in Abu Dhabi.",
    "distinctionFr": "Campus international sélectif réunissant plus de 120 nationalités en sciences et arts.",
    "achievementsAr": "مراكز بحث ممولة في علم الجينوم، الحوسبة الكمية، وأمن الفضاء السيبراني.",
    "achievementsEn": "Funded research centers in genomics, quantum technology, and cybersecurity.",
    "achievementsFr": "Centres financés en génomique, calcul quantique et cybersécurité.",
    "majorsAr": [
      "علوم الحاسوب والأمن السيبراني",
      "البيولوجيا والفيزياء",
      "الاقتصاد والعلوم السياسية",
      "الهندسة والوسائط التفاعلية"
    ],
    "majorsEn": [
      "CS & Cybersecurity",
      "Biology & Physics",
      "Economics & Politics",
      "Engineering & Interactive Media"
    ],
    "majorsFr": [
      "Informatique & Cyber",
      "Biologie & Physique",
      "Économie",
      "Ingénierie"
    ],
    "coords": [
      24.5247,
      54.4342
    ],
    "campusAr": "جزيرة السعديات، أبوظبي",
    "campusEn": "Saadiyat Island Campus, Abu Dhabi",
    "campusFr": "Île de Saadiyat, Abou Dabi",
    "social": {
      "facebook": "https://www.facebook.com/NYUAD/",
      "linkedin": "https://www.linkedin.com/school/new-york-university-abu-dhabi/",
      "x": "https://x.com/NYUAbuDhabi",
      "youtube": "https://www.youtube.com/@NYUAbuDhabi"
    }
  }
];
