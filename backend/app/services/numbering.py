from datetime import date

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from ..models import NumberSequence


def next_business_no(db: Session, prefix: str, when: date | None = None) -> str:
    """生成 {前缀}-{年}-{4位序号}；同一前缀按年份独立递增。

    使用 PostgreSQL upsert 原子递增，避免并发下编号冲突。
    """

    year = (when or date.today()).year
    stmt = (
        insert(NumberSequence)
        .values(prefix=prefix, year=year, last_value=1)
        .on_conflict_do_update(
            index_elements=[NumberSequence.prefix, NumberSequence.year],
            set_={"last_value": NumberSequence.last_value + 1},
        )
        .returning(NumberSequence.last_value)
    )
    value = db.execute(stmt).scalar_one()
    return f"{prefix}-{year}-{value:04d}"


def current_sequence(db: Session, prefix: str, year: int) -> int:
    from typing import cast

    row = db.execute(
        select(NumberSequence.last_value).where(
            NumberSequence.prefix == prefix, NumberSequence.year == year
        )
    ).scalar_one_or_none()
    return cast(int, row or 0)
