import json
import re
import sqlite3
import time
import uuid
from contextlib import contextmanager
from .config import OPENAI_MODEL
from .examples import EXAMPLES
from .reading import description

FILE = None


def ident():
    return uuid.uuid4().hex


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


@contextmanager
def db():
    conn = sqlite3.connect(FILE, timeout=12)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def init(path):
    global FILE
    FILE = path
    path.parent.mkdir(parents=True, exist_ok=True)
    with db() as c:
        c.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS chats(
          id TEXT PRIMARY KEY, title TEXT NOT NULL, preset TEXT UNIQUE, updated REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS messages(
          seq INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL, chat TEXT NOT NULL REFERENCES chats(id),
          role TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', nodes TEXT NOT NULL DEFAULT '[]',
          state TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL, events TEXT NOT NULL DEFAULT '[]',
          error TEXT NOT NULL DEFAULT '', created REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS message_views(
          message_id TEXT PRIMARY KEY REFERENCES messages(id) ON DELETE CASCADE,
          nodes TEXT NOT NULL);
        CREATE INDEX IF NOT EXISTS messages_by_chat ON messages(chat,seq);
        CREATE UNIQUE INDEX IF NOT EXISTS one_stream ON messages(chat) WHERE status='streaming';
        """)
        c.execute(
            "UPDATE messages SET status='interrupted',error='上一次生成随服务退出而中断。' WHERE status='streaming'"
        )
        for key in ("wave", "gray", "bell"):
            seed(c, key)
        # Preset descriptions ship with the renderer; keep saved controls and follow-up turns.
        for row in c.execute(
            "SELECT id,preset FROM chats WHERE preset IS NOT NULL"
        ).fetchall():
            preset = EXAMPLES.get(row["preset"])
            if preset:
                data = encode(preset["nodes"])
                c.execute(
                    "UPDATE messages SET text=?,nodes=? WHERE chat=? AND status='example' AND (nodes<>? OR text<>?)",
                    (preset["intro"], data, row["id"], data, preset["intro"]),
                )


def seed(c, key):
    existing = c.execute("SELECT id FROM chats WHERE preset=?", (key,)).fetchone()
    if existing:
        return existing["id"]
    e = EXAMPLES[key]
    chat = "example-" + key
    ts = time.time()
    c.execute("INSERT INTO chats VALUES(?,?,?,?)", (chat, e["title"], key, ts))
    c.execute(
        "INSERT INTO messages(id,chat,role,text,status,created) VALUES(?,?,?,?,?,?)",
        (ident(), chat, "user", e["prompt"], "done", ts),
    )
    c.execute(
        "INSERT INTO messages(id,chat,role,text,nodes,status,created) VALUES(?,?,?,?,?,?,?)",
        (ident(), chat, "assistant", e["intro"], encode(e["nodes"]), "example", ts),
    )
    return chat


def open_example(key):
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        return seed(c, key)


def list_chats():
    with db() as c:
        return [dict(r) for r in c.execute("SELECT * FROM chats ORDER BY updated DESC")]


def message(r):
    out = dict(r)
    for key in ("nodes", "state", "events"):
        out[key] = json.loads(out[key])
    if out["role"] == "assistant" and out["status"] != "example":
        start = next((e for e in out["events"] if e["kind"] == "start"), {})
        out["model"] = start.get("model") or (OPENAI_MODEL if out["status"] != "streaming" else None)
    display = out.pop("display_nodes", None)
    if display is not None:
        out["displayNodes"] = json.loads(display)
    out["fallback"] = description(out.get("displayNodes", out["nodes"]))
    out.pop("seq", None)
    return out


def chat_detail(chat):
    with db() as c:
        row = c.execute("SELECT * FROM chats WHERE id=?", (chat,)).fetchone()
        if not row:
            return None
        return {
            **dict(row),
            "messages": [
                message(r)
                for r in c.execute(
                    """SELECT m.*, v.nodes AS display_nodes FROM messages AS m
                       LEFT JOIN message_views AS v ON v.message_id=m.id
                       WHERE m.chat=? ORDER BY m.seq""", (chat,)
                )
            ],
        }


def start_turn(chat, prompt, request_id, retry):
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        existing = c.execute(
            "SELECT * FROM messages WHERE id=?", (request_id,)
        ).fetchone()
        if existing and not retry:
            if existing["role"] != "assistant" or (chat and existing["chat"] != chat):
                raise ValueError("请求标识已被使用。")
            return existing["chat"], existing["id"], True
        if (
            chat
            and not c.execute("SELECT id FROM chats WHERE id=?", (chat,)).fetchone()
        ):
            raise ValueError("找不到这个对话。")
        if (
            chat
            and c.execute(
                "SELECT id FROM messages WHERE chat=? AND status='streaming'", (chat,)
            ).fetchone()
        ):
            raise ValueError("这条对话正在生成回答。")
        ts = time.time()
        if retry:
            last = c.execute(
                "SELECT id,status FROM messages WHERE chat=? ORDER BY seq DESC LIMIT 1",
                (chat,),
            ).fetchone()
            if (
                not last
                or last["id"] != retry
                or last["status"] not in ("error", "interrupted", "stopped")
            ):
                raise ValueError("只能重试最后一次未完成的回答。")
            c.execute(
                "UPDATE messages SET text='',nodes='[]',events='[]',state='{}',error='',status='streaming',created=? WHERE id=?",
                (ts, retry),
            )
            c.execute("DELETE FROM message_views WHERE message_id=?", (retry,))
            return chat, retry, False
        if not chat:
            chat = ident()
            first_sentence = re.split(r"[。！？\n]", prompt.strip(), maxsplit=1)[0]
            title = " ".join((first_sentence or prompt).split())[:27]
            c.execute("INSERT INTO chats VALUES(?,?,NULL,?)", (chat, title, ts))
        c.execute(
            "INSERT INTO messages(id,chat,role,text,status,created) VALUES(?,?,?,?,?,?)",
            (ident(), chat, "user", prompt, "done", ts),
        )
        c.execute(
            "INSERT INTO messages(id,chat,role,status,created) VALUES(?,?,?,?,?)",
            (request_id, chat, "assistant", "streaming", ts),
        )
        c.execute("UPDATE chats SET updated=? WHERE id=?", (ts, chat))
        return chat, request_id, False


def save_reply(mid, intro, nodes, events, status="streaming", error=""):
    with db() as c:
        c.execute(
            "UPDATE messages SET text=?,nodes=?,events=?,status=?,error=? WHERE id=?",
            (intro, encode(nodes), encode(events), status, error, mid),
        )


def change_state(mid, changes):
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        row = c.execute("SELECT state,role FROM messages WHERE id=?", (mid,)).fetchone()
        if not row or row["role"] != "assistant":
            raise KeyError(mid)
        state = json.loads(row["state"])
        state.update(changes)
        if len(state) > 180:
            raise ValueError("该回答的状态项过多。")
        c.execute("UPDATE messages SET state=? WHERE id=?", (encode(state), mid))
        return state
