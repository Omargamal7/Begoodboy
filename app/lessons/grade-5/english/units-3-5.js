/* Grade 5 · Primary 5 English O-Level · Term 1 · November Revision Scope.
   Verified scope from MLS November 2026 notice & grade-5/english/assessments/2026-12-01-english-ol-revision.html:
   Unit 3 (Lessons 4–5 only) + Unit 4 (My Community) + Unit 5 (Our World, Our Resources),
   sourced strictly from ol-english-language-grade-5-t1.pdf and ol-english-grade-5-t1-assmt.pdf. */
(function () {
  "use strict";
  var tf = Q.tf, mcq = Q.mcq;

  /* ---------------- English O-Level · Unit 3 (L4–5) & Units 4–5 ---------------- */
  grade5({
    id: "grade5-english-ol-u3-u5",
    order: 35,
    subject: "English O-Level",
    dir: "ltr",
    where: "Term 1 · Unit 3 (L4–5) & Units 4–5",
    title: "English O-Level Revision (Unit 3 L4–5 & Units 4–5)",
    notes: [
      "Matches the exact MLS November scope: Unit 3 Lessons 4–5 and all of Units 4–5 (Main Book & Assessment Book).",
      "Every check question links to its matching fact card so a wrong answer re-opens the exact rule before re-asking."
    ],
    facts: [
      {
        id: "u3_story_collage",
        term: "Unit 3 (L4–5) · Story climax & weather collage",
        icon: "book",
        lines: [
          "In a story, the **climax** is the **most exciting part** of the plot (different from the problem, which is what goes wrong).",
          "In Lily's story (p. 52), Lily worries that **her flowers might lose their sunshine** when she sees clouds floating upside down.",
          "To make the **weather collage** (p. 54), the **first** step is to **find and cut out weather photos**, before arranging and gluing them."
        ],
        pick: {
          prompt: "In a story, what is the climax?",
          answer: 1,
          right: "The **most exciting part** of the plot.",
          options: [
            { label: "The title", icon: "book" },
            { label: "The most exciting part", icon: "book" },
            { label: "The list of characters", icon: "book" }
          ]
        }
      },
      {
        id: "u4_places_trigraphs",
        term: "Unit 4 · Community places & trigraphs",
        icon: "blocks",
        lines: [
          "A **bakery** makes or sells baked goods like **bread and cakes** (p. 62).",
          "A **theme park** is a place where you can **go on rides** (p. 62).",
          "A **trigraph** is **three letters** that work together for **one sound** (p. 69).",
          "The trigraph **dge** completes **bri___** to make **bridge** (p. 69)."
        ],
        pick: {
          prompt: "Which three letters complete 'bri___' to make 'bridge'?",
          answer: 2,
          right: "The trigraph **dge**.",
          options: [
            { label: "tch", icon: "blocks" },
            { label: "igh", icon: "blocks" },
            { label: "dge", icon: "blocks" }
          ]
        }
      },
      {
        id: "u4_prep",
        term: "Unit 4 · Prepositions of time (at / on / in)",
        icon: "list",
        lines: [
          "Use **at** before an exact **clock time** (e.g., **at** 6 p.m., **at** 10 p.m.) (p. 67; Assessment Book p. 37).",
          "Use **on** before a **day or date** (e.g., **on** Friday) (p. 67).",
          "Use **in** before a **month, season, or year** (e.g., **in** December) (p. 67)."
        ],
        pick: {
          prompt: "We meet ___ 6 p.m. ___ Friday.",
          answer: 1,
          right: "**at** 6 p.m. **on** Friday.",
          options: [
            { label: "on / at", icon: "list" },
            { label: "at / on", icon: "list" },
            { label: "in / on", icon: "list" }
          ]
        }
      },
      {
        id: "u4_capital",
        term: "Unit 4 · The New Administrative Capital",
        icon: "book",
        lines: [
          "According to the reading (p. 70), the **New Administrative Capital** is **45 km east of Cairo**.",
          "One reason Egypt built the new city is **to help reduce crowding in Cairo** (p. 70)."
        ],
        pick: {
          prompt: "Where is the New Administrative Capital located?",
          answer: 0,
          right: "**45 km east of Cairo**.",
          options: [
            { label: "East of Cairo", icon: "book" },
            { label: "West of Cairo", icon: "book" },
            { label: "South of Aswan", icon: "book" }
          ]
        }
      },
      {
        id: "u5_resources",
        term: "Unit 5 · Natural resources (The Nile & Copper)",
        icon: "blocks",
        lines: [
          "In the dialogue (p. 79), the **Nile River** is the important water resource that provides water for **drinking and farming**.",
          "In the Assessment Book (p. 53), **copper** helps carry **electricity** through wires."
        ],
        pick: {
          prompt: "What does copper help carry through wires?",
          answer: 2,
          right: "**Electricity**.",
          options: [
            { label: "Rain", icon: "blocks" },
            { label: "Soil", icon: "blocks" },
            { label: "Electricity", icon: "blocks" }
          ]
        }
      },
      {
        id: "u5_comp",
        term: "Unit 5 · Comparative adjectives",
        icon: "list",
        lines: [
          "To compare **two things**, use a comparative adjective followed by **than** (p. 83).",
          "Many short adjectives add **-er + than**: cold → **Winter is colder than summer.**",
          "Longer adjectives use **more + adjective + than**: valuable → **Diamond is more valuable than gold.**",
          "Irregular adjectives must be learned separately: good → **better** (not *gooder* or *more good*)."
        ],
        pick: {
          prompt: "Choose the correct comparative of 'good'.",
          answer: 1,
          right: "**better**.",
          options: [
            { label: "gooder", icon: "list" },
            { label: "better", icon: "list" },
            { label: "more good", icon: "list" }
          ]
        }
      },
      {
        id: "u5_reading",
        term: "Unit 5 · Little Digger, 'I Am Water' & 'My Gold'",
        icon: "book",
        lines: [
          "In the Little Digger story (p. 84), the little digger freed the ship by **clearing the thick mud and making a path**.",
          "In **'I Am Water'** (p. 87), the speaker using **'I'** is **Water**, describing the places and forms in which water appears.",
          "In the **'My Gold'** poster activity (p. 89), 'gold' represents what matters to you — you can choose **people who are valuable to you**."
        ],
        pick: {
          prompt: "Who is speaking in 'I Am Water'?",
          answer: 1,
          right: "**Water**.",
          options: [
            { label: "A miner", icon: "book" },
            { label: "Water", icon: "book" },
            { label: "The ship", icon: "book" }
          ]
        }
      }
    ],
    activities: [
      {
        type: "sort",
        kind: "Match",
        title: "Match each Unit 3–5 keyword to its book fact",
        hint: "Read the clue in the box again, then pick the matching card.",
        done: "You matched all six verified facts across Units 3, 4, and 5.",
        boxes: [
          { id: "climax", label: "The most exciting part of a story's plot" },
          { id: "bakery", label: "Place that makes or sells bread and cakes" },
          { id: "themepark", label: "Place where you can go on rides" },
          { id: "dge", label: "Trigraph at the end of 'bridge'" },
          { id: "nile", label: "Provides water for drinking and farming" },
          { id: "copper", label: "Helps carry electricity through wires" }
        ],
        cards: [
          { label: "Climax", box: "climax" },
          { label: "Bakery", box: "bakery" },
          { label: "Theme park", box: "themepark" },
          { label: "dge", box: "dge" },
          { label: "The Nile River", box: "nile" },
          { label: "Copper", box: "copper" }
        ]
      },
      {
        type: "sort",
        kind: "Match",
        title: "Sort time phrases into at, on, or in (Unit 4)",
        intro: "Place each time expression into the right preposition box.",
        hint: "**at** = clock time; **on** = day or date; **in** = month, season, or year.",
        done: "Exact match: at 6 p.m. / at 10 p.m., on Friday / on Tuesday, in December / in winter.",
        boxes: [
          { id: "at_box", label: "at (exact clock time)" },
          { id: "on_box", label: "on (day or date)" },
          { id: "in_box", label: "in (month, season, or year)" }
        ],
        cards: [
          { label: "6 p.m.", box: "at_box" },
          { label: "10 p.m.", box: "at_box" },
          { label: "Friday", box: "on_box" },
          { label: "Tuesday", box: "on_box" },
          { label: "December", box: "in_box" },
          { label: "winter", box: "in_box" }
        ]
      }
    ],
    checks: [
      /* ---------- Unit 3 · Lessons 4–5 (3 MCQ + 3 T/F) ---------- */
      mcq("In a story, what is the climax?", ["The list of characters", "The most exciting part", "The title", "The setting"], 1, "u3_story_collage", "The **climax** is the **most exciting part** of the plot (p. 52)."),
      mcq("Why did Lily worry about the clouds?", ["The flowers needed more wind.", "Her house was too warm.", "Her flowers might lose their sunshine.", "The clouds were too small."], 2, "u3_story_collage", "She worried **her flowers might lose their sunshine** when clouds floated upside down (p. 52)."),
      mcq("What do you do first when making the weather collage?", ["Find and cut out weather photos.", "Glue the photos together.", "Ask a friend what to change.", "Write the ending of a story."], 0, "u3_story_collage", "First, **find and cut out weather photos** before arranging and gluing them (p. 54)."),
      tf("In a story, the climax is the list of characters.", false, "u3_story_collage", "It is false. The **climax** is the **most exciting part** of the plot (p. 52)."),
      tf("Lily began to worry when she saw clouds floating upside down.", true, "u3_story_collage", "It is true. She worried her flowers might lose their sunshine (p. 52)."),
      tf("When making the weather collage, you glue the photos together before cutting them out.", false, "u3_story_collage", "It is false. You **find and cut out** the weather photos **first** (p. 54)."),

      /* ---------- Unit 4 · My Community (7 MCQ + 4 T/F) ---------- */
      mcq("Where would you buy bread and cakes?", ["A theme park", "A club", "A coffee shop", "A bakery"], 3, "u4_places_trigraphs", "A **bakery** makes or sells bread and cakes (p. 62)."),
      mcq("We meet _____ 6 p.m. _____ Friday.", ["on / at", "at / on", "in / on", "at / in"], 1, "u4_prep", "Use **at** for a clock time (**at** 6 p.m.) and **on** for a day (**on** Friday) (p. 67)."),
      mcq("The weather is cold _____ December.", ["on", "at", "in", "from"], 2, "u4_prep", "Use **in** before a month (**in** December) (p. 67)."),
      mcq("The shop closes _____ 10 p.m.", ["at", "on", "in", "for"], 0, "u4_prep", "Use **at** before an exact clock time (**at** 10 p.m.) (Assessment Book p. 37)."),
      mcq("Which group of three letters completes 'bri___' to make 'bridge'?", ["tch", "igh", "ght", "dge"], 3, "u4_places_trigraphs", "The trigraph **dge** makes the sound at the end of **bridge** (p. 69)."),
      mcq("Where is the New Administrative Capital, according to the reading?", ["West of Cairo", "East of Cairo", "South of Aswan", "In Alexandria"], 1, "u4_capital", "The reading places the city **45 km east of Cairo** (p. 70)."),
      mcq("Why does the reading say Egypt built the new city?", ["To replace the Nile", "To remove government offices", "To help reduce crowding in Cairo", "To stop people travelling"], 2, "u4_capital", "Egypt built it **to help reduce crowding in Cairo** (p. 70)."),
      tf("You can go on rides at a theme park.", true, "u4_places_trigraphs", "It is true. Rides are what you find at a **theme park** (p. 62)."),
      tf("A trigraph is three letters that work together for one sound.", true, "u4_places_trigraphs", "It is true (for example, **dge** in **bridge**) (p. 69)."),
      tf("We use 'in' before an exact clock time like 'in 10 p.m.'.", false, "u4_prep", "It is false. Exact clock times take **at** (**at** 10 p.m.) (p. 67)."),
      tf("The New Administrative Capital is located 45 km east of Cairo.", true, "u4_capital", "It is true (p. 70)."),

      /* ---------- Unit 5 · Our World, Our Resources (7 MCQ + 5 T/F) ---------- */
      mcq("Which resource provides water for drinking and farming in the dialogue?", ["Gold", "Iron", "Natural gas", "The Nile River"], 3, "u5_resources", "**The Nile River** is the key water resource for drinking and farming (p. 79)."),
      mcq("Choose the correct comparative sentence.", ["Winter is colder than summer.", "Winter is more colder than summer.", "Winter is cold than summer.", "Winter is coldest than summer."], 0, "u5_comp", "For short adjectives like *cold*, add **-er** and use **than**: **colder than** (p. 83)."),
      mcq("Choose the correct comparative of 'good'.", ["gooder", "best", "better", "more good"], 2, "u5_comp", "'Good' has the irregular comparative **better** (p. 83)."),
      mcq("Which sentence correctly compares two minerals?", ["Diamond is valuabler than gold.", "Diamond is more valuable than gold.", "Diamond is most valuable than gold.", "Diamond is more valuable gold."], 1, "u5_comp", "With a longer adjective like *valuable*, use **more + adjective + than** (p. 83)."),
      mcq("How did the little digger free the ship?", ["It loaded more cargo.", "It waited for a larger ship.", "It pulled the ship with a rope.", "It cleared mud and made a path."], 3, "u5_reading", "The little digger **cleared the thick mud and made a path** (p. 84)."),
      mcq("Who is speaking in 'I Am Water'?", ["A miner", "Water", "The ship", "A cloud"], 1, "u5_reading", "**Water** is speaking in the first person, describing where and how it appears (p. 87)."),
      mcq("Copper helps carry _____ through wires.", ["rain", "soil", "electricity", "light from the sun"], 2, "u5_resources", "**Copper** helps carry **electricity** through wires (Assessment Book p. 53)."),
      tf("In the 'My Gold' poster activity, you can choose people who are valuable to you.", true, "u5_reading", "It is true. 'Gold' represents what matters most to you (p. 89)."),
      tf("'Winter is more colder than summer' is a correct comparative sentence.", false, "u5_comp", "It is false. Do not use **more** with **-er**; write **colder than** (p. 83)."),
      tf("The comparative form of 'good' is 'gooder'.", false, "u5_comp", "It is false. 'Good' is irregular; its comparative is **better** (p. 83)."),
      tf("In 'I Am Water', a miner is the speaker using the word 'I'.", false, "u5_reading", "It is false. **Water** is the speaker (p. 87)."),
      tf("The little digger freed the ship by clearing mud and making a path.", true, "u5_reading", "It is true (p. 84).")
    ]
  });
})();
