import { test, expect } from "@playwright/test";

const uniqueId = Date.now();
const STAFF_SIGNUP_CODE = process.env.STAFF_SIGNUP_CODE || "";
const API_BASE = (process.env.API_URL || process.env.BASE_URL || "http://localhost:8000").replace(/\/$/, "");

async function registerOpsUser(request, suffix) {
  if (!STAFF_SIGNUP_CODE) {
    throw new Error("STAFF_SIGNUP_CODE environment variable is required for E2E tests (must match .env)");
  }
  const email = `ops_${suffix}_${uniqueId}@buildcare.ai`;
  const password = "Pass1234!";
  const res = await request.post(`${API_BASE}/api/auth/register`, {
    data: {
      full_name: "מנהל תפעול בדיקה",
      email,
      password,
      role: "ops",
      apartment_label: "",
      staff_code: STAFF_SIGNUP_CODE,
    },
  });
  expect(res.status()).toBe(201);
  const body = await res.json();
  return { email, password, token: body.token };
}

test.describe("BuildCare AI — Stage E System & Integration Tests (TC-01 to TC-10)", () => {
  test("TC-01: טעינת דף הבית ובדיקת חיבור Backend", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "BuildCare AI" })).toBeVisible();
    await expect(page.getByText("Backend: מחובר ופעיל")).toBeVisible();
  });

  test("TC-02: רישום דייר חדש למערכת (Sign Up)", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "הזדהות ומשתמשים" }).click();

    const signupCard = page.locator(".card", { hasText: "הרשמה למערכת" });
    await signupCard.locator("input").nth(0).fill("דייר בדיקה");
    await signupCard.locator("input").nth(1).fill(`test_${uniqueId}@buildcare.ai`);
    await signupCard.locator("input").nth(2).fill("Pass1234!");
    await signupCard.locator("input").nth(3).fill("דירה 7");
    await signupCard.getByRole("button", { name: "הרשמה" }).click();

    await expect(page.locator(".alert-banner")).toContainText("נרשמת והתחברת בהצלחה");

    // A management role without a valid staff code must be rejected
    const denied = await page.request.post(`${API_BASE}/api/auth/register`, {
      data: { full_name: "ללא הרשאה", email: `ops_${uniqueId}@buildcare.ai`, password: "Pass1234!", role: "ops" },
    });
    expect(denied.status()).toBe(403);
  });

  test("TC-03: התחברות משתמש רשום למערכת (Login)", async ({ page }) => {
    const email = `login_${uniqueId}@buildcare.ai`;
    await page.request.post(`${API_BASE}/api/auth/register`, {
      data: { full_name: "מתן בדיקה", email, password: "Pass1234!", role: "tenant", apartment_label: "דירה 2" },
    });

    await page.goto("/");
    await page.getByRole("button", { name: "הזדהות ומשתמשים" }).click();
    const loginCard = page.locator(".card", { hasText: "התחברות למערכת" });
    await loginCard.locator("input").nth(0).fill(email);
    await loginCard.locator("input").nth(1).fill("Pass1234!");
    await loginCard.getByRole("button", { name: "התחבר" }).click();

    await expect(page.locator(".alert-banner")).toContainText("ברוך הבא");
  });

  test("TC-04: הקמת בניין חדש ויצירת דירות אוטומטית", async ({ page }) => {
    // Non-ops (unauthenticated) request to create a building must be rejected (AB#1597)
    const unauthRes = await page.request.post(`${API_BASE}/api/buildings`, {
      data: { name: "ללא הרשאה", address: "רחוב 1", floors: 1, units_per_floor: 1 },
    });
    expect(unauthRes.status()).toBe(401);

    const opsUser = await registerOpsUser(page.request, "tc04");

    await page.goto("/");
    await page.getByRole("button", { name: "הזדהות ומשתמשים" }).click();
    const loginCard = page.locator(".card", { hasText: "התחברות למערכת" });
    await loginCard.locator("input").nth(0).fill(opsUser.email);
    await loginCard.locator("input").nth(1).fill(opsUser.password);
    await loginCard.getByRole("button", { name: "התחבר" }).click();
    await expect(page.locator(".alert-banner")).toContainText("ברוך הבא");

    await page.getByRole("button", { name: "בניינים ודירות" }).click();

    const formCard = page.locator(".card", { hasText: "הקמת בניין חדש" });
    await formCard.locator("input").nth(0).fill(`מגדל הבדיקה ${uniqueId}`);
    await formCard.locator("input").nth(1).fill("רחוב הרצל 100, חיפה");
    await formCard.locator("input").nth(2).fill("3");
    await formCard.locator("input").nth(3).fill("2");
    await formCard.getByRole("button", { name: "הקם בניין והפק דירות" }).click();

    await expect(page.locator(".alert-banner")).toContainText("הבניין והדירות נוצרו בהצלחה");
    await expect(page.getByText(`מגדל הבדיקה ${uniqueId}`)).toBeVisible();
  });

  test("TC-05: פתיחת קריאת שירות חדשה (צד דייר)", async ({ page }) => {
    const opsUser = await registerOpsUser(page.request, "tc05");
    const buildingName = `בניין קריאה ${uniqueId}`;
    const createRes = await page.request.post(`${API_BASE}/api/buildings`, {
      headers: { Authorization: `Bearer ${opsUser.token}` },
      data: { name: buildingName, address: "רחוב הבדיקה 1", floors: 1, units_per_floor: 2 },
    });
    expect(createRes.status()).toBe(201);
    await page.goto("/");
    await page.getByRole("button", { name: "קריאות שירות ו-AI" }).click();

    const reqCard = page.locator(".card", { hasText: "פתיחת קריאת שירות" });
    await reqCard.locator("input").nth(0).fill(`נזילת מים בלובי ${uniqueId}`);
    await reqCard.locator("textarea").fill("יש נזילה חזקה ליד תיבות הדואר");
    await reqCard.getByLabel("בניין").selectOption({ label: buildingName });
    await reqCard.getByLabel("דירה", { exact: true }).fill("דירה 2");
    await reqCard.getByRole("button", { name: "שלח קריאת שירות" }).click();

    await expect(page.locator(".alert-banner").first()).toContainText("קריאת השירות נפתחה");
    await expect(page.getByText(`נזילת מים בלובי ${uniqueId}`)).toBeVisible();
    await expect(page.locator(".list-item", { hasText: `נזילת מים בלובי ${uniqueId}` })).toContainText("דירה 2");
  });

  test("TC-06: עדכון סטטוס קריאת שירות במרכז השליטה", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "קריאות שירות ו-AI" }).click();

    const firstCloseBtn = page.getByRole("button", { name: "סגור קריאה" }).first();
    await expect(firstCloseBtn).toBeVisible();
    await firstCloseBtn.click();

    await expect(page.locator(".alert-banner").first()).toContainText('עודכן ל-"סגורה"');
  });

  test("TC-07: ניהול מאגר ספקים והוספת בעל מקצוע", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "ספקים" }).click();

    const vendorCard = page.locator(".card", { hasText: "הוספת ספק" });
    await vendorCard.locator("input").nth(0).fill(`ספק בדיקה ${uniqueId}`);
    await vendorCard.locator("input").nth(1).fill("חשמל ובטיחות");
    await vendorCard.locator("input").nth(2).fill("050-9876543");
    await vendorCard.getByRole("button", { name: "הוסף ספק" }).click();

    await expect(page.locator(".alert-banner")).toContainText("הספק נוסף בהצלחה");
    await expect(page.getByText(`ספק בדיקה ${uniqueId}`)).toBeVisible();
  });

  test("TC-08: סיווג אוטומטי והערכת דחיפות באמצעות AI", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "קריאות שירות ו-AI" }).click();

    const reqCard = page.locator(".card", { hasText: "פתיחת קריאת שירות" });
    await reqCard.locator("input").nth(0).fill("מעלית תקועה");
    await reqCard.locator("textarea").fill("המעלית נעצרה בקומה 3 עם דייר בפנים");
    await reqCard.getByRole("button", { name: "בדוק סיווג AI" }).click();

    await expect(reqCard).toContainText("מעליות");
    await expect(reqCard).toContainText(/גבוהה|קריטית/);
  });

  test("TC-09: פרסום הודעה בלוח המודעות וצפייה בחיובי ועד", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "לוח מודעות וכספים" }).click();

    const annCard = page.locator(".card", { hasText: "לוח מודעות לבניין" });
    await annCard.locator("input").nth(0).fill(`הודעת בדיקה ${uniqueId}`);
    await annCard.locator("textarea").fill("תחזוקה מתוכננת ביום חמישי");
    await annCard.getByRole("button", { name: "פרסם מודעה" }).click();

    await expect(page.getByText(`הודעת בדיקה ${uniqueId}`)).toBeVisible();

    const billCard = page.locator(".card", { hasText: "ניהול חיובי ועד" });
    await billCard.getByRole("button", { name: "הפק חיוב חדש" }).click();
    await expect(page.locator(".alert-banner")).toContainText("החיוב נוצר בהצלחה");
  });

  test("TC-10: דשבורד הנהלה ומדדי ביצוע (KPIs)", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("בניינים מנוהלים")).toBeVisible();
    await expect(page.getByText("קריאות פתוחות")).toBeVisible();
    await expect(page.getByText("התראות בטיחות (AI)")).toBeVisible();
    await expect(page.getByText("ספקים רשומים")).toBeVisible();
  });
});
