# Claude: Grade 5 Arabic, PDF pages 1–20, confirmed fixes (19 Dec 2026)

Checked against grade-5/arabic/sources/books/ministry-arabic-language-grade-5-t1.pdf (Begoodboy). Source: Dot's page-001.md to page-020.md from Grade-5-Arabic-Ministry-T1-PDF-001-048.zip (the zip is untouched).

**Result:** 10 confirmed vowel-mark fixes on 6 pages, plus 1 letter error repeated in the unit banner on 3 pages. All 20 pages were compared in full: 2,957 words and 3,701 vowel marks. 8 unclear items are in claude-arabic-p001-020-unclear.md.

Before and after are exact strings from Dot's file. Where the before string appears more than once in the file, change it only on the line shown.

## Vowel-mark fixes (10)

| PDF page | Before | After | What differs | Line in Dot's file |
|---|---|---|---|---|
| 12 | لَكُمْ | لَكُم | no sukun on final م in print (only on this 2nd «شُكْرًا لَكُمْ» line) | شُكْرًا لَكُمْ؛ لِأَنَّكُمْ اقْتَصَدْتُمْ فِي اسْتِخْدَامِ مِيَاهِ النِّيلِ. |
| 12 | اقتَصَد | اقتَصَدَ | print has fatha on final د | اقتَصَد: تَوَسَّطَ/ اعتَدَلَ، والمُضادُّ: أسرَفَ. |
| 15 | دَورَك | دورَكَ | no fatha on د; print has fatha on final ك | ١- انتَظِرْ دَورَك في الكلامِ ليستَمِعَ الجميعُ. |
| 15 | تَوْعيةٍ | تَوْعِيةٍ | print has kasra under ع | حَمَلاتِ تَوْعيةٍ في المَدارِسِ وفي شَوارعِ الحَيِّ؛ للمُحافَظةِ على النهرِ من التلوُّثِ والاقتصادِ في استهلاكِ |
| 15 | أَمامَ | أَمَامَ | print has fatha on the first م too | (ب) أضَعُ علامةَ (✔) أو علامةَ (✘) أَمامَ ما يلي: |
| 15 | مُبادَرةُ | مُبادرَةُ | fatha is on ر, not on د | ١⃝ مُبادَرةُ الطلَّابِ كانَتْ للاهتِمامِ بنَظافةِ المَدْرَسةِ.   (     ) |
| 16 | وَقَعَ | وقَعَ | no fatha on و | • الكلماتُ (المُعلِّمَ – الأرضَ – نهرَ) هي التي وَقَعَ عليها فِعلُ الفاعلِ. |
| 17 | لأُكَوِّنَ | لأُكوِّنَ | no fatha on ك | ٣ أُرتِّبُ الكَلماتِ التاليةَ؛ لأُكَوِّنَ جُمَلًا فعليةً، ثم أضَعُ خَطًّا تحت المفعولِ به: |
| 18 | نَطَقْتَ | نطَقْتَ | no fatha on ن | إذا نَطَقْتَ الهمزةَ فهي هَمْزةُ القَطْعِ، |
| 20 | أَقترِحُ | أقترِحُ | no fatha on أ | منها، ومنه نصِيدُ السَّمَكَ؛ فهو كَنْزٌ غالٍ بينَ أيدِينا؛ ينبغِي أنْ نُحافِظَ عليه؛ لذلك أَقترِحُ أنْ نُقِيمَ نشاطًا مسرحيًّا، |

## Letter error in the unit banner (same error on 3 pages)

| PDF page | Before | After | What differs | Line in Dot's file |
|---|---|---|---|---|
| 15 | نيلك | نيلنا | banner prints نيلنا (no vowel marks); page 13 already has نيلنا | الوحدة الأولى: نيلك أمانة |
| 17 | نيلك | نيلنا | banner prints نيلنا (no vowel marks); page 13 already has نيلنا | الوحدة الأولى: نيلك أمانة |
| 19 | نيلك | نيلنا | banner prints نيلنا (no vowel marks); page 13 already has نيلنا | الوحدة الأولى: نيلك أمانة |

## How it was checked

Every word was compared with the book's built-in text. Every disagreement (96 words) was then checked by eye on the page image at 6x to 48x zoom. Words the built-in text misses (headings, boxes, seals: 201 words), repeated words tied to the right line (32) and words with a bare last letter (162) were also checked by eye. Pages 1 and 2 have almost no built-in text, so they were checked by eye only.
