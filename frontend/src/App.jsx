import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export default function App() {
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState("");
  const [checks, setChecks] = useState([]);
  const [checksError, setChecksError] = useState("");
  const [author, setAuthor] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [checksCount, setChecksCount] = useState(null);

  async function fetchHealth() {
    setHealthError("");
    try {
      const res = await fetch(`${API_URL}/api/health`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setHealth(data);
    } catch (err) {
      setHealth(null);
      setHealthError(`לא ניתן להתחבר ל-Backend (${err.message})`);
    }
  }

  async function fetchChecks() {
    setChecksError("");
    try {
      const res = await fetch(`${API_URL}/api/checks`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || `HTTP ${res.status}`);
      }
      setChecks(data.items || []);
    } catch (err) {
      setChecksError(err.message);
    }
  }

  async function fetchChecksCount() {
    setFeedback("");
    try {
      const res = await fetch(`${API_URL}/api/checks/count`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || `HTTP ${res.status}`);
      }
      setChecksCount(data.count);
      setFeedback(`סה"כ רשומות ב-Supabase: ${data.count}`);
    } catch (err) {
      setFeedback(`שגיאה בספירת רשומות: ${err.message}`);
    }
  }

  async function fetchLatestCheck() {
    setFeedback("");
    try {
      const res = await fetch(`${API_URL}/api/checks/latest`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || `HTTP ${res.status}`);
      }
      if (data.item) {
        setFeedback(`רשומה אחרונה: ${data.item.author} — "${data.item.message}"`);
      } else {
        setFeedback("אין רשומות במסד הנתונים עדיין.");
      }
    } catch (err) {
      setFeedback(`שגיאה בשליפת רשומה אחרונה: ${err.message}`);
    }
  }

  async function fetchCheckAuthors() {
    setFeedback("");
    try {
      const res = await fetch(`${API_URL}/api/checks/authors`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || `HTTP ${res.status}`);
      }
      if (data.authors && data.authors.length > 0) {
        setFeedback(`אנשי צוות ששלחו בדיקות (${data.count}): ${data.authors.join(", ")}`);
      } else {
        setFeedback("אין אנשי צוות רשומים עדיין.");
      }
    } catch (err) {
      setFeedback(`שגיאה בשליפת אנשי צוות: ${err.message}`);
    }
  }

  useEffect(() => {
    fetchHealth();
    fetchChecks();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!author.trim() || !message.trim()) return;

    setLoading(true);
    setFeedback("");
    try {
      const res = await fetch(`${API_URL}/api/checks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ author, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || `HTTP ${res.status}`);
      }
      setMessage("");
      setFeedback("הרשומה נשמרה בהצלחה ב-Supabase!");
      await fetchChecks();
    } catch (err) {
      setFeedback(`שגיאה בשמירה: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container">
      <header className="header">
        <span className="badge">שלב ג1 — תשתית בסיס</span>
        <h1>BuildCare AI</h1>
        <p>פלטפורמת Web חכמה לניהול ואחזקת בנייני מגורים</p>
      </header>

      <section className="grid">
        <div className="card">
          <h2>סטטוס שרת Backend (FastAPI)</h2>
          {health ? (
            <span className="status-pill status-ok">מחובר ופעיל</span>
          ) : (
            <span className="status-pill status-err">לא זמין</span>
          )}
          <p className="muted">
            {healthError || `כתובת API: ${API_URL}`}
          </p>
        </div>

        <div className="card">
          <h2>סטטוס בסיס נתונים (Supabase)</h2>
          {health?.supabase_connected ? (
            <span className="status-pill status-ok">מחובר למסד הנתונים</span>
          ) : (
            <span className="status-pill status-warn">ממתין להגדרה</span>
          )}
          <p className="muted">
            {health?.database_message || "בודק חיבור לבסיס הנתונים..."}
          </p>
        </div>
      </section>

      <section className="card">
        <h2>בדיקת תשתית מקצה לקצה (כתיבה ל-Supabase)</h2>
        <form className="form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="author">שם איש הצוות</label>
            <input
              id="author"
              type="text"
              placeholder="למשל: הלל"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="message">הודעת בדיקה</label>
            <input
              id="message"
              type="text"
              placeholder="למשל: בדיקת חיבור Docker + FastAPI + Supabase"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
            />
          </div>
          <div className="actions">
            <button type="submit" disabled={loading}>
              {loading ? "שולח..." : "שלח ושמור ב-Supabase"}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                fetchHealth();
                fetchChecks();
              }}
            >
              רענן סטטוס ונתונים
            </button>
            <button
              type="button"
              className="secondary"
              onClick={fetchChecksCount}
            >
              ספור רשומות ב-Supabase{checksCount !== null ? ` (${checksCount})` : ""}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={fetchLatestCheck}
            >
              שלוף רשומה אחרונה
            </button>
            <button
              type="button"
              className="secondary"
              onClick={fetchCheckAuthors}
            >
              הצג אנשי צוות פעילים
            </button>
          </div>
          {feedback && <p className="muted">{feedback}</p>}
        </form>
      </section>

      <section className="card">
        <h2>רשומות אחרונות מבסיס הנתונים (קריאה מ-Supabase)</h2>
        {checksError ? (
          <p className="muted">{checksError}</p>
        ) : checks.length === 0 ? (
          <p className="muted">אין רשומות עדיין. שלחו הודעת בדיקה ראשונה למעלה.</p>
        ) : (
          <ul className="list">
            {checks.map((item) => (
              <li key={item.id} className="list-item">
                <div className="list-item-head">
                  <strong>{item.author}</strong>
                  <span>
                    {item.created_at
                      ? new Date(item.created_at).toLocaleString("he-IL")
                      : ""}
                  </span>
                </div>
                <div>{item.message}</div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}