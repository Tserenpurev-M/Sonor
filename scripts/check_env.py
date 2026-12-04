"""Түлхүүрүүдийг шалгана. Утгыг нь ХЭЗЭЭ Ч хэвлэхгүй — зөвхөн OK / дутуу / алдаа."""
import json, os, pathlib, urllib.request

env = {}
for line in (pathlib.Path(__file__).resolve().parent.parent / ".env").read_text().splitlines():
    if "=" in line and not line.lstrip().startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()

def check(name, fn):
    if not env.get(name):
        print(f"✗ {name}: хоосон"); return
    try:
        fn(env[name]); print(f"✓ {name}: OK")
    except Exception as e:  # алдааны төрлийг л хэлнэ, утгыг биш
        print(f"✗ {name}: {type(e).__name__} — {str(e)[:120].replace(env[name], '***')}")

def db(url):
    import psycopg
    with psycopg.connect(url, connect_timeout=10) as c:
        c.execute("select 1")

def rest(_):
    req = urllib.request.Request(env["SUPABASE_URL"].rstrip("/") + "/rest/v1/",
        headers={"apikey": env["SUPABASE_SERVICE_ROLE_KEY"],
                 "Authorization": "Bearer " + env["SUPABASE_SERVICE_ROLE_KEY"]})
    urllib.request.urlopen(req, timeout=10).read(1)

def anthropic(key):
    req = urllib.request.Request("https://api.anthropic.com/v1/models",
        headers={"x-api-key": key, "anthropic-version": "2023-06-01"})
    json.loads(urllib.request.urlopen(req, timeout=10).read())

check("SUPABASE_DB_URL", db)
check("SUPABASE_URL", lambda v: None if v.startswith("https://") else (_ for _ in ()).throw(ValueError("https:// гэж эхлэх ёстой")))
check("SUPABASE_SERVICE_ROLE_KEY", rest)
check("ANTHROPIC_API_KEY", anthropic)
check("ADMIN_PASSWORD", lambda v: None if len(v) >= 12 else (_ for _ in ()).throw(ValueError("12-оос богино")))
