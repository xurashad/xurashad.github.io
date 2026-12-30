export type BookCategory = "old-books" | "novels" | "poetry" | "history-memoirs";

export interface BookResourceEntry {
  id: string;
  titleEn: string;
  titleAr: string;
  authorEn: string;
  authorAr: string;
  year: string;
  category: BookCategory;
  languageNoteEn: string;
  languageNoteAr: string;
  summaryEn: string;
  summaryAr: string;
  tags: string[];
  accentColor: string;
  localPdfUrl?: string;
  localPdfPages?: number;
  localPdfSize?: string;
  featured?: boolean;
}

export interface PdfChapterJump {
  page: number;
  labelEn: string;
  labelAr: string;
}

export interface ManuscriptExcerpt {
  id: string;
  tabEn: string;
  tabAr: string;
  pageRef: number;
  titleEn: string;
  titleAr: string;
  textAr: string;
  textEn: string;
  noteEn: string;
  noteAr: string;
}

export const MUQADDASI_PDF_META = {
  pdfUrl: "/documents/ahsan-al-taqasim-al-muqaddasi.pdf",
  downloadFilename: "Ahsan-al-Taqasim-fi-Marifat-al-Aqalim-al-Muqaddasi.pdf",
  fileSizeLabel: "6.2 MB",
  pageCount: 358,
  titleEn: "The Best Divisions for Knowledge of the Regions",
  titleAr: "أحسن التقاسيم في معرفة الأقاليم",
  authorEn: "Shams al-Din Abu Abdallah Muhammad ibn Ahmad al-Muqaddasi",
  authorAr: "شمس الدين أبو عبد الله محمد بن أحمد بن أبي بكر المقدسي البشّاري",
  composedYear: "985 CE (375 AH)",
  editionEn: "Dar al-Kotob al-Ilmiyah, Beirut · 1st ed. 2003 (1424 AH) · Edited by Muhammad Amin al-Dannawi",
  editionAr: "دار الكتب العلمية، بيروت · الطبعة الأولى 2003 م (1424 هـ) · علّق عليه محمد أمين الضناوي",
  isbn: "2-7451-3733-6",
};

export const MUQADDASI_CHAPTER_JUMPS: PdfChapterJump[] = [
  { page: 1, labelEn: "Title Page", labelAr: "الغلاف" },
  { page: 5, labelEn: "Author Bio", labelAr: "ترجمة المؤلف" },
  { page: 135, labelEn: "Al-Sham Province", labelAr: "إقليم الشام" },
  { page: 143, labelEn: "Ar-Ramla (Capital)", labelAr: "الرملة قصبة فلسطين" },
  { page: 144, labelEn: "Bayt al-Maqdis", labelAr: "بيت المقدس" },
  { page: 146, labelEn: "Al-Aqsa & Dome", labelAr: "المسجد الأقصى وقبة الصخرة" },
  { page: 148, labelEn: "Bethlehem & Hebron", labelAr: "بيت لحم وحبرى (الخليل)" },
  { page: 149, labelEn: "Gaza, Jaffa & Nablus", labelAr: "غزة ويافا ونابلس" },
  { page: 152, labelEn: "Trade & Customs", labelAr: "جمل شؤون الإقليم" },
  { page: 357, labelEn: "Index", labelAr: "فهرس المحتويات" },
];

export const MUQADDASI_EXCERPTS: ManuscriptExcerpt[] = [
  {
    id: "ramla",
    tabEn: "Ar-Ramla (p. 143)",
    tabAr: "الرملة (ص 143)",
    pageRef: 143,
    titleEn: "Ar-Ramla, Capital of Palestine",
    titleAr: "الرَّمْلَةُ قصبةُ فلسطين",
    textAr:
      "الرَّمْلَةُ قصبةُ فلسطين بهيّة حسنة البناء خفيفة الماء مريّة واسعة الفواكه، جامعة الأضداد بين رساتيق جليلة ومدن سريّة ومشاهد فاضلة وقرى نفيسة، والتجارة بها مفيدة والمعايش حسنة، ليس في الإسلام أبهى من جامعها ولا أحسن وأطيب من حوّاريها ولا أبرك من كورتها ولا ألذّ من فواكهها.",
    textEn:
      "Ar-Ramla is the capital of Palestine—radiant, finely built, with light wholesome water and abundant fruit. It brings together noble districts, distinguished towns, revered shrines, and fine villages. Trade there flourishes and life is pleasant; in all Islam there is no mosque more splendid than its White Mosque, no bread sweeter, no province more blessed, and no fruit more delicious.",
    noteEn: "Verbatim excerpt from page 143 of the hosted Dar al-Kotob al-Ilmiyah edition.",
    noteAr: "نص موثّق من الصفحة 143 في نسخة الكتاب المرفقة داخل التطبيق.",
  },
  {
    id: "jerusalem",
    tabEn: "Jerusalem (p. 145)",
    tabAr: "بيت المقدس (ص 145)",
    pageRef: 145,
    titleEn: "Al-Muqaddasi Defends Jerusalem in Basra",
    titleAr: "مفاخرة المقدسي ببيت المقدس في مجلس البصرة",
    textAr:
      "وكنتُ يوماً في مجلس القاضي المختار أبي يحيى بن بهرام بالبصرة فجرى ذكر مصر إلى أن سُئلتُ: أيّ بلد أجلّ؟ قلتُ: بلدنا، قيل: فأيّها أطيب؟ قلتُ: بلدنا، قيل: فأيّها أفضل؟ قلتُ: بلدنا، قيل: فأيّها أحسن؟ قلتُ: بلدنا، قيل: فأيّها أكثر خيرات؟ قلتُ: بلدنا... أمّا قولي أجلّ، فلأنّها بلدة جمعت الدنيا والآخرة... وأمّا طيب الهواء فإنّه لا سمّ لبردها ولا أذى لحرّها.",
    textEn:
      "One day in the assembly of Judge Abu Yahya in Basra, I was asked: Which city is most exalted? I answered: Our city (Jerusalem). Which is most pleasant? Our city. Which is best? Our city. Which is loveliest? Our city. Which abounds most in good things? Our city... Because it unites this world and the hereafter, and its air has neither sting in its cold nor harm in its heat.",
    noteEn: "From page 145 of the hosted PDF—a famous medieval expression of Palestinian civic pride.",
    noteAr: "من الصفحة 145 في الكتاب—شهادة حية على اعتزاز المقدسي بوطنه ومدينته قبل ألف عام.",
  },
  {
    id: "aqsa",
    tabEn: "Al-Aqsa & Dome (p. 146)",
    tabAr: "المسجد الأقصى (ص 146)",
    pageRef: 146,
    titleEn: "Al-Aqsa Mosque & the Dome of the Rock",
    titleAr: "وصف المسجد الأقصى وقبّة الصخرة",
    textAr:
      "وأمّا المسجد الأقصى فهو على قرنة البلد الشرقي نحو القبلة... وعلى وسط المغطّى جمل عظيم خلف قبّة حسنة والسقوف كلّها إلّا المؤخّر ملبسة بشقاق الرصاص والمؤخّر مرصوف بالفسيفساء الكبار، والصحن كلّه مبلّط وسطه دكّة مثل مسجد يثرب... وفوق القبّة منطقة متعالية في الهواء فيها طيقان كبار... والقبّة على عظمها ملبسة بالصفر المذهب.",
    textEn:
      "Al-Aqsa Mosque stands at the southeastern corner of the city... Above the covered hall rises a majestic dome gleaming with lead sheeting and rich mosaics. Its vast stone courtyard supports an elevated terrace, while the octagonal Dome of the Rock—crowned in gilded brass—rises above the skyline so dazzlingly that I have never seen nor heard of anything in the East to rival it.",
    noteEn: "Architectural eyewitness account from pages 146–147 of the hosted PDF.",
    noteAr: "وصف معماري ميداني دقيق من الصفحتين 146–147 في الكتاب.",
  },
  {
    id: "coastal-cities",
    tabEn: "Gaza, Jaffa & Nablus (p. 149)",
    tabAr: "غزة ويافا ونابلس (ص 149)",
    pageRef: 149,
    titleEn: "Gaza, Jaffa, Caesarea & Nablus",
    titleAr: "غزّة ويافا وقيسارية ونابلس",
    textAr:
      "غزّة كبيرة على جادّة مصر وطرف البادية وقرب البحر بها جامع حسن وفيها أثر عمر بن الخطّاب ومولد الشافعيّ... ويافا على البحر صغيرة إلّا أنّها خزانة فلسطين وفرضة الرملة... ونابلس في الجبال كثيرة الزيتون يسمّونها دمشق الصغرى وهي في وادٍ قد ضغطها جبلان سوقها من الباب إلى الباب.",
    textEn:
      "Gaza is a great city on the road to Egypt near the sea, with a fine mosque and birthplace of Imam al-Shafi'i... Jaffa is small on the sea, yet it is the treasury of Palestine and the port of Ar-Ramla... Nablus lies in the olive-clad mountains; they call it 'Little Damascus,' set in a valley pressed between two hills, its covered market running from gate to gate.",
    noteEn: "Verbatim portrait of Palestine's coastal and highland cities from page 149.",
    noteAr: "صورة حية لمدن الساحل والجبل في فلسطين من الصفحة 149.",
  },
];

export const BOOKS_LIBRARY: BookResourceEntry[] = [
  // === OLD & CLASSICAL BOOKS (8) ===
  {
    id: "book-ahsan-al-taqasim",
    titleEn: "Ahsan al-Taqasim fi Ma'rifat al-Aqalim (The Best Divisions)",
    titleAr: "أحسن التقاسيم في معرفة الأقاليم",
    authorEn: "Shams al-Din al-Muqaddasi",
    authorAr: "شمس الدين المقدسي البشّاري",
    year: "985 CE",
    category: "old-books",
    languageNoteEn: "Arabic (Full PDF Hosted)",
    languageNoteAr: "العربية (نسخة PDF كاملة)",
    summaryEn:
      "The crown jewel of medieval Islamic field geography, authored by a native son of Jerusalem. Features the fullest surviving 10th-century portrait of Palestine—Ar-Ramla, Jerusalem, Hebron, Bethlehem, Gaza, Jaffa, Caesarea, Nablus, and Acre.",
    summaryAr:
      "جوهرة الجغرافيا الميدانية الإسلامية وأدقها، ألّفها ابن القدس، وتضم أوسع لوحة موثقة لفلسطين في القرن العاشر الميلادي: الرملة، والقدس، والخليل، وبيت لحم، وغزة، ويافا، وقيسارية، ونابلس، وعكا.",
    tags: ["Classical Geography", "Hosted PDF", "Primary Source"],
    accentColor: "#E8BE68",
    localPdfUrl: MUQADDASI_PDF_META.pdfUrl,
    localPdfPages: MUQADDASI_PDF_META.pageCount,
    localPdfSize: MUQADDASI_PDF_META.fileSizeLabel,
    featured: true,
  },
  {
    id: "book-futuh-al-buldan",
    titleEn: "Futuh al-Buldan (The Origins of the Islamic State)",
    titleAr: "فتوح البلدان",
    authorEn: "Ahmad ibn Yahya al-Baladhuri",
    authorAr: "أحمد بن يحيى البلاذري",
    year: "869 CE",
    category: "old-books",
    languageNoteEn: "Classical Arabic",
    languageNoteAr: "العربية التراثية",
    summaryEn:
      "Indispensable early chronicle documenting the administrative geography of Jund Filastin, the founding of Ar-Ramla, and the peaceful treaties of Jerusalem and coastal towns.",
    summaryAr:
      "مصدر تاريخي أصيل يوثق التقسيم الإداري لجند فلسطين وتمصير الرملة وعهد القدس والمدن الساحلية.",
    tags: ["Early Chronicle", "Jund Filastin"],
    accentColor: "#C89B54",
  },
  {
    id: "book-safarnama",
    titleEn: "Safarnama (Book of Travels)",
    titleAr: "سفرنامه (رحلة ناصر خسرو)",
    authorEn: "Nasir Khusraw",
    authorAr: "ناصر خسرو",
    year: "1047 CE",
    category: "old-books",
    languageNoteEn: "Persian / Arabic / English",
    languageNoteAr: "الفارسية / العربية / الإنجليزية",
    summaryEn:
      "Vivid 11th-century travelogue recording Acre's stone sea-wall, Ar-Ramla's marble plazas, Jerusalem's olive oil endowments, and Hebron's famous hospitality.",
    summaryAr:
      "رحلة بليغة من القرن الحادي عشر تصف سور عكا البحري ورخام الرملة وأوقاف زيتون القدس وضيافة الخليل.",
    tags: ["Travelogue", "Eyewitness"],
    accentColor: "#A68452",
  },
  {
    id: "book-nuzhat-al-mushtaq",
    titleEn: "Nuzhat al-Mushtaq (Book of Roger)",
    titleAr: "نزهة المشتاق في اختراق الآفاق",
    authorEn: "Muhammad al-Idrisi",
    authorAr: "أبو عبد الله الإدريسي",
    year: "1154 CE",
    category: "old-books",
    languageNoteEn: "Classical Arabic",
    languageNoteAr: "العربية التراثية",
    summaryEn:
      "Monumental medieval atlas and geographic commentary compiled in Palermo, mapping and describing the roads, ports, and villages of Filastin with extraordinary care.",
    summaryAr:
      "أطلس جغرافي عظيم يرسم ويصف طرق فلسطين وموانئها وقراها بدقة لافتة ضمن خرائط العالم المعروفة.",
    tags: ["Atlas", "Medieval Geography"],
    accentColor: "#9AB87A",
  },
  {
    id: "book-mujam-al-buldan",
    titleEn: "Mu'jam al-Buldan (Dictionary of Countries)",
    titleAr: "معجم البلدان",
    authorEn: "Yaqut al-Hamawi",
    authorAr: "ياقوت الحموي",
    year: "1228 CE",
    category: "old-books",
    languageNoteEn: "Classical Arabic",
    languageNoteAr: "العربية التراثية",
    summaryEn:
      "Encyclopedic geographical dictionary preserving exhaustive entries for Filastin and hundreds of Palestinian towns, villages, rivers, and poets.",
    summaryAr:
      "الموسوعة الجغرافية الجامعة التي حفظت مادة وافية عن فلسطين ومئات قراها ومدنها وأدبائها.",
    tags: ["Encyclopedia", "Gazetteer"],
    accentColor: "#D4A459",
  },
  {
    id: "book-rihla-ibn-battuta",
    titleEn: "Tuhfat al-Nuzzar (The Rihla)",
    titleAr: "تحفة النظّار في غرائب الأمصار (رحلة ابن بطوطة)",
    authorEn: "Ibn Battuta",
    authorAr: "ابن بطوطة",
    year: "1355 CE",
    category: "old-books",
    languageNoteEn: "Classical Arabic",
    languageNoteAr: "العربية التراثية",
    summaryEn:
      "Chapters on his 1326 journey through Gaza, Hebron, Bethlehem, Jerusalem, Ascalon, Nablus, Acre, and Safad, highlighting orchards, scholars, and shrines.",
    summaryAr:
      "فصول رحلته عام 1326 عبر غزة والخليل وبيت لحم والقدس وعسقلان ونابلس وعكا وصفد وبساتينها وعلمائها.",
    tags: ["Travelogue", "14th Century"],
    accentColor: "#B38A58",
  },
  {
    id: "book-al-uns-al-jalil",
    titleEn: "Al-Uns al-Jalil bi-Tarikh al-Quds wal-Khalil",
    titleAr: "الأنس الجليل بتاريخ القدس والخليل",
    authorEn: "Mujir al-Din al-Ulaymi",
    authorAr: "مجير الدين العليمي",
    year: "1496 CE",
    category: "old-books",
    languageNoteEn: "Classical Arabic",
    languageNoteAr: "العربية التراثية",
    summaryEn:
      "Unrivaled chronicle of Mamluk-era Jerusalem, Hebron, and Filastin—cataloguing every gate, madrasa, fountain, quarter, and notable family.",
    summaryAr:
      "أشمل تاريخ مملوكي لمدينة القدس والخليل وديار فلسطين، يوثق الأبواب والمدارس والسبل والحارات والأعيان.",
    tags: ["Mamluk History", "Jerusalem"],
    accentColor: "#C85A53",
  },
  {
    id: "book-biladuna-filastin",
    titleEn: "Biladuna Filastin (Our Country Palestine, 11 vols.)",
    titleAr: "بلادنا فلسطين (11 جزءاً)",
    authorEn: "Mustafa Murad al-Dabbagh",
    authorAr: "مصطفى مراد الدباغ",
    year: "1965–1976",
    category: "old-books",
    languageNoteEn: "Arabic Encyclopedia",
    languageNoteAr: "موسوعة عربية",
    summaryEn:
      "Modern continuation of the classical geographic tradition—an encyclopedic 11-volume survey recording every historic district, city, village, and heritage site of Palestine.",
    summaryAr:
      "امتداد حديث لمدرسة الجغرافيا التراثية؛ موسوعة شاملة من 11 جزءاً توثق كل قضاء ومدينة وقرية ومعلم في فلسطين.",
    tags: ["Encyclopedia", "Village Archive"],
    accentColor: "#8AB070",
  },

  // === NOVELS & FICTION (8) ===
  {
    id: "book-men-in-the-sun",
    titleEn: "Men in the Sun",
    titleAr: "رجال في الشمس",
    authorEn: "Ghassan Kanafani",
    authorAr: "غسان كنفاني",
    year: "1963",
    category: "novels",
    languageNoteEn: "Arabic / English",
    languageNoteAr: "العربية / الإنجليزية",
    summaryEn:
      "Taut, devastating masterpiece following three displaced Palestinians across the scorching desert, culminating in one of world literature's most haunting endings.",
    summaryAr:
      "تحفة روائية مكثفة وموجعة تتتبع رحلة ثلاثة لاجئين فلسطينيين عبر الصحراء اللاهبة، وتُختتم بإحدى أشد النهايات حضوراً في الأدب العالمي.",
    tags: ["Modern Classic", "Exile"],
    accentColor: "#F05662",
  },
  {
    id: "book-returning-to-haifa",
    titleEn: "Returning to Haifa",
    titleAr: "عائد إلى حيفا",
    authorEn: "Ghassan Kanafani",
    authorAr: "غسان كنفاني",
    year: "1969",
    category: "novels",
    languageNoteEn: "Arabic / English",
    languageNoteAr: "العربية / الإنجليزية",
    summaryEn:
      "A couple returns to their former Haifa home after twenty years, igniting an unforgettable philosophical confrontation over memory, parenthood, and the meaning of homeland.",
    summaryAr:
      "يعود زوجان إلى بيتهما في حيفا بعد عشرين عاماً، فتندلع مواجهة إنسانية وفلسفية خالدة حول الذاكرة والأبوّة ومعنى الوطن.",
    tags: ["Modern Classic", "Identity"],
    accentColor: "#E8BE68",
  },
  {
    id: "book-pessoptimist",
    titleEn: "The Secret Life of Saeed: The Pessoptimist",
    titleAr: "الوقائع الغريبة في اختفاء سعيد أبي النحس المتشائل",
    authorEn: "Emile Habibi",
    authorAr: "إميل حبيبي",
    year: "1974",
    category: "novels",
    languageNoteEn: "Arabic / English",
    languageNoteAr: "العربية / الإنجليزية",
    summaryEn:
      "Razor-sharp, hilarious, and heartbreaking satire blending Voltaire's Candide with classical Arabic maqama to portray Palestinian life in Haifa and the Galilee.",
    summaryAr:
      "رواية ساخرة مبكية تمزج تقنية المقامة العربية بسخرية لاذعة لتصوير مفارقات الحياة الفلسطينية في حيفا والجليل.",
    tags: ["Satire", "Classic"],
    accentColor: "#7F9B82",
  },
  {
    id: "book-wild-thorns",
    titleEn: "Wild Thorns",
    titleAr: "الصبّار",
    authorEn: "Sahar Khalifeh",
    authorAr: "سحر خليفة",
    year: "1976",
    category: "novels",
    languageNoteEn: "Arabic / English",
    languageNoteAr: "العربية / الإنجليزية",
    summaryEn:
      "Groundbreaking realist novel set in Nablus examining survival, dignity, generational debate, and women's courage under military occupation.",
    summaryAr:
      "رواية واقعية رائدة تدور في نابلس، وتتناول لقمة العيش والكرامة والجدل بين الأجيال وشجاعة المرأة تحت الاحتلال.",
    tags: ["Realism", "Nablus"],
    accentColor: "#CF7B6F",
  },
  {
    id: "book-the-ship",
    titleEn: "The Ship",
    titleAr: "السفينة",
    authorEn: "Jabra Ibrahim Jabra",
    authorAr: "جبرا إبراهيم جبرا",
    year: "1970",
    category: "novels",
    languageNoteEn: "Arabic / English",
    languageNoteAr: "العربية / الإنجليزية",
    summaryEn:
      "Polyphonic Mediterranean cruise novel weaving exile, art, love, and longing for Jerusalem across multiple Arab intellectual voices.",
    summaryAr:
      "رواية متعددة الأصوات تجري على متن سفينة متوسطية، وتنسج المنفى والفن والحب والحنين إلى القدس ببراعة سردية.",
    tags: ["Modernist", "Jerusalem"],
    accentColor: "#89A3B2",
  },
  {
    id: "book-time-of-white-horses",
    titleEn: "Time of White Horses",
    titleAr: "زمن الخيول البيضاء",
    authorEn: "Ibrahim Nasrallah",
    authorAr: "إبراهيم نصر الله",
    year: "2007",
    category: "novels",
    languageNoteEn: "Arabic / English",
    languageNoteAr: "العربية / الإنجليزية",
    summaryEn:
      "Sweeping multigenerational epic chronicling three generations of a Palestinian village from late Ottoman times through the 1948 Nakba.",
    summaryAr:
      "ملحمة روائية كبرى تتتبع ثلاثة أجيال في قرية فلسطينية من أواخر العهد العثماني حتى نكبة 1948.",
    tags: ["Epic", "Village Life"],
    accentColor: "#C9A66B",
  },
  {
    id: "book-mornings-in-jenin",
    titleEn: "Mornings in Jenin",
    titleAr: "بينما ينام العالم (صباحات في جنين)",
    authorEn: "Susan Abulhawa",
    authorAr: "سوزان أبو الهوى",
    year: "2010",
    category: "novels",
    languageNoteEn: "English / Arabic",
    languageNoteAr: "الإنجليزية / العربية",
    summaryEn:
      "Internationally bestselling family saga spanning four generations from the pre-1948 village of Ein Hod through Jenin refugee camp and exile.",
    summaryAr:
      "رواية عائلية واسعة الانتشار تمتد عبر أربعة أجيال من قرية عين حوض قبل 1948 إلى مخيم جنين والشتات.",
    tags: ["Contemporary", "Family Saga"],
    accentColor: "#D97F8A",
  },
  {
    id: "book-minor-detail",
    titleEn: "Minor Detail",
    titleAr: "تفصيل ثانوي",
    authorEn: "Adania Shibli",
    authorAr: "عدنية شبلي",
    year: "2017",
    category: "novels",
    languageNoteEn: "Arabic / English",
    languageNoteAr: "العربية / الإنجليزية",
    summaryEn:
      "Austere, gripping dual-timeline novel investigating historical erasure, archives, and memory in the southern Naqab desert.",
    summaryAr:
      "رواية دقيقة ومكثفة بزمنين متوازيين تتقصّى المحو التاريخي والأرشيف والذاكرة في صحراء النقب.",
    tags: ["Contemporary", "Archive"],
    accentColor: "#A68452",
  },

  // === POETRY DIWANS (6) ===
  {
    id: "book-leaves-of-olives",
    titleEn: "Leaves of Olives",
    titleAr: "أوراق الزيتون",
    authorEn: "Mahmoud Darwish",
    authorAr: "محمود درويش",
    year: "1964",
    category: "poetry",
    languageNoteEn: "Arabic / English",
    languageNoteAr: "العربية / الإنجليزية",
    summaryEn:
      "Landmark early diwan containing 'Identity Card'—marking the arrival of a luminous new voice of dignity and resistance in modern Arabic poetry.",
    summaryAr:
      "الديوان المبكر الشهير الذي يضم قصيدة «بطاقة هوية»، وأعلن ميلاد صوت شعري فذّ للكرامة والمقاومة.",
    tags: ["Diwan", "Classic"],
    accentColor: "#8AB070",
  },
  {
    id: "book-why-leave-horse",
    titleEn: "Why Did You Leave the Horse Alone?",
    titleAr: "لماذا تركت الحصان وحيداً؟",
    authorEn: "Mahmoud Darwish",
    authorAr: "محمود درويش",
    year: "1995",
    category: "poetry",
    languageNoteEn: "Arabic / English",
    languageNoteAr: "العربية / الإنجليزية",
    summaryEn:
      "Intimate lyrical autobiography revisiting Al-Birwa, childhood wells, pomegranate trees, and the mythic memory of displacement.",
    summaryAr:
      "سيرة شعرية حميمة تستعيد البروة وآبار الطفولة وشجر الرمان وذاكرة الخروج الأول.",
    tags: ["Diwan", "Autobiographical"],
    accentColor: "#F05662",
  },
  {
    id: "book-mural",
    titleEn: "Mural (Jidariyya)",
    titleAr: "جدارية",
    authorEn: "Mahmoud Darwish",
    authorAr: "محمود درويش",
    year: "2000",
    category: "poetry",
    languageNoteEn: "Arabic / English",
    languageNoteAr: "العربية / الإنجليزية",
    summaryEn:
      "Tour-de-force long poem written after a brush with death, meditating on mortality, language, history, and the survival of the poem.",
    summaryAr:
      "ملحمة شعرية فلسفية كتبها درويش إثر تجربة الموت السريري، متأملاً الفناء واللغة والتاريخ وبقاء القصيدة.",
    tags: ["Long Poem", "Masterpiece"],
    accentColor: "#E8BE68",
  },
  {
    id: "book-diwan-ibrahim",
    titleEn: "Diwan Ibrahim Tuqan",
    titleAr: "ديوان إبراهيم طوقان",
    authorEn: "Ibrahim Tuqan",
    authorAr: "إبراهيم طوقان",
    year: "1955",
    category: "poetry",
    languageNoteEn: "Arabic",
    languageNoteAr: "العربية",
    summaryEn:
      "Collected verse of Palestine's pioneering 1930s patriot poet, featuring 'Mawtini' (My Homeland), 'The Red Tuesday,' and tender lyrical poems.",
    summaryAr:
      "المجموعة الكاملة لشاعر فلسطين الرائد، وتضم «موطني» و«الثلاثاء الحمراء» وقصائد وجدانية رفيعة.",
    tags: ["Diwan", "Foundational"],
    accentColor: "#D4A459",
  },
  {
    id: "book-gaza-writes-back",
    titleEn: "Gaza Writes Back & If I Must Die",
    titleAr: "غزة تردّ بالكتابة · إن كان لا بدّ لي أن أموت",
    authorEn: "Refaat Alareer (ed. & author)",
    authorAr: "رفعت العرعير (تحريراً وتأليفاً)",
    year: "2014 / 2024",
    category: "poetry",
    languageNoteEn: "English / Translated",
    languageNoteAr: "الإنجليزية / مترجم للعربية",
    summaryEn:
      "Alareer's luminous anthology of young Gazan storytellers paired with the posthumous collection of his poetry and essays preserving his fearless teaching legacy.",
    summaryAr:
      "أنطولوجيا الحكايات التي حرّرها رفعت العرعير لكتّاب غزة الشباب، مع مجموعته الشعرية والنثرية التي تخلّد صوته.",
    tags: ["Gaza", "Anthology", "Poetry"],
    accentColor: "#8AB070",
  },
  {
    id: "book-things-hidden-ear",
    titleEn: "Things You May Find Hidden in My Ear",
    titleAr: "أشياء قد تجدها مخبّأة في أذني",
    authorEn: "Mosab Abu Toha",
    authorAr: "مصعب أبو توهة",
    year: "2022",
    category: "poetry",
    languageNoteEn: "English / Arabic",
    languageNoteAr: "الإنجليزية / العربية",
    summaryEn:
      "American Book Award-winning debut weaving tender portraits of Gaza's strawberries, libraries, sea, and families into luminous contemporary verse.",
    summaryAr:
      "ديوان حائز على جائزة الكتاب الأمريكي ينسج صور بحر غزة ومكتباتها وعائلاتها بلغة شعرية معاصرة شفافة.",
    tags: ["Contemporary", "Gaza"],
    accentColor: "#7FA69A",
  },

  // === HISTORY, MEMOIRS & ESSAYS (6) ===
  {
    id: "book-question-of-palestine",
    titleEn: "The Question of Palestine",
    titleAr: "مسألة فلسطين",
    authorEn: "Edward Said",
    authorAr: "إدوارد سعيد",
    year: "1979",
    category: "history-memoirs",
    languageNoteEn: "English / Arabic",
    languageNoteAr: "الإنجليزية / العربية",
    summaryEn:
      "Seminal modern political and cultural introduction presenting the Palestinian historical experience directly to international readers with clarity and moral rigor.",
    summaryAr:
      "العمل التأسيسي الأبرز في تقديم التجربة والتاريخ الفلسطيني للقارئ العالمي بوضوح فكري وصرامة أخلاقية.",
    tags: ["Essays", "History"],
    accentColor: "#B38A58",
  },
  {
    id: "book-out-of-place",
    titleEn: "Out of Place: A Memoir",
    titleAr: "خارج المكان",
    authorEn: "Edward Said",
    authorAr: "إدوارد سعيد",
    year: "1999",
    category: "history-memoirs",
    languageNoteEn: "English / Arabic",
    languageNoteAr: "الإنجليزية / العربية",
    summaryEn:
      "Richly textured childhood memoir set across pre-1948 Jerusalem, Cairo, and Lebanon—an unforgettable portrait of cosmopolitan Levantine life and exile.",
    summaryAr:
      "مذكرات طفولة آسرة بين القدس قبل 1948 والقاهرة ولبنان، ترسم لوحة حيّة للثقافة المشرقية والمنفى.",
    tags: ["Memoir", "Jerusalem"],
    accentColor: "#C89B54",
  },
  {
    id: "book-i-saw-ramallah",
    titleEn: "I Saw Ramallah",
    titleAr: "رأيت رام الله",
    authorEn: "Mourid Barghouti",
    authorAr: "مريد البرغوثي",
    year: "1997",
    category: "history-memoirs",
    languageNoteEn: "Arabic / English",
    languageNoteAr: "العربية / الإنجليزية",
    summaryEn:
      "Poetic, deeply moving memoir chronicling the author's return across the Jordan River to Deir Ghassaneh and Ramallah after three decades of exile.",
    summaryAr:
      "سيرة شاعرية عميقة توثق لحظة العودة عبر الجسر إلى دير غسانة ورام الله بعد ثلاثين عاماً من الغربة.",
    tags: ["Memoir", "Return"],
    accentColor: "#C9A66B",
  },
  {
    id: "book-all-that-remains",
    titleEn: "All That Remains",
    titleAr: "كي لا ننسى",
    authorEn: "Walid Khalidi (ed.)",
    authorAr: "وليد الخالدي",
    year: "1992",
    category: "history-memoirs",
    languageNoteEn: "English / Arabic",
    languageNoteAr: "الإنجليزية / العربية",
    summaryEn:
      "Monumental reference atlas documenting the geography, architecture, schools, mosques, and demographics of over 400 depopulated Palestinian villages of 1948.",
    summaryAr:
      "مرجع موسوعي فريد يوثق الجغرافيا والعمران والمدارس والمساجد والسكان لأكثر من 400 قرية فلسطينية هُجّرت عام 1948.",
    tags: ["Reference", "1948 Archive"],
    accentColor: "#A8202A",
  },
  {
    id: "book-hundred-years-war",
    titleEn: "The Hundred Years' War on Palestine",
    titleAr: "حرب المائة عام على فلسطين",
    authorEn: "Rashid Khalidi",
    authorAr: "رشيد الخالدي",
    year: "2020",
    category: "history-memoirs",
    languageNoteEn: "English / Arabic",
    languageNoteAr: "الإنجليزية / العربية",
    summaryEn:
      "Acclaimed modern history intertwining archival scholarship and family memory from 1917 through the contemporary era.",
    summaryAr:
      "قراءة تاريخية معاصرة تجمع بين الوثيقة الأرشيفية وذاكرة العائلة من عام 1917 حتى الزمن الراهن.",
    tags: ["Modern History", "Scholarship"],
    accentColor: "#C85A53",
  },
  {
    id: "book-four-thousand-year-history",
    titleEn: "Palestine: A Four Thousand Year History",
    titleAr: "فلسطين: تاريخ أربعة آلاف عام",
    authorEn: "Nur Masalha",
    authorAr: "نور مصالحة",
    year: "2018",
    category: "history-memoirs",
    languageNoteEn: "English / Arabic",
    languageNoteAr: "الإنجليزية / العربية",
    summaryEn:
      "Comprehensive historical study tracing the continuous name, geography, literature, and indigenous heritage of Palestine from the Bronze Age to the present.",
    summaryAr:
      "دراسة تاريخية شاملة تتبع تواصل اسم فلسطين وجغرافيتها وأدبها وتراثها من العصر البرونزي حتى اليوم.",
    tags: ["Deep History", "Toponymy"],
    accentColor: "#8AB070",
  },
];
