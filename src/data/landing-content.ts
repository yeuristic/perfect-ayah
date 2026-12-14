export type LetterCue = {
  letter: string;
  name: string;
  makhraj: string;
};

export type ConfusedLetterFamily = {
  id: 'dad-zha' | 'sibilants' | 'hamzah-ayn' | 'ha-haa' | 'kha-ghayn' | 'ta-tah' | 'qaf-kaf';
  shortTab: string;
  badge: string;
  harakahScope: string;
  title: string;
  letters: LetterCue[];
  summary: string;
  exampleSurah: string;
  arabicBefore: string;
  highlightedWord: string;
  arabicAfter: string;
  transliteration: string;
  meaningNote: string;
};

export type HarakahRuleHighlight = {
  letters: string;
  harakah: string;
  note: string;
};

export type MiniAuditChoice = {
  value: string;
  isCorrect: boolean;
};

export type MiniAuditQuestion = {
  id: string;
  surahRef: string;
  familyLabel: string;
  ayahNumberArabic: string;
  prompt: string;
  blankParts: {
    before: string;
    after: string;
  };
  revealedParts: {
    before: string;
    highlight: string;
    after: string;
  };
  correctDisplay: string;
  transliteration: string;
  choices: MiniAuditChoice[];
  explanation: string;
  makhrajTip: string;
};

export type HowItWorksStep = {
  number: string;
  title: string;
  description: string;
  highlight: string;
};

export const HERO_FEATURE_VERSE = {
  surahLabel: 'AL-FATIHAH · VERSE 7',
  arabicBefore: 'غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا ',
  highlightedWord: 'الضَّالِّينَ',
  transliteration: 'Ghayril-maghdubi ‘alayhim wa la-d-dallin',
  pairComparison: [
    {
      letter: 'ض',
      name: 'Dad',
      cue: 'Side edge of the tongue pressed against the upper molars',
      note: 'Correct letter in الضَّالِّينَ & الْمَغْضُوبِ',
      isTarget: true,
    },
    {
      letter: 'ظ',
      name: 'Zha',
      cue: 'Tip of the tongue lightly against the edges of the upper front teeth',
      note: 'Often confused by non-Arab ears during recitation',
      isTarget: false,
    },
  ],
};

export type LandingVideoContent = {
  eyebrow: string;
  title: string;
  subtitle: string;
  youtubeId: string;
  youtubeUrl: `https://${string}`;
  caption: string;
  watchOnYoutubeLabel: string;
};

export const LANDING_VIDEO: LandingVideoContent = {
  eyebrow: 'WATCH THE STORY & WALKTHROUGH',
  title: 'See why Perfect Ayah exists — and how it works in action.',
  subtitle:
    'From the quiet moment at Masjid al-Haram that sparked the idea to a live walkthrough of verifying harakah-aware letter traps in daily Salah surahs.',
  youtubeId: 'FO5SrlDK650',
  youtubeUrl: 'https://youtu.be/FO5SrlDK650',
  caption: 'Origin story + full app walkthrough',
  watchOnYoutubeLabel: 'Watch on YouTube',
};

export const STORY_CHAPTER = {
  eyebrow: 'THE ORIGIN STORY · MASJID AL-HARAM, MAKKAH',
  title: 'Corrected three times without sharing a single language.',
  paragraphs: [
    'During my recent Umrah at Masjid al-Haram, I spent quiet moments between prayers making dhikr and reciting the Quran. Because I do not speak Arabic—and those sitting nearby did not speak English—we could not hold a conversation.',
    'While I was reciting, a native Arab sitting beside me listened closely. Gently, he corrected my pronunciation of the letter ض (Dad), which to his ear sounded like ظ (Zha). He tried three times to correct me until, even without a shared language, I understood exactly what he meant. I showed him I was placing my tongue at the makhraj of ض—yet somehow, to both our ears, the two sounds felt deceptively close.',
    'That moment stayed with me. If someone actively trying to place the makhraj can still blur ض and ظ, how many non-Arabic speaking Muslims (Ajam) carry hidden letter mix-ups inside the surahs they already memorized and recite in daily Salah? Because changing one Arabic letter can change the entire meaning of a verse.',
  ],
  quote:
    '“I realized we do not need another course starting from Alif-Ba-Ta. We need an interactive verification for the surahs we already pray with every day.”',
};

export const CONFUSED_LETTER_FAMILIES: ConfusedLetterFamily[] = [
  {
    id: 'dad-zha',
    shortTab: 'ض · ظ · ذ · ز',
    badge: 'Emphatic & Soft D/Z Sounds',
    harakahScope: 'Shifts by Harakah',
    title: 'Dad, Zha, Dhal & Zay',
    letters: [
      {
        letter: 'ض',
        name: 'Dad',
        makhraj: 'Side edge of the tongue pressed firmly against the upper back molars.',
      },
      {
        letter: 'ظ',
        name: 'Zha',
        makhraj: 'Heavy emphatic sound with the tip of the tongue resting lightly against the edges of the upper front teeth.',
      },
      {
        letter: 'ذ',
        name: 'Dhal',
        makhraj: 'Soft, light sound with the tip of the tongue lightly touching the edges of the upper front teeth.',
      },
      {
        letter: 'ز',
        name: 'Zay',
        makhraj: 'Sharp, voiced buzzing sound with the tip of the tongue behind the lower front teeth.',
      },
    ],
    summary:
      'On Fathah (ـَ), confusion pairs ض · ظ (and separately د · ز · ذ). On Kasrah (ـِ) and Dammah (ـُ), that confusion widens across ذ · ض · ظ · ز, and on Sukun (ـْ) across ذ · ض · ظ.',
    exampleSurah: 'Al-Fatihah 1:7',
    arabicBefore: 'غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا ',
    highlightedWord: 'الضَّالِّينَ',
    arabicAfter: '',
    transliteration: 'Ghayril-maghdubi ‘alayhim wa la-d-dallin',
    meaningNote:
      'Replacing ض in الضَّالِّينَ (“those who go astray”) with ظ (“those who remain”), ذ (“those who are humbled”), or ز (“those who slip”) changes the Arabic root and meaning completely in the closing verse of Al-Fatihah.',
  },
  {
    id: 'sibilants',
    shortTab: 'ث · س · ش · ص',
    badge: 'The Four S-Sounds',
    harakahScope: 'Harder on Kasrah · Dammah · Sukun',
    title: 'Tha, Sin, Shin & Sad',
    letters: [
      {
        letter: 'ث',
        name: 'Tha',
        makhraj: 'Soft breathy sound with the tip of the tongue between the front teeth.',
      },
      {
        letter: 'س',
        name: 'Sin',
        makhraj: 'Light, sharp whistle with the tongue tip behind the lower front teeth.',
      },
      {
        letter: 'ش',
        name: 'Shin',
        makhraj: 'Wide, diffused airflow from the middle of the tongue raised toward the palate.',
      },
      {
        letter: 'ص',
        name: 'Sad',
        makhraj: 'Heavy, emphatic whistle with the back of the tongue elevated.',
      },
    ],
    summary:
      'Many Ajam can differentiate صَ from ثَ / سَ / شَ on Fathah because the open vowel makes its heaviness obvious—yet on Kasrah (صِ), Dammah (صُ), or Sukun (صْ), they often do not realize they are swapping letters.',
    exampleSurah: 'Al-Fatihah 1:6',
    arabicBefore: 'اهْدِنَا ',
    highlightedWord: 'الصِّرَاطَ',
    arabicAfter: ' الْمُسْتَقِيمَ',
    transliteration: 'Ihdina-s-siratal-mustaqim',
    meaningNote:
      'The word الصِّرَاطَ carries Kasrah on صِ, making it easy to flatten into light سِ in every raka‘ah without noticing.',
  },
  {
    id: 'hamzah-ayn',
    shortTab: 'ء · ع',
    badge: 'Glottal vs. Middle Throat',
    harakahScope: 'All Harakat',
    title: 'Hamzah vs. ‘Ayn',
    letters: [
      {
        letter: 'ء',
        name: 'Hamzah',
        makhraj: 'Clean, crisp glottal stop articulated from the deepest part of the throat.',
      },
      {
        letter: 'ع',
        name: '‘Ayn',
        makhraj: 'Smooth, resonant constriction centered in the middle of the throat.',
      },
    ],
    summary:
      'Non-Arabic speakers often drop the middle-throat constriction of ع into a plain vowel stop ء—especially when both appear side by side.',
    exampleSurah: 'Al-Falaq 113:1',
    arabicBefore: 'قُلْ ',
    highlightedWord: 'أَعُوذُ',
    arabicAfter: ' بِرَبِّ الْفَلَقِ',
    transliteration: 'Qul a‘udhu bi-rabbil-falaq',
    meaningNote:
      'Every daily protection surah opens with ع inside أَعُوذُ (“I seek refuge”), not a flat vowel sound.',
  },
  {
    id: 'ha-haa',
    shortTab: 'ح · ه',
    badge: 'Middle vs. Deep Throat',
    harakahScope: 'All Harakat',
    title: 'Ha vs. Haa',
    letters: [
      {
        letter: 'ح',
        name: 'Ha',
        makhraj: 'Clear, sharp breathy friction from the middle throat without rasping.',
      },
      {
        letter: 'ه',
        name: 'Haa',
        makhraj: 'Soft, effortless exhale from the deepest part of the throat.',
      },
    ],
    summary:
      'During hurried recitation in prayer, crisp middle-throat ح frequently relaxes into a chest-level ه.',
    exampleSurah: 'Al-Fatihah 1:2',
    arabicBefore: '',
    highlightedWord: 'الْحَمْدُ',
    arabicAfter: ' لِلَّهِ رَبِّ الْعَالَمِينَ',
    transliteration: 'Al-hamdu lillahi rabbil-‘alamin',
    meaningNote:
      'The opening praise of every raka‘ah begins with crisp ح in الْحَمْدُ, distinct from soft ه.',
  },
  {
    id: 'kha-ghayn',
    shortTab: 'خ · غ',
    badge: 'Upper Throat Friction',
    harakahScope: 'All Harakat',
    title: 'Kha vs. Ghayn',
    letters: [
      {
        letter: 'خ',
        name: 'Kha',
        makhraj: 'Voiceless velar friction from the uppermost part of the throat near the soft palate.',
      },
      {
        letter: 'غ',
        name: 'Ghayn',
        makhraj: 'Voiced velar friction articulated from the exact same upper-throat region.',
      },
    ],
    summary:
      'Because خ and غ share the uppermost throat, voiced غ and voiceless خ can blur together—especially under Sukun.',
    exampleSurah: 'Al-Fatihah 1:7',
    arabicBefore: 'غَيْرِ ',
    highlightedWord: 'الْمَغْضُوبِ',
    arabicAfter: ' عَلَيْهِمْ',
    transliteration: 'Ghayril-maghdubi ‘alayhim',
    meaningNote:
      'Both خ and غ share the uppermost throat and easily swap when reciting quickly with Sukun.',
  },
  {
    id: 'ta-tah',
    shortTab: 'ط · ت',
    badge: 'Emphatic vs. Light Stop',
    harakahScope: 'Kasrah · Dammah · Sukun',
    title: 'Ta vs. Taa',
    letters: [
      {
        letter: 'ط',
        name: 'Ta',
        makhraj: 'Emphatic dental stop with the back of the tongue elevated toward the soft palate.',
      },
      {
        letter: 'ت',
        name: 'Taa',
        makhraj: 'Light dental stop articulated with the tongue flat behind the upper front teeth.',
      },
    ],
    summary:
      'Ajam speakers readily separate طَ from تَ on Fathah, yet merge them on Kasrah (طِ), Dammah (طُ), or Sukun (طْ) when the vowel hides the weight.',
    exampleSurah: 'At-Tin 95:2',
    arabicBefore: '',
    highlightedWord: 'وَطُورِ',
    arabicAfter: ' سِينِينَ',
    transliteration: 'Wa turi sinin',
    meaningNote:
      'Dammah on طُ softens its heaviness to non-Arab ears, making it sound almost identical to تُ.',
  },
  {
    id: 'qaf-kaf',
    shortTab: 'ق · ك',
    badge: 'Deep vs. Forward Palate',
    harakahScope: 'Kasrah · Dammah · Sukun',
    title: 'Qaf vs. Kaf',
    letters: [
      {
        letter: 'ق',
        name: 'Qaf',
        makhraj: 'Deep, resonant stop from the furthest back of the tongue against the soft palate.',
      },
      {
        letter: 'ك',
        name: 'Kaf',
        makhraj: 'Lighter stop slightly forward where the hard and soft palates meet.',
      },
    ],
    summary:
      'Ajam often distinguish قَ vs كَ on Fathah, yet collapse قِ, قُ, and قْ into ك during daily recitation.',
    exampleSurah: 'Al-Ikhlas 112:1',
    arabicBefore: '',
    highlightedWord: 'قُلْ',
    arabicAfter: ' هُوَ اللَّهُ أَحَدٌ',
    transliteration: 'Qul huwallahu ahad',
    meaningNote:
      'The word قُلْ opens Surah Al-Ikhlas with Dammah on قُ—which easily slips into light كُ when recited from memory.',
  },
];

export const HARAKAH_RULE_HIGHLIGHTS: HarakahRuleHighlight[] = [
  {
    letters: 'ص  /  ث · س · ش',
    harakah: 'Kasrah (ـِ) · Dammah (ـُ) · Sukun (ـْ)',
    note: 'Distinct on Fathah (صَ vs سَ), yet easily blurred once the vowel shifts to صِ, صُ, or صْ.',
  },
  {
    letters: 'ط · ت',
    harakah: 'Kasrah (ـِ) · Dammah (ـُ) · Sukun (ـْ)',
    note: 'Heavy طَ stands out from تَ, but طِ/تِ, طُ/تُ, and طْ/تْ sound nearly identical to Ajam ears.',
  },
  {
    letters: 'ق · ك',
    harakah: 'Kasrah (ـِ) · Dammah (ـُ) · Sukun (ـْ)',
    note: 'Deep قَ vs light كَ is easier to catch than قِ/كِ, قُ/كُ (like قُلْ), or قْ/كْ.',
  },
  {
    letters: 'ذ · ض · ظ · ز',
    harakah: 'Varies by Harakah',
    note: 'Splits into ض·ظ and د·ز·ذ on Fathah (ـَ), merges across ذ·ض·ظ·ز on Kasrah/Dammah (ـِ ـُ), and narrows to ذ·ض·ظ on Sukun (ـْ).',
  },
  {
    letters: 'ف · و',
    harakah: 'Fathah (ـَ)',
    note: 'Soft labial transition on Fathah (فَ vs وَ) can trip quick memory recall.',
  },
];

export const MINI_AUDIT_QUESTIONS: MiniAuditQuestion[] = [
  {
    id: 'fatihah-dad',
    surahRef: 'Al-Fatihah · 1:7',
    familyLabel: 'ض · ظ · ذ · ز',
    ayahNumberArabic: '٧',
    prompt: 'Tap the missing letter + harakah that completes this daily prayer verse.',
    blankParts: {
      before: 'غَيْرِ الْمَغْ',
      after: 'وبِ عَلَيْهِمْ',
    },
    revealedParts: {
      before: 'غَيْرِ ',
      highlight: 'الْمَغْضُوبِ',
      after: ' عَلَيْهِمْ',
    },
    correctDisplay: 'ضُ',
    transliteration: 'Ghayril-maghdubi ‘alayhim',
    choices: [
      { value: 'ظُ', isCorrect: false },
      { value: 'ضُ', isCorrect: true },
      { value: 'ذُ', isCorrect: false },
      { value: 'زُ', isCorrect: false },
    ],
    explanation:
      'The word الْمَغْضُوبِ uses ضُ (Dad with Dammah) from the root غ-ض-ب. On Dammah, non-Arabic ears often blur ضُ with ظُ, ذُ, or زُ—swapping the letter distorts the verse.',
    makhrajTip:
      'Press the side edge of your tongue against your upper back molars—not the tip against your front teeth.',
  },
  {
    id: 'nas-sad',
    surahRef: 'An-Nas · 114:5',
    familyLabel: 'ث · س · ش · ص',
    ayahNumberArabic: '٥',
    prompt: 'Which letter + harakah begins صُدُورِ (“chests / hearts”) in Surah An-Nas?',
    blankParts: {
      before: 'الَّذِي يُوَسْوِسُ فِي ',
      after: 'دُورِ النَّاسِ',
    },
    revealedParts: {
      before: 'الَّذِي يُوَسْوِسُ فِي ',
      highlight: 'صُدُورِ',
      after: ' النَّاسِ',
    },
    correctDisplay: 'صُ',
    transliteration: 'Alladhi yuwaswisu fi sudurin-nas',
    choices: [
      { value: 'سُ', isCorrect: false },
      { value: 'صُ', isCorrect: true },
      { value: 'ثُ', isCorrect: false },
      { value: 'شُ', isCorrect: false },
    ],
    explanation:
      'The word صُدُورِ begins with emphatic صُ (Sad with Dammah). Because Dammah softens how ص sounds to Ajam ears, it is easy to blur it into سُ, ثُ, or شُ.',
    makhrajTip:
      'Keep the back of your tongue raised for emphatic صُ as you round your lips for Dammah—do not let it relax into light سُ.',
  },
  {
    id: 'falaq-ayn',
    surahRef: 'Al-Falaq · 113:1',
    familyLabel: 'ء · ع',
    ayahNumberArabic: '١',
    prompt: 'Which throat letter + harakah sits inside أَعُوذُ (“I seek refuge”)?',
    blankParts: {
      before: 'قُلْ أَ',
      after: 'وذُ بِرَبِّ الْفَلَقِ',
    },
    revealedParts: {
      before: 'قُلْ ',
      highlight: 'أَعُوذُ',
      after: ' بِرَبِّ الْفَلَقِ',
    },
    correctDisplay: 'عُ',
    transliteration: 'Qul a‘udhu bi-rabbil-falaq',
    choices: [
      { value: 'ءُ', isCorrect: false },
      { value: 'عُ', isCorrect: true },
    ],
    explanation:
      'The word أَعُوذُ begins with Hamzah (أَ) followed immediately by ‘Ayn (عُ). Dropping عُ collapses two distinct letters into one.',
    makhrajTip:
      'Gently engage the middle of your throat for عُ after the opening أَ so the shift between the two letters stays clear.',
  },
];

export const UPCOMING_SURAH_PREVIEWS = [
  'Al-Fatihah',
  'Al-Ikhlas',
  'Al-Falaq',
  'An-Nas',
  'Al-Kafirun',
  'Al-Kawthar',
  'Al-Asr',
];

export const HOW_IT_WORKS_STEPS: HowItWorksStep[] = [
  {
    number: '01',
    title: 'Choose Surahs You Already Memorize',
    description:
      'Start directly with Al-Fatihah, Al-Ikhlas, Al-Falaq, An-Nas, and the short surahs you already recite in Salah.',
    highlight: 'No beginner alphabet drills',
  },
  {
    number: '02',
    title: 'Verify Confused Letter & Harakah Traps',
    description:
      'Interactive prompts adapt to the active harakah—testing all-vowel pairs alongside vowel-specific traps like ط/ت, ق/ك, and صِ/سِ.',
    highlight: 'Harakah-aware · ض/ظ · ث/س/ش/ص · ء/ع',
  },
  {
    number: '03',
    title: 'Spot Meaning-Changing Mistakes',
    description:
      'Word-by-word translation unlocks as you go. Whenever you pick the wrong letter, the exact letter is shown and the affected word is highlighted in red so you see which meaning changed.',
    highlight: 'Word-by-word meaning · Instant correction',
  },
];

export type MissionConclusion = {
  eyebrow: string;
  title: string;
  ayahArabic: string;
  ayahTranslation: string;
  ayahRef: string;
  paragraphs: string[];
};

export const MISSION_CONCLUSION: MissionConclusion = {
  eyebrow: 'OUR MISSION · 1,400+ YEARS OF PRESERVATION',
  title: 'Preserved letter by letter for over 1,400 years.',
  ayahArabic: 'إِنَّا نَحْنُ نَزَّلْنَا الذِّكْرَ وَإِنَّا لَهُ لَحَافِظُونَ',
  ayahTranslation:
    '“Indeed, it is We who sent down the Quran, and indeed, We will be its guardian.”',
  ayahRef: 'Surah Al-Hijr · 15:9',
  paragraphs: [
    'For more than fourteen centuries, the Quran has been preserved letter by letter—not even a single letter altered—and Allah has promised to guard it until the end of time.',
    'Helping non-Arabic speaking Muslims (Ajam) verify the exact letters of the verses they carry in their hearts is more than a quiz—it is a humble service to a sacred mission. Even when Arabic is not our mother tongue, every ayah we recite in Salah deserves clarity, precision, and reverence.',
    'Perfect Ayah is built so that the same letter-by-letter perfection preserved across fourteen centuries lives faithfully in our daily memorization—so every verse we recite stays true to how it was revealed.',
  ],
};
