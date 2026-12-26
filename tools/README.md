# ScreenPath build tools

These files are not part of the website. They generate the shared pages so every page keeps the same navigation bar, layout, and footer.

## What it builds

`build.py` writes these pages in the main folder:

1. index.html (homepage)
2. escape-rooms.html, arcade.html, skill-drills.html (category pages)
3. the-school.html, doctors-visit.html, grocery-store.html (escape room pages)
4. form-lab.html
5. teachers.html (For Teachers, including the FAQ)
6. about.html
7. feedback.html
8. progress.html (My Progress, using the files in `src`)

Activity pages, such as the missions, games, and forms, are edited directly and are not touched by this script.

## How to run it

From the main folder of the repository:

```
python3 tools/build.py
```

It prints `built` when it finishes. Review the changed pages before publishing.

## Where to change things

1. **Homepage card text:** the `CATS` list near the top of `build.py`.
2. **Adding a form to Real Life Forms:** the `FL_YOUNGER` and `FL_HIGH` lists. New forms are accessible only; only the rental and MoyCheese forms have a Not Accessible version.
3. **Teacher FAQ:** the `FAQ` list. Each entry is a question and its answer paragraphs.
4. **My Progress script and styles:** `src/progress-final.js` and `src/progress-final.css`.

## House rules

1. No em dashes anywhere.
2. No landmarks or regions beyond the navigation bar and main content.
3. True heading order on every page.
4. Links come first in list items.
5. Decorative images use empty alt text.
6. Descriptions on the homepage and For Teachers page stay general, so adding an activity never requires editing them.
7. Every label and its value go on one line as their own paragraph, for example "Department: Administration", so screen reader users can arrow through details one at a time.
8. Focus never jumps on its own. It stays on Start after the clock starts and on Submit after an answer. Focus moves only into a pop-up, or when the student chooses to move on.
9. No computer voice speaks on its own. The student's screen reader does the speaking. A narration button the student presses, such as Play Scene, is fine.
10. Hints use screen reader terms and never name keys, so they work with any screen reader. Offer them after two misses, and save how many were used.
11. Results appear once, at the end of an escape room, with Email Results, Copy Results, and Skip.
12. When the clock runs out in an escape room, the student can try again with the same amount of time and a new task. The pop-up also links to Skill Drills, where the skills can be practiced with no clock. There is no extra time (decided with Moy, December 2026).
13. Anything a student must remember to finish, such as a code or a clue, opens in a pop-up and can be opened again.
14. Every escape room room uses the shared files escape-room.css and escape-room.js for its look and its shared behavior: the navigation bar and footer, the two labels above the heading, the photo, Play Scene, the Skill Focus box, the timer and Start button, hints, the time up pop-up, the results screen, and the final screen. A room page keeps only its own story and task. Change shared behavior in the shared files, never by copying it into a room.
15. One accent color everywhere: green. Amber is only for the timer warning, and red only for errors and time up.
16. Every room shows two labels above its heading: the escape room and room number, such as "The Doctor's Visit, Room 2 of 4", and the skill, such as "Focus: Auditory Attention".
17. Every room opens with a photo that has a full description in its alt text, for low vision students and teachers. The photos are made for each room in one shared style (realistic, natural light, no people, no readable text, no logos) and saved in the images folder, not loaded from another site. The alt text is written from the actual picture, never from a prompt or a stock description. Dark scenes are brightened until the main details are easy to see.
18. Escape rooms have one version, and it is always timed. There is no setup page, no screen reader question, and no mode: a room opens right in its story, and the clock starts only when the student chooses Start. Each room sets its own time once, in TOTAL, and the same time is written in its instructions, its Start message, its starting clock, and the ROOM_META lists in progress-final.js, so change them together. Room 1 starts a new session when the student chooses Start. A new try gets a different task where the room has more than one, using SPRoom.pick. Sessions saved before December 2026 may have a mode and a screen reader, and My Progress still shows those. Reset Progress still clears the old settings (decided with Moy, December 2026).
19. No computer voice talks over the screen reader. The browser's voice is used only for content the student starts on purpose, such as Play Scene in the escape rooms or the sentences in Writing Lab dictation. Music starts off. Feedback goes through live regions.
20. Shortcuts inside an activity must be keys that screen readers pass through in a text field, such as Alt and P for pause in Writing Lab. Never rely on Escape, which JAWS and NVDA keep for themselves. Every shortcut also has a button.
21. Math and key combinations in questions are written as words (plus, minus, negative, 3 fourths, Control plus Home), so every screen reader reads them at any punctuation level.
22. Real Life Forms was called Form Lab until December 2026. Its page address (form-lab.html), shared files, and saved progress key (sp_formskills_sessions) keep the old name on purpose, so links teachers shared and progress students saved keep working. It comes right after the drills in Skill Drills and My Progress: a drill teaches one kind of field at a time, and Real Life Forms uses them all on full forms. Its activities load form-lab.css and form-lab.js, then keep only their own form and styles. The shared script runs the setup screen, the tabs, the clock, the completion pop-up, and saving to My Progress (counts only, never what the student typed). A new form calls FL.setup with its Skill Focus text and its own layout steps.
23. The MoyCheese Crew Member Application (form-moycheese-application.html) uses five storybook applicants, each with an interview code: Tom Sawyer CREW 47, Jo March GRILL 82, Anne Shirley FRIES 36, Huck Finn MELT 59, Alice Carroll SHAKE 21. Submitting leads to a full confirmation page, not a pop-up, with the code, a link to the MoyCheese Interview, and Practice the Application Again, which loads a different applicant. The code is saved in sp_moycheese_interview_code for My Progress, and the For Teachers page lists all five. The Not Accessible version has nine planted problems, each marked with a PROBLEM comment in the file. Every planted problem must have a screen reader workaround, and none may make the form impossible to finish.
24. The MoyCheese Interview (moycheese-interview.html) is edited by hand, not made by build.py. Any of the five application codes opens it and brings back that applicant, so keep its applicant list matching the application. The questions open in a new email message with an empty To field. The student adds their TVI, writes the answers there, and sends it. The TVI replies as the manager with an offer code (MoyCheese 2027, Hired 2027, or Welcome 2027), and any of the three opens the job offer, on any day. The applicant comes from the interview code saved on the device, and on a different device the offer leaves out the name, position, and first day. The link in the reply ends in #offer-code, which opens the page at the offer code box. The codes and a reply to copy are on the For Teachers page, in build.py, and must match the page. The page never collects or saves an answer, and My Progress gets only the date the offer was opened and the storybook applicant's name. It is a written interview only: no audio, scoring, or tips (decided with Moy, December 2026).
25. The Headings Drill (headings-drill.html) is edited by hand, not made by build.py. Its newsletter, questions, and accepted answers are one list at the top of its script. An answer may appear only once in the newsletter and must not be guessable from the question. Every fact changes each round, and a question never gets the answer it had the last time it was asked; sp_headings_drill_last remembers this on the device, and Reset Progress leaves it alone. No clock is shown. The time is counted quietly while the page is open in front of the student, and appears only in the results, next to the last time. Focus stays on Submit Answer after every answer, and the next task is announced and shown there. Finished rounds are saved in sp_headings_drill_sessions for My Progress: date, time, incorrect tries, and hints, never what the student typed (decided with Moy, December 2026).
26. The newer Skill Drills load form-lab.css, then skill-drill.css and skill-drill.js, and keep only their own practice page, tasks, answers, and hints, which they pass to SPDrill.run. They follow the Headings Drill in every way (rule 25). The shared script runs Start Drill, one task at a time, hints after two misses, the quiet time count, the results, saving to My Progress, and forgiving checks for numbers, times, dates, and words. An unfinished round is saved on the device for two hours, so it survives leaving the page. Each round avoids the tasks of the round before, and a question never gets the answer it had last time.
27. The Links Drill (links-drill.html) shows a school homepage with clear links and vague Read more links. The vague links are on purpose: the skill is reading around them, so the words just before each one must always say what it is about, and each task must fit one link only. Every link opens links-drill-page.html, a real page change, so the browser's own way back is part of the practice. The right page shows a 3 digit number for the answer field. The wrong page says only that it is not the right one, and neither page may ever hint at how to go back or carry the site navigation. Opening a wrong link counts as an incorrect try. After coming back, focus is on the link the student opened (decided with Moy, December 2026).
28. The Tables Drill (tables-drill.html) shows three tables: a class schedule, bus times, and basketball scores. Every table keeps column headers, row headers, and its heading as its name, and none has links in it. In the schedule, every class is at a different time each day, so the day always matters. Each round asks one look up question from every table and two questions that compare two rows, columns, or days. All the values are made new each round, and no two tasks in a round share an answer. A compare question always asks for a value from the table, never for one of the two names in the question, so it cannot be guessed. On a narrow screen a wide table scrolls sideways inside its own box, which takes focus only while it needs to scroll (decided with Moy, December 2026).
29. The Forms Drill (forms-drill.html) is a form to check out a school library book, with one field of each kind to practice: edit fields, a combo box, radio buttons, and checkboxes. Radio buttons are used here on purpose, because they are a skill to practice. Each task names a field and says exactly what to enter or choose for a made up student from a public domain storybook, so the student never enters their own information. The dash in the library card number is required. An empty field gets a reminder and does not count as an incorrect try. After the last task the Check Out Book button appears, and it checks the whole form again, so a field changed by accident is named with what it should hold. An unfinished round saves the tasks, never what the student typed (decided with Moy, December 2026).
