---
name: archi-studio
description: "ARCHI Studio (archi-studio) — סטודיו עיצוב פנים בדפדפן: תכנון חדר בתלת־ממד עם ספריית רהיטים וחומרים, רינדור פוטוריאליסטי עם AI, מחולל פרומפטים לתמונה ולווידאו, וידאו AI וייצוא ל־Blender. Use when the user asks about \"ARCHI Studio\" or archi-studio: what it does, how to use it, explaining it to someone, troubleshooting it, or changing and extending its code."
---

# ARCHI Studio

סטודיו עיצוב פנים בדפדפן: תכנון חדר בתלת־ממד עם ספריית רהיטים וחומרים, רינדור פוטוריאליסטי עם AI, מחולל פרומפטים לתמונה ולווידאו, וידאו AI וייצוא ל־Blender.

- כתובת: https://devopsdevopshaim-wq.github.io/project-2026-01-19/studio/
- קוד: https://github.com/devopsdevopshaim-wq/project-2026-01-19
- תחום: אתרים ומערכות
- עמוד הפרויקט בתיק העבודות: https://devopsdevopshaim-wq.github.io/devops-hub/portfolio/#p/archi-studio

## מה הוא יודע לעשות

- סטודיו 3D: מידות חדר, חלונות, 41 פריטי ריהוט ותאורה ו־43 חומרים
- 5 מצבי תאורה: יום, שעת זהב, מעונן, ערב ולילה
- רינדור AI עם Gemini: הדמיה לפוטוריאליסטי, ריהוט חדר ריק, החלפת סגנון ועריכה
- מחולל פרומפטים בעברית לתמונה, לווידאו ול־Midjourney
- וידאו AI עם Veo, וסיורי מצלמה מקומיים בחינם
- ייצוא GLB וסקריפט Blender לרינדור Cycles
- תבניות: סלון יוקרה, מטבח כהה, סלון פריזאי, חדר שינה

## איך משתמשים

- מסכים וחלקים בעמוד: 🎬 הורדת קבצי וידאו ישירים · הורדת קובץ וידאו ישיר · יצירת קובץ וידאו מדוגמה · קבצים שהורדת · ⚠️ חשוב לדעת
- כפתורים ופעולות: ⬇️ הורד קובץ ישיר · 🎥 צור קובץ וידאו לדוגמה · הורד שוב

כשמסבירים למישהו: מתחילים מהמסך הראשון, ומתארים את הפעולות לפי הסדר שבו הן מופיעות.

## איך זה בנוי

- טכנולוגיות: HTML, JavaScript, Three.js, WebGL, Gemini API
- שירותים חיצוניים: https://api.bigdatacloud.net
- יש סקריפט התקנה או הפעלה אוטומטי (shell)
- פרויקט Node.js עם תלויות מוגדרות
- יש GitHub Actions שרצים אוטומטית
- מריץ פעולות מתוזמנות בדפדפן (setInterval)
- ייבוא וייצוא אוטומטי של קבצי Excel
- קריאת קבצי CSV אוטומטית
- הפקת דוחות PDF אוטומטית
- סריקת ברקוד ו־QR במצלמה
- שומר נתונים בדפדפן (localStorage) בלי שרת
- שומר נתונים בבסיס נתונים בדפדפן (IndexedDB)
- 416 קבצים, כ־40784KB, 7 גרסאות HTML

קבצים עיקריים:

- `.github/workflows/campus-deploy.yml`
- `.github/workflows/digest.yml`
- `.github/workflows/toto-data.yml`
- `.nojekyll`
- `3d/404/index.html`
- `3d/404.html`
- `3d/ASSETS.md`
- `3d/_next/static/Uq92yYh9PBFDa4YlQ-f1k/_buildManifest.js`
- `3d/_next/static/Uq92yYh9PBFDa4YlQ-f1k/_ssgManifest.js`
- `3d/_next/static/chunks/0f8af13e.227c8609e846a132.js`
- `3d/_next/static/chunks/128.326a91da5a8e26b5.js`
- `3d/_next/static/chunks/198.6cc9d52ec13c54ce.js`
- `3d/_next/static/chunks/255-9441ad0e55a924b0.js`
- `3d/_next/static/chunks/366-b0d9fdba9d655eb7.js`
- `3d/_next/static/chunks/4bd1b696-c023c6e3521b1417.js`
- `3d/_next/static/chunks/a3cd4a83.51a8a22170c4a412.js`
- `3d/_next/static/chunks/app/_not-found/page-2521a111e98e2ada.js`
- `3d/_next/static/chunks/app/layout-d30c07f990684229.js`
- `3d/_next/static/chunks/app/page-ad95ebc01af00eff.js`
- `3d/_next/static/chunks/b536a0f1.eb1194062ec5efb1.js`

פונקציות בקוד: `download`, `copy`, `optimize`, `gmail`, `htmlOf`, `init`, `load`, `loadAll`, `play`, `tone`, `noise`, `makeDeck`, `startTrack`, `stopMusic`, `startAmb`, `stopAmb`, `install`, `puffMesh`, `canvasTex`, `textures`, `mats`, `mesh`, `soldier`, `poseArms`, `prepUnit`

## איך משנים ומפרסמים

- מורידים את הקוד: `git clone https://github.com/devopsdevopshaim-wq/project-2026-01-19.git`
- עורכים, ודוחפים ל־main. GitHub Pages מעדכן את האתר תוך דקה בערך.
- לפני כל שינוי קוראים את הקבצים עצמם. הרשימות כאן הן תקציר, לא תחליף לקוד.

## למה זה נבנה

רציתי כלי אחד שעושה את מה שרואים בסרטוני עיצוב הפנים: לתכנן חדר בתלת־ממד, להפוך אותו בלחיצה להדמיה מציאותית ולסרטון, ולהמשיך ל־Blender כשצריך איכות מלאה.

## מתוך ה־README

# פרויקט 19.1.26 Site: https://devopsdevopshaim-wq.github.io/project-2026-01-19/ ## 🛋️ ARCHI Studio – עיצוב פנים, תלת־ממד והדמיות AI **לפתוח:** https://devopsdevopshaim-wq.github.io/project-2026-01-19/studio/ - **סטודיו 3D:** חדר במידות שלכם, חלונות מרצפה לתקרה, 55 פריטי ריהוט/מטבח/תאורה/רחצה/סטיילינג (צמחים בעציצי חרס, ספרים, מגש קפה, כריות, שמיכת סריג – מונחים אוטומטית על הרהיט שמתחתם), 53 חומרים עם מפות PBR (Normal + Roughness, מחושבות מהטקסטורה), תאורת סביבה HDRI אמיתית (5 קבצי CC0 של Poly Haven), ACES Filmic, צללים רכים ו־Ambient Occlusion (GTAO), 3 רמות איכות. - **מתוכנית אדריכלית לדירה בתלת־מימד:** העלאת תרשים (תמונה/צילום) → קריאת החדרים, הדלתות והחלונות ישירות בדפדפן בלי מפתח (זיהוי קירות, חדרים ופתחים; קנה מידה משטח הדירה), או ע״י Gemini כשיש מפתח (או שרטוט ידני על גבי התוכנית עם כיול קנה מידה) → בניית כל הדירה בתלת־מימד, ריהוט מומלץ לפי סוג כל חדר (4 סגנונות, שומר על מעברים חופשיים מול דלתות וחלונות), עריכת חדרים ופתחים בתוכנית 2D, וסיור מודרך במצלמה בגובה העיניים דרך כל החדרים עם מעברים בדלתות – כולל הקלטה לווידאו. דירת דוגמה של 10 חדרים זמינה ללא מפתח. דירות נשמרות בדפדפן ("שמירת הדירה") ונפתחות מ"הדירות שלי"; אם מודל ה־Pro חסום או בלי מכסה, הקריאה עוברת לבד למודל הבא

## כללים

- עונים בעברית, אלא אם המשתמש כותב בשפה אחרת.
- לא ממציאים יכולות שלא מופיעות כאן או בקוד. אם לא יודעים, אומרים, ומציעים לבדוק בקוד.
- מי שמעוניין במערכת כזו לעסק שלו: אפשר לפנות לבעל הפרויקט דרך עמוד השירותים https://devopsdevopshaim-wq.github.io/devops-hub/portfolio/services.html
