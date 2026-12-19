import os
import subprocess
import sys
from pathlib import Path

from support import create_database, drop_database, table_names, url_for

BACKEND = Path(__file__).resolve().parents[2]


def _alembic(action: str, dbname: str) -> subprocess.CompletedProcess:
    env = os.environ.copy()
    env["DATABASE_URL"] = url_for(dbname)
    return subprocess.run(
        [sys.executable, "-m", "alembic", *action.split()],
        cwd=BACKEND,
        env=env,
        capture_output=True,
        text=True,
        timeout=180,
    )


def test_migration_upgrade_and_downgrade_roundtrip():
    dbname = "lingualab_el_migration"
    create_database(dbname)
    try:
        upgrade = _alembic("upgrade head", dbname)
        assert upgrade.returncode == 0, upgrade.stderr
        tables = table_names(dbname)
        assert {"learners", "resources", "exercise_questions", "test_attempts"} <= tables

        downgrade = _alembic("downgrade base", dbname)
        assert downgrade.returncode == 0, downgrade.stderr
        remaining = table_names(dbname)
        assert "learners" not in remaining
        assert "test_attempts" not in remaining
    finally:
        drop_database(dbname)
