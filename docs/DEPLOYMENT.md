# מדריך פריסת המערכת (Deployment) ומסירה ללקוח — BuildCare AI

מסמך זה מתעד את מערך הפריסה של **BuildCare AI** מסביבת הפיתוח המקומית לסביבת ייצור נגישה ללקוח ללא תלות במחשב הפיתוח של הסטודנט, בהתאם למדריך הפריסה של הקורס.

---

## 1. ארכיטקטורת סביבת הייצור

בניגוד לסביבת הפיתוח (`docker-compose.yml` עם `vite dev`, `--reload` וקישורי תיקיות מקומיים), סביבת הייצור מוגדרת בקובץ נפרד [`compose.prod.yaml`](../compose.prod.yaml):

```text
[Client Browser (HTTPS 443)]
            │
            ▼
┌───────────────────────────────────────────┐
│  frontend (Caddy 2 + Static React Build)  │  ← Ports 80, 443 exposed
│  • /api/*  ──reverse_proxy──► backend:8000│
│  • /*      ──file_server────► /srv (dist) │
└───────────────────────────────────────────┘
            │ Internal Docker network only
            ▼
┌───────────────────────────────────────────┐
│  backend (FastAPI + Uvicorn)              │  ← Expose 8000 (internal only)
│  • No --reload, no bind mounts            │
│  • Connects to Supabase & Gemini API      │
└───────────────────────────────────────────┘
```

### התאמות קוד שבוצעו עבור ייצור
1. **נתיבים יחסיים ב-Frontend (`frontend/src/App.jsx`):** שינוי הגדרת `API_URL` ל-`import.meta.env.VITE_API_URL ?? "http://localhost:8000"` כך שבבניית הייצור (`VITE_API_URL=""`) כל הקריאות עוברות בנתיב יחסי `/api/...` אל המתווך (`Caddy`), בלי תלות ב-`localhost:8000`.
2. **תמונת Frontend דו-שלבית (`frontend/Dockerfile.prod` + `frontend/Caddyfile`):** שלב ראשון בונה את קובצי ה-Static עם `vite build`, ושלב שני מריץ `caddy:2-alpine` המגיש את `/srv`, מפנה `/api/*` אל `backend:8000`, ומנפיק תעודת HTTPS אוטומטית (Let's Encrypt) בעת הגדרת `APP_DOMAIN`.
3. **תמונת Backend נקייה (`backend/Dockerfile.prod`):** מריצה `uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}` ללא `--reload`, תומכת גם ב-Docker Compose (`8000`) וגם בפלטפורמות ענן מנוהלות (`Render` / `Cloud Run`).
4. **הפרדת סודות מוחלטת:** [`.gitignore`](../.gitignore) מחריג `.env` ו-`.env.*` (ומשאיר רק `!.env.example`); הערכים האמיתיים מוחזקים בשרת בלבד עם `chmod 600 .env`.

---

## 2. מסלול א' (מומלץ): פריסה על שרת Ubuntu ב-Azure for Students

### א. הכנת השרת וכללי רשת (NSG)
1. יצירת מכונה וירטואלית Ubuntu 24.04 LTS קטנה (למשל `Standard_B1s`) ב-[Azure Portal](https://portal.azure.com) במסלול **Azure for Students** (\$100 זיכוי לשנה).
2. הגדרת שערי רשת (Inbound Rules):
   - `22` (SSH) — מוגבל לכתובת ה-IP של המנהל בלבד.
   - `80` (HTTP) — פתוח לציבור (נדרש גם לאימות Let's Encrypt והפניה ל-HTTPS).
   - `443` (HTTPS) — פתוח לציבור.
   - **שער `8000` נשאר סגור לציבור!**
3. הפניית רשומת `A` ב-DNS מהדומיין (למשל `buildcare.example.com`) לכתובת ה-IP הציבורית של השרת.

### ב. התקנה והרצה על השרת
```bash
ssh azureuser@<SERVER_IP>
sudo apt update && sudo apt install -y git

# התקנת Docker Engine + Compose Plugin לפי המדריך הרשמי של Docker לאובונטו
# https://docs.docker.com/engine/install/ubuntu/
sudo docker version
sudo docker compose version

# שכפול הקוד והגדרת סודות בשרת בלבד
git clone https://github.com/hillelag/BuildCare-AI.git
cd BuildCare-AI
cp .env.example .env
chmod 600 .env
nano .env
# יש למלא: SUPABASE_URL, SUPABASE_KEY, STAFF_SIGNUP_CODE, TOKEN_SECRET, GEMINI_API_KEY, APP_DOMAIN

# אימות והפעלה
sudo docker compose -f compose.prod.yaml config --quiet
sudo docker compose -f compose.prod.yaml up -d --build
sudo docker compose -f compose.prod.yaml ps
```

> **הערה:** אם אין דומיין זמין, ניתן לבצע בדיקה זמנית על כתובת השרת ב-HTTP בלבד (השארת `APP_DOMAIN` ריק מפעילה את Caddy על `:80`), **ללא הזנת נתוני לקוח או סיסמאות אמיתיות**. למסירה רשמית יש להגדיר דומיין עם HTTPS.

---

## 3. מסלול ב' (חלופה חינמית ללא VM): פריסה ב-Render.com

המאגר כולל קובץ [`render.yaml`](../render.yaml) המגדיר פריסה אוטומטית של שני שירותים עם תעודת HTTPS מנוהלת:
1. היכנסו ל-[Render Dashboard → Blueprints](https://dashboard.render.com/blueprints) וחברו את המאגר `hillelag/BuildCare-AI`.
2. Render תזהה אוטומטית את שני השירותים:
   - `buildcare-ai-backend` (Docker Web Service, Health Check: `/api/health`)
   - `buildcare-ai-frontend` (Static Site עם `VITE_API_URL` המקושר אוטומטית לכתובת ה-HTTPS של ה-Backend)
3. הזינו בממשק Render את המשתנים הסודיים (`SUPABASE_URL`, `SUPABASE_KEY`, `STAFF_SIGNUP_CODE`, `GEMINI_API_KEY`; `TOKEN_SECRET` מיוצר אוטומטית).
4. **מגבלת מסלול חינמי:** שירות ה-Backend ב-Render Free עשוי להירדם לאחר 15 דקות ללא פעילות ולהתעורר בבקשה הראשונה (~30–50 שניות).

---

## 4. בדיקות לאחר הפריסה (Post-Deployment Verification)

יש לבצע ממחשב אחר / דפדפן חיצוני:
```bash
# 1. בדיקת כותרות HTTPS והאתר
curl -I https://<APP_DOMAIN>

# 2. בדיקת תקינות השרת והחיבור ל-Supabase
curl https://<APP_DOMAIN>/api/health

# 3. בדיקת יומני המכולות (לוודא שאין שגיאות ואין הדלפת סודות)
sudo docker compose -f compose.prod.yaml logs --tail=100

# 4. הרצת מערך בדיקות Playwright (TC-01 עד TC-10) מול סביבת הייצור
cd tests
BASE_URL=https://<APP_DOMAIN> STAFF_SIGNUP_CODE=<code-from-.env> npx playwright test
```

צ'קליסט ידני:
- [ ] פתיחת האתר מדפדפן חיצוני ב-HTTPS ואימות סטטוס `Backend: מחובר ופעיל` ו-`Supabase: מחובר`.
- [ ] הרשמה והתחברות כדייר וכמנהל תפעול (עם `STAFF_SIGNUP_CODE`).
- [ ] פעולת קריאה וכתיבה (פתיחת קריאת שירות ושמירה ב-Supabase).
- [ ] בדיקת סיווג AI (עם Gemini או Fallback למילות מפתח).
- [ ] אימות הרשאות (דייר רואה רק לשוניות דייר וחיובים שלו; `POST /api/buildings` נדחה ללא `ops`).

---

## 5. עדכון גרסה, גיבוי ושחזור (Release, Backup & Rollback)

### עדכון לגרסה חדשה (Tag)
```bash
git fetch --tags
git checkout v1.1.0
sudo docker compose -f compose.prod.yaml up -d --build
sudo docker compose -f compose.prod.yaml ps
```

### שחזור (Rollback)
אם מתגלה תקלה לאחר עדכון:
```bash
git checkout v1.0.0
sudo docker compose -f compose.prod.yaml up -d --build
```
> שימו לב: חזרה לתג קודם מחזירה את קוד האפליקציה בלבד ואינה מבטלת אוטומטית שינויים בסכמת מסד הנתונים. לפני כל שינוי בסכמה (`supabase_schema.sql`) יש לבצע גיבוי (Export / pg_dump) ב-Supabase.

### תקלות שכיחות ופתרונן
| תקלה | בדיקה ופתרון |
|---|---|
| האתר לא נפתח | בדקו DNS, שערי רשת (`80`/`443` פתוחים ב-NSG), ומצב מכולות (`docker compose -f compose.prod.yaml ps`) |
| שגיאת 502 מהמתווך | בדקו שה-`backend` רץ ומאזין ל-`8000` (`logs backend`) |
| שגיאת חיבור ל-Supabase | בדקו `SUPABASE_URL`/`SUPABASE_KEY` ב-`.env` ומדיניות RLS, וודאו שהפרויקט ב-Supabase לא הושהה מחוסר פעילות |
| שינוי ספריות לא נכנס | יש להריץ `up -d --build` (בנייה מחדש), לא רק `restart` |

---

## 6. תיעוד מסירה ללקוח ולצוות (פרק 8 במדריך הפריסה)

### מה נמסר ללקוח
- **כתובת האתר המאובטחת (Live HTTPS):** [https://buildcare-ai-aytay5ww3a-ew.a.run.app](https://buildcare-ai-aytay5ww3a-ew.a.run.app)
  - בדיקת תקינות: [https://buildcare-ai-aytay5ww3a-ew.a.run.app/api/health](https://buildcare-ai-aytay5ww3a-ew.a.run.app/api/health)
  - תיעוד Swagger: [https://buildcare-ai-aytay5ww3a-ew.a.run.app/docs](https://buildcare-ai-aytay5ww3a-ew.a.run.app/docs)
- **הוראות כניסה והרשמה:** דיירים נרשמים עצמאית; מנהלי תפעול ונציגי ועד נרשמים עם `STAFF_SIGNUP_CODE` הנמסר בערוץ מאובטח נפרד (לעולם לא במסמך ציבורי).
- **מדריך שימוש קצר:** עמוד ה-Wiki `מדריך למשתמש` (כולל צילומי מסך לכל תפקיד).
- **אנשי קשר לתמיכה:** צוות BuildCare AI (מתן כרמל – PO, הלל אהרן גבאי – Scrum Master, דוד נאור, שמואל חיים לווין).
- **מגבלות זמינות:** השירות פועל בענן **Google Cloud Run (Starter Tier, אזור `europe-west1`)** עם הצפנת HTTPS מנוהלת (מקסימום instance אחד, Scale-to-Zero בעת חוסר פעילות — עלייה ראשונה לוקחת שניות בודדות). במסלול החינמי של Supabase מסד הנתונים עשוי להשהות פעילות לאחר כשבוע ללא שימוש.

### מה מתועד לצוות
- **גרסה פרוסה:** `v1.1.0` (`AB#2011` — המשך ל-`v1.0.0` שנסגרה בספרינטים 1–3).
- **מועד הפריסה:** 29/12/2026 (`buildcare-ai-00001-64s`, סטטוס `Ready: True`).
- **שירותי הענן:** Google Cloud Run (`europe-west1`, שירות מאוחד המגיש את ה-React Static Bundle ואת ה-FastAPI `/api/*` מאותה כתובת HTTPS) + Supabase (PostgreSQL) + Google Gemini API. בנוסף שמורים במאגר מסלולי הפריסה החלופיים ל-Azure VM (`compose.prod.yaml` + Caddy) ול-Render.com (`render.yaml`).
- **הוראות הפעלה, עדכון ושחזור:** מתועדות במסמך זה וב-[`README.md`](../README.md).
- **הגדרות גיבוי ושחזור:** גיבוי סכמה ב-`supabase_schema.sql` וייצוא נתונים מ-Supabase לפני כל מיגרציה; שחזור גרסה ב-Cloud Run מתבצע באמצעות ניתוב תעבורה ל-revision קודם או פריסת תג Git קודם.
