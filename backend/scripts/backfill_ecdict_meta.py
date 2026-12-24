"""按 ECDICT 的 tag 与 bnc/frq 回填已有词条的考试方向与词频。

用法（在 backend/ 目录下）：
    python -m scripts.backfill_ecdict_meta
"""

from __future__ import annotations

import csv
import sys
import time
from pathlib import Path

_BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(_BACKEND_DIR))

from sqlalchemy import create_engine, text

from app.config import settings
from scripts.import_ecdict import _classify_meta

_CSV = _BACKEND_DIR.parent / "ECDICT-master" / "ecdict.csv"


def main() -> None:
    if not _CSV.exists():
        print(f"[error] CSV 不存在：{_CSV}")
        sys.exit(1)

    engine = create_engine(settings.database_url)
    started = time.time()
    raw = engine.raw_connection()
    try:
        cur = raw.cursor()
        cur.execute(
            "CREATE TEMP TABLE tmp_ecdict_meta "
            "(lemma text, exam_tracks text, frequency text)"
        )
        rows = 0
        tagged = 0
        with open(_CSV, encoding="utf-8") as handle:
            reader = csv.DictReader(handle)
            with cur.copy(
                "COPY tmp_ecdict_meta (lemma, exam_tracks, frequency) FROM STDIN"
            ) as copy:
                for row in reader:
                    lemma = (row.get("word") or "").strip()
                    if not lemma:
                        continue
                    tracks, frequency = _classify_meta(
                        row.get("tag"), row.get("bnc"), row.get("frq")
                    )
                    if tracks:
                        tagged += 1
                    copy.write_row((lemma[:64], tracks, frequency))
                    rows += 1

        cur.execute(
            "UPDATE vocabulary_entries v "
            "SET exam_tracks = m.exam_tracks, frequency = m.frequency "
            "FROM tmp_ecdict_meta m "
            "WHERE v.lemma = m.lemma AND v.source = 'ECDICT'"
        )
        updated = cur.rowcount
        raw.commit()
        print(
            f"[done] CSV {rows} 行（带考试标签 {tagged}），更新数据库 {updated} 条，"
            f"用时 {time.time() - started:.1f}s"
        )
    finally:
        raw.close()


if __name__ == "__main__":
    main()
