export type NameEraGroup =
  | "bronze-iron"
  | "classical-byzantine"
  | "islamic-medieval"
  | "ottoman-modern";

export interface NameStageEntry {
  id: string;
  order: number;
  periodEn: string;
  periodAr: string;
  civilizationEn: string;
  civilizationAr: string;
  nameNative: string;
  transliteration: string;
  nameAr: string;
  eraGroup: NameEraGroup;
  artifactEn: string;
  artifactAr: string;
  scopeEn: string;
  scopeAr: string;
  etymologyNoteEn: string;
  etymologyNoteAr: string;
  accentColor: string;
}

export interface PhoneticNode {
  stageId: string;
  label: string;
  script: string;
  era: string;
}

export const PHONETIC_CHAIN: PhoneticNode[] = [
  { stageId: "peleset-egypt", label: "Peleset", script: "P-r-s-t", era: "1177 BCE" },
  { stageId: "palashtu-assyria", label: "Palashtu", script: "𒉺𒆷𒀸𒌅", era: "800 BCE" },
  { stageId: "peleshet-iron", label: "Peleshet", script: "פְּלֶשֶׁת", era: "Iron Age" },
  { stageId: "palaistine-greek", label: "Palaistinē", script: "Παλαιστίνη", era: "440 BCE" },
  { stageId: "syria-palaestina-roman", label: "Syria Palaestina", script: "PALAESTINA", era: "135 CE" },
  { stageId: "jund-filastin", label: "Jund Filastin", script: "جند فلسطين", era: "636 CE" },
  { stageId: "modern-palestine", label: "Palestine", script: "فِلَسْطِين", era: "Modern" },
];

export const PALESTINE_NAMES_TIMELINE: NameStageEntry[] = [
  {
    id: "canaan-kinahna",
    order: 1,
    periodEn: "c. 2000–1200 BCE",
    periodAr: "نحو 2000–1200 ق.م",
    civilizationEn: "Canaanites, Akkadians & Amarna Scribes",
    civilizationAr: "الكنعانيون والأكاديون ورسائل تل العمارنة",
    nameNative: "𒆳𒆠𒈾𒄴𒈾",
    transliteration: "Kena'an / Kinahna",
    nameAr: "كنعان",
    eraGroup: "bronze-iron",
    artifactEn: "Amarna Letters (EA 148, EA 30), Tablets of Mari & Alalakh",
    artifactAr: "رسائل تل العمارنة، وألواح ماري وألالاخ",
    scopeEn: "Bronze Age Levant from northern Syria/Lebanon through southern Canaan and the coast.",
    scopeAr: "بلاد الشام في العصر البرونزي من الساحل الفينيقي إلى جنوب كنعان.",
    etymologyNoteEn:
      "The earliest widespread indigenous geographic designation of the land prior to the Sea Peoples era, deeply tied to coastal purple-dye trade and Semitic Levantine cities (Gaza, Ashkelon, Megiddo, Shechem, Urusalim).",
    etymologyNoteAr:
      "أقدم تسمية جغرافية أصيلة واسعة الانتشار للأرض قبل حقبة شعوب البحر، وارتبطت بالمدن الكنعانية العريقة وتجارة الأرجوان في غزة وعسقلان ومجدو وشكيم وأورشليم.",
    accentColor: "#B38A58",
  },
  {
    id: "retjenu-djahy",
    order: 2,
    periodEn: "c. 1550–1150 BCE",
    periodAr: "نحو 1550–1150 ق.م",
    civilizationEn: "New Kingdom Egyptians (18th–19th Dynasties)",
    civilizationAr: "مصر الفرعونية (الأسرتان 18 و19)",
    nameNative: "Rṯnw · Ḏꜣhy",
    transliteration: "Retjenu / Djahy",
    nameAr: "رتينو / جاهي",
    eraGroup: "bronze-iron",
    artifactEn: "Annals of Thutmose III at Karnak, Merneptah Stele, Story of Sinuhe",
    artifactAr: "حوليات تحتمس الثالث في الكرنك، ومسلة مرنبتاح، وقصة سنوحي",
    scopeEn: "Egyptian diplomatic and campaign name for the southern Levant ('Upper Retjenu' & coastal 'Djahy').",
    scopeAr: "التسمية المصرية الإدارية والعسكرية لبلاد الشام الجنوبية والسهل الساحلي.",
    etymologyNoteEn:
      "Used by Egyptian scribes for centuries before Peleset appeared, describing fertile olive- and wine-producing highlands and fortified coastal towns connected to Egypt by the Way of Horus.",
    etymologyNoteAr:
      "استعملها الكتبة المصريون لقرون قبل ظهور اسم «بيلست»، لوصف المرتفعات الخصبة بزيتونها وكرومها والمدن الساحلية المحصنة على طريق حورس.",
    accentColor: "#C89B54",
  },
  {
    id: "peleset-egypt",
    order: 3,
    periodEn: "c. 1177–1100 BCE",
    periodAr: "نحو 1177–1100 ق.م",
    civilizationEn: "Ancient Egyptians (Ramesses III & Amenope)",
    civilizationAr: "مصر القديمة (رمسيس الثالث وأمينوبي)",
    nameNative: "P-r-s-t",
    transliteration: "Peleset (Prst)",
    nameAr: "بيلست (أصل الاسم الصوتي)",
    eraGroup: "bronze-iron",
    artifactEn: "Medinet Habu Temple Reliefs, Great Harris Papyrus, Onomasticon of Amenope",
    artifactAr: "نقوش معبد مدينة هابو، وبردية هاريس الكبرى، ومعجم أمينوبي",
    scopeEn: "Southern coastal plain of Canaan centered on Gaza, Ashkelon, Ashdod, Ekron, and Gath.",
    scopeAr: "السهل الساحلي الجنوبي لبلاد كنعان حول غزة وعسقلان وأسدود وعقرون وغت.",
    etymologyNoteEn:
      "Because ancient Egyptian script did not differentiate cleanly between /r/ and /l/, 'P-r-s-t' is pronounced 'Peleset'. This is the direct phonetic ancestor of Assyrian Palashtu, Greek Palaistinē, Arabic Filastin, and English Palestine.",
    etymologyNoteAr:
      "نظراً لأن الكتابة الهيروغليفية المصرية لا تفرّق بوضوح بين الراء واللام، يُنطق الجذر «P-r-s-t» بصيغة «بيلست»، وهو الجد الصوتي المباشر لأسماء: بالاشْتو وفالايستين وفلسطين.",
    accentColor: "#F05662",
  },
  {
    id: "palashtu-assyria",
    order: 4,
    periodEn: "c. 800–670 BCE",
    periodAr: "نحو 800–670 ق.م",
    civilizationEn: "Neo-Assyrian Empire",
    civilizationAr: "الإمبراطورية الآشورية الحديثة",
    nameNative: "𒉺𒆷𒀸𒌅",
    transliteration: "māt Palashtu / Pilistu",
    nameAr: "بالاشْتو / بيليستو",
    eraGroup: "bronze-iron",
    artifactEn: "Nimrud Slab of Adad-nirari III, Annals of Tiglath-Pileser III, Sargon II & Sennacherib",
    artifactAr: "لوح نمرود لأدد نيراري الثالث، وحوليات تغلث فلاسر وسرجون وسنحاريب",
    scopeEn: "Recognized territorial district along the eastern Mediterranean seaboard down toward Egypt.",
    scopeAr: "كيان جغرافي معترف به على ساحل المتوسط الشرقي حتى تخوم مصر.",
    etymologyNoteEn:
      "Assyrian scribes added the geographic determinative 'KUR' (māt = 'land of') before 'Palashtu/Pilistu', cementing it as a formal regional toponym across imperial royal inscriptions.",
    etymologyNoteAr:
      "أضاف الكتبة الآشوريون علامة الإقليم الجغرافي (KUR / بلاد) قبل «بالاشْتو / بيليستو»، فثبّتوه اسماً رسمياً للأرض في النقوش الملكية.",
    accentColor: "#E8BE68",
  },
  {
    id: "peleshet-iron",
    order: 5,
    periodEn: "c. 1000–500 BCE",
    periodAr: "نحو 1000–500 ق.م",
    civilizationEn: "Iron Age Levantine & Biblical Hebrew",
    civilizationAr: "الشرق الأدنى في العصر الحديدي",
    nameNative: "פְּלֶשֶׁת",
    transliteration: "Peleshet / Pəlešeṯ",
    nameAr: "بَلَشِت",
    eraGroup: "bronze-iron",
    artifactEn: "Iron Age Levantine texts & coastal Pentapolis archaeological strata",
    artifactAr: "نصوص العصر الحديدي وطبقات مدن الساحل الخمس الأثرية",
    scopeEn: "The fertile southern coastal belt anchored by the five sister cities: Gaza, Ashkelon, Ashdod, Ekron, and Gath.",
    scopeAr: "الحزام الساحلي الجنوبي الخصب المرتكز على المدن الخمس: غزة وعسقلان وأسدود وعقرون وغت.",
    etymologyNoteEn:
      "Preserves the same triliteral Semitic root P-L-Š-T witnessed in Egyptian and Assyrian archives, reflecting continuous regional usage across more than half a millennium.",
    etymologyNoteAr:
      "يحفظ الجذر السامي ذاته (ف-ل-ش-ت) الموثّق في السجلات المصرية والآشورية، مما يبرز تواصل الاستخدام عبر أكثر من خمسة قرون.",
    accentColor: "#D98C5F",
  },
  {
    id: "palaistine-greek",
    order: 6,
    periodEn: "c. 450 BCE–100 CE",
    periodAr: "نحو 450 ق.م–100 م",
    civilizationEn: "Classical Greeks & Hellenistic Authors",
    civilizationAr: "اليونان الكلاسيكية والعالم الهلنستي",
    nameNative: "Παλαιστίνη",
    transliteration: "Palaistinē (Syriē hē Palaistinē)",
    nameAr: "بالايستينِه (سوريا الفلسطينية)",
    eraGroup: "classical-byzantine",
    artifactEn: "Herodotus Histories, Aristotle Meteorology, Philo, Josephus, Pausanias",
    artifactAr: "تواريخ هيرودوت، والآثار العلوية لأرسطو، وفيلون، ويوسيفوس، وباوسانياس",
    scopeEn: "Expands dramatically beyond the coast to encompass the entire southern Levant from Phoenicia to Egypt and inland to the Dead Sea.",
    scopeAr: "يتوسع الاسم ليشمل بلاد الشام الجنوبية كاملة من فينيقيا إلى مصر ومن الساحل حتى البحر الميت.",
    etymologyNoteEn:
      "Greek writers adapted 'Palashtu/Peleshet' into 'Palaistinē' (and Latinized it as 'Palaestina'). Aristotle's 'lake in Palestine' (Dead Sea) proves the name covered inland highlands as well as the coast by the 4th century BCE.",
    etymologyNoteAr:
      "حوّل المؤرخون اليونان «بالاشْتو / بلشت» إلى «بالايستينه»، وتبعه اللاتين بلفظ «Palaestina»؛ ويثبت وصف أرسطو للبحر الميت بأنه «بحيرة في فلسطين» شمول الاسم للداخل الجبلي.",
    accentColor: "#8AB070",
  },
  {
    id: "syria-palaestina-roman",
    order: 7,
    periodEn: "135–390 CE",
    periodAr: "135–390 م",
    civilizationEn: "Roman Empire",
    civilizationAr: "الإمبراطورية الرومانية",
    nameNative: "SYRIA PALAESTINA",
    transliteration: "Syria Palaestina",
    nameAr: "سوريا فلسطين الرومانية",
    eraGroup: "classical-byzantine",
    artifactEn: "Imperial milestones, military diplomas, Roman coins & Ptolemy's Geographia",
    artifactAr: "أحجار الأميال الإمبراطورية، والعملات الرومانية، وجغرافيا بطليموس",
    scopeEn: "Official imperial province spanning Galilee, Samaria, Judea, and the southern coastal plain.",
    scopeAr: "ولاية إمبراطورية رسمية تشمل الجليل والسامرة وجنوب المرتفعات والسهل الساحلي.",
    etymologyNoteEn:
      "Formalized by Emperor Hadrian as an official Roman provincial title—drawing directly upon the long-established Greek/Latin geographical name 'Palaestina' already attested in Herodotus, Ovid, Pomponius Mela, and Pliny.",
    etymologyNoteAr:
      "رسّم الإمبراطور هادريان الاسم بوصفه ولاية رومانية مستنداً إلى التسمية الجغرافية اليونانية اللاتينية المتداولة منذ قرون لدى هيرودوت وأوفيد وبومبونيوس ميلا وبلينيوس.",
    accentColor: "#C85A53",
  },
  {
    id: "byzantine-palaestina-123",
    order: 8,
    periodEn: "c. 390–636 CE",
    periodAr: "نحو 390–636 م",
    civilizationEn: "Byzantine (Eastern Roman) Empire",
    civilizationAr: "الإمبراطورية البيزنطية",
    nameNative: "Παλαιστίνη Αʹ, Βʹ, Γʹ",
    transliteration: "Palaestina Prima, Secunda & Tertia",
    nameAr: "فلسطين الأولى والثانية والثالثة",
    eraGroup: "classical-byzantine",
    artifactEn: "Madaba Mosaic Map (c. 560 CE), Eusebius Onomasticon, Notitia Dignitatum",
    artifactAr: "خريطة فسيفساء مادبا، ومعجم أوسابيوس، وسجل المناصب الإمبراطورية",
    scopeEn: "Tripartite administrative system: Prima (Caesarea), Secunda (Beisan/Scythopolis), and Tertia (Naqab, Sinai & Petra).",
    scopeAr: "ثلاث ولايات متجاورة: الأولى (عاصمتها قيسارية)، الثانية (بيسان)، الثالثة (النقب وسيناء والبتراء).",
    etymologyNoteEn:
      "Under Byzantium, 'Palestine' achieved its broadest formal administrative reach in antiquity, celebrated in exquisite mosaic pavements, churches, synagogues, and pilgrimage guides.",
    etymologyNoteAr:
      "بلغ اسم فلسطين في العصر البيزنطي أوسع امتداد إداري رسمي له في العصور القديمة، وتجلّى في الفسيفساء والكنائس وأدلة الحج.",
    accentColor: "#9AB87A",
  },
  {
    id: "jund-filastin",
    order: 9,
    periodEn: "636–1099 CE",
    periodAr: "636–1099 م",
    civilizationEn: "Early Islamic Caliphates (Rashidun, Umayyad, Abbasid, Fatimid)",
    civilizationAr: "الخلافة الإسلامية (الراشدة والأموية والعباسية والفاطمية)",
    nameNative: "جُنْد فِلَسْطِين",
    transliteration: "Jund Filastin",
    nameAr: "جُند فلسطين",
    eraGroup: "islamic-medieval",
    artifactEn: "Umayyad silver/bronze coins ('Filastin'), al-Baladhuri, al-Muqaddasi (985 CE)",
    artifactAr: "المسكوكات الأموية المضروبة باسم «فلسطين»، وكتب البلاذري والمقدسي (985 م)",
    scopeEn: "Central military-administrative district of Bilad al-Sham; capital at Lydda, then newly built Ar-Ramla (c. 715 CE), encompassing Jerusalem, Gaza, Hebron, Nablus, and Jaffa.",
    scopeAr: "أحد أجناد بلاد الشام الرئيسية؛ عاصمته اللد ثم الرملة (نحو 715 م)، ويضم القدس وغزة والخليل ونابلس ويافا.",
    etymologyNoteEn:
      "Arabic directly adapted Byzantine 'Palaestina' into 'Filastin' (since classical Arabic has no /p/ phoneme, rendering it as /f/). Umayyad coins struck in Palestine openly bore the mint mark 'فلسطين'.",
    etymologyNoteAr:
      "عرّب المسلمون لفظ «Palaestina» مباشرةً إلى «فِلَسْطِين» (لخلو العربية الفصحى من حرف P)، وضُربت النقود الأموية حاملةً اسم «فلسطين».",
    accentColor: "#E8BE68",
  },
  {
    id: "medieval-filastin-terra-sancta",
    order: 10,
    periodEn: "1099–1516 CE",
    periodAr: "1099–1516 م",
    civilizationEn: "Ayyubid/Mamluk Geographers & European Chroniclers",
    civilizationAr: "الجغرافيون الأيوبيون والمماليك وكتّاب أوروبا",
    nameNative: "فِلَسْطِين · TERRA SANCTA",
    transliteration: "Filastin / Palaestina / Terra Sancta",
    nameAr: "فلسطين / الأرض المقدسة",
    eraGroup: "islamic-medieval",
    artifactEn: "Yaqut al-Hamawi (1228), Mujir al-Din (1496), Vesconte & Sanudo Atlas (1321)",
    artifactAr: "معجم البلدان لياقوت (1228)، والأنس الجليل (1496)، وخرائط أوروبا الوسيطة",
    scopeEn: "Continuous regional name preserved across Arabic geographical dictionaries, Mamluk endowments, and European Renaissance maps.",
    scopeAr: "تسمية إقليمية متصلة حفظتها المعاجم الجغرافية العربية والأوقاف المملوكية وخرائط النهضة الأوروبية.",
    etymologyNoteEn:
      "While European pilgrims frequently paired 'Terra Sancta' with 'Palaestina', Arabic historians like Yaqut and Mujir al-Din consistently wrote of 'Ard Filastin'—the land of Palestine.",
    etymologyNoteAr:
      "بينما جمع الرحّالة الأوروبيون بين «الأرض المقدسة» و«فلسطين»، داوم المؤرخون العرب أمثال ياقوت ومجير الدين على ذكر «أرض فلسطين».",
    accentColor: "#D4A459",
  },
  {
    id: "ottoman-arz-filistin",
    order: 11,
    periodEn: "1516–1917 CE",
    periodAr: "1516–1917 م",
    civilizationEn: "Ottoman Empire & Arabic Press Nahda",
    civilizationAr: "العصر العثماني ونهضة الصحافة العربية",
    nameNative: "أرض فلسطين · متصرفية القدس",
    transliteration: "Arz-ı Filistin / Mutasarrifate of Jerusalem",
    nameAr: "أرض فلسطين (متصرفية القدس)",
    eraGroup: "ottoman-modern",
    artifactEn: "Ottoman court records, Yusuf Diya al-Khalidi, Filastin newspaper (Jaffa, 1911)",
    artifactAr: "سجلات المحاكم الشرعية، ورسائل الخالدي، وصحيفة «فلسطين» اليافاوية (1911)",
    scopeEn: "Informally referenced as 'Filistin / Arz-ı Filistin' across Ottoman decrees, maps, and 19th–20th-century Arabic newspapers.",
    scopeAr: "اسم متداول في الوثائق والخرائط العثمانية والصحافة العربية في القرنين التاسع عشر والعشرين.",
    etymologyNoteEn:
      "By 1911, Issa al-Issa and Yusuf al-Issa founded the iconic Jaffa newspaper 'Filastin' (Palestine), crystallizing modern Palestinian civic and literary identity in print.",
    etymologyNoteAr:
      "في عام 1911 أسس عيسى العيسى ويوسف العيسى جريدة «فلسطين» في يافا، فبلورت الهوية الثقافية والمدنية الفلسطينية الحديثة في الصحافة والأدب.",
    accentColor: "#A8564B",
  },
  {
    id: "modern-palestine",
    order: 12,
    periodEn: "1920–Present",
    periodAr: "1920–الحاضر",
    civilizationEn: "Mandatory & Modern International Era",
    civilizationAr: "فترة الانتداب والعصر الحديث",
    nameNative: "فِلَسْطِين · Palestine",
    transliteration: "Filastin / State of Palestine",
    nameAr: "فلسطين / دولة فلسطين",
    eraGroup: "ottoman-modern",
    artifactEn: "Palestine Pound (1927), passports, Survey of Palestine maps, UN recognition",
    artifactAr: "الجنيه الفلسطيني (1927)، وجوازات السفر، وخرائط المساحة، والاعتراف الدولي",
    scopeEn: "Internationally recognized name of the Palestinian homeland, people, heritage, and State of Palestine.",
    scopeAr: "الاسم الدولي الرسمي للوطن الفلسطيني وشعبه وتراثه ودولة فلسطين.",
    etymologyNoteEn:
      "Over 3,200 years of unbroken phonetic continuity—from Ramesses III's hieroglyphic 'P-r-s-t' in 1177 BCE to modern 'Palestine / فِلَسْطِين'—making it one of the most continuously attested geographical names in human history.",
    etymologyNoteAr:
      "أكثر من 3,200 عام من التواصل الصوتي المتصل—من «P-r-s-t» على جدران مدينة هابو عام 1177 ق.م حتى «فِلَسْطِين / Palestine» اليوم—مما يجعله من أعرق أسماء البلدان توثيقاً في تاريخ البشرية.",
    accentColor: "#F05662",
  },
];
