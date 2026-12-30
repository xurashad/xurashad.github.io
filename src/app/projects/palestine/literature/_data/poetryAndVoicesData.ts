export type LitLang = "en" | "ar";

export type AuthorId =
  | "darwish"
  | "kanafani"
  | "alareer"
  | "fadwa-tuqan"
  | "ibrahim-tuqan"
  | "tawfiq-zayyad"
  | "samih-alqasim"
  | "mourid-barghouti"
  | "edward-said"
  | "emile-habibi"
  | "sahar-khalifeh"
  | "mosab-abutooha";

export interface AuthorProfile {
  id: AuthorId;
  nameEn: string;
  nameAr: string;
  years: string;
  birthplaceEn: string;
  birthplaceAr: string;
  roleEn: string;
  roleAr: string;
  bioEn: string;
  bioAr: string;
  accentColor: string;
  featured: boolean;
  portraitCommonsFile?: string;
  fallbackPortraitCommonsFile?: string;
  monogramAr: string;
  signatureLineEn: string;
  signatureLineAr: string;
}

export interface PoemEntry {
  id: string;
  authorId: AuthorId;
  titleEn: string;
  titleAr: string;
  year: string;
  collectionEn: string;
  collectionAr: string;
  themes: string[];
  stanzasEn: string[];
  stanzasAr: string[];
  contextEn: string;
  contextAr: string;
  isFullText: boolean;
}

export interface SayingEntry {
  id: string;
  authorId: AuthorId;
  quoteEn: string;
  quoteAr: string;
  sourceEn: string;
  sourceAr: string;
  year: string;
  theme: string;
  noteEn: string;
  noteAr: string;
}

export const AUTHORS: AuthorProfile[] = [
  {
    id: "darwish",
    nameEn: "Mahmoud Darwish",
    nameAr: "محمود درويش",
    years: "1941–2008",
    birthplaceEn: "Al-Birwa, Galilee",
    birthplaceAr: "البروة، الجليل",
    roleEn: "National Poet of Palestine",
    roleAr: "شاعر فلسطين الكبير",
    bioEn:
      "Born in the Galilean village of Al-Birwa, Mahmoud Darwish transformed displacement, olive groves, memory, and love into some of the most celebrated Arabic poetry of the modern era, publishing more than thirty volumes translated into over twenty languages.",
    bioAr:
      "وُلد محمود درويش في قرية البروة بالجليل، وحوّل تجربة اللجوء والذاكرة والزيتون والحب إلى أحد أعظم المنجزات الشعرية العربية الحديثة، وأصدر أكثر من ثلاثين ديواناً تُرجمت إلى أكثر من عشرين لغة.",
    accentColor: "#F05662",
    featured: true,
    portraitCommonsFile: "MahmoudDarwish.jpg",
    monogramAr: "د",
    signatureLineEn: "We have on this earth what makes life worth living.",
    signatureLineAr: "على هذه الأرض ما يستحقّ الحياة.",
  },
  {
    id: "kanafani",
    nameEn: "Ghassan Kanafani",
    nameAr: "غسان كنفاني",
    years: "1936–1972",
    birthplaceEn: "Acre (Akka)",
    birthplaceAr: "عكا",
    roleEn: "Novelist, Short-Story Master & Critic",
    roleAr: "روائي وأديب وناقد",
    bioEn:
      "Born in Acre and exiled in 1948, Ghassan Kanafani reshaped modern Arabic fiction with stark, luminous novellas including Men in the Sun (1963) and Returning to Haifa (1969), and coined the term 'resistance literature' to honor Palestinian writers preserving culture under occupation.",
    bioAr:
      "وُلد غسان كنفاني في عكا وهُجّر عام 1948، وشكّل علامة فارقة في الرواية العربية الحديثة بأعمال خالدة مثل «رجال في الشمس» (1963) و«عائد إلى حيفا» (1969)، كما صاغ مصطلح «أدب المقاومة» توثيقاً لدور الكلمة في صون الهوية والذاكرة.",
    accentColor: "#E8BE68",
    featured: true,
    portraitCommonsFile: "Ghassan Kanafani.jpg",
    monogramAr: "ك",
    signatureLineEn: "Man, in the end, is a cause.",
    signatureLineAr: "الإنسان في نهاية المطاف قضية.",
  },
  {
    id: "alareer",
    nameEn: "Refaat Alareer",
    nameAr: "رفعت العرعير",
    years: "1979–2023",
    birthplaceEn: "Shuja'iyya, Gaza City",
    birthplaceAr: "الشجاعية، غزة",
    roleEn: "Poet, Professor & Storyteller",
    roleAr: "شاعر وأكاديمي وراوٍ",
    bioEn:
      "Professor of English literature at the Islamic University of Gaza, co-founder of We Are Not Numbers, and editor of Gaza Writes Back (2014). Killed in an airstrike in December 2023, his final poem 'If I Must Die' became a global testament to hope, humanity, and storytelling.",
    bioAr:
      "أستاذ الأدب الإنجليزي في الجامعة الإسلامية بغزة، وأحد مؤسسي مشروع «نحن لسنا أرقاماً»، ومحرر أنطولوجيا «غزة تردّ بالكتابة» (2014). استشهد في قصف جوي في ديسمبر 2023، فصارت قصيدته «إن كان لا بدّ لي أن أموت» شهادة عالمية على الأمل والحكاية.",
    accentColor: "#8AB070",
    featured: true,
    monogramAr: "ع",
    signatureLineEn: "If I must die, let it bring hope, let it be a tale.",
    signatureLineAr: "إن كان لا بدّ لي أن أموت، فليبعث موتي أملاً، وليكن حكاية.",
  },
  {
    id: "fadwa-tuqan",
    nameEn: "Fadwa Tuqan",
    nameAr: "فدوى طوقان",
    years: "1917–2003",
    birthplaceEn: "Nablus",
    birthplaceAr: "نابلس",
    roleEn: "Pioneer of Modern Palestinian Verse",
    roleAr: "شاعرة فلسطين",
    bioEn:
      "Celebrated as the 'Poetess of Palestine,' Fadwa Tuqan bridged intimate lyricism and steadfast attachment to the land, leaving unforgettable elegies and her acclaimed autobiography A Mountainous Journey.",
    bioAr:
      "لُقبت بشاعرة فلسطين، وجمعت في شعرها بين الوجدان الشخصي الرقيق والالتصاق العميق بتراب الوطن، وتركت دواوين مؤثرة وسيرتها الذاتية الشهيرة «رحلة جبلية، رحلة صعبة».",
    accentColor: "#D97F8A",
    featured: false,
    portraitCommonsFile: "لوحة لفدوى طوقان في نابلس.jpg",
    monogramAr: "ف",
    signatureLineEn: "It is enough for me to remain in the embrace of my homeland.",
    signatureLineAr: "كفاني أظلّ بحضن بلادي تراباً وعشباً وزهرة.",
  },
  {
    id: "ibrahim-tuqan",
    nameEn: "Ibrahim Tuqan",
    nameAr: "إبراهيم طوقان",
    years: "1905–1941",
    birthplaceEn: "Nablus",
    birthplaceAr: "نابلس",
    roleEn: "Poet & Educator",
    roleAr: "شاعر ومعلّم",
    bioEn:
      "Elder brother of Fadwa Tuqan and one of the foundational patriotic voices of 1930s Palestine. His luminous 1934 anthem 'Mawtini' (My Homeland) resonates across the entire Arab world to this day.",
    bioAr:
      "الأخ الأكبر لفدوى طوقان وأحد أعمدة الشعر الوطني الفلسطيني في ثلاثينيات القرن العشرين. كتب قصيدة «موطني» عام 1934 فغدت نشيداً يتردد صداه في وجدان العالم العربي أجمع.",
    accentColor: "#D4A459",
    featured: false,
    portraitCommonsFile: "Ibrahim Touqan.jpg",
    fallbackPortraitCommonsFile: "Ibrahim Abdelfattah Toukan.jpg",
    monogramAr: "إ",
    signatureLineEn: "Glory and beauty, sublimity and splendor are in your hills.",
    signatureLineAr: "الجلال والجمال والسناء والبهاء في رُباك.",
  },
  {
    id: "tawfiq-zayyad",
    nameEn: "Tawfiq Zayyad",
    nameAr: "توفيق زياد",
    years: "1929–1994",
    birthplaceEn: "Nazareth",
    birthplaceAr: "الناصرة",
    roleEn: "Poet of Steadfastness & Mayor of Nazareth",
    roleAr: "شاعر الصمود ورئيس بلدية الناصرة",
    bioEn:
      "A cornerstone of Palestinian sumud literature, Tawfiq Zayyad wrote 'Here We Shall Stay' ('Unadikum' / 'Ka'annana Ishruna Mustahil'), articulating rooted endurance across Lydda, Ramla, and the Galilee.",
    bioAr:
      "أحد أبرز رموز شعر الصمود والبقاء في الأرض، وصاحب القصيدة المدوية «هنا باقون» (كأننا عشرون مستحيل) التي جسّدت التجذر في اللد والرملة والجليل.",
    accentColor: "#C85A53",
    featured: false,
    portraitCommonsFile: "Tawfiq Ziad (00360135).jpg",
    monogramAr: "ت",
    signatureLineEn: "Here—upon your chests—we remain like a wall.",
    signatureLineAr: "هنا.. على صدوركم، باقون كالجدار.",
  },
  {
    id: "samih-alqasim",
    nameEn: "Samih al-Qasim",
    nameAr: "سميح القاسم",
    years: "1939–2014",
    birthplaceEn: "Al-Rama, Galilee",
    birthplaceAr: "الرامة، الجليل",
    roleEn: "Poet of Dignity & Resistance",
    roleAr: "شاعر الكرامة والمقاومة",
    bioEn:
      "Prolific poet, journalist, and playwright whose rhythmic, defiant verse—including 'Upright I Walk'—became part of the shared memory and music of generations across the Levant.",
    bioAr:
      "شاعر وكاتب غزير الإنتاج، غدت قصائده الإيقاعية المهيبة—وفي مقدمتها «منتصب القامة أمشي»—جزءاً راسخاً من الذاكرة والغناء العربي في بلاد الشام.",
    accentColor: "#9AB87A",
    featured: false,
    portraitCommonsFile: "Samih al-qasim.jpg",
    monogramAr: "س",
    signatureLineEn: "Upright in stature I walk, head held high I walk.",
    signatureLineAr: "منتصب القامة أمشي، مرفوع الهامة أمشي.",
  },
  {
    id: "mourid-barghouti",
    nameEn: "Mourid Barghouti",
    nameAr: "مريد البرغوثي",
    years: "1944–2021",
    birthplaceEn: "Deir Ghassaneh, Ramallah",
    birthplaceAr: "دير غسانة، رام الله",
    roleEn: "Poet & Memoirist",
    roleAr: "شاعر وكاتب سيرة",
    bioEn:
      "Winner of the Naguib Mahfouz Medal for Literature for his luminous memoir I Saw Ramallah (1997), Mourid Barghouti wrote with surgical tenderness about exile, return, and ordinary details of home.",
    bioAr:
      "حاز جائزة نجيب محفوظ للأدب عن سيرته البديعة «رأيت رام الله» (1997)، وكتب بشاعرية هادئة وعميقة عن المنفى والعودة وتفاصيل البيت اليومية.",
    accentColor: "#C9A66B",
    featured: false,
    portraitCommonsFile: "Mourid Barghouti.JPG",
    monogramAr: "م",
    signatureLineEn: "I saw Ramallah, and carried it across thirty years of exile.",
    signatureLineAr: "رأيت رام الله وحملتها عبر ثلاثين عاماً من الغربة.",
  },
  {
    id: "edward-said",
    nameEn: "Edward Said",
    nameAr: "إدوارد سعيد",
    years: "1935–2003",
    birthplaceEn: "Jerusalem",
    birthplaceAr: "القدس",
    roleEn: "Literary Critic & Public Intellectual",
    roleAr: "ناقد أدبي ومفكر عالمي",
    bioEn:
      "University Professor at Columbia University and author of Orientalism (1978), The Question of Palestine (1979), and Out of Place (1999). Said championed the Palestinian 'permission to narrate' on the world stage.",
    bioAr:
      "أستاذ الأدب المقارن بجامعة كولومبيا ومؤلف «الاستشراق» (1978) و«مسألة فلسطين» (1979) و«خارج المكان» (1999). كرّس فكره للدفاع عن حق الفلسطيني في السرد والرواية.",
    accentColor: "#B38A58",
    featured: false,
    portraitCommonsFile: "Edward Said (cropped).jpg",
    monogramAr: "أ",
    signatureLineEn: "Facts require a human narrative to absorb and circulate them.",
    signatureLineAr: "تحتاج الوقائع إلى سردية إنسانية عادلة تحفظها.",
  },
  {
    id: "emile-habibi",
    nameEn: "Emile Habibi",
    nameAr: "إميل حبيبي",
    years: "1922–1996",
    birthplaceEn: "Haifa",
    birthplaceAr: "حيفا",
    roleEn: "Satirist, Novelist & Journalist",
    roleAr: "روائي وساخر وصحفي",
    bioEn:
      "Author of The Secret Life of Saeed: The Pessoptimist (1974), a classic of dark Arabic satire. He asked that only three words be carved on his tombstone in Haifa: 'I remained in Haifa.'",
    bioAr:
      "مؤلف الرواية الساخرة الخالدة «الوقائع الغريبة في اختفاء سعيد أبي النحس المتشائل» (1974)، وأوصى بأن يُنقش على شاهد قبره في حيفا عبارة واحدة: «باقٍ في حيفا».",
    accentColor: "#7F9B82",
    featured: false,
    portraitCommonsFile: "Emile Habibi.jpg",
    monogramAr: "ح",
    signatureLineEn: "I remained in Haifa.",
    signatureLineAr: "باقٍ في حيفا.",
  },
  {
    id: "sahar-khalifeh",
    nameEn: "Sahar Khalifeh",
    nameAr: "سحر خليفة",
    years: "b. 1941",
    birthplaceEn: "Nablus",
    birthplaceAr: "نابلس",
    roleEn: "Novelist & Feminist Pioneer",
    roleAr: "روائية ورائدة أدبية",
    bioEn:
      "Often regarded as the foremost Palestinian woman novelist, Sahar Khalifeh portrays daily life, labor, social transformation, and women's resilience in Nablus in works like Wild Thorns (1976).",
    bioAr:
      "تُعد من أبرز الروائيات العربيات والفلسطينيات، وقد صوّرت بصدق وعمق الحياة اليومية وتحولات المجتمع وصمود المرأة في نابلس عبر روايات خالدة مثل «الصبّار» (1976).",
    accentColor: "#CF7B6F",
    featured: false,
    monogramAr: "ص",
    signatureLineEn: "She likes Nablus. I am returning to Nablus.",
    signatureLineAr: "إنها تحب نابلس، وأنا عائد إلى نابلس.",
  },
  {
    id: "mosab-abutooha",
    nameEn: "Mosab Abu Toha",
    nameAr: "مصعب أبو توهة",
    years: "b. 1992",
    birthplaceEn: "Al-Shati Refugee Camp, Gaza",
    birthplaceAr: "مخيم الشاطئ، غزة",
    roleEn: "Poet, Essayist & Librarian",
    roleAr: "شاعر ومقالاتي وأمين مكتبة",
    bioEn:
      "Founder of the Edward Said Library in Gaza and winner of the 2023 American Book Award for Things You May Find Hidden in My Ear, carrying contemporary Gazan verse to international audiences.",
    bioAr:
      "مؤسس مكتبة إدوارد سعيد العامة في غزة، والحائز على جائزة الكتاب الأمريكي (2023) عن ديوانه «أشياء قد تجدها مخبّأة في أذني»، ممثلاً صوتاً معاصراً مؤثراً من غزة.",
    accentColor: "#7FA69A",
    featured: false,
    portraitCommonsFile: "PXL 20241025 131527352.MP~2.jpg",
    monogramAr: "م",
    signatureLineEn: "When you open my ear, touch it gently. My mother's voice lingers inside.",
    signatureLineAr: "حين تفتح أذني، المسها برفق؛ فصوت أمي ما زال يتردد فيها.",
  },
];

export const POEMS: PoemEntry[] = [
  {
    id: "darwish-on-this-earth",
    authorId: "darwish",
    titleEn: "On This Earth What Makes Life Worth Living",
    titleAr: "على هذه الأرض ما يستحقّ الحياة",
    year: "1986",
    collectionEn: "Fewer Roses (Ward Aqall)",
    collectionAr: "ديوان ورد أقلّ",
    themes: ["Homeland", "Hope", "Beauty", "Defiance"],
    isFullText: true,
    stanzasAr: [
      "عَلَى هَذِهِ الأَرْضِ مَا يَسْتَحِقُّ الحَياةْ:\nتَرَدُّدُ إبريلَ،\nرَائِحَةُ الخُبْزِ فِي الفجْرِ،\nآراءُ امْرأَةٍ فِي الرِّجالِ،\nكِتَابَاتُ أَسْخِيْلِيوس،\nأَوَّلُ الحُبِّ،\nعُشْبٌ عَلَى حَجَرٍ،\nأُمَّهاتٌ تَقِفْنَ عَلَى خَيْطِ نَايٍ،\nوَخَوْفُ الغُزَاةِ مِنَ الذِّكْرياتْ.",
      "عَلَى هَذِهِ الأَرْضِ مَا يَسْتَحِقُّ الحَيَاةْ:\nنِهَايَةُ أَيلُولَ،\nسَيِّدَةٌ تَتْرُكُ الأَرْبَعِينَ بِكَامِلِ مِشْمِشِهَا،\nسَاعَةُ الشَّمْسِ فِي السَّجْنِ،\nغَيْمٌ يُقَلِّدُ سِرْباً مِنَ الكَائِنَاتِ،\nهُتَافَاتُ شَعْبٍ لِمَنْ يَصْعَدُونَ إِلَى حَتْفِهِمْ بَاسِمِينَ،\nوَخَوْفُ الطُّغَاةِ مِنَ الأُغْنِيَاتْ.",
      "عَلَى هَذِهِ الأَرْضِ مَا يَسْتَحِقُّ الحَيَاةْ:\nعَلَى هَذِهِ الأَرْضِ سَيِّدَةُ الأَرْضِ،\nأُمُّ البِدَايَاتِ،\nأُمُّ النِّهَايَاتِ.\nكَانَتْ تُسَمَّى فِلِسْطِين.\nصَارَتْ تُسَمَّى فِلِسْطِين.\nسَيِّدَتِي:\nأَسْتَحِقُّ، لِأَنَّكِ سَيِّدَتِي،\nأَسْتَحِقُّ الحَيَاةْ.",
    ],
    stanzasEn: [
      "We have on this earth what makes life worth living:\nApril's hesitation,\nthe aroma of bread at dawn,\na woman's point of view about men,\nthe works of Aeschylus,\nthe beginning of love,\ngrass on a stone,\nmothers living on a flute's sigh,\nand the invaders' fear of memories.",
      "We have on this earth what makes life worth living:\nthe final days of September,\na woman keeping her forties ripe with all her apricots,\nthe hour of sunlight in prison,\na cloud imitating a flock of creatures,\nthe people's applause for those who face their fate smiling,\nand the tyrants' fear of songs.",
      "We have on this earth what makes life worth living:\non this earth, the lady of earth,\nthe mother of all beginnings,\nthe mother of all endings.\nShe was called Palestine.\nShe became called Palestine.\nMy lady: because you are my lady,\nI deserve life.",
    ],
    contextEn:
      "Published in 1986 in Fewer Roses (Ward Aqall), this celebrated lyric gathers ordinary sensory joys—dawn bread, grass on stone, April hesitation—and sets them directly against erasure, closing with the unforgettable affirmation of Palestine's unbroken name.",
    contextAr:
      "نُشرت عام 1986 في ديوان «ورد أقل»، وتحتفي بتفاصيل الحياة اليومية البسيطة—رائحة الخبز عند الفجر، وعشب على حجر—لتؤكد أن الذاكرة والأغنية أقوى من الغزاة، قبل أن تُختتم بإعلان اسم فلسطين الأزلي.",
  },
  {
    id: "darwish-think-of-others",
    authorId: "darwish",
    titleEn: "Think of Others",
    titleAr: "فكّر بغيرك",
    year: "2005",
    collectionEn: "Like Almond Blossoms or Farther",
    collectionAr: "ديوان كزهر اللوز أو أبعد",
    themes: ["Empathy", "Humanity", "Solidarity"],
    isFullText: true,
    stanzasAr: [
      "أَنتَ تُعِدُّ فطورَكَ، فكِّر بغيركَ\n[لا تَنْسَ قُوتَ الحمامْ]",
      "وأَنتَ تخوضُ حروبَكَ، فكِّر بغيركَ\n[لا تَنْسَ مَنْ يطلبون السلامْ]",
      "وأَنتَ تُسدِّدُ فاتورةَ الماء، فكِّر بغيركَ\n[مَنْ يرضَعُون الغمامْ]",
      "وأَنتَ تعودُ إلى البيت، بيِتكَ، فكِّر بغيركَ\n[لا تنسَ شعبَ الخيامْ]",
      "وأَنت تنام وتُحصي الكواكبَ، فكِّر بغيركَ\n[ثَمَّةَ مَنْ لم يجد حيّزاً للمنامْ]",
      "وأَنتَ تحرِّرُ نفسك بالاستعارات، فكِّر بغيركَ\n[مَنْ فَقَدُوا حَقَّهم في الكلامْ]",
      "وأَنتَ تفكِّر بالآخرين البعيدين، فكِّر بنفسك\n[قُلْ: ليتني شمعةٌ في الظلامْ]",
    ],
    stanzasEn: [
      "As you prepare your breakfast, think of others\n[do not forget the pigeon's food].",
      "As you conduct your wars, think of others\n[do not forget those who seek peace].",
      "As you pay your water bill, think of others\n[those who are nursed by clouds].",
      "As you return home, to your home, think of others\n[do not forget the people of the camps].",
      "As you sleep and count the stars, think of others\n[those who have nowhere to sleep].",
      "As you liberate yourself in metaphor, think of others\n[those who have lost the right to speak].",
      "As you think of others far away, think of yourself\n[and say: 'If only I were a candle in the dark'].",
    ],
    contextEn:
      "One of Darwish's late humanitarian masterpieces from Like Almond Blossoms or Farther (2005). Each couplet mirrors a quiet domestic act with empathy for the displaced and silenced, ending on a humble wish to be light rather than rhetoric.",
    contextAr:
      "من أشهر قصائد محمود درويش الإنسانية في ديوانه المتأخر «كزهر اللوز أو أبعد» (2005). توازن كل مقطوعة بين فعل يومي بسيط والتفكير في المشرّدين والمنسيين، لتُختتم بأمنية متواضعة بأن يكون الإنسان شمعة في الظلام.",
  },
  {
    id: "darwish-identity-card",
    authorId: "darwish",
    titleEn: "Identity Card (Write Down: I Am an Arab)",
    titleAr: "بطاقة هوية (سجّل أنا عربي)",
    year: "1964",
    collectionEn: "Leaves of Olives (Awraq al-Zaytun)",
    collectionAr: "ديوان أوراق الزيتون",
    themes: ["Identity", "Roots", "Dignity", "Defiance"],
    isFullText: true,
    stanzasAr: [
      "سجِّلْ.. أنا عربي\nورقمُ بطاقتي خمسونَ ألفْ\nوأطفالي ثمانيةٌ\nوتاسعُهم.. سيأتي بعدَ صيفْ!\nفهلْ تغضبْ؟",
      "سجِّلْ.. أنا عربي\nوأعملُ مع رفاقِ الكدحِ في محجرْ\nوأطفالي ثمانيةٌ\nأسلُّ لهمْ رغيفَ الخبزِ، والأثوابَ والدفترْ\nمن الصخرِ..\nولا أتوسَّلُ الصدقاتِ من بابِكْ\nولا أصغرْ.. أمامَ بلاطِ أعتابكْ\nفهل تغضب؟",
      "سجِّلْ.. أنا عربي\nأنا اسم بلا لقبِ\nصَبورٌ في بلادٍ كلُّ ما فيها.. يعيشُ بفَوْرةِ الغضبِ\nجذوري.. قبلَ ميلادِ الزمانِ رستْ\nوقبلَ تفتّحِ الحقبِ\nوقبلَ السِّروِ والزيتونِ.. وقبلَ ترعرعِ العشبِ",
      "أبي من أسرةِ المحراثِ.. لا من سادةٍ نجبِ\nوجدي كان فلاحاً.. بلا حسبٍ.. ولا نسبِ!\nيعلمني شموخَ الشمسِ قبلَ قراءةِ الكتبِ\nوبيتي كوخُ ناطورٍ.. من الأعوادِ والقصبِ\nأفلا ترضيكَ منزلتي؟\nأنا اسمٌ بلا لقبْ!",
      "سجِّلْ.. أنا عربي\nولونُ الشعرِ.. فحميٌّ\nولونُ العينِ.. بنيٌّ\nوميزاتي:\nعلى رأسي عقالٌ فوقَ كوفيّهْ\nوكفّي صلبةٌ كالصخرِ.. تخمشُ من يلامسها\nوعنواني:\nأنا من قريةٍ عزلاءَ منسيّهْ\nشوارعُها بلا أسماءْ\nوكلُّ رجالها.. في الحقلِ والمحجرْ\nفهل تغضب؟",
      "سجِّلْ.. أنا عربي\nسلبتَ كرومَ أجدادي\nوأرضاً كنتُ أفلحُها.. أنا وجميعُ أولادي\nولم تتركْ لنا.. ولكلِّ أحفادي..\nسوى هذي الصخورِ..\nفهل ستأخذُها حكومتكم.. كما قيلا؟!",
      "إذنْ..\nسجِّلْ.. برأسِ الصفحةِ الأولى:\nأنا لا أكرهُ الناسَ.. ولا أسطو على أحدْ\nولكني.. إذا ما جعتُ..\nآكلُ لحمَ مغتصبي!\nحذارِ.. حذارِ.. من جوعي.. ومن غضبي!",
    ],
    stanzasEn: [
      "Write down!\nI am an Arab\nAnd my identity card number is fifty thousand\nI have eight children\nAnd the ninth will come after a summer\nWill you be angry?",
      "Write down!\nI am an Arab\nWorking with fellow workers in a quarry\nI have eight children\nI get them bread, clothes, and notebooks\nFrom the rocks...\nI do not supplicate charity at your doors\nNor do I belittle myself at your doorstep\nSo will you be angry?",
      "Write down!\nI am an Arab\nI am a name without a title\nSteadfast in a land where everything lives in a surge of anger\nMy roots were entrenched before the birth of time,\nBefore the opening of the eras,\nBefore the cypress and the olive trees, and before the grass grew.",
      "My father is from the family of the plow, not from privileged lords,\nAnd my grandfather was a peasant without lineage or rank!\nHe taught me the pride of the sun before reading books,\nAnd my house is a watchman's hut made of reeds and stalks.\nDoes my status satisfy you?\nI am a name without a title!",
      "Write down!\nI am an Arab\nThe color of my hair: coal black\nThe color of my eyes: brown\nMy distinguishing features:\nA headband over a keffiyeh upon my head\nMy palm is hard as rock, scratching whoever touches it\nAnd my address:\nI am from a defenseless, forgotten village\nWhose streets have no names\nAnd all its men are in the fields and the quarry.\nWill you be angry?",
      "Write down!\nI am an Arab\nYou have stolen the orchards of my ancestors\nAnd the land which I cultivated along with all my children\nAnd you left nothing for us and all my grandchildren\nExcept these rocks...\nSo will your government take them too, as it has been said?",
      "Therefore!\nWrite down on the top of the first page:\nI do not hate people, nor do I encroach on anyone,\nBut if I become hungry\nThe usurper's flesh will be my food!\nBeware... beware... of my hunger and my anger!",
    ],
    contextEn:
      "Written when Darwish was just 22 years old under military administration in Nazareth, this poem turned a bureaucratic identity check into a fierce declaration of dignity, ancestral labor, and rooted belonging.",
    contextAr:
      "كتبها درويش وهو في الثانية والعشرين من عمره في ظل الحكم العسكري، فحوّل لحظة التفتيش الإداري إلى إعلان خالد للكرامة وجذور الأرض التي سبقت التاريخ.",
  },
  {
    id: "darwish-to-my-mother",
    authorId: "darwish",
    titleEn: "To My Mother",
    titleAr: "إلى أمي",
    year: "1966",
    collectionEn: "A Lover from Palestine",
    collectionAr: "ديوان عاشق من فلسطين",
    themes: ["Memory", "Family", "Exile", "Longing"],
    isFullText: false,
    stanzasAr: [
      "أحنّ إلى خبز أمّي\nوقهوة أمّي\nولمسة أمّي..\nوتكبر فيّ الطفولة\nيوماً على صدر يوم\nوأعشق عمري لأنّي\nإذا متّ\nأخجل من دمع أمّي!",
      "خذيني، إذا عدت يوماً\nوشاحاً لهدبك\nوغطّي عظامي بعشب\nتعمّد من طهر كعبك\nوشدّي وثاقي..\nبخصلة شعر..\nبخيط يلوّح في ذيل ثوبك..",
    ],
    stanzasEn: [
      "I long for my mother's bread\nMy mother's coffee\nHer touch...\nChildhood grows in me\nDay after day\nAnd I cherish my life because\nIf I die,\nI would feel ashamed of my mother's tears!",
      "Take me, if I return one day,\nAs a veil for your eyelashes;\nCover my bones with grass\nBaptized by your pure heel,\nAnd bind my bond...\nWith a lock of your hair,\nWith a thread fluttering from the hem of your dress...",
    ],
    contextEn:
      "Written in 1966 while Darwish was imprisoned in Haifa, and immortalized musically by Marcel Khalife. The opening stanzas remain among the most beloved lines of Arabic poetry across the entire world.",
    contextAr:
      "كتبها عام 1966 في سجن حيفا، وخلّدها مارسيل خليفة لحناً وغناءً، فغدت من أكثر القصائد العربية حفظاً وترديداً في الوجدان الجمعي.",
  },
  {
    id: "darwish-earth-is-closing",
    authorId: "darwish",
    titleEn: "The Earth Is Closing on Us",
    titleAr: "تضيق بنا الأرض",
    year: "1986",
    collectionEn: "Fewer Roses (Ward Aqall)",
    collectionAr: "ديوان ورد أقلّ",
    themes: ["Exile", "Steadfastness", "Homeland"],
    isFullText: false,
    stanzasAr: [
      "تَضيقُ بنا الأرضُ. تحشُرنا في الممرّ الأخيرِ، فنَخلعُ أعضاءَنا كَيْ نمرَّ.\nوتعصرُنا الأرضُ. يا ليتنا قمحُها كي نموتَ ونحيا.\nويا ليتَها أمُّنا كيْ ترحمَنا أمُّنا.",
      "إلى أينَ نذهبُ بعدَ الحدودِ الأخيرةِ؟\nأين تطيرُ العصافيرُ بعدَ السماءِ الأخيرةِ؟\nأينَ تنامُ النباتاتُ بعدَ الهواءِ الأخيرِ؟\nسنكتبُ أسماءَنا بالبخارِ القرمزيِّ،\nونقطعُ يدَ النشيدِ لكي يكتملَ لحمُنا!",
    ],
    stanzasEn: [
      "The earth is closing on us, pushing us through the last passage,\nand we tear off our limbs to pass through.\nThe earth is squeezing us. I wish we were its wheat so we could die and live again.\nI wish the earth was our mother so she'd be kind to us.",
      "Where should we go after the last frontiers?\nWhere should the birds fly after the last sky?\nWhere should the plants sleep after the last breath of air?\nWe will write our names with scarlet steam,\nand sever the hand of the song so our flesh completes it.",
    ],
    contextEn:
      "A cornerstone of Darwish's 1986 collection Fewer Roses, whose unforgettable line 'Where should the birds fly after the last sky?' later inspired Edward Said's classic photographic book After the Last Sky.",
    contextAr:
      "من أبرز قصائد ديوان «ورد أقل» (1986)، وقد استلهم إدوارد سعيد من بيتها الشهير «أين تطير العصافير بعد السماء الأخيرة؟» عنوان كتابه المعروف «بعد السماء الأخيرة».",
  },
  {
    id: "darwish-lover-from-palestine",
    authorId: "darwish",
    titleEn: "A Lover from Palestine (Excerpt)",
    titleAr: "عاشق من فلسطين (مقطع)",
    year: "1966",
    collectionEn: "A Lover from Palestine",
    collectionAr: "ديوان عاشق من فلسطين",
    themes: ["Love", "Homeland", "Heritage"],
    isFullText: false,
    stanzasAr: [
      "عيونكِ شوكةٌ في القلبِ\nتوجعني.. وأعبدُها\nوأحميها من الريحِ\nوأغمدُها وراءَ الليلِ والأوجاعِ.. أغمدُها\nفيُشعلُ جرحُها ضوءَ المصابيحِ\nويجعلُ حاضري غَدَها",
      "فلسطينيةُ العينينِ والوشمِ\nفلسطينيةُ الاسمِ\nفلسطينيةُ الأحلامِ والهمِّ\nفلسطينيةُ المنديلِ والقدمينِ والجسمِ\nفلسطينيةُ الكلماتِ والصمتِ\nفلسطينيةُ الصوتِ\nفلسطينيةُ الميلادِ والموتِ!",
    ],
    stanzasEn: [
      "Your eyes are a thorn in my heart\nIt hurts me... and I worship it\nI shield it from the wind\nAnd sheathe it beyond night and pain...\nIts wound ignites the light of lanterns\nAnd turns my present into her tomorrow.",
      "Palestinian of eyes and tattoo,\nPalestinian of name,\nPalestinian of dreams and sorrow,\nPalestinian of kerchief, feet, and body,\nPalestinian of words and silence,\nPalestinian of voice,\nPalestinian of birth and death!",
    ],
    contextEn:
      "The title poem of Darwish's iconic 1966 collection, fusing romantic devotion with love for a homeland whose very landscape, language, and memory reside in the beloved.",
    contextAr:
      "قصيدة العنوان في ديوان «عاشق من فلسطين» (1966)، وفيها يمتزج الغزل بعشق الوطن حتى تغدو ملامح الحبيبة وشم الأرض وذاكرتها.",
  },
  {
    id: "alareer-if-i-must-die",
    authorId: "alareer",
    titleEn: "If I Must Die",
    titleAr: "إن كان لا بدّ لي أن أموت",
    year: "2023",
    collectionEn: "Final Poem (Gaza, November 2023)",
    collectionAr: "قصيدة غزة الأخيرة (نوفمبر 2023)",
    themes: ["Hope", "Storytelling", "Gaza", "Legacy"],
    isFullText: true,
    stanzasEn: [
      "If I must die,\nyou must live\nto tell my story\nto sell my things\nto buy a piece of cloth\nand some strings,\n(make it white with a long tail)\nso that a child, somewhere in Gaza\nwhile looking heaven in the eye\nawaiting his dad who left in a blaze—\nand bid no one farewell\nnot even to his flesh\nnot even to himself—\nsees the kite, my kite you made, flying up above\nand thinks for a moment an angel is there\nbringing back love.",
      "If I must die\nlet it bring hope\nlet it be a tale.",
    ],
    stanzasAr: [
      "إن كان لا بدّ لي أن أموت\nفلا بدّ أن تعيش أنت\nلتروي حكايتي\nلتبيع أشيائي\nلتشتري قطعة قماش\nوبعض الخيوط\n(اصنعها بيضاء بذيل طويل)\nحتى إذا ما نظر طفلٌ ما في غزة\nمحدّقاً في عين السماء\nينتظر أباه الذي رحل في لهيب النار—\nدون أن يودّع أحداً\nولا حتى جسده\nولا حتى نفسه—\nيرى الطائرة الورقية، طائرتي التي صنعتها، تحلّق في الأعالي\nفيظنّ للحظة أنّ ملاكاً هناك\nيعيد إليه الحبّ.",
      "إن كان لا بدّ لي أن أموت\nفليبعث موتي أملاً\nوليكن حكاية.",
    ],
    contextEn:
      "Pinned by Dr. Refaat Alareer on November 1, 2023—five weeks before he was killed in an Israeli airstrike in Gaza alongside his brother, sister, and four nephews. Translated into dozens of languages and read worldwide as an emblem of Palestinian hope and storytelling.",
    contextAr:
      "نشرها الدكتور رفعت العرعير وثبّتها على صفحته في 1 نوفمبر 2023، قبل استشهاده بخمسة أسابيع في قصف استهدف منزل شقيقته في غزة. تُرجمت إلى عشرات اللغات وغدت رمزاً عالمياً للأمل والحكاية الفلسطينية.",
  },
  {
    id: "ibrahim-tuqan-mawtini",
    authorId: "ibrahim-tuqan",
    titleEn: "Mawtini (My Homeland)",
    titleAr: "موطني",
    year: "1934",
    collectionEn: "Diwan Ibrahim Tuqan",
    collectionAr: "ديوان إبراهيم طوقان",
    themes: ["Homeland", "Freedom", "Dignity"],
    isFullText: true,
    stanzasAr: [
      "مَوْطِني.. مَوْطِني\nالجلالُ والجمالُ والسَّناءُ والبهاءُ في رُباكْ.. في رُباكْ\nوالحياةُ والنجاةُ والهناءُ والرجاءُ في هواكْ.. في هواكْ\nهل أراكْ.. هل أراكْ\nسالماً منعَّماً وغانماً مكرَّماً؟\nهل أراكْ.. في عُلاكْ.. تبلغ السِّماكْ؟.. تبلغ السِّماكْ؟",
      "مَوْطِني.. مَوْطِني\nالشبابُ لن يكلَّ همُّهُ أن تستقِلَّ أو يبيدْ\nنستقي من الردى ولن نكون للعدا كالعبيد.. كالعبيد\nلا نريدْ.. لا نريدْ.. ذلَّنا المؤبَّدا وعيشَنا المنكَّدا\nلا نريدْ.. بل نُعيدْ.. مجدَنا التليدْ.. مجدَنا التليدْ",
      "مَوْطِني.. مَوْطِني\nالحسامُ واليراعُ لا الكلامُ والنزاعُ رمزُنا.. رمزُنا\nمجدُنا وعهدُنا وواجبٌ من الوَفَا يهزّنا.. يهزّنا\nعزُّنا.. عزُّنا.. غايةٌ تُشرِّفُ ورايةٌ تُرفرفُ\nيا هَناكْ في عُلاكْ.. قاهراً عِداكْ.. قاهراً عِداكْ\nمَوْطِني.. مَوْطِني",
    ],
    stanzasEn: [
      "My homeland, my homeland,\nGlory and beauty, sublimity and splendor are in your hills!\nLife and deliverance, pleasure and hope are in your air!\nWill I see you, will I see you\nSafe and prosperous, honored and triumphant?\nWill I see you in your eminence reaching the stars?",
      "My homeland, my homeland,\nThe youth will not tire; their aim is that you gain independence or they perish.\nWe drink from death, and will never be slaves to our enemies.\nWe do not want eternal humiliation or a bitter life;\nRather, we restore our time-honored glory.",
      "My homeland, my homeland,\nThe sword and the pen—not empty words and quarrels—are our emblem.\nOur glory, our covenant, and a faithful duty stir us.\nOur honor is a noble goal and a banner waving high:\nHow blessed you are in your loftiness, vanquishing your foes!\nMy homeland, my homeland.",
    ],
    contextEn:
      "Composed by Ibrahim Tuqan in 1934 and set to music by Lebanese composer Muhammad Flayfel. Originally embraced as Palestine's unofficial anthem, it later became the national anthem of Iraq and a timeless song of freedom across the Arab world.",
    contextAr:
      "نظمها إبراهيم طوقان عام 1934 ولحنها الموسيقار محمد فليفل، فغدت النشيد الشعبي لفلسطين وأيقونة الحرية في وجدان الشعوب العربية، كما اعتُمدت لاحقاً نشيداً وطنياً للعراق.",
  },
  {
    id: "fadwa-tuqan-enough-for-me",
    authorId: "fadwa-tuqan",
    titleEn: "Enough for Me",
    titleAr: "كفاني أموت على أرضها",
    year: "1973",
    collectionEn: "Alone with the Days / Collected Works",
    collectionAr: "الأعمال الشعرية الكاملة",
    themes: ["Homeland", "Belonging", "Hope"],
    isFullText: true,
    stanzasAr: [
      "كفاني أموت على أرضها\nوأُدفن فيها\nوتحت ثراها أذوب وأفنى\nوأُبعث عشباً على أرضها\nوأُبعث زهرةً إليها\nتعبث بها كفّ طفلٍ نمته بلادي",
      "كفاني أظلّ بحضن بلادي\nتراباً..\nوعشباً..\nوزهرة.",
    ],
    stanzasEn: [
      "It is enough for me to die on her earth\nand be buried in her;\nto dissolve and vanish beneath her soil\nand rise again as grass upon her land,\nand rise again as a flower\nplucked by the hand of a child grown in my country.",
      "It is enough for me to remain in the embrace of my homeland:\nsoil,\ngrass,\nand a flower.",
    ],
    contextEn:
      "One of Fadwa Tuqan's most tender and enduring declarations of belonging. These lines are inscribed in Nablus on her memorial stone, fulfilling her wish to remain part of the soil and wildflowers of Palestine.",
    contextAr:
      "من أرقّ وأصدق قصائد الانتماء في الشعر العربي الحديث؛ نُقشت أبياتها على ضريحها في نابلس لتبقى حاضرة في تراب فلسطين وزهورها.",
  },
  {
    id: "tawfiq-zayyad-here-we-stay",
    authorId: "tawfiq-zayyad",
    titleEn: "Here We Shall Stay",
    titleAr: "هنا باقون (كأننا عشرون مستحيل)",
    year: "1966",
    collectionEn: "I Clasp Your Hands (Ashuddu 'Ala Aydikum)",
    collectionAr: "ديوان أشدّ على أيديكم",
    themes: ["Steadfastness", "Defiance", "Roots"],
    isFullText: false,
    stanzasAr: [
      "كأننا عشرون مستحيل\nفي اللدّ، والرملة، والجليل",
      "هنا.. على صدوركم، باقون كالجدار\nوفي حلوقكم\nكقطعة الزجاج، كالصبار\nوفي عيونكم\nزوبعة من نار\nهنا.. على صدوركم، باقون كالجدار",
      "إنا هنا باقون\nفلتشربوا البحرا\nنحرس ظل التين والزيتون\nونزرع الأفكار، كالخمير في العجين\nبرودة الجليد في أعصابنا\nوفي قلوبنا جهنم حمرا\nإذا عطشنا نعصر الصخرا\nونأكل التراب إن جعنا.. ولا نرحل\nوبالدم الزكي لا نبخل.. لا نبخل.. لا نبخل\nهنا.. لنا ماض.. وحاضر.. ومستقبل\nكأننا عشرون مستحيل\nفي اللدّ، والرملة، والجليل.",
    ],
    stanzasEn: [
      "As if we were twenty impossibles\nin Lydda, Ramla, and the Galilee.",
      "Here—upon your chests—we remain like a wall,\nand in your throats\nlike a shard of glass, like a cactus,\nand in your eyes\na tempest of fire.\nHere—upon your chests—we remain like a wall.",
      "We are staying here,\nso go drink the sea!\nWe guard the shade of the fig and the olive,\nand plant ideas like yeast in dough.\nIce-cool calm runs in our nerves,\nand a blazing furnace burns in our hearts.\nIf we thirst, we wring the rock;\nif we hunger, we eat the earth—and we will not leave.\nHere we have a past, a present, and a future—\nas if we were twenty impossibles\nin Lydda, Ramla, and the Galilee.",
    ],
    contextEn:
      "The quintessential anthem of sumud (steadfastness), written in Nazareth in 1966. Its iconic refrain 'twenty impossibles' celebrates the unbroken Palestinian presence in Lydda, Ramla, and the Galilee.",
    contextAr:
      "القصيدة الأيقونية لمعنى الصمود والبقاء، كتبها توفيق زياد في الناصرة عام 1966 ليؤكد تجذر الفلسطيني في اللد والرملة والجليل جيلاً بعد جيل.",
  },
  {
    id: "samih-alqasim-upright",
    authorId: "samih-alqasim",
    titleEn: "Upright I Walk",
    titleAr: "منتصب القامة أمشي",
    year: "1968",
    collectionEn: "Collected Poems of Samih al-Qasim",
    collectionAr: "ديوان سميح القاسم",
    themes: ["Dignity", "Steadfastness", "Freedom"],
    isFullText: false,
    stanzasAr: [
      "مُنتَصِبَ القامةِ أمشي\nمرفوعَ الهامةِ أمشي\nفي كفّي قصفةُ زيتونٍ\nوعلى كتفي نعشي\nوأنا أمشي، وأنا أمشي",
      "قلبي قمرٌ أحمر\nقلبي بستان\nفيه، فيه العوسج\nفيه الريحان\nشفتاي سماءٌ تمطر\nناراً حيناً، حُبّاً أحيان",
    ],
    stanzasEn: [
      "Upright in stature I walk,\nhead held high I walk;\nin my palm, an olive twig,\nand on my shoulder, my coffin—\nand I walk, and I walk.",
      "My heart is a red moon,\nmy heart is a garden:\nin it grows the bramble,\nand in it grows sweet basil.\nMy lips are a sky that rains\nfire at times, and love at others.",
    ],
    contextEn:
      "Transformed into a soaring choral anthem by Marcel Khalife, Samih al-Qasim's poem pairs the olive branch of peace with fearless dignity under siege.",
    contextAr:
      "حوّلها مارسيل خليفة إلى أغنية جماعية مهيبة، فتوحّدت فيها غصون الزيتون مع الكرامة التي لا تنحني مهما اشتدّت الخطوب.",
  },
];

export const SAYINGS: SayingEntry[] = [
  {
    id: "kanafani-man-is-a-cause",
    authorId: "kanafani",
    quoteEn: "Man, in the end, is a cause.",
    quoteAr: "الإنسان في نهاية المطاف قضية.",
    sourceEn: "Returning to Haifa (A'id ila Hayfa)",
    sourceAr: "عائد إلى حيفا",
    year: "1969",
    theme: "Dignity",
    noteEn:
      "Perhaps the most frequently quoted ethical thesis in modern Palestinian literature, asserting that identity is forged by conscience, choice, and justice rather than bloodline alone.",
    noteAr:
      "من أكثر عبارات غسان كنفاني تداولاً وأثراً، إذ تقرّر أن الهوية الإنسانية تتحدد بالموقف والضمير والعدل لا بالولادة وحدها.",
  },
  {
    id: "kanafani-bodies-fall",
    authorId: "kanafani",
    quoteEn: "Bodies fall, not the idea.",
    quoteAr: "تسقط الأجساد لا الفكرة.",
    sourceEn: "Collected Essays & Literary Heritage",
    sourceAr: "مقالات غسان كنفاني وتراثه الفكري",
    year: "1971",
    theme: "Legacy",
    noteEn:
      "Kanafani's defiant motto reminding readers that truth, culture, and memory outlast violence and assassination.",
    noteAr:
      "شعار كنفاني الشهير الذي يؤكد أن الفكرة والوعي والثقافة تعيش أطول من العنف والاغتيال.",
  },
  {
    id: "kanafani-knock-tank",
    authorId: "kanafani",
    quoteEn: "Why didn't you knock on the sides of the tank? Why didn't you say anything? Why?",
    quoteAr: "لماذا لم تدقّوا جدران الخزّان؟ لماذا لم تقولوا؟ لماذا؟",
    sourceEn: "Men in the Sun (Rijal fi al-Shams)",
    sourceAr: "رجال في الشمس",
    year: "1963",
    theme: "Resistance",
    noteEn:
      "The thunderous final cry of Abul Khaizuran in the desert—an enduring indictment of silence in the face of injustice and erasure.",
    noteAr:
      "الصرخة الختامية المدوّية في رواية «رجال في الشمس»؛ دعوة خالدة لعدم الاستسلام للصمت أمام الظلم والمحو.",
  },
  {
    id: "kanafani-sad-oranges",
    authorId: "kanafani",
    quoteEn:
      "Your father told me that the oranges would dry up and shrivel if someone else plucked them from their branches.",
    quoteAr:
      "لقد قال لي أبوك إن البرتقال ييبس ويجفّ إذا قطفه غيرُ أصحابه عن أغصانه.",
    sourceEn: "The Land of Sad Oranges (Ard al-Burtuqal al-Hazin)",
    sourceAr: "أرض البرتقال الحزين",
    year: "1962",
    theme: "Exile",
    noteEn:
      "The Jaffa and Acre orange became one of Palestinian literature's most piercing symbols of homeland and uprooting through this short story.",
    noteAr:
      "حوّلت هذه القصة برتقال يافا وعكا إلى أحد أعمق رموز الوطن والاقتلاع في الأدب الفلسطيني الحديث.",
  },
  {
    id: "kanafani-everything-can-be-robbed",
    authorId: "kanafani",
    quoteEn:
      "Everything in this world can be robbed and stolen, except one thing: this love that emanates from a human being towards a solid commitment to a conviction or cause.",
    quoteAr:
      "كل شيء في هذا العالم يمكن أن يُسرق ويُنهب، إلّا شيء واحد: ذلك الحبّ الذي يخرج من قلب الإنسان تجاه التزام صلب بقناعة أو قضية.",
    sourceEn: "Letters & Collected Essays",
    sourceAr: "رسائل ومقالات غسان كنفاني",
    year: "1969",
    theme: "Love & Conviction",
    noteEn:
      "From Kanafani's correspondence and essays reflecting on why enduring solidarity outlives physical dispossession.",
    noteAr:
      "من رسائل كنفاني ومقالاته التي تؤكد أن الإيمان بالقضية والالتزام بها عصيّان على المصادرة.",
  },
  {
    id: "darwish-incurable-hope",
    authorId: "darwish",
    quoteEn: "We suffer from an incurable malady: hope.",
    quoteAr: "نحن مصابون بداء عضال اسمه الأمل.",
    sourceEn: "Memory for Forgetfulness / Interviews",
    sourceAr: "ذاكرة للنسيان وحوارات أدبية",
    year: "1982",
    theme: "Hope",
    noteEn:
      "One of Mahmoud Darwish's most beloved aphorisms, describing hope not as naive optimism but as a fierce necessity of survival.",
    noteAr:
      "من أشهر مقولات محمود درويش، تصف الأمل لا كتفاؤل ساذج بل كضرورة وجودية للبقاء.",
  },
  {
    id: "darwish-dreams-evaporating",
    authorId: "darwish",
    quoteEn: "Nothing is harder on the soul than the smell of dreams while they are evaporating.",
    quoteAr: "لا شيء أصعب على النفس من رائحة الأحلام وهي تتبخّر.",
    sourceEn: "In the Presence of Absence (Fi Hadrat al-Ghiyab)",
    sourceAr: "في حضرة الغياب",
    year: "2006",
    theme: "Memory",
    noteEn:
      "From Darwish's meditative prose-poem autobiography written two years before his passing.",
    noteAr:
      "من عمله النثري الشعري التأملي «في حضرة الغياب» الصادر قبل رحيله بعامين.",
  },
  {
    id: "alareer-let-it-be-a-tale",
    authorId: "alareer",
    quoteEn: "If I must die, let it bring hope, let it be a tale.",
    quoteAr: "إن كان لا بدّ لي أن أموت، فليبعث موتي أملاً، وليكن حكاية.",
    sourceEn: "If I Must Die (Final Poem)",
    sourceAr: "قصيدة «إن كان لا بدّ لي أن أموت»",
    year: "2023",
    theme: "Hope",
    noteEn:
      "The closing refrain of Refaat Alareer's final poem, echoed on murals, banners, kites, and readings around the globe.",
    noteAr:
      "الخاتمة الخالدة لقصيدة رفعت العرعير الأخيرة التي ترددت على الجداريات وفي القراءات حول العالم.",
  },
  {
    id: "alareer-whiteboard-marker",
    authorId: "alareer",
    quoteEn: "I am an academic. Probably the toughest thing I have at home is an Expo marker.",
    quoteAr: "أنا أكاديميّ؛ ربما أقوى ما أملكه في بيتي هو قلم سبورة.",
    sourceEn: "Televised Interview, Gaza",
    sourceAr: "مقابلة تلفزيونية من غزة",
    year: "2023",
    theme: "Literature",
    noteEn:
      "Spoken calmly during his final weeks in Gaza, underscoring the moral contrast between a teacher's pen and military force.",
    noteAr:
      "عبارة عفوية ومؤثرة قالها في أسابيعه الأخيرة بغزة، تجسّد المفارقة بين قلم المعلّم وآلة الحرب.",
  },
  {
    id: "said-exile-reflection",
    authorId: "edward-said",
    quoteEn: "Exile is strangely compelling to think about but terrible to experience.",
    quoteAr: "المنفى مثير للتأمل على نحو غريب، لكنه قاسٍ ومؤلم حين يُعاش.",
    sourceEn: "Reflections on Exile",
    sourceAr: "تأملات في المنفى",
    year: "2000",
    theme: "Exile",
    noteEn:
      "The celebrated opening sentence of Said's essay on displacement, memory, and modern literature.",
    noteAr:
      "الجملة الافتتاحية الشهيرة لمقالة إدوارد سعيد عن الاقتلاع والذاكرة والأدب الحديث.",
  },
  {
    id: "barghouti-uprooting",
    authorId: "mourid-barghouti",
    quoteEn: "It is enough for a person to go through the first experience of uprooting, to become uprooted forever.",
    quoteAr: "يكفي أن يمرّ الإنسان بتجربة الاقتلاع الأولى، ليبقى مقتلَعاً إلى الأبد.",
    sourceEn: "I Saw Ramallah (Ra'aytu Ram Allah)",
    sourceAr: "رأيت رام الله",
    year: "1997",
    theme: "Exile",
    noteEn:
      "From Mourid Barghouti's poignant account of crossing the Jordan bridge back into Palestine after thirty years.",
    noteAr:
      "من سيرة مريد البرغوثي المؤثرة لدى عبوره الجسر عائداً إلى رام الله بعد ثلاثين عاماً من الغربة.",
  },
  {
    id: "habibi-remained-in-haifa",
    authorId: "emile-habibi",
    quoteEn: "I remained in Haifa.",
    quoteAr: "باقٍ في حيفا.",
    sourceEn: "Self-chosen epitaph, Haifa",
    sourceAr: "وصية ونقش ضريحه في حيفا",
    year: "1996",
    theme: "Steadfastness",
    noteEn:
      "Three words carved into Emile Habibi's gravestone on the slopes of Mount Carmel—his final line of literature.",
    noteAr:
      "ثلاث كلمات أوصى إميل حبيبي بنقشها على قبره في سفوح الكرمل، فكانت آخر سطر أدبي يكتبه.",
  },
  {
    id: "khalifeh-wild-thorns-nablus",
    authorId: "sahar-khalifeh",
    quoteEn:
      "“Why did your mother move to Shekem?” — “She likes Nablus.” — “And what are you going to do in Shekem?” — “I’m going to look for a job in Nablus.”",
    quoteAr:
      "«لماذا انتقلت أمك إلى شيكيم؟» — «إنها تحب نابلس.» — «وماذا ستفعل في شيكيم؟» — «سأبحث عن عمل في نابلس.»",
    sourceEn: "Wild Thorns (Al-Sabbar)",
    sourceAr: "رواية الصبّار",
    year: "1976",
    theme: "Identity",
    noteEn:
      "In this celebrated checkpoint exchange from Wild Thorns, Usama quietly refuses linguistic erasure by restoring the living Palestinian name 'Nablus' each time the soldier substitutes 'Shekem.'",
    noteAr:
      "في هذا الحوار الشهير على الحاجز من رواية «الصبّار»، يرفض أسامة محو الاسم الفلسطيني بهدوء، مصراً على قول «نابلس» في كل مرة يبدّل فيها الجندي الاسم.",
  },
  {
    id: "abutooha-hidden-in-my-ear",
    authorId: "mosab-abutooha",
    quoteEn:
      "When you open my ear, touch it gently. My mother’s voice lingers somewhere inside.",
    quoteAr:
      "حين تفتح أذني، المسها برفق؛ فصوت أمي ما زال يتردد في مكان ما بداخلها.",
    sourceEn: "Things You May Find Hidden in My Ear",
    sourceAr: "أشياء قد تجدها مخبّأة في أذني",
    year: "2022",
    theme: "Memory",
    noteEn:
      "Opening lines from the title poem of Mosab Abu Toha's 2023 American Book Award-winning collection—carrying Gazan memory, Arabic song, and tenderness.",
    noteAr:
      "مطلع قصيدة العنوان من الديوان الفائز بجائزة الكتاب الأمريكي (2023)، يجمع بين ذاكرة غزة والأغنية العربية والحنين.",
  },
];
