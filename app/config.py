import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DATA_DIR = BASE_DIR / "data"
UPLOADS_DIR = DATA_DIR / "uploads"
OUTPUTS_DIR = DATA_DIR / "outputs"
PPT_DIR = OUTPUTS_DIR / "ppt"
REPORT_DIR = OUTPUTS_DIR / "reports"
STATIC_DIR = Path(__file__).resolve().parent / "static"
DB_PATH = DATA_DIR / "app.db"

GEMINI_KEY = os.getenv("GEMINI_API_KEY", "").strip()
MODELS = [
    "gemini-3.8-flash",
    "gemini-3.7-flash",
    "gemini-3.6-flash",
    "gemini-3.5-flash",
    "gemini-3-flash-preview",
    "gemini-3.1-flash-lite",
    "gemini-flash-lite-latest",
]
API_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

MAX_UPLOAD_CHARS = 40000
MAX_HISTORY = 20
MAX_TOOL_ROUNDS = 6

for folder in (DATA_DIR, UPLOADS_DIR, OUTPUTS_DIR, PPT_DIR, REPORT_DIR):
    folder.mkdir(parents=True, exist_ok=True)
