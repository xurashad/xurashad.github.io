export type AncientEraId =
  | "bronze-iron"
  | "classical"
  | "byzantine"
  | "islamic"
  | "early-modern";

export type DocumentMedium =
  | "Stone Inscription"
  | "Papyrus Scroll"
  | "Cuneiform"
  | "Classical Manuscript"
  | "Arabic Geography"
  | "Early Print";

export type EvidenceProvenance =
  | "direct-plate"
  | "manuscript-witness"
  | "contemporary-witness";

export interface VerificationLink {
  labelEn: string;
  labelAr: string;
  url: string;
}

export interface AncientMentionEntry {
  id: string;
  yearSort: number;
  dateLabelEn: string;
  dateLabelAr: string;
  authorEn: string;
  authorAr: string;
  workEn: string;
  workAr: string;
  citation: string;
  era: AncientEraId;
  medium: DocumentMedium;
  civilizationEn: string;
  civilizationAr: string;
  originalTerm: string;
  originalScriptLabel: string;
  excerptEn: string;
  excerptAr: string;
  significanceEn: string;
  significanceAr: string;
  historiaPalaestinaeRef?: boolean;
  pdfPageJump?: number;

  // Primary-source visual evidence & scholarly verification
  evidenceProvenance: EvidenceProvenance;
  evidenceTypeEn: string;
  evidenceTypeAr: string;
  localImageUrl?: string;
  localImageLabelEn?: string;
  localImageLabelAr?: string;
  secondaryLocalImageUrl?: string;
  secondaryLocalImageLabelEn?: string;
  secondaryLocalImageLabelAr?: string;
  commonsFile?: string;
  fallbackCommonsFile?: string;
  imageCaptionEn: string;
  imageCaptionAr: string;
  archiveRepositoryEn: string;
  archiveRepositoryAr: string;
  originalTextPassage: string;
  originalTextHighlight: string;
  originalTextDir?: "ltr" | "rtl";
  verificationLinks: VerificationLink[];
}

export function getCommonsImageUrl(commonsFile: string, width = 960): string {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(commonsFile)}?width=${width}`;
}

export function getCommonsFileUrl(commonsFile: string): string {
  return `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(commonsFile.replace(/ /g, "_"))}`;
}

export function getEntryEvidenceCandidates(
  entry: AncientMentionEntry,
  width = 960,
): string[] {
  const candidates: string[] = [];
  if (entry.localImageUrl) candidates.push(entry.localImageUrl);
  if (entry.commonsFile) candidates.push(getCommonsImageUrl(entry.commonsFile, width));
  if (entry.fallbackCommonsFile) {
    candidates.push(getCommonsImageUrl(entry.fallbackCommonsFile, width));
  }
  return candidates;
}

export const ANCIENT_MENTIONS: AncientMentionEntry[] = [
  {
    id: "medinet-habu-1177bce",
    yearSort: -1177,
    dateLabelEn: "c. 1177 BCE",
    dateLabelAr: "نحو 1177 ق.م",
    authorEn: "Pharaoh Ramesses III",
    authorAr: "الفرعون رمسيس الثالث",
    workEn: "Medinet Habu Mortuary Temple Reliefs",
    workAr: "نقوش معبد مدينة هابو الجنائزي",
    citation: "Year 8 Inscription, North Exterior Wall",
    era: "bronze-iron",
    medium: "Stone Inscription",
    civilizationEn: "New Kingdom Egypt",
    civilizationAr: "مصر الفرعونية (الدولة الحديثة)",
    originalTerm: "P-r-s-t (Peleset)",
    originalScriptLabel: "Egyptian Hieroglyphs",
    excerptEn:
      "The foreign countries made a conspiracy in their islands... No land could stand before their arms, from Hatti, Kode, Carchemish, Arzawa, and Alashiya... Their confederation was the Peleset, Tjeker, Shekelesh, Denyen, and Weshesh.",
    excerptAr:
      "تآمرت الشعوب الأجنبية في جزرها... ولم تصمد أمام أسلحتهم أرض من حتّي وقودي وكركميش... وكان تحالفهم يضمّ البيلست (Peleset) والتجكر والشكالش والدينين والوشش.",
    significanceEn:
      "Widely recognized by Egyptologists and historians as the earliest surviving epigraphic attestation of the name root 'Peleset'—the phonetic ancestor of Philistia, Palaestina, Filastin, and Palestine.",
    significanceAr:
      "أقدم توثيق نقشي معروف لجذر اسم «بيلست» (P-r-s-t)، وهو الأصل الصوتي الذي تطور عبر العصور إلى بالاشْتو وفالايستين وفلسطين.",
    evidenceProvenance: "direct-plate",
    evidenceTypeEn: "Direct Temple Relief Plate",
    evidenceTypeAr: "لوحة نقش معبد مباشر",
    commonsFile: "Pulasti and Tsakkaras on Pylon of Medinet Habu.jpg",
    fallbackCommonsFile: "Medinet Habu Ramses III. Tempel Nordostwand Abzeichnung 01.jpg",
    imageCaptionEn:
      "Carved stone relief plate on the pylon of Medinet Habu depicting the Peleset (Pulasti) and Tjeker from Ramesses III's Year 8 campaign records (in situ, Luxor, Egypt).",
    imageCaptionAr:
      "لوحة نقش حجري على صرح معبد مدينة هابو بالأقصر تصوّر البيلست والتجكر ضمن سجلات حملة العام الثامن لرمسيس الثالث.",
    archiveRepositoryEn: "Mortuary Temple of Ramesses III, Medinet Habu (Luxor, Egypt)",
    archiveRepositoryAr: "المعبد الجنائزي لرمسيس الثالث، مدينة هابو (الأقصر، مصر)",
    originalTextPassage:
      "jw jrj nꜣ ḫꜣswt wꜣw m nꜣj.sn jww ... P-r-s-t, Ṯ-k-r, Š-k-r-š, D-n-j-n, W-š-š m ḫꜣswt smꜣ m wꜥ",
    originalTextHighlight: "P-r-s-t",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "Wikimedia Commons Plate",
        labelAr: "لوحة ويكيميديا كومنز",
        url: getCommonsFileUrl("Pulasti and Tsakkaras on Pylon of Medinet Habu.jpg"),
      },
      {
        labelEn: "Oriental Institute Survey",
        labelAr: "مسح المعهد الشرقي بشيكاغو",
        url: "https://isac.uchicago.edu/research/publications/oip/medinet-habu-volume-i-earlier-historical-records-ramses-iii",
      },
    ],
  },
  {
    id: "papyrus-harris-1155bce",
    yearSort: -1155,
    dateLabelEn: "c. 1155 BCE",
    dateLabelAr: "نحو 1155 ق.م",
    authorEn: "Scribes of Ramesses III / IV",
    authorAr: "كتبة رمسيس الثالث / الرابع",
    workEn: "Great Harris Papyrus (Papyrus Harris I)",
    workAr: "بردية هاريس الكبرى (رقم 1)",
    citation: "British Museum EA9999, Plate 76.7",
    era: "bronze-iron",
    medium: "Papyrus Scroll",
    civilizationEn: "New Kingdom Egypt",
    civilizationAr: "مصر الفرعونية",
    originalTerm: "P-r-s-t (Peleset)",
    originalScriptLabel: "Hieratic Papyrus",
    excerptEn:
      "I overthrew all those who invaded them from their lands. I slew the Denyen in their isles, the Tjeker and the Peleset were made ashes... I settled them in strongholds, bound in my name.",
    excerptAr:
      "قهرتُ كل من غزا حدودها من بلادهم؛ فأخضعت الدينين في جزرهم، وحطّمت التجكر والبيلست... ثم أسكنتهم في حصون وقلاع مرتبطة باسمي.",
    significanceEn:
      "The longest surviving papyrus scroll from ancient Egypt (~41 meters), confirming Egyptian settlement of the Peleset along the southern coastal plain of Canaan.",
    significanceAr:
      "أطول بردية محفوظة من مصر القديمة (نحو 41 متراً)، تؤكد استقرار البيلست في السهل الساحلي الجنوبي لبلاد كنعان.",
    evidenceProvenance: "direct-plate",
    evidenceTypeEn: "Original Hieratic Papyrus Plate",
    evidenceTypeAr: "لوحة بردية هيراطيقية أصلية",
    commonsFile: "Papyrus Harris I Pl. LXXVI.jpg",
    fallbackCommonsFile: "02010 Sea People, Medinet Habu Ramses III. Tempel Nordostwand cropped.jpg",
    imageCaptionEn:
      "Facsimile plate LXXVI of the Great Harris Papyrus (British Museum EA9999, 12th century BCE), the historical section recording Ramesses III's settlement of the Peleset in strongholds.",
    imageCaptionAr:
      "اللوحة السادسة والسبعون من بردية هاريس الكبرى (المتحف البريطاني EA9999، القرن 12 ق.م)، القسم التاريخي الذي يوثق إسكان البيلست في الحصون.",
    archiveRepositoryEn: "British Museum, London (EA9999, Frame 76)",
    archiveRepositoryAr: "المتحف البريطاني، لندن (EA9999، اللوح 76)",
    originalTextPassage:
      "sḫr.n.j nꜣj.w ḫd-tꜣ m tꜣ.w.sn ... D-n-j-n m nꜣj.sn jww, Ṯ-k-r P-r-s-t jr.w m ssf ... sḥtp.j st m nḫtw qꜣs m rn.j",
    originalTextHighlight: "P-r-s-t",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "British Museum EA9999",
        labelAr: "سجل المتحف البريطاني EA9999",
        url: "https://www.britishmuseum.org/collection/object/Y_EA9999-76",
      },
      {
        labelEn: "Wikimedia Commons Plate",
        labelAr: "لوحة ويكيميديا كومنز",
        url: getCommonsFileUrl("Papyrus Harris I Pl. LXXVI.jpg"),
      },
    ],
  },
  {
    id: "onomasticon-amenope-1100bce",
    yearSort: -1100,
    dateLabelEn: "c. 1100 BCE",
    dateLabelAr: "نحو 1100 ق.م",
    authorEn: "Amenope (Egyptian Scribe)",
    authorAr: "أمينوبي (كاتب مصري)",
    workEn: "Onomasticon of Amenope",
    workAr: "معجم أمينوبي الجغرافي",
    citation: "Entries 262–264 & 270 (Pushkin / British Museum)",
    era: "bronze-iron",
    medium: "Papyrus Scroll",
    civilizationEn: "21st Dynasty Egypt",
    civilizationAr: "مصر القديمة (الأسرة الحادية والعشرون)",
    originalTerm: "Prst · Ꜣsklwn · Ꜣšdd · Ꜣḏt",
    originalScriptLabel: "Hieratic Catalogue",
    excerptEn:
      "An administrative inventory placing the Peleset directly in sequence beside the three great southern coastal cities: Ashkelon (Asqalan), Ashdod (Isdud), and Gaza (Ghazza).",
    excerptAr:
      "فهرس إداري يذكر البيلست مباشرةً إلى جانب مدن الساحل الجنوبي الكبرى: عسقلان (Asqalan)، وأسدود (Isdud)، وغزة (Ghazza).",
    significanceEn:
      "Crucial geographical proof linking the ethnonym Peleset directly to the enduring Palestinian coastal cities of Gaza, Ashkelon, and Ashdod.",
    significanceAr:
      "دليل جغرافي حاسم يربط اسم «بيلست» مباشرةً بالمدن الساحلية الفلسطينية الباقية حتى اليوم: غزة وعسقلان وأسدود.",
    evidenceProvenance: "contemporary-witness",
    evidenceTypeEn: "Contemporary New Kingdom Witness",
    evidenceTypeAr: "شاهد مصري معاصر للنقش",
    commonsFile: "Battle of the (Nile) Delta - Ramesses III vs Sea Peoples - Peleset in battle.png",
    imageCaptionEn:
      "Contemporary New Kingdom depiction of the Peleset in Ramesses III's reliefs (visual witness). The Onomasticon of Amenope papyri themselves are held at the British Museum (EA10202 / Golénischeff copy at Pushkin Museum Papyrus 169).",
    imageCaptionAr:
      "تصوير مصري معاصر من الدولة الحديثة للبيلست (شاهد بصري). وتُحفظ نسخ بردية معجم أمينوبي ذاتها في المتحف البريطاني (EA10202) ومتحف بوشكين بموسكو (بردية 169).",
    archiveRepositoryEn: "British Museum (EA10202) & Pushkin Museum (Moscow Papyrus 169)",
    archiveRepositoryAr: "المتحف البريطاني (EA10202) ومتحف بوشكين بموسكو (بردية 169)",
    originalTextPassage:
      "262: Ꜣsklwn (Ashkelon) · 263: Ꜣšdd (Ashdod) · 264: Ꜣḏt (Gaza) · 270: P-r-s-t (Peleset)",
    originalTextHighlight: "P-r-s-t",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "British Museum EA10202",
        labelAr: "المتحف البريطاني EA10202",
        url: "https://www.britishmuseum.org/collection/object/Y_EA10202",
      },
      {
        labelEn: "Wikimedia Commons File",
        labelAr: "ملف ويكيميديا كومنز",
        url: getCommonsFileUrl("Battle of the (Nile) Delta - Ramesses III vs Sea Peoples - Peleset in battle.png"),
      },
    ],
  },
  {
    id: "nimrud-slab-800bce",
    yearSort: -800,
    dateLabelEn: "c. 800 BCE",
    dateLabelAr: "نحو 800 ق.م",
    authorEn: "King Adad-nirari III",
    authorAr: "الملك الآشوري أدد نيراري الثالث",
    workEn: "Nimrud Orthostat Slab (Calah Inscription)",
    workAr: "لوح نمرود المسماري (كالح)",
    citation: "RINAP 1 / RIMA 3, A.0.104.8",
    era: "bronze-iron",
    medium: "Cuneiform",
    civilizationEn: "Neo-Assyrian Empire",
    civilizationAr: "الإمبراطورية الآشورية الحديثة",
    originalTerm: "KUR pa-la-aš-tu (māt Palashtu)",
    originalScriptLabel: "Akkadian Cuneiform",
    excerptEn:
      "From the bank of the Euphrates, the land of Hatti, Amurru in its entirety, Tyre, Sidon, Humri, Edom, and the land of Palashtu (Palastu), as far as the great sea of the setting sun, I subdued at my feet.",
    excerptAr:
      "من ضفة الفرات وبلاد حتي وأمورو بأكملها، وصور وصيدا، وعمري وأدوم، وبلاد بالاشْتو (Palashtu)، حتى البحر الكبير عند مغرب الشمس، أخضعتهم جميعاً.",
    significanceEn:
      "Earliest surviving Akkadian cuneiform inscription explicitly designating the region as a named territorial land ('māt Palashtu').",
    significanceAr:
      "أقدم نقش مسماري أكدي محفوظ يطلق اسم «بلاد بالاشْتو» بوصفه إقليماً جغرافياً محدداً على البحر المتوسط.",
    evidenceProvenance: "direct-plate",
    evidenceTypeEn: "Direct Cuneiform Slab Scan",
    evidenceTypeAr: "صورة لوح مسماري أصلي",
    commonsFile: "Nimrud Slab (Calah Slab) Inscription.png",
    imageCaptionEn:
      "Published copy of the Akkadian cuneiform text of the Nimrud (Calah) Slab of Adad-nirari III (RIMA 3, A.0.104.8), explicitly naming 'KUR pa-la-aš-tu' (land of Palashtu).",
    imageCaptionAr:
      "نسخة منشورة للنص المسماري الأكدي على لوح نمرود (كالح) للملك أدد نيراري الثالث، وفيه يرد صراحةً اسم «بلاد بالاشْتو».",
    archiveRepositoryEn: "Excavated at Nimrud (Calah); published in RIMA 3, A.0.104.8",
    archiveRepositoryAr: "حفريات نمرود (كالح)؛ منشور في RIMA 3, A.0.104.8",
    originalTextPassage:
      "ultu muḫḫi ÍD.Puratti KUR ḫatti KUR amurri ana siḫirtiša URU ṣurri URU ṣidūni KUR ḫumrī KUR udūmi KUR pa-la-aš-tu adi UGU tamti rabîti ša šulmu šamši",
    originalTextHighlight: "KUR pa-la-aš-tu",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "ORACC / RIMA 3 Text",
        labelAr: "نص RIMA 3 على ORACC",
        url: "https://oracc.museum.upenn.edu/riao/pager",
      },
      {
        labelEn: "Wikimedia Commons Plate",
        labelAr: "لوحة ويكيميديا كومنز",
        url: getCommonsFileUrl("Nimrud Slab (Calah Slab) Inscription.png"),
      },
    ],
  },
  {
    id: "tiglath-pileser-734bce",
    yearSort: -734,
    dateLabelEn: "c. 734 BCE",
    dateLabelAr: "نحو 734 ق.م",
    authorEn: "King Tiglath-Pileser III",
    authorAr: "الملك تغلث فلاسر الثالث",
    workEn: "Royal Annals & Summary Inscription 4",
    workAr: "الحوليات الملكية والنقش الموجز 4",
    citation: "RINAP 1, Summary Inscription 4",
    era: "bronze-iron",
    medium: "Cuneiform",
    civilizationEn: "Neo-Assyrian Empire",
    civilizationAr: "الإمبراطورية الآشورية الحديثة",
    originalTerm: "KUR pi-lis-te (Pilistu) · Hazzatu",
    originalScriptLabel: "Akkadian Cuneiform",
    excerptEn:
      "Records the Assyrian campaign reaching 'Pilistu' and the city of Hazzatu (Gaza), turning Gaza into an Assyrian royal trade depot along the Mediterranean caravan route.",
    excerptAr:
      "يوثق الحملة الآشورية التي بلغت بلاد «بيليستو» (Pilistu) ومدينة غزة (Hazzatu)، وتحويل غزة إلى مركز تجاري ملكي على طريق القوافل المتوسطي.",
    significanceEn:
      "Demonstrates continuous Assyrian recognition of both the territory (Pilistu) and the ancient port city of Gaza as a vital commercial gateway.",
    significanceAr:
      "يبرهن على استمرارية الاعتراف الآشوري باسم الإقليم «بيليستو» وبمدينة غزة العريقة بوصفها بوابة تجارية كبرى.",
    evidenceProvenance: "contemporary-witness",
    evidenceTypeEn: "Royal Relief & Inscription Witness",
    evidenceTypeAr: "شاهد نقش ملكي معاصر",
    commonsFile: "Tiglath-pileser III and submission of an enemy, 8th century BC, from Nimrud, Iraq. The British Museum.jpg",
    imageCaptionEn:
      "8th-century BCE gypsum relief of Tiglath-Pileser III from the Central Palace at Nimrud (British Museum), paired with his Summary Inscription 4 (RINAP 1) recording Pilistu and Gaza (Hazzatu).",
    imageCaptionAr:
      "نقش جصي من القرن الثامن ق.م للملك تغلث فلاسر الثالث من القصر المركزي بنمرود (المتحف البريطاني)، مرافق للنقش الموجز 4 الذي يوثق بيليستو وغزة.",
    archiveRepositoryEn: "British Museum, London (Nimrud Reliefs & RINAP 1 Tablets)",
    archiveRepositoryAr: "المتحف البريطاني، لندن (نقوش نمرود وألواح RINAP 1)",
    originalTextPassage:
      "ana KUR pi-lis-te ... URU ḫa-az-za-tu ... ša kīma qūqānī ana bīt kāri ša māt Aššur amnu",
    originalTextHighlight: "KUR pi-lis-te",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "ORACC RINAP 1",
        labelAr: "مشروع RINAP 1 في ORACC",
        url: "https://oracc.museum.upenn.edu/rinap/rinap1/",
      },
      {
        labelEn: "Wikimedia Commons Relief",
        labelAr: "صورة النقش في كومنز",
        url: getCommonsFileUrl("Tiglath-pileser III and submission of an enemy, 8th century BC, from Nimrud, Iraq. The British Museum.jpg"),
      },
    ],
  },
  {
    id: "sargon-ii-712bce",
    yearSort: -712,
    dateLabelEn: "c. 712 BCE",
    dateLabelAr: "نحو 712 ق.م",
    authorEn: "King Sargon II",
    authorAr: "الملك سرجون الثاني",
    workEn: "Khorsabad Annals & Clay Prisms",
    workAr: "حوليات خورساباد ومناشير الطين",
    citation: "Khorsabad Display Inscription, lines 90–112",
    era: "bronze-iron",
    medium: "Cuneiform",
    civilizationEn: "Neo-Assyrian Empire",
    civilizationAr: "الإمبراطورية الآشورية الحديثة",
    originalTerm: "KUR pi-lis-ti (Pilisti)",
    originalScriptLabel: "Akkadian Cuneiform",
    excerptEn:
      "Mentions the coastal cities of Pilistu—specifically Ashdod (Asdudu), Gath (Gimtu), and Ashdod-Yam—as an established regional confederation on the Mediterranean frontier.",
    excerptAr:
      "يذكر مدن «بيليستي» الساحلية—ولا سيما أسدود وغت وأسدود البحرية—بوصفها كياناً إقليمياً راسخاً على ثغور البحر المتوسط.",
    significanceEn:
      "Confirms the stability of the Assyrian geographical label 'Pilistu/Pilisti' over an entire century of Near Eastern imperial records.",
    significanceAr:
      "يؤكد ثبات التسمية الجغرافية «بيليستو / بيليستي» طوال قرن كامل في الوثائق الملكية للشرق الأدنى القديم.",
    evidenceProvenance: "direct-plate",
    evidenceTypeEn: "Original Clay Prism Photograph",
    evidenceTypeAr: "صورة منشور طيني مسماري أصلي",
    commonsFile: "9-sided prism commemorating King Sargon II's founding of Dur-Sharrukin - Oriental Institute Museum, University of Chicago - DSC07164.JPG",
    fallbackCommonsFile: "Neo-Assyrian Inscription of Sargon II from Palace at Khorsabad, c. 721-705 BC (48465309507).jpg",
    imageCaptionEn:
      "Nine-sided cuneiform clay prism of King Sargon II from Khorsabad (Dur-Sharrukin), housed at the Oriental Institute Museum, University of Chicago.",
    imageCaptionAr:
      "منشور طيني مسماري ذو تسعة وجوه للملك سرجون الثاني من خورساباد (دور شروكين)، محفوظ في متحف المعهد الشرقي بجامعة شيكاغو.",
    archiveRepositoryEn: "ISAC (Oriental Institute Museum), University of Chicago & Louvre",
    archiveRepositoryAr: "متحف المعهد الشرقي بجامعة شيكاغو ومتحف اللوفر",
    originalTextPassage:
      "šarrāni ša KUR pi-lis-ti ... URU as-du-du URU gi-im-tu URU as-du-di-im-mu",
    originalTextHighlight: "KUR pi-lis-ti",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "ORACC RINAP 2",
        labelAr: "مشروع RINAP 2 في ORACC",
        url: "https://oracc.museum.upenn.edu/rinap/rinap2/",
      },
      {
        labelEn: "Wikimedia Commons Prism",
        labelAr: "صورة المنشور في كومنز",
        url: getCommonsFileUrl("9-sided prism commemorating King Sargon II's founding of Dur-Sharrukin - Oriental Institute Museum, University of Chicago - DSC07164.JPG"),
      },
    ],
  },
  {
    id: "sennacherib-prism-701bce",
    yearSort: -701,
    dateLabelEn: "701 BCE",
    dateLabelAr: "701 ق.م",
    authorEn: "King Sennacherib",
    authorAr: "الملك سنحاريب",
    workEn: "Sennacherib's Prism (Taylor / Chicago Prism)",
    workAr: "منشور سنحاريب (منشور تايلور / شيكاغو)",
    citation: "Oriental Institute A2793, Columns II–III",
    era: "bronze-iron",
    medium: "Cuneiform",
    civilizationEn: "Neo-Assyrian Empire",
    civilizationAr: "الإمبراطورية الآشورية الحديثة",
    originalTerm: "Pilisti · Asqaluna · Haziti",
    originalScriptLabel: "Akkadian Cuneiform",
    excerptEn:
      "Chronicles campaigns through Ashkelon (Asqaluna), Ekron (Amqarruna), Ashdod (Asdudu), and Gaza (Haziti) in Pilisti—documenting local kings and cities preserved in clay.",
    excerptAr:
      "يسرد الحملات على عسقلان وعقرون وأسدود وغزة في بلاد بيليستي، موثقاً أسماء المدن وحكامها على الطين المفخور.",
    significanceEn:
      "One of the most famous surviving cuneiform prisms in the world, preserved at the British Museum and the Oriental Institute of Chicago.",
    significanceAr:
      "أحد أشهر المناشير المسمارية المحفوظة عالمياً، وتقتني نسخاً منه كل من المتحف البريطاني والمعهد الشرقي بشيكاغو.",
    evidenceProvenance: "direct-plate",
    evidenceTypeEn: "Original Baked Clay Prism",
    evidenceTypeAr: "صورة المنشور الطيني الأصلي",
    commonsFile: "Taylor Prism-3.jpg",
    imageCaptionEn:
      "The Taylor Prism of King Sennacherib (British Museum ME 91032, 691 BCE)—hexagonal baked clay prism bearing the Neo-Assyrian account of Ashkelon, Ekron, Ashdod, and Gaza.",
    imageCaptionAr:
      "منشور تايلور للملك سنحاريب (المتحف البريطاني ME 91032، نحو 691 ق.م)، منشور طيني سداسي يوثق عسقلان وعقرون وأسدود وغزة.",
    archiveRepositoryEn: "British Museum (ME 91032) & Oriental Institute Chicago (A2793)",
    archiveRepositoryAr: "المتحف البريطاني (ME 91032) والمعهد الشرقي بشيكاغو (A2793)",
    originalTextPassage:
      "Ṣidqâ šar URU as-qa-lu-na ... šarrāni ša URU am-qar-ru-na ... URU as-du-di ... URU ḫa-zi-ti ... KUR pi-lis-ti",
    originalTextHighlight: "KUR pi-lis-ti",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "British Museum ME 91032",
        labelAr: "المتحف البريطاني ME 91032",
        url: "https://www.britishmuseum.org/collection/object/W_1855-1003-1",
      },
      {
        labelEn: "Wikimedia Commons Photo",
        labelAr: "صورة المنشور في كومنز",
        url: getCommonsFileUrl("Taylor Prism-3.jpg"),
      },
    ],
  },
  {
    id: "herodotus-histories-440bce",
    yearSort: -440,
    dateLabelEn: "c. 440 BCE",
    dateLabelAr: "نحو 440 ق.م",
    authorEn: "Herodotus of Halicarnassus",
    authorAr: "هيرودوت (أبو التاريخ)",
    workEn: "The Histories (Historiē)",
    workAr: "التواريخ (Histories)",
    citation: "Books I.105, II.104, III.91, IV.39, VII.89",
    era: "classical",
    medium: "Classical Manuscript",
    civilizationEn: "Classical Greece",
    civilizationAr: "اليونان الكلاسيكية",
    originalTerm: "Συρίη ἡ Παλαιστίνη (Syriē hē Palaistinē)",
    originalScriptLabel: "Ancient Greek",
    excerptEn:
      "From Phoenicia to the borders of the city of Cadytis (Gaza)... the district is called Palestine Syria (Palaistinē). [Book III.91]: The fifth satrapy included all Phoenicia, and Syria which is called Palestine, and Cyprus.",
    excerptAr:
      "من فينيقيا حتى تخوم مدينة كاديتيس (غزة)... يُسمى هذا الإقليم سوريا الفلسطينية. وفي الكتاب الثالث (3.91): شملت المرزبانية الخامسة فينيقيا بأكملها، وسوريا المسماة فلسطين، وقبرص.",
    significanceEn:
      "Widely regarded as the earliest surviving Greek prose source applying 'Palaistinē' broadly across both coast and interior from Phoenicia down to Egypt.",
    significanceAr:
      "أقدم نص نثري يوناني محفوظ يستخدم اسم «فلسطين» (Palaistinē) للدلالة على الإقليم الممتد من فينيقيا حتى مصر، ساحلاً وداخلاً.",
    evidenceProvenance: "manuscript-witness",
    evidenceTypeEn: "Ancient Greek Papyrus Witness",
    evidenceTypeAr: "شاهد بردي يوناني قديم",
    commonsFile: "POxy v0017 n2099 a 01 hires.jpg",
    fallbackCommonsFile: "POxy v0017 n2099 a 01 hires - cropped.jpg",
    imageCaptionEn:
      "Papyrus Oxyrhynchus 2099 (2nd century CE)—one of the oldest surviving ancient Greek papyrus fragments transmitting Herodotus's Histories (original 5th-century BCE scroll no longer survives).",
    imageCaptionAr:
      "بردية أوكسيرينخوس 2099 (القرن الثاني الميلادي)، من أقدم شذرات البردي اليوناني الحاملة لنص تواريخ هيرودوت (حيث فُقدت اللفافة الأصلية من القرن الخامس ق.م).",
    archiveRepositoryEn: "Oxyrhynchus Papyri Collection (P.Oxy. XVII 2099); Perseus Digital Library",
    archiveRepositoryAr: "مجموعة برديات أوكسيرينخوس (P.Oxy. XVII 2099) ومكتبة بيرسيوس",
    originalTextPassage:
      "ἀπὸ γὰρ Φοινίκης μέχρι οὔρων τῶν Καδύτιος πόλιος ... αὕτη μὲν δὴ Συρίη ἡ Παλαιστίνη καλεομένη (III.5 / III.91)",
    originalTextHighlight: "Παλαιστίνη",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "Perseus Greek Text (III.91)",
        labelAr: "النص اليوناني في بيرسيوس (3.91)",
        url: "https://www.perseus.tufts.edu/hopper/text?doc=Hdt.+3.91",
      },
      {
        labelEn: "Wikimedia Commons Papyrus",
        labelAr: "صورة البردية في كومنز",
        url: getCommonsFileUrl("POxy v0017 n2099 a 01 hires.jpg"),
      },
    ],
  },
  {
    id: "aristotle-meteorology-340bce",
    yearSort: -340,
    dateLabelEn: "c. 340 BCE",
    dateLabelAr: "نحو 340 ق.م",
    authorEn: "Aristotle",
    authorAr: "أرسطو",
    workEn: "Meteorology (Meteorologica)",
    workAr: "الآثار العلوية (Meteorology)",
    citation: "Book II, Chapter 3 (359a)",
    era: "classical",
    medium: "Classical Manuscript",
    civilizationEn: "Classical Greece",
    civilizationAr: "اليونان الكلاسيكية",
    originalTerm: "λίμνη ἐν Παλαιστίνῃ",
    originalScriptLabel: "Ancient Greek",
    excerptEn:
      "Again, if, as is fabled, there is a lake in Palestine, such that if you bind a man or beast and throw it in it floats and does not sink, this would bear out what we have said.",
    excerptAr:
      "كذلك إن صحّ ما يُروى عن وجود بحيرة في فلسطين، إذا رُبط فيها إنسان أو دابة وأُلقي بها فإنه يطفو ولا يغوص، فذلك يؤيد ما ذكرناه عن كثافة الماء المالح.",
    significanceEn:
      "Describes the Dead Sea unmistakably as 'a lake in Palestine,' proving the geographic term reached well inland to the Jordan Rift Valley in Classical Greece.",
    significanceAr:
      "يصف البحر الميت بوصفه «بحيرة في فلسطين»، مما يثبت شمول اسم فلسطين في الجغرافيا اليونانية للمناطق الداخلية حتى غور الأردن.",
    evidenceProvenance: "manuscript-witness",
    evidenceTypeEn: "Medieval Manuscript Witness",
    evidenceTypeAr: "شاهد مخطوط وسيط",
    commonsFile: "'Aristotle', manuscript miscellany of philosophical writings, mainly texts by Aristotle.jpg",
    fallbackCommonsFile: "Aristotle latin manuscript.jpg",
    imageCaptionEn:
      "Surviving medieval manuscript miscellany transmitting Aristotle's philosophical treatises (representative manuscript tradition; no 4th-century BCE autograph survives).",
    imageCaptionAr:
      "مخطوط وسيط محفوظ ينقل رسائل أرسطو الفلسفية (شاهد على التقليد المخطوط؛ إذ لم تصلنا نسخة بخط يده من القرن الرابع ق.م).",
    archiveRepositoryEn: "Medieval Aristotelian Manuscript Tradition; Bekker ed. 359a",
    archiveRepositoryAr: "التقليد المخطوط الأرسطي؛ طبعة بيكر 359a",
    originalTextPassage:
      "εἰ δ' ἔστιν, ὥσπερ μυθολογοῦσί τινες, λίμνη ἐν Παλαιστίνῃ, τοιαύτη εἰς ἣν ἐάν τις ἐμβάλῃ συνδήσας ἄνθρωπον ἢ ὑποζύγιον ἐπιπλεῖν καὶ οὐ καταδύεσθαι (359a)",
    originalTextHighlight: "ἐν Παλαιστίνῃ",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "MIT Classics Text (II.3)",
        labelAr: "نص الآثار العلوية (2.3)",
        url: "https://classics.mit.edu/Aristotle/meteorology.2.ii.html",
      },
      {
        labelEn: "Wikimedia Commons Folio",
        labelAr: "ورقة المخطوط في كومنز",
        url: getCommonsFileUrl("'Aristotle', manuscript miscellany of philosophical writings, mainly texts by Aristotle.jpg"),
      },
    ],
  },
  {
    id: "tibullus-elegies-27bce",
    yearSort: -27,
    dateLabelEn: "c. 27 BCE",
    dateLabelAr: "نحو 27 ق.م",
    authorEn: "Albius Tibullus",
    authorAr: "تيبولوس",
    workEn: "Elegies (Carmina)",
    workAr: "المراثي (Elegies)",
    citation: "Book I, Elegy 7, line 18",
    era: "classical",
    medium: "Classical Manuscript",
    civilizationEn: "Augustan Rome",
    civilizationAr: "روما القديمة",
    originalTerm: "Palaestino",
    originalScriptLabel: "Classical Latin",
    excerptEn:
      "Why tell how the white dove, sacred to the Palestinian Syrians, flies unharmed through the crowded towns?",
    excerptAr:
      "لماذا أروي كيف تحلّق الحمامة البيضاء المقدسة عند السوريين الفلسطينيين آمنةً فوق المدن المزدحمة؟",
    significanceEn:
      "One of the earliest surviving Latin poetry references using 'Palaestino' as a familiar cultural landmark for Roman readers.",
    significanceAr:
      "من أقدم الإشارات الشعرية اللاتينية التي تستعمل لفظ «فلسطيني» بوصفه معْلماً ثقافياً وجغرافياً مألوفاً لدى القارئ الروماني.",
    evidenceProvenance: "manuscript-witness",
    evidenceTypeEn: "Surviving Latin Manuscript",
    evidenceTypeAr: "شاهد مخطوط لاتيني محفوظ",
    commonsFile: "Tibullus, Elegiae.jpg",
    imageCaptionEn:
      "Folio of a surviving Latin manuscript of Tibullus's Elegiae (the original Augustan papyrus roll is lost; text survives through medieval codices).",
    imageCaptionAr:
      "ورقة من مخطوط لاتيني محفوظ لديوان مراثي تيبولوس (الذي وصلنا عبر مدونات العصور الوسطى بعد فقدان لفافة القرن الأول ق.م).",
    archiveRepositoryEn: "European Manuscript Codices; The Latin Library (Elegies I.7)",
    archiveRepositoryAr: "المخطوطات اللاتينية الأوروبية؛ المكتبة اللاتينية (I.7)",
    originalTextPassage:
      "quid referam, ut volitet crebras intacta per urbes alba Palaestino sancta columba Syro? (I.7.17–18)",
    originalTextHighlight: "Palaestino",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "The Latin Library (I.7)",
        labelAr: "النص اللاتيني (المراثي 1.7)",
        url: "https://www.thelatinlibrary.com/tibullus1.html",
      },
      {
        labelEn: "Wikimedia Commons Folio",
        labelAr: "ورقة المخطوط في كومنز",
        url: getCommonsFileUrl("Tibullus, Elegiae.jpg"),
      },
    ],
  },
  {
    id: "ovid-metamorphoses-8ce",
    yearSort: 8,
    dateLabelEn: "8 CE",
    dateLabelAr: "8 م",
    authorEn: "Ovid (Publius Ovidius Naso)",
    authorAr: "أوفيد (أوفيديوس)",
    workEn: "Metamorphoses & Fasti",
    workAr: "التحولات والأعياد (Metamorphoses & Fasti)",
    citation: "Metamorphoses IV.46, V.145; Fasti II.464",
    era: "classical",
    medium: "Classical Manuscript",
    civilizationEn: "Augustan Rome",
    civilizationAr: "روما القديمة",
    originalTerm: "Palaestini · matre Palaestina",
    originalScriptLabel: "Classical Latin",
    excerptEn:
      "\"...Dercetis of Babylon, who, as the Palestinians believe, changed to a fish, all covered with scales, and swims in a pool.\" (IV.46)  —  \"There fell also Mendesian Celadon; Astreus, too, whose mother was a Palestinian, and his father unknown.\" (V.145)",
    excerptAr:
      "«...ديركيتيس البابلية، التي يعتقد الفلسطينيون أنها تحولت إلى سمكة مكسوّة بالحراشف تسبح في بركة.» (4.46) — «وسقط أيضاً كيلادون المنديسي، وأستريوس الذي كانت أمه فلسطينية وأبوه مجهولاً.» (5.145)",
    significanceEn:
      "Notable early Roman literary use of the demonym 'Palestinian' (Palaestini / matre Palaestina) for people and beliefs—featured directly on Historia Palaestinae.",
    significanceAr:
      "من أشهر النصوص اللاتينية المبكرة التي تستعمل صفة «فلسطيني / فلسطينية» (Palaestini) للدلالة على الناس ومعتقداتهم، وهو نص محوري في أرشيف Historia Palaestinae.",
    historiaPalaestinaeRef: true,
    evidenceProvenance: "manuscript-witness",
    evidenceTypeEn: "Vatican Codex Witness",
    evidenceTypeAr: "شاهد مخطوط الفاتيكان",
    commonsFile: "Ovid, Metamorphoses, Vat. lat. 1594.jpg",
    imageCaptionEn:
      "Vatican Library manuscript Vat. lat. 1594 transmitting Ovid's Metamorphoses, source of both 'Palaestini' (IV.46) and 'matre Palaestina' (V.145).",
    imageCaptionAr:
      "مخطوط مكتبة الفاتيكان (Vat. lat. 1594) لقصيدة «التحولات» لأوفيد، وفيها يرد لفظ «الفلسطينيين» (4.46) و«أمّ فلسطينية» (5.145).",
    archiveRepositoryEn: "Biblioteca Apostolica Vaticana (Vat. lat. 1594)",
    archiveRepositoryAr: "مكتبة الفاتيكان الرسولية (Vat. lat. 1594)",
    originalTextPassage:
      "Derceti, quam versa squamis velantibus artus stagna Palaestini credunt celebrasse figura (Met. IV.45–46) · Astreus, matre Palaestina dubio genitore creatus (Met. V.144–145)",
    originalTextHighlight: "Palaestini",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "Perseus Latin Text (IV.46)",
        labelAr: "النص اللاتيني في بيرسيوس (4.46)",
        url: "https://www.perseus.tufts.edu/hopper/text?doc=Ov.+Met.+4.46",
      },
      {
        labelEn: "Wikimedia Commons Folio",
        labelAr: "ورقة المخطوط في كومنز",
        url: getCommonsFileUrl("Ovid, Metamorphoses, Vat. lat. 1594.jpg"),
      },
    ],
  },
  {
    id: "philo-alexandria-30ce",
    yearSort: 30,
    dateLabelEn: "c. 30 CE",
    dateLabelAr: "نحو 30 م",
    authorEn: "Philo of Alexandria",
    authorAr: "فيلون الإسكندري",
    workEn: "Quod Omnis Probus Liber Sit (Every Good Man Is Free)",
    workAr: "كل إنسان صالح حرّ",
    citation: "§75 (and De Vita Mosis I.163)",
    era: "classical",
    medium: "Classical Manuscript",
    civilizationEn: "Hellenistic Alexandria",
    civilizationAr: "الإسكندرية الهلنستية",
    originalTerm: "τῆς Παλαιστίνης Συρίας",
    originalScriptLabel: "Koine Greek",
    excerptEn:
      "Moreover Palestine and Syria too are not barren of exemplary wisdom and virtue, which countries no slight portion of that most populous nation of the Jews inhabits.",
    excerptAr:
      "كما أن فلسطين وسوريا ليستا خاليتين من الحكمة والفضيلة الرفيعة، إذ يقطن فيهما عدد وافر من هذا الشعب.",
    significanceEn:
      "A 1st-century Jewish philosopher writing in Alexandria uses 'Palaestina' matter-of-factly decades before Hadrian's 135 CE administrative renaming.",
    significanceAr:
      "يستعمل فيلسوف يهودي إسكندري من القرن الأول الميلادي اسم «فلسطين» بصورة طبيعية قبل قرن كامل من إعادة التسمية الرومانية عام 135 م.",
    evidenceProvenance: "contemporary-witness",
    evidenceTypeEn: "Early Printed Witness",
    evidenceTypeAr: "شاهد مطبوع تاريخي مبكر",
    commonsFile: "Nuremberg chronicles f 097r 3.png",
    fallbackCommonsFile: "PhiloThevet.jpg",
    imageCaptionEn:
      "Early printed portrait witness of Philo of Alexandria in the Nuremberg Chronicle (1493, fol. 97r); his Greek text survives in later Byzantine and Renaissance codices.",
    imageCaptionAr:
      "نقش مطبوع مبكر لفيلون الإسكندري في «تاريخ نورمبرغ» (1493، الورقة 97r)، بينما حفظ نصه اليوناني عبر مخطوطات بيزنطية لاحقة.",
    archiveRepositoryEn: "Byzantine Manuscript Tradition (Quod Omnis Probus Liber Sit §75)",
    archiveRepositoryAr: "التقليد المخطوط البيزنطي (الفقرة 75)",
    originalTextPassage:
      "ἔστι δὲ καὶ ἡ Παλαιστίνη Συρία καλοκαγαθίας οὐκ ἄγονος, ἣν πολυανθρωποτάτου ἔθνους τοῦ Ἰουδαίων οὐκ ὀλίγη μοῖρα νέμεται (§75)",
    originalTextHighlight: "Παλαιστίνη Συρία",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "Early Jewish Writings (§75)",
        labelAr: "نص فيلون الإسكندري (§75)",
        url: "https://www.earlyjewishwritings.com/text/philo/book33.html",
      },
      {
        labelEn: "Wikimedia Commons Plate",
        labelAr: "اللوحة في ويكيميديا كومنز",
        url: getCommonsFileUrl("Nuremberg chronicles f 097r 3.png"),
      },
    ],
  },
  {
    id: "pomponius-mela-43ce",
    yearSort: 43,
    dateLabelEn: "43 CE",
    dateLabelAr: "43 م",
    authorEn: "Pomponius Mela",
    authorAr: "بومبونيوس ميلا",
    workEn: "De situ orbis (De chorographia)",
    workAr: "وصف العالم (De situ orbis)",
    citation: "Book I, Chapter 11",
    era: "classical",
    medium: "Classical Manuscript",
    civilizationEn: "Roman Empire",
    civilizationAr: "الإمبراطورية الرومانية",
    originalTerm: "Palaestina",
    originalScriptLabel: "Classical Latin",
    excerptEn:
      "The earliest surviving Latin geographical treatise to list 'Palaestina' as a distinct coastal and Levantine province lying between Egypt and Phoenicia, noting ancient ports such as Joppa and Gaza.",
    excerptAr:
      "أقدم مؤلَّف جغرافي لاتيني محفوظ يورد «فلسطين» (Palaestina) بوصفها إقليماً واضحاً على الساحل الشامي بين مصر وفينيقيا، ذاكراً موانئها العريقة كيافا وغزة.",
    significanceEn:
      "Key early Roman cartographic-literary reference featured in Historia Palaestinae, predating Hadrian's province reorganization by nearly a century.",
    significanceAr:
      "مرجع جغرافي روماني مبكر مذكور في أرشيف Historia Palaestinae، ويسبق تنظيم هادريان الإداري بنحو تسعين عاماً.",
    historiaPalaestinaeRef: true,
    evidenceProvenance: "manuscript-witness",
    evidenceTypeEn: "Primary Vatican Codex (9th c.)",
    evidenceTypeAr: "مخطوط الفاتيكان الرئيسي (ق 9)",
    commonsFile: "Pomponius Mela, Chorographia, Vaticanus lat. 4929.jpg",
    fallbackCommonsFile: "Pomponius Mela, illustrated title page, 1518.jpg",
    imageCaptionEn:
      "Biblioteca Apostolica Vaticana, Vaticanus lat. 4929—the single oldest surviving archetype manuscript from which all modern editions of Pomponius Mela's Chorographia derive.",
    imageCaptionAr:
      "مخطوط مكتبة الفاتيكان (Vaticanus lat. 4929)، أقدم نسخة أصلية محفوظة تفرّعت عنها جميع الطبعات الحديثة لكتاب «وصف العالم» لبومبونيوس ميلا.",
    archiveRepositoryEn: "Biblioteca Apostolica Vaticana (Vat. lat. 4929)",
    archiveRepositoryAr: "مكتبة الفاتيكان الرسولية (Vat. lat. 4929)",
    originalTextPassage:
      "Syria late litora tenet ... in Palaestina est ingens et munita admodum Gaza ... Iope (De chorographia I.62–64)",
    originalTextHighlight: "Palaestina",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "The Latin Library (Book I)",
        labelAr: "النص اللاتيني (الكتاب الأول)",
        url: "https://www.thelatinlibrary.com/pomponius1.html",
      },
      {
        labelEn: "Wikimedia Commons Codex",
        labelAr: "صورة المخطوط في كومنز",
        url: getCommonsFileUrl("Pomponius Mela, Chorographia, Vaticanus lat. 4929.jpg"),
      },
    ],
  },
  {
    id: "pliny-natural-history-77ce",
    yearSort: 77,
    dateLabelEn: "c. 77 CE",
    dateLabelAr: "نحو 77 م",
    authorEn: "Pliny the Elder",
    authorAr: "بلينيوس الأكبر",
    workEn: "Naturalis Historia (Natural History)",
    workAr: "التاريخ الطبيعي",
    citation: "Book V, Chapters 12–14",
    era: "classical",
    medium: "Classical Manuscript",
    civilizationEn: "Roman Empire",
    civilizationAr: "الإمبراطورية الرومانية",
    originalTerm: "Palaestina",
    originalScriptLabel: "Classical Latin",
    excerptEn:
      "The region of Syria lying closest to Egypt is called Palaestina, bounded on the east by Arabia, encompassing the ancient coastal cities of Gaza, Ascalon, Azotus, Jamnia, and Joppa.",
    excerptAr:
      "يُسمى إقليم سوريا المحاذي لمصر فلسطين (Palaestina)، وتحدّه بلاد العرب شرقاً، ويضم مدن الساحل العريقة: غزة، وعسقلان، وأسدود، ويبنا، ويافا.",
    significanceEn:
      "Encyclopedic Roman geographic account widely copied and cited by medieval European scholars and Renaissance mapmakers.",
    significanceAr:
      "موسوعة جغرافية رومانية كبرى اعتمد عليها علماء أوروبا في العصور الوسطى ورسامو خرائط عصر النهضة.",
    evidenceProvenance: "manuscript-witness",
    evidenceTypeEn: "1469 Incunable Edition Witness",
    evidenceTypeAr: "طبعة مطبعية أولى (1469 م)",
    commonsFile: "Plinius, Naturalis historia, incunable, 1469.jpg",
    fallbackCommonsFile: "Naturalishistoria.jpg",
    imageCaptionEn:
      "First printed incunable edition (editio princeps, Venice 1469) of Pliny the Elder's Naturalis Historia, preserving Book V's description of Palaestina.",
    imageCaptionAr:
      "الطبعة المطبعية الأولى (البندقية 1469 م) لكتاب «التاريخ الطبيعي» لبلينيوس الأكبر، الحافظة لوصف إقليم فلسطين في الكتاب الخامس.",
    archiveRepositoryEn: "Venice 1469 Incunable (Johannes de Spira); Perseus Book V",
    archiveRepositoryAr: "طبعة البندقية 1469 م؛ نص الكتاب الخامس في بيرسيوس",
    originalTextPassage:
      "proxuma Syriae ora est Palaestina ... Oppida: Gaza, Ascalon, Azotus, Iamneae duae, Iope (Naturalis Historia V.66–69)",
    originalTextHighlight: "Palaestina",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "Perseus Text (Nat. Hist. V.13)",
        labelAr: "النص في بيرسيوس (5.13)",
        url: "https://www.perseus.tufts.edu/hopper/text?doc=Plin.+Nat.+5.13",
      },
      {
        labelEn: "Wikimedia Commons Edition",
        labelAr: "الطبعة في ويكيميديا كومنز",
        url: getCommonsFileUrl("Plinius, Naturalis historia, incunable, 1469.jpg"),
      },
    ],
  },
  {
    id: "josephus-antiquities-94ce",
    yearSort: 94,
    dateLabelEn: "c. 94 CE",
    dateLabelAr: "نحو 94 م",
    authorEn: "Flavius Josephus",
    authorAr: "يوسيفوس فلافيوس",
    workEn: "Antiquities of the Jews (Antiquitates Judaicae)",
    workAr: "عاديات اليهود",
    citation: "Books I.6.2 (136) & VIII.10.3 (262)",
    era: "classical",
    medium: "Classical Manuscript",
    civilizationEn: "Roman Levant",
    civilizationAr: "الشام في العصر الروماني",
    originalTerm: "Παλαιστίνη (Palaistinē)",
    originalScriptLabel: "Koine Greek",
    excerptEn:
      "Explains that the ancient coastal region retained the Greek name 'Palaistinē' (Palestine) from its early inhabitants, and cites Herodotus's passages concerning the people of Palestine.",
    excerptAr:
      "يوضح أن الإقليم الساحلي العريق احتفظ باسمه اليوناني «فلسطين» (Palaistinē)، ويستشهد مباشرةً بمقاطع هيرودوت حول أهل فلسطين.",
    significanceEn:
      "Bridges Near Eastern biblical nomenclature directly with the classical Greek geographic name used throughout the Mediterranean world.",
    significanceAr:
      "يربط التسميات المشرقية القديمة مباشرةً بالاسم الجغرافي اليوناني السائد في حوض البحر المتوسط.",
    evidenceProvenance: "manuscript-witness",
    evidenceTypeEn: "Medieval Manuscript Leaf",
    evidenceTypeAr: "ورقة مخطوط وسيط",
    commonsFile: "Josephus Antiquitates Iudaice.jpg",
    imageCaptionEn:
      "Illuminated medieval manuscript leaf of Josephus's Antiquitates Iudaicae (representative codex witness; original 1st-century CE Greek scroll is lost).",
    imageCaptionAr:
      "ورقة مخطوط مزخرف من العصور الوسطى لكتاب «عاديات اليهود» ليوسيفوس فلافيوس (شاهد مخطوط؛ فقدت اللفافة اليونانية الأصلية من القرن الأول الميلادي).",
    archiveRepositoryEn: "European Medieval Codices; Perseus Digital Library (Ant. I.136, VIII.262)",
    archiveRepositoryAr: "المخطوطات الأوروبية الوسيطة ومكتبة بيرسيوس",
    originalTextPassage:
      "τὴν δὲ Παλαιστίνην Συρίαν καλοῦσιν (Ant. I.136) · περὶ τῶν ἐν Παλαιστίνῃ Σύρων (Ant. VIII.262)",
    originalTextHighlight: "Παλαιστίνην",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "Perseus Text (Ant. I.136)",
        labelAr: "النص في بيرسيوس (1.136)",
        url: "https://www.perseus.tufts.edu/hopper/text?doc=J.+AJ+1.136",
      },
      {
        labelEn: "Wikimedia Commons Folio",
        labelAr: "ورقة المخطوط في كومنز",
        url: getCommonsFileUrl("Josephus Antiquitates Iudaice.jpg"),
      },
    ],
  },
  {
    id: "ptolemy-geographia-150ce",
    yearSort: 150,
    dateLabelEn: "c. 150 CE",
    dateLabelAr: "نحو 150 م",
    authorEn: "Claudius Ptolemy",
    authorAr: "بطليموس الإسكندري",
    workEn: "Geographia (Geography)",
    workAr: "الجغرافيا",
    citation: "Book V, Chapter 16",
    era: "classical",
    medium: "Classical Manuscript",
    civilizationEn: "Roman Alexandria",
    civilizationAr: "الإسكندرية الرومانية",
    originalTerm: "Παλαιστίνη Συρία (Syria Palaestina)",
    originalScriptLabel: "Ancient Greek",
    excerptEn:
      "Catalogues precise latitude and longitude coordinates for dozens of inland and coastal cities across Palaestina—including Caesarea, Joppa, Gaza, Ascalon, Nablus (Neapolis), Lydda, and Jerusalem.",
    excerptAr:
      "يوثق خطوط الطول والعرض لعشرات المدن الساحلية والداخلية في فلسطين، بما فيها قيسارية ويافا وغزة وعسقلان ونابلس واللد والقدس.",
    significanceEn:
      "The mathematical backbone of medieval and Renaissance cartography (including the famed Fourth Map of Asia in the Al-Kharita Atlas).",
    significanceAr:
      "الأساس الرياضي لخرائط العصور الوسطى وعصر النهضة، وأصل «خريطة آسيا الرابعة» الشهيرة.",
    evidenceProvenance: "manuscript-witness",
    evidenceTypeEn: "Oldest Surviving Ptolemaic Map",
    evidenceTypeAr: "أقدم خريطة بطلمية محفوظة",
    commonsFile: "Oldest surviving Ptolemaic map of Palestine, from Ptolemy's fourth map of Asia.png",
    imageCaptionEn:
      "Oldest surviving Ptolemaic map of Palestine (Fourth Map of Asia, drawn from Ptolemy's c. 150 CE Book V.16 coordinates in Codex Vaticanus Urbinas Graecus 82).",
    imageCaptionAr:
      "أقدم خريطة بطلمية محفوظة لفلسطين (خريطة آسيا الرابعة)، مرسومة وفق إحداثيات بطليموس (الكتاب 5.16) في مخطوط الفاتيكان اليوناني 82.",
    archiveRepositoryEn: "Biblioteca Apostolica Vaticana (Urbinas Graecus 82)",
    archiveRepositoryAr: "مكتبة الفاتيكان الرسولية (Urbinas Graecus 82)",
    originalTextPassage:
      "Παλαιστίνης Συρίας θέσις (Geographia V.16): Καισάρεια Στράτωνος · Ἰόππη · Γάζα · Ἀσκάλων · Νεάπολις · Ἱεροσόλυμα",
    originalTextHighlight: "Παλαιστίνης Συρίας",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "Wikimedia Commons Map",
        labelAr: "الخريطة في ويكيميديا كومنز",
        url: getCommonsFileUrl("Oldest surviving Ptolemaic map of Palestine, from Ptolemy's fourth map of Asia.png"),
      },
      {
        labelEn: "ToposText (Ptolemy V.16)",
        labelAr: "إحداثيات بطليموس (5.16)",
        url: "https://topostext.org/work/209",
      },
    ],
  },
  {
    id: "pausanias-greece-170ce",
    yearSort: 170,
    dateLabelEn: "c. 170 CE",
    dateLabelAr: "نحو 170 م",
    authorEn: "Pausanias",
    authorAr: "باوسانياس",
    workEn: "Description of Greece (Hellados Periegesis)",
    workAr: "وصف بلاد اليونان",
    citation: "Book I.14.7 & Book IX.19.8",
    era: "classical",
    medium: "Classical Manuscript",
    civilizationEn: "Roman Greece",
    civilizationAr: "اليونان الرومانية",
    originalTerm: "Παλαιστίνης (Palaistinēs)",
    originalScriptLabel: "Ancient Greek",
    excerptEn:
      "Praises the famed date-palms of Palestine ('the dates of Palestine') and refers to 'the land of the Hebrews above the Syrians of Palestine.'",
    excerptAr:
      "يمتدح ثمار النخيل الشهيرة في فلسطين («تمور فلسطين»)، ويشير إلى المناطق الداخلية الواقعة خلف سوريي فلسطين.",
    significanceEn:
      "Shows that Palestinian agricultural produce—especially Jericho's prized dates—was celebrated across the Mediterranean by the 2nd century CE.",
    significanceAr:
      "يدل على شهرة المحاصيل الزراعية الفلسطينية—وخاصة تمور أريحا—في أرجاء البحر المتوسط خلال القرن الثاني الميلادي.",
    evidenceProvenance: "manuscript-witness",
    evidenceTypeEn: "Laurentian Greek Codex",
    evidenceTypeAr: "مخطوط لورينتيان اليوناني",
    commonsFile: "Pausanias, Florence, BML, Plut. 56.11.jpg",
    fallbackCommonsFile: "Pausanias Description of Greece (2).jpg",
    imageCaptionEn:
      "Biblioteca Medicea Laurenziana manuscript Plut. 56.11 (Florence), preserving the Greek text of Pausanias's Description of Greece.",
    imageCaptionAr:
      "مخطوط مكتبة لورينتيان بفلورنسا (Plut. 56.11)، الحافظ للنص اليوناني لكتاب «وصف بلاد اليونان» لباوسانياس.",
    archiveRepositoryEn: "Biblioteca Medicea Laurenziana, Florence (Plut. 56.11)",
    archiveRepositoryAr: "مكتبة ميديتشي لورينتيان، فلورنسا (Plut. 56.11)",
    originalTextPassage:
      "φοίνικες τῆς Παλαιστίνης (IX.19.8) · Ἑβραίων τῶν ὑπὲρ Σύρων τῶν Παλαιστίνων (I.14.7)",
    originalTextHighlight: "τῆς Παλαιστίνης",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "Perseus Text (I.14.7)",
        labelAr: "النص في بيرسيوس (1.14.7)",
        url: "https://www.perseus.tufts.edu/hopper/text?doc=Paus.+1.14.7",
      },
      {
        labelEn: "Wikimedia Commons Codex",
        labelAr: "صورة المخطوط في كومنز",
        url: getCommonsFileUrl("Pausanias, Florence, BML, Plut. 56.11.jpg"),
      },
    ],
  },
  {
    id: "eusebius-onomasticon-324ce",
    yearSort: 324,
    dateLabelEn: "c. 311–324 CE",
    dateLabelAr: "نحو 311–324 م",
    authorEn: "Eusebius of Caesarea",
    authorAr: "أوسابيوس القيصري",
    workEn: "Onomasticon & Martyrs of Palestine",
    workAr: "معجم المواضع وشهداء فلسطين",
    citation: "Caesarea Maritima Archives",
    era: "byzantine",
    medium: "Classical Manuscript",
    civilizationEn: "Early Byzantine Palestine",
    civilizationAr: "فلسطين البيزنطية المبكرة",
    originalTerm: "Παλαιστίνη (Palaestina)",
    originalScriptLabel: "Byzantine Greek",
    excerptEn:
      "Composed in the great coastal metropolis of Caesarea Maritima, surveying hundreds of Palestinian towns, villages, roads, and milestones from Galilee to the Naqab.",
    excerptAr:
      "أُلّف في مدينة قيسارية البحرية، ويمسح مئات البلدات والقرى والطرق والمعالم في فلسطين من الجليل حتى النقب.",
    significanceEn:
      "The single most important surviving Late Antique gazetteer of historic Palestine, later translated into Latin by Jerome in Bethlehem.",
    significanceAr:
      "أهم معجم جغرافي متبقٍ لفلسطين في العصر القديم المتأخر، وقد ترجمه القديس جيروم لاحقاً إلى اللاتينية في بيت لحم.",
    evidenceProvenance: "direct-plate",
    evidenceTypeEn: "Codex Vaticanus Gr. 1456 Folio",
    evidenceTypeAr: "ورقة مخطوط الفاتيكان Gr. 1456",
    commonsFile: "Eusebius - Onomasticon - Codex Vaticanus Gr. 1456.jpg",
    imageCaptionEn:
      "Folio from Codex Vaticanus Graecus 1456—the foundational surviving Greek manuscript of Eusebius of Caesarea's Onomasticon of Palestine.",
    imageCaptionAr:
      "ورقة من مخطوط الفاتيكان اليوناني (Codex Vaticanus Gr. 1456)، أصل النص اليوناني المحفوظ لمعجم أوسابيوس القيصري عن مواضع فلسطين.",
    archiveRepositoryEn: "Biblioteca Apostolica Vaticana (Vat. gr. 1456)",
    archiveRepositoryAr: "مكتبة الفاتيكان الرسولية (Vat. gr. 1456)",
    originalTextPassage:
      "πόλις ἐπίσημος Παλαιστίνης Καισάρεια · κώμη ἐν Παλαιστίνῃ (Onomasticon, Caesarea Maritima)",
    originalTextHighlight: "Παλαιστίνῃ",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "Wikimedia Commons Folio",
        labelAr: "ورقة المخطوط في كومنز",
        url: getCommonsFileUrl("Eusebius - Onomasticon - Codex Vaticanus Gr. 1456.jpg"),
      },
      {
        labelEn: "Tertullian Project (Onomasticon)",
        labelAr: "نص المعجم (Onomasticon)",
        url: "https://www.tertullian.org/fathers/eusebius_onomasticon_02_trans.htm",
      },
    ],
  },
  {
    id: "al-baladhuri-869ce",
    yearSort: 869,
    dateLabelEn: "c. 869 CE",
    dateLabelAr: "نحو 869 م",
    authorEn: "Ahmad ibn Yahya al-Baladhuri",
    authorAr: "أحمد بن يحيى البلاذري",
    workEn: "Futuh al-Buldan (Origins of the Islamic State)",
    workAr: "فتوح البلدان",
    citation: "Chapter on the Conquest of Syria & Jund Filastin",
    era: "islamic",
    medium: "Arabic Geography",
    civilizationEn: "Abbasid Caliphate",
    civilizationAr: "الخلافة العباسية",
    originalTerm: "جُنْد فِلَسْطِين (Jund Filastin)",
    originalScriptLabel: "Classical Arabic",
    excerptEn:
      "Documents the administrative district of Jund Filastin—including Lydda, Ar-Ramla (founded as its new capital by Sulayman ibn Abd al-Malik), Bayt al-Maqdis (Jerusalem), Gaza, Ascalon, Nablus, and Jaffa.",
    excerptAr:
      "يوثق جند فلسطين ومدنه الإدارية: اللد، والرملة (التي مصرها سليمان بن عبد الملك عاصمة للجند)، وبيت المقدس، وغزة، وعسقلان، ونابلس، ويافا.",
    significanceEn:
      "Preserves the continuity from Byzantine Palaestina Prima straight into the Arabic administrative province of Jund Filastin.",
    significanceAr:
      "يوثق الانتقال الإداري المتصل من «فلسطين الأولى» البيزنطية إلى «جند فلسطين» في الدولة الإسلامية.",
    evidenceProvenance: "contemporary-witness",
    evidenceTypeEn: "Early Islamic Jund Filastin Coin",
    evidenceTypeAr: "عملة إسلامية مبكرة من جند فلسطين",
    commonsFile: "Arab-Byzantine coin Foss No 92.jpg",
    fallbackCommonsFile: "Baladhuri.JPG",
    imageCaptionEn:
      "7th-century Arab-Byzantine copper fals minted in the province of Filastin (Foss No. 92), contemporary numismatic witness to the administrative district documented in al-Baladhuri's Futuh al-Buldan.",
    imageCaptionAr:
      "فلس نحاسي عربي بيزنطي من القرن السابع الميلادي ضُرب في جند فلسطين (Foss No. 92)، شاهد نقدي معاصر للإقليم الإداري الذي وثقه البلاذري في «فتوح البلدان».",
    archiveRepositoryEn: "Numismatic Archives (Jund Filastin); Leiden / Cairo eds. of Futuh al-Buldan",
    archiveRepositoryAr: "أرشيف المسكوكات (جند فلسطين)؛ طبعة ليدن والقاهرة لفتوح البلدان",
    originalTextPassage:
      "فأقام سليمان بن عبد الملك مدينة الرملة ومصّرها... وذلك من جند فلسطين، وفيه اللد وبيت المقدس وغزة وعسقلان ونابلس ويافا",
    originalTextHighlight: "جند فلسطين",
    originalTextDir: "rtl",
    verificationLinks: [
      {
        labelEn: "Wikimedia Commons Coin",
        labelAr: "صورة العملة في كومنز",
        url: getCommonsFileUrl("Arab-Byzantine coin Foss No 92.jpg"),
      },
      {
        labelEn: "Internet Archive (Futuh al-Buldan)",
        labelAr: "كتاب فتوح البلدان (أرشيف الإنترنت)",
        url: "https://archive.org/details/originsofislamic01bala",
      },
    ],
  },
  {
    id: "al-muqaddasi-985ce",
    yearSort: 985,
    dateLabelEn: "985 CE (375 AH)",
    dateLabelAr: "985 م (375 هـ)",
    authorEn: "Shams al-Din al-Muqaddasi",
    authorAr: "شمس الدين البشّاري المقدسي",
    workEn: "Ahsan al-Taqasim fi Ma'rifat al-Aqalim",
    workAr: "أحسن التقاسيم في معرفة الأقاليم",
    citation: "Dar al-Kotob al-Ilmiyah ed., pp. 143–152",
    era: "islamic",
    medium: "Arabic Geography",
    civilizationEn: "Fatimid / Abbasid Era Palestine",
    civilizationAr: "فلسطين في العصر الفاطمي / العباسي",
    originalTerm: "فِلَسْطِين · فِلَسْطِينِيّ",
    originalScriptLabel: "Classical Arabic",
    excerptEn:
      "\"Ar-Ramla is the capital of Palestine.\" (p. 143) — \"...so the gentleman asked me: are you an Egyptian? I said: No, I am Palestinian!\" — \"Jaffa is small, yet it is the treasury of Palestine and the port of Ar-Ramla.\" (p. 149) — \"They call Nablus 'Little Damascus.'\" (p. 149).",
    excerptAr:
      "«الرَّمْلَةُ قصبةُ فلسطين بهيّة حسنة البناء خفيفة الماء مريّة واسعة الفواكه.» (ص 143) — «ويافا على البحر صغيرة إلّا أنّها خزانة فلسطين وفُرضة الرملة.» (ص 149) — «نابلس في الجبال كثيرة الزيتون يسمّونها دمشق الصغرى.» (ص 149).",
    significanceEn:
      "Born in Jerusalem, al-Muqaddasi authored one of medieval Islam's greatest field geographies. Open the full 358-page Arabic PDF hosted right inside Al-Diwan to read his Palestine chapter starting on page 143!",
    significanceAr:
      "المقدسي ابن القدس وصاحب أدق موسوعة جغرافية ميدانية في التراث الإسلامي. يمكنك فتح نسخة PDF الكاملة (358 صفحة) مباشرة داخل «الديوان» ابتداءً من صفحة 143.",
    historiaPalaestinaeRef: true,
    pdfPageJump: 143,
    evidenceProvenance: "direct-plate",
    evidenceTypeEn: "Local Hosted PDF Scan (pp. 143 & 149)",
    evidenceTypeAr: "مسح محلي من الكتاب المستضاف (ص 143 و149)",
    localImageUrl: "/images/palestine-literature/al-muqaddasi-p143-ramla.jpg",
    localImageLabelEn: "Page 143 — Ar-Ramla & Filastin",
    localImageLabelAr: "صفحة 143 — الرملة وفلسطين",
    secondaryLocalImageUrl: "/images/palestine-literature/al-muqaddasi-p149-gaza-jaffa.jpg",
    secondaryLocalImageLabelEn: "Page 149 — Jaffa, Gaza & Nablus",
    secondaryLocalImageLabelAr: "صفحة 149 — يافا وغزة ونابلس",
    commonsFile: "Ahsan al-Taqasim fi Marifat al-Aqalim (1877).png",
    fallbackCommonsFile: "Regions of Bilad al-Sham by al-Muqaddasi.png",
    imageCaptionEn:
      "Direct page scans extracted from the full 358-page Arabic edition hosted inside Al-Diwan (Dar al-Kotob al-Ilmiyah): page 143 ('Ar-Ramla is the capital of Palestine') and page 149 (Jaffa, Gaza, and Nablus).",
    imageCaptionAr:
      "مسح مباشر من نسخة الكتاب العربية الكاملة (358 صفحة) المستضافة داخل الديوان (طبعة دار الكتب العلمية): صفحة 143 (الرملة قصبة فلسطين) وصفحة 149 (يافا وغزة ونابلس).",
    archiveRepositoryEn: "Al-Diwan Hosted Edition (Dar al-Kotob al-Ilmiyah, pp. 143–152); Leiden 1877 ed.",
    archiveRepositoryAr: "النسخة المستضافة في الديوان (دار الكتب العلمية، ص 143–152)؛ طبعة ليدن 1877",
    originalTextPassage:
      "الرملة قصبة فلسطين بهيّة حسنة البناء خفيفة الماء مريّة واسعة الفواكه... (ص 143) · ويافا على البحر صغيرة إلا أنّها خزانة فلسطين وفُرضة الرملة... ونابلس في الجبال كثيرة الزيتون يسمّونها دمشق الصغرى (ص 149)",
    originalTextHighlight: "قصبة فلسطين",
    originalTextDir: "rtl",
    verificationLinks: [
      {
        labelEn: "Leiden 1877 Edition (Commons)",
        labelAr: "طبعة ليدن 1877 (كومنز)",
        url: getCommonsFileUrl("Ahsan al-Taqasim fi Marifat al-Aqalim (1877).png"),
      },
      {
        labelEn: "Hosted Full PDF",
        labelAr: "ملف PDF الكامل المستضاف",
        url: "/documents/ahsan-al-taqasim-al-muqaddasi.pdf#page=143",
      },
    ],
  },
  {
    id: "yaqut-al-hamawi-1228ce",
    yearSort: 1228,
    dateLabelEn: "1228 CE (626 AH)",
    dateLabelAr: "1228 م (626 هـ)",
    authorEn: "Yaqut al-Hamawi",
    authorAr: "ياقوت الحموي",
    workEn: "Mu'jam al-Buldan (Dictionary of Countries)",
    workAr: "معجم البلدان",
    citation: "Entry: Filastin (فلسطين)",
    era: "islamic",
    medium: "Arabic Geography",
    civilizationEn: "Ayyubid Era",
    civilizationAr: "العصر الأيوبي",
    originalTerm: "فِلَسْطِين (Filastin)",
    originalScriptLabel: "Classical Arabic",
    excerptEn:
      "Defines Filastin as the last of the provinces of al-Sham facing Egypt, its chief cities being Jerusalem, Ar-Ramla, Ascalon, Gaza, Nablus, and Hebron, praising its olives, figs, and fertile plains.",
    excerptAr:
      "يعرّف فلسطين بأنها آخر كور الشام مما يلي مصر، ويعدّد مدنها الكبرى كالقدس والرملة وعسقلان وغزة ونابلس والخليل، مشيداً بزيتونها وتينها وسهولها الخصبة.",
    significanceEn:
      "The standard encyclopedic geographical reference of the medieval Islamic world, preserving detailed village and city entries across Palestine.",
    significanceAr:
      "المرجع الموسوعي الأوسع في الجغرافيا الإسلامية الوسيطة، وحافظ أسماء قرى فلسطين ومدنها وتاريخها.",
    evidenceProvenance: "contemporary-witness",
    evidenceTypeEn: "Medieval Arabic Map Witness",
    evidenceTypeAr: "شاهد خريطة عربية وسيطة",
    commonsFile: "Tabula Rogeriana Muhammad al-Idrisi map of Syria, Palestine, Sinai.png",
    fallbackCommonsFile: "C952 map of ash-Sham by Ibrahim ibn Muhammad Istakhri.jpg",
    imageCaptionEn:
      "Medieval Arabic cartographic witness—al-Idrisi's Tabula Rogeriana sheet (1154 CE) inscribing 'فلسطين' (Filastin) across the same region catalogued in Yaqut al-Hamawi's 1228 CE Mu'jam al-Buldan.",
    imageCaptionAr:
      "شاهد جغرافي عربي وسيط من «نزهة المشتاق» للإدريسي (1154 م) يدوّن اسم «فلسطين» في ذات الإقليم الذي فصّل مدنه ياقوت الحموي في معجم البلدان عام 1228 م.",
    archiveRepositoryEn: "Al-Idrisi Tabula Rogeriana / Mu'jam al-Buldan (Wüstenfeld & Beirut eds.)",
    archiveRepositoryAr: "أطلس الإدريسي؛ معجم البلدان (طبعة فوستنفلد ودار صادر)",
    originalTextPassage:
      "فِلَسْطِين: آخر كور الشام من ناحية مصر، قصبتها بيت المقدس، ومن مشهور مدنها الرملة وعسقلان وغزة ونابلس والخليل",
    originalTextHighlight: "فِلَسْطِين",
    originalTextDir: "rtl",
    verificationLinks: [
      {
        labelEn: "Wikimedia Commons Map",
        labelAr: "خريطة الإدريسي في كومنز",
        url: getCommonsFileUrl("Tabula Rogeriana Muhammad al-Idrisi map of Syria, Palestine, Sinai.png"),
      },
      {
        labelEn: "Shamela (Mu'jam al-Buldan)",
        labelAr: "معجم البلدان (المكتبة الشاملة)",
        url: "https://shamela.ws/book/23735",
      },
    ],
  },
  {
    id: "mujir-al-din-1496ce",
    yearSort: 1496,
    dateLabelEn: "1496 CE (900 AH)",
    dateLabelAr: "1496 م (900 هـ)",
    authorEn: "Mujir al-Din al-Ulaymi",
    authorAr: "مجير الدين العليمي الحنبلي",
    workEn: "Al-Uns al-Jalil bi-Tarikh al-Quds wal-Khalil",
    workAr: "الأنس الجليل بتاريخ القدس والخليل",
    citation: "Chronicle of Jerusalem, Hebron & Filastin",
    era: "islamic",
    medium: "Arabic Geography",
    civilizationEn: "Mamluk Sultanate",
    civilizationAr: "السلطنة المملوكية",
    originalTerm: "أرض فِلَسْطِين (Ard Filastin)",
    originalScriptLabel: "Classical Arabic",
    excerptEn:
      "Written by Jerusalem's own chief qadi, recording every gate, fountain, school, neighborhood, scholar, and endowment across Jerusalem, Hebron, Ar-Ramla, Gaza, and the lands of Filastin.",
    excerptAr:
      "ألّفه قاضي القدس، ووثق فيه كل باب وسبيل ومدرسة وحارة وعالم ووقف في القدس والخليل والرملة وغزة وديار فلسطين.",
    significanceEn:
      "Unmatched primary urban history of late-medieval Palestine, still consulted by historians and architects today.",
    significanceAr:
      "تاريخ عمراني واجتماعي لا نظير له لفلسطين في أواخر العصر المملوكي، لا يزال مرجعاً أساسياً للمؤرخين والمعماريين.",
    evidenceProvenance: "contemporary-witness",
    evidenceTypeEn: "Mamluk Jerusalem Monument Witness",
    evidenceTypeAr: "شاهد معماري مملوكي في القدس",
    commonsFile: "Jerusalem-Chain-Gate-V1-091.jpg",
    fallbackCommonsFile: "مجير الدين العليمي.png",
    imageCaptionEn:
      "Bab al-Silsila (Chain Gate) in Jerusalem's Old City—one of the Mamluk-era gates, schools, and endowments catalogued firsthand by Jerusalem's qadi Mujir al-Din in 1496 CE.",
    imageCaptionAr:
      "باب السلسلة في البلدة القديمة بالقدس، أحد الأبواب والمدارس والأوقاف المملوكية التي وثقها قاضي القدس مجير الدين العليمي عياناً عام 1496 م.",
    archiveRepositoryEn: "Old City of Jerusalem; Al-Uns al-Jalil (Bulaq & Amman eds.)",
    archiveRepositoryAr: "البلدة القديمة بالقدس؛ الأنس الجليل (طبعة بولاق وعمان)",
    originalTextPassage:
      "وذكر ما في بيت المقدس والخليل وسائر أرض فلسطين من المدارس والأبواب والأسبلة والعلماء والأوقاف",
    originalTextHighlight: "أرض فلسطين",
    originalTextDir: "rtl",
    verificationLinks: [
      {
        labelEn: "Wikimedia Commons Photo",
        labelAr: "صورة المعلم في كومنز",
        url: getCommonsFileUrl("Jerusalem-Chain-Gate-V1-091.jpg"),
      },
      {
        labelEn: "Internet Archive (Al-Uns al-Jalil)",
        labelAr: "الأنس الجليل (أرشيف الإنترنت)",
        url: "https://archive.org/details/alunsaljalil01muji",
      },
    ],
  },
  {
    id: "shakespeare-othello-1604ce",
    yearSort: 1604,
    dateLabelEn: "c. 1603–1604 CE",
    dateLabelAr: "نحو 1603–1604 م",
    authorEn: "William Shakespeare",
    authorAr: "ويليام شكسبير",
    workEn: "Othello, the Moor of Venice",
    workAr: "مسرحية عطيل",
    citation: "Act IV, Scene 3, lines 38–39",
    era: "early-modern",
    medium: "Early Print",
    civilizationEn: "Early Modern England",
    civilizationAr: "إنجلترا في عصر النهضة",
    originalTerm: "Palestine",
    originalScriptLabel: "Early Modern English",
    excerptEn:
      "Emilia: \"I know a lady in Venice would have walked barefoot to Palestine for a touch of his nether lip.\"",
    excerptAr:
      "إميليا: «أعرف سيدةً في البندقية كانت لتمشي حافيةً إلى فلسطين من أجل لمسة واحدة من شفته السفلى.»",
    significanceEn:
      "Shows 'Palestine' deeply embedded in the everyday poetic idiom of Renaissance England as the iconic distant destination of pilgrimage and devotion.",
    significanceAr:
      "يُظهر رسوخ اسم «فلسطين» في المخيال الشعري الإنجليزي في عصر النهضة بوصفها وجهة الحج والشوق البعيدة.",
    evidenceProvenance: "direct-plate",
    evidenceTypeEn: "1623 First Folio Scan",
    evidenceTypeAr: "مسح الطبعة الأولى 1623 م",
    commonsFile: "FirstFolioOthello.jpg",
    fallbackCommonsFile: "First Folio- The Tragedy of Othello, the Moore of Venice, p. 1 (22483847107).jpg",
    imageCaptionEn:
      "Original 1623 First Folio printing of William Shakespeare's 'The Tragedie of Othello, the Moore of Venice' (Act IV, Scene 3 prints 'Palestine').",
    imageCaptionAr:
      "الصفحة الأصلية من الطبعة الأولى (First Folio، 1623 م) لمسرحية «عطيل» لويليام شكسبير، حيث يرد اسم «Palestine» في الفصل الرابع، المشهد الثالث.",
    archiveRepositoryEn: "Folger Shakespeare Library / British Library (1623 First Folio)",
    archiveRepositoryAr: "مكتبة فولجر لشكسبير والمكتبة البريطانية (طبعة 1623)",
    originalTextPassage:
      "Æmil. I know a Lady in Venice would have walk'd barefoot to Palestine for a touch of his nether lip. (Act IV, Scene 3)",
    originalTextHighlight: "Palestine",
    originalTextDir: "ltr",
    verificationLinks: [
      {
        labelEn: "Folger Othello (IV.3)",
        labelAr: "نص مسرحية عطيل (مكتبة فولجر)",
        url: "https://www.folger.edu/explore/shakespeares-works/othello/read/4/3/",
      },
      {
        labelEn: "Wikimedia Commons First Folio",
        labelAr: "الطبعة الأولى في كومنز",
        url: getCommonsFileUrl("FirstFolioOthello.jpg"),
      },
    ],
  },
];
