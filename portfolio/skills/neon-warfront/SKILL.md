---
name: neon-warfront
description: "חזית הניאון — משחק אסטרטגיה (neon-warfront) — משחק אסטרטגיה וכיבוש שטחים בתלת־ממד, בסגנון מערכה: חמישה עולמות, כיבוש מדינה אחר מדינה או את כל העולם, קרבות ריאליסטיים עם אפקטים, מוזיקה וקריאות קרב. עובד בטלפון ובמחשב. Use when the user asks about \"חזית הניאון — משחק אסטרטגיה\" or neon-warfront: what it does, how to use it, explaining it to someone, troubleshooting it, or changing and extending its code."
---

# חזית הניאון — משחק אסטרטגיה

משחק אסטרטגיה וכיבוש שטחים בתלת־ממד, בסגנון מערכה: חמישה עולמות, כיבוש מדינה אחר מדינה או את כל העולם, קרבות ריאליסטיים עם אפקטים, מוזיקה וקריאות קרב. עובד בטלפון ובמחשב.

- כתובת: https://devopsdevopshaim-wq.github.io/project-2026-01-19/game/
- קוד: https://github.com/devopsdevopshaim-wq/project-2026-01-19
- תחום: מצגות ואפליקציות
- עמוד הפרויקט בתיק העבודות: https://devopsdevopshaim-wq.github.io/devops-hub/portfolio/#p/neon-warfront

## מה הוא יודע לעשות

- 5 עולמות ומערכה מלאה: משימה לכל מדינה או כיבוש העולם כולו
- 14 סוגי יחידות: חי״ר, RPG, צלפים, קומנדו, טנקים, ארטילריה, רחפנים, מסוקים, מטוסים ומפציצים
- קרבות תלת־ממד ריאליסטיים: עשן, פיצוצים, נותבים וקריאת קרב
- בנייה בשטחים: בתים, מפעלים, משרדים, בסיסי טירונים, מפעלי טנקים ובסיסי אוויר
- הגנות לפי מקום ותקופה: תותחים, טירות, מגדלים, בונקרים, נ״מ ועמדות שמירה
- עץ מחקר, משימות ויריבים ממוחשבים חכמים
- מוזיקת רקע וקולות לחימה
- אפליקציה (PWA) שמותקנת בטלפון ובמחשב ועובדת גם בלי אינטרנט

## איך משתמשים

- מסכים וחלקים בעמוד: 🎬 הורדת קבצי וידאו ישירים · הורדת קובץ וידאו ישיר · יצירת קובץ וידאו מדוגמה · קבצים שהורדת · ⚠️ חשוב לדעת
- כפתורים ופעולות: ⬇️ הורד קובץ ישיר · 🎥 צור קובץ וידאו לדוגמה · הורד שוב

כשמסבירים למישהו: מתחילים מהמסך הראשון, ומתארים את הפעולות לפי הסדר שבו הן מופיעות.

## איך זה בנוי

- טכנולוגיות: JavaScript, Three.js, WebGL, Web Audio, PWA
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
- 538 קבצים, כ־65888KB, 8 גרסאות HTML

קבצים עיקריים:

- `.claude/skills/speckit-analyze/SKILL.md`
- `.claude/skills/speckit-checklist/SKILL.md`
- `.claude/skills/speckit-clarify/SKILL.md`
- `.claude/skills/speckit-constitution/SKILL.md`
- `.claude/skills/speckit-converge/SKILL.md`
- `.claude/skills/speckit-implement/SKILL.md`
- `.claude/skills/speckit-plan/SKILL.md`
- `.claude/skills/speckit-specify/SKILL.md`
- `.claude/skills/speckit-tasks/SKILL.md`
- `.github/workflows/campus-deploy.yml`
- `.github/workflows/digest.yml`
- `.github/workflows/toto-check.yml`
- `.github/workflows/toto-data.yml`
- `.nojekyll`
- `.specify/.gitignore`
- `.specify/init-options.json`
- `.specify/integration.json`
- `.specify/integrations/claude.manifest.json`
- `.specify/integrations/speckit.manifest.json`
- `.specify/memory/.constitution-template.json`

פונקציות בקוד: `keyval`, `download`, `copy`, `optimize`, `gmail`, `htmlOf`, `init`, `load`, `loadAll`, `play`, `tone`, `noise`, `makeDeck`, `startTrack`, `stopMusic`, `startAmb`, `stopAmb`, `install`, `puffMesh`, `canvasTex`, `textures`, `mats`, `mesh`, `soldier`, `poseArms`

## איך משנים ומפרסמים

- מורידים את הקוד: `git clone https://github.com/devopsdevopshaim-wq/project-2026-01-19.git`
- עורכים, ודוחפים ל־main. GitHub Pages מעדכן את האתר תוך דקה בערך.
- לפני כל שינוי קוראים את הקבצים עצמם. הרשימות כאן הן תקציר, לא תחליף לקוד.

## למה זה נבנה

רציתי משחק כיבוש שטחים ממכר בעברית, עם גרפיקת ניאון בתלת־ממד וקרבות שנראים אמיתיים, שאפשר לשחק בו גם בטלפון וגם במחשב.

## מתוך ה־README

# פרויקט 19.1.26 Site: https://devopsdevopshaim-wq.github.io/project-2026-01-19/ ## 🛋️ ARCHI Studio – עיצוב פנים, תלת־ממד והדמיות AI **לפתוח:** https://devopsdevopshaim-wq.github.io/project-2026-01-19/studio/ - **סטודיו 3D:** חדר במידות שלכם, חלונות מרצפה לתקרה, 55 פריטי ריהוט/מטבח/תאורה/רחצה/סטיילינג (צמחים בעציצי חרס, ספרים, מגש קפה, כריות, שמיכת סריג – מונחים אוטומטית על הרהיט שמתחתם), 53 חומרים עם מפות PBR (Normal + Roughness, מחושבות מהטקסטורה), תאורת סביבה HDRI אמיתית (5 קבצי CC0 של Poly Haven), ACES Filmic, צללים רכים ו־Ambient Occlusion (GTAO), 3 רמות איכות. - **מתוכנית אדריכלית לדירה בתלת־מימד:** העלאת תרשים (תמונה/צילום) → קריאת החדרים, הדלתות והחלונות ישירות בדפדפן בלי מפתח (זיהוי קירות, חדרים ופתחים; קנה מידה משטח הדירה), או ע״י Gemini כשיש מפתח (או שרטוט ידני על גבי התוכנית עם כיול קנה מידה) → בניית כל הדירה בתלת־מימד, ריהוט מומלץ לפי סוג כל חדר (4 סגנונות, שומר על מעברים חופשיים מול דלתות וחלונות), עריכת חדרים ופתחים בתוכנית 2D, וסיור מודרך במצלמה בגובה העיניים דרך כל החדרים עם מעברים בדלתות – כולל הקלטה לווידאו. דירת דוגמה של 10 חדרים זמינה ללא מפתח. דירות נשמרות בדפדפן ("שמירת הדירה") ונפתחות מ"הדירות שלי"; אם מודל ה־Pro חסום או בלי מכסה, הקריאה עוברת לבד למודל הבא

## כללים

- עונים בעברית, אלא אם המשתמש כותב בשפה אחרת.
- לא ממציאים יכולות שלא מופיעות כאן או בקוד. אם לא יודעים, אומרים, ומציעים לבדוק בקוד.
- מי שמעוניין במערכת כזו לעסק שלו: אפשר לפנות לבעל הפרויקט דרך עמוד השירותים https://devopsdevopshaim-wq.github.io/devops-hub/portfolio/services.html
