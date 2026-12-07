"""Opt-in, durable export journal for the existing ARE SQLite learning store.

Public API (stdlib only):

* ``enable_capture(path)`` atomically installs additive capture tables/triggers,
  creates the canonical coordinate tables if absent, and bootstraps retained
  samples once. Existing coordinate profiles and bloom weights become context,
  never new events; future changed states/weights receive their own event kinds.
* ``export_status(path)`` reads counts and the pending manifest without enabling
  capture. ``prepare_batch(path)`` returns a frozen :class:`PreparedBatch` or
  ``None`` below 4,090 unreserved events. It durably reserves the oldest 1,500;
  every pending retry returns the original bytes and ID.
* ``read_batch(path, batch_id)`` reads an existing batch, including after ack.
* ``read_context(path)`` returns the immutable activation snapshot of models,
  coordinate profiles and any canonical bloom_weights table. These snapshots
  are historical context, never counted toward the event threshold or batch.
  ``context_payload(path)`` returns its exact SHA-bound UTF-8 bytes, including
  the final LF; callers need not reserialize it.
  ``write_context(path, output_dir)`` publishes that context independently of
  whether the first event batch has reached its threshold.
* ``acknowledge_batch(path, batch_id, sha256, remote_receipt)`` records caller
  supplied readback evidence. This offline module does not authenticate a remote
  service. The receipt must contain matching ``sha256``, ``readback_verified``
  exactly True, and nonempty ``target``/``uri``. Repeating the same ack is safe.
* ``write_batch(batch, output_dir, source_path=...)`` atomically publishes
  ``<batch_id>.jsonl``, ``<batch_id>.manifest.json`` and a SHA-bound
  ``<stream_id>.context.json``. An interrupted write
  leaves the database batch pending; retry reuses identical existing files.

CLI: ``python -m software_gpu.training.learning_export enable --db PATH``;
``status --db PATH``; ``prepare --db PATH [--output-dir DIRECTORY]``;
``ack --db PATH --batch-id ID --sha256 SHA --remote-receipt FILE``.

No network, source deletion, policy change, sample reconstruction, or automatic
acknowledgment occurs. Enable capture before starting new writers. SQLite schema
triggers also cover already-open writers on their next transaction. Existing
source retention remains 4,096. Capture order is not a measurement timestamp.
An unknown engine revision stays unknown. Coordinate events contain raw state
transitions, not extracted or independently verified A/B pairs. SQLite has
already converted bound NaN values to NULL; that lost origin cannot be recovered.
Malformed/nonfinite JSON is retained in the journal and blocks batch preparation
explicitly rather than being silently normalized, skipped, or published.
"""
from __future__ import annotations

import argparse
from contextlib import contextmanager
from dataclasses import dataclass
import hashlib
import json
import math
import os
from pathlib import Path
import re
import sqlite3
import stat
import sys
import tempfile
import uuid


APPLICATION_ID = 0x4152454C
USER_VERSION = 1
TRIGGER_COUNT = 4090
LEGACY_CAPTURE_TRIGGER_COUNT = 4115
BATCH_SIZE = 1500
EVENT_PROTOCOL = "are.learning-event.v1"
BATCH_PROTOCOL = "are.learning-export-batch.v1"
CONTEXT_PROTOCOL = "are.learning-export-context.v1"
CAPTURE_PROTOCOL = "are.learning-capture.v1"
PREFIX = "are_learning_export_"
META = PREFIX + "meta_v1"
EVENTS = PREFIX + "events_v1"
BATCHES = PREFIX + "batches_v1"
ASSIGNMENTS = PREFIX + "assignments_v1"
CONTEXT = PREFIX + "context_v1"
MAX_RECEIPT_BYTES = 1 << 20
MAX_BATCH_BYTES = 256 << 20
_SHA = re.compile(r"[0-9a-f]{64}\Z")
_STREAM = re.compile(r"[0-9a-f]{32}\Z")
_SAMPLE_COLUMNS = {
    "id": "INTEGER", "scope": "TEXT", "outcome": "TEXT", "served": "TEXT",
    "reference_ns": "INTEGER", "candidate_ns": "INTEGER",
    "reference_hash": "TEXT", "candidate_hash": "TEXT",
}
_MODEL_COLUMNS = {
    "scope": "TEXT", "runs": "INTEGER", "pairs": "INTEGER",
    "reference_ns": "REAL", "candidate_ns": "REAL", "log_gain": "REAL",
    "recent_wins": "INTEGER", "blocked": "INTEGER",
}
_MODEL_REAL_COLUMNS = ("reference_ns", "candidate_ns", "log_gain")
_COORD_COLUMNS = {"id": "INTEGER", "scope": "TEXT", "revision": "INTEGER",
                  "state": "TEXT", "rest": "INTEGER"}
_BLOOM_COLUMNS = {"frame_key": "TEXT", "gain_step": "INTEGER"}


class ExportError(ValueError):
    """An invalid contract never advances export state."""


@dataclass(frozen=True)
class PreparedBatch:
    stream_id: str
    batch_id: str
    sha256: str
    record_count: int
    first_seq: int
    last_seq: int
    payload: bytes
    manifest: dict


def _require(ok, message):
    if not ok:
        raise ExportError(message)


def _finite_float(value):
    result = float(value)
    _require(math.isfinite(result), "EXPORT_NONFINITE_JSON")
    return result


def _unique_object(pairs):
    result = {}
    for key, value in pairs:
        _require(key not in result, "EXPORT_DUPLICATE_JSON_KEY")
        result[key] = value
    return result


def _reject_constant(value):
    raise ExportError("EXPORT_NONFINITE_JSON:" + value)


def _loads(raw):
    try:
        return json.loads(raw, object_pairs_hook=_unique_object,
                          parse_constant=_reject_constant, parse_float=_finite_float)
    except (ValueError, UnicodeError, RecursionError, OverflowError) as exc:
        raise ExportError("EXPORT_INVALID_JSON:" + str(exc)) from exc


def _canonical(value):
    try:
        def validate(item):
            if isinstance(item, dict):
                _require(all(type(key) is str for key in item), "EXPORT_JSON_KEY_INVALID")
                for child in item.values():
                    validate(child)
            elif isinstance(item, list):
                for child in item:
                    validate(child)
            else:
                _require(item is None or type(item) in (str, int, float, bool), "EXPORT_JSON_TYPE_INVALID")
        validate(value)
        # Round-tripping also rejects finite-overflow forms such as 9e999,
        # not merely NaN/Infinity literals.
        encoded = json.dumps(value, ensure_ascii=False, sort_keys=True,
                             separators=(",", ":"), allow_nan=False).encode("utf-8")
        _loads(encoded)
        return encoded
    except (TypeError, ValueError, UnicodeError, RecursionError, OverflowError) as exc:
        raise ExportError("EXPORT_INVALID_JSON:" + str(exc)) from exc


def _json_fields(alias, fields):
    return "json_object(" + ",".join("'" + name + "'," + alias + "." + name
                                      for name in fields) + ")"


def _sample_json(alias):
    # SQLite json_object rounds REALs on some supported versions. Their original
    # values live in native REAL outbox columns and are restored by _event; NULL
    # placeholders here are storage layout, never the exported source values.
    model = "json_object(" + ",".join(
        "'" + name + "'," + ("NULL" if name in _MODEL_REAL_COLUMNS else "m." + name)
        for name in _MODEL_COLUMNS) + ")"
    return ("json_object('source_fields'," + _json_fields(alias, _SAMPLE_COLUMNS)
            + ",'model_at_capture',json((SELECT " + model
            + " FROM models AS m WHERE m.scope=" + alias + ".scope)))")


def _model_reals(alias):
    return ",".join("(SELECT m." + field + " FROM models AS m WHERE m.scope=" + alias + ".scope)"
                    for field in _MODEL_REAL_COLUMNS)


def _coord_json(old, new):
    before = "NULL" if old is None else _json_fields(old, _COORD_COLUMNS)
    return "json_object('before'," + before + ",'after'," + _json_fields(new, _COORD_COLUMNS) + ")"


def _bloom_json(old, new):
    before = "NULL" if old is None else _json_fields(old, _BLOOM_COLUMNS)
    return "json_object('before'," + before + ",'after'," + _json_fields(new, _BLOOM_COLUMNS) + ")"


_OBJECTS = {
    META: f"""CREATE TABLE {META} (
        singleton INTEGER PRIMARY KEY CHECK(singleton=1), protocol TEXT NOT NULL,
        stream_id TEXT NOT NULL UNIQUE, trigger_count INTEGER NOT NULL CHECK(trigger_count={TRIGGER_COUNT}),
        batch_size INTEGER NOT NULL CHECK(batch_size=1500), exporter_source_sha256 TEXT NOT NULL,
        context_json TEXT NOT NULL, context_sha256 TEXT NOT NULL)""",
    EVENTS: f"""CREATE TABLE {EVENTS} (
        event_seq INTEGER PRIMARY KEY AUTOINCREMENT,
        event_kind TEXT NOT NULL CHECK(event_kind IN
          ('learning_sample','coordinate_state_transition','bloom_weight_transition')),
        capture_kind TEXT NOT NULL CHECK(capture_kind IN
          ('legacy_bootstrap','sample_insert','coordinate_insert','coordinate_state_update',
           'bloom_insert','bloom_gain_update')),
        raw_json TEXT NOT NULL, model_reference_ns REAL, model_candidate_ns REAL, model_log_gain REAL)""",
    BATCHES: f"""CREATE TABLE {BATCHES} (
        batch_id TEXT PRIMARY KEY, stream_id TEXT NOT NULL,
        state TEXT NOT NULL CHECK(state IN ('pending','acked')),
        record_count INTEGER NOT NULL CHECK(record_count=1500),
        first_seq INTEGER NOT NULL, last_seq INTEGER NOT NULL,
        sha256 TEXT NOT NULL, payload BLOB NOT NULL, manifest_json TEXT NOT NULL,
        remote_receipt_json TEXT,
        CHECK((state='pending' AND remote_receipt_json IS NULL) OR
              (state='acked' AND remote_receipt_json IS NOT NULL)))""",
    ASSIGNMENTS: f"""CREATE TABLE {ASSIGNMENTS} (
        event_seq INTEGER PRIMARY KEY REFERENCES {EVENTS}(event_seq),
        batch_id TEXT NOT NULL REFERENCES {BATCHES}(batch_id),
        position INTEGER NOT NULL CHECK(position>=0 AND position<1500),
        UNIQUE(batch_id,position))""",
    CONTEXT: f"""CREATE TABLE {CONTEXT} (
        context_seq INTEGER PRIMARY KEY AUTOINCREMENT,
        source_table TEXT NOT NULL, source_row_id INTEGER NOT NULL, raw_json TEXT NOT NULL)""",
    PREFIX + "one_pending_v1": f"CREATE UNIQUE INDEX {PREFIX}one_pending_v1 ON {BATCHES}(stream_id) WHERE state='pending'",
    PREFIX + "samples_insert_v1": f"""CREATE TRIGGER {PREFIX}samples_insert_v1
        AFTER INSERT ON samples BEGIN
        INSERT INTO {EVENTS}(event_kind,capture_kind,raw_json,model_reference_ns,model_candidate_ns,model_log_gain)
        VALUES('learning_sample','sample_insert',{_sample_json('NEW')},{_model_reals('NEW')}); END""",
    PREFIX + "coordinate_insert_v1": f"""CREATE TRIGGER {PREFIX}coordinate_insert_v1
        AFTER INSERT ON coordinate_search_v1 BEGIN
        INSERT INTO {EVENTS}(event_kind,capture_kind,raw_json)
        VALUES('coordinate_state_transition','coordinate_insert',{_coord_json(None, 'NEW')}); END""",
    PREFIX + "coordinate_update_v1": f"""CREATE TRIGGER {PREFIX}coordinate_update_v1
        AFTER UPDATE OF state ON coordinate_search_v1 WHEN NEW.state IS NOT OLD.state BEGIN
        INSERT INTO {EVENTS}(event_kind,capture_kind,raw_json)
        VALUES('coordinate_state_transition','coordinate_state_update',{_coord_json('OLD', 'NEW')}); END""",
    PREFIX + "bloom_insert_v1": f"""CREATE TRIGGER {PREFIX}bloom_insert_v1
        AFTER INSERT ON bloom_weights BEGIN
        INSERT INTO {EVENTS}(event_kind,capture_kind,raw_json)
        VALUES('bloom_weight_transition','bloom_insert',{_bloom_json(None, 'NEW')}); END""",
    PREFIX + "bloom_update_v1": f"""CREATE TRIGGER {PREFIX}bloom_update_v1
        AFTER UPDATE OF gain_step ON bloom_weights WHEN NEW.gain_step IS NOT OLD.gain_step BEGIN
        INSERT INTO {EVENTS}(event_kind,capture_kind,raw_json)
        VALUES('bloom_weight_transition','bloom_gain_update',{_bloom_json('OLD', 'NEW')}); END""",
}
for _table in (META, EVENTS, CONTEXT, ASSIGNMENTS):
    for _action in ("UPDATE", "DELETE"):
        _name = _table + "_no_" + _action.lower()
        _OBJECTS[_name] = (f"CREATE TRIGGER {_name} BEFORE {_action} ON {_table} "
                           "BEGIN SELECT RAISE(ABORT,'EXPORT_APPEND_ONLY'); END")
for _table, _key in ((META, "singleton"), (EVENTS, "event_seq"),
                     (CONTEXT, "context_seq"), (ASSIGNMENTS, "event_seq"), (BATCHES, "batch_id")):
    _name = _table + "_no_replace"
    _OBJECTS[_name] = (f"CREATE TRIGGER {_name} BEFORE INSERT ON {_table} "
                       f"WHEN EXISTS(SELECT 1 FROM {_table} WHERE {_key}=NEW.{_key}) "
                       "BEGIN SELECT RAISE(ABORT,'EXPORT_APPEND_ONLY'); END")
_OBJECTS[PREFIX + "batch_no_delete_v1"] = (
    f"CREATE TRIGGER {PREFIX}batch_no_delete_v1 BEFORE DELETE ON {BATCHES} "
    "BEGIN SELECT RAISE(ABORT,'EXPORT_APPEND_ONLY'); END")
_OBJECTS[PREFIX + "batch_immutable_v1"] = (
    f"CREATE TRIGGER {PREFIX}batch_immutable_v1 BEFORE UPDATE OF "
    f"batch_id,stream_id,record_count,first_seq,last_seq,sha256,payload,manifest_json ON {BATCHES} "
    "BEGIN SELECT RAISE(ABORT,'EXPORT_BATCH_IMMUTABLE'); END")
_OBJECTS[PREFIX + "batch_ack_only_v1"] = (
    f"CREATE TRIGGER {PREFIX}batch_ack_only_v1 BEFORE UPDATE OF state,remote_receipt_json ON {BATCHES} "
    "WHEN NOT(OLD.state='pending' AND NEW.state='acked' AND OLD.remote_receipt_json IS NULL "
    "AND NEW.remote_receipt_json IS NOT NULL) "
    "BEGIN SELECT RAISE(ABORT,'EXPORT_ACK_TRANSITION_INVALID'); END")
del _table, _action, _key, _name
# Existing v1 streams retain the exact activation schema and historical metadata.
_LEGACY_META_SQL = _OBJECTS[META].replace(
    "CHECK(trigger_count=4090)", "CHECK(trigger_count=4115)")


def _normalize_sql(sql):
    return " ".join(sql.strip().rstrip(";").split())


def _table_columns(conn, table):
    row = conn.execute("SELECT type FROM sqlite_master WHERE name=?", (table,)).fetchone()
    _require(row is not None and row[0] == "table", "EXPORT_SOURCE_TABLE_INVALID:" + table)
    return conn.execute(f'PRAGMA table_info("{table}")').fetchall()


def _validate_columns(conn, table, expected, primary):
    columns = _table_columns(conn, table)
    observed = {row[1]: row[2].upper() for row in columns}
    _require(observed == expected and [row[1] for row in columns if row[5]] == ([] if primary is None else [primary]),
             "EXPORT_SOURCE_SCHEMA_UNSUPPORTED:" + table)


def _validate_source(conn, *, coordinates=False):
    _require(conn.execute("PRAGMA application_id").fetchone()[0] == APPLICATION_ID
             and conn.execute("PRAGMA user_version").fetchone()[0] == USER_VERSION,
             "EXPORT_DATABASE_IDENTITY_INVALID")
    _validate_columns(conn, "samples", _SAMPLE_COLUMNS, "id")
    _validate_columns(conn, "models", _MODEL_COLUMNS, "scope")
    if coordinates:
        _validate_columns(conn, "coordinate_search_v1", _COORD_COLUMNS, "id")
        _validate_columns(conn, "coordinate_approved_v1", {"profile_id": "INTEGER"}, "profile_id")
        sql = conn.execute("SELECT sql FROM sqlite_master WHERE name='coordinate_search_v1'").fetchone()[0]
        _require("AUTOINCREMENT" in sql.upper(), "EXPORT_COORDINATE_SCHEMA_UNSUPPORTED")
        by_name = {row[1]: row for row in _table_columns(conn, "coordinate_search_v1")}
        _require(all(by_name[name][3] for name in ("revision", "state", "rest"))
                 and by_name["rest"][4] == "0", "EXPORT_COORDINATE_SCHEMA_UNSUPPORTED")
        unique_scope = False
        for index in conn.execute("PRAGMA index_list(coordinate_search_v1)"):
            if index[2] and not index[4]:
                # Names come from SQLite; quote them as identifiers, not SQL.
                name = index[1].replace('"', '""')
                unique_scope |= [row[2] for row in conn.execute(f'PRAGMA index_info("{name}")')] == ["scope"]
        _require(unique_scope, "EXPORT_COORDINATE_SCHEMA_UNSUPPORTED")
        _validate_columns(conn, "bloom_weights", _BLOOM_COLUMNS, None)
        columns = {row[1]: row for row in _table_columns(conn, "bloom_weights")}
        unique_frame = False
        for index in conn.execute("PRAGMA index_list(bloom_weights)"):
            if index[2] and not index[4]:
                name = index[1].replace('"', '""')
                unique_frame |= [row[2] for row in conn.execute(f'PRAGMA index_info("{name}")')] == ["frame_key"]
        _require(columns["gain_step"][3] and unique_frame, "EXPORT_BLOOM_SCHEMA_UNSUPPORTED")


@contextmanager
def _connection(path, *, write=False):
    source = Path(path).expanduser().resolve(strict=True)
    _require(stat.S_ISREG(source.stat().st_mode), "EXPORT_DATABASE_NOT_REGULAR")
    conn = sqlite3.connect(source.as_uri() + ("?mode=rw" if write else "?mode=ro"),
                           uri=True, timeout=30, isolation_level=None)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA foreign_keys=ON")
        yield conn
    finally:
        conn.close()


@contextmanager
def _transaction(conn, *, write=False):
    conn.execute("BEGIN IMMEDIATE" if write else "BEGIN")
    try:
        yield
        conn.commit()
    except BaseException:
        conn.rollback()
        raise


def _enabled(conn):
    return conn.execute("SELECT 1 FROM sqlite_master WHERE name=?", (META,)).fetchone() is not None


def _verify_capture(conn):
    _validate_source(conn, coordinates=True)
    capture_threshold = TRIGGER_COUNT
    for name, sql in _OBJECTS.items():
        row = conn.execute("SELECT sql FROM sqlite_master WHERE name=?", (name,)).fetchone()
        _require(row is not None and row[0] is not None,
                 "EXPORT_CAPTURE_SCHEMA_CHANGED:" + name)
        observed_sql = _normalize_sql(row[0])
        if name == META and observed_sql == _normalize_sql(_LEGACY_META_SQL):
            capture_threshold = LEGACY_CAPTURE_TRIGGER_COUNT
        else:
            _require(observed_sql == _normalize_sql(sql),
                     "EXPORT_CAPTURE_SCHEMA_CHANGED:" + name)
    rows = conn.execute(f"SELECT * FROM {META}").fetchall()
    _require(len(rows) == 1, "EXPORT_META_INVALID")
    meta = dict(rows[0])
    _require(meta["protocol"] == CAPTURE_PROTOCOL
             and isinstance(meta["stream_id"], str) and _STREAM.fullmatch(meta["stream_id"])
             and meta["trigger_count"] == capture_threshold and meta["batch_size"] == BATCH_SIZE
             and isinstance(meta["exporter_source_sha256"], str) and _SHA.fullmatch(meta["exporter_source_sha256"])
             and isinstance(meta["context_json"], str) and isinstance(meta["context_sha256"], str)
             and _SHA.fullmatch(meta["context_sha256"])
             and hashlib.sha256(meta["context_json"].encode()).hexdigest() == meta["context_sha256"],
             "EXPORT_META_INVALID")
    meta["context_record_count"] = conn.execute(f"SELECT COUNT(*) FROM {CONTEXT}").fetchone()[0]
    return meta


def _code_sha256():
    return hashlib.sha256(Path(__file__).read_bytes()).hexdigest()


def _capture_context(conn, stream_id, exporter_sha):
    # sqlite3 exposes native REAL values directly. Python JSON's round-trip
    # conversion preserves these stored doubles; SQLite JSON's rounding does not.
    for table, columns, order in (("models", _MODEL_COLUMNS, "scope"),
                                  ("coordinate_search_v1", _COORD_COLUMNS, "id"),
                                  ("bloom_weights", _BLOOM_COLUMNS, "frame_key")):
        for source in conn.execute(f"SELECT rowid AS export_rowid,{','.join(columns)} FROM {table} ORDER BY {order}"):
            raw = {name: source[name] for name in columns}
            conn.execute(f"INSERT INTO {CONTEXT}(source_table,source_row_id,raw_json) VALUES(?,?,?)",
                         (table, source["export_rowid"], _canonical(raw).decode()))
    records = [dict(context_seq=row["context_seq"], source_table=row["source_table"],
                    source_row_id=row["source_row_id"], raw=_loads(row["raw_json"]))
               for row in conn.execute(f"SELECT * FROM {CONTEXT} ORDER BY context_seq")]
    return dict(protocol=CONTEXT_PROTOCOL, stream_id=stream_id, source_revision=None,
                snapshot_semantics="activation_snapshot_not_measurements_or_new_training_events",
                capture_exporter_source_sha256=exporter_sha,
                record_count=len(records), records=records)


def enable_capture(path):
    """Enable atomically once; existing data/policy/retention are preserved.

    Re-enabling verifies the installed schema and returns the same stream. A
    missing/tampered trigger is rejected rather than silently repaired: missed
    historical events cannot be reconstructed or claimed as captured.
    """
    with _connection(path, write=True) as conn, _transaction(conn, write=True):
        _validate_source(conn)
        if _enabled(conn):
            _verify_capture(conn)
            return _status(conn)
        collisions = conn.execute("SELECT name FROM sqlite_master WHERE name GLOB ?", (PREFIX + "*",)).fetchall()
        _require(not collisions, "EXPORT_CAPTURE_SCHEMA_COLLISION")
        # This is the existing refiner's canonical additive schema, not a fake
        # table or replacement policy. Old writers can use it without code edits.
        conn.execute("CREATE TABLE IF NOT EXISTS coordinate_search_v1 "
                     "(id INTEGER PRIMARY KEY AUTOINCREMENT, scope TEXT UNIQUE, "
                     "revision INTEGER NOT NULL, state TEXT NOT NULL, rest INTEGER NOT NULL DEFAULT 0)")
        conn.execute("CREATE TABLE IF NOT EXISTS coordinate_approved_v1 (profile_id INTEGER PRIMARY KEY)")
        conn.execute("CREATE TABLE IF NOT EXISTS bloom_weights (frame_key TEXT UNIQUE, gain_step INTEGER NOT NULL)")
        _validate_source(conn, coordinates=True)
        # Execute individual statements: executescript can implicitly commit.
        for sql in _OBJECTS.values():
            conn.execute(sql)
        conn.execute(f"INSERT INTO {EVENTS}(event_kind,capture_kind,raw_json,model_reference_ns,model_candidate_ns,model_log_gain) "
                     f"SELECT 'learning_sample','legacy_bootstrap',{_sample_json('s')},{_model_reals('s')} "
                     "FROM samples AS s ORDER BY s.id")
        stream_id, exporter_sha = uuid.uuid4().hex, _code_sha256()
        context = _canonical(_capture_context(conn, stream_id, exporter_sha)) + b"\n"
        conn.execute(f"INSERT INTO {META} VALUES(1,?,?,?,?,?,?,?)",
                     (CAPTURE_PROTOCOL, stream_id, TRIGGER_COUNT, BATCH_SIZE, exporter_sha,
                      context.decode(), hashlib.sha256(context).hexdigest()))
        _verify_capture(conn)
        return _status(conn)


def _status(conn):
    meta = _verify_capture(conn)
    totals = conn.execute(f"SELECT COUNT(*),COALESCE(SUM(capture_kind='legacy_bootstrap'),0),"
                          "COALESCE(SUM(event_kind='coordinate_state_transition'),0),"
                          f"COALESCE(SUM(event_kind='bloom_weight_transition'),0) FROM {EVENTS}").fetchone()
    assigned = conn.execute(f"SELECT COUNT(*) FROM {ASSIGNMENTS}").fetchone()[0]
    acked = conn.execute(f"SELECT COUNT(*) FROM {ASSIGNMENTS} AS a JOIN {BATCHES} AS b "
                        "ON a.batch_id=b.batch_id WHERE b.state='acked'").fetchone()[0]
    pending = conn.execute(f"SELECT * FROM {BATCHES} WHERE state='pending'").fetchone()
    return dict(enabled=True, stream_id=meta["stream_id"], total_events=totals[0],
                unexported_events=totals[0] - acked, available_events=totals[0] - assigned,
                acknowledged_events=acked, pending_batch=_batch(pending, meta).manifest if pending else None,
                legacy_events=totals[1], coordinate_events=totals[2], bloom_events=totals[3],
                context_snapshots=conn.execute(f"SELECT COUNT(*) FROM {CONTEXT}").fetchone()[0],
                source_samples=conn.execute("SELECT COUNT(*) FROM samples").fetchone()[0],
                trigger_count=TRIGGER_COUNT, capture_trigger_count=meta["trigger_count"],
                batch_size=BATCH_SIZE)


def export_status(path):
    """Read status without enabling capture, changing policies, or creating DBs."""
    with _connection(path) as conn, _transaction(conn):
        _validate_source(conn)
        if not _enabled(conn):
            return dict(enabled=False, stream_id=None, total_events=0, unexported_events=0,
                        available_events=0, acknowledged_events=0, pending_batch=None,
                        legacy_events=0, coordinate_events=0, bloom_events=0, context_snapshots=0,
                        source_samples=conn.execute("SELECT COUNT(*) FROM samples").fetchone()[0],
                        trigger_count=TRIGGER_COUNT, capture_trigger_count=None, batch_size=BATCH_SIZE)
        return _status(conn)


def read_context(path):
    """Return the immutable activation context; none of its rows are new events."""
    with _connection(path) as conn, _transaction(conn):
        _require(_enabled(conn), "EXPORT_CAPTURE_NOT_ENABLED")
        meta = _verify_capture(conn)
        raw = meta["context_json"]
    context = _loads(raw)
    _require(isinstance(context, dict) and context.get("protocol") == CONTEXT_PROTOCOL
             and context.get("stream_id") == meta["stream_id"]
             and isinstance(context.get("records"), list)
             and len(context["records"]) == context.get("record_count") == meta["context_record_count"],
             "EXPORT_CONTEXT_INTEGRITY_INVALID")
    return context


def context_payload(path):
    """Return exact stored canonical UTF-8 context JSON plus its final LF."""
    with _connection(path) as conn, _transaction(conn):
        _require(_enabled(conn), "EXPORT_CAPTURE_NOT_ENABLED")
        return _verify_capture(conn)["context_json"].encode("utf-8")


def _event(meta, row):
    raw = _loads(row["raw_json"])
    _require(isinstance(raw, dict), "EXPORT_EVENT_INVALID")
    if row["event_kind"] == "learning_sample":
        fields = raw.get("source_fields")
        _require(isinstance(fields, dict) and set(fields) == set(_SAMPLE_COLUMNS), "EXPORT_SAMPLE_FIELDS_INVALID")
        model = raw.get("model_at_capture")
        _require(model is None or (isinstance(model, dict) and set(model) == set(_MODEL_COLUMNS)),
                 "EXPORT_MODEL_FIELDS_INVALID")
        if model is not None:
            for name in _MODEL_REAL_COLUMNS:
                model[name] = row["model_" + name]
    elif row["event_kind"] == "coordinate_state_transition":
        fields = raw.get("after")
        _require(isinstance(fields, dict) and set(fields) == set(_COORD_COLUMNS), "EXPORT_COORDINATE_FIELDS_INVALID")
        for state in (raw.get("before"), fields):
            if state is not None:
                _require(isinstance(state, dict) and set(state) == set(_COORD_COLUMNS), "EXPORT_COORDINATE_FIELDS_INVALID")
                _require(isinstance(_loads(state["state"]), dict), "EXPORT_COORDINATE_STATE_INVALID")
    else:
        _require(row["event_kind"] == "bloom_weight_transition", "EXPORT_EVENT_KIND_INVALID")
        fields = raw.get("after")
        _require(isinstance(fields, dict) and set(fields) == set(_BLOOM_COLUMNS), "EXPORT_BLOOM_FIELDS_INVALID")
        old = raw.get("before")
        _require(old is None or (isinstance(old, dict) and set(old) == set(_BLOOM_COLUMNS)),
                 "EXPORT_BLOOM_FIELDS_INVALID")
    scope = None if row["event_kind"] == "bloom_weight_transition" else _loads(fields["scope"])
    _require(scope is None or isinstance(scope, dict), "EXPORT_SCOPE_INVALID")
    if row["event_kind"] != "bloom_weight_transition":
        _require(scope is not None, "EXPORT_SCOPE_INVALID")
    legacy = row["capture_kind"] == "legacy_bootstrap"
    return dict(protocol=EVENT_PROTOCOL, id=meta["stream_id"] + ":" + str(row["event_seq"]),
                stream_id=meta["stream_id"], event_seq=row["event_seq"],
                event_kind=row["event_kind"], capture_kind=row["capture_kind"], scope=scope, raw=raw,
                provenance=dict(legacy=legacy, source_revision=None, measurement_timestamp=None,
                                source_revision_status="unknown_not_recorded_by_source",
                                scope_status=("not_stored_in_bloom_weights" if scope is None else "recorded_source_json"),
                                capture_exporter_source_sha256=meta["exporter_source_sha256"],
                                snapshot_semantics=("activation_context_not_historical_sample_model" if legacy else
                                                    "source_row_and_context_at_trigger_in_same_transaction"),
                                coordinate_semantics="raw_state_transition_not_individual_ab_pairs",
                                null_semantics="stored_sql_null_original_binding_origin_unknown",
                                independently_replicated=False))


def _batch(row, meta=None):
    _require(row is not None, "EXPORT_BATCH_UNKNOWN")
    payload = bytes(row["payload"])
    manifest = _loads(row["manifest_json"])
    _require(isinstance(manifest, dict) and manifest.get("protocol") == BATCH_PROTOCOL
             and len(payload) <= MAX_BATCH_BYTES
             and hashlib.sha256(payload).hexdigest() == row["sha256"]
             and manifest.get("sha256") == row["sha256"]
             and manifest.get("bytes") == len(payload)
             and manifest.get("batch_id") == row["batch_id"]
             and manifest.get("stream_id") == row["stream_id"]
             and manifest.get("record_count") == row["record_count"] == BATCH_SIZE
             and manifest.get("first_event_seq") == row["first_seq"]
             and manifest.get("last_event_seq") == row["last_seq"], "EXPORT_BATCH_INTEGRITY_INVALID")
    if meta is not None:
        _require(row["stream_id"] == meta["stream_id"]
                 and manifest.get("context_sha256") == meta["context_sha256"]
                 and manifest.get("context_bytes") == len(meta["context_json"].encode())
                 and manifest.get("context_record_count") == meta["context_record_count"],
                 "EXPORT_CONTEXT_INTEGRITY_INVALID")
    return PreparedBatch(row["stream_id"], row["batch_id"], row["sha256"], row["record_count"],
                         row["first_seq"], row["last_seq"], payload, manifest)


def _available(conn):
    return (conn.execute(f"SELECT COUNT(*) FROM {EVENTS}").fetchone()[0]
            - conn.execute(f"SELECT COUNT(*) FROM {ASSIGNMENTS}").fetchone()[0])


def _oldest(conn):
    return [dict(row) for row in conn.execute(
        f"SELECT e.* FROM {EVENTS} AS e WHERE NOT EXISTS "
        f"(SELECT 1 FROM {ASSIGNMENTS} AS a WHERE a.event_seq=e.event_seq) "
        "ORDER BY e.event_seq LIMIT ?", (BATCH_SIZE,))]


def _assemble_batch(meta, rows):
    """Canonicalization intentionally runs outside any SQLite transaction."""
    _require(len(rows) == BATCH_SIZE, "EXPORT_BATCH_SELECTION_INVALID")
    lines, size, kinds, legacy = [], 0, {}, 0
    for row in rows:
        event = _event(meta, row)
        line = _canonical(event) + b"\n"
        size += len(line)
        _require(size <= MAX_BATCH_BYTES, "EXPORT_BATCH_SIZE_EXCEEDED")
        lines.append(line)
        kinds[row["event_kind"]] = kinds.get(row["event_kind"], 0) + 1
        legacy += row["capture_kind"] == "legacy_bootstrap"
    payload = b"".join(lines)
    digest = hashlib.sha256(payload).hexdigest()
    first, last = rows[0]["event_seq"], rows[-1]["event_seq"]
    batch_id = f"{meta['stream_id']}-{first:020d}-{last:020d}-{digest}"
    manifest = dict(protocol=BATCH_PROTOCOL, stream_id=meta["stream_id"], batch_id=batch_id,
                    sha256=digest, record_count=BATCH_SIZE, bytes=len(payload),
                    first_event_seq=first, last_event_seq=last,
                    event_schema=EVENT_PROTOCOL, format="jsonl-utf8-canonical-v1",
                    event_kinds=kinds, legacy_event_count=legacy,
                    context_sha256=meta["context_sha256"],
                    context_bytes=len(meta["context_json"].encode()),
                    context_record_count=meta["context_record_count"],
                    exporter_source_sha256=_code_sha256())
    return PreparedBatch(meta["stream_id"], batch_id, digest, BATCH_SIZE, first, last, payload, manifest)


def prepare_batch(path):
    """Reserve oldest 1,500 only at 4,090; return original pending bytes on retry.

    Read a stable snapshot, then serialize without a database lock. The short
    write transaction rechecks the schema, stream, pending winner, threshold,
    and all selected immutable rows before reserving. Competing preparation or
    ack cannot duplicate an event or change an already-pending batch.
    """
    for _ in range(8):
        with _connection(path) as conn, _transaction(conn):
            _require(_enabled(conn), "EXPORT_CAPTURE_NOT_ENABLED")
            meta = _verify_capture(conn)
            pending = conn.execute(f"SELECT * FROM {BATCHES} WHERE state='pending'").fetchone()
            if pending is None:
                if _available(conn) < TRIGGER_COUNT:
                    return None
                rows = _oldest(conn)
        if pending is not None:
            return _batch(pending, meta)
        batch = _assemble_batch(meta, rows)
        encoded_manifest = _canonical(batch.manifest).decode()
        retry = False
        with _connection(path, write=True) as conn, _transaction(conn, write=True):
            current_meta = _verify_capture(conn)
            _require(current_meta == meta, "EXPORT_CAPTURE_CHANGED_DURING_PREPARE")
            pending = conn.execute(f"SELECT * FROM {BATCHES} WHERE state='pending'").fetchone()
            if pending is None:
                if _available(conn) < TRIGGER_COUNT:
                    return None
                if _oldest(conn) != rows:
                    retry = True
                else:
                    conn.execute(f"INSERT INTO {BATCHES} VALUES(?,?,?,?,?,?,?,?,?,NULL)",
                                 (batch.batch_id, batch.stream_id, "pending", BATCH_SIZE,
                                  batch.first_seq, batch.last_seq, batch.sha256,
                                  batch.payload, encoded_manifest))
                    conn.executemany(f"INSERT INTO {ASSIGNMENTS}(event_seq,batch_id,position) VALUES(?,?,?)",
                                     [(row["event_seq"], batch.batch_id, position)
                                      for position, row in enumerate(rows)])
        if pending is not None:
            return _batch(pending, current_meta)
        if not retry:
            return batch
    raise ExportError("EXPORT_PREPARE_RACE_RETRY")


def read_batch(path, batch_id):
    """Read immutable reserved bytes by ID, including an acknowledged batch."""
    _require(isinstance(batch_id, str) and bool(batch_id), "EXPORT_BATCH_ID_INVALID")
    with _connection(path) as conn, _transaction(conn):
        _require(_enabled(conn), "EXPORT_CAPTURE_NOT_ENABLED")
        meta = _verify_capture(conn)
        row = conn.execute(f"SELECT * FROM {BATCHES} WHERE batch_id=?", (batch_id,)).fetchone()
    return _batch(row, meta)


def acknowledge_batch(path, batch_id, sha256, remote_receipt):
    """Record explicit caller-supplied readback evidence; do not contact a network."""
    _require(isinstance(sha256, str) and _SHA.fullmatch(sha256), "EXPORT_ACK_SHA_INVALID")
    _require(isinstance(remote_receipt, dict) and remote_receipt.get("readback_verified") is True
             and remote_receipt.get("sha256") == sha256
             and all(isinstance(remote_receipt.get(key), str) and remote_receipt[key].strip()
                     for key in ("target", "uri")), "EXPORT_ACK_RECEIPT_INVALID")
    encoded = _canonical(remote_receipt)
    _require(len(encoded) <= MAX_RECEIPT_BYTES, "EXPORT_ACK_RECEIPT_TOO_LARGE")
    with _connection(path, write=True) as conn, _transaction(conn, write=True):
        _require(_enabled(conn), "EXPORT_CAPTURE_NOT_ENABLED")
        meta = _verify_capture(conn)
        row = conn.execute(f"SELECT * FROM {BATCHES} WHERE batch_id=?", (batch_id,)).fetchone()
        batch = _batch(row, meta)
        _require(batch.sha256 == sha256, "EXPORT_ACK_SHA_MISMATCH")
        if row["state"] == "acked":
            _require(row["remote_receipt_json"] == encoded.decode(), "EXPORT_ACK_RECEIPT_CONFLICT")
        else:
            conn.execute(f"UPDATE {BATCHES} SET state='acked',remote_receipt_json=? WHERE batch_id=? AND state='pending'",
                         (encoded.decode(), batch_id))
        return _status(conn)


def _samefile(first, second):
    return (first.resolve() == second.resolve()
            or (first.exists() and second.exists() and os.path.samefile(first, second)))


def _check_destination(path, source_path, other=None):
    source = Path(source_path).expanduser().resolve(strict=True)
    protected = [source, *(Path(str(source) + suffix) for suffix in ("-wal", "-shm", "-journal"))]
    _require(not path.is_symlink() and not any(_samefile(path, item) for item in protected),
             "EXPORT_OUTPUT_ALIASES_SOURCE")
    if other is not None:
        _require(not _samefile(path, other), "EXPORT_ARTIFACTS_ALIAS")
    _require(not path.exists() or path.is_file(), "EXPORT_OUTPUT_NOT_REGULAR")


def _write_immutable(path, payload, source_path, other):
    _check_destination(path, source_path, other)
    if path.exists():
        with path.open("rb") as current:
            _require(current.read(len(payload) + 1) == payload, "EXPORT_ARTIFACT_CONFLICT")
        return
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, prefix=".learning-export-", delete=False) as handle:
            temporary = Path(handle.name)
            handle.write(payload)
            handle.flush()
            os.fsync(handle.fileno())
        try:
            # Exclusive atomic publication never overwrites a concurrent file.
            os.link(temporary, path)
        except FileExistsError:
            _check_destination(path, source_path, other)
            with path.open("rb") as current:
                _require(current.read(len(payload) + 1) == payload, "EXPORT_ARTIFACT_CONFLICT")
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def write_batch(batch, output_dir, *, source_path):
    """Publish immutable files; partial publication is repaired by the same retry."""
    _require(isinstance(batch, PreparedBatch), "EXPORT_BATCH_INVALID")
    stored = read_batch(source_path, batch.batch_id)
    _require(stored == batch, "EXPORT_BATCH_INTEGRITY_INVALID")
    target = Path(output_dir).expanduser().resolve()
    target.mkdir(parents=True, exist_ok=True)
    jsonl = target / (batch.batch_id + ".jsonl")
    manifest = target / (batch.batch_id + ".manifest.json")
    context = target / (batch.stream_id + ".context.json")
    context_bytes = context_payload(source_path)
    _require(hashlib.sha256(context_bytes).hexdigest() == batch.manifest["context_sha256"]
             and len(context_bytes) == batch.manifest["context_bytes"], "EXPORT_CONTEXT_INTEGRITY_INVALID")
    _check_destination(jsonl, source_path, manifest)
    _check_destination(manifest, source_path, jsonl)
    _check_destination(context, source_path, jsonl)
    _check_destination(context, source_path, manifest)
    _write_immutable(jsonl, batch.payload, source_path, manifest)
    _write_immutable(manifest, _canonical(batch.manifest) + b"\n", source_path, jsonl)
    _write_immutable(context, context_bytes, source_path, jsonl)
    _sync_directory(target)
    return {"jsonl_path": str(jsonl), "manifest_path": str(manifest), "context_path": str(context)}


def _sync_directory(target):
    if hasattr(os, "O_DIRECTORY"):
        directory = os.open(target, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(directory)
        finally:
            os.close(directory)


def write_context(path, output_dir):
    """Publish the activation snapshot even while fewer than 4,090 events exist."""
    payload = context_payload(path)
    context = _loads(payload)
    target = Path(output_dir).expanduser().resolve()
    target.mkdir(parents=True, exist_ok=True)
    output = target / (context["stream_id"] + ".context.json")
    _write_immutable(output, payload, path, None)
    _sync_directory(target)
    return {"context_path": str(output), "context_sha256": hashlib.sha256(payload).hexdigest(),
            "context_bytes": len(payload)}


def _read_receipt(path):
    with Path(path).open("rb") as handle:
        _require(stat.S_ISREG(os.fstat(handle.fileno()).st_mode), "EXPORT_RECEIPT_NOT_REGULAR")
        raw = handle.read(MAX_RECEIPT_BYTES + 1)
    _require(len(raw) <= MAX_RECEIPT_BYTES, "EXPORT_ACK_RECEIPT_TOO_LARGE")
    return _loads(raw)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    for action in ("enable", "status", "prepare", "ack"):
        command = commands.add_parser(action)
        command.add_argument("--db", type=Path, required=True)
        if action == "prepare":
            command.add_argument("--output-dir", type=Path)
        if action == "ack":
            command.add_argument("--batch-id", required=True)
            command.add_argument("--sha256", required=True)
            command.add_argument("--remote-receipt", type=Path, required=True)
    args = parser.parse_args(argv)
    try:
        if args.action == "enable":
            result = enable_capture(args.db)
        elif args.action == "status":
            result = export_status(args.db)
        elif args.action == "prepare":
            batch = prepare_batch(args.db)
            result = {"status": "below_threshold", **export_status(args.db)} if batch is None else {
                "status": "pending", **batch.manifest}
            if batch is not None and args.output_dir is not None:
                result.update(write_batch(batch, args.output_dir, source_path=args.db))
        else:
            result = acknowledge_batch(args.db, args.batch_id, args.sha256, _read_receipt(args.remote_receipt))
        print(_canonical(result).decode())
        return 0
    except (ExportError, sqlite3.Error, OSError) as exc:
        print("LEARNING_EXPORT_REJECTED:" + str(exc), file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
