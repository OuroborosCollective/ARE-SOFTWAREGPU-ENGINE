"""One-coordinate local search on equivalent, repeatable CPU operations.

A scope supplies ordered parameter levels, a trusted starting configuration and
a private execution function. Only the incumbent is served during a probe.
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
    rest: int = 0


class CoordinateRefiner:
    """One serial renderer's working set. Competing renderers use SQLite CAS."""

    def __init__(self, learner):
        self.learner = learner
        self.frozen = os.environ.get("ARE_REFINEMENT_MODE") == "apply"
        self.profiles = OrderedDict()

    def _load(self, scope, defaults, levels):
        if scope in self.profiles:
            self.profiles.move_to_end(scope)
            return self.profiles[scope]
        with closing(self.learner._connect()) as db, db:
            if (db.execute("PRAGMA application_id").fetchone()[0] != APPLICATION_ID
                    or db.execute("PRAGMA user_version").fetchone()[0] != 1):
                raise ValueError("unrecognized learning database")
            if not self.frozen:
                db.execute(f"CREATE TABLE IF NOT EXISTS {TABLE} (id INTEGER PRIMARY KEY AUTOINCREMENT,"
                           " scope TEXT UNIQUE, revision INTEGER NOT NULL, state TEXT NOT NULL)")
                db.execute(f"CREATE TABLE IF NOT EXISTS {PIN_TABLE} (profile_id INTEGER PRIMARY KEY)")
            present = db.execute("SELECT 1 FROM sqlite_master WHERE name=?", (TABLE,)).fetchone()
            row = (db.execute(f"SELECT id,revision,state FROM {TABLE} WHERE scope=?", (scope,)).fetchone()
                   if present else None)
        if row:
            state = json.loads(row[2])
            settings = state["settings"]
            if (settings.keys() != defaults.keys()
                    or any(type(v) is not int or v not in levels[k] for k, v in settings.items())):
                raise ValueError("invalid stored settings")
            if (not 0 <= state["cursor"] < max(1, len(list(neighbors(settings, levels))))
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
        self.profiles[scope] = profile
        if len(self.profiles) > 64:
            self.profiles.popitem(last=False)
        return profile

    def _save(self, scope, profile, state):
        encoded = json.dumps(state, separators=(",", ":"), allow_nan=False)
        with closing(self.learner._connect()) as db, db:
            if profile.row_id:
                result = db.execute(f"UPDATE {TABLE} SET state=?,revision=revision+1 "
                                    "WHERE id=? AND scope=? AND revision=?",
                                    (encoded, profile.row_id, scope, profile.revision))
                row_id = profile.row_id
            else:
                result = db.execute(f"INSERT INTO {TABLE}(scope,revision,state) VALUES(?,1,?) "
                                    "ON CONFLICT(scope) DO NOTHING", (scope, encoded))
                row_id = result.lastrowid
            if result.rowcount != 1:
                return False
            if state.get("approval"):
                db.execute(f"INSERT OR IGNORE INTO {PIN_TABLE}(profile_id) VALUES(?)", (row_id,))
            if not profile.row_id:
                # Bound exploratory workloads. A proved policy survives churn
                # from unrelated scenes and is retained across process restarts.
                db.execute(f"DELETE FROM {TABLE} WHERE id IN (SELECT id FROM {TABLE} "
                           f"WHERE id NOT IN (SELECT profile_id FROM {PIN_TABLE}) "
                           "ORDER BY id DESC LIMIT -1 OFFSET ?)", (MAX_PROFILES,))
        profile.row_id, profile.revision, profile.state = row_id, profile.revision + 1, state
        return True

    def run(self, scope, defaults, levels, execute, fingerprint, *, single=None, timing=None):
        """Both timed executions must start from the same immutable input."""
        serve = single or execute
        try:
            profile = self._load(scope, defaults, levels)
        except (sqlite3.Error, ValueError, KeyError, TypeError):
            return serve(defaults), {"outcome": "store-unavailable", "settings": defaults}
        try:
            return self._step(scope, defaults, levels, execute, fingerprint, serve, profile, timing)
        except Exception as exc:
            # An admitted setting can fail on a later input. The operation must
            # keep that output private until success so the default can recover.
            previous = profile.state
            if previous["settings"] == defaults:
                raise
            output = serve(defaults)
            event = dict(outcome="revoked", settings=previous["settings"], error=type(exc).__name__)
            safe = dict(settings=defaults.copy(), cursor=0, pairs=[], approval=None,
                        history=[*previous["history"][-7:], event], blocked=[*previous["blocked"], previous["settings"]])
            if self.frozen:
                profile.state = safe
                return output, dict(outcome="fallback", settings=defaults.copy(), error=type(exc).__name__)
            try:
                committed = self._save(scope, profile, safe)
            except sqlite3.Error:
                committed = False
            if not committed:
                self.profiles.pop(scope, None)
            return output, dict(outcome="revoked" if committed else "uncommitted",
                                settings=defaults.copy(), error=type(exc).__name__)

    def _step(self, scope, defaults, levels, execute, fingerprint, serve, profile, timing):
        state = profile.state
        settings = state["settings"]
        receipt = {"settings": settings.copy(), "profile_revision": profile.revision}
        if self.frozen:
            return serve(settings), dict(receipt, outcome="fixed" if settings == defaults else "applied")
        if profile.rest:
            profile.rest -= 1
            return serve(settings), dict(receipt, outcome="serving")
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
            # All remaining edges failed equivalence. After the rest interval
            # revisit any other edges; never probe a quarantined configuration.
            if not any(candidate not in state["blocked"] for _, candidate in choices):
                profile.rest = AFTER_SWEEP
                return serve(settings), dict(receipt, outcome="serving")
            cursor = next(i for i, (_, c) in enumerate(choices) if c not in state["blocked"])
        axis, candidate = choices[cursor]
        pairs = state["pairs"]

        def timed(policy):
            start = perf_counter_ns()
            value = execute(policy)
            return value, max(1, perf_counter_ns() - start)

        reference_first = len(pairs) % 2 == 0
        if reference_first:
            reference, reference_ns = timed(settings)
        error = None
        try:
            trial, candidate_ns = timed(candidate)
        except Exception as exc:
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
                error = type(exc).__name__
        hash_ns = perf_counter_ns() - hash_start
        sample = dict(reference_ns=shared_ns + dispatch_ns + reference_ns,
                      candidate_ns=shared_ns + candidate_ns + dispatch_ns if candidate_ns is not None else None,
                      shared_ns=shared_ns, dispatch_ns=dispatch_ns, hash_ns=hash_ns,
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
            if outcome == "accepted":
                savings = median(p["reference_ns"] - p["candidate_ns"] for p in pairs)
                # Additional candidate and digest work is directly measured.
                # Whole-stream benchmarks also include database I/O and startup.
                extra = sum(p["candidate_work_ns"] + p["hash_ns"] for p in pairs)
                evidence.update(median_saved_ns=savings, measured_comparison_ns=extra)
            updated.update(history=[*state["history"][-7:], evidence], pairs=[], cursor=cursor+1)
            if outcome in ("candidate-error", "mismatch"):
                updated["blocked"] = [*state["blocked"], candidate]
            if outcome == "accepted":
                updated.update(settings=candidate, cursor=0, approval=evidence)
            rest = BETWEEN_TRIALS
            if updated["cursor"] >= len(choices):
                updated["cursor"] = 0
                rest = AFTER_SWEEP
        try:
            committed = self._save(scope, profile, updated)
        except sqlite3.Error:
            committed = False
        if not committed:
            self.profiles.pop(scope, None)
            outcome = "uncommitted"
        else:
            profile.rest = rest
        return reference, dict(receipt, outcome=outcome, axis=axis, candidate=candidate.copy(),
                               pair=len(pairs), sample=sample.copy())


def read_profiles(learner):
    """Read back current settings and the last eight decisions per scope."""
    with closing(learner._connect()) as db:
        if not db.execute("SELECT 1 FROM sqlite_master WHERE name=?", (TABLE,)).fetchone():
            return []
        rows = db.execute(f"SELECT scope,revision,state FROM {TABLE} ORDER BY scope")
        return [dict(scope=json.loads(key), revision=rev, **json.loads(state)) for key, rev, state in rows]
