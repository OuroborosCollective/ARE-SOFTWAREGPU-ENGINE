"""One-coordinate local search on equivalent, repeatable CPU operations.

A scope supplies ordered parameter levels, a trusted starting configuration and
a private execution function. A disagreement is resolved against the trusted
starting configuration before a probe output can be published.
The runtime measures paired costs. Large gains can qualify after eight pairs.
Small positive gains need 32. ARE_REFINEMENT_MODE=apply loads approved
settings without further experiments or writes. The refinements command in
software_gpu.learning reads the evidence back from the local database.
"""
from collections import OrderedDict
from contextlib import closing
from dataclasses import dataclass
import json
import os
import sqlite3
from statistics import median
from time import perf_counter_ns
from weakref import finalize

from .learning import APPLICATION_ID


PAIRS = 8
MIN_WINS = 7
SMALL_PAIRS = 32
SMALL_WINS = 24
MIN_RATIO = 1.10
BETWEEN_TRIALS = 32
AFTER_SWEEP = 256
MAX_PROFILES = 256
TABLE = "coordinate_search_v1"
PIN_TABLE = "coordinate_approved_v1"


def neighbors(settings, levels):
    """Move one position in one ordered axis, never cross another level."""
    for name, values in levels.items():
        index = values.index(settings[name])
        for offset in (1, -1):
            adjacent = index + offset
            if 0 <= adjacent < len(values):
                yield name, dict(settings, **{name: values[adjacent]})


def decision(pairs):
    ratios = [p["reference_ns"] / p["candidate_ns"] for p in pairs]
    wins = sum(r > 1 for r in ratios)
    if len(ratios) == PAIRS:
        return wins >= MIN_WINS and median(ratios) >= MIN_RATIO
    return (len(ratios) == SMALL_PAIRS and wins >= SMALL_WINS
            and median(ratios[::2]) > 1 and median(ratios[1::2]) > 1)


def _verdict(pairs):
    if len(pairs) not in (PAIRS, SMALL_PAIRS):
        return "sampling"
    if decision(pairs):
        return "accepted"
    if len(pairs) == PAIRS and sum(p["reference_ns"] > p["candidate_ns"] for p in pairs) >= 5:
        return "sampling"
    return "held"


def _matched(pairs):
    return all(type(p["reference_ns"]) is int and p["reference_ns"] > 0
               and type(p["candidate_ns"]) is int and p["candidate_ns"] > 0
               and isinstance(p["reference_hash"], str) and len(p["reference_hash"]) == 64
               and p["reference_hash"] == p["candidate_hash"]
               and p["order"] == ("AB" if i % 2 == 0 else "BA") for i, p in enumerate(pairs))


@dataclass
class Profile:
    row_id: int
    revision: int
    state: dict
    data_version: int | None = None


@dataclass
class Revocation:
    row_id: int
    settings: dict
    event: dict
    failed: tuple


class _ProfileChanged(Exception):
    """A competing renderer used the last rest slot or changed the decision."""


class CoordinateRefiner:
    """One serial renderer's working set. Competing renderers use SQLite CAS."""

    def __init__(self, learner):
        self.learner = learner
        self.frozen = learner.apply_only or os.environ.get("ARE_REFINEMENT_MODE") == "apply"
        self.profiles = OrderedDict()
        self._schema_ready = False
        # A failed setting survives LRU eviction and a temporarily unavailable writer.
        self._quarantined = {}
        self._reader = None
        self._close_reader = None
        self._file_id = None

    def close(self):
        if self._close_reader is not None:
            self._close_reader()
            self._close_reader = None
            self._reader = None

    def _check_file(self):
        stat = self.learner.path.stat()
        file_id = stat.st_dev, stat.st_ino
        if self._file_id != file_id:
            self.close()
            self.profiles.clear()
            self._quarantined.clear()
            self._schema_ready = False
            self._file_id = file_id

    def _apply_data_version(self):
        # This idle read-only connection observes commits, including WAL commits.
        # Windows opens per use so its reader does not prevent file replacement.
        if self._reader is None:
            self._reader = sqlite3.connect(self.learner.path.as_uri() + "?mode=ro", uri=True,
                                           timeout=2, check_same_thread=False)
            self._close_reader = finalize(self, self._reader.close)
            self.profiles.clear()
        return self._reader.execute("PRAGMA data_version").fetchone()[0]

    def _ensure_schema(self, db):
        # Serialize first use and upgrade on the same connection. Old apply-only
        # readers can keep reading state without requesting the new rest column.
        db.execute("BEGIN IMMEDIATE")
        db.execute(f"CREATE TABLE IF NOT EXISTS {TABLE} (id INTEGER PRIMARY KEY AUTOINCREMENT,"
                   " scope TEXT UNIQUE, revision INTEGER NOT NULL, state TEXT NOT NULL,"
                   " rest INTEGER NOT NULL DEFAULT 0)")
        db.execute(f"CREATE TABLE IF NOT EXISTS {PIN_TABLE} (profile_id INTEGER PRIMARY KEY)")
        if "rest" not in {row[1] for row in db.execute(f"PRAGMA table_info({TABLE})")}:
            db.execute(f"ALTER TABLE {TABLE} ADD COLUMN rest INTEGER NOT NULL DEFAULT 0")
            # Revocations written by the previous version could keep their old pin.
            pinned = db.execute(f"SELECT profile_id FROM {PIN_TABLE}").fetchall()
            for (row_id,) in pinned:
                row = db.execute(f"SELECT state FROM {TABLE} WHERE id=?", (row_id,)).fetchone()
                try:
                    state = json.loads(row[0]) if row else {}
                except (TypeError, ValueError):
                    continue
                if isinstance(state, dict) and not state.get("approval"):
                    db.execute(f"DELETE FROM {PIN_TABLE} WHERE profile_id=?", (row_id,))
            self._prune(db)
        db.commit()
        self._schema_ready = True

    def _load(self, scope, defaults, levels):
        self._check_file()
        version = self._apply_data_version() if self.frozen and os.name == "posix" else None
        cached = self.profiles.get(scope)
        if version is not None and cached and cached.data_version == version:
            self.profiles.move_to_end(scope)
            return cached, False
        identity = (cached.row_id, cached.revision) if cached else (0, 0)
        cooling = False
        with closing(self.learner._connect()) as db, db:
            if (db.execute("PRAGMA application_id").fetchone()[0] != APPLICATION_ID
                    or db.execute("PRAGMA user_version").fetchone()[0] != 1):
                raise ValueError("unrecognized learning database")
            if not self._schema_ready:
                if not self.frozen:
                    self._ensure_schema(db)
                elif db.execute("SELECT 1 FROM sqlite_master WHERE name=?", (TABLE,)).fetchone():
                    self._schema_ready = True
            rest = "0" if self.frozen else "rest"
            row = (db.execute(f"SELECT id,revision,CASE WHEN id=? AND revision=? THEN NULL ELSE state END,"
                              f"{rest} FROM {TABLE} WHERE scope=?", (*identity, scope)).fetchone()
                   if self._schema_ready else None)
            if row and row[3] > 0:
                used = db.execute(f"UPDATE {TABLE} SET rest=rest-1 WHERE id=? AND revision=? AND rest>0",
                                  row[:2])
                if used.rowcount != 1:
                    raise _ProfileChanged
                cooling = True
        if row and cached and row[:2] == identity:
            cached.data_version = version
            self.profiles.move_to_end(scope)
            return cached, cooling
        if row:
            state = json.loads(row[2])
            settings = state["settings"]
            if (not isinstance(settings, dict) or settings.keys() != defaults.keys()
                    or any(type(v) is not int or v not in levels[k] for k, v in settings.items())):
                raise ValueError("invalid stored settings")
            if (type(state["cursor"]) is not int
                    or not 0 <= state["cursor"] < max(1, len(list(neighbors(settings, levels))))
                    or not isinstance(state["history"], list) or not isinstance(state["blocked"], list)
                    or not isinstance(state["pairs"], list)
                    or len(state["pairs"]) >= SMALL_PAIRS or not _matched(state["pairs"])):
                raise ValueError("invalid trial evidence")
            if settings != defaults:
                approval = state["approval"]
                step = (approval["axis"], settings)
                if (approval["candidate"] != settings or step not in neighbors(approval["incumbent"], levels)
                        or not _matched(approval["pairs"]) or not decision(approval["pairs"])):
                    raise ValueError("unverified stored settings")
            profile = Profile(row[0], row[1], state)
        else:
            profile = Profile(0, 0, dict(settings=defaults.copy(), cursor=0, pairs=[], history=[], blocked=[]))
        profile.data_version = version
        self.profiles[scope] = profile
        self.profiles.move_to_end(scope)
        if len(self.profiles) > 64:
            self.profiles.popitem(last=False)
        return profile, cooling

    @staticmethod
    def _prune(db):
        db.execute(f"DELETE FROM {TABLE} WHERE id IN (SELECT id FROM {TABLE} "
                   f"WHERE id NOT IN (SELECT profile_id FROM {PIN_TABLE}) "
                   "ORDER BY id DESC LIMIT -1 OFFSET ?)", (MAX_PROFILES,))

    def _save(self, scope, profile, state, rest):
        encoded = json.dumps(state, separators=(",", ":"), allow_nan=False)
        with closing(self.learner._connect()) as db, db:
            if profile.row_id:
                result = db.execute(f"UPDATE {TABLE} SET state=?,rest=?,revision=revision+1 "
                                    "WHERE id=? AND scope=? AND revision=?",
                                    (encoded, rest, profile.row_id, scope, profile.revision))
                row_id = profile.row_id
            else:
                result = db.execute(f"INSERT INTO {TABLE}(scope,revision,state,rest) VALUES(?,1,?,?) "
                                    "ON CONFLICT(scope) DO NOTHING", (scope, encoded, rest))
                row_id = result.lastrowid
            if result.rowcount != 1:
                return False
            if state.get("approval"):
                db.execute(f"INSERT OR IGNORE INTO {PIN_TABLE}(profile_id) VALUES(?)", (row_id,))
            else:
                db.execute(f"DELETE FROM {PIN_TABLE} WHERE profile_id=?", (row_id,))
            if not profile.row_id or (profile.state.get("approval") and not state.get("approval")):
                self._prune(db)
        profile.row_id, profile.revision, profile.state = row_id, profile.revision + 1, state
        return True

    def _commit(self, scope, profile, state, rest=0):
        try:
            if self._save(scope, profile, state, rest):
                return True
        except sqlite3.Error:
            pass
        self.profiles.pop(scope, None)
        return False

    def _revoke(self, scope, profile, defaults, event, failed):
        previous = profile.state
        self._quarantined[scope] = Revocation(profile.row_id, previous["settings"].copy(), event, tuple(failed))
        if self.frozen:
            return "fallback"
        blocked = [s for s in previous["blocked"] if s != defaults]
        for settings in failed:
            if settings != defaults and settings not in blocked:
                blocked.append(settings)
        safe = dict(settings=defaults.copy(), cursor=0, pairs=[], approval=None, blocked=blocked,
                    history=[*previous["history"][-7:], event])
        if not self._commit(scope, profile, safe):
            return "uncommitted"
        self._quarantined.pop(scope, None)
        return "revoked"

    def run(self, scope, defaults, levels, execute, fingerprint, *, single=None, timing=None, prepare_probe=None):
        """prepare_probe may bind a serving operation to an isolated copy of the input before timing."""
        serve = single or execute
        try:
            profile, cooling = self._load(scope, defaults, levels)
        except _ProfileChanged:
            self.profiles.pop(scope, None)
            return serve(defaults), dict(outcome="uncommitted", settings=defaults.copy())
        except (sqlite3.Error, OSError, ValueError, KeyError, TypeError):
            return serve(defaults), dict(outcome="store-unavailable", settings=defaults.copy())
        state = profile.state
        settings = state["settings"]
        receipt = dict(settings=settings.copy(), profile_revision=profile.revision)
        pending = self._quarantined.get(scope)
        if pending is not None:
            if pending.row_id == profile.row_id and pending.settings == settings:
                output = serve(defaults)
                outcome = "fixed" if self.frozen else self._revoke(scope, profile, defaults, pending.event, pending.failed)
                return output, dict(receipt, outcome=outcome, settings=defaults.copy())
            self._quarantined.pop(scope)
        if defaults in state["blocked"]:
            # Older versions could blacklist the authoritative challenger on a mismatch.
            output = serve(defaults)
            event = dict(outcome="revoked", settings=settings, reason="blocked-default")
            outcome = self._revoke(scope, profile, defaults, event, [settings])
            return output, dict(receipt, outcome=outcome, settings=defaults.copy())
        try:
            if self.frozen:
                return serve(settings), dict(receipt, outcome="fixed" if settings == defaults else "applied")
            if cooling:
                return serve(settings), dict(receipt, outcome="serving")
            return self._step(scope, defaults, levels, execute, fingerprint, serve, profile, timing, prepare_probe)
        except Exception as exc:
            if settings == defaults:
                raise
            output = serve(defaults)
            event = dict(outcome="revoked", settings=settings, error=type(exc).__name__)
            outcome = self._revoke(scope, profile, defaults, event, [settings])
            return output, dict(receipt, outcome=outcome, settings=defaults.copy(), error=type(exc).__name__)

    def _step(self, scope, defaults, levels, execute, fingerprint, serve, profile, timing, prepare_probe):
        state = profile.state
        settings = state["settings"]
        receipt = dict(settings=settings.copy(), profile_revision=profile.revision)
        # Prefix work is performed once on immutable inputs. Charge it to both
        # policies. Both already use the same local lookup. New coordinates
        # pay for their own recurring work in execute(), never repeatedly for
        # a shared lookup or for the one-time acquisition of the whole plan.
        shared_ns, dispatch_ns = (0, 0) if timing is None else (
            timing[1] - timing[0], perf_counter_ns() - timing[1])
        choices = list(neighbors(settings, levels))
        cursor = state["cursor"]
        while cursor < len(choices) and choices[cursor][1] in state["blocked"]:
            cursor += 1
        if cursor == len(choices):
            # Wrap to a usable neighbor or serve directly if every edge is quarantined.
            if not any(candidate not in state["blocked"] for _, candidate in choices):
                return serve(settings), dict(receipt, outcome="serving")
            cursor = next(i for i, (_, c) in enumerate(choices) if c not in state["blocked"])
        axis, candidate = choices[cursor]
        pairs = state["pairs"]

        probe_setup_ns = 0

        def timed(policy):
            nonlocal probe_setup_ns
            operation = execute
            if prepare_probe is not None:
                setup_start = perf_counter_ns()
                operation = prepare_probe()
                probe_setup_ns += perf_counter_ns() - setup_start
            start = perf_counter_ns()
            value = operation(policy)
            return value, max(1, perf_counter_ns() - start)

        reference_first = len(pairs) % 2 == 0
        if reference_first:
            reference, reference_ns = timed(settings)
        error = None
        try:
            trial, candidate_ns = timed(candidate)
        except Exception as exc:
            if candidate == defaults:
                raise
            error, candidate_ns = type(exc).__name__, None
        if not reference_first:
            reference, reference_ns = timed(settings)
        hash_start = perf_counter_ns()
        reference_hash = fingerprint(reference)
        candidate_hash = None
        if error is None:
            try:
                candidate_hash = fingerprint(trial)
            except Exception as exc:
                if candidate == defaults:
                    raise
                error = type(exc).__name__
        hash_ns = perf_counter_ns() - hash_start
        sample = dict(reference_ns=shared_ns + dispatch_ns + reference_ns,
                      candidate_ns=shared_ns + candidate_ns + dispatch_ns if candidate_ns is not None else None,
                      shared_ns=shared_ns, dispatch_ns=dispatch_ns, hash_ns=hash_ns, probe_setup_ns=probe_setup_ns,
                      reference_work_ns=reference_ns, candidate_work_ns=candidate_ns,
                      reference_hash=reference_hash, candidate_hash=candidate_hash,
                      order="AB" if reference_first else "BA")
        outcome = "sampling"
        if error:
            sample["error"] = error
            outcome = "candidate-error"
        elif reference_hash != candidate_hash:
            outcome = "mismatch"
        pairs = [*pairs, sample]
        if outcome == "sampling":
            outcome = _verdict(pairs)
        updated = dict(state, pairs=pairs)
        rest = 0
        if outcome != "sampling":
            evidence = dict(outcome=outcome, axis=axis, incumbent=settings, candidate=candidate, pairs=pairs)
            if outcome == "mismatch" and settings != defaults:
                if candidate == defaults:
                    canonical, baseline_hash = trial, candidate_hash
                else:
                    canonical, _ = timed(defaults)
                    baseline_hash = fingerprint(canonical)
                evidence["baseline_hash"] = baseline_hash
                if reference_hash != baseline_hash:
                    evidence.update(outcome="revoked", reason="mismatch")
                    failed = [settings] if candidate_hash == baseline_hash else [settings, candidate]
                    outcome = self._revoke(scope, profile, defaults, evidence, failed)
                    return canonical, dict(receipt, outcome=outcome, settings=defaults.copy(), axis=axis,
                                           candidate=candidate.copy(), pair=len(pairs), sample=sample.copy())
            if outcome == "accepted":
                savings = median(p["reference_ns"] - p["candidate_ns"] for p in pairs)
                # Additional candidate and digest work is directly measured.
                # Whole-stream benchmarks also include database I/O and startup.
                extra = sum(p["candidate_work_ns"] + p["hash_ns"] + p.get("probe_setup_ns", 0) for p in pairs)
                evidence.update(median_saved_ns=savings, measured_comparison_ns=extra)
            updated.update(history=[*state["history"][-7:], evidence], pairs=[], cursor=cursor+1)
            if outcome in ("candidate-error", "mismatch"):
                updated["blocked"] = [*state["blocked"], candidate]
            if outcome == "accepted":
                updated.update(settings=candidate, cursor=0, approval=evidence if candidate != defaults else None)
            rest = BETWEEN_TRIALS
            if updated["cursor"] >= len(choices):
                updated["cursor"] = 0
                rest = AFTER_SWEEP
        if not self._commit(scope, profile, updated, rest):
            outcome = "uncommitted"
            if settings != defaults:
                reference = trial if candidate == defaults else serve(defaults)
                receipt["settings"] = defaults.copy()
        return reference, dict(receipt, outcome=outcome, axis=axis, candidate=candidate.copy(),
                               pair=len(pairs), sample=sample.copy())


def read_profiles(learner):
    """Read decisions and remaining rest slots; pre-upgrade stores have no recorded rest."""
    with closing(learner._connect()) as db:
        if not db.execute("SELECT 1 FROM sqlite_master WHERE name=?", (TABLE,)).fetchone():
            return []
        columns = {row[1] for row in db.execute(f"PRAGMA table_info({TABLE})")}
        rest = "rest" if "rest" in columns else "NULL"
        rows = db.execute(f"SELECT scope,revision,state,{rest} FROM {TABLE} ORDER BY scope")
        return [dict(scope=json.loads(key), revision=rev, rest_remaining=remaining, **json.loads(state))
                for key, rev, state, remaining in rows]
