import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

const TOKEN_KEY = "buildcare_token";

const TABS = [
  { id: "dashboard", label: "דשבורד KPIs" },
  { id: "auth", label: "הזדהות ומשתמשים" },
  { id: "buildings", label: "בניינים ודירות" },
  { id: "requests", label: "קריאות שירות ו-AI" },
  { id: "vendors", label: "ספקים" },
  { id: "community", label: "לוח מודעות וכספים" },
];

// Screens per role (AB#1581). Guests (not logged in) keep the full demo view.
const ROLE_TABS = {
  tenant: ["auth", "requests", "community"],
  committee: ["dashboard", "auth", "buildings", "requests", "vendors", "community"],
  ops: ["dashboard", "auth", "buildings", "requests", "vendors", "community"],
};

const ROLE_LABELS = { tenant: "דייר", committee: "נציג ועד בית", ops: "מנהל תפעול" };

function allowedTabsFor(user) {
  if (!user) return TABS.map((t) => t.id);
  return ROLE_TABS[user.role] || ["auth"];
}

export default function App() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [health, setHealth] = useState(null);
  const [summary, setSummary] = useState(null);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  // Auth state (Sprint 1)
  const [currentUser, setCurrentUser] = useState(null);
  const [regForm, setRegForm] = useState({ full_name: "", email: "", password: "", role: "tenant", apartment_label: "", staff_code: "" });
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });

  // Buildings & Apartments state (Sprint 1)
  const [buildings, setBuildings] = useState([]);
  const [buildingForm, setBuildingForm] = useState({ name: "", address: "", floors: 4, units_per_floor: 2 });
  const [selectedApartments, setSelectedApartments] = useState([]);
  const [selectedBuildingName, setSelectedBuildingName] = useState("");
  const [buildingError, setBuildingError] = useState("");

  // Service Requests & AI state (Sprints 2 & 3)
  const [requests, setRequests] = useState([]);
  const [reqForm, setReqForm] = useState({ building_id: "", apartment_label: "", title: "", description: "", location: "לובי" });
  const [aiPreview, setAiPreview] = useState(null);
  const [statusFilter, setStatusFilter] = useState("הכל");
  const [priorityFilter, setPriorityFilter] = useState("הכל");
  const [requestScope, setRequestScope] = useState("all");
  const [buildingFilter, setBuildingFilter] = useState("");
  const [vendorSelection, setVendorSelection] = useState({});

  // Vendors state (Sprint 2)
  const [vendors, setVendors] = useState([]);
  const [vendorForm, setVendorForm] = useState({ name: "", specialty: "אינסטלציה", phone: "", rating: 5 });
  const [vendorSpecialtyQuery, setVendorSpecialtyQuery] = useState("");
  const [vendorSearchResults, setVendorSearchResults] = useState(null);

  // Announcements & Billing state (Sprint 3)
  const [announcements, setAnnouncements] = useState([]);
  const [annForm, setAnnForm] = useState({ building_id: "", title: "", body: "", author: "ועד הבית", is_urgent: false });
  const [charges, setCharges] = useState([]);
  const [chargeForm, setChargeForm] = useState({ apartment_label: "דירה 1", title: "דמי ועד חודשיים", amount: 350 });

  function notify(type, text) {
    setFeedback({ type, text });
  }

  async function apiFetch(path, options = {}, authToken = localStorage.getItem(TOKEN_KEY)) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const res = await fetch(`${API_URL}${path}`, { ...options, headers });
    const data = await res.json();
    if (res.status === 401 && authToken) {
      // Token expired or invalid: drop the session so the user can log in again
      clearSession();
    }
    if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);
    return data;
  }

  function buildRequestsPath(scope = requestScope, bId = buildingFilter) {
    const params = new URLSearchParams();
    if (scope && scope !== "all") params.set("scope", scope);
    if (scope === "building" && bId) params.set("building_id", bId);
    const qs = params.toString();
    return qs ? `/api/requests?${qs}` : "/api/requests";
  }

  async function loadRequests(scope = requestScope, bId = buildingFilter) {
    try {
      const data = await apiFetch(buildRequestsPath(scope, bId));
      setRequests(data.items || []);
    } catch (err) {
      setRequests([]);
      notify("err", err.message);
    }
  }

  function saveSession(user, newToken) {
    localStorage.setItem(TOKEN_KEY, newToken);
    setCurrentUser(user);
    const nextScope = user.role === "tenant" ? "mine" : "all";
    setRequestScope(nextScope);
    setBuildingFilter("");
    const allowed = allowedTabsFor(user);
    setActiveTab(allowed.includes("dashboard") ? "dashboard" : allowed[0]);
    return nextScope;
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    setCurrentUser(null);
    setRequestScope("all");
    setBuildingFilter("");
  }

  function handleLogout() {
    clearSession();
    setActiveTab("auth");
    notify("ok", "התנתקת מהמערכת");
    loadRequests("all", "");
  }

  async function restoreSession() {
    const saved = localStorage.getItem(TOKEN_KEY);
    if (!saved) return "all";
    try {
      const data = await apiFetch("/api/auth/me", {}, saved);
      return saveSession(data.user, saved);
    } catch {
      clearSession();
      return "all";
    }
  }

  async function loadBilling() {
    try {
      const bil = await apiFetch("/api/billing");
      setCharges(bil.items || []);
    } catch {
      // handled per-call
    }
  }

  async function loadAll(scopeOverride = requestScope, buildingOverride = buildingFilter) {
    try {
      const h = await apiFetch("/api/health");
      setHealth(h);
    } catch {
      setHealth(null);
    }
    try {
      const [sum, bld, reqs, vnd, ann, bil] = await Promise.allSettled([
        apiFetch("/api/dashboard/summary"),
        apiFetch("/api/buildings"),
        apiFetch(buildRequestsPath(scopeOverride, buildingOverride)),
        apiFetch("/api/vendors"),
        apiFetch("/api/announcements"),
        apiFetch("/api/billing"),
      ]);
      if (sum.status === "fulfilled") setSummary(sum.value);
      if (bld.status === "fulfilled") setBuildings(bld.value.items || []);
      if (reqs.status === "fulfilled") setRequests(reqs.value.items || []);
      if (vnd.status === "fulfilled") setVendors(vnd.value.items || []);
      if (ann.status === "fulfilled") setAnnouncements(ann.value.items || []);
      if (bil.status === "fulfilled") setCharges(bil.value.items || []);
    } catch {
      // handled per-call
    }
  }

  useEffect(() => {
    restoreSession().then((initialScope) => loadAll(initialScope, ""));
  }, []);

  useEffect(() => {
    loadBilling();
  }, [currentUser]);
  const visibleTabs = TABS.filter((t) => allowedTabsFor(currentUser).includes(t.id));
  const canManageRequests = !currentUser || currentUser.role !== "tenant";

  useEffect(() => {
    if (!allowedTabsFor(currentUser).includes(activeTab)) setActiveTab(visibleTabs[0]?.id || "auth");
  }, [currentUser, activeTab]);

  async function handleRegister(e) {
    e.preventDefault();
    try {
      const data = await apiFetch("/api/auth/register", { method: "POST", body: JSON.stringify(regForm) }, "");
      const nextScope = saveSession(data.user, data.token);
      notify("ok", `נרשמת והתחברת בהצלחה: ${data.user.full_name}`);
      setRegForm({ full_name: "", email: "", password: "", role: "tenant", apartment_label: "", staff_code: "" });
      await loadAll(nextScope, "");
    } catch (err) {
      notify("err", err.message);
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    try {
      const data = await apiFetch("/api/auth/login", { method: "POST", body: JSON.stringify(loginForm) }, "");
      const nextScope = saveSession(data.user, data.token);
      notify("ok", `ברוך הבא, ${data.user.full_name} (${ROLE_LABELS[data.user.role] || data.user.role})`);
      setLoginForm({ email: "", password: "" });
      await loadAll(nextScope, "");
    } catch (err) {
      notify("err", err.message);
    }
  }

  async function handleCreateBuilding(e) {
    e.preventDefault();
    setBuildingError("");
    try {
      await apiFetch("/api/buildings", {
        method: "POST",
        body: JSON.stringify({
          ...buildingForm,
          floors: Number(buildingForm.floors),
          units_per_floor: Number(buildingForm.units_per_floor),
        }),
      });
      notify("ok", "הבניין והדירות נוצרו בהצלחה ב-Supabase!");
      setBuildingForm({ name: "", address: "", floors: 4, units_per_floor: 2 });
      await loadAll();
    } catch (err) {
      const message = err.message || "שגיאה ביצירת הבניין והדירות";
      setBuildingError(message);
      notify("err", message);
      await loadAll();
    }
  }

  async function handleViewApartments(building) {
    try {
      const data = await apiFetch(`/api/buildings/${building.id}/apartments`);
      setSelectedBuildingName(building.name);
      setSelectedApartments(data.items || []);
    } catch (err) {
      notify("err", err.message);
    }
  }

  async function handleAIClassify() {
    if (!reqForm.description.trim() && !reqForm.title.trim()) return;
    try {
      const data = await apiFetch("/api/ai/classify", {
        method: "POST",
        body: JSON.stringify({ title: reqForm.title, description: reqForm.description || reqForm.title }),
      });
      setAiPreview(data);
    } catch (err) {
      notify("err", err.message);
    }
  }

  async function handleCreateRequest(e) {
    e.preventDefault();
    try {
      const payload = {
        ...reqForm,
        building_id: reqForm.building_id ? Number(reqForm.building_id) : null,
        apartment_label: reqForm.apartment_label.trim() || "שטח ציבורי",
        reporter_name: currentUser?.full_name || "דייר",
      };
      const data = await apiFetch("/api/requests", { method: "POST", body: JSON.stringify(payload) });
      setAiPreview(data.ai_classification);
      notify("ok", `קריאת השירות נפתחה וסווגה כ-${data.ai_classification?.category || "כללי"}!`);
      setReqForm({ building_id: "", apartment_label: "", title: "", description: "", location: "לובי" });
      await loadAll();
    } catch (err) {
      notify("err", err.message);
    }
  }

  async function handleUpdateRequestStatus(id, status) {
    try {
      await apiFetch(`/api/requests/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      notify("ok", `סטטוס קריאה #${id} עודכן ל-"${status}"`);
      await loadAll();
    } catch (err) {
      notify("err", err.message);
    }
  }

  async function handleAssignVendor(id, vendorName) {
    const cleanName = (vendorName || "").trim();
    if (!cleanName) {
      notify("err", "יש לבחור ספק לפני השיוך");
      return;
    }
    try {
      await apiFetch(`/api/requests/${id}`, { method: "PATCH", body: JSON.stringify({ assigned_vendor: cleanName }) });
      notify("ok", `הספק "${cleanName}" שויך לקריאה #${id}`);
      await loadAll();
    } catch (err) {
      notify("err", err.message);
    }
  }

  async function handleCreateVendor(e) {
    e.preventDefault();
    try {
      await apiFetch("/api/vendors", {
        method: "POST",
        body: JSON.stringify({
          ...vendorForm,
          rating: Number(vendorForm.rating) || 5,
        }),
      });
      notify("ok", "הספק נוסף בהצלחה!");
      setVendorForm({ name: "", specialty: "אינסטלציה", phone: "", rating: 5 });
      setVendorSpecialtyQuery("");
      setVendorSearchResults(null);
      await loadAll();
    } catch (err) {
      notify("err", err.message);
    }
  }

  async function handleSearchVendors(e) {
    e.preventDefault();
    const cleanQuery = vendorSpecialtyQuery.trim();
    if (!cleanQuery) {
      setVendorSearchResults(null);
      return;
    }
    try {
      const data = await apiFetch(`/api/vendors?specialty=${encodeURIComponent(cleanQuery)}`);
      setVendorSearchResults(data.items || []);
    } catch (err) {
      notify("err", err.message);
    }
  }

  function handleClearVendorSearch() {
    setVendorSpecialtyQuery("");
    setVendorSearchResults(null);
  }

  async function handleCreateAnnouncement(e) {
    e.preventDefault();
    try {
      const payload = {
        ...annForm,
        building_id: annForm.building_id ? Number(annForm.building_id) : null,
      };
      await apiFetch("/api/announcements", { method: "POST", body: JSON.stringify(payload) });
      notify("ok", "ההודעה פורסמה בלוח המודעות!");
      setAnnForm({ building_id: "", title: "", body: "", author: "ועד הבית", is_urgent: false });
      await loadAll();
    } catch (err) {
      notify("err", err.message);
    }
  }

  async function handleCreateCharge(e) {
    e.preventDefault();
    try {
      await apiFetch("/api/billing", {
        method: "POST",
        body: JSON.stringify({ ...chargeForm, amount: Number(chargeForm.amount) }),
      });
      notify("ok", "החיוב נוצר בהצלחה!");
      await loadAll();
    } catch (err) {
      notify("err", err.message);
    }
  }

  async function handlePayCharge(id) {
    try {
      await apiFetch(`/api/billing/${id}/pay`, { method: "PATCH" });
      notify("ok", `חיוב #${id} שולם בהצלחה!`);
      await loadAll();
    } catch (err) {
      notify("err", err.message);
    }
  }

  const isTenant = currentUser?.role === "tenant";
  const tenantApartment = (currentUser?.apartment_label || "").trim();
  const visibleCharges = isTenant
    ? tenantApartment
      ? charges.filter((c) => (c.apartment_label || "").trim() === tenantApartment)
      : []
    : charges;
  const unpaidBalance = Number(
    visibleCharges
      .filter((c) => c.status !== "שולם")
      .reduce((sum, c) => sum + Number(c.amount || 0), 0)
      .toFixed(2)
  );
  const filteredRequests = requests.filter((r) => {
    const matchStatus = statusFilter === "הכל" || r.status === statusFilter;
    const matchPriority = priorityFilter === "הכל" || r.priority === priorityFilter;
    return matchStatus && matchPriority;
  });

  const normalizedVendorQuery = vendorSpecialtyQuery.trim().toLowerCase();
  const displayedVendors =
    vendorSearchResults !== null
      ? vendorSearchResults
      : normalizedVendorQuery
        ? vendors.filter((v) => (v.specialty || "").toLowerCase().includes(normalizedVendorQuery))
        : vendors;

  return (
    <main className="container">
      <header className="topbar">
        <div className="brand">
          <h1>BuildCare AI</h1>
          <p>פלטפורמת Web חכמה לניהול ואחזקת בנייני מגורים</p>
        </div>
        <div className="status-row">
          <span className={`status-pill ${health ? "status-ok" : "status-err"}`}>
            {health ? "Backend: מחובר ופעיל" : "Backend: לא זמין"}
          </span>
          <span className={`status-pill ${health?.supabase_connected ? "status-ok" : "status-warn"}`}>
            {health?.supabase_connected ? "Supabase: מחובר למסד הנתונים" : "Supabase: ממתין לטבלאות"}
          </span>
          {currentUser && (
            <>
              <span className="status-pill status-ok">
                מחובר: {currentUser.full_name} ({ROLE_LABELS[currentUser.role] || currentUser.role})
              </span>
              <button type="button" className="btn small secondary" onClick={handleLogout}>
                התנתק
              </button>
            </>
          )}
        </div>
      </header>

      <nav className="tabs" aria-label="תפריט ראשי">
        {visibleTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`tab-btn ${activeTab === t.id ? "active" : ""}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {feedback.text && (
        <div className={`alert-banner ${feedback.type === "err" ? "status-err" : "status-ok"}`}>
          {feedback.text}
        </div>
      )}

      {activeTab === "dashboard" && (
        <section>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">בניינים מנוהלים</div>
              <div className="kpi-value">{summary?.buildings_count ?? 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">סה"כ דירות</div>
              <div className="kpi-value">{summary?.total_units ?? 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">קריאות פתוחות</div>
              <div className="kpi-value">{summary?.open_requests ?? 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">קריאות שטופלו</div>
              <div className="kpi-value">{summary?.closed_requests ?? 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">התראות בטיחות (AI)</div>
              <div className="kpi-value">{summary?.safety_alerts ?? 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">ספקים רשומים</div>
              <div className="kpi-value">{summary?.vendors_count ?? 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">סה"כ גבייה שבוצעה</div>
              <div className="kpi-value">₪{summary?.total_paid ?? 0}</div>
            </div>
          </div>

          <div className="card">
            <h2>פירוט קריאות לכל בניין</h2>
            {(summary?.buildings_overview || []).length === 0 ? (
              <p className="muted">אין עדיין בניינים או קריאות להצגה.</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table
                  aria-label="פירוט קריאות לכל בניין"
                  style={{ width: "100%", borderCollapse: "collapse", textAlign: "right", fontSize: "0.92rem" }}
                >
                  <thead>
                    <tr style={{ borderBottom: "2px solid var(--border)", color: "var(--muted)" }}>
                      <th style={{ padding: "0.6rem 0.75rem" }}>בניין</th>
                      <th style={{ padding: "0.6rem 0.75rem" }}>דירות</th>
                      <th style={{ padding: "0.6rem 0.75rem" }}>סה"כ קריאות</th>
                      <th style={{ padding: "0.6rem 0.75rem" }}>פתוחות</th>
                      <th style={{ padding: "0.6rem 0.75rem" }}>בטיפול</th>
                      <th style={{ padding: "0.6rem 0.75rem" }}>סגורות</th>
                      <th style={{ padding: "0.6rem 0.75rem" }}>קריטיות / בטיחות</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.buildings_overview.map((b) => (
                      <tr key={b.id ?? "unassigned"} style={{ borderBottom: "1px solid var(--border)" }}>
                        <td style={{ padding: "0.65rem 0.75rem" }}>
                          <strong>{b.name}</strong>
                          {b.address && b.address !== "—" && (
                            <div className="muted" style={{ fontSize: "0.82rem" }}>{b.address}</div>
                          )}
                        </td>
                        <td style={{ padding: "0.65rem 0.75rem" }}>{b.total_units}</td>
                        <td style={{ padding: "0.65rem 0.75rem" }}><strong>{b.total_requests}</strong></td>
                        <td style={{ padding: "0.65rem 0.75rem" }}>{b.open_requests}</td>
                        <td style={{ padding: "0.65rem 0.75rem" }}>{b.in_progress_requests}</td>
                        <td style={{ padding: "0.65rem 0.75rem" }}>{b.closed_requests}</td>
                        <td style={{ padding: "0.65rem 0.75rem" }}>
                          <span className={`status-pill ${b.critical_requests > 0 ? "status-err" : "status-ok"}`}>
                            {b.critical_requests}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card">
            <h2>סטטוס תשתית ונתונים בזמן אמת</h2>
            <p className="muted">{health?.database_message || "בודק חיבור..."}</p>
            <button type="button" className="btn secondary" onClick={() => loadAll()}>
              רענן נתוני דשבורד
            </button>
          </div>
        </section>
      )}

      {activeTab === "auth" && (
        <section className="grid-2">
          <div className="card">
            <h2>הרשמה למערכת (Sign Up)</h2>
            <form className="form" onSubmit={handleRegister}>
              <div className="field">
                <label>שם מלא</label>
                <input value={regForm.full_name} onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })} placeholder="ישראל ישראלי" required />
              </div>
              <div className="field">
                <label>אימייל</label>
                <input type="email" value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} placeholder="user@example.com" required />
              </div>
              <div className="field">
                <label>סיסמה</label>
                <input type="password" value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} required />
              </div>
              <div className="field">
                <label>תפקיד</label>
                <select value={regForm.role} onChange={(e) => setRegForm({ ...regForm, role: e.target.value })}>
                  <option value="tenant">דייר</option>
                  <option value="committee">נציג ועד בית</option>
                  <option value="ops">מנהל תפעול</option>
                </select>
              </div>
              <div className="field">
                <label>דירה / בניין</label>
                <input value={regForm.apartment_label} onChange={(e) => setRegForm({ ...regForm, apartment_label: e.target.value })} placeholder="מגדל הכרמל, דירה 5" />
              </div>
              {regForm.role !== "tenant" && (
                <div className="field">
                  <label>קוד צוות</label>
                  <input type="password" aria-label="קוד צוות" value={regForm.staff_code} onChange={(e) => setRegForm({ ...regForm, staff_code: e.target.value })} required />
                </div>
              )}
              <button className="btn" type="submit">הרשמה</button>
            </form>
          </div>

          <div className="card">
            <h2>התחברות למערכת (Login)</h2>
            <form className="form" onSubmit={handleLogin}>
              <div className="field">
                <label>אימייל</label>
                <input type="email" value={loginForm.email} onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} required />
              </div>
              <div className="field">
                <label>סיסמה</label>
                <input type="password" value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} required />
              </div>
              <button className="btn" type="submit">התחבר</button>
            </form>
          </div>
        </section>
      )}

      {activeTab === "buildings" && (
        <section className="grid-2">
          {currentUser?.role === "ops" ? (
            <div className="card">
              <h2>הקמת בניין חדש ויצירת דירות אוטומטית</h2>
              <form className="form" onSubmit={handleCreateBuilding}>
                <div className="field">
                  <label>שם הבניין</label>
                  <input value={buildingForm.name} onChange={(e) => setBuildingForm({ ...buildingForm, name: e.target.value })} placeholder="מגדל הצפון" required />
                </div>
                <div className="field">
                  <label>כתובת</label>
                  <input value={buildingForm.address} onChange={(e) => setBuildingForm({ ...buildingForm, address: e.target.value })} placeholder="רחוב הרצל 10, חיפה" required />
                </div>
                <div className="field">
                  <label>מספר קומות</label>
                  <input type="number" min="1" max="60" value={buildingForm.floors} onChange={(e) => setBuildingForm({ ...buildingForm, floors: e.target.value })} required />
                </div>
                <div className="field">
                  <label>דירות בקומה</label>
                  <input type="number" min="1" max="20" value={buildingForm.units_per_floor} onChange={(e) => setBuildingForm({ ...buildingForm, units_per_floor: e.target.value })} required />
                </div>
                <button className="btn" type="submit">הקם בניין והפק דירות</button>
              </form>
              {buildingError && (
                <p role="alert" style={{ color: "var(--error-text)", fontWeight: 600, marginTop: "0.75rem", marginBottom: 0 }}>
                  {buildingError}
                </p>
              )}
            </div>
          ) : (
            <div className="card">
              <h2>הקמת בניין חדש</h2>
              <p className="muted">הקמת בניין חדש מותרת למנהל תפעול בלבד. יש להתחבר עם חשבון מנהל תפעול כדי לפתוח בניין.</p>
            </div>
          )}

          <div className="card">
            <h2>מרשם בניינים ({buildings.length})</h2>
            <ul className="list">
              {buildings.map((b) => (
                <li key={b.id} className="list-item">
                  <div className="list-item-head">
                    <strong>{b.name}</strong>
                    <button type="button" className="btn small secondary" onClick={() => handleViewApartments(b)}>
                      הצג דירות ({b.total_units})
                    </button>
                  </div>
                  <div className="muted">{b.address} • {b.floors} קומות</div>
                </li>
              ))}
            </ul>
            {selectedApartments.length > 0 && (
              <div style={{ marginTop: "1rem" }}>
                <strong>דירות בבניין {selectedBuildingName}:</strong>
                <p className="muted">
                  {selectedApartments.map((a) => `דירה ${a.unit_number} (קומה ${a.floor})`).join(" | ")}
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === "requests" && (
        <section className="grid-2">
          <div className="card">
            <h2>פתיחת קריאת שירות + סיווג AI</h2>
            <form className="form" onSubmit={handleCreateRequest}>
              <div className="field">
                <label>כותרת התקלה</label>
                <input value={reqForm.title} onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })} placeholder="למשל: מעלית תקועה בקומה 3" required />
              </div>
              <div className="field">
                <label>תיאור מפורט</label>
                <textarea rows="3" value={reqForm.description} onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })} placeholder="תארו את התקלה..." required />
              </div>
              <div className="field">
                <label>מיקום</label>
                <input value={reqForm.location} onChange={(e) => setReqForm({ ...reqForm, location: e.target.value })} />
              </div>
              <div className="field">
                <label>בניין</label>
                <select aria-label="בניין" value={reqForm.building_id} onChange={(e) => setReqForm({ ...reqForm, building_id: e.target.value })}>
                  <option value="">לא נבחר בניין</option>
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>דירה (ריק = שטח ציבורי)</label>
                <input aria-label="דירה" value={reqForm.apartment_label} onChange={(e) => setReqForm({ ...reqForm, apartment_label: e.target.value })} placeholder="דירה 5" />
              </div>
              <div className="actions">
                <button className="btn" type="submit">שלח קריאת שירות</button>
                <button className="btn secondary" type="button" onClick={handleAIClassify}>בדוק סיווג AI</button>
              </div>
            </form>
            {aiPreview && (
              <div className={`alert-banner ${aiPreview.safety_alert ? "status-err" : "status-ok"}`} style={{ marginTop: "1rem" }}>
                {aiPreview.source === "gemini" ? "סיווג AI (Gemini)" : "סיווג לפי מילות מפתח (Gemini לא זמין)"}: <strong>{aiPreview.category}</strong> | דחיפות: <strong>{aiPreview.priority}</strong> | {aiPreview.ai_note}
              </div>
            )}
          </div>

          <div className="card">
            <h2>מרכז שליטה — קריאות שירות ({filteredRequests.length}/{requests.length})</h2>
            <div className="actions" style={{ marginBottom: "0.75rem", alignItems: "center" }}>
              {(!currentUser || currentUser.role !== "tenant") && (
                <button
                  type="button"
                  className={`btn small ${requestScope === "all" ? "" : "secondary"}`}
                  onClick={() => {
                    setRequestScope("all");
                    setBuildingFilter("");
                    loadRequests("all", "");
                  }}
                >
                  כל הקריאות
                </button>
              )}
              {currentUser && (
                <button
                  type="button"
                  className={`btn small ${requestScope === "mine" ? "" : "secondary"}`}
                  onClick={() => {
                    setRequestScope("mine");
                    setBuildingFilter("");
                    loadRequests("mine", "");
                  }}
                >
                  הקריאות שלי
                </button>
              )}
              <button
                type="button"
                className={`btn small ${requestScope === "building" ? "" : "secondary"}`}
                onClick={() => {
                  const fallbackBId = buildingFilter || (!currentUser && buildings[0] ? String(buildings[0].id) : "");
                  setRequestScope("building");
                  setBuildingFilter(fallbackBId);
                  loadRequests("building", fallbackBId);
                }}
              >
                הבניין שלי
              </button>
              {requestScope === "building" && (
                <select
                  aria-label="בחירת בניין לסינון"
                  value={buildingFilter}
                  onChange={(e) => {
                    setBuildingFilter(e.target.value);
                    loadRequests("building", e.target.value);
                  }}
                  style={{ padding: "0.35rem 0.5rem", borderRadius: "8px", border: "1px solid var(--border)", fontSize: "0.82rem", fontFamily: "inherit" }}
                >
                  {currentUser && <option value="">הבניין שלי (לפי פרופיל)</option>}
                  {!currentUser && buildings.length === 0 && <option value="">אין בניינים</option>}
                  {buildings.map((b) => (
                    <option key={b.id} value={String(b.id)}>{b.name}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="actions" style={{ marginBottom: "0.75rem", alignItems: "flex-end" }}>
              <div className="field" style={{ flex: "1 1 140px" }}>
                <label htmlFor="filter-status">סינון לפי סטטוס</label>
                <select id="filter-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="הכל">הכל</option>
                  <option value="פתוחה">פתוחה</option>
                  <option value="בטיפול">בטיפול</option>
                  <option value="סגורה">סגורה</option>
                </select>
              </div>
              <div className="field" style={{ flex: "1 1 140px" }}>
                <label htmlFor="filter-priority">סינון לפי דחיפות</label>
                <select id="filter-priority" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
                  <option value="הכל">הכל</option>
                  <option value="קריטית">קריטית</option>
                  <option value="גבוהה">גבוהה</option>
                  <option value="בינונית">בינונית</option>
                  <option value="נמוכה">נמוכה</option>
                </select>
              </div>
              {(statusFilter !== "הכל" || priorityFilter !== "הכל") && (
                <button
                  type="button"
                  className="btn small secondary"
                  onClick={() => {
                    setStatusFilter("הכל");
                    setPriorityFilter("הכל");
                  }}
                >
                  אפס סינון
                </button>
              )}
            </div>
            {filteredRequests.length === 0 ? (
              <p className="muted">אין קריאות שירות התואמות לסינון שנבחר.</p>
            ) : (
              <ul className="list">
                {filteredRequests.map((r) => {
                  const selectedVendor = vendorSelection[r.id] ?? r.assigned_vendor ?? "";
                  return (
                    <li key={r.id} className="list-item">
                      <div className="list-item-head">
                        <strong>{r.title}</strong>
                        <span className={`status-pill ${r.status === "סגורה" ? "status-ok" : r.safety_alert ? "status-err" : "status-warn"}`}>
                          {r.status} • {r.category} ({r.priority})
                        </span>
                      </div>
                      <div className="muted">{r.description} • מיקום: {r.location} • {r.apartment_label} • דווח על ידי: {r.reporter_name}</div>
                      {r.assigned_vendor && (
                        <div className="muted" style={{ marginTop: "0.25rem" }}>
                          ספק משויך: <strong>{r.assigned_vendor}</strong>
                        </div>
                      )}
                      {canManageRequests && (
                        <div className="actions" style={{ marginTop: "0.5rem", alignItems: "center" }}>
                          <button type="button" className="btn small secondary" onClick={() => handleUpdateRequestStatus(r.id, "בטיפול")}>העבר לטיפול</button>
                          <button type="button" className="btn small" onClick={() => handleUpdateRequestStatus(r.id, "סגורה")}>סגור קריאה</button>
                          <select
                            aria-label={`בחירת ספק לקריאה ${r.id}`}
                            value={selectedVendor}
                            onChange={(e) => setVendorSelection((prev) => ({ ...prev, [r.id]: e.target.value }))}
                            style={{ padding: "0.35rem 0.5rem", borderRadius: "8px", border: "1px solid var(--border)", fontSize: "0.82rem", fontFamily: "inherit" }}
                          >
                            <option value="">{vendors.length > 0 ? "בחר ספק לשיוך..." : "אין ספקים רשומים"}</option>
                            {r.assigned_vendor && !vendors.some((v) => v.name === r.assigned_vendor) && (
                              <option value={r.assigned_vendor}>{r.assigned_vendor}</option>
                            )}
                            {vendors.map((v) => (
                              <option key={v.id} value={v.name}>
                                {v.name} ({v.specialty})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="btn small secondary"
                            disabled={!selectedVendor}
                            onClick={() => handleAssignVendor(r.id, selectedVendor)}
                          >
                            שייך ספק
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      )}

      {activeTab === "vendors" && (
        <section className="grid-2">
          <div className="card">
            <h2>הוספת ספק / בעל מקצוע</h2>
            <form className="form" onSubmit={handleCreateVendor}>
              <div className="field">
                <label>שם הספק</label>
                <input value={vendorForm.name} onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })} placeholder="דני אינסטלציה בע''מ" required />
              </div>
              <div className="field">
                <label>תחום התמחות</label>
                <input value={vendorForm.specialty} onChange={(e) => setVendorForm({ ...vendorForm, specialty: e.target.value })} required />
              </div>
              <div className="field">
                <label>טלפון</label>
                <input value={vendorForm.phone} onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })} placeholder="050-1234567" required />
              </div>
              <div className="field">
                <label htmlFor="vendor-rating">דירוג (1–5)</label>
                <input
                  id="vendor-rating"
                  type="number"
                  min="1"
                  max="5"
                  step="0.1"
                  value={vendorForm.rating}
                  onChange={(e) => setVendorForm({ ...vendorForm, rating: e.target.value })}
                  required
                />
              </div>
              <button className="btn" type="submit">הוסף ספק</button>
            </form>
          </div>

          <div className="card">
            <h2>מאגר ספקים מורשים ({displayedVendors.length}/{vendors.length})</h2>
            <form className="actions" onSubmit={handleSearchVendors} style={{ marginBottom: "0.75rem", alignItems: "flex-end" }}>
              <div className="field" style={{ flex: "1 1 180px" }}>
                <label htmlFor="vendor-specialty-search">חיפוש לפי התמחות</label>
                <input
                  id="vendor-specialty-search"
                  value={vendorSpecialtyQuery}
                  onChange={(e) => {
                    setVendorSpecialtyQuery(e.target.value);
                    if (vendorSearchResults !== null) setVendorSearchResults(null);
                  }}
                  placeholder="למשל: אינסטלציה, חשמל, מעליות..."
                />
              </div>
              <button type="submit" className="btn small">חפש</button>
              {(vendorSpecialtyQuery || vendorSearchResults !== null) && (
                <button type="button" className="btn small secondary" onClick={handleClearVendorSearch}>
                  נקה
                </button>
              )}
            </form>
            {displayedVendors.length === 0 ? (
              <p className="muted">לא נמצאו ספקים התואמים לתחום ההתמחות המבוקש.</p>
            ) : (
              <ul className="list">
                {displayedVendors.map((v) => {
                  const ratingValue = Number(v.rating ?? 5).toFixed(1);
                  return (
                    <li key={v.id} className="list-item">
                      <div className="list-item-head">
                        <strong>{v.name}</strong>
                        <div className="actions" style={{ gap: "0.4rem" }}>
                          <span className="status-pill status-ok">{v.specialty}</span>
                          <span className="status-pill status-warn" title="דירוג ספק">
                            ★ {ratingValue}
                          </span>
                        </div>
                      </div>
                      <div className="muted">טלפון: {v.phone} • דירוג: {ratingValue} / 5</div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      )}

      {activeTab === "community" && (
        <section className="grid-2">
          <div className="card">
            <h2>לוח מודעות לבניין</h2>
            <form className="form" onSubmit={handleCreateAnnouncement}>
              <div className="field">
                <label>כותרת הודעה</label>
                <input value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} placeholder="תחזוקת מעליות שבועית" required />
              </div>
              <div className="field">
                <label>תוכן ההודעה</label>
                <textarea rows="2" value={annForm.body} onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })} required />
              </div>
              <div className="field">
                <label htmlFor="ann-building">בניין</label>
                <select id="ann-building" value={annForm.building_id} onChange={(e) => setAnnForm({ ...annForm, building_id: e.target.value })}>
                  <option value="">כל הבניינים</option>
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={annForm.is_urgent}
                  onChange={(e) => setAnnForm({ ...annForm, is_urgent: e.target.checked })}
                />
                <span>הודעה דחופה</span>
              </label>
              <button className="btn" type="submit">פרסם מודעה</button>
            </form>
            <ul className="list">
              {[...announcements]
                .sort((a, b) => Number(Boolean(b.is_urgent)) - Number(Boolean(a.is_urgent)))
                .map((a) => {
                  const bName = a.building_id ? buildings.find((b) => b.id === a.building_id)?.name : null;
                  return (
                    <li key={a.id} className="list-item">
                      <div className="list-item-head">
                        <div className="actions" style={{ gap: "0.4rem", alignItems: "center" }}>
                          <strong>{a.title}</strong>
                          {a.is_urgent && <span className="status-pill status-err">דחוף</span>}
                        </div>
                        <span className="muted">
                          {a.author}{bName ? ` • ${bName}` : ""}
                        </span>
                      </div>
                      <div>{a.body}</div>
                    </li>
                  );
                })}
            </ul>
          </div>

          <div className="card">
            <h2>{isTenant ? "החיובים שלי ותשלומים" : "ניהול חיובי ועד ותשלומים"}</h2>
            {isTenant && (
              <p className="muted" style={{ marginTop: 0 }}>
                {tenantApartment ? `מציג חיובים עבור: ${tenantApartment}` : "לא הוגדרה דירה לחשבון זה — לא מוצגים חיובים."}
              </p>
            )}
            <div
              className={unpaidBalance > 0 ? "status-warn" : "status-ok"}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "0.75rem 1rem",
                borderRadius: "10px",
                marginBottom: "1rem",
                fontWeight: 600,
                fontSize: "0.92rem",
              }}
            >
              <span>יתרת חוב:</span>
              <strong>₪{unpaidBalance}</strong>
            </div>
            {!isTenant && (
              <form className="form" onSubmit={handleCreateCharge}>
                <div className="field">
                  <label>דירה</label>
                  <input value={chargeForm.apartment_label} onChange={(e) => setChargeForm({ ...chargeForm, apartment_label: e.target.value })} required />
                </div>
                <div className="field">
                  <label>פירוט חיוב</label>
                  <input value={chargeForm.title} onChange={(e) => setChargeForm({ ...chargeForm, title: e.target.value })} required />
                </div>
                <div className="field">
                  <label>סכום (₪)</label>
                  <input type="number" min="1" value={chargeForm.amount} onChange={(e) => setChargeForm({ ...chargeForm, amount: e.target.value })} required />
                </div>
                <button className="btn" type="submit">הפק חיוב חדש</button>
              </form>
            )}
            {visibleCharges.length === 0 ? (
              <p className="muted">אין חיובים להצגה.</p>
            ) : (
              <ul className="list">
                {visibleCharges.map((c) => (
                  <li key={c.id} className="list-item">
                    <div className="list-item-head">
                      <strong>{c.apartment_label} — {c.title}</strong>
                      <span className={`status-pill ${c.status === "שולם" ? "status-ok" : "status-warn"}`}>
                        ₪{c.amount} • {c.status}
                      </span>
                    </div>
                    {c.status !== "שולם" && (
                      <button type="button" className="btn small" onClick={() => handlePayCharge(c.id)}>
                        שלם עכשיו
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
