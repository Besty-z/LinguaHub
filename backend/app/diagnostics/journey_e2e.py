"""Create a due journey fixture ONLY in the dedicated E2E database.

No production clock overrides, backdoor routes, deletes, or existing-row changes.
"""
import os
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.engine import make_url


def main() -> None:
    target = os.environ.get("E2E_DATABASE_URL", "")
    if not target or make_url(target).database != "lingualab_el_e2e":
        raise RuntimeError("Only the dedicated lingualab_el_e2e database is allowed")
    os.environ["DATABASE_URL"] = target
    from ..db import SessionLocal
    from ..models import JourneyRun, Learner
    from ..services.journey import SCENES, expected, tasks

    at = datetime.now(timezone.utc) - timedelta(hours=25)
    scene = SCENES[4]
    with SessionLocal() as db:
        learner = db.scalar(select(Learner).where(Learner.learner_no == "LRN-2026-0001"))
        if learner is None:
            raise RuntimeError("Seed the dedicated E2E database first")
        run = JourneyRun(run_no=uuid4().hex, learner_id=learner.id, scene_no=scene["scene_no"],
                         mode="learn", snapshot=deepcopy(scene), completed_at=at,
                         answers=[dict(index=i, phase=phase, word_key=item["key"],
                                       raw_answer=expected(phase, item), correct=True, submitted_at=at.isoformat())
                                  for i, (phase, item) in enumerate(tasks(scene, "learn"))])
        db.add(run)
        db.flush()
        run.run_no = f"JRN-{run.created_at.year}-{run.id:04d}"
        db.commit()
        print(run.run_no)


if __name__ == "__main__":
    main()
