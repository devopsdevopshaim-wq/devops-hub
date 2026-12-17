# חרט — התוכנה למחשב (cad-desktop)

אורזת את `cad-studio/` כתוכנת Windows (Electron 44). האתר מועתק לתוך התוכנה ומוגש מקומית בכתובת `harat://app/`, ולכן הכול עובד בלי אינטרנט: קבצי STEP, חישובי CNC, שמירה, ושליחה למכונה ביציאה טורית (Web Serial, עם חלון לבחירת היציאה).

```bash
cd cad-desktop
npm ci
npm start          # מעתיק את האתר ומפעיל
npm run dist:win   # בונה התקנה (Windows)
xvfb-run -a npm test   # בדיקת עשן בלינוקס: נטען בלי אינטרנט, הסכם, מסלול CNC, WebAssembly
```

ההתקנה (NSIS) בעברית, מציגה את הסכם הרישיון (`cad-studio/legal/eula-installer.txt`) ומאפשרת לבחור תיקייה. בתוכנה הארוזה כלי הפיתוח כבויים. התוכנה פונה לאינטרנט רק לשרת הרישיונות (`spider-auth.devopsdevopshaim.workers.dev`), מהתהליך הראשי, ורק כשיש ניסיון או רישיון או כשמפעילים אחד (עדכוני הרכיבים של Chromium כבויים). מזהה המחשב: SHA-256 של מזהה מערכת ההפעלה (Windows MachineGuid, macOS IOPlatformUUID, Linux machine-id) עם מלח של חרט. לדף מותרות רק שלוש פעולות: `ht-trial`, `ht-activate`, `ht-check`.

הבנייה וההפצה: `.github/workflows/harat-desktop.yml` (windows-latest). כל ריצה יוצרת release בשם `harat-v<גרסה>` ומעדכנת את `harat-latest`, שהקישור הקבוע שלו משמש את כפתור ההורדה באתר.

מה עוד לא קיים: חתימה דיגיטלית של ההתקנה (תעודת Code Signing), ועדכון אוטומטי.

© 2025-2026 חיים קריספין · פריים מגנטים. כל הזכויות שמורות.
