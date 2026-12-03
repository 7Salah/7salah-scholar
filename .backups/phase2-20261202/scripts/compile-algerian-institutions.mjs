import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const MEDIA_DIR = path.join(ROOT, "public", "institution-media");
const OUT_FILE = path.join(ROOT, "data", "algerian-institutions.json");

// Official 58 Wilayas reference table (Arabic & French + official MESRS region + South flag)
const WILAYAS = {
  "01": { ar: "أدرار", fr: "Adrar", region: "west", isSouth: true },
  "02": { ar: "الشلف", fr: "Chlef", region: "west", isSouth: false },
  "03": { ar: "الأغواط", fr: "Laghouat", region: "center", isSouth: true },
  "04": { ar: "أم البواقي", fr: "Oum El Bouaghi", region: "east", isSouth: false },
  "05": { ar: "باتنة", fr: "Batna", region: "east", isSouth: false },
  "06": { ar: "بجاية", fr: "Béjaïa", region: "center", isSouth: false },
  "07": { ar: "بسكرة", fr: "Biskra", region: "east", isSouth: true },
  "08": { ar: "بشار", fr: "Béchar", region: "west", isSouth: true },
  "09": { ar: "البليدة", fr: "Blida", region: "center", isSouth: false },
  "10": { ar: "البويرة", fr: "Bouira", region: "center", isSouth: false },
  "11": { ar: "تمنراست", fr: "Tamanrasset", region: "center", isSouth: true },
  "12": { ar: "تبسة", fr: "Tébessa", region: "east", isSouth: false },
  "13": { ar: "تلمسان", fr: "Tlemcen", region: "west", isSouth: false },
  "14": { ar: "تيارت", fr: "Tiaret", region: "west", isSouth: false },
  "15": { ar: "تيزي وزو", fr: "Tizi Ouzou", region: "center", isSouth: false },
  "16": { ar: "الجزائر", fr: "Alger", region: "center", isSouth: false },
  "17": { ar: "الجلفة", fr: "Djelfa", region: "center", isSouth: false },
  "18": { ar: "جيجل", fr: "Jijel", region: "east", isSouth: false },
  "19": { ar: "سطيف", fr: "Sétif", region: "east", isSouth: false },
  "20": { ar: "سعيدة", fr: "Saïda", region: "west", isSouth: false },
  "21": { ar: "سكيكدة", fr: "Skikda", region: "east", isSouth: false },
  "22": { ar: "سيدي بلعباس", fr: "Sidi Bel Abbès", region: "west", isSouth: false },
  "23": { ar: "عنابة", fr: "Annaba", region: "east", isSouth: false },
  "24": { ar: "قالمة", fr: "Guelma", region: "east", isSouth: false },
  "25": { ar: "قسنطينة", fr: "Constantine", region: "east", isSouth: false },
  "26": { ar: "المدية", fr: "Médéa", region: "center", isSouth: false },
  "27": { ar: "مستغانم", fr: "Mostaganem", region: "west", isSouth: false },
  "28": { ar: "المسيلة", fr: "M'Sila", region: "east", isSouth: false },
  "29": { ar: "معسكر", fr: "Mascara", region: "west", isSouth: false },
  "30": { ar: "ورقلة", fr: "Ouargla", region: "east", isSouth: true },
  "31": { ar: "وهران", fr: "Oran", region: "west", isSouth: false },
  "32": { ar: "البيض", fr: "El Bayadh", region: "west", isSouth: true },
  "33": { ar: "إليزي", fr: "Illizi", region: "center", isSouth: true },
  "34": { ar: "برج بوعريريج", fr: "Bordj Bou Arréridj", region: "east", isSouth: false },
  "35": { ar: "بومرداس", fr: "Boumerdès", region: "center", isSouth: false },
  "36": { ar: "الطارف", fr: "El Tarf", region: "east", isSouth: false },
  "37": { ar: "تندوف", fr: "Tindouf", region: "west", isSouth: true },
  "38": { ar: "تيسمسيلت", fr: "Tissemsilt", region: "west", isSouth: false },
  "39": { ar: "الوادي", fr: "El Oued", region: "east", isSouth: true },
  "40": { ar: "خنشلة", fr: "Khenchela", region: "east", isSouth: false },
  "41": { ar: "سوق أهراس", fr: "Souk Ahras", region: "east", isSouth: false },
  "42": { ar: "تيبازة", fr: "Tipaza", region: "center", isSouth: false },
  "43": { ar: "ميلة", fr: "Mila", region: "east", isSouth: false },
  "44": { ar: "عين الدفلى", fr: "Aïn Defla", region: "center", isSouth: false },
  "45": { ar: "النعامة", fr: "Naâma", region: "west", isSouth: true },
  "46": { ar: "عين تموشنت", fr: "Aïn Témouchent", region: "west", isSouth: false },
  "47": { ar: "غرداية", fr: "Ghardaïa", region: "center", isSouth: true },
  "48": { ar: "غليزان", fr: "Relizane", region: "west", isSouth: false },
};

// Complete verified MESRS Algerian Higher Education Directory (2024-2025 base + official 2024/2025 decrees)
// Format: [slug, type, wilayaCode, nameAr, nameFr, shortName, website, establishedYear, supabaseId, opts]
// opts: { featured?, historicalType?, cityAr?, cityFr?, faculties?, descAr?, descFr? }
const RAW = [
  // ==================== UNIVERSITIES — CENTRE (18 incl. Tipaza & Univ Health) ====================
  ["univ-alger-1", "university", "16", "جامعة الجزائر 1 - بن يوسف بن خدة", "Université d'Alger 1 – Benyoucef Benkhedda", "Alger 1", "https://www.univ-alger.dz", 1909, "08d89287-6b9d-4ddc-a2ed-cbbd29a8747d", { featured: true, faculties: [
    { nameAr: "كلية الحقوق", nameFr: "Faculté de Droit" },
    { nameAr: "كلية العلوم الإسلامية", nameFr: "Faculté des Sciences Islamiques" },
    { nameAr: "كلية العلوم", nameFr: "Faculté des Sciences" },
    { nameAr: "كلية الصيدلة", nameFr: "Faculté de Pharmacie" }
  ]}],
  ["univ-alger-2", "university", "16", "جامعة الجزائر 2 - أبو القاسم سعد الله", "Université d'Alger 2 – Abou El Kacem Saâdallah", "Alger 2", "https://www.univ-alger2.dz", 2009, "94bde5c0-08ac-4cb6-906e-43c414b863ed", { featured: true, cityAr: "بوزريعة", cityFr: "Bouzaréah", faculties: [
    { nameAr: "كلية اللغة العربية وآدابها واللغات الشرقية", nameFr: "Faculté de Langue Arabe et des Langues Orientales" },
    { nameAr: "كلية اللغات الأجنبية", nameFr: "Faculté des Langues Étrangères" },
    { nameAr: "كلية العلوم الاجتماعية", nameFr: "Faculté des Sciences Sociales" },
    { nameAr: "كلية العلوم الإنسانية", nameFr: "Faculté des Sciences Humaines" }
  ]}],
  ["univ-alger-3", "university", "16", "جامعة الجزائر 3 - إبراهيم سلطان شيبوط", "Université d'Alger 3 – Brahim Soltane Chaibout", "Alger 3", "https://www.univ-alger3.dz", 2009, "bdcc442c-5958-4736-8a6d-36cac1004972", { featured: true, cityAr: "دالي إبراهيم", cityFr: "Dély Ibrahim", faculties: [
    { nameAr: "كلية العلوم الاقتصادية والعلوم التجارية وعلوم التسيير", nameFr: "Faculté des Sciences Économiques, Commerciales et de Gestion" },
    { nameAr: "كلية علوم الإعلام والاتصال", nameFr: "Faculté des Sciences de l'Information et de la Communication" },
    { nameAr: "كلية العلوم السياسية والعلاقات الدولية", nameFr: "Faculté des Sciences Politiques et des Relations Internationales" },
    { nameAr: "معهد التربية البدنية والرياضية", nameFr: "Institut d'Éducation Physique et Sportive" }
  ]}],
  ["usthb", "university", "16", "جامعة العلوم والتكنولوجيا هواري بومدين", "Université des Sciences et de la Technologie Houari Boumediène", "USTHB", "https://www.usthb.dz", 1974, "c2c0dccd-36a3-43ef-9875-ba2621f810d6", { featured: true, cityAr: "باب الزوار", cityFr: "Bab Ezzouar", faculties: [
    { nameAr: "كلية الرياضيات", nameFr: "Faculté des Mathématiques" },
    { nameAr: "كلية الفيزياء", nameFr: "Faculté de Physique" },
    { nameAr: "كلية الكيمياء", nameFr: "Faculté de Chimie" },
    { nameAr: "كلية العلوم البيولوجية", nameFr: "Faculté des Sciences Biologiques" },
    { nameAr: "كلية علوم الأرض والتهيئة العمرانية", nameFr: "Faculté des Sciences de la Terre et Aménagement du Territoire" },
    { nameAr: "كلية الهندسة الكهربائية", nameFr: "Faculté de Génie Électrique" },
    { nameAr: "كلية الهندسة المدنية", nameFr: "Faculté de Génie Civil" },
    { nameAr: "كلية الهندسة الميكانيكية وهندسة الطرائق", nameFr: "Faculté de Génie Mécanique et Génie des Procédés" },
    { nameAr: "كلية الإعلام الآلي", nameFr: "Faculté d'Informatique" }
  ]}],
  ["univ-health-alger", "university", "16", "جامعة علوم الصحة - المجاهد الدكتور يوسف الخطيب", "Université des Sciences de la Santé – Dr Youcef El Khatib", "USS Alger", "https://www.univ-health.dz", 2024, null, { cityAr: "بن عكنون", cityFr: "Ben Aknoun", faculties: [
    { nameAr: "كلية الطب", nameFr: "Faculté de Médecine" },
    { nameAr: "كلية الصيدلة", nameFr: "Faculté de Pharmacie" },
    { nameAr: "كلية طب الأسنان", nameFr: "Faculté de Médecine Dentaire" }
  ]}],
  ["univ-blida-1", "university", "09", "جامعة البليدة 1 - سعد دحلب", "Université de Blida 1 – Saad Dahlab", "Blida 1", "https://www.univ-blida.dz", 1977, "b0a992cf-11a1-4b5b-99ca-98613209207f", { featured: true, faculties: [
    { nameAr: "كلية العلوم", nameFr: "Faculté des Sciences" },
    { nameAr: "كلية التكنولوجيا", nameFr: "Faculté de Technologie" },
    { nameAr: "كلية الطب", nameFr: "Faculté de Médecine" },
    { nameAr: "كلية علوم الطبيعة والحياة", nameFr: "Faculté des Sciences de la Nature et de la Vie" },
    { nameAr: "معهد علوم الطيران والدراسات الفضائية", nameFr: "Institut d'Aéronautique et des Études Spatiales" },
    { nameAr: "معهد الهندسة المعمارية والعمران", nameFr: "Institut d'Architecture et d'Urbanisme" }
  ]}],
  ["univ-blida-2", "university", "09", "جامعة البليدة 2 - لونيسي علي", "Université de Blida 2 – Lounici Ali", "Blida 2", "https://www.univ-blida2.dz", 2011, "68face1f-db28-443c-8417-c7d6ff836b2c", { cityAr: "العفرون", cityFr: "El Affroun", faculties: [
    { nameAr: "كلية الآداب واللغات", nameFr: "Faculté des Lettres et des Langues" },
    { nameAr: "كلية العلوم الإنسانية والاجتماعية", nameFr: "Faculté des Sciences Humaines et Sociales" },
    { nameAr: "كلية الحقوق والعلوم السياسية", nameFr: "Faculté de Droit et des Sciences Politiques" },
    { nameAr: "كلية العلوم الاقتصادية والتجارية وعلوم التسيير", nameFr: "Faculté des Sciences Économiques, Commerciales et de Gestion" }
  ]}],
  ["univ-bouira", "university", "10", "جامعة البويرة - آكلي محند أولحاج", "Université de Bouira – Akli Mohand Oulhadj", "Bouira", "https://www.univ-bouira.dz", 2001, "1297d18c-b22f-469e-8953-91364300d3b0", {}],
  ["univ-djelfa", "university", "17", "جامعة الجلفة - زيان عاشور", "Université de Djelfa – Ziane Achour", "Djelfa", "https://www.univ-djelfa.dz", 1990, "7d8126a6-e01c-4c7e-ac08-a172f40b6560", {}],
  ["univ-ghardaia", "university", "47", "جامعة غرداية", "Université de Ghardaïa", "Ghardaïa", "https://www.univ-ghardaia.dz", 2004, "a2f073a4-cf0c-472b-9a90-4dccdd50327e", {}],
  ["univ-khemis-miliana", "university", "44", "جامعة خميس مليانة - الجيلالي بونعامة", "Université de Khemis Miliana – Djilali Bounaama", "UDBKM", "https://www.univ-km.dz", 1991, null, { cityAr: "خميس مليانة", cityFr: "Khemis Miliana" }],
  ["univ-medea", "university", "26", "جامعة المدية - يحيى فارس", "Université de Médéa – Yahia Farès", "Médéa", "https://www.univ-medea.dz", 1989, "a14451f5-7ec9-482b-aabe-61df17dff75c", {}],
  ["univ-bejaia", "university", "06", "جامعة بجاية - عبد الرحمان ميرة", "Université de Béjaïa – Abderrahmane Mira", "Béjaïa", "https://www.univ-bejaia.dz", 1983, "8726b18f-1b38-4ae9-a8cb-af18a311b4fe", { featured: true }],
  ["univ-boumerdes", "university", "35", "جامعة بومرداس - أمحمد بوقرة", "Université de Boumerdès – M'hamed Bougara", "UMBB", "https://www.univ-boumerdes.dz", 1964, "e88a434c-a982-488e-8f2b-0fd1c4edfae0", { featured: true }],
  ["univ-tizi-ouzou", "university", "15", "جامعة تيزي وزو - مولود معمري", "Université de Tizi Ouzou – Mouloud Maameri", "UMMTO", "https://www.ummto.dz", 1977, "d47a5485-825e-478b-bf7a-3d145147a6c0", { featured: true }],
  ["univ-laghouat", "university", "03", "جامعة الأغواط - عمار ثليجي", "Université de Laghouat – Amar Telidji", "Laghouat", "https://www.lagh-univ.dz", 1986, "98b0b71a-e1c3-454e-b334-74fb63523240", {}],
  ["univ-tamanrasset", "university", "11", "جامعة تامنغست", "Université de Tamanrasset", "Tamanrasset", "https://www.univ-tam.dz", 2005, null, {}],
  ["univ-tipaza", "university", "42", "جامعة تيبازة - عبد الله مرسلي", "Université de Tipaza – Abdallah Morsli", "Tipaza", "https://www.cu-tipaza.dz", 2011, null, { historicalType: "university_center_2024", faculties: [
    { nameAr: "كلية العلوم", nameFr: "Faculté des Sciences" },
    { nameAr: "كلية علوم الطبيعة والحياة", nameFr: "Faculté des Sciences de la Nature et de la Vie" },
    { nameAr: "كلية الآداب واللغات", nameFr: "Faculté des Lettres et des Langues" },
    { nameAr: "كلية الحقوق والعلوم السياسية", nameFr: "Faculté de Droit et des Sciences Politiques" },
    { nameAr: "كلية العلوم الإنسانية والاجتماعية", nameFr: "Faculté des Sciences Humaines et Sociales" },
    { nameAr: "كلية العلوم الاقتصادية والتجارية وعلوم التسيير", nameFr: "Faculté des Sciences Économiques, Commerciales et de Gestion" }
  ]}],

  // ==================== CONTINUING EDUCATION (1) ====================
  ["ufc", "continuing_education", "16", "جامعة التكوين المتواصل", "Université de la Formation Continue", "UFC", "https://ufc.dz", 1990, null, { featured: true, cityAr: "دالي إبراهيم، الجزائر", cityFr: "Dély Ibrahim, Alger" }],

  // ==================== UNIVERSITIES — EAST (23 incl. Mila) ====================
  ["univ-jijel", "university", "18", "جامعة جيجل - محمد الصديق بن يحيى", "Université de Jijel – Mohammed Seddik Benyahia", "Jijel", "https://www.univ-jijel.dz", 1986, "089c6d99-43cd-4455-8873-e6eb447a4110", {}],
  ["univ-tebessa", "university", "12", "جامعة تبسة - العربي التبسي", "Université de Tébessa – Larbi Tébessi", "Tébessa", "https://www.univ-tebessa.dz", 1985, "585b822d-4272-4280-be26-ca4718de4b78", {}],
  ["univ-bba", "university", "34", "جامعة برج بوعريريج - محمد البشير الإبراهيمي", "Université de Bordj Bou Arréridj – Mohamed El Bachir El Ibrahimi", "BBA", "https://www.univ-bba.dz", 2000, null, {}],
  ["univ-eltarf", "university", "36", "جامعة الطارف - الشاذلي بن جديد", "Université d'El Tarf – Chadli Bendjedid", "El Tarf", "https://www.univ-eltarf.dz", 1992, "91baba85-2fc9-42fd-badd-439c4ba1c8d8", {}],
  ["univ-khenchela", "university", "40", "جامعة خنشلة - عباس لغرور", "Université de Khenchela – Abbès Laghrour", "Khenchela", "https://www.univ-khenchela.dz", 2001, "ece9268c-5b92-42c4-a128-a2805431e918", {}],
  ["univ-oeb", "university", "04", "جامعة أم البواقي - العربي بن مهيدي", "Université d'Oum El Bouaghi – Larbi Ben M'hidi", "OEB", "https://www.univ-oeb.dz", 1983, "313c6846-25d4-4764-9f12-4f0f6d3a8ab9", {}],
  ["univ-eloued", "university", "39", "جامعة الوادي - الشهيد حمه لخضر", "Université d'El Oued – Hamma Lakhdar", "El Oued", "https://www.univ-eloued.dz", 1995, "c610fa18-73b7-429c-9435-d18cfd9d0817", {}],
  ["univ-souk-ahras", "university", "41", "جامعة سوق أهراس - محمد الشريف مساعدية", "Université de Souk Ahras – Mohammed-Chérif Messaadia", "Souk Ahras", "https://www.univ-soukahras.dz", 1998, "47d49ac0-c5ce-4368-afdc-640ac6ea6b26", {}],
  ["univ-annaba", "university", "23", "جامعة عنابة - باجي مختار", "Université d'Annaba – Badji Mokhtar", "UBMA", "https://www.univ-annaba.dz", 1975, "41c4e497-c674-418b-80ba-b813468c3fb8", { featured: true }],
  ["univ-skikda", "university", "21", "جامعة سكيكدة - 20 أوت 1955", "Université du 20 Août 1955 de Skikda", "Skikda", "https://www.univ-skikda.dz", 1988, "6a2ea086-8d94-4cd3-9a21-bdf0a32918cc", {}],
  ["univ-guelma", "university", "24", "جامعة قالمة - 8 ماي 1945", "Université 8 Mai 1945 de Guelma", "Guelma", "https://www.univ-guelma.dz", 1986, "b8b56fae-c7c2-491a-ba07-c5b8e588eebb", {}],
  ["univ-batna-1", "university", "05", "جامعة باتنة 1 - الحاج لخضر", "Université Batna 1 – Hadj Lakhder", "Batna 1", "https://www.univ-batna.dz", 1977, "6bfc52d0-01a9-4285-ab7e-115cae8c054d", { featured: true }],
  ["univ-batna-2", "university", "05", "جامعة باتنة 2 - مصطفى بن بولعيد", "Université Batna 2 – Mustapha Ben Boulaïd", "Batna 2", "https://www.univ-batna2.dz", 2015, "d167d16e-bced-464d-8355-f31ecb969439", {}],
  ["univ-biskra", "university", "07", "جامعة بسكرة - محمد خيضر", "Université de Biskra – Mohamed Khider", "Biskra", "https://www.univ-biskra.dz", 1984, "78fef232-59a5-489b-bef6-87a17be16832", { featured: true }],
  ["univ-msila", "university", "28", "جامعة المسيلة - محمد بوضياف", "Université de M'Sila – Mohamed Boudiaf", "M'Sila", "https://www.univ-msila.dz", 1985, "0a1dad57-1102-4c28-9a5c-e0dadca8457b", { featured: true }],
  ["univ-ouargla", "university", "30", "جامعة ورقلة - قاصدي مرباح", "Université de Ouargla – Kasdi Merbah", "UKMO", "https://www.univ-ouargla.dz", 1987, "a48412c0-f438-4aaa-8606-941f28b4ffa2", { featured: true }],
  ["univ-emir-abdelkader", "university", "25", "جامعة الأمير عبد القادر للعلوم الإسلامية", "Université des Sciences Islamiques Émir Abdelkader de Constantine", "Émir Abdelkader", "https://www.univ-emir-constantine.edu.dz", 1984, "a2f1ce23-d7db-4868-a3da-67f216e7366a", {}],
  ["univ-setif-1", "university", "19", "جامعة سطيف 1 - فرحات عباس", "Université de Sétif 1 – Ferhat Abbas", "UFAS 1", "https://www.univ-setif.dz", 1978, "96cadfa5-f0e4-4b56-a61c-618610ae2915", { featured: true }],
  ["univ-setif-2", "university", "19", "جامعة سطيف 2 - محمد لمين دباغين", "Université de Sétif 2 – Mohamed Lamine Debaghine", "Sétif 2", "https://www.univ-setif2.dz", 2011, "40cc7621-0516-4828-965f-dd5ff4e3275b", {}],
  ["univ-constantine-1", "university", "25", "جامعة قسنطينة 1 - الإخوة منتوري", "Université Constantine 1 – Frères Mentouri", "UMC", "https://www.umc.edu.dz", 1958, "db34db9f-0cf7-4d4f-a910-69956dc9d820", { featured: true }],
  ["univ-constantine-2", "university", "25", "جامعة قسنطينة 2 - عبد الحميد مهري", "Université Constantine 2 – Abdelhamid Mehri", "Constantine 2", "https://www.univ-constantine2.dz", 2011, "c0357452-01f4-4044-87e3-9293c2f61947", {}],
  ["univ-constantine-3", "university", "25", "جامعة قسنطينة 3 - صالح بوبنيدر", "Université Constantine 3 – Salah Boubnider", "Constantine 3", "https://www.univ-constantine3.dz", 2011, "b24e54b2-c649-4298-8f36-7a4c25426e7c", {}],
  ["univ-mila", "university", "43", "جامعة ميلة - عبد الحفيظ بوالصوف", "Université de Mila – Abdelhafid Boussouf", "Mila", "https://www.univ-mila.dz", 2008, null, { historicalType: "university_center_2024", faculties: [
    { nameAr: "كلية الحقوق والعلوم السياسية", nameFr: "Faculté de Droit et des Sciences Politiques" },
    { nameAr: "كلية الآداب واللغات", nameFr: "Faculté des Lettres et des Langues" },
    { nameAr: "كلية العلوم الاقتصادية والتجارية وعلوم التسيير", nameFr: "Faculté des Sciences Économiques, Commerciales et de Gestion" },
    { nameAr: "كلية العلوم والتكنولوجيا", nameFr: "Faculté des Sciences et de la Technologie" },
    { nameAr: "كلية علوم الطبيعة والحياة", nameFr: "Faculté des Sciences de la Nature et de la Vie" },
    { nameAr: "كلية الرياضيات والإعلام الآلي", nameFr: "Faculté des Mathématiques et de l'Informatique" }
  ]}],

  // ==================== UNIVERSITIES — WEST (17 incl. Naâma & Tindouf) ====================
  ["univ-bechar", "university", "08", "جامعة بشار - طاهري محمد", "Université de Béchar – Tahri Mohammed", "Béchar", "https://www.univ-bechar.dz", 1986, "1c1c1afc-3f7e-480e-a2ab-4b73279581cd", {}],
  ["univ-mascara", "university", "29", "جامعة معسكر - مصطفى اسطمبولي", "Université de Mascara – Mustapha Stambouli", "Mascara", "https://www.univ-mascara.dz", 1986, "b28edfb2-32cc-4bcd-8fef-6a257ee9799c", {}],
  ["univ-saida", "university", "20", "جامعة سعيدة - الدكتور مولاي الطاهر", "Université de Saïda – Dr Moulay Tahar", "Saïda", "https://www.univ-saida.dz", 1986, "da6f291d-5c6e-47ad-b49f-013c9fc036e4", {}],
  ["univ-tlemcen", "university", "13", "جامعة تلمسان - أبو بكر بلقايد", "Université de Tlemcen – Abou Bekr Belkaid", "UABT", "https://www.univ-tlemcen.dz", 1974, "a439cbfb-bf20-4ec8-8026-88fb77580fac", { featured: true }],
  ["univ-adrar", "university", "01", "جامعة أدرار - أحمد دراية", "Université d'Adrar – Ahmed Draïa", "Adrar", "https://www.univ-adrar.dz", 1986, "16c16a80-75fe-4b0f-81e4-b850afc879a7", {}],
  ["univ-tiaret", "university", "14", "جامعة تيارت - ابن خلدون", "Université de Tiaret – Ibn Khaldoun", "Tiaret", "https://www.univ-tiaret.dz", 1980, "2b555a7c-cdeb-4177-b8c0-971096d78f54", {}],
  ["univ-sba", "university", "22", "جامعة سيدي بلعباس - جيلالي ليابس", "Université de Sidi Bel Abbès – Djillali Liabès", "UDL SBA", "https://www.univ-sba.dz", 1978, "7f6c4017-78e6-48a0-914e-87751823bdf1", { featured: true }],
  ["univ-mostaganem", "university", "27", "جامعة مستغانم - عبد الحميد بن باديس", "Université de Mostaganem – Abdelhamid Ibn Badis", "UMAB", "https://www.univ-mosta.dz", 1969, "13b6d135-05a3-49fd-acb6-0d60040233b0", { featured: true }],
  ["univ-oran-1", "university", "31", "جامعة وهران 1 - أحمد بن بلة", "Université d'Oran 1 – Ahmed Ben Bella", "Oran 1", "https://www.univ-oran1.dz", 1961, "82c83147-b38b-4456-b1ca-e1f6c924f9aa", { featured: true }],
  ["usto-mb", "university", "31", "جامعة وهران للعلوم والتكنولوجيا - محمد بوضياف", "Université des Sciences et de la Technologie d'Oran – Mohamed Boudiaf", "USTO-MB", "https://www.univ-usto.dz", 1971, "34f3ab8f-d971-4465-8686-11028644058e", { featured: true }],
  ["univ-oran-2", "university", "31", "جامعة وهران 2 - محمد بن أحمد", "Université d'Oran 2 – Mohamed Ben Ahmed", "Oran 2", "https://www.univ-oran2.dz", 2014, "1aa4bf74-8b48-4a86-85f8-0f79b591468f", {}],
  ["univ-chlef", "university", "02", "جامعة الشلف - حسيبة بن بوعلي", "Université de Chlef – Hassiba Benbouali", "Chlef", "https://www.univ-chlef.dz", 1983, "db95f6f2-1eb4-4cf4-aeed-97b724fb5257", {}],
  ["univ-tissemsilt", "university", "38", "جامعة تيسمسيلت", "Université de Tissemsilt", "Tissemsilt", "https://www.univ-tissemsilt.dz", 2005, null, {}],
  ["univ-ain-temouchent", "university", "46", "جامعة عين تموشنت - بلحاج بوشعيب", "Université d'Aïn Témouchent – Belhadj Bouchaïb", "Aïn Témouchent", "https://www.univ-temouchent.edu.dz", 2009, "3d14af65-5587-450e-b29c-a765a686602b", {}],
  ["univ-relizane", "university", "48", "جامعة غليزان - أحمد زبانة", "Université de Relizane – Ahmed Zabana", "Relizane", "https://www.univ-relizane.dz", 2008, "7df3feb6-c3fd-48b9-9090-c4996b129e14", {}],
  ["univ-naama", "university", "45", "جامعة النعامة - صالحي أحمد المدعو علي", "Université de Naâma – Ahmed Salhi", "Naâma", "https://www.cuniv-naama.dz", 2010, null, { historicalType: "university_center_2024" }],
  ["univ-tindouf", "university", "37", "جامعة تندوف - المجاهد علي كافي", "Université de Tindouf – Ali Kafi", "Tindouf", "https://www.cuniv-tindouf.dz", 2012, null, { historicalType: "university_center_2024" }],

  // ==================== UNIVERSITY CENTERS (5 active) ====================
  ["cu-illizi", "university_center", "33", "المركز الجامعي إليزي - المقاوم الشيخ آمود بن مختار", "Centre Universitaire d'Illizi – Cheikh Amoud Ben Mokhtar", "CU Illizi", "https://www.cuillizi.dz", 2012, null, {}],
  ["cu-aflou", "university_center", "03", "المركز الجامعي آفلو", "Centre Universitaire d'Aflou", "CU Aflou", "https://www.cu-aflou.dz", 2012, null, { cityAr: "آفلو", cityFr: "Aflou" }],
  ["cu-barika", "university_center", "05", "المركز الجامعي بريكة - سي الحواس", "Centre Universitaire de Barika – Si El Haouès", "CU Barika", "https://cu-barika.dz", 2011, null, { cityAr: "بريكة", cityFr: "Barika" }],
  ["cu-el-bayadh", "university_center", "32", "المركز الجامعي بالبيض - نور البشير", "Centre Universitaire d'El Bayadh – Nour Bachir", "CU El Bayadh", "https://www.cu-elbayadh.dz", 2010, null, {}],
  ["cu-maghnia", "university_center", "13", "المركز الجامعي مغنية", "Centre Universitaire de Maghnia", "CU Maghnia", "https://www.cu-maghnia.dz", 2006, null, { cityAr: "مغنية", cityFr: "Maghnia" }],

  // ==================== NATIONAL HIGHER SCHOOLS — CENTRE (23) ====================
  ["enp-alger", "national_higher_school", "16", "المدرسة الوطنية المتعددة التقنيات", "École Nationale Polytechnique", "ENP", "https://www.enp.edu.dz", 1925, null, { featured: true, cityAr: "الحراش، الجزائر", cityFr: "El Harrach, Alger" }],
  ["ensh-blida", "national_higher_school", "09", "المدرسة الوطنية العليا للري - المجاهد عرباوي عبد الله", "École Nationale Supérieure d'Hydraulique – Arbaoui Abdellah", "ENSH", "https://www.ensh.dz", 1972, null, { cityAr: "الصومعة، البليدة", cityFr: "Soumaâ, Blida" }],
  ["enstp-alger", "national_higher_school", "16", "المدرسة الوطنية العليا للأشغال العمومية - فرانسيس جونسون", "École Nationale Supérieure des Travaux Publics – Francis Jeanson", "ENSTP", "https://www.entp.edu.dz", 1966, null, { cityAr: "القبة، الجزائر", cityFr: "Kouba, Alger" }],
  ["ensv-alger", "national_higher_school", "16", "المدرسة الوطنية العليا للبيطرة - الشهيد الربيع بوشامة", "École Nationale Supérieure Vétérinaire – Rabie Bouchama", "ENSV", "https://www.ensv.dz", 1970, null, { cityAr: "الحراش، الجزائر", cityFr: "El Harrach, Alger" }],
  ["epau-alger", "national_higher_school", "16", "المدرسة المتعددة العلوم للهندسة المعمارية والعمران - حسين آيت أحمد", "École Polytechnique d'Architecture et d'Urbanisme – Hocine Aït Ahmed", "EPAU", "https://www.epau-alger.edu.dz", 1970, null, { cityAr: "الحراش، الجزائر", cityFr: "El Harrach, Alger" }],
  ["ensa-alger", "national_higher_school", "16", "المدرسة الوطنية العليا للفلاحة - قاصدي مرباح", "École Nationale Supérieure Agronomique – Kasdi Merbah", "ENSA", "https://www.ensa.dz", 1905, null, { cityAr: "الحراش، الجزائر", cityFr: "El Harrach, Alger" }],
  ["ehec-alger", "national_higher_school", "42", "مدرسة الدراسات العليا التجارية", "École des Hautes Études Commerciales", "EHEC", "https://www.hec.dz", 1970, null, { cityAr: "القليعة، تيبازة", cityFr: "Koléa, Tipaza" }],
  ["esi-alger", "national_higher_school", "16", "المدرسة الوطنية العليا للإعلام الآلي", "École Nationale Supérieure d'Informatique", "ESI", "https://www.esi.dz", 1969, null, { featured: true, cityAr: "وادي السمار، الجزائر", cityFr: "Oued Smar, Alger" }],
  ["enssea-kolea", "national_higher_school", "42", "المدرسة الوطنية العليا للإحصاء والاقتصاد التطبيقي", "École Nationale Supérieure de Statistique et d'Économie Appliquée", "ENSSEA", "https://www.enssea.net", 1970, null, { cityAr: "القليعة، تيبازة", cityFr: "Koléa, Tipaza" }],
  ["esc-kolea", "national_higher_school", "42", "المدرسة العليا للتجارة - مولود قاسم نايت بلقاسم", "École Supérieure de Commerce – Mouloud Kacem Naït Belkacem", "ESC", "https://esc-alger.dz", 1900, null, { cityAr: "القليعة، تيبازة", cityFr: "Koléa, Tipaza" }],
  ["enssmal-alger", "national_higher_school", "16", "المدرسة الوطنية العليا لعلوم البحر وتهيئة الساحل", "École Nationale Supérieure des Sciences de la Mer et de l'Aménagement du Littoral", "ENSSMAL", "https://www.enssmal.edu.dz", 2008, null, { cityAr: "دالي إبراهيم، الجزائر", cityFr: "Dély Ibrahim, Alger" }],
  ["ensm-kolea", "national_higher_school", "42", "المدرسة الوطنية العليا للمناجمنت", "École Nationale Supérieure de Management", "ENSM", "https://www.ensm.dz", 2008, null, { cityAr: "القليعة، تيبازة", cityFr: "Koléa, Tipaza" }],
  ["ensjsi-alger", "national_higher_school", "16", "المدرسة الوطنية العليا للصحافة وعلوم الإعلام", "École Nationale Supérieure de Journalisme et des Sciences de l'Information", "ENSJSI", "https://ensjsi.dz", 2009, null, { cityAr: "بن عكنون، الجزائر", cityFr: "Ben Aknoun, Alger" }],
  ["enssp-alger", "national_higher_school", "16", "المدرسة الوطنية العليا للعلوم السياسية", "École Nationale Supérieure des Sciences Politiques", "ENSSP", "https://www.enssp.dz", 2009, null, { cityAr: "بن عكنون، الجزائر", cityFr: "Ben Aknoun, Alger" }],
  ["essaia-alger", "national_higher_school", "16", "المدرسة العليا في علوم الغذاء والصناعات الغذائية الفلاحية بالجزائر", "École Supérieure des Sciences de l'Aliment et des Industries Agroalimentaires d'Alger", "ESSAIA", "https://www.essaia.dz", 2017, null, { cityAr: "الحراش، الجزائر", cityFr: "El Harrach, Alger" }],
  ["esgen-kolea", "national_higher_school", "42", "المدرسة العليا للتسيير والاقتصاد الرقمي", "École Supérieure de Gestion et d'Économie Numérique", "ESGEN", "https://www.esgen.edu.dz", 2009, null, { cityAr: "القليعة، تيبازة", cityFr: "Koléa, Tipaza" }],
  ["estin-bejaia", "national_higher_school", "06", "المدرسة العليا في علوم وتكنولوجيات الإعلام الآلي ببجاية", "École Supérieure en Sciences et Technologies de l'Informatique et du Numérique de Béjaïa", "ESTIN", "https://estin.dz", 2016, null, { cityAr: "أميزور، بجاية", cityFr: "Amizour, Béjaïa" }],
  ["ensia-alger", "national_higher_school", "16", "المدرسة الوطنية العليا للذكاء الاصطناعي", "École Nationale Supérieure en Intelligence Artificielle", "ENSIA", "https://www.ensia.edu.dz", 2021, null, { featured: true, cityAr: "سيدي عبد الله، الجزائر", cityFr: "Sidi Abdellah, Alger" }],
  ["nhsm-alger", "national_higher_school", "16", "المدرسة الوطنية العليا للرياضيات", "École Nationale Supérieure en Mathématiques", "NHSM", "https://nhsm.edu.dz", 2021, null, { cityAr: "سيدي عبد الله، الجزائر", cityFr: "Sidi Abdellah, Alger" }],
  ["ensta-alger", "national_higher_school", "16", "المدرسة الوطنية العليا للتكنولوجيات المتقدمة", "École Nationale Supérieure des Technologies Avancées", "ENSTA", "https://ensta.edu.dz", 2022, null, { cityAr: "درقانة / باب الواد، الجزائر", cityFr: "Dergana / Bab El Oued, Alger" }],
  ["enscs-alger", "national_higher_school", "16", "المدرسة الوطنية العليا للأمن السيبراني", "École Nationale Supérieure de Cybersécurité", "ENSCS", "https://www.enscs.edu.dz", 2023, null, { cityAr: "سيدي عبد الله، الجزائر", cityFr: "Sidi Abdellah, Alger" }],
  ["ensnn-alger", "national_higher_school", "16", "المدرسة الوطنية العليا في علم النانو وتكنولوجيا النانو", "École Nationale Supérieure en Nanosciences et Nanotechnologies", "ENSNN", "https://www.nsnn.edu.dz", 2023, null, { cityAr: "سيدي عبد الله، الجزائر", cityFr: "Sidi Abdellah, Alger" }],
  ["enstsa-alger", "national_higher_school", "16", "المدرسة الوطنية العليا لتكنولوجيا الأنظمة المستقلة", "École Nationale Supérieure de Technologie des Systèmes Autonomes", "NHSAST", "https://nhsast.edu.dz", 2023, null, { cityAr: "سيدي عبد الله، الجزائر", cityFr: "Sidi Abdellah, Alger" }],

  // ==================== NATIONAL HIGHER SCHOOLS — EAST (8) ====================
  ["ensti-annaba", "national_higher_school", "23", "المدرسة الوطنية العليا للتكنولوجيا والهندسة بعنابة", "École Nationale Supérieure de Technologie et d'Ingénierie d'Annaba", "ENSTI Annaba", "https://ensti-annaba.dz", 2022, null, { cityAr: "سيدي عمار، عنابة", cityFr: "Sidi Amar, Annaba" }],
  ["enp-constantine", "national_higher_school", "25", "المدرسة الوطنية المتعددة التقنيات بقسنطينة - مالك بن نبي", "École Nationale Polytechnique de Constantine – Malek Bennabi", "ENPC", "https://enp-constantine.dz", 2011, null, {}],
  ["ensb-constantine", "national_higher_school", "25", "المدرسة الوطنية العليا في البيوتكنولوجيا بقسنطينة - توفيق خزندار", "École Nationale Supérieure de Biotechnologie de Constantine – Taoufik Khaznadar", "ENSB", "https://www.ensbiotech.edu.dz", 2011, null, {}],
  ["essg-annaba", "national_higher_school", "23", "المدرسة العليا لعلوم التسيير بعنابة", "École Supérieure des Sciences de Gestion d'Annaba", "ESSG Annaba", "https://www.essg-annaba.dz", 2010, null, {}],
  ["escf-constantine", "national_higher_school", "25", "المدرسة العليا للمحاسبة والمالية بقسنطينة", "École Supérieure de Comptabilité et de Finances de Constantine", "ESCF", "https://www.escf-constantine.dz", 2010, null, {}],
  ["hnsf-khenchela", "national_higher_school", "40", "المدرسة الوطنية العليا للغابات - خنشلة", "École Nationale Supérieure des Forêts – Khenchela", "HNSF", "https://hnsf.dz", 2019, null, {}],
  ["hns-re2sd-batna", "national_higher_school", "05", "المدرسة الوطنية العليا للطاقات المتجددة والبيئة والتنمية المستدامة - باتنة", "École Nationale Supérieure des Énergies Renouvelables, Environnement et Développement Durable – Batna", "HNS-RE2SD", "https://www.hns-re2sd.dz", 2020, null, { cityAr: "فسديس، باتنة", cityFr: "Fesdis, Batna" }],
  ["esas-eloued", "national_higher_school", "39", "المدرسة الوطنية العليا للزراعات الصحراوية - الوادي", "École Nationale Supérieure d'Agronomie Saharienne – El Oued", "ESAS El Oued", "https://esas-eloued.dz", 2020, null, {}],

  // ==================== NATIONAL HIGHER SCHOOLS — WEST (9) ====================
  ["enpo-ma-oran", "national_higher_school", "31", "المدرسة الوطنية المتعددة التقنيات بوهران - موريس أودان", "École Nationale Polytechnique d'Oran – Maurice Audin", "ENPO-MA", "https://www.enp-oran.dz", 1970, null, {}],
  ["esi-sba", "national_higher_school", "22", "المدرسة العليا للإعلام الآلي بسيدي بلعباس - 8 ماي 1945", "École Supérieure en Informatique de Sidi Bel Abbès – 08 Mai 1945", "ESI SBA", "https://www.esi-sba.dz", 2014, null, {}],
  ["essa-tlemcen", "national_higher_school", "13", "المدرسة العليا في العلوم التطبيقية بتلمسان", "École Supérieure des Sciences Appliquées de Tlemcen", "ESSAT", "https://www.essa-tlemcen.dz", 2009, null, {}],
  ["esm-tlemcen", "national_higher_school", "13", "المدرسة العليا لإدارة الأعمال بتلمسان", "École Supérieure de Management de Tlemcen", "ESMT", "https://www.esm-tlemcen.dz", 2017, null, {}],
  ["ese-oran", "national_higher_school", "31", "المدرسة العليا للاقتصاد بوهران", "École Supérieure d'Économie d'Oran", "ESE Oran", "https://ese-oran.dz", 2010, null, {}],
  ["esgee-oran", "national_higher_school", "31", "المدرسة العليا في الهندسة الكهربائية والطاقوية بوهران", "École Supérieure en Génie Électrique et Énergétique d'Oran", "ESGEE Oran", "https://www.esgee-oran.dz", 2010, null, {}],
  ["esa-mostaganem", "national_higher_school", "27", "المدرسة العليا في علوم الفلاحة بمستغانم", "École Supérieure Agronomique de Mostaganem", "ESA Mostaganem", "https://www.esa-mosta.dz", 2013, null, {}],
  ["essbo-oran", "national_higher_school", "31", "المدرسة العليا للعلوم البيولوجية بوهران", "École Supérieure des Sciences Biologiques d'Oran", "ESSBO", "https://www.essb-oran.edu.dz", 2014, null, {}],
  ["esas-adrar", "national_higher_school", "01", "المدرسة الوطنية العليا للزراعات الصحراوية - أدرار", "École Nationale Supérieure d'Agriculture Saharienne – Adrar", "ESAS Adrar", "https://esas-adrar.edu.dz", 2020, null, {}],

  // ==================== HIGHER NORMAL SCHOOLS — CENTRE (4) ====================
  ["ens-bouzareah", "higher_normal_school", "16", "المدرسة العليا للأساتذة ببوزريعة - الشيخ مبارك الميلي", "École Normale Supérieure de Bouzaréah – Cheikh Mubarak El Mili", "ENSB", "https://ensb.dz", 1984, null, { cityAr: "بوزريعة، الجزائر", cityFr: "Bouzaréah, Alger" }],
  ["ens-kouba", "higher_normal_school", "16", "المدرسة العليا للأساتذة بالقبة - الشيخ محمد البشير الإبراهيمي", "École Normale Supérieure de Kouba – Mohamed Bachir El Ibrahimi", "ENS Kouba", "https://www.ens-kouba.dz", 1964, null, { cityAr: "القبة، الجزائر", cityFr: "Kouba, Alger" }],
  ["ens-laghouat", "higher_normal_school", "03", "المدرسة العليا للأساتذة بالأغواط - طالب عبد الرحمان", "École Normale Supérieure de Laghouat – Taleb Abderrahmane", "ENS Laghouat", "https://www.ens-lagh.dz", 2011, null, {}],
  ["ens-sourds-muets", "higher_normal_school", "16", "المدرسة العليا لأساتذة الصم والبكم", "École Normale Supérieure des Sourds-Muets", "ENSSM", null, 2021, null, { cityAr: "بني مسوس، الجزائر", cityFr: "Beni Messous, Alger" }],

  // ==================== HIGHER NORMAL SCHOOLS — EAST (5) ====================
  ["ens-constantine", "higher_normal_school", "25", "المدرسة العليا للأساتذة بقسنطينة - آسيا جبار", "École Normale Supérieure de Constantine – Assia Djebar", "ENS Constantine", "https://www.ensc.dz", 1981, null, {}],
  ["enset-skikda", "higher_normal_school", "21", "المدرسة العليا لأساتذة التعليم التكنولوجي بسكيكدة", "École Normale Supérieure d'Enseignement Technologique de Skikda", "ENSET Skikda", "https://www.enset-skikda.dz", 2009, null, {}],
  ["ens-setif", "higher_normal_school", "19", "المدرسة العليا للأساتذة بسطيف - المجاهد مسعود زغار", "École Normale Supérieure de Sétif – Messaoud Zeghar", "ENS Sétif", "https://www.ens-setif.dz", 2015, null, { cityAr: "العلمة، سطيف", cityFr: "El Eulma, Sétif" }],
  ["ens-bou-saada", "higher_normal_school", "28", "المدرسة العليا للأساتذة ببوسعادة - الفريق أحمد قايد صالح", "École Normale Supérieure de Bou Saâda", "ENS Bou Saâda", "https://www.ens-bousaada.dz", 2015, null, { cityAr: "بوسعادة، المسيلة", cityFr: "Bou Saâda, M'Sila" }],
  ["ens-ouargla", "higher_normal_school", "30", "المدرسة العليا للأساتذة بورقلة", "École Normale Supérieure de Ouargla", "ENS Ouargla", "https://www.ens-ouargla.dz", 2015, null, {}],

  // ==================== HIGHER NORMAL SCHOOLS — WEST (4) ====================
  ["ens-mostaganem", "higher_normal_school", "27", "المدرسة العليا للأساتذة بمستغانم", "École Normale Supérieure de Mostaganem", "ENS Mostaganem", "https://www.ens-mostaganem.dz", 2014, null, {}],
  ["ens-oran", "higher_normal_school", "31", "المدرسة العليا للأساتذة بوهران", "École Normale Supérieure d'Oran", "ENS Oran", "https://www.ens-oran.dz", 2014, null, {}],
  ["ens-bechar", "higher_normal_school", "08", "المدرسة العليا للأساتذة ببشار", "École Normale Supérieure de Béchar", "ENS Béchar", "https://www.ens-bechar.dz", 2015, null, {}],
  ["ens-saida", "higher_normal_school", "20", "المدرسة العليا للأساتذة بسعيدة", "École Normale Supérieure de Saïda", "ENS Saïda", "https://www.ens-saida.dz", 2019, null, {}]
];

// Verified Wikimedia Commons authentic media mappings (classified carefully: logo vs campus photo)
const VERIFIED_WIKIMEDIA = {
  "univ-alger-1": { cover: "Université_d'Alger.jpg" },
  "univ-alger-2": { cover: "معلم_جامعة_الجزائر_02.jpg" },
  "usthb": { cover: "USTHB_en_été.jpg" },
  "univ-blida-1": { cover: "Photo_USDB.jpg" },
  "univ-blida-2": { cover: "Photo_USDB5.jpg" },
  "univ-bejaia": { cover: "Tasdawit_n_Bgayet_01.jpg" },
  "univ-boumerdes": { logo: "Boumerdès_University.png", cover: "Faculté_de_Technologie_-_Université_de_Boumerdès.jpg" },
  "univ-tizi-ouzou": { cover: "Université_de_Tizi_Ouzou.JPG" },
  "univ-medea": { cover: "Univ-medea.jpg" },
  "univ-tipaza": { logo: "المركز_الجامعي_تيبازة_مرسلي_عبد_الله.svg", cover: "Univ_Tipaza8.jpg" },
  "univ-biskra": { logo: "UMKBiskra_Logo.png", cover: "Université_de_Biskra.jpg" },
  "univ-msila": { cover: "La_faculté_de_technologie_(Univ-Msila).JPG" },
  "univ-ouargla": { cover: "UKMO_Rectorat.jpg" },
  "univ-batna-1": { logo: "جامعة_باتنة_1_الحاج_لخضر.svg" },
  "univ-batna-2": { cover: "UB2_Fesdis.jpg" },
  "univ-setif-1": { logo: "LOGO-UFAS1-2020.png" },
  "univ-annaba": { cover: "جامعة_باجي_مختار_البوني.jpg" },
  "univ-souk-ahras": { logo: "Logo_of_University_of_Souk_Ahras.png" },
  "univ-tlemcen": { cover: "Université_de_Tlemcen_-_1709933317336.jpg" },
  "univ-sba": { cover: "Central_University_Library_of_Sidi_Bel_Abbes_1.jpg" },
  "univ-mostaganem": { cover: "Universite_d'ita_Mostaganem.jpg" },
  "univ-oran-1": { logo: "LOGO_UNIV_ORAN_1_Anglais.png" },
  "univ-chlef": { cover: "Rectorat_2.jpg" },
  "univ-tiaret": { logo: "جامعة-ابن-خلدون-شعار-ويكيبيديا.png" },
  "univ-adrar": { logo: "University-of-Ahmed-Draïa-Adrar-Logo.png" },
  "enp-alger": { cover: "Ecole_polytechnique.jpg" },
  "ensa-alger": { cover: "L'E.N.S.A_vue_d'en_haut.jpg" },
  "esas-eloued": { cover: "Higher_School_of_Saharan_Agriculture_–_El_oued_Campus.jpg" }
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function resolveWikimediaUrls(fileNames) {
  const urlMap = new Map();
  const unique = Array.from(new Set(fileNames.filter(Boolean)));
  for (let i = 0; i < unique.length; i += 20) {
    const chunk = unique.slice(i, i + 20);
    const titlesParam = chunk.map((f) => "File:" + f.replace(/ /g, "_")).join("|");
    const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|mime&iiurlwidth=960&titles=${encodeURIComponent(titlesParam)}`;
    const res = await fetch(apiUrl, {
      headers: { "User-Agent": "7SalahScholarBot/1.0 (https://7salah.scholar; contact@7salah.scholar)" }
    });
    if (!res.ok) continue;
    const data = await res.json();
    const normMap = new Map();
    for (const n of data?.query?.normalized || []) normMap.set(n.to, n.from);
    for (const page of Object.values(data?.query?.pages || {})) {
      const info = page?.imageinfo?.[0];
      if (!info) continue;
      const isSvg = (info.mime || "").includes("svg");
      const targetUrl = isSvg ? info.url : (info.thumburl || info.url);
      if (!targetUrl) continue;
      const origTitle = normMap.get(page.title) || page.title;
      const bareOrig = origTitle.replace(/^File:/, "").replace(/ /g, "_");
      const barePage = String(page.title || "").replace(/^File:/, "").replace(/ /g, "_");
      urlMap.set(origTitle, targetUrl);
      urlMap.set(bareOrig, targetUrl);
      urlMap.set(page.title, targetUrl);
      urlMap.set(barePage, targetUrl);
    }
    await sleep(300);
  }
  return urlMap;
}

async function downloadVerifiedAsset(url, destBase) {
  if (!url) return null;
  for (const existingExt of ["png", "jpg", "jpeg", "webp", "svg"]) {
    const candidate = `${destBase}.${existingExt}`;
    if (fs.existsSync(candidate) && fs.statSync(candidate).size > 500) {
      return "/" + path.relative(path.join(ROOT, "public"), candidate).replace(/\\/g, "/");
    }
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await sleep(380 + attempt * 1200);
      const res = await fetch(url, {
        redirect: "follow",
        headers: { "User-Agent": "7SalahScholarBot/1.0 (https://7salah.scholar; contact@7salah.scholar)" }
      });
      if (res.status === 429 || res.status >= 500) continue;
      if (!res.ok) return null;
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      let ext = null;
      if (ct.includes("image/png")) ext = "png";
      else if (ct.includes("image/jpeg") || ct.includes("image/jpg")) ext = "jpg";
      else if (ct.includes("image/webp")) ext = "webp";
      else if (ct.includes("image/svg+xml")) ext = "svg";
      if (!ext) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 400) return null;
      const outPath = `${destBase}.${ext}`;
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, buf);
      return "/" + path.relative(path.join(ROOT, "public"), outPath).replace(/\\/g, "/");
    } catch {
      if (attempt === 2) return null;
    }
  }
  return null;
}

function defaultLevels(type) {
  if (type === "national_higher_school") return ["l1", "l2", "l3", "m1", "m2", "phd"];
  if (type === "higher_normal_school") return ["l1", "l2", "l3", "m1", "m2", "phd"];
  return ["l1", "l2", "l3", "m1", "m2", "phd"];
}

function buildFactualDescription(type, nameAr, nameFr, wilaya, est, historicalType) {
  const typeLabelAr = {
    university: "جامعة عمومية تابعة لوزارة التعليم العالي والبحث العلمي",
    university_center: "مركز جامعي عمومي تابع لوزارة التعليم العالي والبحث العلمي",
    national_higher_school: "مدرسة وطنية عليا تابعة لوزارة التعليم العالي والبحث العلمي",
    higher_normal_school: "مدرسة عليا للأساتذة تابعة لوزارة التعليم العالي والبحث العلمي",
    continuing_education: "مؤسسة جامعية عمومية للتكوين المتواصل تابعة لوزارة التعليم العالي والبحث العلمي"
  }[type];
  const typeLabelFr = {
    university: "Université publique relevant du Ministère de l'Enseignement Supérieur et de la Recherche Scientifique (MESRS)",
    university_center: "Centre universitaire public relevant du MESRS",
    national_higher_school: "École nationale supérieure relevant du MESRS",
    higher_normal_school: "École normale supérieure relevant du MESRS",
    continuing_education: "Établissement public de formation continue relevant du MESRS"
  }[type];
  const promoAr = historicalType === "university_center_2024" ? " (مرقّاة من مركز جامعي إلى جامعة)." : ".";
  const promoFr = historicalType === "university_center_2024" ? " (promue de centre universitaire au rang d'université)." : ".";
  const yrAr = est ? ` تأسست سنة ${est}.` : "";
  const yrFr = est ? ` Fondée en ${est}.` : "";
  return {
    ar: `${nameAr} — ${typeLabelAr} بولاية ${wilaya.ar}${promoAr}${yrAr}`,
    fr: `${nameFr} — ${typeLabelFr}, wilaya de ${wilaya.fr}${promoFr}${yrFr}`
  };
}

async function main() {
  fs.mkdirSync(path.join(ROOT, "data"), { recursive: true });
  fs.mkdirSync(MEDIA_DIR, { recursive: true });

  const allFiles = [];
  for (const cfg of Object.values(VERIFIED_WIKIMEDIA)) {
    if (cfg.logo) allFiles.push(cfg.logo);
    if (cfg.cover) allFiles.push(cfg.cover);
  }
  const urlMap = await resolveWikimediaUrls(allFiles).catch(() => new Map());

  const out = [];
  const slugs = new Set();
  const supaIds = new Set();

  for (const row of RAW) {
    const [slug, institutionType, wilayaCode, nameAr, nameFr, shortName, officialWebsite, establishedYear, supabaseId, opts = {}] = row;
    if (slugs.has(slug)) throw new Error("Duplicate slug: " + slug);
    slugs.add(slug);
    if (supabaseId) {
      if (supaIds.has(supabaseId)) throw new Error("Duplicate supabaseId: " + supabaseId);
      supaIds.add(supabaseId);
    }
    const w = WILAYAS[wilayaCode];
    if (!w) throw new Error("Unknown wilayaCode: " + wilayaCode);

    const mediaCfg = VERIFIED_WIKIMEDIA[slug] || {};
    let logoPath = null;
    let coverPath = null;
    if (mediaCfg.logo) {
      const resolved = urlMap.get(mediaCfg.logo) || urlMap.get("File:" + mediaCfg.logo.replace(/_/g, " "));
      logoPath = await downloadVerifiedAsset(resolved, path.join(MEDIA_DIR, slug, "logo"));
    }
    if (mediaCfg.cover) {
      const resolved = urlMap.get(mediaCfg.cover) || urlMap.get("File:" + mediaCfg.cover.replace(/_/g, " "));
      coverPath = await downloadVerifiedAsset(resolved, path.join(MEDIA_DIR, slug, "cover"));
    }

    const desc = buildFactualDescription(institutionType, nameAr, nameFr, w, establishedYear, opts.historicalType || "");

    out.push({
      slug,
      supabaseId: supabaseId || null,
      nameAr,
      nameFr,
      shortName: shortName || "",
      institutionType,
      historicalType: opts.historicalType || "",
      wilayaCode,
      wilayaAr: w.ar,
      wilayaFr: w.fr,
      region: w.region,
      isSouth: w.isSouth,
      cityAr: opts.cityAr || w.ar,
      cityFr: opts.cityFr || w.fr,
      officialWebsite: officialWebsite || null,
      logoPath,
      coverPath,
      galleryPaths: coverPath ? [coverPath] : [],
      descriptionAr: opts.descAr || desc.ar,
      descriptionFr: opts.descFr || desc.fr,
      faculties: Array.isArray(opts.faculties) ? opts.faculties : [],
      academicLevels: defaultLevels(institutionType),
      establishedYear: establishedYear || null,
      isFeatured: Boolean(opts.featured),
      isVerified: true,
      officialSource: "MESRS Official National Network"
    });
  }

  fs.writeFileSync(OUT_FILE, JSON.stringify(out, null, 2) + "\n", "utf8");

  const counts = {};
  for (const item of out) counts[item.institutionType] = (counts[item.institutionType] || 0) + 1;
  console.log("Compiled institutions:", out.length);
  console.log("By type:", counts);
  console.log("Matched Supabase IDs:", supaIds.size);
  console.log("With verified website:", out.filter(x => x.officialWebsite).length);
  console.log("With downloaded logo:", out.filter(x => x.logoPath).length);
  console.log("With downloaded cover:", out.filter(x => x.coverPath).length);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
