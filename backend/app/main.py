import os
from typing import Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv
from supabase import create_client, Client

load_dotenv()

app = FastAPI(
    title="BuildCare AI API",
    description="Backend API for BuildCare AI — Smart Building & Maintenance Platform",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_supabase_client() -> Optional[Client]:
    """Return a configured Supabase client if credentials are set in .env."""
    url = (os.getenv("SUPABASE_URL") or "").strip()
    key = (os.getenv("SUPABASE_KEY") or "").strip()
    if not url or not key or "your-project-id" in url:
        return None
    return create_client(url, key)


class SystemCheckCreate(BaseModel):
    author: str = Field(..., min_length=1, max_length=100, description="שם איש הצוות")
    message: str = Field(..., min_length=1, max_length=500, description="הודעת בדיקה")


@app.get("/api/health")
def health_check():
    """Check backend availability and Supabase configuration status."""
    client = get_supabase_client()
    supabase_configured = client is not None
    supabase_connected = False
    db_message = "ממתין להגדרת SUPABASE_URL ו-SUPABASE_KEY בקובץ .env"

    if client is not None:
        try:
            client.table("system_checks").select("id").limit(1).execute()
            supabase_connected = True
            db_message = "מחובר בהצלחה ל-Supabase (טבלת system_checks זמינה)"
        except Exception as exc:
            db_message = f"מפתחות הוגדרו, אך החיבור/הטבלה טרם זמינים: {str(exc)}"

    return {
        "status": "ok",
        "service": "BuildCare AI Backend",
        "supabase_configured": supabase_configured,
        "supabase_connected": supabase_connected,
        "database_message": db_message,
    }


@app.get("/api/checks")
def list_system_checks():
    """Read recent end-to-end test records from Supabase."""
    client = get_supabase_client()
    if client is None:
        raise HTTPException(
            status_code=503,
            detail="Supabase לא מוגדר עדיין. יש להזין SUPABASE_URL ו-SUPABASE_KEY בקובץ .env",
        )
    try:
        response = (
            client.table("system_checks")
            .select("*")
            .order("created_at", desc=True)
            .limit(20)
            .execute()
        )
        return {"items": response.data or []}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"שגיאה בקריאה מ-Supabase: {str(exc)}")


@app.post("/api/checks", status_code=201)
def create_system_check(payload: SystemCheckCreate):
    """Write a new end-to-end test record to Supabase."""
    client = get_supabase_client()
    if client is None:
        raise HTTPException(
            status_code=503,
            detail="Supabase לא מוגדר עדיין. יש להזין SUPABASE_URL ו-SUPABASE_KEY בקובץ .env",
        )
    try:
        response = (
            client.table("system_checks")
            .insert({"author": payload.author.strip(), "message": payload.message.strip()})
            .execute()
        )
        return {"item": (response.data or [None])[0]}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"שגיאה בכתיבה ל-Supabase: {str(exc)}")


@app.get("/api/checks/count")
def count_system_checks():
    """Return the total number of records in system_checks."""
    client = get_supabase_client()
    if client is None:
        raise HTTPException(
            status_code=503,
            detail="Supabase לא מוגדר עדיין. יש להזין SUPABASE_URL ו-SUPABASE_KEY בקובץ .env",
        )
    try:
        response = (
            client.table("system_checks")
            .select("id", count="exact")
            .execute()
        )
        total = response.count if response.count is not None else len(response.data or [])
        return {"count": total}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"שגיאה בספירת רשומות מ-Supabase: {str(exc)}")
@app.get("/api/checks/latest")
def get_latest_system_check():
    """Return the most recent record in system_checks."""
    client = get_supabase_client()
    if client is None:
        raise HTTPException(
            status_code=503,
            detail="Supabase לא מוגדר עדיין. יש להזין SUPABASE_URL ו-SUPABASE_KEY בקובץ .env",
        )
    try:
        response = (
            client.table("system_checks")
            .select("*")
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
        items = response.data or []
        return {"item": items[0] if items else None}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"שגיאה בשליפת הרשומה האחרונה: {str(exc)}")


@app.get("/api/checks/authors")
def list_system_check_authors():
    """Return unique team members who submitted records in system_checks."""
    client = get_supabase_client()
    if client is None:
        raise HTTPException(
            status_code=503,
            detail="Supabase לא מוגדר עדיין. יש להזין SUPABASE_URL ו-SUPABASE_KEY בקובץ .env",
        )
    try:
        response = (
            client.table("system_checks")
            .select("author")
            .order("created_at", desc=True)
            .execute()
        )
        authors = []
        for row in response.data or []:
            name = (row.get("author") or "").strip()
            if name and name not in authors:
                authors.append(name)
        return {"authors": authors, "count": len(authors)}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"שגיאה בשליפת אנשי צוות: {str(exc)}")
