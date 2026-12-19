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
- ספריות: id
- שירותים חיצוניים: http://127.0.0.1:${port}, http://127.0.0.1:${dp}, http://127.0.0.1:${dport}, http://localhost:, http://localhost:${PORT}, https://devopsdevopshaim-wq.github.io, https://api.bigdatacloud.net
- יש סקריפט התקנה או הפעלה אוטומטי (shell)
- שרת Python עם תלויות מוגדרות
- פרויקט Node.js עם תלויות מוגדרות
- יש GitHub Actions שרצים אוטומטית
- מריץ פעולות מתוזמנות בדפדפן (setInterval)
- ייבוא וייצוא אוטומטי של קבצי Excel
- קריאת קבצי CSV אוטומטית
- הפקת דוחות PDF אוטומטית
- הקראה בקול (Web Speech)
- זיהוי דיבור
- 2800 קבצים, כ־155972KB, 146 גרסאות HTML

קבצים עיקריים:

- `.agents/skills/banner-design/SKILL.md`
- `.agents/skills/banner-design/references/banner-sizes-and-styles.md`
- `.agents/skills/brand/SKILL.md`
- `.agents/skills/brand/references/approval-checklist.md`
- `.agents/skills/brand/references/asset-organization.md`
- `.agents/skills/brand/references/brand-guideline-template.md`
- `.agents/skills/brand/references/color-palette-management.md`
- `.agents/skills/brand/references/consistency-checklist.md`
- `.agents/skills/brand/references/logo-usage-rules.md`
- `.agents/skills/brand/references/messaging-framework.md`
- `.agents/skills/brand/references/typography-specifications.md`
- `.agents/skills/brand/references/update.md`
- `.agents/skills/brand/references/visual-identity.md`
- `.agents/skills/brand/references/voice-framework.md`
- `.agents/skills/brand/scripts/extract-colors.cjs`
- `.agents/skills/brand/scripts/inject-brand-context.cjs`
- `.agents/skills/brand/scripts/sync-brand-to-tokens.cjs`
- `.agents/skills/brand/scripts/tests/test_sync_brand_to_tokens.py`
- `.agents/skills/brand/scripts/tests/test_validate_asset.py`
- `.agents/skills/brand/scripts/validate-asset.cjs`

פונקציות בקוד: `decodePNG`, `roleOf`, `strHash`, `random`, `deal`, `readIndex`, `init`, `tones`, `objectEffect`, `read`, `grainGround`, `groundPalette`, `demo`, `overpass`, `clipLine`, `clipRing`, `simplify`, `simplifyRing`, `pathOf`, `chains`, `pointIn`, `readData`, `draw`, `fallback`, `liveGL`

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
