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

- מסכים וחלקים בעמוד: הבית הבא שלכם מתחיל בהחלטה חכמה · בודקים תקציב · מוצאים דירה · משווים משכנתאות · קונים נכון · במה תרצו להתחיל? · פרויקטים בתלת־ממד · חיפוש דירות · אזורים ושכונות · משכנתא · נתונים חיים · מפרסמים נכס? בחינם · מדריך קנייה · כונס נכסים
- כפתורים ופעולות: קנייה · שכירות · כונס נכסים · חיפוש דירות · דירה ראשונה · משפר דיור · להשקעה · למכירה · להשכרה · כונס נכסים / הוצל״פ · חו״ל · הכל · מרוהט · ללא · העתקה · שכונות מובילות · איך בוחרים שכונה · בדיקות באזור

כשמסבירים למישהו: מתחילים מהמסך הראשון, ומתארים את הפעולות לפי הסדר שבו הן מופיעות.

## איך זה בנוי

- טכנולוגיות: JavaScript, localStorage
- ספריות: export
- שירותים חיצוניים: https://api.github.com, https://raw.githubusercontent.com, https://s3.amazonaws.com, https://api.polyhaven.com
- פרויקט Node.js עם תלויות מוגדרות
- יש GitHub Actions שרצים אוטומטית
- מריץ פעולות מתוזמנות בדפדפן (setInterval)
- שומר נתונים בדפדפן (localStorage) בלי שרת
- 422 קבצים, כ־15355KB, 5 גרסאות HTML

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
- `assets/area.css`
- `assets/area.js`
- `assets/data/hoods-geo.js`
- `assets/data/listings.json`
- `assets/data/live.json`
- `assets/data/plans/geo/0.json`
- `assets/data/plans/geo/1.json`
- `assets/data/plans/geo/10.json`
- `assets/data/plans/geo/100.json`
- `assets/data/plans/geo/101.json`

פונקציות בקוד: `photo`, `refresh`, `login`, `ensure`, `load`, `list`, `flags`, `item`, `unb64`, `readList`, `commit`, `check`, `record`, `tokenUrl`, `connect`, `logout`, `start`, `paint`, `paneNew`, `readFiles`, `itemNew`, `approve`, `reject`, `replyLink`, `note`

## איך משנים ומפרסמים

- מורידים את הקוד: `git clone https://github.com/devopsdevopshaim-wq/housing-system.git`
- עורכים, ודוחפים ל־main. GitHub Pages מעדכן את האתר תוך דקה בערך.
- לפני כל שינוי קוראים את הקבצים עצמם. הרשימות כאן הן תקציר, לא תחליף לקוד.

## למה זה נבנה

לפני שמגישים הצעה על דירה צריך לבדוק עשרות דברים. DiraFinder שם את כולם על המסך יחד.

## מתוך ה־README

# DiraFinder · מערכת דיור חיפוש דירות לפי שכונה, נכסי כונס והוצל״פ, ומרכז משכנתא. Site: https://devopsdevopshaim-wq.github.io/housing-system/ ## מבנה - `landing.html`: הדף הראשי - `assets/site.css`: שכבת העיצוב (V2) - `assets/mortgage.js` + `assets/mortgage.css`: מרכז המשכנתא (זכאות, תמהילים, השוואת הצעות בנקים, לוח סילוקין, מסלול רכישה) ## עדכון נתוני שוק כל נתוני השוק נמצאים באובייקט `DATA` בראש `assets/mortgage.js`: ריבית בנק ישראל, פריים, ממוצעי ריבית לפי מסלול ומדרגות מס רכישה. מעדכנים אחרי כל החלטת ריבית או פרסום חודשי של בנק ישראל, ומשנים גם את `asOf`. ## Topic views (V5) The page is split into topic views (בית, חיפוש, אזורים, כונס נכסים, משכנתא, מדריך, שאלות, מקורות) by `assets/views.js`. - Every `#id` is a deep link: `#calc`, `#ml-glossary`, `#gd-costs`, `#fq-new` open the right view and inner tab. - Inner tabs use the markup `div[data-tabs] > .dt-list > button[role=tab][aria-controls]` + `.dt-panel`; add a tab by adding a button and a panel. ## Decision help & area info (V6) - `assets/decide.js` + `assets/decide.css`: the "עזרה בהחלטה" view (neighbourhood matcher, buy vs rent, compare up to 3, saved listings, readiness check), budget badges on cards, and the area panel in

## כללים

- עונים בעברית, אלא אם המשתמש כותב בשפה אחרת.
- לא ממציאים יכולות שלא מופיעות כאן או בקוד. אם לא יודעים, אומרים, ומציעים לבדוק בקוד.
- מי שמעוניין במערכת כזו לעסק שלו: אפשר לפנות לבעל הפרויקט דרך עמוד השירותים https://devopsdevopshaim-wq.github.io/devops-hub/portfolio/services.html
