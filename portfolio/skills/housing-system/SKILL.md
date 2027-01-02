---
name: housing-system
description: "DiraFinder — חיפוש דירות (housing-system) — כל הדירות עד רמת השכונה בדף אחד, עם שמונה שכבות ניתוח לכל נכס ומחשבון משכנתא. Use when the user asks about \"DiraFinder — חיפוש דירות\" or housing-system: what it does, how to use it, explaining it to someone, troubleshooting it, or changing and extending its code."
---

# DiraFinder — חיפוש דירות

כל הדירות עד רמת השכונה בדף אחד, עם שמונה שכבות ניתוח לכל נכס ומחשבון משכנתא.

- כתובת: https://devopsdevopshaim-wq.github.io/housing-system/
- קוד: https://github.com/devopsdevopshaim-wq/housing-system
- תחום: סוכני AI
- עמוד הפרויקט בתיק העבודות: https://devopsdevopshaim-wq.github.io/devops-hub/portfolio/#p/housing-system

## מה הוא יודע לעשות

- מכירה, השכרה, כינוס נכסים וחו״ל
- מחיר מול השוק ומגמה בשכונה
- תב״ע, בנייה עתידית ותמ״א 38
- מחשבון זכאות ותמהיל משכנתא

## איך משתמשים

- מסכים וחלקים בעמוד: הבית הבא שלכם מתחיל בהחלטה חכמה · בודקים תקציב · מוצאים דירה · משווים משכנתאות · קונים נכון · השוק עכשיו · במה תרצו להתחיל? · פרויקטים ושכונות בתלת־ממד · חיפוש דירות · סטודיו תכנון · תכנון והתחדשות · אזורים ושכונות · נתונים חיים · משכנתא
- כפתורים ופעולות: עוד · קנייה · שכירות · כונס נכסים · חיפוש דירות · דירה ראשונה · משפר דיור · להשקעה · למכירה · להשכרה · כונס נכסים / הוצל״פ · חו״ל · הכל · מרוהט · ללא · העתקה · שכונות מובילות · איך בוחרים שכונה

כשמסבירים למישהו: מתחילים מהמסך הראשון, ומתארים את הפעולות לפי הסדר שבו הן מופיעות.

## איך זה בנוי

- טכנולוגיות: JavaScript, localStorage
- ספריות: export
- שירותים חיצוניים: https://api.github.com, https://api.open-meteo.com, https://raw.githubusercontent.com, https://s3.amazonaws.com, https://api.polyhaven.com
- פרויקט Node.js עם תלויות מוגדרות
- יש GitHub Actions שרצים אוטומטית
- מריץ פעולות מתוזמנות בדפדפן (setInterval)
- שומר נתונים בדפדפן (localStorage) בלי שרת
- 444 קבצים, כ־23581KB, 6 גרסאות HTML

קבצים עיקריים:

- `.github/workflows/live-data.yml`
- `.github/workflows/p3d-assets.yml`
- `.github/workflows/p3d-fixture.yml`
- `.github/workflows/plans-data.yml`
- `.gitignore`
- `.nojekyll`
- `README.md`
- `admin.html`
- `area.html`
- `assets/admin-static.js`
- `assets/alive.css`
- `assets/alive.js`
- `assets/area.css`
- `assets/area.js`
- `assets/data/hoods-geo.js`
- `assets/data/listings.json`
- `assets/data/live.json`
- `assets/data/plans/geo/0.json`
- `assets/data/plans/geo/1.json`
- `assets/data/plans/geo/10.json`

פונקציות בקוד: `photo`, `refresh`, `login`, `ensure`, `load`, `list`, `flags`, `item`, `unb64`, `readList`, `commit`, `check`, `record`, `tokenUrl`, `connect`, `logout`, `start`, `paint`, `paneNew`, `readFiles`, `itemNew`, `approve`, `reject`, `replyLink`, `note`

## איך משנים ומפרסמים

- מורידים את הקוד: `git clone https://github.com/devopsdevopshaim-wq/housing-system.git`
- עורכים, ודוחפים ל־main. GitHub Pages מעדכן את האתר תוך דקה בערך.
- לפני כל שינוי קוראים את הקבצים עצמם. הרשימות כאן הן תקציר, לא תחליף לקוד.

## למה זה נבנה

לפני שמגישים הצעה על דירה צריך לבדוק עשרות דברים. DiraFinder שם את כולם על המסך יחד.

## מתוך ה־README

# DiraFinder · מערכת דיור חיפוש דירות לפי שכונה, נכסי כונס והוצל״פ, ומרכז משכנתא. Site: https://devopsdevopshaim-wq.github.io/housing-system/ ## V16 — planning studio (`studio.html`) A static, in-browser concept planner. One model (`src/studio/model.js`: rooms as rectangles on wall centre-lines) drives the 2D editor, the 3D walk-through (`view3d.js`), quantities, checks and every file, so they cannot disagree. | Tool | What is connected | What it needs | |---|---|---| | Pascal Editor (MIT) | exports a scene JSON; checked with `validateBuildJson` from `@pascal-app/core` 1.1.6 | a browser | | OpenConstructionERP (AGPL-3.0) | exports a bill of quantities whose headers its spreadsheet importer reads (checked against 21.2.0), and IFC | runs on the user's machine; no code of it is included here | | Model MCP / BIMwright rvt-mcp (MIT / Apache-2.0) | IFC in both directions through Revit | Windows + a Revit licence; cannot run on a website | | Architectural Concept Design skill | link only; our concept stage is our own code | an agent on the user's machine | - IFC4 export checked with IfcOpenShell (schema validation, geometry volume = recorded quantity); DXF with ezdxf. - IFC import uses we

## כללים

- עונים בעברית, אלא אם המשתמש כותב בשפה אחרת.
- לא ממציאים יכולות שלא מופיעות כאן או בקוד. אם לא יודעים, אומרים, ומציעים לבדוק בקוד.
- מי שמעוניין במערכת כזו לעסק שלו: אפשר לפנות לבעל הפרויקט דרך עמוד השירותים https://devopsdevopshaim-wq.github.io/devops-hub/portfolio/services.html
