
// Murad · Grade 6 · Social Studies Unit 1 «وطننا العربي: خصائص وتحديات» · bilingual {ar, en}; "ex" = Arabic to write in the exam.
const DATA = {
meta:{key:"murad-ss-unit1",
 hello:{ar:"امتحان الدراسات الاجتماعية غدًا الخميس ٢٢/١٠ 💪", en:"Social Studies test is TOMORROW, Thursday 22/10 💪"},
 helloSub:{ar:"المنهج: الوحدة الأولى «وطننا العربي» – الدروس ١ و٢ و٣ و٤. اجمع النجوم ⭐ وأنهِ كل المهمات!", en:"Unit 1 “Our Arab World”, Lessons 1–4. The test is in ARABIC, so every answer also shows the Arabic words to write. Collect ⭐ and finish every mission!"},
 parentIntro:{ar:"امتحان أكتوبر للصف السادس (الدراسات الاجتماعية): الخميس ٢٢/١٠/٢٠٢٦ (الحصة الثانية). لم نجد قائمة مدرسية بالمنهج للصف السادس؛ اعتمدنا على مراجعة سابقة في المستودع («الوطن العربي – الدروس ١–٤») وعلى الدروس الأربعة التي أرسلتها المدرسة.", en:"Grade 6 October test (Social Studies): Thursday 22/10/2026, 2nd lesson. We did not find a Grade 6 scope list from the school; the scope (Arab world, Lessons 1–4) comes from an earlier revision pack in the repo and the four lesson handouts the school sent."},
 verdict:{ar:"المصادر: شرح الدروس الأربعة من المدرسة (ص ٨–٣٦)، وإجابات المعلم لتدريبات الدروس ١–٣، وأسئلة التقييم الأسبوعي للدرس الأول (بدون إجابات). كل ما لم يجب عنه المعلم كتبنا إجابته من الكتاب وعليه علامة 📕.", en:"Sources: the school's handouts for all four lessons (pp. 8–36), the teacher's answers for the Lesson 1–3 exercises, and the school's Lesson 1 weekly test (questions only). Everything the teacher did not answer was answered by us from the book and is marked 📕."},
 notes:[
  {ar:"نماذج التقييم (أ/ب/ج) للدروس ٢ و٣ و٤ كتبناها نحن من تدريبات الكتاب لأن كتيب التقييمات لهذه الدروس غير متوفر.", en:"Models A/B/C for Lessons 2, 3 and 4 were written by us from the book's exercises, because the assessment booklet for those lessons is not available."},
  {ar:"تدريبات الدرس الرابع (التحديات البيئية) ليس لها إجابات من المعلم؛ الإجابات من نص الدرس.", en:"Lesson 4 (environmental challenges) exercises have no teacher answers; answers are taken from the lesson text."},
  {ar:"في إجابة المعلم ص٢٨: «تعيش الأسود في الغابات الاستوائية» = خطأ (تعيش في حشائش السافانا).", en:"Teacher's key p.28: “Lions live in equatorial forests” is FALSE (they live in the savanna)."},
  {ar:"الخرائط مأخوذة من صفحات الكتاب نفسها.", en:"The maps are the book's own maps."}]},

lessons: [
 {id:"l1", icon:"🌍", color:"#2563eb",
  title:{ar:"الدرس الأول: وطننا العربي (الموقع – الأهمية)", en:"Lesson 1: Our Arab World (location and importance)"},
  pages:{ar:"الكتاب ص ٨–١٥", en:"Book pages 8–15"},
  facts:[
   {h:{ar:"الوطن العربي في أرقام", en:"The Arab world in numbers"},
    t:{ar:"يضم الوطن العربي ٢٢ دولة تقع في قارتين هما إفريقيا وآسيا، ومساحته حوالي ١٣ مليون كيلومتر مربع. يجمعه لغة وعادات وتقاليد واحدة وتاريخ مشترك.", en:"The Arab world has 22 countries in TWO continents, Africa and Asia. Its area is about 13 million km². The countries share one language, customs and a common history."},
    ex:"يضم الوطن العربي ٢٢ دولة في قارتي إفريقيا وآسيا – مساحته حوالي ١٣ مليون كم²"},
   {h:{ar:"الجناح الآسيوي", en:"The Asian wing"},
    t:{ar:"يمثل ٢٨٪ من المساحة وعدده ١٢ دولة: فلسطين، الأردن، لبنان، سوريا، العراق، الكويت، السعودية، البحرين، قطر، الإمارات، عمان، اليمن.", en:"28% of the area, 12 countries: Palestine, Jordan, Lebanon, Syria, Iraq, Kuwait, Saudi Arabia, Bahrain, Qatar, UAE, Oman, Yemen."},
    ex:"الجناح الآسيوي: ٢٨٪ من المساحة – ١٢ دولة"},
   {h:{ar:"الجناح الإفريقي", en:"The African wing"},
    t:{ar:"يمثل ٧٢٪ من المساحة (الجزء الأكبر) وعدده ١٠ دول: مصر، السودان، ليبيا، تونس، الجزائر، المغرب، موريتانيا، جيبوتي، الصومال، جزر القمر (في المحيط الهندي). يفصل البحر الأحمر بين الجناحين.", en:"72% of the area (the BIGGER part), 10 countries: Egypt, Sudan, Libya, Tunisia, Algeria, Morocco, Mauritania, Djibouti, Somalia, Comoros (in the Indian Ocean). The RED SEA separates the two wings."},
    ex:"الجناح الإفريقي: ٧٢٪ من المساحة – ١٠ دول – يفصل البحر الأحمر بين الجناحين"},
   {h:{ar:"الأكبر والأصغر", en:"Biggest and smallest"},
    t:{ar:"الجزائر أكبر الدول العربية مساحة، والبحرين أصغرها.", en:"ALGERIA is the biggest Arab country by area; BAHRAIN is the smallest."},
    ex:"الجزائر أكبر الدول العربية مساحة والبحرين أصغرها"},
   {h:{ar:"الموقع الجغرافي", en:"Geographic location"},
    t:{ar:"الموقع الجغرافي: موقع الوطن العربي بالنسبة لليابس والماء. يقع في وسط قارات العالم القديم (إفريقيا وآسيا وأوروبا)، ما جعله يحتل مكانة مهمة بين دول العالم.", en:"Geographic location = where a place is compared with LAND and WATER. The Arab world is in the middle of the Old World continents (Africa, Asia, Europe), which gives it an important place in the world."},
    ex:"الموقع الجغرافي: موقع الوطن العربي بالنسبة لليابس والماء"},
   {h:{ar:"حدود الوطن العربي", en:"The Arab world's borders"},
    t:{ar:"الشرق: جبال كردستان، جبال زاجروس، الخليج العربي، خليج عُمان. الشمال: البحر المتوسط، جبال طوروس. الجنوب: المحيط الهندي، بحر العرب، الصحراء الكبرى. الغرب: المحيط الأطلنطي.", en:"EAST: Kurdistan and Zagros mountains, the Arabian Gulf, the Gulf of Oman. NORTH: the Mediterranean Sea and the Taurus mountains. SOUTH: the Indian Ocean, the Arabian Sea, the Great Sahara. WEST: the Atlantic Ocean."},
    ex:"شرقًا: الخليج العربي وجبال زاجروس – شمالًا: البحر المتوسط وجبال طوروس – جنوبًا: المحيط الهندي – غربًا: المحيط الأطلنطي"},
   {h:{ar:"الموقع الفلكي", en:"Astronomical location"},
    t:{ar:"الموقع الفلكي: الموقع بالنسبة لخطوط الطول ودوائر العرض. يمتد الوطن العربي بين دائرتي عرض ٢° جنوبًا و٣٧٫٥° شمالًا، وبين خطي طول ٦٠° شرقًا و١٧° غربًا. يقع معظمه في نصف الكرة الشمالي، وأثّر ذلك على مناخه ونباتاته. جزر القمر هي الدولة الوحيدة خارج هذا النطاق، ويمر خط جرينتش (صفر) بالجزائر.", en:"Astronomical location = position by longitude and latitude. The Arab world lies between latitudes 2° SOUTH and 37.5° NORTH, and longitudes 60° EAST and 17° WEST. Most of it is in the northern hemisphere, which affects its climate and plants. Comoros is the only country outside this range. The Greenwich line (0°) passes through ALGERIA."},
    ex:"الموقع الفلكي: الموقع بالنسبة لخطوط الطول ودوائر العرض – بين دائرتي عرض ٢° جنوبًا و٣٧٫٥° شمالًا"},
   {h:{ar:"الأهمية الحضارية", en:"Importance for civilisation"},
    t:{ar:"نشأت على أرض الوطن العربي حضارات قديمة كثيرة منها الحضارة المصرية وحضارة العراق وحضارة اليمن.", en:"Many ancient civilisations began in the Arab world: the Egyptian, the Iraqi (Mesopotamian) and the Yemeni civilisations."},
    ex:"نشأت به حضارات قديمة مثل الحضارة المصرية وحضارة العراق وحضارة اليمن"},
   {h:{ar:"الأهمية الدينية", en:"Religious importance"},
    t:{ar:"الوطن العربي مهد الديانات السماوية الثلاث (اليهودية – المسيحية – الإسلام)، وبه أماكن مقدسة يقصدها الزوار من أنحاء العالم مثل الكعبة المشرفة (السعودية) والمسجد الأقصى وكنيسة المهد (فلسطين).", en:"The Arab world is the cradle of the three heavenly religions (Judaism, Christianity, Islam). It has holy places visited from all over the world: the Kaaba (Saudi Arabia), Al-Aqsa Mosque and the Church of the Nativity (Palestine)."},
    ex:"مهد الديانات السماوية الثلاث وبه أماكن دينية مقدسة مثل الكعبة المشرفة والمسجد الأقصى وكنيسة المهد"},
   {h:{ar:"الأهمية الاقتصادية والإستراتيجية", en:"Economic and strategic importance"},
    t:{ar:"يطل على مسطحات مائية مهمة (البحر المتوسط والبحر الأحمر والخليج العربي) فيتحكم في طرق التجارة العالمية، ومساحته الواسعة وموارده (المعادن والبترول) تنوّع الإنتاج. ويتحكم في ممرات مائية مهمة: قناة السويس، مضيق هرمز، مضيق باب المندب، مضيق جبل طارق؛ لذلك له أهمية كبيرة وقت الحروب.", en:"It looks onto important seas (Mediterranean, Red Sea, Arabian Gulf), so it controls world TRADE routes. Its big area and resources (minerals, oil) give many kinds of production. It controls key waterways: the SUEZ CANAL and the straits of HORMUZ, BAB EL-MANDEB and GIBRALTAR, so it matters a lot in wars."},
    ex:"يطل على مسطحات مائية مهمة جعلته يتحكم في طرق التجارة العالمية – تنوع الموارد الطبيعية"},
   {h:{ar:"الممرات المائية", en:"The waterways"},
    t:{ar:"قناة السويس تربط البحر الأحمر بالبحر المتوسط. مضيق جبل طارق يربط البحر المتوسط بالمحيط الأطلنطي. مضيق باب المندب تشرف عليه اليمن وجيبوتي. مضيق هرمز تشرف عليه عُمان.", en:"The Suez Canal joins the Red Sea and the Mediterranean. The Strait of Gibraltar joins the Mediterranean and the Atlantic. Yemen and Djibouti look onto Bab el-Mandeb. Oman looks onto the Strait of Hormuz."},
    ex:"قناة السويس: بين البحرين الأحمر والمتوسط – جبل طارق: بين المتوسط والأطلنطي – باب المندب: اليمن وجيبوتي – هرمز: عمان"},
   {h:{ar:"مطمع للمحتلين", en:"A target for invaders"},
    t:{ar:"الموقع الجغرافي المتميز والثروات الطبيعية جعلا الوطن العربي مطمعًا لكثير من المحتلين عبر العصور المختلفة.", en:"Its special location and natural wealth made the Arab world a target for many invaders through history."},
    ex:"الموقع الجغرافي المتميز والثروات الطبيعية جعلاه مطمعًا لكثير من المحتلين عبر العصور"}
  ]},
 {id:"l2", icon:"⛰️", color:"#b45309",
  title:{ar:"الدرس الثاني: تضاريس وطننا العربي", en:"Lesson 2: Landforms of the Arab world"},
  pages:{ar:"الكتاب ص ١٦–٢٣", en:"Book pages 16–23"},
  facts:[
   {h:{ar:"كيف تكوّنت التضاريس؟", en:"How the landforms were made"},
    t:{ar:"تكونت منذ ملايين السنين بفعل عوامل باطنية (الالتواءات والانكسارات والبراكين) كونت الجبال والهضاب، وعوامل سطحية (الرياح والمياه) شكلت السهول والوديان.", en:"Millions of years ago, INSIDE forces (folds, faults, volcanoes) made the mountains and plateaus, and SURFACE forces (wind and water) shaped the plains and valleys."},
    ex:"عوامل باطنية مثل الالتواءات والانكسارات – عوامل سطحية مثل الرياح والمياه"},
   {h:{ar:"الجبال الانكسارية", en:"Fault mountains"},
    t:{ar:"نشأت نتيجة حركات انكسارية في القشرة الأرضية، منها: جبال البحر الأحمر (في مصر والسودان)، وجبال الحجاز وعسير ومرتفعات اليمن (في السعودية واليمن).", en:"Made by FAULT movements (cracks) in the Earth's crust: the Red Sea Mountains (Egypt and Sudan), and the Hijaz and Asir mountains and Yemen highlands (Saudi Arabia and Yemen)."},
    ex:"الجبال الانكسارية: جبال البحر الأحمر وجبال الحجاز وعسير ومرتفعات اليمن"},
   {h:{ar:"الجبال الالتوائية", en:"Fold mountains"},
    t:{ar:"نشأت نتيجة حركات التوائية تعرضت لها الأرض، منها: جبال زاجروس وجبال عمان وجبال أطلس التي تمتد في ثلاث دول: تونس والجزائر والمغرب، وبها أعلى جبل بالوطن العربي وهو جبل توبقال.", en:"Made by FOLD movements (bending): the Zagros mountains, the Oman mountains and the ATLAS mountains, which run through 3 countries: Tunisia, Algeria and Morocco. Atlas has the highest mountain in the Arab world: Mount TOUBKAL."},
    ex:"جبال أطلس التوائية تمتد في تونس والجزائر والمغرب – أعلى قمة جبل توبقال"},
   {h:{ar:"أهمية الجبال", en:"Why mountains matter"},
    t:{ar:"استخدمها الإنسان في استخراج المعادن ومواد البناء، وتتميز بالمناظر الخلابة التي تجذب السياح.", en:"People take minerals and building materials from them, and their beautiful views attract tourists."},
    ex:"استخراج المعادن ومواد البناء – المناظر الخلابة تجذب السياح"},
   {h:{ar:"الهضاب", en:"Plateaus"},
    t:{ar:"الهضاب أكثر مظاهر السطح انتشارًا. أكبرها هضبة شمال إفريقيا: تمتد من البحر الأحمر شرقًا إلى المحيط الأطلنطي غربًا ومن البحر المتوسط شمالًا إلى وسط إفريقيا جنوبًا. هضاب الجناح الآسيوي: بادية الشام في الشمال، نجد في الوسط، حضرموت في الجنوب.", en:"Plateaus are the MOST widespread landform. The biggest is the NORTH AFRICA plateau (Red Sea to the Atlantic, Mediterranean to central Africa). Asian wing plateaus: Badiyat al-Sham (north), NAJD (middle), HADRAMAUT (south)."},
    ex:"الهضاب أكثر مظاهر السطح انتشارًا – أكبرها هضبة شمال إفريقيا"},
   {h:{ar:"الواحات", en:"Oases"},
    t:{ar:"أرض منخفضة وسط الصحراء تُزرع باستخدام المياه الجوفية، لذلك يعيش فيها السكان ويمارسون الزراعة، منها واحة سيوة في مصر وواحة عين صالح في الجزائر.", en:"Low land in the middle of the desert, farmed with GROUNDWATER, so people live there and farm. Examples: Siwa (Egypt) and Ain Salah (Algeria)."},
    ex:"الواحة: أرض منخفضة وسط الصحراء تزرع بالمياه الجوفية – سيوة في مصر وعين صالح في الجزائر"},
   {h:{ar:"الكثبان الرملية", en:"Sand dunes"},
    t:{ar:"تجمعات من الرمال الخفيفة تكونت بفعل التعرية الهوائية، وتنتشر في المناطق الصحراوية مثل بحر الرمال العظيم بين مصر وليبيا.", en:"Piles of light sand made by WIND erosion, found in deserts, like the Great Sand Sea between Egypt and Libya."},
    ex:"تكونت بفعل التعرية الهوائية مثل بحر الرمال العظيم"},
   {h:{ar:"الأودية الجافة", en:"Dry valleys"},
    t:{ar:"مجارٍ كانت تملؤها المياه قديمًا ثم جفت، تكونت بفعل التعرية المائية، وتستخدم طرقًا للنقل والمواصلات واستخراج المياه الجوفية، مثل وادي العلاقي في مصر ووادي الدواسر في السعودية.", en:"Channels that were full of water long ago and then dried up, made by WATER erosion. Used as roads and to get groundwater, like Wadi Allaqi (Egypt) and Wadi Al-Dawasir (Saudi Arabia)."},
    ex:"الأودية الجافة: مجارٍ كانت تملؤها المياه قديمًا ثم جفت – تستخدم طرقًا للنقل واستخراج المياه الجوفية"},
   {h:{ar:"التعرية المائية والهوائية", en:"Water and wind erosion"},
    t:{ar:"التعرية المائية: نحت الصخور ونقلها وإرسابها بواسطة المياه. التعرية الهوائية: نحت الصخور ونقلها وإرسابها بواسطة الرياح.", en:"Water erosion = water carves rocks, carries them and drops them. Wind erosion = the same done by WIND."},
    ex:"التعرية المائية: نحت الصخور ونقلها وإرسابها بواسطة المياه"},
   {h:{ar:"السهول", en:"Plains"},
    t:{ar:"أراضٍ مستوية أو شبه مستوية، ثلاثة أنواع: ١) السهول الفيضية: كونها إرساب الأنهار، خصبة ويتركز بها السكان، مثل سهول النيل في مصر والسودان ودجلة والفرات في العراق. ٢) السهول الساحلية: سهول البحر المتوسط تربتها خصبة صالحة للزراعة، وسهول البحر الأحمر والخليج العربي غنية بالمعادن ومصادر الطاقة. ٣) السهول الصحراوية: كونتها الرياح بالنحت أو الترسيب، رملية أو صخرية، ونادرة الغطاء النباتي.", en:"Flat or nearly flat land, 3 kinds: 1) FLOOD plains, made by rivers dropping mud: fertile and crowded (the Nile in Egypt and Sudan; Tigris and Euphrates in Iraq). 2) COASTAL plains: Mediterranean ones have fertile farm soil; Red Sea and Gulf ones are rich in minerals and energy. 3) DESERT plains, made by wind: sandy or rocky, with very few plants."},
    ex:"السهول الفيضية – السهول الساحلية – السهول الصحراوية"},
   {h:{ar:"التضاريس والأنشطة الاقتصادية", en:"Landforms and jobs"},
    t:{ar:"ساعد تنوع مظاهر السطح على تنوع الموارد، وبالتالي تنوع الأنشطة الاقتصادية مثل الزراعة والصيد والتعدين والسياحة والصناعة.", en:"Different landforms give different resources, so many kinds of work: farming, fishing, mining, tourism and industry."},
    ex:"تنوع التضاريس يؤدي إلى تنوع الموارد والأنشطة الاقتصادية"},
   {h:{ar:"واحة سيوة", en:"Siwa Oasis"},
    t:{ar:"جوها جاف يساعد على علاج بعض أمراض الجهاز التنفسي، ورمالها البيضاء الساخنة تعالج الروماتيزم وآلام المفاصل، وعيون المياه الكبريتية تعالج بعض الأمراض الجلدية.", en:"Its dry air helps some breathing illnesses, its hot white sand treats rheumatism and joint pain, and its sulphur springs treat some skin diseases."},
    book:true}
  ]},
 {id:"l3", icon:"🌦️", color:"#059669",
  title:{ar:"الدرس الثالث: وطننا العربي (المناخ – النبات الطبيعي)", en:"Lesson 3: Climate and natural plants"},
  pages:{ar:"الكتاب ص ٢٤–٢٩", en:"Book pages 24–29"},
  facts:[
   {h:{ar:"العوامل المؤثرة في المناخ", en:"What controls the climate"},
    t:{ar:"١) الموقع الفلكي ٢) الموقع بالنسبة للمسطحات المائية ٣) مظاهر السطح.", en:"1) Astronomical location 2) Position compared with seas and oceans 3) Landforms."},
    ex:"الموقع الفلكي – الموقع بالنسبة للمسطحات المائية – مظاهر السطح"},
   {h:{ar:"الموقع الفلكي", en:"Astronomical location"},
    t:{ar:"المناطق القريبة من دائرة الاستواء أعلى حرارة، وتقل الحرارة كلما ابتعدنا عنها شمالًا أو جنوبًا؛ لذلك معظم الوطن العربي حار ما عدا الأجزاء الشمالية فمناخها معتدل.", en:"Places near the Equator are hotter; it gets cooler as you go away from it. So most of the Arab world is HOT, except the northern parts, which are mild."},
    ex:"معظم الوطن العربي يتميز بالمناخ الحار ما عدا الأجزاء الشمالية معتدلة"},
   {h:{ar:"المسطحات المائية", en:"Near or far from the sea"},
    t:{ar:"المناطق القريبة من البحار والمحيطات معتدلة المناخ، والبعيدة عنها (الداخلية) شديدة الحرارة صيفًا وشديدة البرودة شتاءً، مثل اختلاف الحرارة بين الإسكندرية والرياض.", en:"Places near seas are mild. Places far inland are very hot in summer and very cold in winter. Example: Alexandria (coast) vs Riyadh (inland)."},
    ex:"المناطق القريبة من المسطحات المائية معتدلة والبعيدة شديدة الحرارة صيفًا وشديدة البرودة شتاءً"},
   {h:{ar:"مظاهر السطح", en:"Landforms"},
    t:{ar:"الارتفاع: كلما ارتفعنا ١٥٠ مترًا عن سطح البحر تنخفض الحرارة درجة واحدة؛ لذلك تغطي الثلوج بعض القمم العالية مثل جبال لبنان. اتجاه الكتل الجبلية: السفوح المواجهة للرياح المحملة ببخار الماء أغزر مطرًا من السفوح الداخلية، مثل جبال أطلس.", en:"HEIGHT: every 150 m up, the temperature drops 1°C, so snow covers some high peaks like Lebanon's mountains. MOUNTAIN DIRECTION: slopes facing wet winds get much more rain than the inner slopes, like the Atlas mountains."},
    ex:"كلما ارتفعنا ١٥٠ مترًا تنخفض الحرارة درجة واحدة"},
   {h:{ar:"الإقليم المناخي", en:"Climate region"},
    t:{ar:"مساحة من الأرض لها نفس الخصائص المناخية من حيث الحرارة والمطر. في الوطن العربي ثلاثة أقاليم: البحر المتوسط – الصحراوي الحار – المداري.", en:"An area with the SAME climate (heat and rain). The Arab world has 3: Mediterranean, hot desert, tropical."},
    ex:"الإقليم المناخي: مساحة من الأرض لها نفس الخصائص المناخية من حيث الحرارة والمطر"},
   {h:{ar:"إقليم البحر المتوسط", en:"Mediterranean region"},
    t:{ar:"يمتد في الأجزاء الشمالية. حار صيفًا، معتدل ممطر شتاءً. تنمو الغابات المعتدلة فوق المنحدرات الجبلية (الزيتون والأرز)، والحشائش المعتدلة (الإستبس) تزدهر شتاءً وتجف صيفًا وتُربى عليها الأغنام والماعز.", en:"In the NORTH. Hot summer, mild rainy winter. Temperate forests on mountain slopes (olive and cedar trees); STEPPE grass grows in winter, dries in summer, and feeds sheep and goats."},
    ex:"الأجزاء الشمالية – حار صيفًا معتدل ممطر شتاءً – الغابات المعتدلة (الزيتون والأرز) وحشائش الإستبس"},
   {h:{ar:"الإقليم الصحراوي الحار", en:"Hot desert region"},
    t:{ar:"يقع بين إقليم البحر المتوسط شمالًا والمداري جنوبًا، ويسود معظم الوطن العربي. شديد الحرارة صيفًا (خاصة نهارًا) وشديد البرودة شتاءً (خاصة ليلًا). تنمو الأعشاب القصيرة في المناطق قليلة المطر والنباتات الشوكية في المناطق نادرة المطر. يعيش به الزواحف والإبل والغزلان.", en:"Between the Mediterranean (north) and tropical (south) regions; covers MOST of the Arab world. Very hot in summer (by day), very cold in winter (by night). Short grasses where there is little rain; THORNY plants where rain is rare. Animals: reptiles, camels, gazelles."},
    ex:"شديد الحرارة صيفًا وشديد البرودة شتاءً – نادر المطر – نباتات شوكية وأعشاب قصيرة – الإبل والغزلان والزواحف"},
   {h:{ar:"الإقليم المداري", en:"Tropical region"},
    t:{ar:"يقع في جنوب الوطن العربي. حار ممطر صيفًا، معتدل جاف شتاءً. تنمو به الغابات المدارية وتكثر بها أشجار السنط التي يُستخرج منها الصمغ العربي، وحشائش السافانا تتدرج في الطول حسب كمية المطر. من حيواناته: الزراف والأسود والنمور والأفيال، وتعيش جميعها في السافانا.", en:"In the SOUTH. Hot and rainy in summer, mild and dry in winter. Tropical forests with ACACIA trees, which give GUM ARABIC; SAVANNA grass, taller where there is more rain. Animals: giraffes, lions, tigers and elephants, all living in the savanna."},
    ex:"جنوب الوطن العربي – حار ممطر صيفًا معتدل جاف شتاءً – الغابات المدارية وأشجار السنط (الصمغ العربي) وحشائش السافانا"},
   {h:{ar:"تأثير المناخ على الاقتصاد", en:"Climate and the economy"},
    t:{ar:"تنوع المحاصيل الزراعية من مكان لآخر، وتنشيط السياحة البيئية، وتحقيق التكامل بين الدول العربية من خلال تبادل المحاصيل والمنتجات.", en:"Different crops in different places, more eco-tourism, and Arab countries helping each other by trading crops and products."},
    ex:"تنوع المحاصيل الزراعية – تنشيط السياحة البيئية – تحقيق التكامل بين الدول العربية"}
  ]},
 {id:"l4", icon:"🌱", color:"#7c3aed",
  title:{ar:"الدرس الرابع: التحديات البيئية في وطننا العربي", en:"Lesson 4: Environmental challenges"},
  pages:{ar:"الكتاب ص ٣٠–٣٦", en:"Book pages 30–36"},
  facts:[
   {h:{ar:"التغير المناخي", en:"Climate change"},
    t:{ar:"تغير طويل في درجات الحرارة وأنماط المطر، ويؤدي إلى موجات جفاف وحرائق غابات وانقراض نباتات. يواجه الوطن العربي بسببه الجفاف وندرة المياه العذبة والتصحر وتلوث الهواء والسيول.", en:"A LONG change in temperatures and rain patterns. It brings droughts, forest fires and plants dying out. Because of it the Arab world faces drought, fresh-water shortage, desertification, air pollution and flash floods."},
    ex:"التغير المناخي: تغير طويل في درجات الحرارة وأنماط المطر"},
   {h:{ar:"ندرة المياه العذبة: الأسباب", en:"Water shortage: causes"},
    t:{ar:"قلة سقوط الأمطار – سوء إدارة الموارد المائية باستخدام طرق الري التقليدية (القديمة) – زيادة عدد السكان.", en:"Little rain – bad use of water with old (flood) irrigation – more people."},
    ex:"قلة سقوط الأمطار – سوء إدارة الموارد المائية – زيادة عدد السكان"},
   {h:{ar:"ندرة المياه: الحلول", en:"Water shortage: solutions"},
    t:{ar:"ترشيد استهلاك المياه – تحسين شبكات المياه والصرف الصحي – حملات توعية – طرق ري حديثة مثل الري بالرش والتنقيط.", en:"Use less water – fix water and sewage networks – awareness campaigns – modern irrigation (sprinklers and DRIP)."},
    ex:"ترشيد الاستهلاك – تحسين شبكات المياه والصرف الصحي – الري بالرش والتنقيط"},
   {h:{ar:"الجفاف", en:"Drought"},
    t:{ar:"الجفاف: نقص كمية الأمطار خلال فترة زمنية محددة. يؤدي إلى نقص الغذاء، والتأثير السلبي على الزراعة والرعي، وانتشار الأمراض وسوء التغذية. مواجهته: إعادة تدوير المياه، تطوير شبكات الري، ترشيد استهلاك المياه. عانت الصومال من موجة جفاف أدت إلى مجاعة لأكثر من مليون إنسان.", en:"DROUGHT = less rain than normal over a period. It causes food shortage, harms farming and grazing, and spreads disease and hunger. Solutions: recycle water, improve irrigation, use less water. Somalia had a drought that caused famine for over a million people."},
    ex:"الجفاف: نقص كمية الأمطار خلال فترة زمنية محددة"},
   {h:{ar:"التصحر", en:"Desertification"},
    t:{ar:"التصحر: تناقص قدرة الأراضي الزراعية على الإنتاج. أسبابه: زحف الكثبان الرملية – قطع الأشجار – تناقص الأمطار والمياه الجوفية – الرعي الجائر – التوسع العمراني.", en:"DESERTIFICATION = farmland becomes less able to grow crops. Causes: moving sand dunes, cutting trees, less rain and groundwater, OVERGRAZING (too many animals eating), and building on farmland."},
    ex:"التصحر: تناقص قدرة الأراضي الزراعية على الإنتاج – زحف الكثبان وقطع الأشجار والرعي الجائر والتوسع العمراني"},
   {h:{ar:"تلوث الهواء", en:"Air pollution"},
    t:{ar:"أسبابه: حرق النفايات – العواصف الرملية – زيادة النشاط الصناعي – الاعتماد على مصادر الطاقة غير المتجددة. مواجهته: الطاقة المتجددة – زيادة المساحات الخضراء – النقل المستدام – إعادة تدوير النفايات.", en:"Causes: burning rubbish, sandstorms, more factories, using non-renewable energy. Solutions: renewable energy (sun, wind), more green spaces, clean (sustainable) transport, recycling."},
    ex:"أسبابه: حرق النفايات والعواصف الرملية والنشاط الصناعي – مواجهته: الطاقة المتجددة وزيادة المساحات الخضراء"},
   {h:{ar:"السيول", en:"Flash floods"},
    t:{ar:"السيول: أمطار غزيرة وفجائية تتجمع وتتدفق بسرعة في الأودية. أخطارها: تدمير البنية التحتية، إتلاف المحاصيل، خسائر في الأرواح والممتلكات، انتشار الأمراض. مواجهتها: التكنولوجيا للتنبؤ – بناء السدود للاستفادة منها في الزراعة – مخرات السيول – تطوير البنية التحتية. أنشأ المصريون القدماء مخرات (مجاري مائية) لتصريف مياه الأمطار وحماية المعابد والمقابر.", en:"FLASH FLOODS = heavy sudden rain that collects and rushes through valleys. Damage: roads and buildings, crops, lives and property, disease. Solutions: technology to predict them, DAMS (water for farming), flood channels, better infrastructure. Ancient Egyptians dug channels to protect temples and tombs."},
    ex:"السيول: أمطار غزيرة وفجائية تتجمع وتتدفق بسرعة في الأودية – بناء السدود ومخرات السيول"},
   {h:{ar:"إجراءات عاجلة", en:"Urgent actions"},
    t:{ar:"الحد من انبعاثات الغازات الدفيئة – الاعتماد على الطاقة المتجددة – تفعيل القوانين البيئية – حماية الغابات وزيادة المساحات الخضراء.", en:"Cut greenhouse gases – use renewable energy – enforce environmental laws – protect forests and add green spaces."}},
   {h:{ar:"جهود الدول العربية", en:"What Arab countries are doing"},
    t:{ar:"مصر: مبادرة زراعة ١٠٠ مليون شجرة مثمرة لتحسين الهواء وتقليل التلوث ومواجهة التغيرات المناخية. السعودية: مبادرة زراعة ٤٥٠ مليون شجرة في الدول العربية، وإنشاء مدينة نيوم الخضراء التي تعتمد على الطاقة النظيفة.", en:"EGYPT: plant 100 million fruit trees to clean the air and fight climate change. SAUDI ARABIA: plant 450 million trees in Arab countries, and build NEOM, a green city running on clean energy."},
    ex:"مصر: مبادرة زراعة ١٠٠ مليون شجرة – السعودية: ٤٥٠ مليون شجرة ومدينة نيوم الخضراء"}
  ]}
],

school: [
 // ---------------- Lesson 1 ----------------
 {lesson:"l1", title:{ar:"الدرس الأول – أسئلة داخل الدرس (ص٩–١٣)", en:"Lesson 1 – Questions inside the lesson (pp. 9–13)"}, src:"book", qs:[
  {q:{ar:"يفصل بين جناحي الوطن العربي البحر ....", en:"The two wings of the Arab world are separated by the .... Sea."}, a:"البحر الأحمر", ae:"The Red Sea"},
  {q:{ar:"تتركز معظم مساحة اليابس في الجناح ....", en:"Most of the land is in the .... wing."}, a:"الإفريقي", ae:"African"},
  {q:{ar:"أصغر الدول العربية من حيث المساحة هي دولة ....", en:"The smallest Arab country is ...."}, a:"البحرين", ae:"Bahrain"},
  {q:{ar:"هل تطل جميع الدول العربية على مسطحات مائية؟ وضح.", en:"Do all Arab countries have a coast? Explain."}, a:"نعم، تطل جميع الدول العربية على مسطحات مائية، وإن كان ساحل بعضها قصيرًا مثل الأردن (خليج العقبة) والعراق (الخليج العربي)", ae:"Yes – every Arab country touches some sea, though Jordan (Gulf of Aqaba) and Iraq (Arabian Gulf) have very short coasts", note:{ar:"سؤال مفتوح؛ الإجابة اجتهاد منا.", en:"Open question; our suggested answer."}},
  {q:{ar:"ما الدولة العربية الوحيدة التي يمر بها خط جرينتش؟", en:"Which Arab country does the Greenwich line pass through? (book: the only one)"}, a:"الجزائر", ae:"Algeria"},
  {q:{ar:"اذكر أحد حدود الوطن العربي المائية.", en:"Name one water border of the Arab world."}, a:"المحيط الأطلنطي غربًا (أو البحر المتوسط شمالًا – المحيط الهندي جنوبًا – الخليج العربي شرقًا)", ae:"The Atlantic Ocean (west) – or Mediterranean, Indian Ocean, Arabian Gulf"},
  {q:{ar:"الممر المائي الذي يربط بين البحرين الأحمر والمتوسط هو ....", en:"The waterway joining the Red Sea and the Mediterranean is ...."}, a:"قناة السويس", ae:"The Suez Canal"},
  {q:{ar:"يربط مضيق جبل طارق بين البحر .... والمحيط ....", en:"The Strait of Gibraltar joins the .... Sea and the .... Ocean."}, a:"المتوسط – الأطلنطي", ae:"Mediterranean – Atlantic"},
  {q:{ar:"الدول التي تشرف على مضيق باب المندب: دولة .... ودولة ....", en:"Which countries look onto Bab el-Mandeb?"}, a:"اليمن وجيبوتي", ae:"Yemen and Djibouti"},
  {q:{ar:"تشرف دولة عُمان على مضيق ....", en:"Oman looks onto the Strait of ...."}, a:"هرمز", ae:"Hormuz"}
 ]},
 {lesson:"l1", title:{ar:"الدرس الأول – تدريبات الدرس (ص١٤–١٥) – إجابات المعلم", en:"Lesson 1 – End-of-lesson exercises (pp. 14–15) – teacher's answers"}, qs:[
  {q:{ar:"اكتب مدلول الأرقام على الخريطة: ١ المحيط .. ٢ الصحراء .. ٣ المحيط .. ٤ أكبر الدول مساحة .. ٥ البحر .. ٦ جبال .. ٧ مضيق ..", en:"Name the numbers on the map: 1 ocean, 2 desert, 3 ocean, 4 biggest country, 5 sea, 6 mountains, 7 strait."}, a:"١ الأطلنطي – ٢ الكبرى – ٣ الهندي – ٤ الجزائر – ٥ المتوسط – ٦ طوروس – ٧ باب المندب", ae:"1 Atlantic, 2 Great Sahara, 3 Indian, 4 Algeria, 5 Mediterranean, 6 Taurus, 7 Bab el-Mandeb"},
  {q:{ar:"صنّف: (مصر – قطر – البحرين – السودان – المغرب – اليمن – الجزائر – الصومال – فلسطين – العراق) إلى دول آسيوية وإفريقية.", en:"Sort into Asian and African Arab countries: Egypt, Qatar, Bahrain, Sudan, Morocco, Yemen, Algeria, Somalia, Palestine, Iraq."}, a:"آسيوية: قطر – البحرين – اليمن – فلسطين – العراق\nإفريقية: مصر – السودان – المغرب – الجزائر – الصومال", ae:"Asian: Qatar, Bahrain, Yemen, Palestine, Iraq. African: Egypt, Sudan, Morocco, Algeria, Somalia."},
  {q:{ar:"صواب أم خطأ: يجمع الدول العربية تاريخ مشترك.", en:"True or false: Arab countries share a common history."}, a:"صواب", ae:"True"},
  {q:{ar:"صواب أم خطأ: تقع جبال طوروس شرق الوطن العربي.", en:"True or false: the Taurus mountains are EAST of the Arab world."}, a:"خطأ – تقع شمال الوطن العربي", ae:"False – they are NORTH"},
  {q:{ar:"صواب أم خطأ: تطل دولتان عربيتان على المحيط الأطلنطي.", en:"True or false: two Arab countries are on the Atlantic Ocean."}, a:"صواب (المغرب وموريتانيا)", ae:"True (Morocco and Mauritania)"},
  {q:{ar:"صواب أم خطأ: توجد دولة جزر القمر خارج النطاق الفلكي للوطن العربي.", en:"True or false: Comoros is outside the Arab world's astronomical range."}, a:"صواب", ae:"True"},
  {q:{ar:"صواب أم خطأ: يمر مدار الجدي جنوب الوطن العربي.", en:"True or false: the Tropic of Capricorn passes through the south of the Arab world."}, a:"خطأ – تمر دائرة الاستواء", ae:"False – it is the EQUATOR"},
  {q:{ar:"أكمل: تعرّض الوطن العربي للاحتلال بسبب ....", en:"Complete: the Arab world was occupied because of ...."}, a:"الموقع الجغرافي والثروات الطبيعية", ae:"Its location and natural wealth"},
  {q:{ar:"أكمل: أكبر الدول العربية من حيث المساحة هي ....", en:"Complete: the biggest Arab country is ...."}, a:"الجزائر", ae:"Algeria"},
  {q:{ar:"أكمل: يضم الوطن العربي عدد .... دولة.", en:"Complete: the Arab world has .... countries."}, a:"٢٢", ae:"22"},
  {q:{ar:"أكمل: الجزء الأكبر من مساحة الوطن العربي يقع في الجناح ....", en:"Complete: most of the area is in the .... wing."}, a:"الإفريقي", ae:"African"},
  {q:{ar:"اختر: تشرف دولة اليمن على (مضيق باب المندب – مضيق جبل طارق – مضيق هرمز – قناة السويس)", en:"Choose: Yemen looks onto (Bab el-Mandeb / Gibraltar / Hormuz / Suez Canal)"}, a:"مضيق باب المندب", ae:"Bab el-Mandeb"},
  {q:{ar:"اختر: تضم فلسطين أماكن دينية مقدسة منها (المسجد الأقصى – المسجد النبوي – المسجد الأموي – الكنيسة المعلقة)", en:"Choose: a holy place in Palestine (Al-Aqsa / the Prophet's Mosque / Umayyad Mosque / Hanging Church)"}, a:"المسجد الأقصى", ae:"Al-Aqsa Mosque"},
  {q:{ar:"اختر: يمتد الوطن العربي في قارتي (أوروبا وإفريقيا – إفريقيا وآسيا – أوروبا وآسيا – إفريقيا وأستراليا)", en:"Choose: the Arab world is in (Europe+Africa / Africa+Asia / Europe+Asia / Africa+Australia)"}, a:"إفريقيا وآسيا", ae:"Africa and Asia"},
  {q:{ar:"اختر: يمر خط الطول صفر بالوطن العربي عند دولة (مصر – السعودية – تونس – الجزائر)", en:"Choose: longitude 0° passes through (Egypt / Saudi Arabia / Tunisia / Algeria)"}, a:"الجزائر", ae:"Algeria"},
  {q:{ar:"بم تفسر: الأهمية الدينية للوطن العربي؟", en:"Explain the Arab world's religious importance."}, a:"الوطن العربي مهد لثلاث ديانات سماوية ويوجد به أماكن دينية مقدسة", ae:"It is the cradle of 3 religions and has holy places"},
  {q:{ar:"بم تفسر: الأهمية الاقتصادية للوطن العربي؟", en:"Explain its economic importance."}, a:"يطل على مسطحات مائية مهمة جعلته يتحكم في طرق التجارة العالمية، وتنوع الموارد الطبيعية", ae:"It looks onto key seas, so it controls world trade, and it has many resources"},
  {q:{ar:"بم تفسر: تعرُّض الوطن العربي للاحتلال؟", en:"Why was the Arab world occupied?"}, a:"بسبب الموقع الجغرافي المتميز والموارد الطبيعية", ae:"Its special location and natural resources"},
  {q:{ar:"دلل على صحة: تتنوع المسطحات المائية التي يطل عليها الوطن العربي.", en:"Prove: the Arab world looks onto many different seas."}, a:"حيث إن الوطن العربي يطل على البحر الأحمر والمحيط الأطلنطي والهندي والخليج العربي", ae:"Red Sea, Atlantic, Indian Ocean, Arabian Gulf"},
  {q:{ar:"ما النتائج المترتبة على الموقع المتميز للوطن العربي؟", en:"What resulted from the Arab world's special location?"}, a:"جعله مطمعًا لكثير من المحتلين عبر العصور المختلفة", ae:"It became a target for many invaders through history"}
 ]},
 {lesson:"l1", src:"authored", title:{ar:"الدرس الأول – الواجب (كتيب الأداءات والتقييمات)", en:"Lesson 1 – Homework (assessment booklet)"}, qs:[
  {q:{ar:"ما النتائج المترتبة على الموقع الجغرافي المتميز والثروات الطبيعية للوطن العربي؟", en:"What resulted from the Arab world's special location and natural wealth?"}, a:"جعله مطمعًا لكثير من المحتلين عبر العصور المختلفة الذين حاولوا السيطرة عليه لنهب ثرواته والتحكم في موقعه وممراته الحيوية", ae:"Invaders wanted it, to take its wealth and control its location and waterways"},
  {q:{ar:"ماذا يحدث إذا لم يتحكم الوطن العربي في ممرات مائية مهمة؟", en:"What if the Arab world did not control important waterways?"}, a:"تقل أهميته الإستراتيجية والاقتصادية ولا يتحكم في طرق التجارة العالمية", ae:"It would lose strategic and economic importance and not control world trade"},
  {q:{ar:"بم تفسر: الأهمية الاقتصادية لموقع الوطن العربي؟", en:"Explain the economic importance of its location."}, a:"لأنه يطل على مسطحات مائية مهمة (المتوسط والأحمر والخليج العربي) مما جعله يتحكم في طرق التجارة العالمية", ae:"It looks onto key seas, so it controls world trade routes"},
  {q:{ar:"حدد العنصر المختلف: الكعبة المشرفة – المسجد الأقصى – واحة عين صالح – كنيسة المهد", en:"Odd one out: Kaaba, Al-Aqsa, Ain Salah Oasis, Church of the Nativity"}, a:"واحة عين صالح (ليست مكانًا دينيًا)", ae:"Ain Salah Oasis (not a holy place)"},
  {q:{ar:"حدد العنصر المختلف: مضيق هرمز – مضيق باب المندب – مضيق جبل طارق – مضيق البسفور", en:"Odd one out: Hormuz, Bab el-Mandeb, Gibraltar, Bosphorus"}, a:"مضيق البسفور (لا يتحكم فيه الوطن العربي)", ae:"Bosphorus (not controlled by the Arab world)"}
 ]},
 {lesson:"l1", src:"authored", title:{ar:"الدرس الأول – التقييم الأسبوعي (من المدرسة)", en:"Lesson 1 – Weekly test (school's questions)"}, qs:[
  {m:"أ / A", q:{ar:"أكمل: يحد الوطن العربي من الشرق خليج .... ومن الغرب المحيط ....", en:"Complete: the Arab world is bordered in the east by the .... Gulf and in the west by the .... Ocean."}, a:"الخليج العربي (وخليج عُمان) – المحيط الأطلنطي", ae:"Arabian Gulf (and Gulf of Oman) – Atlantic"},
  {m:"أ / A", q:{ar:"بم تفسر: الأهمية الحضارية للوطن العربي؟", en:"Explain its importance for civilisation."}, a:"لأنه نشأت على أرضه حضارات قديمة كثيرة منها الحضارة المصرية وحضارة العراق وحضارة اليمن", ae:"Ancient civilisations began there: Egypt, Iraq, Yemen"},
  {m:"أ / A", q:{ar:"دلل على صحة العبارة: يتمتع الوطن العربي بموقع جغرافي مميز.", en:"Prove: the Arab world has a special geographic location."}, a:"لأنه يقع في وسط قارات العالم القديم (إفريقيا وآسيا وأوروبا) ويطل على مسطحات مائية مهمة ويتحكم في ممرات مائية مثل قناة السويس", ae:"Middle of the Old World, on key seas, controls waterways like Suez"},
  {m:"أ / A", q:{ar:"ما المقصود بمصطلح: الوطن العربي؟", en:"What is “the Arab world”?"}, a:"مجموعة من ٢٢ دولة تقع في قارتي إفريقيا وآسيا يجمعها لغة وعادات وتقاليد واحدة وتاريخ مشترك", ae:"22 countries in Africa and Asia sharing language, customs and history"},
  {m:"ب / B", q:{ar:"أكمل: أكبر الدول العربية من حيث المساحة دولة .... بينما أصغرها دولة ....", en:"Complete: the biggest Arab country is .... and the smallest is ...."}, a:"الجزائر – البحرين", ae:"Algeria – Bahrain"},
  {m:"ب / B", q:{ar:"بم تفسر: تحكم الوطن العربي في طرق التجارة العالمية؟", en:"Why does the Arab world control world trade routes?"}, a:"لأنه يطل على مسطحات مائية مهمة ويتحكم في ممرات مائية مثل قناة السويس ومضيق هرمز وباب المندب وجبل طارق", ae:"It looks onto key seas and controls Suez, Hormuz, Bab el-Mandeb, Gibraltar"},
  {m:"ب / B", q:{ar:"دلل على صحة العبارة: للوطن العربي مكانة دينية مهمة.", en:"Prove: the Arab world has an important religious place."}, a:"لأنه مهد الديانات السماوية الثلاث وبه أماكن مقدسة مثل الكعبة المشرفة والمسجد الأقصى وكنيسة المهد", ae:"Cradle of 3 religions; Kaaba, Al-Aqsa, Church of the Nativity"},
  {m:"ب / B", q:{ar:"ما المقصود بمصطلح: الموقع الفلكي؟", en:"What is astronomical location?"}, a:"الموقع بالنسبة لخطوط الطول ودوائر العرض", ae:"Position by longitude and latitude"},
  {m:"ج / C", q:{ar:"أكمل: الجزء الأكبر من مساحة الوطن العربي يقع في الجناح .... والجزء الأصغر يقع في الجناح ....", en:"Complete: the bigger part is in the .... wing and the smaller in the .... wing."}, a:"الإفريقي – الآسيوي", ae:"African – Asian"},
  {m:"ج / C", q:{ar:"بم تفسر: الأهمية الاقتصادية للوطن العربي؟", en:"Explain its economic importance."}, a:"يطل على مسطحات مائية مهمة جعلته يتحكم في طرق التجارة العالمية، واتساع مساحته وتنوع موارده (المعادن والبترول) يساعد على تنوع الإنتاج", ae:"Key seas → trade; big area and resources → many products"},
  {m:"ج / C", q:{ar:"ما النتائج المترتبة على الموقع الفلكي للوطن العربي؟", en:"What results from its astronomical location?"}, a:"وقوع معظمه في نصف الكرة الشمالي، مما أثر على مناخه ونباتاته الطبيعية", ae:"Most of it is in the northern hemisphere, which shapes its climate and plants"},
  {m:"ج / C", q:{ar:"ما المقصود بمصطلح: الموقع الجغرافي؟", en:"What is geographic location?"}, a:"موقع الوطن العربي بالنسبة لليابس والماء", ae:"Position compared with land and water"}
 ]},
 // ---------------- Lesson 2 ----------------
 {lesson:"l2", src:"authored", title:{ar:"الدرس الثاني – الأداء الصفي (كتيب الأداءات والتقييمات)", en:"Lesson 2 – Classwork (assessment booklet)"}, qs:[
  {q:{ar:"نشأت تضاريس الوطن العربي نتيجة عوامل باطنية مثل .... و.... وعوامل سطحية مثل .... و....", en:"The landforms were made by inside forces like .... and .... and surface forces like .... and ...."}, a:"الالتواءات والانكسارات – الرياح والمياه", ae:"Folds and faults – wind and water"},
  {q:{ar:"من الجبال التي نشأت نتيجة حركات انكسارية في القشرة الأرضية جبال ....", en:"Mountains made by faults include the .... mountains."}, a:"البحر الأحمر (والحجاز وعسير ومرتفعات اليمن)", ae:"Red Sea (and Hijaz, Asir, Yemen highlands)"},
  {q:{ar:"صوّب الخطأ: يُعد جبل شايب البنات أعلى قمة جبلية بالوطن العربي.", en:"Fix: “Shayeb El Banat is the highest peak in the Arab world.”"}, a:"يُعد جبل توبقال أعلى قمة جبلية بالوطن العربي", ae:"TOUBKAL is the highest"},
  {q:{ar:"(صورة جبال البحر الأحمر) أي العبارات تعبر عن الصورة؟ أ) نشأت نتيجة حركات انكسارية ب) حركات التوائية ج) نحت الرياح د) نحت المياه", en:"(Picture: Red Sea Mountains) Which is true? a) faults b) folds c) wind d) water"}, a:"أ) نشأت نتيجة حركات انكسارية في القشرة الأرضية", ae:"a) made by faults"},
  {q:{ar:"بم تفسر: نشأة جبال أطلس بالوطن العربي؟", en:"Explain how the Atlas mountains formed."}, a:"نتيجة حركات التوائية تعرضت لها الأرض", ae:"By fold movements in the Earth"}
 ]},
 {lesson:"l2", title:{ar:"الدرس الثاني – تدريبات الدرس (ص٢٢–٢٣) – إجابات المعلم", en:"Lesson 2 – End-of-lesson exercises (pp. 22–23) – teacher's answers"}, qs:[
  {q:{ar:"اكتب مدلول الأرقام على الخريطة: ١ هضبة .. ٢ مرتفعات .. ٣ هضبة .. ٤ سهول .. ٥ جبال ..", en:"Name the numbers: 1 plateau, 2 highlands, 3 plateau, 4 plains, 5 mountains."}, a:"١ أفريقيا الشمالية – ٢ اليمن – ٣ نجد – ٤ نهر النيل – ٥ أطلس", ae:"1 North Africa, 2 Yemen, 3 Najd, 4 Nile, 5 Atlas"},
  {q:{ar:"(صورة واحة) ما اسم المظهر التضاريسي بالصورة؟", en:"(Picture of an oasis) What landform is it?"}, a:"واحة", ae:"An oasis"},
  {q:{ar:"اذكر أمثلة لهذا المظهر في الوطن العربي.", en:"Give examples in the Arab world."}, a:"واحة عين صالح في الجزائر وواحة سيوة في مصر", ae:"Ain Salah (Algeria) and Siwa (Egypt)"},
  {q:{ar:"ما أهم الأنشطة الاقتصادية به؟", en:"What work do people do there?"}, a:"الزراعة والرعي", ae:"Farming and herding"},
  {q:{ar:"صف موقع واحة سيوة في مصر وفسر أهميتها.", en:"Where is Siwa and why is it important?"}, a:"تقع في الصحراء الغربية في مصر – جوها الجاف يعالج بعض أمراض الجهاز التنفسي، ورمالها الساخنة تعالج الروماتيزم وآلام المفاصل، وعيونها الكبريتية تعالج الأمراض الجلدية", ae:"In Egypt's Western Desert; dry air, hot sand and sulphur springs treat illnesses", note:{ar:"لم يكتب المعلم إجابة لهذا الجزء؛ الإجابة من نص الكتاب.", en:"The teacher left this part blank; answer from the book text."}},
  {q:{ar:"اختر: تشكلت جبال أطلس بسبب (الحركات الانكسارية – الحركات الالتوائية – الثورات البركانية – التعرية المائية)", en:"Choose: Atlas was made by (faults / folds / volcanoes / water erosion)"}, a:"الحركات الالتوائية", ae:"Folds"},
  {q:{ar:"اختر: أعلى قمة في جبال أطلس هي جبل (أطلس التل – توبقال – سانت كاترين – شايب البنات)", en:"Choose: the highest Atlas peak is (Tell Atlas / Toubkal / St Catherine / Shayeb El Banat)"}, a:"توبقال", ae:"Toubkal"},
  {q:{ar:"اختر: توجد واحة عين صالح في دولة (مصر – ليبيا – الجزائر – السعودية)", en:"Choose: Ain Salah is in (Egypt / Libya / Algeria / Saudi Arabia)"}, a:"الجزائر", ae:"Algeria"},
  {q:{ar:"اختر: أكبر هضاب الوطن العربي مساحة هضبة (شمال إفريقيا – بادية الشام – نجد – حضرموت)", en:"Choose: the biggest plateau is (North Africa / Badiyat al-Sham / Najd / Hadramaut)"}, a:"شمال إفريقيا", ae:"North Africa"},
  {q:{ar:"اختر: أحد الجبال الانكسارية في الوطن العربي (أطلس – توبقال – مرتفعات اليمن – عمان)", en:"Choose: a FAULT mountain range (Atlas / Toubkal / Yemen highlands / Oman)"}, a:"مرتفعات اليمن", ae:"Yemen highlands"},
  {q:{ar:"بم تفسر: الأهمية الاقتصادية لمظاهر السطح في الوطن العربي؟", en:"Explain the economic importance of landforms."}, a:"يساعد تنوع مظاهر السطح على تنوع الموارد الطبيعية وبالتالي تنوع الأنشطة الاقتصادية", ae:"Varied landforms → varied resources → varied jobs"},
  {q:{ar:"بم تفسر: تنوع مظاهر السطح في الوطن العربي؟", en:"Why are the landforms so varied?"}, a:"بسبب اتساع المساحة ووجود عوامل باطنية وأخرى سطحية", ae:"Big area, plus inside and surface forces"},
  {q:{ar:"ما النتائج المترتبة على وجود المياه الجوفية في الواحات؟", en:"What results from groundwater in oases?"}, a:"أدى إلى تركز السكان وقيام الزراعة", ae:"People settle there and farm"},
  {q:{ar:"ما النتائج المترتبة على الحركات الانكسارية بالوطن العربي؟", en:"What did the fault movements produce?"}, a:"تكون جبال البحر الأحمر وعسير والحجاز واليمن", ae:"The Red Sea, Asir, Hijaz and Yemen mountains"},
  {q:{ar:"دلل على صحة العبارة: تتنوع استخدامات السهول الساحلية.", en:"Prove: coastal plains have many uses."}, a:"حيث إن سهول البحر المتوسط يقوم عليها الزراعة، وسهول البحر الأحمر والخليج العربي غنية بالثروات المعدنية ومصادر الطاقة", ae:"Mediterranean plains → farming; Red Sea and Gulf plains → minerals and energy"},
  {q:{ar:"ما العلاقة بين التضاريس والأنشطة الاقتصادية في الوطن العربي؟", en:"How are landforms linked to jobs?"}, a:"تنوع التضاريس يؤدي إلى تنوع الأنشطة الاقتصادية", ae:"More varied landforms → more kinds of work"}
 ]},
 {lesson:"l2", src:"book", title:{ar:"الدرس الثاني – تقييم بثلاثة نماذج (من تدريبات الكتاب)", en:"Lesson 2 – 3-model test (from the book's exercises)"}, qs:[
  {m:"أ / A", q:{ar:"أكمل: تمتد جبال أطلس في ثلاث دول هي .... و.... و....", en:"Complete: Atlas runs through 3 countries: ...., .... and ...."}, a:"تونس والجزائر والمغرب", ae:"Tunisia, Algeria, Morocco"},
  {m:"أ / A", q:{ar:"ما المقصود بالتعرية المائية؟", en:"What is water erosion?"}, a:"نحت الصخور ونقلها وإرسابها بواسطة المياه", ae:"Water carving, carrying and dropping rocks"},
  {m:"أ / A", q:{ar:"بم تفسر: قيام الزراعة في الواحات؟", en:"Why can people farm in oases?"}, a:"لوجود المياه الجوفية", ae:"Groundwater"},
  {m:"أ / A", q:{ar:"دلل: الهضاب أكثر مظاهر السطح انتشارًا في الوطن العربي.", en:"Prove: plateaus are the most widespread landform."}, a:"تنتشر في الجناحين مثل هضبة شمال إفريقيا (أكبرها) وبادية الشام ونجد وحضرموت", ae:"North Africa (biggest), Badiyat al-Sham, Najd, Hadramaut"},
  {m:"أ / A", q:{ar:"ماذا يحدث إذا لم توجد المياه الجوفية في الواحات؟", en:"What if oases had no groundwater?"}, a:"لا تقوم الزراعة ولا يتركز السكان", ae:"No farming and no people"},
  {m:"ب / B", q:{ar:"أكمل: تُعرف سلاسل جبال البحر الأحمر في الجناح الآسيوي باسم .... و....", en:"Complete: in the Asian wing the Red Sea mountain chains are called .... and ...."}, a:"جبال الحجاز وعسير (ومرتفعات اليمن)", ae:"Hijaz and Asir (and Yemen highlands)"},
  {m:"ب / B", q:{ar:"قارن بين جبال البحر الأحمر وجبال زاجروس.", en:"Compare the Red Sea Mountains and the Zagros."}, a:"جبال البحر الأحمر انكسارية نشأت من حركات انكسارية، وجبال زاجروس التوائية نشأت من حركات التوائية", ae:"Red Sea = fault mountains; Zagros = fold mountains"},
  {m:"ب / B", q:{ar:"ما المقصود بالأودية الجافة؟", en:"What are dry valleys?"}, a:"مجارٍ كانت تملؤها المياه قديمًا ثم جفت", ae:"Channels once full of water that dried up"},
  {m:"ب / B", q:{ar:"عدد استخدامات الأودية الجافة.", en:"List the uses of dry valleys."}, a:"طرق للنقل والمواصلات واستخراج المياه الجوفية", ae:"Roads/transport and getting groundwater"},
  {m:"ب / B", q:{ar:"اذكر مثالين للأودية الجافة.", en:"Give two dry valleys."}, a:"وادي العلاقي في مصر ووادي الدواسر في السعودية", ae:"Wadi Allaqi (Egypt), Wadi Al-Dawasir (Saudi Arabia)"},
  {m:"ج / C", q:{ar:"أكمل: تقع الكثبان الرملية .... بين مصر وليبيا.", en:"Complete: the .... dunes lie between Egypt and Libya."}, a:"بحر الرمال العظيم", ae:"Great Sand Sea"},
  {m:"ج / C", q:{ar:"استنتج أوجه التشابه بين السهول الفيضية والسهول الساحلية.", en:"How are flood plains and coastal plains alike?"}, a:"كلاهما أرض مستوية أو شبه مستوية ذات تربة خصبة تصلح للزراعة ويتركز بها السكان", ae:"Both flat, fertile, good for farming, crowded"},
  {m:"ج / C", q:{ar:"بم تفسر: تكوّن الكثبان الرملية؟", en:"How were sand dunes formed?"}, a:"بفعل التعرية الهوائية (الرياح)", ae:"By wind erosion"},
  {m:"ج / C", q:{ar:"وضح أهمية الجبال.", en:"Why are mountains important?"}, a:"استخراج المعادن ومواد البناء، والمناظر الخلابة التي تجذب السياح", ae:"Minerals, building materials, tourism"},
  {m:"ج / C", q:{ar:"حدد هضاب الجناح الآسيوي.", en:"Name the Asian wing's plateaus."}, a:"بادية الشام في الشمال، ونجد في الوسط، وحضرموت في الجنوب", ae:"Badiyat al-Sham (N), Najd (middle), Hadramaut (S)"}
 ]},
 // ---------------- Lesson 3 ----------------
 {lesson:"l3", title:{ar:"الدرس الثالث – تدريبات الدرس (ص٢٨–٢٩) – إجابات المعلم", en:"Lesson 3 – End-of-lesson exercises (pp. 28–29) – teacher's answers"}, qs:[
  {q:{ar:"قارن بين الأقاليم المناخية (مناطق الانتشار – الخصائص المناخية – النبات والحيوان).", en:"Compare the three climate regions (where – climate – plants and animals)."}, a:"المتوسط: شمال الوطن العربي – حار جاف صيفًا دافئ ممطر شتاءً – حشائش الإستبس وأشجار الزيتون والأرز.\nالصحراوي الحار: الوسط – شديد الحرارة صيفًا شديد البرودة شتاءً نادر المطر – نباتات شوكية وأعشاب قصيرة.\nالمداري: جنوب الوطن العربي – حار ممطر صيفًا معتدل جاف شتاءً – حشائش السافانا وأشجار السنط.", ae:"Mediterranean: north; hot dry summer, warm rainy winter; steppe, olive, cedar. Desert: middle; very hot summer, very cold winter, rare rain; thorny plants, short grass. Tropical: south; hot rainy summer, mild dry winter; savanna, acacia."},
  {q:{ar:"صواب أم خطأ: تعيش الأسود في الغابات الاستوائية.", en:"True or false: lions live in equatorial forests."}, a:"خطأ – تعيش في حشائش السافانا", ae:"False – in the savanna"},
  {q:{ar:"صواب أم خطأ: يسود المناخ الصحراوي في معظم أراضي الوطن العربي.", en:"True or false: desert climate covers most of the Arab world."}, a:"صواب", ae:"True"},
  {q:{ar:"صواب أم خطأ: تنمو أشجار السنط (الصمغ العربي) في الغابات المدارية.", en:"True or false: acacia (gum arabic) trees grow in tropical forests."}, a:"صواب", ae:"True"},
  {q:{ar:"صواب أم خطأ: تعيش الإبل في المناطق الصحراوية.", en:"True or false: camels live in deserts."}, a:"صواب", ae:"True"},
  {q:{ar:"صواب أم خطأ: تقع مدينة الإسكندرية في الإقليم المداري.", en:"True or false: Alexandria is in the tropical region."}, a:"خطأ – في إقليم البحر المتوسط", ae:"False – Mediterranean region"},
  {q:{ar:"(خريطة) رقم (١) دولة تقع أطرافها الشمالية في إقليم البحر المتوسط ....", en:"(Map) Number 1 is a country whose north is Mediterranean: ...."}, a:"الجزائر", ae:"Algeria"},
  {q:{ar:"رقم (٢) إقليم مناخي يسود الوطن العربي ....", en:"Number 2 is the climate covering most of the Arab world: ...."}, a:"الإقليم الصحراوي", ae:"Desert region"},
  {q:{ar:"رقم (٣) إقليم يمتد في الأطراف الشمالية ....", en:"Number 3 is the region along the north edge: ...."}, a:"إقليم البحر المتوسط", ae:"Mediterranean region"},
  {q:{ar:"رقم (٤) إقليم يمتد في جنوب الوطن العربي ....", en:"Number 4 is the region in the south: ...."}, a:"الإقليم المداري", ae:"Tropical region"},
  {q:{ar:"بم تفسر: نمو النباتات الشوكية في المناطق الصحراوية؟", en:"Why do thorny plants grow in deserts?"}, a:"بسبب ندرة الأمطار في المناطق الصحراوية", ae:"Because rain is rare"},
  {q:{ar:"بم تفسر: تغطية الثلوج للجبال في بعض الدول العربية؟", en:"Why is there snow on some Arab mountains?"}, a:"كلما ارتفعنا ١٥٠ مترًا عن سطح البحر انخفضت درجة الحرارة درجة واحدة", ae:"Every 150 m up, it gets 1°C colder"},
  {q:{ar:"بم تفسر: الأهمية الاقتصادية لمناخ الوطن العربي؟", en:"Explain the economic importance of the climate."}, a:"تنوع المحاصيل الزراعية والنباتات الطبيعية وتنشيط السياحة البيئية وتحقيق التكامل بين الدول العربية من خلال تبادل المحاصيل والمنتجات", ae:"Varied crops, eco-tourism, trade between Arab countries"},
  {q:{ar:"ما النتائج المترتبة على انتشار المناخ الصحراوي في معظم أنحاء الوطن العربي؟", en:"What results from desert climate covering most of the Arab world?"}, a:"أدى إلى اقتصار النباتات الطبيعية على النباتات الشوكية والصبار والأعشاب الفقيرة وندرة الأمطار وانتشار الكثبان الرملية", ae:"Only thorny plants, cactus and poor grass; rare rain; sand dunes"},
  {q:{ar:"ما النتائج المترتبة على تنوع الأقاليم المناخية في الوطن العربي؟", en:"What results from having several climate regions?"}, a:"أدى ذلك إلى تنوع النباتات الطبيعية والحيوانات البرية والمحاصيل الزراعية", ae:"Varied plants, wild animals and crops"},
  {q:{ar:"يُعد الإقليم المداري حديقة حيوان طبيعية. فسّر.", en:"Why is the tropical region called a natural zoo?"}, a:"لأنه تعيش به حيوانات كثيرة مثل الزراف والأسود والنمور والأفيال في حشائش السافانا", ae:"Giraffes, lions, tigers and elephants live in its savanna", note:{ar:"لم يكتب المعلم إجابة لهذا الجزء؛ الإجابة من نص الكتاب.", en:"Teacher left this blank; answer from the book."}}
 ]},
 {lesson:"l3", src:"book", title:{ar:"الدرس الثالث – تقييم بثلاثة نماذج (من الكتاب)", en:"Lesson 3 – 3-model test (from the book)"}, qs:[
  {m:"أ / A", q:{ar:"أكمل: كلما ارتفعنا .... مترًا عن سطح البحر تنخفض الحرارة درجة واحدة.", en:"Complete: every .... m up, it gets 1°C colder."}, a:"١٥٠", ae:"150"},
  {m:"أ / A", q:{ar:"ما المقصود بالإقليم المناخي؟", en:"What is a climate region?"}, a:"مساحة من الأرض لها نفس الخصائص المناخية من حيث الحرارة والمطر", ae:"Area with the same heat and rain"},
  {m:"أ / A", q:{ar:"وضح سبب اختلاف درجة الحرارة بين مدينة الإسكندرية ومدينة الرياض.", en:"Why are Alexandria and Riyadh different in temperature?"}, a:"الإسكندرية قريبة من البحر فمناخها معتدل، والرياض بعيدة عن المسطحات المائية (داخلية) فهي شديدة الحرارة صيفًا وشديدة البرودة شتاءً", ae:"Alexandria is by the sea (mild); Riyadh is inland (very hot summer, very cold winter)"},
  {m:"أ / A", q:{ar:"ماذا يحدث لو كان الوطن العربي كله قريبًا من دائرة الاستواء؟", en:"What if the whole Arab world were near the Equator?"}, a:"يصبح مناخه كله حارًا ولا يوجد المناخ المعتدل في الأجزاء الشمالية", ae:"It would all be hot – no mild north"},
  {m:"ب / B", q:{ar:"اذكر العوامل المؤثرة في مناخ الوطن العربي.", en:"Name the factors controlling the climate."}, a:"الموقع الفلكي – الموقع بالنسبة للمسطحات المائية – مظاهر السطح", ae:"Astronomical location, distance from water, landforms"},
  {m:"ب / B", q:{ar:"وضح العلاقة بين اتجاه الجبال وكمية المطر.", en:"How does mountain direction affect rain?"}, a:"السفوح المواجهة للرياح المحملة ببخار الماء أغزر مطرًا من السفوح الداخلية مثل جبال أطلس", ae:"Slopes facing wet winds get more rain (Atlas)"},
  {m:"ب / B", q:{ar:"دلل: يختلف النبات الطبيعي باختلاف كمية المطر.", en:"Prove: plants change with the amount of rain."}, a:"في الإقليم الصحراوي تنمو الأعشاب القصيرة في المناطق قليلة المطر والنباتات الشوكية في المناطق نادرة المطر، وتتدرج حشائش السافانا في الطول حسب كمية المطر", ae:"Short grass where rain is little, thorny plants where rare; savanna grass taller with more rain"},
  {m:"ب / B", q:{ar:"سجّل أسماء بعض المدن العربية التي تنتمي لإقليم البحر المتوسط.", en:"Name some Arab cities in the Mediterranean region."}, a:"الإسكندرية – بيروت – تونس – الجزائر (العاصمة)", ae:"Alexandria, Beirut, Tunis, Algiers"},
  {m:"ج / C", q:{ar:"أكمل: تُربى الأغنام والماعز على حشائش ....", en:"Complete: sheep and goats graze on .... grass."}, a:"الإستبس", ae:"Steppe"},
  {m:"ج / C", q:{ar:"بم تفسر: تغطية الجليد لبعض قمم الجبال المرتفعة؟", en:"Why is there ice on some high peaks?"}, a:"لأنه كلما ارتفعنا ١٥٠ مترًا عن سطح البحر تنخفض درجة الحرارة درجة واحدة", ae:"1°C colder every 150 m"},
  {m:"ج / C", q:{ar:"ما أشجار الغابات المعتدلة في إقليم البحر المتوسط؟", en:"Which trees grow in Mediterranean forests?"}, a:"الزيتون والأرز", ae:"Olive and cedar"},
  {m:"ج / C", q:{ar:"وضح تأثير المناخ على تنوع الأنشطة الاقتصادية.", en:"How does climate affect the economy?"}, a:"تنوع المحاصيل الزراعية، تنشيط السياحة البيئية، التكامل بين الدول العربية بتبادل المحاصيل والمنتجات", ae:"Varied crops, eco-tourism, Arab trade"}
 ]},
 // ---------------- Lesson 4 ----------------
 {lesson:"l4", src:"authored", title:{ar:"الدرس الرابع – تدريبات الدرس (ص٣٥–٣٦)", en:"Lesson 4 – End-of-lesson exercises (pp. 35–36)"}, qs:[
  {q:{ar:"ما النتائج المترتبة على التصحر؟", en:"What does desertification cause?"}, a:"اختفاء النباتات وتدهور الأراضي الزراعية (تناقص قدرتها على الإنتاج)", ae:"Plants disappear and farmland gets worse"},
  {q:{ar:"فسّر: الرعي الجائر يسبب التصحر.", en:"Why does overgrazing cause desertification?"}, a:"لأن الحيوانات تأكل النباتات بكثرة فتختفي وتتدهور الأرض وتقل قدرتها على الإنتاج", ae:"Animals eat too many plants, so the land is stripped and gets poorer"},
  {q:{ar:"ما النتائج المترتبة على السيول في الوطن العربي؟", en:"What do flash floods cause?"}, a:"تجرف التربة وتدمر المباني والبنية التحتية وتتلف المحاصيل وتسبب خسائر في الأرواح والممتلكات وانتشار الأمراض", ae:"Wash away soil, destroy buildings and crops, kill people, spread disease"},
  {q:{ar:"بم تفسر: بناء السدود وسيلة لمواجهة السيول؟", en:"Why are dams a way to deal with floods?"}, a:"لأنها تحجز مياه السيول وتقلل خطورتها ويُستفاد منها في الزراعة", ae:"They hold flood water back and the water is used for farming"},
  {q:{ar:"فسّر: تلوث الهواء يؤثر على صحة الإنسان.", en:"Why does air pollution affect health?"}, a:"لأنه يسبب أمراضًا تنفسية", ae:"It causes breathing illnesses"},
  {q:{ar:"ما النتائج المترتبة على استمرار تلوث الهواء في المدن؟", en:"What if city air stays polluted?"}, a:"انتشار الأمراض التنفسية وإيذاء النباتات والحيوانات وتغيرات في المناخ على المدى الطويل", ae:"Breathing illness, harm to plants and animals, climate change"},
  {q:{ar:"اقترح ثلاث طرق لمواجهة تلوث الهواء.", en:"Suggest three ways to fight air pollution."}, a:"الاعتماد على الطاقة المتجددة – زيادة المساحات الخضراء – النقل المستدام – إعادة تدوير النفايات", ae:"Renewable energy, more green spaces, clean transport, recycling"},
  {q:{ar:"أكمل: يؤدي تلوث الهواء إلى الإضرار بـ ....", en:"Complete: air pollution harms ...."}, a:"صحة الإنسان (والنباتات والحيوانات)", ae:"Human health (and plants and animals)"},
  {q:{ar:"أكمل: يمكن مواجهة ندرة المياه من خلال تحسين شبكات .... و....", en:"Complete: fight water shortage by improving .... and .... networks."}, a:"المياه والصرف الصحي", ae:"Water and sewage"},
  {q:{ar:"أكمل: تحدث ندرة المياه العذبة بسبب .... و....", en:"Complete: fresh-water shortage is caused by .... and ...."}, a:"قلة سقوط الأمطار وزيادة عدد السكان (وسوء إدارة الموارد المائية)", ae:"Little rain and more people (and bad water management)"},
  {q:{ar:"أكمل: أحد أسباب السيول في الوطن العربي ....", en:"Complete: one cause of flash floods is ...."}, a:"سقوط أمطار غزيرة وفجائية", ae:"Heavy, sudden rain"},
  {q:{ar:"أكمل: أحد أسباب تلوث الهواء في الوطن العربي ....", en:"Complete: one cause of air pollution is ...."}, a:"حرق النفايات (أو العواصف الرملية – النشاط الصناعي)", ae:"Burning rubbish (or sandstorms, factories)"},
  {q:{ar:"صواب أم خطأ: السيول وتلوث الهواء من آثار التغير المناخي.", en:"True or false: floods and air pollution are effects of climate change."}, a:"صواب", ae:"True"},
  {q:{ar:"صواب أم خطأ: اعتمدت كل دول الوطن العربي على طرق ري حديثة.", en:"True or false: ALL Arab countries use modern irrigation."}, a:"خطأ – بعضها ما زال يستخدم طرق الري التقليدية", ae:"False – some still use old irrigation"},
  {q:{ar:"صواب أم خطأ: تؤثر السيول على حياة السكان.", en:"True or false: floods affect people's lives."}, a:"صواب", ae:"True"},
  {q:{ar:"صواب أم خطأ: العواصف الرملية تُعتبر من أسباب تلوث الهواء.", en:"True or false: sandstorms are a cause of air pollution."}, a:"صواب", ae:"True"},
  {q:{ar:"بم تفسر: يعاني الوطن العربي من قلة المياه العذبة؟", en:"Why is fresh water scarce in the Arab world?"}, a:"قلة سقوط الأمطار وسوء إدارة الموارد المائية باستخدام طرق الري التقليدية وزيادة عدد السكان", ae:"Little rain, old irrigation, more people"},
  {q:{ar:"بم تفسر: استخدام طرق الري الحديثة؟", en:"Why use modern irrigation?"}, a:"لترشيد استهلاك المياه ومواجهة ندرة المياه", ae:"To save water"},
  {q:{ar:"بم تفسر: استخدام النقل المستدام؟", en:"Why use sustainable transport?"}, a:"لمواجهة تلوث الهواء", ae:"To cut air pollution"},
  {q:{ar:"ما النتائج المترتبة على زيادة النشاط الصناعي؟", en:"What does more industry cause?"}, a:"زيادة تلوث الهواء", ae:"More air pollution"},
  {q:{ar:"ما النتائج المترتبة على استخدام التكنولوجيا في التنبؤ بحدوث السيول؟", en:"What happens when technology predicts floods?"}, a:"الاستعداد للسيول وتقليل أضرارها والخسائر في الأرواح والممتلكات", ae:"People get ready, so less damage and fewer deaths"},
  {q:{ar:"دلل: قطع الأشجار يؤدي إلى زيادة التصحر.", en:"Prove: cutting trees increases desertification."}, a:"لأن قطع الأشجار من أسباب التصحر فيقل الغطاء النباتي وتتدهور الأراضي الزراعية", ae:"Fewer trees → poorer land"},
  {q:{ar:"دلل: السيول تسبب خسائر بشرية ومادية.", en:"Prove: floods cause human and material losses."}, a:"تسبب خسائر في الأرواح والممتلكات وتدمر البنية التحتية وتتلف المحاصيل", ae:"Deaths, lost property, broken roads, ruined crops"},
  {q:{ar:"دلل: التغير المناخي يؤثر على حياة الإنسان والبيئة.", en:"Prove: climate change affects people and nature."}, a:"يؤدي إلى ارتفاع الحرارة والجفاف والسيول وارتفاع مستوى سطح البحر وانتشار الأمراض", ae:"Heat, drought, floods, rising sea level, disease"},
  {q:{ar:"ما العلاقة بين التغيرات المناخية والمشكلات البيئية؟", en:"How are climate change and environmental problems linked?"}, a:"التغيرات المناخية تزيد من المشكلات البيئية وحدتها مثل الجفاف والسيول وارتفاع الحرارة", ae:"Climate change makes the problems bigger and worse"},
  {q:{ar:"ما العلاقة بين قطع الأشجار والتصحر؟", en:"How are cutting trees and desertification linked?"}, a:"قطع الأشجار يؤدي إلى زيادة التصحر", ae:"Cutting trees increases desertification"}
 ]},
 {lesson:"l4", src:"book", title:{ar:"الدرس الرابع – تقييم بثلاثة نماذج (من الكتاب)", en:"Lesson 4 – 3-model test (from the book)"}, qs:[
  {m:"أ / A", q:{ar:"ما المقصود بالتغير المناخي؟", en:"What is climate change?"}, a:"تغير طويل في درجات الحرارة وأنماط المطر", ae:"A long change in temperature and rain patterns"},
  {m:"أ / A", q:{ar:"اذكر وسيلتين لمواجهة ندرة المياه.", en:"Two ways to fight water shortage."}, a:"ترشيد استهلاك المياه – استخدام طرق الري الحديثة مثل الرش والتنقيط", ae:"Use less water; drip and sprinkler irrigation"},
  {m:"أ / A", q:{ar:"ما النتائج المترتبة على الجفاف؟", en:"What does drought cause?"}, a:"نقص الغذاء – التأثير السلبي على الزراعة والرعي – انتشار الأمراض وسوء التغذية", ae:"Food shortage, harm to farming and grazing, disease"},
  {m:"أ / A", q:{ar:"وضح جهود مصر لزيادة المساحات الخضراء.", en:"What is Egypt doing to add green spaces?"}, a:"مبادرة زراعة ١٠٠ مليون شجرة مثمرة لتحسين الهواء وتقليل التلوث ومواجهة التغيرات المناخية", ae:"Planting 100 million fruit trees"},
  {m:"ب / B", q:{ar:"ما المقصود بالجفاف؟", en:"What is drought?"}, a:"نقص كمية الأمطار خلال فترة زمنية محددة", ae:"Less rain over a period of time"},
  {m:"ب / B", q:{ar:"صنّف أسباب التصحر إلى طبيعية وبشرية.", en:"Sort the causes of desertification into natural and human."}, a:"طبيعية: زحف الكثبان الرملية – تناقص الأمطار والمياه الجوفية.\nبشرية: قطع الأشجار – الرعي الجائر – التوسع العمراني.", ae:"Natural: moving dunes, less rain/groundwater. Human: cutting trees, overgrazing, building."},
  {m:"ب / B", q:{ar:"ماذا يحدث إذا اعتمد الوطن العربي بشكل أساسي على الطاقة المتجددة؟", en:"What if the Arab world relied mainly on renewable energy?"}, a:"يقل تلوث الهواء وانبعاثات الغازات الدفيئة ونحد من التغيرات المناخية", ae:"Less air pollution and greenhouse gas, less climate change"},
  {m:"ب / B", q:{ar:"اذكر حقيقة تاريخية عن مواجهة المصريين القدماء للسيول.", en:"How did ancient Egyptians deal with floods?"}, a:"أنشأوا مخرات للسيول (مجاري مائية) لتصريف مياه الأمطار لحماية المعابد والمقابر", ae:"They dug flood channels to protect temples and tombs"},
  {m:"ج / C", q:{ar:"ما المقصود بالتصحر؟", en:"What is desertification?"}, a:"تناقص قدرة الأراضي الزراعية على الإنتاج", ae:"Farmland becoming less able to grow crops"},
  {m:"ج / C", q:{ar:"ما المقصود بالسيول؟", en:"What are flash floods?"}, a:"أمطار غزيرة وفجائية تتجمع وتتدفق بسرعة في الأودية", ae:"Heavy sudden rain rushing through valleys"},
  {m:"ج / C", q:{ar:"وضح جهود السعودية لمواجهة التغير المناخي.", en:"What is Saudi Arabia doing about climate change?"}, a:"مبادرة زراعة ٤٥٠ مليون شجرة في الدول العربية، وإنشاء مدينة نيوم الخضراء التي تعتمد على الطاقة النظيفة", ae:"450 million trees; NEOM green city"},
  {m:"ج / C", q:{ar:"اذكر إجراءين عاجلين للحد من التغيرات المناخية.", en:"Two urgent actions against climate change."}, a:"الحد من انبعاثات الغازات الدفيئة – الاعتماد على الطاقة المتجددة (أو تفعيل القوانين البيئية – حماية الغابات)", ae:"Cut greenhouse gases; use renewable energy"}
 ]}
],

mcq: [
 {l:"l1", q:{ar:"عدد دول الوطن العربي:", en:"How many Arab countries?"}, o:[{ar:"٢٢",en:"22"},{ar:"١٢",en:"12"},{ar:"١٠",en:"10"}], ans:0},
 {l:"l1", q:{ar:"عدد دول الجناح الآسيوي:", en:"Countries in the Asian wing:"}, o:[{ar:"١٠",en:"10"},{ar:"١٢",en:"12"},{ar:"٢٢",en:"22"}], ans:1},
 {l:"l1", q:{ar:"يمثل الجناح الإفريقي من مساحة الوطن العربي:", en:"The African wing's share of the area:"}, o:[{ar:"٢٨٪",en:"28%"},{ar:"٧٢٪",en:"72%"},{ar:"٥٠٪",en:"50%"}], ans:1},
 {l:"l1", q:{ar:"أكبر الدول العربية مساحة:", en:"Biggest Arab country:"}, o:[{ar:"السودان",en:"Sudan"},{ar:"السعودية",en:"Saudi Arabia"},{ar:"الجزائر",en:"Algeria"}], ans:2},
 {l:"l1", q:{ar:"أصغر الدول العربية مساحة:", en:"Smallest Arab country:"}, o:[{ar:"البحرين",en:"Bahrain"},{ar:"قطر",en:"Qatar"},{ar:"لبنان",en:"Lebanon"}], ans:0},
 {l:"l1", q:{ar:"يفصل بين جناحي الوطن العربي:", en:"The two wings are separated by:"}, o:[{ar:"البحر الأحمر",en:"the Red Sea"},{ar:"البحر المتوسط",en:"the Mediterranean"},{ar:"الخليج العربي",en:"the Arabian Gulf"}], ans:0},
 {l:"l1", q:{ar:"الدولة العربية الوحيدة خارج النطاق الفلكي:", en:"The only Arab country outside the astronomical range:"}, o:[{ar:"الصومال",en:"Somalia"},{ar:"جزر القمر",en:"Comoros"},{ar:"جيبوتي",en:"Djibouti"}], ans:1},
 {l:"l1", q:{ar:"يمر خط جرينتش بدولة:", en:"Greenwich passes through:"}, o:[{ar:"مصر",en:"Egypt"},{ar:"تونس",en:"Tunisia"},{ar:"الجزائر",en:"Algeria"}], ans:2},
 {l:"l1", q:{ar:"تقع جبال طوروس على حدود الوطن العربي:", en:"The Taurus mountains are on the Arab world's:"}, o:[{ar:"الشمالية",en:"north border"},{ar:"الشرقية",en:"east border"},{ar:"الجنوبية",en:"south border"}], ans:0},
 {l:"l1", q:{ar:"تشرف عمان على مضيق:", en:"Oman looks onto the Strait of:"}, o:[{ar:"هرمز",en:"Hormuz"},{ar:"باب المندب",en:"Bab el-Mandeb"},{ar:"جبل طارق",en:"Gibraltar"}], ans:0},
 {l:"l1", q:{ar:"يربط مضيق جبل طارق بين المتوسط و:", en:"Gibraltar joins the Mediterranean and:"}, o:[{ar:"المحيط الأطلنطي",en:"the Atlantic"},{ar:"البحر الأحمر",en:"the Red Sea"},{ar:"المحيط الهندي",en:"the Indian Ocean"}], ans:0},
 {l:"l1", q:{ar:"الموقع الجغرافي هو الموقع بالنسبة لـ:", en:"Geographic location is position compared with:"}, o:[{ar:"اليابس والماء",en:"land and water"},{ar:"خطوط الطول ودوائر العرض",en:"longitude and latitude"}], ans:0},
 {l:"l2", q:{ar:"جبال أطلس جبال:", en:"The Atlas mountains are:"}, o:[{ar:"التوائية",en:"fold mountains"},{ar:"انكسارية",en:"fault mountains"},{ar:"بركانية",en:"volcanoes"}], ans:0},
 {l:"l2", q:{ar:"أعلى جبل بالوطن العربي:", en:"Highest mountain in the Arab world:"}, o:[{ar:"شايب البنات",en:"Shayeb El Banat"},{ar:"توبقال",en:"Toubkal"},{ar:"سانت كاترين",en:"St Catherine"}], ans:1},
 {l:"l2", q:{ar:"جبال البحر الأحمر جبال:", en:"The Red Sea Mountains are:"}, o:[{ar:"انكسارية",en:"fault mountains"},{ar:"التوائية",en:"fold mountains"}], ans:0},
 {l:"l2", q:{ar:"أكثر مظاهر السطح انتشارًا في الوطن العربي:", en:"The most widespread landform:"}, o:[{ar:"الهضاب",en:"plateaus"},{ar:"الجبال",en:"mountains"},{ar:"السهول",en:"plains"}], ans:0},
 {l:"l2", q:{ar:"أكبر هضاب الوطن العربي:", en:"The biggest plateau:"}, o:[{ar:"نجد",en:"Najd"},{ar:"شمال إفريقيا",en:"North Africa"},{ar:"حضرموت",en:"Hadramaut"}], ans:1},
 {l:"l2", q:{ar:"هضبة في جنوب الجناح الآسيوي:", en:"A plateau in the south of the Asian wing:"}, o:[{ar:"بادية الشام",en:"Badiyat al-Sham"},{ar:"حضرموت",en:"Hadramaut"},{ar:"نجد",en:"Najd"}], ans:1},
 {l:"l2", q:{ar:"واحة عين صالح في:", en:"Ain Salah oasis is in:"}, o:[{ar:"الجزائر",en:"Algeria"},{ar:"مصر",en:"Egypt"},{ar:"ليبيا",en:"Libya"}], ans:0},
 {l:"l2", q:{ar:"تكوّنت الكثبان الرملية بفعل:", en:"Sand dunes were made by:"}, o:[{ar:"التعرية الهوائية",en:"wind erosion"},{ar:"التعرية المائية",en:"water erosion"},{ar:"الانكسارات",en:"faults"}], ans:0},
 {l:"l2", q:{ar:"وادي الدواسر وادٍ جاف في:", en:"Wadi Al-Dawasir is a dry valley in:"}, o:[{ar:"السعودية",en:"Saudi Arabia"},{ar:"مصر",en:"Egypt"},{ar:"اليمن",en:"Yemen"}], ans:0},
 {l:"l2", q:{ar:"سهول دجلة والفرات في العراق سهول:", en:"The Tigris–Euphrates plains are:"}, o:[{ar:"فيضية",en:"flood plains"},{ar:"ساحلية",en:"coastal plains"},{ar:"صحراوية",en:"desert plains"}], ans:0},
 {l:"l2", q:{ar:"سهول البحر الأحمر والخليج العربي غنية بـ:", en:"Red Sea and Gulf coastal plains are rich in:"}, o:[{ar:"المعادن ومصادر الطاقة",en:"minerals and energy"},{ar:"الغابات",en:"forests"},{ar:"الثلوج",en:"snow"}], ans:0},
 {l:"l2", q:{ar:"تمتد جبال أطلس في:", en:"Atlas runs through:"}, o:[{ar:"تونس والجزائر والمغرب",en:"Tunisia, Algeria, Morocco"},{ar:"مصر والسودان",en:"Egypt and Sudan"},{ar:"السعودية واليمن",en:"Saudi Arabia and Yemen"}], ans:0},
 {l:"l3", q:{ar:"كلما ارتفعنا ١٥٠ مترًا تنخفض الحرارة:", en:"Every 150 m up, temperature drops:"}, o:[{ar:"درجة واحدة",en:"1°C"},{ar:"١٠ درجات",en:"10°C"},{ar:"٥ درجات",en:"5°C"}], ans:0},
 {l:"l3", q:{ar:"الإقليم الذي يسود معظم الوطن العربي:", en:"The region covering most of the Arab world:"}, o:[{ar:"الصحراوي الحار",en:"hot desert"},{ar:"البحر المتوسط",en:"Mediterranean"},{ar:"المداري",en:"tropical"}], ans:0},
 {l:"l3", q:{ar:"حار ممطر صيفًا معتدل جاف شتاءً:", en:"Hot and rainy in summer, mild and dry in winter:"}, o:[{ar:"المداري",en:"tropical"},{ar:"البحر المتوسط",en:"Mediterranean"},{ar:"الصحراوي",en:"desert"}], ans:0},
 {l:"l3", q:{ar:"حار صيفًا معتدل ممطر شتاءً:", en:"Hot summer, mild rainy winter:"}, o:[{ar:"البحر المتوسط",en:"Mediterranean"},{ar:"المداري",en:"tropical"}], ans:0},
 {l:"l3", q:{ar:"يُستخرج الصمغ العربي من أشجار:", en:"Gum arabic comes from:"}, o:[{ar:"السنط",en:"acacia"},{ar:"الزيتون",en:"olive"},{ar:"الأرز",en:"cedar"}], ans:0},
 {l:"l3", q:{ar:"تُربى الأغنام والماعز على حشائش:", en:"Sheep and goats graze on:"}, o:[{ar:"الإستبس",en:"steppe"},{ar:"السافانا",en:"savanna"}], ans:0},
 {l:"l3", q:{ar:"تعيش الزراف والأفيال في:", en:"Giraffes and elephants live in the:"}, o:[{ar:"السافانا",en:"savanna"},{ar:"الإستبس",en:"steppe"},{ar:"الصحراء",en:"desert"}], ans:0},
 {l:"l3", q:{ar:"تنمو النباتات الشوكية في المناطق:", en:"Thorny plants grow where rain is:"}, o:[{ar:"نادرة المطر",en:"very rare"},{ar:"غزيرة المطر",en:"heavy"}], ans:0},
 {l:"l3", q:{ar:"مدينة داخلية شديدة الحرارة صيفًا وشديدة البرودة شتاءً:", en:"An inland city, very hot in summer and very cold in winter:"}, o:[{ar:"الرياض",en:"Riyadh"},{ar:"الإسكندرية",en:"Alexandria"}], ans:0},
 {l:"l3", q:{ar:"تغطي الثلوج بعض قمم جبال:", en:"Snow covers some peaks in:"}, o:[{ar:"لبنان",en:"Lebanon"},{ar:"قطر",en:"Qatar"},{ar:"البحرين",en:"Bahrain"}], ans:0},
 {l:"l4", q:{ar:"تناقص قدرة الأراضي الزراعية على الإنتاج هو:", en:"Farmland losing its ability to grow crops is:"}, o:[{ar:"التصحر",en:"desertification"},{ar:"الجفاف",en:"drought"},{ar:"السيول",en:"flash floods"}], ans:0},
 {l:"l4", q:{ar:"نقص كمية الأمطار خلال فترة محددة هو:", en:"Less rain over a period is:"}, o:[{ar:"الجفاف",en:"drought"},{ar:"التصحر",en:"desertification"}], ans:0},
 {l:"l4", q:{ar:"من طرق الري الحديثة:", en:"A modern irrigation method:"}, o:[{ar:"التنقيط",en:"drip"},{ar:"الغمر",en:"flooding"}], ans:0},
 {l:"l4", q:{ar:"من أسباب التصحر:", en:"A cause of desertification:"}, o:[{ar:"الرعي الجائر",en:"overgrazing"},{ar:"زراعة الأشجار",en:"planting trees"},{ar:"بناء السدود",en:"building dams"}], ans:0},
 {l:"l4", q:{ar:"من وسائل مواجهة السيول:", en:"A way to deal with floods:"}, o:[{ar:"بناء السدود",en:"building dams"},{ar:"قطع الأشجار",en:"cutting trees"}], ans:0},
 {l:"l4", q:{ar:"من أسباب تلوث الهواء:", en:"A cause of air pollution:"}, o:[{ar:"حرق النفايات",en:"burning rubbish"},{ar:"زيادة المساحات الخضراء",en:"more green spaces"}], ans:0},
 {l:"l4", q:{ar:"مبادرة مصر لزراعة:", en:"Egypt's initiative plants:"}, o:[{ar:"١٠٠ مليون شجرة",en:"100 million trees"},{ar:"٤٥٠ مليون شجرة",en:"450 million trees"}], ans:0},
 {l:"l4", q:{ar:"مدينة خضراء تعتمد على الطاقة النظيفة في السعودية:", en:"Saudi Arabia's green clean-energy city:"}, o:[{ar:"نيوم",en:"NEOM"},{ar:"الرياض",en:"Riyadh"}], ans:0},
 {l:"l4", q:{ar:"عانت من موجة جفاف أدت لمجاعة لأكثر من مليون إنسان:", en:"Which country had a drought causing famine for over a million people?"}, o:[{ar:"الصومال",en:"Somalia"},{ar:"لبنان",en:"Lebanon"}], ans:0}
],

tf: [
 {s:{ar:"يجمع الدول العربية تاريخ مشترك.", en:"Arab countries share a common history."}, v:true},
 {s:{ar:"تقع جبال طوروس شرق الوطن العربي.", en:"The Taurus mountains are east of the Arab world."}, v:false, fix:{ar:"تقع شمال الوطن العربي.", en:"They are NORTH."}},
 {s:{ar:"تطل دولتان عربيتان على المحيط الأطلنطي.", en:"Two Arab countries are on the Atlantic."}, v:true, fix:{ar:"المغرب وموريتانيا.", en:"Morocco and Mauritania."}},
 {s:{ar:"توجد جزر القمر خارج النطاق الفلكي للوطن العربي.", en:"Comoros is outside the astronomical range."}, v:true},
 {s:{ar:"يمر مدار الجدي جنوب الوطن العربي.", en:"The Tropic of Capricorn crosses the south of the Arab world."}, v:false, fix:{ar:"دائرة الاستواء.", en:"The EQUATOR does."}},
 {s:{ar:"الجناح الآسيوي أكبر مساحة من الجناح الإفريقي.", en:"The Asian wing is bigger than the African wing."}, v:false, fix:{ar:"الإفريقي ٧٢٪ والآسيوي ٢٨٪.", en:"African 72%, Asian 28%."}},
 {s:{ar:"البحرين أصغر الدول العربية مساحة.", en:"Bahrain is the smallest Arab country."}, v:true},
 {s:{ar:"جبال أطلس جبال انكسارية.", en:"Atlas are fault mountains."}, v:false, fix:{ar:"التوائية.", en:"They are FOLD mountains."}},
 {s:{ar:"الهضاب أكثر مظاهر السطح انتشارًا بالوطن العربي.", en:"Plateaus are the most widespread landform."}, v:true},
 {s:{ar:"تكونت الأودية الجافة بفعل التعرية الهوائية.", en:"Dry valleys were made by wind erosion."}, v:false, fix:{ar:"بفعل التعرية المائية.", en:"By WATER erosion."}},
 {s:{ar:"تقع واحة سيوة في الجزائر.", en:"Siwa oasis is in Algeria."}, v:false, fix:{ar:"في مصر، وعين صالح في الجزائر.", en:"Siwa is in Egypt; Ain Salah is in Algeria."}},
 {s:{ar:"تعيش الأسود في الغابات الاستوائية.", en:"Lions live in equatorial forests."}, v:false, fix:{ar:"في حشائش السافانا.", en:"In the SAVANNA."}},
 {s:{ar:"يسود المناخ الصحراوي معظم الوطن العربي.", en:"Desert climate covers most of the Arab world."}, v:true},
 {s:{ar:"تنمو أشجار السنط في الغابات المدارية.", en:"Acacia trees grow in tropical forests."}, v:true},
 {s:{ar:"تقع الإسكندرية في الإقليم المداري.", en:"Alexandria is in the tropical region."}, v:false, fix:{ar:"في إقليم البحر المتوسط.", en:"In the MEDITERRANEAN region."}},
 {s:{ar:"السيول وتلوث الهواء من آثار التغير المناخي.", en:"Floods and air pollution are effects of climate change."}, v:true},
 {s:{ar:"اعتمدت كل الدول العربية على طرق ري حديثة.", en:"All Arab countries use modern irrigation."}, v:false, fix:{ar:"بعضها يستخدم الطرق التقليدية.", en:"Some still use old methods."}},
 {s:{ar:"العواصف الرملية من أسباب تلوث الهواء.", en:"Sandstorms are a cause of air pollution."}, v:true},
 {s:{ar:"الرعي الجائر من أسباب التصحر.", en:"Overgrazing causes desertification."}, v:true},
 {s:{ar:"الطاقة المتجددة تزيد تلوث الهواء.", en:"Renewable energy increases air pollution."}, v:false, fix:{ar:"تقلله.", en:"It REDUCES it."}}
],

pairs: [
 [{ar:"الموقع الجغرافي",en:"Geographic location"},{ar:"بالنسبة لليابس والماء",en:"Compared with land and water"}],
 [{ar:"الموقع الفلكي",en:"Astronomical location"},{ar:"بالنسبة لخطوط الطول ودوائر العرض",en:"By longitude and latitude"}],
 [{ar:"مضيق هرمز",en:"Strait of Hormuz"},{ar:"عُمان",en:"Oman"}],
 [{ar:"مضيق باب المندب",en:"Bab el-Mandeb"},{ar:"اليمن وجيبوتي",en:"Yemen and Djibouti"}],
 [{ar:"قناة السويس",en:"Suez Canal"},{ar:"الأحمر والمتوسط",en:"Red Sea + Mediterranean"}],
 [{ar:"جبال أطلس",en:"Atlas"},{ar:"التوائية",en:"Fold"}],
 [{ar:"جبال البحر الأحمر",en:"Red Sea Mountains"},{ar:"انكسارية",en:"Fault"}],
 [{ar:"الواحة",en:"Oasis"},{ar:"مياه جوفية وسط الصحراء",en:"Groundwater in the desert"}],
 [{ar:"الكثبان الرملية",en:"Sand dunes"},{ar:"التعرية الهوائية",en:"Wind erosion"}],
 [{ar:"الأودية الجافة",en:"Dry valleys"},{ar:"التعرية المائية",en:"Water erosion"}],
 [{ar:"حشائش الإستبس",en:"Steppe"},{ar:"إقليم البحر المتوسط",en:"Mediterranean region"}],
 [{ar:"حشائش السافانا",en:"Savanna"},{ar:"الإقليم المداري",en:"Tropical region"}],
 [{ar:"النباتات الشوكية",en:"Thorny plants"},{ar:"الإقليم الصحراوي",en:"Desert region"}],
 [{ar:"التصحر",en:"Desertification"},{ar:"تناقص قدرة الأرض على الإنتاج",en:"Land growing less"}],
 [{ar:"الجفاف",en:"Drought"},{ar:"نقص الأمطار",en:"Too little rain"}],
 [{ar:"السيول",en:"Flash floods"},{ar:"أمطار غزيرة فجائية",en:"Heavy sudden rain"}],
 [{ar:"نيوم",en:"NEOM"},{ar:"مدينة خضراء بالسعودية",en:"Saudi green city"}]
],

sort: {title:{ar:"🧭 صنّف الدول: آسيوية أم إفريقية؟", en:"🧭 Sort the countries: Asian or African wing?"},
 bins:[{ar:"الجناح الآسيوي",en:"Asian wing"},{ar:"الجناح الإفريقي",en:"African wing"}],
 items:[["فلسطين","Palestine",0],["الأردن","Jordan",0],["لبنان","Lebanon",0],["سوريا","Syria",0],["العراق","Iraq",0],["الكويت","Kuwait",0],["السعودية","Saudi Arabia",0],["البحرين","Bahrain",0],["قطر","Qatar",0],["الإمارات","UAE",0],["عمان","Oman",0],["اليمن","Yemen",0],
  ["مصر","Egypt",1],["السودان","Sudan",1],["ليبيا","Libya",1],["تونس","Tunisia",1],["الجزائر","Algeria",1],["المغرب","Morocco",1],["موريتانيا","Mauritania",1],["جيبوتي","Djibouti",1],["الصومال","Somalia",1],["جزر القمر","Comoros",1]]},

images: {
 countries:{cap:{ar:"خريطة (١): دول الوطن العربي – الجناح الإفريقي (أصفر) والآسيوي (وردي)", en:"Map 1: the Arab countries – African wing (yellow), Asian wing (pink)"}},
 borders:{cap:{ar:"خريطة (٢): الموقع الجغرافي والفلكي – الحدود ودوائر العرض وخطوط الطول", en:"Map 2: location – borders, latitudes and longitudes"}},
 waterways:{cap:{ar:"خريطة (٣): الممرات المائية: ١ هرمز – ٢ قناة السويس – ٣ جبل طارق – ٤ باب المندب", en:"Map 3: waterways: 1 Hormuz, 2 Suez Canal, 3 Gibraltar, 4 Bab el-Mandeb"}},
 relief:{cap:{ar:"تضاريس الوطن العربي", en:"Landforms of the Arab world"}},
 plateaus:{cap:{ar:"هضاب الوطن العربي: هضبة شمال إفريقيا، بادية الشام، نجد، حضرموت", en:"Plateaus: North Africa, Badiyat al-Sham, Najd, Hadramaut"}},
 plains:{cap:{ar:"سهول الوطن العربي: ساحلية (بنفسجي) – فيضية (أخضر) – صحراوية", en:"Plains: coastal (purple), flood (green), desert"}},
 climate:{cap:{ar:"الأقاليم المناخية: البحر المتوسط (أخضر) – الصحراوي الحار (أصفر) – المداري (برتقالي)", en:"Climate regions: Mediterranean (green), hot desert (yellow), tropical (orange)"}},
 blank:{cap:{ar:"خريطة صماء للوطن العربي", en:"Blank map of the Arab world"}}
},
hunts: {
 countries:{img:"blank", title:{ar:"🎯 أين هذه الدولة؟", en:"🎯 Find the country"}, spots:[
  {id:"morocco",x:10.4,y:11.9,n:{ar:"المغرب",en:"Morocco"}},{id:"mauritania",x:8,y:39,n:{ar:"موريتانيا",en:"Mauritania"}},{id:"algeria",x:23.2,y:21,n:{ar:"الجزائر",en:"Algeria"}},
  {id:"tunisia",x:34.8,y:9.2,n:{ar:"تونس",en:"Tunisia"}},{id:"libya",x:44.8,y:24.8,n:{ar:"ليبيا",en:"Libya"}},{id:"egypt",x:61.6,y:26.6,n:{ar:"مصر",en:"Egypt"}},
  {id:"sudan",x:61.6,y:56,n:{ar:"السودان",en:"Sudan"}},{id:"djibouti",x:77,y:65,n:{ar:"جيبوتي",en:"Djibouti"}},{id:"somalia",x:80.8,y:74.3,n:{ar:"الصومال",en:"Somalia"}},
  {id:"saudi",x:79.2,y:32,n:{ar:"السعودية",en:"Saudi Arabia"}},{id:"yemen",x:84,y:55,n:{ar:"اليمن",en:"Yemen"}},{id:"oman",x:92,y:44,n:{ar:"عُمان",en:"Oman"}},
  {id:"uae",x:90.8,y:34,n:{ar:"الإمارات",en:"UAE"}},{id:"iraq",x:77.2,y:9.2,n:{ar:"العراق",en:"Iraq"}},{id:"syria",x:71.6,y:5,n:{ar:"سوريا",en:"Syria"}},{id:"jordan",x:70.8,y:16,n:{ar:"الأردن",en:"Jordan"}}]},
 waterways:{img:"waterways", title:{ar:"🎯 أين الممر المائي؟", en:"🎯 Find the waterway"}, spots:[
  {id:"hormuz",x:96,y:20.5,n:{ar:"مضيق هرمز",en:"Strait of Hormuz"}},{id:"suez",x:66,y:16.5,n:{ar:"قناة السويس",en:"Suez Canal"}},
  {id:"gibraltar",x:20.5,y:7.7,n:{ar:"مضيق جبل طارق",en:"Strait of Gibraltar"}},{id:"mandeb",x:83.5,y:40,n:{ar:"مضيق باب المندب",en:"Bab el-Mandeb"}}]}
},
widgets: {l1:["img:countries","hunt:countries","img:borders","img:waterways","hunt:waterways"], l2:["img:relief","img:plateaus","img:plains"], l3:["img:climate"], l4:[]},

coverage: [
 {t:{ar:"الدرس ١: الموقع والأهمية – شرح + تدريبات بإجابات المعلم + تقييم أسبوعي من المدرسة (أ/ب/ج)",en:"L1: location & importance – explanation + teacher-answered exercises + school weekly test A/B/C"}, key:true},
 {t:{ar:"الدرس ٢: التضاريس – شرح + تدريبات بإجابات المعلم",en:"L2: landforms – explanation + teacher-answered exercises"}, key:true},
 {t:{ar:"الدرس ٢: نماذج أ/ب/ج (كتبناها من الكتاب)",en:"L2: models A/B/C (written by us from the book)"}, key:false},
 {t:{ar:"الدرس ٣: المناخ والنبات – شرح + تدريبات بإجابات المعلم",en:"L3: climate & plants – explanation + teacher-answered exercises"}, key:true},
 {t:{ar:"الدرس ٣: نماذج أ/ب/ج (كتبناها من الكتاب)",en:"L3: models A/B/C (written by us from the book)"}, key:false},
 {t:{ar:"الدرس ٤: التحديات البيئية – التدريبات والنماذج إجاباتها من نص الكتاب (لا توجد إجابات من المعلم)",en:"L4: environmental challenges – exercises and models answered from the book text (no teacher key)"}, key:false}
]
};

DATA.images.countries.src="images/countries.jpg";
DATA.images.borders.src="images/borders.jpg";
DATA.images.waterways.src="images/waterways.jpg";
DATA.images.relief.src="images/relief.jpg";
DATA.images.plateaus.src="images/plateaus.jpg";
DATA.images.plains.src="images/plains.jpg";
DATA.images.climate.src="images/climate.jpg";
DATA.images.blank.src="images/blank.jpg";

const UIS={
 ar:{home:"🏠 البداية",learn:"📖 تعلّم",map:"🗺️ الخريطة",games:"🎮 ألعاب",school:"📝 أسئلة المدرسة",cards:"🃏 بطاقات",quiz:"🏆 الاختبار النهائي",parent:"👪 لولي الأمر",
  hello:"امتحان الدراسات الاجتماعية غدًا الخميس ٢٢/١٠ 💪",helloSub:"المنهج: الوحدة الأولى – الدروس ١ و٢ و٣ (من الأول حتى مناخ مصر). اجمع النجوم ⭐ وأنهِ كل المهمات!",
  examWords:"✍️ اكتب في الامتحان:",show:"👀 أظهر الإجابة",got:"✅ عرفتها",again:"🔁 أحتاج مراجعة",onlyMissed:"اعرض ما أحتاج مراجعته فقط",all:"الكل",
  next:"التالي ⬅",start:"ابدأ",correct:"ممتاز! ✔",wrong:"حاول مرة أخرى",right:"الإجابة الصحيحة:",score:"النتيجة",playAgain:"العب مرة أخرى",
  T:"صح ✔",F:"خطأ ✘",tfTitle:"⚡ صح أم خطأ؟ (سريع!)",matchTitle:"🧩 وصّل المصطلح بمعناه",timeTitle:"⏰ آلة الزمن: فرق التوقيت",seasonTitle:"🌞 رحلة الأرض حول الشمس",globeTitle:"🌐 الكرة الأرضية: دوائر العرض",
  tapLine:"اضغط على أي خط لتعرف اسمه",findLine:"العب: أين هي؟",find:"أين",mapExplore:"🔍 استكشف",mapHunt:"🎯 لعبة البحث",mapRegions:"🟫 الأقسام الأربعة",climate:"🌦️ الأقاليم المناخية",
  tapPlace:"اضغط على أي مكان أو منطقة في الخريطة",huntQ:"اضغط على:",regionQ:"اضغط على منطقة:",london:"لندن (جرينتش ٠°)",city:"مدينة على خط طول",east:"شرقًا",west:"غربًا",ahead:"تسبق لندن",behind:"تتأخر عن لندن",same:"نفس توقيت لندن",
  hours:"ساعة",timeQ:"الساعة في لندن",whatTime:"كم الساعة في مدينة على خط",
  flipHint:"اضغط على البطاقة لقلبها",quizIntro:"١٥ سؤالًا عشوائيًا من الدروس الثلاثة. احصل على ٣ نجوم!",
  cover:"هل ورقة الإجابة تغطي كل منهج الامتحان؟",inKey:"في ورقة الإجابة",notKey:"في الكتاب فقط – أضفناه هنا",outScope:"ليس في امتحان أكتوبر",
  sheet:"ورقة الإجابة (Toddle)",progress:"تقدمك",reset:"ابدأ من جديد",lessonsDone:"حقائق",mapTip:"خريطة مبسطة للتوضيح وليست للرسم",
  seasonsQ:"اضغط على الفصل الذي تتعامد فيه الشمس على",won:"أحسنت يا بطل! 🎉"},
 en:{home:"🏠 Start",learn:"📖 Learn",map:"🗺️ Map",games:"🎮 Games",school:"📝 School questions",cards:"🃏 Flashcards",quiz:"🏆 Final test",parent:"👪 Parents",
  hello:"Social Studies test is TOMORROW, Thursday 22/10 💪",helloSub:"Test covers Unit 1, Lessons 1, 2 and 3 (from the start up to Egypt's climate). The test is in ARABIC, so every answer also shows the Arabic words to write. Collect ⭐ and finish every mission!",
  examWords:"✍️ Write this in the exam:",show:"👀 Show answer",got:"✅ I knew it",again:"🔁 Need practice",onlyMissed:"Show only the ones I need to practise",all:"All",
  next:"Next ➜",start:"Start",correct:"Great! ✔",wrong:"Try again",right:"Right answer:",score:"Score",playAgain:"Play again",
  T:"True ✔",F:"False ✘",tfTitle:"⚡ True or False? (fast!)",matchTitle:"🧩 Match the word to its meaning",timeTitle:"⏰ Time machine: time difference",seasonTitle:"🌞 Earth's trip around the Sun",globeTitle:"🌐 The globe: circles of latitude",
  tapLine:"Tap any line to see its name",findLine:"Play: where is it?",find:"Find",mapExplore:"🔍 Explore",mapHunt:"🎯 Treasure hunt",mapRegions:"🟫 The 4 regions",climate:"🌦️ Climate regions",
  tapPlace:"Tap any place or region on the map",huntQ:"Tap:",regionQ:"Tap the region:",london:"London (Greenwich 0°)",city:"City on longitude",east:"east",west:"west",ahead:"ahead of London",behind:"behind London",same:"same time as London",
  hours:"h",timeQ:"London time is",whatTime:"What time is it in a city at",
  flipHint:"Tap a card to flip it",quizIntro:"15 random questions from all 3 lessons. Get 3 stars!",
  cover:"Does the answer sheet cover everything in the test?",inKey:"On the answer sheet",notKey:"Only in the book – added here",outScope:"Not in the October test",
  sheet:"Answer sheet (Toddle)",progress:"Your progress",reset:"Start again",lessonsDone:"facts",mapTip:"Simple sketch map for learning – not for tracing",
  seasonsQ:"Tap the season when the Sun is straight over the",won:"Well done, champ! 🎉"}
};
let UI=UIS[LANG];
const QR=[[0,10],[10,24],[24,36]];if(ONE>=0){DATA.mcq=DATA.mcq.some(q=>q.l)?DATA.mcq.filter(q=>q.l===DATA.lessons[ONE].id):DATA.mcq.slice(...QR[ONE])}
if(ONE>=0){UIS.ar.quizIntro="أسئلة سريعة من هذا الدرس. احصل على ٣ نجوم!";UIS.en.quizIntro="Quick questions from this lesson. Get 3 stars!"}
if(HY){UI={...UIS.ar};const strip=s=>s.replace(/^[^\p{L}\p{N}]+\s/u,"");
 for(const k of ["home","learn","map","games","school","cards","quiz","parent","show","got","again","next","start","playAgain","correct","wrong","findLine","mapExplore","mapHunt","mapRegions","examWords","onlyMissed","all","reset","score","won","flipHint","tapLine","tapPlace","huntQ","regionQ"])UI[k]=`<bdi>${UIS.ar[k]}</bdi> · <bdi dir="ltr">${strip(UIS.en[k])}</bdi>`;
 UI.T=`<bdi>صح</bdi> · <bdi dir="ltr">True ✔</bdi>`;UI.F=`<bdi>خطأ</bdi> · <bdi dir="ltr">False ✘</bdi>`;UI.hello=UIS.ar.hello+"<br><small>"+UIS.en.hello+"</small>";UI.helloSub=UIS.ar.helloSub+`<div class="en">🇬🇧 The test is written in ARABIC. Every blue box explains the Arabic in simple English – tap 🔊 to hear it. Learn the Arabic words on the green lines for the exam.</div>`;}
const t=x=>x==null?"":(typeof x==="string"?x:(x[LANG]??x.ar));
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const enx=(x,pre="")=>{if(!HY||x==null)return"";const v=typeof x==="string"?x:x.en;return v?`<div class="en" lang="en" dir="ltr"><button class="say2" title="English">🔊</button> ${pre}${esc(v)}</div>`:""};
const eno=x=>HY&&x&&x.en?` <small class="eno" dir="ltr">· ${esc(x.en)}</small>`:"";
const ARR=LANG==="ar"?"⬅":"➜";
const exHTML=s=>LANG==="ar"?`<b>${esc(s)}</b>`:`<span class="ar" lang="ar">${esc(s)}</span>`;
if(DATA.meta){const M=DATA.meta;UI.hello=HY?M.hello.ar+"<br><small>"+M.hello.en+"</small>":t(M.hello);UI.helloSub=HY?M.helloSub.ar+`<div class="en">🇬🇧 ${M.helloSub.en} Every blue box explains the Arabic in simple English – tap 🔊 to hear it.</div>`:t(M.helloSub);UI.sheet=HY?"أسئلة المدرسة والكتاب · School & book questions":LANG==="ar"?"أسئلة المدرسة والكتاب":"School & book questions"}

// ---------- state ----------
const KEY=(DATA.meta&&DATA.meta.key?DATA.meta.key+"-":"ss-unit1-")+LANG+(HY?"-hy-"+MODE:"")+(ONE>=0?"-"+ONE:"");
let S={stars:0,seen:{},school:{},best:0,snd:true};
try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){};$("#starPill").textContent="⭐ "+S.stars};
function star(n=1){S.stars+=n;save();const p=$("#starPill");p.animate([{transform:"scale(1.3)"},{transform:"scale(1)"}],{duration:300})}
function toast(m){const e=$("#toast");e.innerHTML=m;e.classList.add("show");clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove("show"),1400)}
let AC;function beep(ok){if(!S.snd)return;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),g=AC.createGain();o.connect(g);g.connect(AC.destination);o.type="triangle";const now=AC.currentTime;
 if(ok){o.frequency.setValueAtTime(660,now);o.frequency.setValueAtTime(880,now+.09)}else{o.frequency.setValueAtTime(220,now);o.frequency.setValueAtTime(180,now+.1)}
 g.gain.setValueAtTime(.12,now);g.gain.exponentialRampToValueAtTime(.001,now+.25);o.start(now);o.stop(now+.26)}catch(e){}}
function say(txt,lang){try{if(window.RA)return RA.speak(txt);speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(txt);u.lang=(lang||LANG)==="ar"?"ar-EG":"en-GB";u.rate=.92;speechSynthesis.speak(u)}catch(e){}}
function confetti(){const c=$("#confetti"),x=c.getContext("2d");c.width=innerWidth;c.height=innerHeight;const P=Array.from({length:140},()=>({x:Math.random()*c.width,y:-20-Math.random()*c.height*.5,vx:(Math.random()-.5)*4,vy:2+Math.random()*4,r:4+Math.random()*5,c:`hsl(${Math.random()*360},90%,60%)`,a:Math.random()*6}));let f=0;
 (function loop(){x.clearRect(0,0,c.width,c.height);P.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.a+=.1;x.fillStyle=p.c;x.save();x.translate(p.x,p.y);x.rotate(p.a);x.fillRect(-p.r,-p.r/2,p.r*2,p.r);x.restore()});if(++f<170)requestAnimationFrame(loop);else x.clearRect(0,0,c.width,c.height)})()}
document.addEventListener("click",e=>{const b=e.target.closest(".say2");if(!b)return;e.stopPropagation();say(b.parentElement.textContent.replace("🔊","").trim(),"en")},true);
$("#sndBtn").onclick=()=>{S.snd=!S.snd;save();$("#sndBtn").classList.toggle("off",!S.snd)};$("#sndBtn").classList.toggle("off",!S.snd);

// ---------- nav ----------
const TABS=MODE==="one"?["exp","cw","wk","quiz"]:MODE==="lessons"?["home",...DATA.lessons.map(l=>l.id),"map","quiz","parent"]:["home","learn","map","games","school","cards","quiz","parent"];
if(MODE==="one"){const b=(a,e)=>HY?`<bdi>${a}</bdi> · <bdi dir="ltr">${e}</bdi>`:LANG==="ar"?a:e;UI.exp="📖 "+b("الشرح","Explanation");UI.cw="📝 "+b("الأداء الصفي والواجب","Classwork & homework");UI.wk="🏁 "+b("التقييم – ٣ نماذج","Weekly test – 3 models");UI.quiz="🏆 "+b("اختبر نفسك","Quick quiz")}
if(MODE==="lessons")DATA.lessons.forEach((L,i)=>{UI[L.id]=L.icon+" "+t(L.title).split(":")[0]+(HY?" · Lesson "+(i+1):"")});
let cur="home";
function go(tab){cur=tab;document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("on",b.dataset.t===tab));const m=$("#main");m.innerHTML="";VIEWS[tab](m);scrollTo({top:0,behavior:"smooth"})}
$("#nav").innerHTML=TABS.map(k=>`<button data-t="${k}">${UI[k]}</button>`).join("");
$("#nav").onclick=e=>{const b=e.target.closest("button");if(b)go(b.dataset.t)};

const totalFacts=DATA.lessons.reduce((n,l)=>n+l.facts.length,0);
const allSchool=DATA.school.flatMap((s,i)=>s.qs.map((q,j)=>i+"."+j));
function pct(kind){if(/^l\d$/.test(kind)){const L=DATA.lessons.find(l=>l.id===kind),ks=L.facts.map((f,i)=>L.id+"."+i),qs=allSchool.filter(k=>DATA.school[k.split(".")[0]].lesson===kind);return (ks.filter(k=>S.seen[k]).length+qs.filter(k=>S.school[k]==="ok").length)/(ks.length+qs.length)}if(kind==="learn")return Object.keys(S.seen).length/totalFacts;if(kind==="school")return allSchool.filter(k=>S.school[k]==="ok").length/allSchool.length;if(kind==="quiz")return (S.best||0)/15;return null}

// ---------- views ----------
const VIEWS={};
VIEWS.home=m=>{
 const ms=MODE==="lessons"?[...DATA.lessons.map(l=>[l.id,l.icon]),["map","🗺️"],["quiz","🏆"]]:[["learn","📖"],["map","🗺️"],["games","🎮"],["school","📝"],["cards","🃏"],["quiz","🏆"]];
 m.innerHTML=`<div class="card" style="background:linear-gradient(135deg,#fef3c7,#fde68a)"><div class="kid">🎒 ${UI.hello}</div><p>${UI.helloSub}</p></div>
 <div class="grid">${ms.map(([k,e])=>{const p=pct(k);return `<div class="card mission" data-go="${k}"><div class="big">${e}</div><h3>${UI[k].replace(/^\S+\s/,"")}</h3>${MODE==="lessons"&&/^l\d$/.test(k)?`<div class="muted">${t(DATA.lessons[+k[1]-1].title).split(":")[1]||""}</div>`:""}${p==null?"":`<div class="bar"><i style="width:${Math.round(p*100)}%"></i></div><small class="muted">${Math.round(p*100)}%</small>`}</div>`}).join("")}</div>
 <div class="card"><h3>📚 ${DATA.lessons.map(l=>`${l.icon} ${t(l.title)}`).join("<br>📚 ")}</h3></div>
 <p style="text-align:center"><button class="btn ghost" id="rst">${UI.reset}</button></p>`;
 m.onclick=e=>{const g=e.target.closest("[data-go]");if(g)go(g.dataset.go)};
 $("#rst").onclick=e=>{e.stopPropagation();if(confirmReset()){S={stars:0,seen:{},school:{},best:0,snd:S.snd};save();go("home")}};
};
let resetArm=0;function confirmReset(){const n=Date.now();if(n-resetArm<2500)return true;resetArm=n;toast(LANG==="ar"?"اضغط مرة أخرى للتأكيد":"Tap again to confirm");return false}

let curLesson=0;
VIEWS.learn=m=>{
 m.innerHTML=`<div class="tabs2">${DATA.lessons.map((l,i)=>`<button class="btn ${i===curLesson?"on":""}" data-l="${i}">${l.icon} ${t(l.title).split(":")[0]}</button>`).join("")}</div><div id="lx"></div>`;
 m.querySelectorAll("[data-l]").forEach(b=>b.onclick=()=>{curLesson=+b.dataset.l;go("learn")});
 renderLesson($("#lx"),DATA.lessons[curLesson]);
};
function renderLesson(m,L){
 m.innerHTML=`<div class="card" style="border-color:${L.color}"><h2>${L.icon} ${t(L.title)}</h2>${enx(L.title)}<div class="muted">${t(L.pages)}</div></div>
 <div id="widgets"></div>
 ${L.facts.map((f,i)=>`<div class="card fact" style="--c:${L.color}" data-f="${L.id}.${i}">
   <h3><span>${S.seen[L.id+"."+i]?"✅ ":""}${t(f.h)} ${f.book?`<span class="bookonly">📕 ${LANG==="ar"?"من الكتاب":"from the book"}</span>`:""}</span><button class="say" title="read">🔊</button></h3>
   <div>${esc(t(f.t))}</div>${HY?`<div class="en" lang="en" dir="ltr"><button class="say2">🔊</button> <b>${esc(f.h.en)}</b> – ${esc(f.t.en)}</div>`:""}
   ${f.ex&&LANG==="en"?`<div class="exam">${UI.examWords} ${exHTML(f.ex)} <button class="say" data-ar="1" title="Arabic">🔊</button></div>`:""}
   ${f.ex&&LANG==="ar"?`<div class="exam">${UI.examWords} ${exHTML(f.ex)}</div>`:""}
 </div>`).join("")}`;
 m.querySelectorAll(".fact").forEach(c=>{
  const k=c.dataset.f,[lid,i]=k.split("."),f=DATA.lessons.find(l=>l.id===lid).facts[+i];
  c.querySelectorAll(".say").forEach(b=>b.onclick=e=>{e.stopPropagation();b.dataset.ar?say(f.ex,"ar"):say(t(f.h)+". "+t(f.t))});
  c.onclick=e=>{if(e.target.closest(".say2"))return;if(!S.seen[k]){S.seen[k]=1;star();beep(true);c.querySelector("h3 span").insertAdjacentText("afterbegin","✅ ")}};
 });
 const w=m.querySelector("#widgets");
 const WG=DATA.widgets||{l1:["globe","time"],l2:["egyptRegions"],l3:["seasons","egyptClimate"]};
 (WG[L.id]||[]).forEach(n=>w.append(widget(n)));
};

// ---------- globe ----------
const LINES=[
 {id:"arctic",lat:66.5,n:{ar:"الدائرة القطبية الشمالية",en:"Arctic Circle"},d:{ar:"٦٦٫٥° شمال دائرة الاستواء",en:"66.5° north of the Equator"},c:"#6366f1"},
 {id:"cancer",lat:23.5,n:{ar:"مدار السرطان",en:"Tropic of Cancer"},d:{ar:"٢٣٫٥° شمالًا – يمر بجنوب مصر – تتعامد عليه الشمس في الصيف",en:"23.5° north – passes through south Egypt – Sun overhead in SUMMER"},c:"#ef4444"},
 {id:"equator",lat:0,n:{ar:"دائرة الاستواء",en:"The Equator"},d:{ar:"صفر – أكبر دوائر العرض – تقسم الأرض لنصفين متساويين – تتعامد عليها الشمس في الربيع والخريف",en:"0° – the BIGGEST circle – cuts Earth into 2 equal halves – Sun overhead in spring and autumn"},c:"#f59e0b"},
 {id:"capricorn",lat:-23.5,n:{ar:"مدار الجدي",en:"Tropic of Capricorn"},d:{ar:"٢٣٫٥° جنوبًا – تتعامد عليه الشمس في الشتاء",en:"23.5° south – Sun overhead in WINTER"},c:"#0ea5e9"},
 {id:"antarctic",lat:-66.5,n:{ar:"الدائرة القطبية الجنوبية",en:"Antarctic Circle"},d:{ar:"٦٦٫٥° جنوب دائرة الاستواء",en:"66.5° south of the Equator"},c:"#8b5cf6"},
 {id:"greenwich",n:{ar:"خط جرينتش",en:"Greenwich line"},d:{ar:"خط الطول الرئيسي (صفر) – يمر بلندن – من القطب الشمالي للجنوبي",en:"The main LONGITUDE line (0°) – passes London – pole to pole"},c:"#16a34a"}
];
function globeWidget(){
 const d=document.createElement("div");d.className="card widget";
 const R=120,cx=160,cy=150;
 let g=`<svg viewBox="0 0 320 300" width="320"><defs><radialGradient id="oc" cx="40%" cy="35%"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#1d4ed8"/></radialGradient></defs>
 <circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#oc)"/>
 <path d="M150 70 q30 10 25 40 q-10 20 5 40 q10 30 -10 55 q-10 -30 -25 -40 q-20 -25 -5 -50 z" fill="#86efac" opacity=".9"/>
 <rect x="168" y="88" width="12" height="10" fill="#ef4444" stroke="#fff"/><text x="184" y="96" font-size="11" fill="#fff" font-weight="bold">${LANG==="ar"?"مصر":"Egypt"}</text>
 <text x="${cx}" y="${cy-R-8}" text-anchor="middle" font-size="12">${LANG==="ar"?"القطب الشمالي":"North Pole"}</text>
 <text x="${cx}" y="${cy+R+16}" text-anchor="middle" font-size="12">${LANG==="ar"?"القطب الجنوبي":"South Pole"}</text>`;
 LINES.forEach(L=>{
  if(L.id==="greenwich"){g+=`<g class="gl" data-id="greenwich" style="cursor:pointer"><ellipse cx="${cx}" cy="${cy}" rx="34" ry="${R}" fill="none" stroke="#0000" stroke-width="16"/><path d="M${cx} ${cy-R} A34 ${R} 0 0 0 ${cx} ${cy+R}" fill="none" stroke="${L.c}" stroke-width="3"/></g>`;return}
  const y=cy-R*Math.sin(L.lat*Math.PI/180),hw=R*Math.cos(L.lat*Math.PI/180);
  g+=`<g class="gl" data-id="${L.id}" style="cursor:pointer"><ellipse cx="${cx}" cy="${y}" rx="${hw}" ry="${hw*.12}" fill="none" stroke="#0000" stroke-width="16"/><ellipse cx="${cx}" cy="${y}" rx="${hw}" ry="${hw*.12}" fill="none" stroke="${L.c}" stroke-width="${L.id==="equator"?4:3}" ${L.id.includes("tic")||L.id==="cancer"||L.id==="capricorn"?'stroke-dasharray="7 4"':""}/></g>`;
 });
 g+="</svg>";
 d.innerHTML=`<h3>${UI.globeTitle}</h3><div class="row"><button class="btn blue" id="gPlay">${UI.findLine}</button><span class="muted">${UI.tapLine}</span></div>${g}<div class="info" id="gInfo">👆</div>`;
 let target=null;
 d.querySelectorAll(".gl").forEach(el=>el.onclick=()=>{const L=LINES.find(x=>x.id===el.dataset.id);
  if(target){if(L.id===target.id){beep(true);star();toast(UI.correct);nextT()}else{beep(false);el.querySelector("ellipse:last-child,path")?.classList.add("flash");toast(UI.wrong)}return}
  d.querySelector("#gInfo").innerHTML=`<b style="color:${L.c}">${t(L.n)}</b><br>${t(L.d)}`+enx(L.n.en+" – "+L.d.en);say(t(L.n)+". "+t(L.d))});
 function nextT(){target=shuffle(LINES)[0];d.querySelector("#gInfo").innerHTML=`🎯 <b>${UI.find}: ${t(target.n)}</b>?`+enx("Find: "+target.n.en)}
 d.querySelector("#gPlay").onclick=nextT;
 return d;
}

// ---------- time machine ----------
function clockSVG(h,m,label){const a=(h%12+m/60)*30,b=m*6;return `<div><svg viewBox="0 0 100 100" width="96"><circle cx="50" cy="50" r="46" fill="#fff" stroke="#334155" stroke-width="4"/>${Array.from({length:12},(_,i)=>`<line x1="50" y1="8" x2="50" y2="14" stroke="#334155" stroke-width="3" transform="rotate(${i*30} 50 50)"/>`).join("")}<line x1="50" y1="50" x2="50" y2="26" stroke="#111" stroke-width="5" stroke-linecap="round" transform="rotate(${a} 50 50)"/><line x1="50" y1="50" x2="50" y2="15" stroke="#ef4444" stroke-width="3" stroke-linecap="round" transform="rotate(${b} 50 50)"/><circle cx="50" cy="50" r="4"/></svg><div style="font-weight:800">${label}</div><div>${fmt(h,m)}</div></div>`}
const fmt=(h,m)=>{h=((h%24)+24)%24;return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}`};
function timeWidget(){
 const d=document.createElement("div");d.className="card widget";
 d.innerHTML=`<h3>${UI.timeTitle}</h3>
 <p>${LANG==="ar"?"كل خط طول = ٤ دقائق، وكل ١٥° = ساعة. شرق جرينتش ⬅ تسبق، غرب جرينتش ⬅ تتأخر.":"Each longitude line = 4 minutes, so 15° = 1 hour. EAST of Greenwich → ahead. WEST → behind."}</p>
 <label>${UI.timeQ}: <b id="lt"></b></label><input type="range" id="lh" min="0" max="23" value="18">
 <label>${UI.city}: <b id="lv"></b></label><input type="range" id="lon" min="-90" max="180" step="15" value="30">
 <div class="clocks" id="clk"></div><div class="info" id="tInfo"></div>
 <div class="card" style="background:#fff"><b>⚽ ${LANG==="ar"?"مسألة الكتاب ص١٢":"Book problem p.12"}:</b> ${LANG==="ar"?"مباراة الساعة ٦ مساءً بتوقيت لندن (خط صفر). القاهرة على خط ٣٠° شرقًا. متى تُعرض في القاهرة؟":"A match starts at 6 pm London time (0°). Cairo is on 30° east. What time is it in Cairo?"}
 <div class="opts" id="tq"></div></div>`;
 const upd=()=>{const h=+d.querySelector("#lh").value,lon=+d.querySelector("#lon").value,diff=lon/15;
  d.querySelector("#lt").textContent=fmt(h,0);d.querySelector("#lv").textContent=`${Math.abs(lon)}° ${lon>=0?UI.east:UI.west}`;
  d.querySelector("#clk").innerHTML=clockSVG(h,0,UI.london)+clockSVG(h+diff,0,`${Math.abs(lon)}° ${lon>=0?UI.east:UI.west}`);
  const rel=diff>0?UI.ahead:diff<0?UI.behind:UI.same;
  d.querySelector("#tInfo").innerHTML=`${Math.abs(lon)}° ÷ 15 = <b>${Math.abs(diff)} ${UI.hours}</b> ${ARR} ${rel}`+(lon===30?` 🇪🇬 ${LANG==="ar"?"(القاهرة!)":"(Cairo!)"}`:"")};
 d.querySelector("#lh").oninput=upd;d.querySelector("#lon").oninput=upd;upd();
 const o=[["٦ مساءً","6 pm"],["٨ مساءً","8 pm"],["٤ مساءً","4 pm"]];
 d.querySelector("#tq").innerHTML=o.map((x,i)=>`<button class="opt" data-i="${i}">${LANG==="ar"?x[0]:x[1]}</button>`).join("");
 d.querySelector("#tq").onclick=e=>{const b=e.target.closest(".opt");if(!b)return;if(b.dataset.i==="1"){b.classList.add("ok");beep(true);star();toast(`30 ÷ 15 = 2 ${ARR} 6 + 2 = 8 🎉`)}else{b.classList.add("no");beep(false)}};
 return d;
}

// ---------- seasons ----------
const SEASONS=[
 {id:"winter",e:"❄️",x:250,y:60,n:{ar:"الشتاء",en:"Winter"},date:{ar:"٢١ ديسمبر",en:"21 December"},sun:"capricorn",d:{ar:"بارد – أمطار – ثلوج على سانت كاترين",en:"Cold – rain – snow on St Catherine"}},
 {id:"spring",e:"🌸",x:70,y:60,n:{ar:"الربيع",en:"Spring"},date:{ar:"٢١ مارس",en:"21 March"},sun:"equator",d:{ar:"معتدل – رياح الخماسين بالرمال والأتربة",en:"Mild – Khamaseen winds with sand and dust"}},
 {id:"summer",e:"☀️",x:70,y:220,n:{ar:"الصيف",en:"Summer"},date:{ar:"٢١ يونيو",en:"21 June"},sun:"cancer",d:{ar:"حار خاصة في الداخل والجنوب – معتدل على السواحل والجبال",en:"Hot inland and in the south – milder on coasts and mountains"}},
 {id:"autumn",e:"🍂",x:250,y:220,n:{ar:"الخريف",en:"Autumn"},date:{ar:"٢٣ سبتمبر",en:"23 September"},sun:"equator",d:{ar:"معتدل – أمطار في الشرق على جبال البحر الأحمر وسيناء",en:"Mild – some rain in the east on Red Sea Mountains and Sinai"}}
];
function seasonWidget(){
 const d=document.createElement("div");d.className="card widget";
 let g=`<svg viewBox="0 0 320 280" width="340"><ellipse cx="160" cy="140" rx="110" ry="85" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 5"/>
 <circle cx="160" cy="140" r="30" fill="#fbbf24"/><text x="160" y="146" text-anchor="middle" font-size="14" font-weight="bold">${LANG==="ar"?"الشمس":"Sun"}</text>`;
 SEASONS.forEach(s=>{g+=`<g class="sea" data-id="${s.id}" style="cursor:pointer"><circle cx="${s.x}" cy="${s.y}" r="30" fill="#bfdbfe" stroke="#2563eb" stroke-width="3"/><text x="${s.x}" y="${s.y+2}" text-anchor="middle" font-size="22">${s.e}</text><text x="${s.x}" y="${s.y+48}" text-anchor="middle" font-size="13" font-weight="bold">${t(s.n)}</text></g>`});
 g+="</svg>";
 d.innerHTML=`<h3>${UI.seasonTitle}</h3><p>${LANG==="ar"?"الأرض تدور حول الشمس مرة كل ٣٦٥ يومًا وربع (الدورة السنوية). اضغط على كل فصل.":"Earth goes round the Sun once every 365¼ days (the yearly cycle). Tap each season."}</p>
 <button class="btn blue" id="sPlay">${UI.findLine}</button>${g}<div class="info" id="sInfo">👆</div>`;
 let target=null;
 d.querySelectorAll(".sea").forEach(el=>el.onclick=()=>{const s=SEASONS.find(x=>x.id===el.dataset.id),L=LINES.find(l=>l.id===s.sun);
  if(target){const ok=s.sun===target.id;beep(ok);if(ok){star();toast(UI.correct)}else toast(UI.wrong);if(ok)nextS();return}
  d.querySelector("#sInfo").innerHTML=`<b>${s.e} ${t(s.n)} – ${t(s.date)}</b><br>☀️ ${LANG==="ar"?"تتعامد الشمس على":"Sun straight over"} <b style="color:${L.c}">${t(L.n)}</b><br>${t(s.d)}`+enx(`${s.n.en} – ${s.date.en}: Sun over the ${L.n.en}. ${s.d.en}`);
  say(`${t(s.n)}. ${t(s.date)}. ${LANG==="ar"?"تتعامد الشمس على":"The Sun is over the"} ${t(L.n)}. ${t(s.d)}`)});
 function nextS(){target=LINES.filter(l=>["cancer","capricorn","equator"].includes(l.id))[Math.random()*3|0];d.querySelector("#sInfo").innerHTML=`🎯 ${UI.seasonsQ} <b>${t(target.n)}</b>`}
 d.querySelector("#sPlay").onclick=nextS;
 return d;
}

// ---------- widget factory ----------
function cardWith(title,el){const d=document.createElement("div");d.className="card widget";d.innerHTML=`<h3>${title}</h3>`;d.append(el);return d}
function widget(n){
 if(n==="globe")return globeWidget(); if(n==="time")return timeWidget(); if(n==="seasons")return seasonWidget();
 if(n==="egyptRegions")return cardWith(UI.mapRegions,mapWidget("regions"));
 if(n==="egyptClimate")return cardWith(UI.climate,mapWidget("climate"));
 if(n.startsWith("img:"))return imgCard(n.slice(4));
 if(n.startsWith("hunt:"))return huntCard(n.slice(5));
 return document.createElement("div")}
function imgCard(k){const I=DATA.images[k],d=document.createElement("div");d.className="card widget";
 d.innerHTML=`<h3>🗺️ ${esc(t(I.cap))}</h3>${enx(I.cap)}<img src="${I.src}" alt="${esc(t(I.cap))}" style="width:100%;border-radius:10px;cursor:zoom-in;margin-top:8px"><div class="muted" style="font-size:.8rem">${HY?"اضغط على الخريطة لتكبيرها · Tap the map to zoom":LANG==="ar"?"اضغط على الخريطة لتكبيرها":"Tap the map to zoom"}</div>`;
 const im=d.querySelector("img");im.onclick=()=>{const z=im.style.width==="200%";im.style.width=z?"100%":"200%";im.parentElement.style.overflowX=z?"":"auto"};return d}
function huntCard(k){const H=DATA.hunts[k],I=DATA.images[H.img],d=document.createElement("div");d.className="card widget";
 let pool,round,score,tgt,tries;
 const start=()=>{pool=shuffle(H.spots).slice(0,Math.min(10,H.spots.length));round=0;score=0;
  d.innerHTML=`<h3>${t(H.title)}${eno(H.title)}</h3><div class="row"><b class="hq"></b><span class="pill" style="background:#fde68a">🎯 <span class="hs">0</span>/${pool.length}</span></div>
  <div style="position:relative;margin-top:8px"><img src="${I.src}" alt="" style="width:100%;display:block;border-radius:10px">${H.spots.map(p=>`<button class="spot" data-s="${p.id}" style="position:absolute;left:${p.x}%;top:${p.y}%;transform:translate(-50%,-50%);width:26px;height:26px;border-radius:50%;border:3px solid #111;background:#fff;cursor:pointer;padding:0"></button>`).join("")}</div><div class="info hi"></div>`;ask()};
 const ask=()=>{if(round>=pool.length){d.querySelector(".hq").innerHTML=UI.won;d.querySelector(".hi").innerHTML=`<div class="result">${UI.score}: ${score}/${pool.length}</div><button class="btn again">${UI.playAgain}</button>`;d.querySelector(".again").onclick=start;if(score>=pool.length*.8)confetti();return}
  tgt=pool[round];tries=0;d.querySelector(".hq").innerHTML=`${UI.huntQ} ${esc(t(tgt.n))}${eno(tgt.n)}`;say(t(tgt.n))};
 d.addEventListener("click",e=>{const b=e.target.closest(".spot");if(!b||round>=pool.length)return;
  if(b.dataset.s===tgt.id){if(tries===0){score++;star()}beep(true);b.style.background="#22c55e";d.querySelector(".hs").textContent=score;d.querySelector(".hi").innerHTML=`✔ <b>${esc(t(tgt.n))}</b>${eno(tgt.n)}`;round++;setTimeout(()=>{b.style.background="#fff";ask()},1000)}
  else{tries++;beep(false);const nm=H.spots.find(p=>p.id===b.dataset.s);d.querySelector(".hi").innerHTML=`✘ ${esc(t(nm.n))}${eno(nm.n)}`;if(tries>=2){const c=d.querySelector(`[data-s="${tgt.id}"]`);c.style.background="#facc15";c.classList.add("flash")}}});
 start();return d}
function sortGame(box){const G=DATA.sort,items=shuffle(G.items).slice(0,12);let i=0,score=0;
 const show=()=>{if(i>=items.length){box.innerHTML=`<div class="card result">${UI.score}: ${score}/${items.length} ${score>=11?"⭐⭐⭐":score>=8?"⭐⭐":"⭐"}<br><button class="btn" id="sa">${UI.playAgain}</button></div>`;if(score>=10)confetti();box.querySelector("#sa").onclick=()=>sortGame(box);return}
  const it=items[i];box.innerHTML=`<div class="card"><h3>${t(G.title)}${eno(G.title)}</h3><b>${i+1}/${items.length}</b><p class="q" style="font-size:1.6rem;text-align:center">${esc(LANG==="en"?it[1]:it[0])}${HY?` <small class="eno" dir="ltr">· ${esc(it[1])}</small>`:""}</p>
  <div class="row" style="justify-content:center">${G.bins.map((b,k)=>`<button class="btn ${k?"green":"blue"}" data-b="${k}">${esc(t(b))}${eno(b)}</button>`).join("")}</div><div class="info" id="si"></div></div>`;
  box.querySelectorAll("[data-b]").forEach(b=>b.onclick=()=>{const ok=+b.dataset.b===it[2];if(ok){score++;star()}beep(ok);box.querySelectorAll("[data-b]").forEach(x=>x.disabled=true);
   box.querySelector("#si").innerHTML=`${ok?"✔ "+UI.correct:"✘ "+UI.right+" <b>"+esc(t(G.bins[it[2]]))+"</b>"}<br><button class="btn" id="sn">${UI.next}</button>`;box.querySelector("#sn").onclick=()=>{i++;show()}})};
 show()}

// ---------- Egypt map ----------
const P=(lo,la)=>[((lo-24.4)*50).toFixed(1),((31.95-la)*50).toFixed(1)];
const pts=a=>a.map(([lo,la])=>P(lo,la).join(",")).join(" ");
const COAST=[[25.15,31.57],[27.24,31.35],[28.95,30.83],[29.9,31.2],[30.4,31.45],[31.8,31.5],[32.3,31.27],[33.8,31.13],[34.24,31.3]];
const EGYPT=[[25,22],[25,31.4],...COAST,[34.9,29.5],[34.65,29.0],[34.5,28.5],[34.25,27.73],[33.6,28.2],[33.2,28.9],[32.55,29.97],[32.65,29.1],[33.1,28.35],[33.8,27.25],[33.95,26.75],[34.27,26.1],[34.9,25.07],[35.5,23.95],[35.8,23.0],[36.9,22]];
const SINAI=[[32.3,31.27],[33.8,31.13],[34.24,31.3],[34.9,29.5],[34.65,29.0],[34.5,28.5],[34.25,27.73],[33.6,28.2],[33.2,28.9],[32.55,29.97],[32.35,30.6]];
const EAST=[[31.35,30.05],[31.2,29.07],[30.85,28.1],[31.28,27.18],[31.75,26.6],[32.3,26.1],[32.8,26.15],[32.75,25.7],[32.95,24.6],[33.0,24.1],[32.95,23.6],[32.0,22.4],[31.7,22],[36.9,22],[35.8,23.0],[35.5,23.95],[34.9,25.07],[34.27,26.1],[33.95,26.75],[33.8,27.25],[33.1,28.35],[32.65,29.1],[32.55,29.97],[32.35,30.6],[32.0,30.7]];
const DELTA=[[31.2,30.05],[30.1,31.0],[29.9,31.2],[30.4,31.45],[31.8,31.5],[32.25,31.25],[31.9,30.6],[31.35,30.05]];
const NILE=[[31.7,22],[32.2,23.0],[32.9,24.1],[32.88,24.6],[32.64,25.7],[32.72,26.16],[32.25,26.05],[31.7,26.6],[31.18,27.18],[30.75,28.1],[31.1,29.07],[31.24,30.04]];
const MED=[...COAST,...COAST.slice().reverse().map(([a,b])=>[a,b-0.55])];
function mapSVG(mode){
 const reg=(id,poly,fill)=>`<polygon class="region" data-r="${id}" points="${pts(poly)}" fill="${fill}" stroke="#7c5c2a" stroke-width="1"/>`;
 const cityP=(lo,la,n)=>{const[x,y]=P(lo,la);return `<circle cx="${x}" cy="${y}" r="3.5" fill="#111"/><text x="${+x+6}" y="${+y+4}" font-size="11">${n}</text>`};
 const cx=P(31.24,30.04),al=P(29.9,31.2),as=P(32.9,24.09);
 let s=`<svg viewBox="0 0 650 520" width="650"><rect width="650" height="520" fill="#bfe3ff"/>`;
 s+=`<polygon points="${pts(EGYPT)}" fill="#f3d38c" class="region" data-r="w" stroke="#7c5c2a" stroke-width="2"/>`;
 if(mode!=="climate"){s+=reg("e",EAST,"#e9b46a")+reg("s",SINAI,"#d9a36b")+reg("n",DELTA,"#86c96b")}
 s+=`<polyline class="region" data-r="n" points="${pts(NILE)}" fill="none" stroke="${mode==="climate"?"#3b82f6":"#5fb85a"}" stroke-width="${mode==="climate"?3:10}" stroke-linejoin="round"/>`;
 s+=`<polyline points="${pts(NILE)}" fill="none" stroke="#2563eb" stroke-width="2.5"/><polyline points="${pts([[31.24,30.04],[30.9,30.6],[30.4,31.45]])}" fill="none" stroke="#2563eb" stroke-width="2"/><polyline points="${pts([[31.24,30.04],[31.5,30.6],[31.8,31.5]])}" fill="none" stroke="#2563eb" stroke-width="2"/>`;
 s+=`<polyline points="${pts([[31.7,22],[32.6,23.3],[32.9,23.9]])}" fill="none" stroke="#2563eb" stroke-width="7" stroke-linecap="round"/>`;
 if(mode!=="climate"){const f=P(30.75,29.3);s+=`<circle class="region" data-r="n" cx="${f[0]}" cy="${f[1]}" r="11" fill="#86c96b" stroke="#7c5c2a"/>`;s+=`<polyline points="${pts([[30.95,29.1],[30.85,28.5]])}" fill="none" stroke="#2563eb" stroke-width="2" stroke-dasharray="3 2"/>`}
 if(mode==="climate"){s+=`<polygon points="${pts(MED)}" fill="#22c55e" opacity=".75"/>`;
  const a=P(28.5,30.5),b=P(28.5,25.5);s+=`<text x="${a[0]}" y="${+a[1]+30}" font-size="15" font-weight="bold" fill="#14532d" text-anchor="middle">${LANG==="ar"?"⬆ إقليم البحر المتوسط":"⬆ Mediterranean region"}</text><text x="${b[0]}" y="${b[1]}" font-size="18" font-weight="bold" fill="#92400e" text-anchor="middle">${LANG==="ar"?"الإقليم الصحراوي الحار":"Hot desert region"}</text>`}
 const c1=P(25,23.44),c2=P(36.4,23.44);s+=`<line x1="${c1[0]}" y1="${c1[1]}" x2="${c2[0]}" y2="${c2[1]}" stroke="#dc2626" stroke-width="2" stroke-dasharray="8 5"/><text x="${+c1[0]+4}" y="${+c1[1]-6}" font-size="12" fill="#dc2626" font-weight="bold">${LANG==="ar"?"مدار السرطان ٢٣٫٥°":"Tropic of Cancer 23.5°"}</text>`;
 s+=cityP(31.24,30.04,LANG==="ar"?"القاهرة":"Cairo")+cityP(29.9,31.2,LANG==="ar"?"الإسكندرية":"Alexandria")+cityP(32.9,24.09,LANG==="ar"?"أسوان":"Aswan");
 const lab=(lo,la,txt,o="")=>{const[x,y]=P(lo,la);return `<text x="${x}" y="${y}" font-size="14" fill="#1e3a8a" font-weight="bold" text-anchor="middle" ${o}>${txt}</text>`};
 s+=lab(29,31.75,LANG==="ar"?"البحر المتوسط":"Mediterranean Sea")+lab(36,24.8,LANG==="ar"?"البحر الأحمر":"Red Sea",`transform="rotate(-55 ${P(36,24.8).join(" ")})"`)+lab(24.7,27,LANG==="ar"?"ليبيا":"Libya",`transform="rotate(-90 ${P(24.7,27).join(" ")})" fill="#555"`)+lab(29,21.75,LANG==="ar"?"السودان":"Sudan",`fill="#555"`);
 s+=`<text x="640" y="20" text-anchor="end" font-size="16" font-weight="bold">${LANG==="ar"?"ش ⬆":"N ⬆"}</text>`;
 if(mode!=="climate"&&mode!=="regions"){DATA.places.forEach(p=>{const[x,y]=P(p.lon,p.lat);s+=`<g class="place" data-p="${p.id}"><circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="#111" stroke-width="2.5"/>${mode==="explore"?`<text x="${+x+9}" y="${+y+4}" font-size="10.5" font-weight="bold" paint-order="stroke" stroke="#fff" stroke-width="3">${t(p.n)}</text>`:""}</g>`})}
 return s+"</svg>";
}
function mapWidget(mode){
 const d=document.createElement("div");
 d.innerHTML=`<div class="mapwrap">${mapSVG(mode)}</div><div class="muted" style="font-size:.8rem;text-align:center">${UI.mapTip}</div><div class="info">${mode==="climate"?(LANG==="ar"?"إقليم البحر المتوسط: شمال مصر – حار جاف صيفًا، دافئ ممطر شتاءً. الإقليم الصحراوي الحار: معظم مصر – شديد الحرارة صيفًا، بارد شتاءً، أمطار نادرة وسيول.":"Mediterranean region: north Egypt – hot dry summer, warm rainy winter. Hot desert region: most of Egypt – very hot summer, cold winter, rare rain, flash floods."):UI.tapPlace}</div>`;
 const info=d.querySelector(".info");
 d.onclick=e=>{const p=e.target.closest("[data-p]"),r=e.target.closest("[data-r]");
  if(p){const x=DATA.places.find(q=>q.id===p.dataset.p);info.innerHTML=`📍 <b>${t(x.n)}</b> – ${t(DATA.regions[x.r].n)}<br>${t(x.d)}`+enx(`${x.n.en} (${DATA.regions[x.r].n.en}) – ${x.d.en}`);say(t(x.n)+". "+t(x.d));return}
  if(r&&mode!=="climate"){const x=DATA.regions[r.dataset.r];info.innerHTML=`🟫 <b>${t(x.n)}</b><br>${t(x.d)}`+enx(`${x.n.en} – ${x.d.en}`);say(t(x.n)+". "+t(x.d))}};
 return d;
}
VIEWS.map=m=>{
 if(DATA.images){m.innerHTML="";Object.keys(DATA.hunts||{}).forEach(k=>m.append(huntCard(k)));Object.keys(DATA.images).filter(k=>k!=="blank").forEach(k=>m.append(imgCard(k)));return}
 m.innerHTML=`<div class="tabs2"><button class="btn on" data-m="explore">${UI.mapExplore}</button><button class="btn" data-m="hunt">${UI.mapHunt}</button><button class="btn" data-m="rhunt">${UI.mapRegions}</button></div><div class="card widget" id="mapBox"></div>`;
 const box=$("#mapBox");
 const set=mode=>{m.querySelectorAll("[data-m]").forEach(b=>b.classList.toggle("on",b.dataset.m===mode));box.innerHTML="";
  if(mode==="explore"){box.append(mapWidget("explore"));return}
  // hunt games
  let round=0,score=0,pool=mode==="hunt"?shuffle(DATA.places).slice(0,10):shuffle(Object.keys(DATA.regions).concat(Object.keys(DATA.regions)));let tgt,tries=0;
  box.innerHTML=`<div class="row"><b id="hq"></b><span class="pill" style="background:#fde68a">🎯 <span id="hs">0</span>/${pool.length}</span></div><div class="mapwrap">${mapSVG(mode==="hunt"?"hunt":"regions")}</div><div class="info" id="hi"></div>`;
  const ask=()=>{if(round>=pool.length){box.querySelector("#hq").innerHTML=UI.won;box.querySelector("#hi").innerHTML=`<div class="result">${UI.score}: ${score}/${pool.length}</div><button class="btn" id="again">${UI.playAgain}</button>`;box.querySelector("#again").onclick=()=>set(mode);if(score>=pool.length*.8)confetti();return}
   tgt=pool[round];tries=0;const name=mode==="hunt"?t(tgt.n):t(DATA.regions[tgt].n);box.querySelector("#hq").innerHTML=(mode==="hunt"?UI.huntQ:UI.regionQ)+" "+esc(name)+eno(mode==="hunt"?tgt.n:DATA.regions[tgt].n);say(name)};
  box.onclick=e=>{if(round>=pool.length)return;const p=e.target.closest("[data-p]"),r=e.target.closest("[data-r]");
   const ok=mode==="hunt"?(p&&p.dataset.p===tgt.id):(r&&!p&&r.dataset.r===tgt);
   if(!p&&mode==="hunt")return;if(!r&&mode!=="hunt")return;
   if(ok){if(tries===0){score++;star()}beep(true);box.querySelector("#hs").textContent=score;box.querySelector("#hi").innerHTML=`✔ <b>${mode==="hunt"?t(tgt.n):t(DATA.regions[tgt].n)}</b> – ${mode==="hunt"?t(tgt.d):t(DATA.regions[tgt].d)}`;round++;setTimeout(ask,1100)}
   else{tries++;beep(false);if(mode==="hunt"){const c=box.querySelector(`[data-p="${tgt.id}"] circle`);if(tries>=2){c.setAttribute("fill","#facc15");c.classList.add("flash")}}toast(UI.wrong)}};
  ask()};
 m.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>set(b.dataset.m));set("explore");
};

// ---------- games ----------
VIEWS.games=m=>{
 m.innerHTML=`<div class="tabs2"><button class="btn on" data-g="match">${UI.matchTitle}</button><button class="btn" data-g="tf">${UI.tfTitle}</button>${DATA.sort?`<button class="btn" data-g="sort">${t(DATA.sort.title)}</button>`:`<button class="btn" data-g="time">${UI.timeTitle}</button>`}</div><div id="gBox"></div>`;
 const set=g=>{m.querySelectorAll("[data-g]").forEach(b=>b.classList.toggle("on",b.dataset.g===g));const box=$("#gBox");box.innerHTML="";({match:matchGame,tf:tfGame,time:timeGame,sort:sortGame})[g](box)};
 m.querySelectorAll("[data-g]").forEach(b=>b.onclick=()=>set(b.dataset.g));set("match");
};
function matchGame(box){
 const ps=shuffle(DATA.pairs).slice(0,6);let left=null,done=0,miss=0;
 const L=shuffle(ps.map((p,i)=>({i,s:t(p[0])}))),R=shuffle(ps.map((p,i)=>({i,s:t(p[1])})));
 box.innerHTML=`<div class="card"><h3>${UI.matchTitle}</h3><div class="pairs"><div class="opts" id="ml">${L.map(x=>`<button class="tile" data-i="${x.i}">${esc(x.s)}${eno(ps[x.i][0])}</button>`).join("")}</div><div class="opts" id="mr">${R.map(x=>`<button class="tile" data-i="${x.i}">${esc(x.s)}${eno(ps[x.i][1])}</button>`).join("")}</div></div><div class="info" id="mi">👈 👉</div></div>`;
 box.querySelector("#ml").onclick=e=>{const b=e.target.closest(".tile");if(!b)return;box.querySelectorAll("#ml .tile").forEach(x=>x.classList.remove("sel"));b.classList.add("sel");left=b};
 box.querySelector("#mr").onclick=e=>{const b=e.target.closest(".tile");if(!b||!left)return;
  if(b.dataset.i===left.dataset.i){beep(true);star();b.classList.add("gone");left.classList.add("gone");left=null;if(++done===ps.length){box.querySelector("#mi").innerHTML=`<div class="result">${UI.won} ${miss===0?"⭐⭐⭐":miss<3?"⭐⭐":"⭐"}</div><button class="btn" id="ma">${UI.playAgain}</button>`;confetti();box.querySelector("#ma").onclick=()=>matchGame(box)}}
  else{miss++;beep(false);b.classList.add("wrong");setTimeout(()=>b.classList.remove("wrong"),400)}};
}
function tfGame(box){
 const qs=shuffle(DATA.tf).slice(0,10);let i=0,score=0,timer;
 const show=()=>{clearInterval(timer);if(i>=qs.length){box.innerHTML=`<div class="card result">${UI.score}: ${score}/${qs.length}<div class="stars">${score>=9?"⭐⭐⭐":score>=6?"⭐⭐":"⭐"}</div><button class="btn" id="ta">${UI.playAgain}</button></div>`;if(score>=8)confetti();box.querySelector("#ta").onclick=()=>tfGame(box);return}
  const q=qs[i];let left=100;
  box.innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><b>${i+1}/${qs.length}</b><span>⭐ ${score}</span></div><div class="timer"><i id="tb" style="width:100%"></i></div><p class="q">${esc(t(q.s))}</p>${enx(q.s)}<div class="row"><button class="btn green" data-v="1">${UI.T}</button><button class="btn red" data-v="0">${UI.F}</button></div><div class="info" id="tfi"></div></div>`;
  timer=setInterval(()=>{left-=1;const b=box.querySelector("#tb");if(b)b.style.width=left+"%";if(left<=0){answer(null)}},150);
  const answer=v=>{clearInterval(timer);const ok=v!==null&&(v===q.v);if(ok){score++;star()}beep(ok);
   box.querySelectorAll("[data-v]").forEach(b=>b.disabled=true);
   box.querySelector("#tfi").innerHTML=`${ok?"✔ "+UI.correct:"✘ "+(v===null?"⏰":"")+" "+UI.right+" <b>"+(q.v?UI.T:UI.F)+"</b>"}${q.fix?"<br>💡 "+esc(t(q.fix))+enx(q.fix):""}<br><button class="btn" id="tn">${UI.next}</button>`;
   box.querySelector("#tn").onclick=()=>{i++;show()}};
  box.querySelectorAll("[data-v]").forEach(b=>b.onclick=()=>answer(b.dataset.v==="1"))};
 show();
}
function timeGame(box){
 let n=0,score=0;
 const ask=()=>{if(n>=8){box.innerHTML=`<div class="card result">${UI.score}: ${score}/8 ${score>=7?"⭐⭐⭐":score>=5?"⭐⭐":"⭐"}<br><button class="btn" id="tga">${UI.playAgain}</button></div>`;if(score>=7)confetti();box.querySelector("#tga").onclick=()=>timeGame(box);return}
  const lon=shuffle([15,30,45,60,90,-15,-30,-45,120])[0],h=6+(Math.random()*10|0),ans=h+lon/15;
  const opts=shuffle([ans,ans+(lon>0?-2*lon/15:2*Math.abs(lon)/15),ans+1,ans-1].filter((v,i,a)=>a.indexOf(v)===i)).slice(0,3);if(!opts.includes(ans))opts[0]=ans;
  box.innerHTML=`<div class="card"><b>${n+1}/8</b><p class="q">🕰️ ${UI.timeQ} <b>${fmt(h,0)}</b>. ${UI.whatTime} <b>${Math.abs(lon)}° ${lon>0?UI.east:UI.west}</b>?</p><div class="opts">${shuffle(opts).map(v=>`<button class="opt" data-v="${v}">${fmt(v,0)}</button>`).join("")}</div><div class="info" id="tgi">💡 15° = 1 ${UI.hours}</div></div>`;
  box.querySelectorAll(".opt").forEach(b=>b.onclick=()=>{const ok=+b.dataset.v===ans;b.classList.add(ok?"ok":"no");beep(ok);if(ok){score++;star()}
   box.querySelectorAll(".opt").forEach(x=>{x.disabled=true;if(+x.dataset.v===ans)x.classList.add("ok")});
   box.querySelector("#tgi").innerHTML=`${Math.abs(lon)} ÷ 15 = ${Math.abs(lon/15)} ${ARR} ${lon>0?UI.ahead:UI.behind} ${ARR} <b>${fmt(ans,0)}</b><br><button class="btn" id="tgn">${UI.next}</button>`;
   box.querySelector("#tgn").onclick=()=>{n++;ask()}})};
 ask();
}

// ---------- school questions ----------
let onlyMissed=false;
function sqHTML(si,qi){const q=DATA.school[si].qs[qi],k=si+"."+qi,st=S.school[k];if(onlyMissed&&st==="ok")return"";
 return `<div class="sq" data-k="${k}"><div class="q">${q.m&&MODE!=="lessons"?`<span class="tag">${q.m}</span>`:""}${st==="ok"?'<span class="done-ok">✔ </span>':st==="no"?'<span class="done-no">↻ </span>':""}${esc(t(q.q))}</div>${enx(q.q)}
  <div class="row"><button class="btn ghost shw">${UI.show}</button></div>
  <div class="ans">${LANG==="en"?`💬 ${esc(q.ae)}<br>${UI.examWords}<br>`:""}${exHTML(q.a)} <button class="say" title="read">🔊</button>${HY?enx(q.ae,"💬 "):""}${q.note?`<div class="note">⚠️ ${esc(t(q.note))}${HY?"<br><span dir=ltr>"+esc(q.note.en)+"</span>":""}</div>`:""}
  <div class="row"><button class="btn green mk" data-v="ok">${UI.got}</button><button class="btn red mk" data-v="no">${UI.again}</button></div></div></div>`}
function bindSQ(m){m.querySelectorAll(".sq").forEach(el=>{const k=el.dataset.k,[si,qi]=k.split("."),q=DATA.school[si].qs[qi];
  el.querySelector(".shw").onclick=()=>el.querySelector(".ans").classList.add("show");
  el.querySelector(".say").onclick=()=>say(q.a,"ar");
  el.querySelectorAll(".mk").forEach(b=>b.onclick=()=>{const was=S.school[k];S.school[k]=b.dataset.v;if(b.dataset.v==="ok"&&was!=="ok"){star();beep(true)}else if(b.dataset.v==="no")beep(false);save();
   const mark=el.querySelector(".q .done-ok,.q .done-no");if(mark)mark.remove();el.querySelector(".q").insertAdjacentHTML("afterbegin",b.dataset.v==="ok"?'<span class="done-ok">✔ </span>':'<span class="done-no">↻ </span>');
   if(b.dataset.v==="ok"&&allSchool.every(x=>S.school[x]==="ok")){confetti();toast(UI.won)}})})}
const srcTag=sh=>sh.src==="authored"?` <span class="srcbook">✍️ ${HY?"الإجابات من كتابتنا · answers written by us":LANG==="ar"?"الإجابات من كتابتنا":"answers written by us"}</span>`:sh.src==="book"?` <span class="srcbook">📕 ${HY?"من تدريبات الكتاب · from the book's exercises":LANG==="ar"?"من تدريبات الكتاب":"from the book's exercises"}</span>`:"";
VIEWS.school=m=>{
 const ok=allSchool.filter(k=>S.school[k]==="ok").length;
 m.innerHTML=`<div class="card"><h2>📝 ${UI.sheet}</h2><p>${LANG==="ar"?"اقرأ السؤال، فكّر وقل الإجابة بصوت عالٍ، ثم اضغط «أظهر الإجابة».":"Read the question, say your answer out loud, then tap “Show answer”. The Arabic answer is what you write in the test."}</p>${enx("Read the question, say your answer out loud, then tap Show answer. Write the Arabic answer in the test.")}
 <div class="bar"><i style="width:${ok/allSchool.length*100}%"></i></div><small>${ok}/${allSchool.length}</small>
 <div class="row" style="margin-top:8px"><button class="btn ${onlyMissed?"":"ghost"}" id="om">${onlyMissed?UI.all:UI.onlyMissed}</button></div></div>
 ${DATA.lessons.map(L=>`<h2 style="color:${L.color}">${L.icon} ${t(L.title)}</h2>`+DATA.school.map((sh,si)=>sh.lesson!==L.id?"":`<details class="card sheet" ${si===0?"open":""}><summary>${t(sh.title)}${srcTag(sh)}${eno(sh.title)}</summary>${sh.qs.map((q,qi)=>sqHTML(si,qi)).join("")}</details>`).join("")).join("")}`;
 $("#om").onclick=()=>{onlyMissed=!onlyMissed;go("school")};bindSQ(m);
};
// ---------- lesson-by-lesson: explanation then assessment ----------
function lessonView(i){return m=>{const L=DATA.lessons[i];
 m.innerHTML=`<div class="phase">📖 ${HY?"الشرح · Explanation":LANG==="ar"?"الشرح":"Explanation"}</div><div id="lx"></div>
 <div class="phase">📝 ${HY?"الأداء الصفي والواجب · Classwork & homework":LANG==="ar"?"الأداء الصفي والواجب":"Classwork & homework"}</div><div id="cw"></div>
 <div class="phase">🏁 ${HY?"التقييم الأسبوعي – ٣ نماذج · Weekly test – 3 models":LANG==="ar"?"التقييم الأسبوعي – ٣ نماذج":"Weekly test – 3 models"}</div><div id="wk"></div>
 <div class="card" style="text-align:center">${i<DATA.lessons.length-1?`<button class="btn" id="nx">${HY?"الدرس التالي · Next lesson":"➜"}</button>`:`<button class="btn" id="nx">🏆 ${UI.quiz}</button>`}</div>`;
 renderLesson(m.querySelector("#lx"),L);
 const cw=m.querySelector("#cw"),wk=m.querySelector("#wk");
 DATA.school.forEach((sh,si)=>{if(sh.lesson!==L.id)return;const hasM=sh.qs.some(q=>q.m);
  if(!hasM){cw.insertAdjacentHTML("beforeend",`<details class="card sheet" open><summary>${t(sh.title)}${srcTag(sh)}${eno(sh.title)}</summary>${sh.qs.map((q,qi)=>sqHTML(si,qi)).join("")}</details>`);return}
  const groups={};sh.qs.forEach((q,qi)=>{(groups[q.m]=groups[q.m]||[]).push(qi)});
  wk.insertAdjacentHTML("beforeend",`<h3 style="margin-top:14px">${t(sh.title)}${srcTag(sh)}${eno(sh.title)}</h3><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(290px,1fr))">${Object.entries(groups).map(([mm,qis])=>`<div class="card model"><h3>🧾 ${HY?"نموذج "+mm.split("/")[0].trim()+" · Model "+mm.split("/")[1].trim():LANG==="ar"?"نموذج "+mm.split("/")[0]:"Model "+mm.split("/")[1]}</h3>${qis.map(qi=>sqHTML(si,qi)).join("")}</div>`).join("")}</div>`)});
 bindSQ(m);m.querySelector("#nx").onclick=()=>go(i<DATA.lessons.length-1?DATA.lessons[i+1].id:"quiz");
}}
if(MODE==="lessons")DATA.lessons.forEach((L,i)=>VIEWS[L.id]=lessonView(i));
if(MODE==="one"){const L=DATA.lessons[ONE];
 const nxt=(m,to,label)=>{m.insertAdjacentHTML("beforeend",`<div class="card" style="text-align:center"><button class="btn" id="nx">${label}</button></div>`);m.querySelector("#nx").onclick=()=>go(to)};
 VIEWS.exp=m=>{m.innerHTML='<div id="lx"></div>';renderLesson(m.querySelector("#lx"),L);nxt(m,"cw",UI.cw)};
 VIEWS.cw=m=>{m.innerHTML=`<div class="card" style="border-color:${L.color}"><h2>${L.icon} ${t(L.title)}</h2>${enx(L.title)}</div>`;DATA.school.forEach((sh,si)=>{if(sh.lesson!==L.id||sh.qs.some(q=>q.m))return;m.insertAdjacentHTML("beforeend",`<details class="card sheet" open><summary>${t(sh.title)}${srcTag(sh)}${eno(sh.title)}</summary>${sh.qs.map((q,qi)=>sqHTML(si,qi)).join("")}</details>`)});bindSQ(m);nxt(m,"wk",UI.wk)};
 VIEWS.wk=m=>{m.innerHTML=`<div class="card" style="border-color:${L.color}"><h2>${L.icon} ${t(L.title)}</h2>${enx(L.title)}</div>`;DATA.school.forEach((sh,si)=>{if(sh.lesson!==L.id||!sh.qs.some(q=>q.m))return;const groups={};sh.qs.forEach((q,qi)=>{(groups[q.m]=groups[q.m]||[]).push(qi)});
  m.insertAdjacentHTML("beforeend",`<h3 style="margin-top:14px">${t(sh.title)}${srcTag(sh)}${eno(sh.title)}</h3><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(290px,1fr))">${Object.entries(groups).map(([mm,qis])=>`<div class="card model"><h3>🧾 ${HY?"نموذج "+mm.split("/")[0].trim()+" · Model "+mm.split("/")[1].trim():LANG==="ar"?"نموذج "+mm.split("/")[0]:"Model "+mm.split("/")[1]}</h3>${qis.map(qi=>sqHTML(si,qi)).join("")}</div>`).join("")}</div>`)});bindSQ(m);nxt(m,"quiz",UI.quiz)};
}

// ---------- flashcards ----------
VIEWS.cards=m=>{
 const cards=DATA.lessons.flatMap(L=>L.facts.map(f=>({L,f})));
 m.innerHTML=`<div class="card"><h2>🃏 ${UI.cards.replace(/^\S+\s/,"")}</h2><p class="muted">${UI.flipHint}</p><button class="btn ghost" id="shf">🔀</button></div><div class="grid" id="cg"></div>`;
 const draw=list=>{$("#cg").innerHTML=list.map(({L,f})=>`<div class="flip"><div class="in"><div class="fa" style="background:linear-gradient(135deg,${L.color}33,#fde68a)">${L.icon} ${esc(t(f.h))}${eno(f.h)}</div><div class="fb">${f.ex?exHTML(f.ex):esc(t(f.t))}${HY?`<br><small dir="ltr">${esc(f.h.en)}</small>`:""}</div></div></div>`).join("");
  m.querySelectorAll(".flip").forEach(c=>c.onclick=()=>c.classList.toggle("on"))};
 draw(cards);$("#shf").onclick=()=>draw(shuffle(cards));
};

// ---------- final quiz ----------
VIEWS.quiz=m=>{
 m.innerHTML=`<div class="card" style="text-align:center"><div class="big-emoji">🏆</div><p>${UI.quizIntro}</p><p>${LANG==="ar"?"أفضل نتيجة":"Best score"}: <b>${S.best||0}/${Math.min(15,DATA.mcq.length)}</b></p><button class="btn" id="qs">${UI.start}</button></div>`;
 $("#qs").onclick=()=>runQuiz(m);
};
function runQuiz(m){
 const QN=Math.min(15,DATA.mcq.length),qs=shuffle(DATA.mcq).slice(0,QN);let i=0,score=0;
 const show=()=>{if(i>=qs.length){if(score>(S.best||0)){S.best=score;save()}const f=score/QN,st=f>=.9?"⭐⭐⭐":f>=.7?"⭐⭐":f>=.45?"⭐":"💪";
   m.innerHTML=`<div class="card result"><div class="stars">${st}</div>${UI.score}: ${score}/${QN}<p>${score/QN>=.7?UI.won:(LANG==="ar"?"راجع قسم «تعلّم» وحاول مرة أخرى!":"Look at Learn again and have another go!")}</p><button class="btn" id="qa">${UI.playAgain}</button></div>`;if(score/QN>=.7)confetti();$("#qa").onclick=()=>runQuiz(m);return}
  const q=qs[i],order=shuffle(q.o.map((o,k)=>k));
  m.innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><b>${i+1}/${QN}</b><span>⭐ ${score}</span></div><div class="bar"><i style="width:${i/QN*100}%"></i></div><p class="q">${esc(t(q.q))} <button class="say">🔊</button></p>${enx(q.q)}<div class="opts">${order.map(k=>`<button class="opt" data-k="${k}">${esc(t(q.o[k]))}${eno(q.o[k])}</button>`).join("")}</div><div id="qn"></div></div>`;
  m.querySelector(".say").onclick=()=>say(t(q.q));
  m.querySelectorAll(".opt").forEach(b=>b.onclick=()=>{const ok=+b.dataset.k===q.ans;if(ok){score++;star()}beep(ok);
   m.querySelectorAll(".opt").forEach(x=>{x.disabled=true;if(+x.dataset.k===q.ans)x.classList.add("ok")});if(!ok)b.classList.add("no");
   m.querySelector("#qn").innerHTML=`${LANG==="en"?`<div class="exam">${UI.examWords} ${exHTML(q.q.ar+" "+q.o[q.ans].ar)}</div>`:""}<button class="btn" style="margin-top:8px">${UI.next}</button>`;
   m.querySelector("#qn .btn").onclick=()=>{i++;show()}})};
 show();
}

// ---------- parents ----------
VIEWS.parent=m=>{
 if(DATA.meta&&DATA.meta.parentIntro){const M=DATA.meta,L2=(a,e)=>HY?a+" · "+e:LANG==="ar"?a:e;
  m.innerHTML=`<div class="card"><h2>👪 ${L2("المنهج والمصادر","Scope and sources")}</h2><p>${esc(t(M.parentIntro))}</p>${enx(M.parentIntro)}<p><b>${esc(t(M.verdict))}</b></p>${enx(M.verdict)}
  <table><tr><th>${L2("الموضوع","Topic")}</th><th>${L2("المصدر","Source")}</th></tr>${DATA.coverage.map(c=>`<tr><td>${esc(t(c.t))}${eno(c.t)}</td><td>${c.key?"✅ "+L2("من المدرسة / المعلم","school / teacher"):"📕 "+L2("كتبناه من الكتاب","written by us from the book")}</td></tr>`).join("")}</table></div>
  <div class="card"><h3>⚠️ ${L2("ملاحظات","Notes")}</h3><ul>${M.notes.map(n=>`<li>${esc(t(n))}${enx(n)}</li>`).join("")}</ul></div>`;return}
 m.innerHTML=`<div class="card"><h2>👪 ${UI.cover}</h2>
 <p>${LANG==="ar"?"قائمة المدرسة لامتحان أكتوبر (الدراسات الاجتماعية): «من الأول حتى مناخ مصر» = الوحدة الأولى، الدروس ١–٣ (كتاب الوزارة ص ٨–٢٩). موعد الامتحان: الخميس ٢٢/١٠/٢٠٢٦ (الحصة الثانية).":"School's October list for Social Studies: “from the first lesson up to Egypt's climate” = Unit 1, Lessons 1–3 (Ministry book pp. 8–29). Test: Thursday 22/10/2026, 2nd lesson."}</p>
 <p><b>${LANG==="ar"?"النتيجة: نعم، ورقة الإجابة تغطي الدروس الثلاثة كلها (أداء صفي + واجب + تقييمات أسبوعية أ/ب/ج). لكن الكتاب فيه بعض النقاط غير الموجودة في الورقة، وأضفناها في الصفحة:":"Verdict: yes, the answer sheet covers all three lessons (classwork, homework and weekly tests A/B/C). The book has a few points the sheet never asks, and this page adds them:"}</b></p>
 <table><tr><th>${LANG==="ar"?"الموضوع":"Topic"}</th><th>${LANG==="ar"?"الحالة":"Status"}</th></tr>
 ${DATA.coverage.map(c=>`<tr><td>${esc(t(c.t))}</td><td>${c.key===true?"✅ "+UI.inKey:c.key===false?"📕 "+UI.notKey:"⛔ "+UI.outScope}</td></tr>`).join("")}</table></div>
 <div class="card"><h3>⚠️ ${LANG==="ar"?"ملاحظات على ورقة الإجابة":"Notes on the answer sheet"}</h3><ul>
 <li>${LANG==="ar"?"ص٨ (الصحراء الشرقية): إجابة السؤال (ب) مكتوبة «يصبح غير مأهول بالسكان» وهي خطأ نسخ؛ الكتاب ص١٩: جبال البحر الأحمر تكونت بفعل الانكسارات.":"p.8 (Eastern Desert): item (b) answer reads “becomes uninhabited” – a copy slip. The book (p.19) says the Red Sea Mountains were formed by faults."}</li>
 <li>${LANG==="ar"?"ص١٤ نموذج (ب) س٤ «لو كانت كل الأراضي سهلية»: ورقة مدرسية أخرى كتبت إجابة مختلفة (زيادة الإنتاج الزراعي). استخدمنا فكرة الكتاب: مظاهر السطح تؤثر في المناخ.":"p.14 model B Q4 “if all land were flat”: another school sheet gave a different answer (more farming). We use the book's idea: landforms affect climate."}</li>
 <li>${LANG==="ar"?"الإجابات العربية منقولة من ورقة Toddle كما هي تقريبًا لأن الامتحان باللغة العربية.":"Arabic answers are copied almost word-for-word from the Toddle sheet because the test is written in Arabic."}</li>
 <li>${LANG==="ar"?"الخريطة مبسطة للتوضيح فقط.":"The map is a simplified sketch for learning only."}</li></ul></div>
 <div class="card"><button class="btn blue" onclick="print()">🖨️ ${LANG==="ar"?"طباعة":"Print"}</button></div>`;
};

save();go(TABS[0]);

/* Read-aloud */
(function(){
 if(!("speechSynthesis" in window))return;
 // Google speech refuses requests that carry a page referrer
 if(!document.querySelector('meta[name=referrer]')){const m=document.createElement("meta");m.name="referrer";m.content="no-referrer";document.head.appendChild(m)}
 const AR=/[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;
 let rate=0.9,on=false,cur=null;
 const speeds=[0.75,0.9,1.1];
 const voices=()=>speechSynthesis.getVoices();
 const pick=l=>{const v=voices();return l==="ar"?(v.find(x=>/^ar[-_]EG/i.test(x.lang))||v.find(x=>/^ar/i.test(x.lang))):(v.find(x=>/^en[-_]GB/i.test(x.lang))||v.find(x=>/^en/i.test(x.lang)))};
 // split mixed text into Arabic / non-Arabic runs so each is read by the right voice
 function runs(text){const out=[];let buf="",lang=null;
  for(const w of text.replace(/\s+/g," ").trim().split(/(\s+)/)){const l=AR.test(w)?"ar":(/[A-Za-z]/.test(w)?"en":null);
   if(l&&lang&&l!==lang){out.push([lang,buf]);buf="";}if(l)lang=l;buf+=w}
  if(buf.trim())out.push([lang||(AR.test(buf)?"ar":"en"),buf]);return out}
 let queue=[],audio=null,gen=0;
 function chunks(t,n){const out=[];let c="";for(const w of t.split(" ")){if((c+" "+w).length>n&&c){out.push(c);c=w}else c=c?c+" "+w:w}if(c)out.push(c);return out}
 function done(){if(cur)cur.classList.remove("ra-reading");document.getElementById("ra-stop").style.display="none"}
 function next(g){if(g!==gen)return;const it=queue.shift();if(!it)return done();
  const v=pick(it.l);
  if(it.l==="ar"&&!v){ // no Arabic voice on this device (e.g. Chrome on Linux): use Google Translate speech
   audio=new Audio("https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ar&ttsspeed="+(rate<0.8?0.5:1)+"&q="+encodeURIComponent(it.t));
   audio.playbackRate=rate>1?1.1:1;audio.onended=audio.onerror=()=>next(g);audio.play().catch(()=>next(g));return}
  const u=new SpeechSynthesisUtterance(it.t);u.lang=it.l==="ar"?"ar-EG":"en-GB";if(v)u.voice=v;u.rate=rate;u.onend=u.onerror=()=>next(g);speechSynthesis.speak(u)}
 function stop(){gen++;queue=[];speechSynthesis.cancel();if(audio){audio.pause();audio=null}done()}
 function speak(text,el){stop();cur=el||null;if(cur)cur.classList.add("ra-reading");
  const parts=runs(String(text).replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}️‍]/gu,""));if(!parts.length)return;
  document.getElementById("ra-stop").style.display="inline-block";
  parts.forEach(([l,t])=>chunks(t.trim(),l==="ar"&&!pick("ar")?180:600).forEach(c=>queue.push({l,t:c})));next(gen)}
 window.RA={speak};
 const SEL="h1,h2,h3,h4,p,li,td,th,summary,label,.q,.opt,.tile,.info,.ans,.exam,.en,.fact>div,.note,.fa,.fb,.result,.say-text,button,div";
 document.addEventListener("click",e=>{if(!on)return;const bar=e.target.closest("#ra-bar");if(bar)return;
  let el=e.target.closest(SEL);while(el&&el.tagName==="DIV"&&el.children.length>6)el=null;
  if(!el)el=e.target;const txt=(el.innerText||el.textContent||"").trim();if(!txt)return;
  e.preventDefault();e.stopPropagation();speak(txt.slice(0,1200),el)},true);
 document.getElementById("ra-toggle").onclick=()=>{on=!on;document.body.classList.toggle("ra-on",on);if(!on){stop()}else speak(document.documentElement.lang==="en"?"Tap any words to hear them. Tap the green button again to stop.":"اضغط على أي كلام لتسمعه")};
 document.getElementById("ra-stop").onclick=stop;
 document.getElementById("ra-speed").onclick=e=>{rate=speeds[(speeds.indexOf(rate)+1)%speeds.length];e.target.textContent=(rate===0.75?"🐢 ":rate===1.1?"🐇 ":"")+rate+"×"};
 speechSynthesis.getVoices();speechSynthesis.onvoiceschanged=()=>{};
})();
