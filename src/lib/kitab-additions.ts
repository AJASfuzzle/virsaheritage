// New entries retain evidence per fact; missing facts are intentionally omitted.
export type LanguageAddition = {
  name: string;
  region: string;
  nativeName?: string;
  script?: string;
  speakers?: string;
  family?: string;
  phrase?: string;
  meaning?: string;
  status?: "Endangered" | "Vulnerable" | "Stable";
  statusSource?: string;
  group?: "Indian" | "International";
  sources: string[];
};

export const additionalLanguages: LanguageAddition[] = [
  {
    "name": "Hindi",
    "region": "Northern and central India",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/hindi.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "हिन्दी",
    "script": "Devanagari",
    "speakers": "~322 M",
    "phrase": "नमस्ते",
    "meaning": "Hello"
  },
  {
    "name": "Bengali",
    "region": "West Bengal · Tripura · Bangladesh",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/bengali.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "বাংলা",
    "script": "Bengali",
    "speakers": "~96.2 M",
    "phrase": "নমস্কার",
    "meaning": "Hello"
  },
  {
    "name": "Marathi",
    "region": "Maharashtra · Goa",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/marathi.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "मराठी",
    "script": "Devanagari",
    "speakers": "~82.8 M",
    "phrase": "नमस्कार",
    "meaning": "Hello"
  },
  {
    "name": "Telugu",
    "region": "Andhra Pradesh · Telangana",
    "family": "Dravidian",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/telugu.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "తెలుగు",
    "script": "Telugu",
    "speakers": "~80.9 M",
    "phrase": "నమస్కారం",
    "meaning": "Hello"
  },
  {
    "name": "Tamil",
    "region": "Tamil Nadu · Sri Lanka · Singapore",
    "family": "Dravidian",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/tamil.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "தமிழ்",
    "script": "Tamil",
    "speakers": "~68.9 M",
    "phrase": "வணக்கம்",
    "meaning": "Hello"
  },
  {
    "name": "Gujarati",
    "region": "Gujarat",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/gujarati.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "ગુજરાતી",
    "script": "Gujarati",
    "speakers": "~55 M",
    "phrase": "નમસ્તે",
    "meaning": "Hello"
  },
  {
    "name": "Urdu",
    "region": "India · Pakistan",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/urdu.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "اردو",
    "script": "Perso-Arabic",
    "speakers": "~50.7 M",
    "phrase": "السلام علیکم",
    "meaning": "Peace be upon you"
  },
  {
    "name": "Kannada",
    "region": "Karnataka",
    "family": "Dravidian",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/kannada.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "ಕನ್ನಡ",
    "script": "Kannada",
    "speakers": "~43.5 M",
    "phrase": "ನಮಸ್ಕಾರ",
    "meaning": "Hello"
  },
  {
    "name": "Malayalam",
    "region": "Kerala · Lakshadweep",
    "family": "Dravidian",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/malayalam.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "മലയാളം",
    "script": "Malayalam",
    "speakers": "~34.8 M",
    "phrase": "നമസ്കാരം",
    "meaning": "Hello"
  },
  {
    "name": "Punjabi",
    "region": "Punjab, India · Punjab, Pakistan",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/punjabi.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "ਪੰਜਾਬੀ / پنجابی",
    "script": "Gurmukhi · Shahmukhi",
    "speakers": "~31.1 M",
    "phrase": "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ",
    "meaning": "A traditional greeting"
  },
  {
    "name": "Garhwali",
    "region": "Garhwal, Uttarakhand",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/garhwali.htm",
      "https://www.omniglot.com/language/phrases/garhwali.htm"
    ],
    "speakers": "~2.48 M",
    "nativeName": "गढ़वळि",
    "script": "Devanagari",
    "phrase": "सेमन्या",
    "meaning": "Hello"
  },
  {
    "name": "Kumaoni",
    "region": "Kumaon, Uttarakhand",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "https://www.reddit.com/r/LearnKumauni/comments/1pxexh5/%E0%A4%95%E0%A4%B8_%E0%A4%9B_kas_chaa/",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/kumaoni.htm"
    ],
    "speakers": "~2.08 M",
    "nativeName": "कुमाऊँनी",
    "script": "Devanagari",
    "phrase": "कस छा?",
    "meaning": "How are you? (respectful)"
  },
  {
    "name": "Rajasthani (Marwari)",
    "region": "Western Rajasthan",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "https://avtans.com/2026/03/17/khamma-ghani-origins-and-significance-explored/",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/marwari.htm"
    ],
    "speakers": "~7.83 M",
    "nativeName": "मारवाड़ी / مارواڑى",
    "script": "Devanagari · Perso-Arabic",
    "phrase": "खम्मा घणी",
    "meaning": "Respectful greeting"
  },
  {
    "name": "Chhattisgarhi",
    "region": "Chhattisgarh",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "https://cgwebs.com/blogs/cg-special/cg-boli?lang=en",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/chhattisgarhi.htm"
    ],
    "speakers": "~16.2 M",
    "nativeName": "छत्तीसगढ़ी",
    "script": "Devanagari",
    "phrase": "जय जोहार! का हाल चाल हे?",
    "meaning": "Greetings! How are you?"
  },
  {
    "name": "Magahi",
    "region": "Bihar",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "https://www.omniglot.com/language/phrases/magahi.htm",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/magahi.htm"
    ],
    "speakers": "~12.7 M",
    "nativeName": "मगही",
    "script": "Devanagari",
    "phrase": "कैसन हखिन?",
    "meaning": "How are you?"
  },
  {
    "name": "Awadhi",
    "region": "Awadh, Uttar Pradesh",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "http://users.elite.net/runner/jennifers/Greetings%20A.htm",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/awadhi.htm"
    ],
    "speakers": "~3.85 M",
    "nativeName": "अवधी",
    "script": "Devanagari · Kaithi",
    "phrase": "Tu kaise aha?",
    "meaning": "How are you?"
  },
  {
    "name": "Bundeli",
    "region": "Bundelkhand, Madhya Pradesh · Uttar Pradesh",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "https://bundeliijhalak.com/vibhinna-kshetron-men-bundeli/",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://en.wikipedia.org/wiki/Bundeli_language"
    ],
    "speakers": "~5.63 M",
    "nativeName": "बुन्देली",
    "script": "Devanagari",
    "phrase": "राम-राम",
    "meaning": "A traditional greeting"
  },
  {
    "name": "Haryanvi",
    "region": "Haryana",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "https://www.haryana.com/haryanvi-dictionary/phrases",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/haryanvi.htm"
    ],
    "speakers": "~9.81 M",
    "nativeName": "हरयाणवी",
    "script": "Devanagari",
    "phrase": "राम राम भाई, के हाल सै?",
    "meaning": "Hello brother, how are you?"
  },
  {
    "name": "Kinnauri",
    // Pangi dialect, Takahashi (2021), example 52a. Remove the morphological boundary dot for speech.
    "phrase": "ham biō",
    "meaning": "Where are you going?",
    "region": "Kinnaur, Himachal Pradesh",
    "family": "Sino-Tibetan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.endangeredlanguages.com/elp-language/4373",
      "https://hdl.handle.net/2433/263984"
    ],
    "speakers": "~83,400"
  },
  {
    "name": "Sora (Saora)",
    // 2011 Savara mother-tongue row: 409,481, not the broader language aggregate.
    "speakers": "~409,500",
    "region": "Odisha · Andhra Pradesh",
    "family": "Austroasiatic · Munda",
    "sources": [
      "https://public-pages-files-2025.frontiersin.org/articles/1538482/file/data_sheet_1.pdf/1538482_data-sheet_1/1",
      "https://archive.org/stream/in.ernet.dli.2015.98075/2015.98075.Sora--English-Dictionary_djvu.txt",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/sora.htm"
    ],
    "nativeName": "𑃐𑃚𑃝 / ସଉରା",
    "script": "Sorang Sompeng · Odia · Telugu · Latin",
    "phrase": "le:m-t-am uci!",
    "meaning": "I bow to you, father!"
  },
  {
    "name": "Kui",
    "region": "Odisha",
    "family": "Dravidian",
    "sources": [
      "https://archive.org/stream/in.gov.ignca.37202/37202_djvu.txt",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.endangeredalphabets.net/kui/"
    ],
    "speakers": "~941,000",
    "nativeName": "କୁଈ",
    "script": "Odia",
    "phrase": "johari!",
    "meaning": "Greetings!"
  },
  {
    "name": "Kuvi",
    // 2011 Kuvi row: 43,855, not the broader Khond/Kondh category.
    "speakers": "~43,900",
    "region": "Odisha · Andhra Pradesh",
    "family": "Dravidian",
    "sources": [
      "https://public-pages-files-2025.frontiersin.org/articles/1538482/file/data_sheet_1.pdf/1538482_data-sheet_1/1",
      "https://pure.mpg.de/rest/items/item_407129_4/component/file_407128/content",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://en.wikipedia.org/wiki/Kuvi_language"
    ],
    "nativeName": "କୁଭି / କୁୱି",
    "script": "Odia",
    "phrase": "zoraba",
    "meaning": "Greetings, sir"
  },
  {
    "name": "Juang",
    // Phrase supplied by the site owner.
    "phrase": "ନମସ୍କାର / ଜୋହାର",
    "meaning": "Greeting",
    "region": "Odisha",
    "family": "Austroasiatic · Munda",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/juang.htm"
    ],
    "speakers": "~30,400",
    "nativeName": "ଜୁଆଙ୍",
    "script": "Odia"
  },
  {
    "name": "Birhor",
    // Phrase supplied by the site owner.
    "phrase": "जोहार",
    "meaning": "Greeting",
    // 2007 language-speaker estimate, not ethnic population.
    "speakers": "~2,000",
    "region": "Jharkhand and adjoining states",
    "family": "Austroasiatic · Munda",
    "sources": [
      "https://www.hindustantimes.com/ht-school/of-native-tongues-vanished-in-peril/story-gl8BxEWZ2FnTX1irYEWQCK.html",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/dec/doc2025125718201.pdf",
      "https://wikitongues.org/languages/biy/",
      "https://en.wikipedia.org/wiki/Birhor_language"
    ],
    "status": "Endangered",
    "statusSource": "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/dec/doc2025125718201.pdf",
    "nativeName": "बिरहोर",
    "script": "Devanagari"
  },
  {
    "name": "Asur",
    // Phrase supplied by the site owner.
    "phrase": "जोहार",
    "meaning": "Greeting",
    // 2007 speaker estimate cited by the 2020 grammatical sketch.
    "speakers": "~7,000",
    "region": "Jharkhand",
    "family": "Austroasiatic · Munda",
    "sources": [
      "https://aclanthology.org/2020.icon-main.6.pdf",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.endangeredlanguages.com/elp-language/1579"
    ]
  },
  {
    "name": "Kharia",
    // Phrase supplied by the site owner.
    "phrase": "Ighay ay bar?",
    "meaning": "How are you?",
    "region": "Jharkhand · Odisha",
    "family": "Austroasiatic · Munda",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/kharia.htm"
    ],
    "speakers": "~294,000",
    "nativeName": "खड़िया / ଖଡ଼ିଯା / খরিযা",
    "script": "Devanagari · Odia · Bengali"
  },
  {
    "name": "Malto",
    // Phrase supplied by the site owner.
    "phrase": "जोहार",
    "meaning": "Greeting",
    // 2011 MALTO language aggregate: 234,991.
    "speakers": "~235,000",
    "region": "Rajmahal Hills, Jharkhand",
    "family": "Dravidian",
    "sources": [
      "https://public-pages-files-2025.frontiersin.org/articles/1538482/file/data_sheet_1.pdf/1538482_data-sheet_1/1",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/malto.htm"
    ]
  },
  {
    "name": "Sadri (Nagpuri)",
    // Phrase supplied by the site owner.
    "phrase": "तोर नाम का हेके?",
    "meaning": "What is your name?",
    // Combined separate 2011 rows: Sadan/Sadri 4,345,677 + Nagpuria 763,014 = 5,108,691.
    "speakers": "~5.11 M",
    "region": "Jharkhand and adjoining eastern India",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "https://public-pages-files-2025.frontiersin.org/articles/1538482/file/data_sheet_1.pdf/1538482_data-sheet_1/1",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/sadri.htm"
    ],
    "nativeName": "सादरी / সাদরী / ସାଦରୀ",
    "script": "Devanagari · Bengali · Odia · Latin"
  },
  {
    "name": "Lambadi (Banjara)",
    // Phrase supplied by the site owner.
    "phrase": "राम राम",
    "meaning": "Greeting",
    // 2011 Lamani/Lambadi/Labani row: 3,276,548. Excludes separate Banjari and Sugali rows.
    "speakers": "~3.28 M",
    "region": "Karnataka · Telangana · Deccan",
    "family": "Indo-European · Indo-Aryan",
    "sources": [
      "https://public-pages-files-2025.frontiersin.org/articles/1538482/file/data_sheet_1.pdf/1538482_data-sheet_1/1",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/lambadi.htm"
    ],
    "nativeName": "बंजारा / లంబాడి / ಲಂಬಾಣಿ",
    "script": "Devanagari · Telugu · Kannada"
  },
  {
    "name": "Kota",
    // 2007 native-speaker estimate, from ELP citing Ethnologue 16.
    "speakers": "~900",
    "region": "Nilgiris, Tamil Nadu",
    "family": "Dravidian",
    "sources": [
      "https://endangeredlanguages.com/lang/4369",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.endangeredlanguages.com/elp-language/4369"
    ],
    "status": "Endangered",
    "statusSource": "https://www.endangeredlanguages.com/elp-language/4369"
  },
  {
    "name": "Kurumba",
    // Owner-selected Census 2011 Kuruba/Kurumba mother-tongue category: 24,189,
    // grouped under Kannada; not a verified combined total of all Kurumba varieties.
    "speakers": "~24,200",
    "region": "Nilgiris, Tamil Nadu · Kerala · Karnataka",
    "family": "Dravidian",
    "sources": [
      "https://dobes.mpi.nl/posters/print/eurasia-kurumba-print.pdf",
      "https://langlex.com/cens/MTProfile.php?mtname=Kuruba%2FKurumba"
    ]
  },
  {
    "name": "Paniya",
    // Shajan (2017), printed p. 86, Paniya-language column; Wayanad speech transcription.
    "phrase": "ninnə pēru ennatēi?",
    "meaning": "What is your name?",
    // 2011 Pania mother-tongue row: 22,808, not ethnic population.
    "speakers": "~22,800",
    "region": "Kerala · Nilgiris",
    "family": "Dravidian",
    "sources": [
      "https://public-pages-files-2025.frontiersin.org/articles/1538482/file/data_sheet_1.pdf/1538482_data-sheet_1/1",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://en.wikipedia.org/wiki/Paniya_language",
      "https://www.crdeepjournal.org/wp-content/uploads/2017/08/Vol-5-2-5-GJCR.pdf"
    ],
    "nativeName": "പണിയ"
  },
  {
    "name": "Beary",
    // Phrase supplied by the site owner.
    "phrase": "ಎಂಗನ ಉಲ್ಲ?",
    "meaning": "How are you?",
    // 2021 academy estimate of worldwide language speakers; methodology not supplied.
    "speakers": "2 M+",
    "region": "Coastal Karnataka · Northern Kerala",
    "family": "Dravidian",
    "sources": [
      "https://www.thehindu.com/news/cities/Mangalore/academy-plans-vishwa-beary-sammelan-in-dubai-in-nov/article34282622.ece",
      "https://www.omniglot.com/writing/beary.htm",
      "https://www.omniglot.com/writing/beary.htm"
    ],
    "nativeName": "ಬ್ಯಾರಿ",
    "script": "Kannada · Arabic"
  },
  {
    "name": "Adi",
    // Phrase supplied by the site owner.
    "phrase": "Ngo aidung",
    "meaning": "I am well",
    // 2011 Adi row: 110,307. Excludes the broader ADI aggregate, which overlaps the separate Galo entry.
    "speakers": "~110,300",
    "region": "Arunachal Pradesh",
    "family": "Sino-Tibetan · Tani",
    "sources": [
      "https://public-pages-files-2025.frontiersin.org/articles/1538482/file/data_sheet_1.pdf/1538482_data-sheet_1/1",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/adi.htm"
    ],
    "nativeName": "Adi",
    "script": "Latin"
  },
  {
    "name": "Galo",
    "region": "Arunachal Pradesh · Assam",
    "family": "Sino-Tibetan · Tani",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/galo.htm",
      "https://www.omniglot.com/language/phrases/galo.htm"
    ],
    "nativeName": "gallo",
    "script": "Latin",
    "phrase": "Aldure",
    "meaning": "Hello (Karka dialect)"
  },
  {
    "name": "Monpa",
    // Phrase supplied by the site owner.
    "phrase": "Nan wa ga de le?",
    "meaning": "Where are you going?",
    // 2011 Monpa category: 13,703. Not a total for all languages spoken by Monpa communities.
    "speakers": "~13,700",
    "region": "Western Arunachal Pradesh",
    "family": "Sino-Tibetan",
    "sources": [
      "https://public-pages-files-2025.frontiersin.org/articles/1538482/file/data_sheet_1.pdf/1538482_data-sheet_1/1",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf"
    ]
  },
  {
    "name": "Wancho",
    // Phrase supplied by the site owner.
    "phrase": "Bəle",
    "meaning": "Greeting",
    "region": "Longding, Arunachal Pradesh",
    "family": "Sino-Tibetan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/wancho.htm"
    ],
    "speakers": "~59,200",
    "nativeName": "वांचो",
    "script": "Wancho · Devanagari · Latin"
  },
  {
    "name": "Nocte",
    "region": "Tirap, Arunachal Pradesh",
    "family": "Sino-Tibetan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf"
    ],
    "speakers": "~29,800"
  },
  {
    "name": "Tangsa",
    // Phrase supplied by the site owner.
    "phrase": "Dzäkdzi rämri",
    "meaning": "Blessings to you",
    "speakers": "~38,600",
    "region": "Arunachal Pradesh · Assam · Myanmar",
    "family": "Sino-Tibetan",
    "sources": [
      "https://india-dd.wikidot.com/lang:nst",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/tangsa.htm"
    ],
    "script": "Latin · Tangsa (Mossang variety)"
  },
  {
    "name": "Sherdukpen",
    // Lieberherr & Bodt (2017): Rupa perhaps 3,000 + Shergaon perhaps 1,500 speakers.
    "speakers": "~4,500",
    "region": "West Kameng, Arunachal Pradesh",
    "family": "Sino-Tibetan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/language/numbers/sherdukpen.htm",
      "https://escholarship.org/content/qt4t27h5fg/qt4t27h5fg.pdf"
    ],
    "nativeName": "Mey nyuk"
  },
  {
    "name": "Thadou (Kuki)",
    // Phrase supplied by the site owner.
    "phrase": "Kalem Uve!",
    "meaning": "Welcome",
    "region": "Manipur and adjoining northeastern states",
    "family": "Sino-Tibetan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/thadou.htm"
    ],
    "speakers": "~227,000",
    "nativeName": "Thadou pao",
    "script": "Latin"
  },
  {
    "name": "Hmar",
    "region": "Manipur · Mizoram · Assam",
    "family": "Sino-Tibetan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/hmar.htm",
      "https://www.omniglot.com/language/phrases/hmar.htm"
    ],
    "speakers": "~99,000",
    "nativeName": "Hmar Țawng",
    "script": "Latin",
    "phrase": "Chibai",
    "meaning": "Hello"
  },
  {
    "name": "Sumi (Sema)",
    // Phrase supplied by the site owner.
    "phrase": "Oshikimthi",
    "meaning": "Thank you",
    "region": "Nagaland",
    "family": "Sino-Tibetan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/sumi.htm"
    ],
    "nativeName": "Sümi",
    "script": "Latin"
  },
  {
    "name": "Rengma",
    // Phrase supplied by the site owner.
    "phrase": "Lonyu kegwa",
    "meaning": "Good morning",
    "region": "Nagaland · Assam",
    "family": "Sino-Tibetan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf"
    ],
    "speakers": "~65,300"
  },
  {
    "name": "Dimasa",
    // Phrase supplied by the site owner.
    "phrase": "Ning barani?",
    "meaning": "Where are you from?",
    "region": "Assam · Nagaland",
    "family": "Sino-Tibetan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/dimasa.htm"
    ],
    "speakers": "~133,000",
    "nativeName": "Grao-Dima",
    "script": "Latin"
  },
  {
    "name": "Rabha",
    // Phrase supplied by the site owner.
    "phrase": "Nem phar",
    "meaning": "Good night",
    "region": "Assam · Meghalaya",
    "family": "Sino-Tibetan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://www.omniglot.com/writing/rabha.htm"
    ],
    "speakers": "~140,000",
    "nativeName": "ৰাভা",
    "script": "Assamese / Bengali · Latin"
  },
  {
    "name": "Tiwa",
    // Phrase supplied by the site owner.
    "phrase": "Nuwane puluga mande",
    "meaning": "Long time no see",
    "region": "Assam · Meghalaya",
    "family": "Sino-Tibetan",
    "sources": [
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://en.wikipedia.org/wiki/Tiwa_language_(India)"
    ],
    "speakers": "~33,900",
    "nativeName": "তিৱা / Tiwa",
    "script": "Latin · Assamese"
  },
  {
    "name": "Toto",
    // Greeting attested by the foundation working with the Toto Young Group in Totopara.
    "phrase": "Garaani Shengja!",
    "meaning": "Greetings!",
    "speakers": "~1,500",
    "region": "Totopara, West Bengal",
    "family": "Sino-Tibetan",
    "sources": [
      "https://idioma.in/languages/toto",
      "https://censusindia.mha.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf",
      "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/dec/doc2025125718201.pdf",
      "https://www.omniglot.com/writing/toto.htm",
      "https://www.linkedin.com/posts/pipilitarafoundation_tungtungkamu2026-totopara-totocommunity-activity-7528512579959328768-fVyd"
    ],
    "status": "Endangered",
    "statusSource": "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/dec/doc2025125718201.pdf",
    "nativeName": "তোতো",
    "script": "Bengali · Toto (limited use)"
  },
  {
    "name": "Onge",
    // Phrase supplied by the site owner.
    "phrase": "Konyune onorange-tanka?",
    "meaning": "How are you?",
    "speakers": "~96",
    "region": "Little Andaman",
    "family": "Ongan",
    "sources": [
      "https://idioma.in/languages/onge",
      "https://endangeredlanguages.com/elp-language/onge",
      "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/dec/doc2025125718201.pdf",
      "https://www.omniglot.com/writing/onge.htm"
    ],
    "status": "Endangered",
    "statusSource": "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/dec/doc2025125718201.pdf",
    "nativeName": "Öñge",
    "script": "Latin · Devanagari"
  },
  {
    "name": "Italian",
    "region": "Italy · Switzerland · San Marino · Vatican City",
    "family": "Indo-European · Romance",
    "sources": [
      "https://www.omniglot.com/writing/italian.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "italiano",
    "script": "Latin",
    "group": "International",
    "phrase": "Ciao",
    "meaning": "Hello (informal)",
    "speakers": "~64 M"
  },
  {
    "name": "Greek",
    "region": "Greece · Cyprus",
    "family": "Indo-European · Hellenic",
    "sources": [
      "https://www.omniglot.com/writing/greek.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "ελληνικά",
    "script": "Greek",
    "group": "International",
    "phrase": "Γεια σου",
    "meaning": "Hello (informal, singular)",
    "speakers": "~13.1 M"
  },
  {
    "name": "Hebrew",
    "region": "Israel · diaspora",
    "family": "Afro-Asiatic · Semitic",
    "sources": [
      "https://www.omniglot.com/writing/hebrew.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "עברית",
    "script": "Hebrew",
    "group": "International",
    "phrase": "שלום",
    "meaning": "Hello / peace",
    "speakers": "~7.4 M"
  },
  {
    "name": "Burmese",
    "region": "Myanmar",
    "family": "Sino-Tibetan",
    "sources": [
      "https://www.omniglot.com/writing/burmese.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "မြန်မာဘာသာ",
    "script": "Myanmar",
    "group": "International",
    "phrase": "မင်္ဂလာပါ",
    "meaning": "Hello",
    "speakers": "~33 M"
  },
  {
    "name": "Khmer",
    "speakers": "~19 M",
    "region": "Cambodia · Vietnam · Thailand",
    "family": "Austroasiatic",
    "sources": [
      "https://en.wikipedia.org/wiki/Khmer_language",
      "https://www.omniglot.com/writing/khmer.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "ភាសាខ្មែរ",
    "script": "Khmer",
    "group": "International",
    "phrase": "ជំរាបសួរ",
    "meaning": "Hello (formal)"
  },
  {
    "name": "Vietnamese",
    "region": "Vietnam · diaspora",
    "family": "Austroasiatic · Vietic",
    "sources": [
      "https://www.omniglot.com/writing/vietnamese.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "tiếng Việt",
    "script": "Latin (quốc ngữ)",
    "group": "International",
    "phrase": "Xin chào",
    "meaning": "Hello",
    "speakers": "~76 M"
  },
  {
    "name": "Malay",
    "region": "Malaysia · Brunei · Singapore · Southern Thailand",
    "family": "Austronesian · Malayic",
    "sources": [
      "https://www.omniglot.com/writing/malay.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "Bahasa Melayu",
    "script": "Latin (Rumi) · Arabic (Jawi)",
    "group": "International",
    "phrase": "Selamat pagi",
    "meaning": "Good morning",
    "speakers": "~18 M"
  },
  {
    "name": "Filipino (Tagalog)",
    "region": "Philippines · diaspora",
    "family": "Austronesian",
    "sources": [
      "https://www.omniglot.com/writing/tagalog.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "Wikang Filipino / Wikang Tagalog",
    "script": "Latin",
    "group": "International",
    "phrase": "Kumusta?",
    "meaning": "How are you?",
    "speakers": "~22.5 M"
  },
  {
    "name": "Hausa",
    "region": "Nigeria · Niger · West Africa",
    "family": "Afro-Asiatic · Chadic",
    "sources": [
      "https://www.omniglot.com/writing/hausa.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "Harshen Hausa",
    "script": "Latin (Boko) · Arabic (Ajami)",
    "group": "International",
    "phrase": "Sannu",
    "meaning": "Hello",
    "speakers": "~53.7 M"
  },
  {
    "name": "Yoruba",
    "region": "Nigeria · Benin · Togo",
    "family": "Niger-Congo · Yoruboid",
    "sources": [
      "https://www.omniglot.com/writing/yoruba.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "Èdè Yorùbá",
    "script": "Latin",
    "group": "International",
    "phrase": "Ẹ káàárọ̀",
    "meaning": "Good morning (respectful)",
    "speakers": "~43 M"
  },
  {
    "name": "Zulu",
    "region": "South Africa, especially KwaZulu-Natal",
    "family": "Niger-Congo · Bantu",
    "sources": [
      "https://www.omniglot.com/writing/zulu.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "isiZulu",
    "script": "Latin",
    "group": "International",
    "phrase": "Sawubona",
    "meaning": "Hello (singular)",
    "speakers": "~11.6 M"
  },
  {
    "name": "Amharic",
    "speakers": "~35 M",
    "region": "Ethiopia · diaspora",
    "family": "Afro-Asiatic · Semitic",
    "sources": [
      "https://en.wikipedia.org/wiki/Amharic",
      "https://www.omniglot.com/writing/amharic.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "አማርኛ",
    "script": "Ethiopic",
    "group": "International",
    "phrase": "ሰላም",
    "meaning": "Hello / peace"
  },
  {
    "name": "Quechua",
    "region": "Andes: Peru · Bolivia · Ecuador",
    "family": "Quechuan",
    "sources": [
      "https://www.omniglot.com/writing/quechua.htm",
      "https://omniglot.com/language/phrases/hello.htm",
      "https://www.omniglot.com/language/phrases/quechua.php"
    ],
    "nativeName": "Runa Simi",
    "script": "Latin",
    "group": "International",
    "phrase": "Rimaykullayki",
    "meaning": "Hello (Cusco Quechua)",
    "speakers": "~7.7 M"
  },
  {
    "name": "Māori",
    "region": "Aotearoa New Zealand",
    "family": "Austronesian · Polynesian",
    "sources": [
      "https://www.omniglot.com/writing/maori.htm",
      "https://omniglot.com/language/phrases/hello.htm",
      "https://figure.nz/chart/7p1Q6eUSokoVeqwv"
    ],
    "nativeName": "te reo Māori",
    "script": "Latin",
    "group": "International",
    "phrase": "Kia ora",
    "meaning": "Hello",
    "speakers": "~214,000"
  },
  {
    "name": "Welsh",
    "region": "Wales",
    "family": "Indo-European · Celtic",
    "sources": [
      "https://www.omniglot.com/writing/welsh.htm",
      "https://omniglot.com/language/phrases/hello.htm",
      "https://www.ons.gov.uk/peoplepopulationandcommunity/culturalidentity/language/bulletins/welshlanguagewales/census2021"
    ],
    "nativeName": "Cymraeg",
    "script": "Latin",
    "group": "International",
    "phrase": "Bore da",
    "meaning": "Good morning",
    "speakers": "~538,000"
  },
  {
    "name": "Irish",
    "region": "Ireland · Northern Ireland",
    "family": "Indo-European · Celtic",
    "sources": [
      "https://www.omniglot.com/writing/irish.htm",
      "https://omniglot.com/language/phrases/hello.htm",
      "https://www.cso.ie/en/releasesandpublications/ep/p-cpp8/censusofpopulation2022profile8-theirishlanguageandeducation/keyfindings/"
    ],
    "nativeName": "Gaeilge",
    "script": "Latin",
    "group": "International",
    "phrase": "Dia duit",
    "meaning": "Hello (singular)",
    "speakers": "~1.9 M"
  },
  {
    "name": "Basque",
    "region": "Basque Country, Spain · France",
    "family": "Language isolate",
    "sources": [
      "https://www.omniglot.com/writing/basque.htm",
      "https://omniglot.com/language/phrases/hello.htm"
    ],
    "nativeName": "euskara",
    "script": "Latin",
    "group": "International",
    "phrase": "Kaixo",
    "meaning": "Hello",
    "speakers": "~751,500"
  },
  {
    "name": "Ainu",
    "speakers": "~15",
    "region": "Hokkaidō, Japan",
    "family": "Language isolate",
    "sources": [
      "https://www.endangeredlanguages.com/elp-context/context-1203-ainu-japan-source-atlas-worlds-languages-danger",
      "https://www.omniglot.com/writing/ainu.htm",
      "https://omniglot.com/language/phrases/hello.htm",
      "https://en.wal.unesco.org/countries/japan/languages/hokkaido-ainu",
      "https://thelanguageatlas.com/language/ainu/"
    ],
    "nativeName": "Aynu=itak / アィヌ・イタㇰ",
    "script": "Katakana · Latin",
    "group": "International",
    "phrase": "Irankarapte",
    "meaning": "Hello",
    "status": "Endangered",
    "statusSource": "https://en.wal.unesco.org/countries/japan/languages/hokkaido-ainu"
  }
];
