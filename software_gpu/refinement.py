"""One-coordinate local search on equivalent, repeatable CPU operations.

A scope supplies ordered parameter levels, a trusted starting configuration and
a private execution function. Only the incumbent is served during a probe.
All costs are measured here; callers cannot supply a speedup or a promotion.
"""
from collections import OrderedDict
from contextlib import closing
from dataclasses import dataclass
import json
import sqlite3
from statistics import median
from time import perf_counter_ns

from .learning import APPLICATION_ID


PAIRS = 8
MIN_WINS = 7
MIN_RATIO = 1.10
BETWEEN_TRIALS = 32
AFTER_SWEEP = 256
MAX_PROFILES = 256
TABLE = "coordinate_search_v1"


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
    return (len(ratios) == PAIRS and sum(r > 1 for r in ratios) >= MIN_WINS
            and median(ratios) >= MIN_RATIO)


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
        self.profiles = OrderedDict()

    def _load(self, scope, defaults, levels):
        if scope in self.profiles:
            self.profiles.move_to_end(scope)
            return self.profiles[scope]
        with closing(self.learner._connect()) as db, db:
            if (db.execute("PRAGMA application_id").fetchone()[0] != APPLICATION_ID
                    or db.execute("PRAGMA user_version").fetchone()[0] != 1):
                raise ValueError("unrecognized learning database")
            db.execute(f"CREATE TABLE IF NOT EXISTS {TABLE} (id INTEGER PRIMARY KEY AUTOINCREMENT,"
                       " scope TEXT UNIQUE, revision INTEGER NOT NULL, state TEXT NOT NULL)")
            row = db.execute(f"SELECT id,revision,state FROM {TABLE} WHERE scope=?", (scope,)).fetchone()
        if row:
            state = json.loads(row[2])
            settings = state["settings"]
            if (settings.keys() != defaults.keys()
                    or any(type(v) is not int or v not in levels[k] for k, v in settings.items())):
                raise ValueError("invalid stored settings")
            if (not 0 <= state["cursor"] < max(1, len(list(neighbors(settings, levels))))
                    or len(state["pairs"]) >= PAIRS or not _matched(state["pairs"])):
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
                db.execute(f"DELETE FROM {TABLE} WHERE id IN (SELECT id FROM {TABLE} "
                           "ORDER BY id DESC LIMIT -1 OFFSET ?)", (MAX_PROFILES,))
            if result.rowcount != 1:
                return False
        profile.row_id, profile.revision, profile.state = row_id, profile.revision + 1, state
        return True

    def run(self, scope, defaults, levels, execute, fingerprint, *, single=None):
        """Both timed executions must start from the same immutable input."""
        serve = single or execute
        try:
            profile = self._load(scope, defaults, levels)
        except (sqlite3.Error, ValueError, KeyError, TypeError):
            return serve(defaults), {"outcome": "store-unavailable", "settings": defaults}
        state = profile.state
        settings = state["settings"]
        receipt = {"settings": settings.copy(), "profile_revision": profile.revision}
        if profile.rest:
            profile.rest -= 1
            return serve(settings), dict(receipt, outcome="serving")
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
        reference_hash = fingerprint(reference)
        candidate_hash = None
        if error is None:
            try:
                candidate_hash = fingerprint(trial)
            except Exception as exc:
                error = type(exc).__name__
        sample = dict(reference_ns=reference_ns, candidate_ns=candidate_ns,
                      reference_hash=reference_hash, candidate_hash=candidate_hash,
                      order="AB" if reference_first else "BA")
        outcome = "sampling"
        if error:
            sample["error"] = error
            outcome = "candidate-error"
        elif reference_hash != candidate_hash:
            outcome = "mismatch"
        pairs = [*pairs, sample]
        if outcome == "sampling" and len(pairs) == PAIRS:
            outcome = "accepted" if decision(pairs) else "held"
        updated = dict(state, pairs=pairs)
        rest = 0
        if outcome != "sampling":
            evidence = dict(outcome=outcome, axis=axis, incumbent=settings, candidate=candidate, pairs=pairs)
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
