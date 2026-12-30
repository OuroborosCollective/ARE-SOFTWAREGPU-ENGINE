"""One external delivery actor per stream, in a separate private SQLite file.

Lease time and random ownership tokens are operational coordination only;
neither is stored in learner observations or used by the renderer/simulation.
Remote services still require read-before-retry and destination byte checks.
"""
from __future__ import annotations

import argparse
from contextlib import closing
import json
from pathlib import Path
import secrets
import sqlite3
import time

from .learning_export import read_batch


APPLICATION_ID = 0x41524558
SCHEMA = ("CREATE TABLE leases (stream_id TEXT PRIMARY KEY, batch_id TEXT NOT NULL, "
          "token TEXT NOT NULL, expires_ns INTEGER NOT NULL, fence INTEGER NOT NULL)")


def lease(database, lease_path, batch_id, *, action, token=None, ttl_seconds=3600, lane="learner-v1", _fixture=False):
    if action not in ("claim", "check", "renew", "release"):
        raise ValueError("EXPORT_LEASE_ACTION")
    if type(ttl_seconds) is not int or not 60 <= ttl_seconds <= 7200:
        raise ValueError("EXPORT_LEASE_TTL")
    if lane == "worldforge-qa":
        from .worldforge_qa_outbox import read_batch as read_qa_batch
        batch = read_qa_batch(database, batch_id, _fixture=_fixture)
    elif lane == "learner-v1" and not _fixture:
        batch = read_batch(database, batch_id)
    else:
        raise ValueError("EXPORT_LEASE_LANE_INVALID")
    path = Path(lease_path).expanduser()
    source = Path(database).expanduser().resolve(strict=True)
    if path.is_symlink():
        raise ValueError("EXPORT_LEASE_SYMLINK")
    path = path.resolve()
    protected = [source, *(Path(str(source) + suffix) for suffix in ("-wal", "-shm", "-journal"))]
    if any(path == item or (path.exists() and item.exists() and path.samefile(item))
           for item in protected):
        raise ValueError("EXPORT_LEASE_SOURCE_ALIAS")
    path.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
    with closing(sqlite3.connect(path, timeout=10, isolation_level=None)) as conn:
        conn.execute("BEGIN IMMEDIATE")
        try:
            app = conn.execute("PRAGMA application_id").fetchone()[0]
            if app == 0 and not conn.execute("SELECT 1 FROM sqlite_master LIMIT 1").fetchone():
                conn.execute(SCHEMA)
                conn.execute(f"PRAGMA application_id={APPLICATION_ID}")
                conn.execute("PRAGMA user_version=1")
            actual = conn.execute("SELECT sql FROM sqlite_master WHERE name='leases'").fetchone()
            if (conn.execute("PRAGMA application_id").fetchone()[0] != APPLICATION_ID
                    or conn.execute("PRAGMA user_version").fetchone()[0] != 1
                    or actual is None or actual[0] != SCHEMA):
                raise ValueError("EXPORT_LEASE_DATABASE_INVALID")
            row = conn.execute("SELECT batch_id,token,expires_ns,fence FROM leases WHERE stream_id=?",
                               (batch.stream_id,)).fetchone()
            # Lock acquisition can wait. Judge expiry using the time at which
            # this transaction actually owns the lease database, not entry time.
            now = time.time_ns()
            if action == "claim":
                if row is not None and row[2] > now:
                    result = {"acquired": False, "expires_ns": row[2], "fence": row[3]}
                else:
                    owner = secrets.token_hex(24)
                    until = now + ttl_seconds * 1_000_000_000
                    fence = 1 if row is None else row[3] + 1
                    conn.execute("INSERT INTO leases VALUES(?,?,?,?,?) ON CONFLICT(stream_id) DO UPDATE "
                                 "SET batch_id=excluded.batch_id,token=excluded.token,"
                                 "expires_ns=excluded.expires_ns,fence=excluded.fence",
                                 (batch.stream_id, batch_id, owner, until, fence))
                    result = {"acquired": True, "token": owner, "expires_ns": until, "fence": fence}
            else:
                if (row is None or not isinstance(token, str) or not secrets.compare_digest(row[1], token)
                        or row[0] != batch_id or row[2] <= now):
                    raise ValueError("EXPORT_LEASE_NOT_OWNED_OR_EXPIRED")
                if action == "renew":
                    until = now + ttl_seconds * 1_000_000_000
                    conn.execute("UPDATE leases SET expires_ns=? WHERE stream_id=? AND token=?",
                                 (until, batch.stream_id, token))
                elif action == "release":
                    # Preserve the fencing counter; never erase source/outbox data.
                    until = 0
                    conn.execute("UPDATE leases SET expires_ns=0 WHERE stream_id=? AND token=?",
                                 (batch.stream_id, token))
                else:
                    until = row[2]
                result = {"owned": True, "expires_ns": until, "fence": row[3], "action": action}
            conn.commit()
            return {"protocol": "are.learning-export-lease.v1", "stream_id": batch.stream_id,
                    "batch_id": batch_id, **result}
        except BaseException:
            conn.rollback()
            raise


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("claim", "check", "renew", "release"))
    parser.add_argument("--db", type=Path, required=True)
    parser.add_argument("--lease-db", type=Path, required=True)
    parser.add_argument("--batch-id", required=True)
    parser.add_argument("--token")
    parser.add_argument("--lane", choices=("learner-v1", "worldforge-qa"), default="learner-v1")
    args = parser.parse_args(argv)
    print(json.dumps(lease(args.db, args.lease_db, args.batch_id,
                           action=args.action, token=args.token, lane=args.lane), sort_keys=True))


if __name__ == "__main__":
    main()
