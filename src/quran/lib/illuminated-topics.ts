/**
 * Topic vocabulary for the Illuminated Book's on-device search.
 * `ar` are normalized Arabic forms found in the Quran and tafsir; `other` are lowercase
 * question words in the app's other languages that lead to the same topic.
 */
export type Topic = { ar: string[]; other: string[] };

export const TOPICS: Topic[] = [
  { ar: ["صبر", "صابر", "اصبر"], other: ["patience", "patient", "sabr", "geduld", "kesabaran", "sabar", "терпени"] },
  { ar: ["صلاه", "صلوات", "يصلون", "اقيموا"], other: ["prayer", "salah", "salat", "prière", "priere", "gebet", "shalat", "sholat", "молитв", "намаз"] },
  { ar: ["زكاه", "صدقه", "صدقات", "ينفقون", "انفقوا"], other: ["zakat", "zakah", "charity", "alms", "aumône", "aumone", "almosen", "sedekah", "милостын", "закят"] },
  { ar: ["صيام", "صوم", "رمضان"], other: ["fasting", "fast", "ramadan", "jeûne", "jeune", "fasten", "puasa", "пост", "рамадан"] },
  { ar: ["حج", "عمره", "البيت الحرام", "الكعبه"], other: ["hajj", "pilgrimage", "umrah", "pèlerinage", "pelerinage", "pilgerfahrt", "haji", "хадж", "паломнич"] },
  { ar: ["توبه", "تاب", "توبوا", "استغفر", "مغفره", "غفور"], other: ["repentance", "repent", "forgiveness", "forgive", "tawbah", "repentir", "pardon", "reue", "vergebung", "taubat", "ampunan", "покаян", "прощен"] },
  { ar: ["رحمه", "رحيم", "رحمن"], other: ["mercy", "merciful", "miséricorde", "misericorde", "barmherzig", "rahmat", "милост", "милосерд"] },
  { ar: ["شكر", "شاكر", "اشكروا", "حمد"], other: ["gratitude", "grateful", "thankful", "thanks", "gratitude", "reconnaissance", "dankbar", "syukur", "благодарн"] },
  { ar: ["توكل", "وكيل", "حسبنا الله"], other: ["trust", "reliance", "tawakkul", "confiance", "vertrauen", "tawakal", "упован"] },
  { ar: ["تقوي", "متقين", "اتقوا"], other: ["piety", "taqwa", "god-fearing", "righteous", "piété", "piete", "frömmigkeit", "takwa", "богобоязн", "благочест"] },
  { ar: ["ايمان", "مومن", "امنوا"], other: ["faith", "belief", "believer", "iman", "foi", "croyant", "glaube", "gläubig", "вер"] },
  { ar: ["والدين", "والديه", "ابويه", "امه"], other: ["parents", "mother", "father", "parent", "mère", "père", "eltern", "mutter", "vater", "orang tua", "родител", "мать", "отец"] },
  { ar: ["جنه", "جنات", "فردوس", "نعيم"], other: ["paradise", "heaven", "jannah", "paradis", "paradies", "surga", "рай"] },
  { ar: ["نار", "جهنم", "عذاب", "سعير"], other: ["hell", "hellfire", "punishment", "enfer", "hölle", "holle", "neraka", "ад", "наказан"] },
  { ar: ["موت", "ميت", "يتوفي", "اجل"], other: ["death", "dying", "mort", "tod", "kematian", "mati", "смерт"] },
  { ar: ["قيامه", "ساعه", "بعث", "يوم الدين", "حساب"], other: ["judgment", "judgement", "resurrection", "hereafter", "last day", "jugement", "résurrection", "gericht", "auferstehung", "kiamat", "akhirat", "судн", "воскресен"] },
  { ar: ["دعاء", "ادعوني", "دعوه", "يدعون"], other: ["supplication", "dua", "invocation", "bittgebet", "doa", "мольб", "дуа"] },
  { ar: ["ذكر", "اذكروا", "تسبيح", "سبح"], other: ["remembrance", "dhikr", "zikr", "rappel", "gedenken", "zikir", "поминан"] },
  { ar: ["علم", "عالم", "علماء", "يعلمون"], other: ["knowledge", "learning", "science", "savoir", "wissen", "ilmu", "знани"] },
  { ar: ["عدل", "قسط", "ظلم", "ظالم"], other: ["justice", "injustice", "oppression", "gerechtigkeit", "keadilan", "справедлив", "несправедлив"] },
  { ar: ["صدق", "صادق", "كذب"], other: ["honesty", "truthful", "truth", "lying", "lie", "vérité", "verite", "mensonge", "wahrheit", "lüge", "jujur", "dusta", "правд", "лож"] },
  { ar: ["ربا", "بيع", "تجاره", "مال", "اموال"], other: ["riba", "usury", "interest", "trade", "wealth", "money", "usure", "argent", "zins", "geld", "harta", "uang", "ростовщ", "богатств"] },
  { ar: ["نكاح", "زوج", "ازواج", "طلاق", "نساء"], other: ["marriage", "spouse", "wife", "husband", "divorce", "women", "mariage", "épouse", "ehe", "scheidung", "nikah", "pernikahan", "cerai", "брак", "развод", "жен"] },
  { ar: ["رزق", "رازق", "يرزق"], other: ["provision", "sustenance", "rizq", "subsistance", "versorgung", "rezeki", "удел", "пропитан"] },
  { ar: ["خوف", "حزن", "هم", "ضيق", "سكينه", "طمانينه", "تطمين"], other: ["anxiety", "sadness", "grief", "fear", "worry", "peace", "tranquility", "tristesse", "peur", "angst", "trauer", "sedih", "cemas", "takut", "печал", "страх", "тревог"] },
  { ar: ["شيطان", "ابليس", "وسوس"], other: ["satan", "devil", "shaytan", "iblis", "diable", "teufel", "setan", "шайтан", "сатан", "дьявол"] },
  { ar: ["ملائكه", "ملك", "جبريل"], other: ["angels", "angel", "gabriel", "anges", "engel", "malaikat", "ангел"] },
  { ar: ["نبي", "رسول", "محمد", "انبياء"], other: ["prophet", "messenger", "muhammad", "prophète", "prophete", "prophet", "gesandter", "nabi", "rasul", "пророк", "посланник"] },
  { ar: ["موسي", "فرعون"], other: ["moses", "musa", "pharaoh", "moïse", "moise", "mose", "муса", "моисей", "фараон"] },
  { ar: ["عيسي", "مريم", "المسيح"], other: ["jesus", "isa", "mary", "maryam", "jésus", "marie", "maria", "иса", "иисус", "марьям"] },
  { ar: ["ابراهيم", "اسماعيل"], other: ["abraham", "ibrahim", "ishmael", "ibrahim", "ибрахим", "авраам"] },
  { ar: ["يوسف", "يعقوب"], other: ["joseph", "yusuf", "jacob", "юсуф", "иосиф"] },
  { ar: ["قران", "كتاب", "تلاوه", "يتلون"], other: ["quran", "koran", "recitation", "coran", "чтение корана", "коран"] },
  { ar: ["توحيد", "اله", "احد", "شرك", "مشركين"], other: ["oneness", "tawhid", "monotheism", "shirk", "polytheism", "unicité", "einheit", "tauhid", "syirik", "единобож", "многобож"] },
  { ar: ["جهاد", "قتال", "سبيل الله"], other: ["jihad", "striving", "fighting", "djihad", "dschihad", "джихад"] },
  { ar: ["خمر", "ميسر", "حرام", "حلال"], other: ["alcohol", "wine", "gambling", "haram", "halal", "alcool", "alkohol", "judi", "алкогол", "вино", "харам", "халяль"] },
  { ar: ["غيبه", "يغتب", "ظن", "تجسس", "نميمه"], other: ["backbiting", "gossip", "suspicion", "médisance", "medisance", "lästern", "ghibah", "gibah", "сплетн", "злослов"] },
  { ar: ["اخلاق", "حسن", "احسان", "معروف", "بر"], other: ["manners", "character", "kindness", "goodness", "ihsan", "bonté", "bonte", "güte", "akhlak", "kebaikan", "добро", "нрав"] },
  { ar: ["يتيم", "مسكين", "فقير", "فقراء"], other: ["orphan", "poor", "needy", "orphelin", "pauvre", "waise", "arm", "yatim", "miskin", "сирот", "бедн"] },
  { ar: ["نيه", "نيات", "اخلاص", "مخلص"], other: ["intention", "sincerity", "niyyah", "sincérité", "absicht", "aufrichtig", "niat", "ikhlas", "намерен", "искренн"] },
];
