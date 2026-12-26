"""Local-only account persistence regressions; no production database access."""
import os
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from account_storage import AccountStore, DatabaseUnavailable, DuplicateUsername


class SQLiteStorageTests(unittest.TestCase):
    def test_existing_schema_and_persistence(self):
        with tempfile.TemporaryDirectory() as directory:
            path = str(Path(directory) / "test.db")
            conn = sqlite3.connect(path)
            conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL)")
            conn.execute("INSERT INTO users(username,password_hash) VALUES ('legacy','synthetic_hash')")
            conn.commit()
            conn.close()
            store = AccountStore(path)
            store.initialize()
            self.assertEqual(store.get_login("legacy"), (1, "synthetic_hash", None, None))
            store.register("test_user", "hash", "Dindigul", "image")
            self.assertEqual(store.get_login("test_user"), (2, "hash", "Dindigul", "image"))
            with self.assertRaises(DuplicateUsername):
                store.register("test_user", "other", "", "")
            self.assertEqual(store.update_profile("test_user", "Tamil Nadu", ""), (2, "Tamil Nadu", "image"))
            restarted = AccountStore(path)
            restarted.initialize()
            self.assertEqual(restarted.get_login("test_user"), (2, "hash", "Tamil Nadu", "image"))
            self.assertIsNone(restarted.update_profile("missing", "none", ""))
            self.assertIsNone(restarted.get_login("' OR 1=1 --"))
            restarted.check()

    def test_required_persistence_without_url(self):
        with self.assertRaises(DatabaseUnavailable):
            AccountStore("unused", require_persistent=True)

    def test_invalid_dsn_never_creates_sqlite(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "must-not-exist.db"
            store = AccountStore(str(path), "invalid DSN", require_persistent=True)
            with self.assertRaisesRegex(DatabaseUnavailable, "^Account database unavailable$"):
                store.initialize()
            self.assertFalse(path.exists())


def test_postgres_auth_api(api_client, app_module, monkeypatch, tmp_path):
    """Real temporary PostgreSQL service, explicitly restricted to local CI."""
    import pytest
    dsn = os.getenv("LEAFGUARD_TEST_POSTGRES_DSN")
    if not dsn:
        if os.getenv("CI") == "true":
            pytest.fail("CI PostgreSQL service was not configured")
        pytest.skip("No isolated PostgreSQL service configured")
    url = urlsplit(dsn)
    assert url.hostname == "127.0.0.1" and url.path == "/leafguard_test"
    assert url.username == "leafguard_test" and url.port == 5432
    store = AccountStore(str(tmp_path / "fallback.db"), dsn)
    store.initialize()
    monkeypatch.setattr(app_module, "account_store", store)
    import uuid
    name = "ci_" + uuid.uuid4().hex[:20]
    payload = {"username": name, "password": "Synthetic!2026", "location": "first"}
    assert api_client.get("/ready").status_code == 200
    assert api_client.post("/api/auth/register", json=payload).status_code == 200
    duplicate = api_client.post("/api/auth/register", json=payload)
    assert duplicate.status_code == 400 and "exists" in duplicate.json["error"]
    login = api_client.post("/api/auth/login", json=payload)
    assert login.status_code == 200 and login.json["success"]
    uid = login.json["user"]["id"]
    token = login.json["token"]
    assert api_client.post("/api/auth/update", json={"username": name, "location":"second"}).status_code == 401
    res = api_client.post("/api/auth/update", json={"username": name,"location":"second"},
                          headers={"Authorization":f"Bearer {token}"})
    assert res.status_code == 200 and res.json["user"]["id"] == uid
    restarted = AccountStore(str(tmp_path / "fallback.db"), dsn)
    restarted.initialize()
    monkeypatch.setattr(app_module, "account_store", restarted)
    again = api_client.post("/api/auth/login", json=payload)
    assert again.json["user"]["location"] == "second" and again.json["user"]["id"] == uid
    assert not (tmp_path / "fallback.db").exists()


if __name__ == "__main__":
    unittest.main()
