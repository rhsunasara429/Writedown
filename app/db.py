import json
import sqlite3
import uuid
from contextlib import closing
from datetime import datetime, timezone

from .config import DB_PATH


def connect():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with closing(connect()) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS agents (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                emoji TEXT DEFAULT '🤖',
                tagline TEXT DEFAULT '',
                description TEXT DEFAULT '',
                instructions TEXT DEFAULT '',
                skills TEXT DEFAULT '[]',
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                agent_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                files TEXT DEFAULT '[]',
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS uploads (
                id TEXT PRIMARY KEY,
                agent_id TEXT NOT NULL,
                filename TEXT NOT NULL,
                path TEXT NOT NULL,
                content TEXT DEFAULT '',
                created_at TEXT NOT NULL
            );
            """
        )
        conn.commit()


def now():
    return datetime.now(timezone.utc).isoformat()


def row_to_agent(row):
    agent = dict(row)
    agent["skills"] = json.loads(agent.get("skills") or "[]")
    return agent


def create_agent(spec):
    agent_id = uuid.uuid4().hex[:12]
    with closing(connect()) as conn:
        conn.execute(
            "INSERT INTO agents (id, name, emoji, tagline, description, instructions, skills, created_at)"
            " VALUES (?,?,?,?,?,?,?,?)",
            (
                agent_id,
                spec["name"],
                spec.get("emoji") or "🤖",
                spec.get("tagline", ""),
                spec.get("description", ""),
                spec.get("instructions", ""),
                json.dumps(spec.get("skills", [])),
                now(),
            ),
        )
        conn.commit()
    return get_agent(agent_id)


def list_agents():
    with closing(connect()) as conn:
        rows = conn.execute("SELECT * FROM agents ORDER BY created_at DESC").fetchall()
    return [row_to_agent(row) for row in rows]


def get_agent(agent_id):
    with closing(connect()) as conn:
        row = conn.execute("SELECT * FROM agents WHERE id = ?", (agent_id,)).fetchone()
    return row_to_agent(row) if row else None


def delete_agent(agent_id):
    with closing(connect()) as conn:
        conn.execute("DELETE FROM messages WHERE agent_id = ?", (agent_id,))
        conn.execute("DELETE FROM uploads WHERE agent_id = ?", (agent_id,))
        conn.execute("DELETE FROM agents WHERE id = ?", (agent_id,))
        conn.commit()


def add_message(agent_id, role, content, files=None):
    with closing(connect()) as conn:
        conn.execute(
            "INSERT INTO messages (agent_id, role, content, files, created_at) VALUES (?,?,?,?,?)",
            (agent_id, role, content, json.dumps(files or []), now()),
        )
        conn.commit()


def get_messages(agent_id, limit=200):
    with closing(connect()) as conn:
        rows = conn.execute(
            "SELECT * FROM messages WHERE agent_id = ? ORDER BY id DESC LIMIT ?",
            (agent_id, limit),
        ).fetchall()
    items = []
    for row in reversed(rows):
        item = dict(row)
        item["files"] = json.loads(item.get("files") or "[]")
        items.append(item)
    return items


def add_upload(agent_id, filename, path, content):
    upload_id = uuid.uuid4().hex[:12]
    with closing(connect()) as conn:
        conn.execute(
            "INSERT INTO uploads (id, agent_id, filename, path, content, created_at) VALUES (?,?,?,?,?,?)",
            (upload_id, agent_id, filename, str(path), content, now()),
        )
        conn.commit()
    return upload_id


def list_uploads(agent_id):
    with closing(connect()) as conn:
        rows = conn.execute(
            "SELECT id, filename, created_at FROM uploads WHERE agent_id = ? ORDER BY created_at DESC",
            (agent_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def upload_context(agent_id, max_chars):
    with closing(connect()) as conn:
        rows = conn.execute(
            "SELECT filename, content FROM uploads WHERE agent_id = ? ORDER BY created_at",
            (agent_id,),
        ).fetchall()
    parts = []
    used = 0
    for row in rows:
        text = (row["content"] or "").strip()
        if not text:
            continue
        chunk = f"### {row['filename']}\n{text}"
        if used + len(chunk) > max_chars:
            chunk = chunk[: max(0, max_chars - used)]
        parts.append(chunk)
        used += len(chunk)
        if used >= max_chars:
            break
    return "\n\n".join(parts)
