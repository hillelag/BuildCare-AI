# BuildCare AI 🏢🤖

פלטפורמת Web חכמה לניהול ואחזקת בנייני מגורים, תקלות שירות, ועדי בתים, ספקים, כספים ודשבורד אנליטיקה מבוסס AI.

---

## מבנה הפרויקט

```text
BuildCare-AI/
├── frontend/               # אפליקציית React + Vite (RTL עברית)
│   └── Dockerfile
├── backend/                # שרת API ב-Python (FastAPI) המתחבר ל-Supabase
│   └── Dockerfile
├── tests/                  # בדיקות מערכת ואינטגרציה ב-Playwright (TC-01 עד TC-10)
│   ├── e2e.spec.js
│   ├── playwright.config.js
│   └── package.json
├── docs/                   # תבניות Wiki, UML, רטרוספקטיבה ומדריך למשתמש
│   └── wiki_templates.md
├── supabase_schema.sql     # סכמת מסד הנתונים המלאה (ספרינטים 1–3)
├── docker-compose.yml      # הגדרת המיכלים (backend + frontend)
├── .env.example            # תבנית משתני סביבה
├── .env                    # משתני סביבה חסויים (לוקאלי בלבד - ב-.gitignore)
├── .gitignore
└── README.md
```

---

## הוראות התקנה והרצה (Docker Compose)

### 1. הכנת מסד הנתונים ב-Supabase
העתיקו את תוכן הקובץ [`supabase_schema.sql`](./supabase_schema.sql) והריצו אותו ב-**SQL Editor** של Supabase (בחרו **Run without RLS** לסביבת הפיתוח).

### 2. הגדרת קובץ `.env`
העתיקו את `.env.example` לקובץ `.env` והזינו את פרטי ה-Supabase של הפרויקט:
```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_KEY=your-supabase-publishable-or-anon-key
STAFF_SIGNUP_CODE=choose-a-code
BACKEND_PORT=8000
FRONTEND_PORT=5173
VITE_API_URL=http://localhost:8000
```

### 3. בנייה והרצה עם Docker
מהתיקייה הראשית של הפרויקט הריצו:
```bash
docker compose up --build
```
* **Frontend:** [http://localhost:5173](http://localhost:5173)
* **Backend API (Swagger):** [http://localhost:8000/docs](http://localhost:8000/docs)
* **Health Check:** [http://localhost:8000/api/health](http://localhost:8000/api/health)

---

## הרצת בדיקות מערכת ואינטגרציה (Playwright — שלב ה')

לאחר שהמערכת רצה ב-Docker (`http://localhost:5173` ו-`http://localhost:8000`), יש להריץ את הבדיקות עם משתנה הסביבה `STAFF_SIGNUP_CODE` (תואם לערך שהוגדר בקובץ `.env`), כיוון שהקמת בניין (`TC-04`, `TC-05`) דורשת התחברות כמנהל תפעול (`ops`):

**macOS / Linux / Git Bash:**
```bash
cd tests
npm install
npx playwright install chromium
STAFF_SIGNUP_CODE=<your-staff-code> npx playwright test
```

**Windows (PowerShell):**
```powershell
cd tests
npm install
npx playwright install chromium
$env:STAFF_SIGNUP_CODE="<your-staff-code>"
npx playwright test
```
הבדיקות (`tests/e2e.spec.js`) מריצות 10 תרחישים מלאים (`TC-01` עד `TC-10`) מול המערכת החיה ו-Supabase.

---

## מדיניות עבודה ב-Git ו-Pull Requests (PR Policy)

1. אין לדחוף ישירות ל-`main`; כל משימה מפותחת בענף נפרד (`feature/<task-id>-<short-description>`).
2. בכל הודעת Commit מציינים את מזהה המשימה ב-Azure Boards (`AB#<id>`).
3. בכל Pull Request מציינים `Fixes AB#<id>` וממתינים לאישור (Code Review) לפני מיזוג ל-`main`.
