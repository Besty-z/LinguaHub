import os
import subprocess
import sys
from pathlib import Path

from support import connect, create_database, drop_database, table_names, url_for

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
        assert "journey_runs" in tables
        assert {"learners", "resources", "exercise_questions", "test_attempts", "wechat_identities"} <= tables
        with connect(dbname) as connection, connection.cursor() as cursor:
            cursor.execute(
                "SELECT column_name FROM information_schema.columns "
                "WHERE table_schema = 'public' AND table_name = 'learning_plans'"
            )
            columns = {row[0] for row in cursor.fetchall()}
        assert "daily_minutes" in columns

        rollback_journey = _alembic("downgrade c53f9a20", dbname)
        assert rollback_journey.returncode == 0, rollback_journey.stderr
        assert "journey_runs" not in table_names(dbname)
        assert "learners" in table_names(dbname)
        upgrade_journey = _alembic("upgrade head", dbname)
        assert upgrade_journey.returncode == 0, upgrade_journey.stderr
        assert "journey_runs" in table_names(dbname)

        downgrade = _alembic("downgrade base", dbname)
        assert downgrade.returncode == 0, downgrade.stderr
        remaining = table_names(dbname)
        assert "learners" not in remaining
        assert "test_attempts" not in remaining
        assert "wechat_identities" not in remaining
        assert "journey_runs" not in remaining
    finally:
        drop_database(dbname)
