---
name: interior
description: "מתאר — תכנון פנים (interior) — מקבל את נתוני הדירה והמשפחה ומחזיר תכנון ריהוט מלא, עם סיור תלת־ממדי ורשימת קניות. חלק מ־ARCHI Studio: התכנון נפתח בסטודיו לשיפוץ ולתמחור. Use when the user asks about \"מתאר — תכנון פנים\" or interior: what it does, how to use it, explaining it to someone, troubleshooting it, or changing and extending its code."
---

# מתאר — תכנון פנים

מקבל את נתוני הדירה והמשפחה ומחזיר תכנון ריהוט מלא, עם סיור תלת־ממדי ורשימת קניות. חלק מ־ARCHI Studio: התכנון נפתח בסטודיו לשיפוץ ולתמחור.

- כתובת: https://devopsdevopshaim-wq.github.io/project-2026-01-19/studio/design/
- קוד: https://github.com/devopsdevopshaim-wq/project-2026-01-19
- הקוד יושב בתיקייה `interior-hub/` במאגר https://github.com/devopsdevopshaim-wq/devops-hub
- תחום: אתרים ומערכות
- עמוד הפרויקט בתיק העבודות: https://devopsdevopshaim-wq.github.io/devops-hub/portfolio/#p/interior

## מה הוא יודע לעשות

- תוכנית קומה עם מידות
- סיור תלת־ממדי 360°
- רשימת רהיטים והערכת תקציב
- חנויות בישראל עם טלפון וקישור ל־Waze

## איך משתמשים

- מסכים וחלקים בעמוד: 🎬 הורדת קבצי וידאו ישירים · הורדת קובץ וידאו ישיר · יצירת קובץ וידאו מדוגמה · קבצים שהורדת · ⚠️ חשוב לדעת
- כפתורים ופעולות: ⬇️ הורד קובץ ישיר · 🎥 צור קובץ וידאו לדוגמה · הורד שוב

כשמסבירים למישהו: מתחילים מהמסך הראשון, ומתארים את הפעולות לפי הסדר שבו הן מופיעות.

## איך זה בנוי

- טכנולוגיות: Three.js, JavaScript, WebGL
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

- מורידים את המאגר: `git clone https://github.com/devopsdevopshaim-wq/devops-hub.git` ועובדים בתיקייה `interior-hub/`.
- כל שינוי שנדחף ל־main מתפרסם לבד ל־GitHub Pages תוך כ־2 דקות (Action: Deploy vacation-hub to GitHub Pages).
- לפני כל שינוי קוראים את הקבצים עצמם. הרשימות כאן הן תקציר, לא תחליף לקוד.

## למה זה נבנה

תכנון דירה חדשה מתחיל בדרך כלל בדף ריק. מתאר נותן נקודת פתיחה מלאה שאפשר להסתובב בה.

## מתוך ה־README

# פרויקט 19.1.26 Site: https://devopsdevopshaim-wq.github.io/project-2026-01-19/ ## 🛋️ ARCHI Studio – עיצוב פנים, תלת־ממד והדמיות AI **לפתוח:** https://devopsdevopshaim-wq.github.io/project-2026-01-19/studio/ - **סטודיו 3D:** חדר במידות שלכם, חלונות מרצפה לתקרה, 55 פריטי ריהוט/מטבח/תאורה/רחצה/סטיילינג (צמחים בעציצי חרס, ספרים, מגש קפה, כריות, שמיכת סריג – מונחים אוטומטית על הרהיט שמתחתם), 53 חומרים עם מפות PBR (Normal + Roughness, מחושבות מהטקסטורה), תאורת סביבה HDRI אמיתית (5 קבצי CC0 של Poly Haven), ACES Filmic, צללים רכים ו־Ambient Occlusion (GTAO), 3 רמות איכות. - **מתוכנית אדריכלית לדירה בתלת־מימד:** העלאת תרשים (תמונה/צילום) → קריאת החדרים, הדלתות והחלונות ישירות בדפדפן בלי מפתח (זיהוי קירות, חדרים ופתחים; קנה מידה משטח הדירה), או ע״י Gemini כשיש מפתח (או שרטוט ידני על גבי התוכנית עם כיול קנה מידה) → בניית כל הדירה בתלת־מימד, ריהוט מומלץ לפי סוג כל חדר (4 סגנונות, שומר על מעברים חופשיים מול דלתות וחלונות), עריכת חדרים ופתחים בתוכנית 2D, וסיור מודרך במצלמה בגובה העיניים דרך כל החדרים עם מעברים בדלתות – כולל הקלטה לווידאו. דירת דוגמה של 10 חדרים זמינה ללא מפתח. דירות נשמרות בדפדפן ("שמירת הדירה") ונפתחות מ"הדירות שלי"; אם מודל ה־Pro חסום או בלי מכסה, הקריאה עוברת לבד למודל הבא

## כללים

- עונים בעברית, אלא אם המשתמש כותב בשפה אחרת.
- לא ממציאים יכולות שלא מופיעות כאן או בקוד. אם לא יודעים, אומרים, ומציעים לבדוק בקוד.
- מי שמעוניין במערכת כזו לעסק שלו: אפשר לפנות לבעל הפרויקט דרך עמוד השירותים https://devopsdevopshaim-wq.github.io/devops-hub/portfolio/services.html
