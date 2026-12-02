"""Test-only scheduling for approval-state assertions. Render and SQLite work still runs."""
from contextlib import contextmanager
from unittest.mock import patch


@contextmanager
def scheduled_operation(clock_name, operation, cost):
    elapsed = 0

    def execute(settings):
        nonlocal elapsed
        result = operation(settings)
        elapsed += cost(settings)
        return result

    with patch(clock_name, lambda: elapsed):
        yield execute
