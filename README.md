# BuildCare AI 🏢🤖

פלטפורמת Web חכמה לניהול ואחזקת בנייני מגורים, תקלות שירות, ועדי בתים, ספקים, כספים ודשבורד אנליטיקה מבוסס AI.

---

## מבנה הפרויקט

```text
BuildCare-AI/
├── frontend/                   # אפליקציית React + Vite (RTL עברית)
│   ├── Dockerfile              # תמונת פיתוח (Vite dev server)
│   ├── Dockerfile.prod         # תמונת ייצור Multi-Stage (Vite build + Caddy)
│   └── Caddyfile               # מתווך (Reverse Proxy) + HTTPS אוטומטי
├── backend/                    # שרת API ב-Python (FastAPI) המתחבר ל-Supabase
│   ├── Dockerfile              # תמונת פיתוח (uvicorn --reload)
│   └── Dockerfile.prod         # תמונת ייצור (ללא reload, תומך במשתנה PORT)
├── tests/                      # בדיקות מערכת ואינטגרציה ב-Playwright (TC-01 עד TC-10)
│   ├── e2e.spec.js
│   ├── playwright.config.js
│   └── package.json
├── .claude/                    # תצורת עבודה מקצועית עם AI (אכיפת הרשאות, rules, skill, hook)
│   ├── settings.json           # כללי allow / ask / deny (חסימת .env) וחיבור hooks
│   ├── hooks/protect-env.sh    # PreToolUse hook החוסם עריכת קובצי סודות
│   ├── rules/                  # כללים ממוקדי-נתיב ל-Backend ול-Frontend
│   └── skills/pr-ready/        # Skill צוותי לבקרת איכות לפני Pull Request
├── docs/                       # תיעוד פרויקט, פריסה ושימוש מקצועי ב-AI
│   ├── DEPLOYMENT.md           # מדריך פריסה לייצור, עדכון, שחזור ומסירה ללקוח
│   ├── AI_USAGE.md             # 4 דוגמאות מקצועיות ומעשיות לשימוש בכלי AI בפיתוח
│   └── wiki_templates.md       # תבניות Wiki, UML, רטרוספקטיבה ומדריך למשתמש
├── CLAUDE.md                   # הנחיות צוותיות ל-Claude Code (מייבא את AGENTS.md)
├── AGENTS.md                   # הנחיות סוכן כלליות (תאימות ל-Codex ולכלי AI נוספים)
├── supabase_schema.sql         # סכמת מסד הנתונים המלאה (ספרינטים 1–3)
├── docker-compose.yml          # הרצת פיתוח מקומית (backend + frontend)
├── compose.prod.yaml           # הרצת ייצור (Caddy HTTPS ב-80/443 + backend פנימי)
├── render.yaml                 # Blueprint לפריסה מנוהלת חינמית ב-Render.com
├── .env.example                # תבנית משתני סביבה (ללא ערכים סודיים)
├── .env                        # משתני סביבה חסויים (מקומי/שרת בלבד — מוחרג ב-.gitignore)
├── .gitignore
└── README.md
```

---

## הוראות התקנה והרצה — סביבת פיתוח (Docker Compose)

### 1. הכנת מסד הנתונים ב-Supabase
העתיקו את תוכן הקובץ [`supabase_schema.sql`](./supabase_schema.sql) והריצו אותו ב-**SQL Editor** של Supabase (בחרו **Run without RLS** לסביבת הפיתוח; בסביבת ייצור הפעילו מדיניות RLS מתאימה).

### 2. הגדרת קובץ `.env`
העתיקו את `.env.example` לקובץ `.env` והזינו את פרטי ה-Supabase והמפתחות של הפרויקט:
```bash
cp .env.example .env
chmod 600 .env
```
משתנים נדרשים בקובץ `.env`:
```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_KEY=your-supabase-anon-or-service-key
STAFF_SIGNUP_CODE=choose-a-code
TOKEN_SECRET=change-me-to-a-long-random-string
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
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

## פריסה לסביבת ייצור (Production Deployment — שלב ו')

**כתובת המערכת הפרוסה (Live HTTPS — Google Cloud Run, `europe-west1`):**
* **האפליקציה החיה:** [https://buildcare-ai-aytay5ww3a-ew.a.run.app](https://buildcare-ai-aytay5ww3a-ew.a.run.app)
* **בדיקת תקינות (Health Check):** [https://buildcare-ai-aytay5ww3a-ew.a.run.app/api/health](https://buildcare-ai-aytay5ww3a-ew.a.run.app/api/health)
* **תיעוד API (Swagger):** [https://buildcare-ai-aytay5ww3a-ew.a.run.app/docs](https://buildcare-ai-aytay5ww3a-ew.a.run.app/docs)

המערכת תומכת גם בפריסה עצמאית נוספת בענן ללא תלות במחשב המפתח (פירוט מלא ב-[`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md)):

### מסלול א' (מומלץ): שרת Ubuntu בענן (Azure for Students VM) עם `compose.prod.yaml` + Caddy
רק הממשק הקדמי (`Caddy`) חשוף לשערי `80` ו-`443`; השירות האחורי (`backend:8000`) נגיש ברשת הפנימית בלבד והפניות עוברות בנתיב יחסי `/api/*`.

```bash
# 1. שכפול והגדרת סודות בשרת בלבד
git clone https://github.com/hillelag/BuildCare-AI.git
cd BuildCare-AI
cp .env.example .env
chmod 600 .env
nano .env   # הזנת SUPABASE_URL, SUPABASE_KEY, STAFF_SIGNUP_CODE, TOKEN_SECRET, APP_DOMAIN

# 2. אימות תקינות והפעלה בייצור
docker compose -f compose.prod.yaml config --quiet
docker compose -f compose.prod.yaml up -d --build
docker compose -f compose.prod.yaml ps

# 3. בדיקת תקינות לאחר פריסה
curl -I https://<APP_DOMAIN>
curl https://<APP_DOMAIN>/api/health
docker compose -f compose.prod.yaml logs --tail=100
```

### מסלול ב' (חלופה מנוהלת חינמית): Render.com Blueprint
הקובץ [`render.yaml`](./render.yaml) מגדיר אוטומטית את שירות ה-Backend (`Docker` על בסיס `backend/Dockerfile.prod`) ואת ה-Frontend (`Static Site` עם Vite build ו-HTTPS אוטומטי). יש לחבר את המאגר ב-[Render Blueprints](https://dashboard.render.com/blueprints) ולהזין את המשתנים הסודיים במסך ההגדרות.

### עדכון גרסה ושחזור (Rollback)
```bash
git fetch --tags
git checkout v1.1.0
docker compose -f compose.prod.yaml up -d --build
```
במקרה של תקלה חוזרים לתג הקודם (`git checkout v1.0.0`) ובונים מחדש.

---

## הרצת בדיקות מערכת ואינטגרציה (Playwright — שלב ה' ואימות פריסה)

לאחר שהמערכת רצה ב-Docker (`http://localhost:5173` ו-`http://localhost:8000`), הריצו את 10 בדיקות המערכת (`TC-01` עד `TC-10`) עם `STAFF_SIGNUP_CODE` התואם לקובץ `.env`:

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

**הרצת הבדיקות מול סביבת הייצור הפרוסה (Post-Deploy Verification):**
```bash
cd tests
BASE_URL=https://<your-deployed-domain> STAFF_SIGNUP_CODE=<your-staff-code> npx playwright test
```

---

## עבודה מקצועית עם כלי AI (שלב ו')

המאגר כולל תצורת עבודה מלאה ל-Claude Code ול-Codex לפי המדריך המעשי של הקורס:
* [`CLAUDE.md`](./CLAUDE.md) ו-[`AGENTS.md`](./AGENTS.md) — הנחיות קצרות וממוקדות (פקודות, מוסכמות ומלכודות ידועות בפרויקט).
* [`.claude/settings.json`](./.claude/settings.json) ו-[`.claude/hooks/protect-env.sh`](./.claude/hooks/protect-env.sh) — אכיפה דטרמיניסטית (`deny` + `PreToolUse` hook עם `exit 2`) המונעת קריאה או עריכה של קובצי `.env`.
* [`.claude/rules/`](./.claude/rules) — כללים ממוקדי-נתיב עבור `backend/` ו-`frontend/`.
* [`.claude/skills/pr-ready/SKILL.md`](./.claude/skills/pr-ready/SKILL.md) — תהליך `/pr-ready` מובנה לאימות בנייה, סריקת סודות ווידוא קישורי `AB#` לפני Pull Request.

פירוט 4 הדוגמאות המעשיות של השימוש ב-AI ותרומתן לתהליך הפיתוח מופיע ב-[`docs/AI_USAGE.md`](./docs/AI_USAGE.md) ובעמוד ה-Wiki `שימוש מקצועי ב-AI בפיתוח`.

---

## מדיניות עבודה ב-Git ו-Pull Requests (PR Policy)

1. אין לדחוף ישירות ל-`main`; כל משימה מפותחת בענף נפרד (`feature/<task-id>-<short-description>`).
2. בכל הודעת Commit מציינים את מזהה המשימה ב-Azure Boards (`AB#<id>`).
3. בכל Pull Request מציינים `Fixes AB#<id>` וממתינים לאישור (Code Review) לפני מיזוג ל-`main`.
