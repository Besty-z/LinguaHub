"""把已有的演示学习者补齐为可登录账号。

老库里 LRN-2026-0001 是在登录功能之前写入的，email 为 NULL；
而 seed() 只在新建学习者时写入邮箱与密码，不会更新已有记录（直接重跑会撞 learner_no 唯一约束），
所以这里做一次幂等回填，写入的邮箱与密码和 seed() 完全一致。

用法：python -m scripts.backfill_demo_account
"""

from sqlalchemy import select

from app.db import SessionLocal
from app.models import Learner
from app.seed import DEMO_LEARNER_NO
from app.services.auth import hash_password

DEMO_EMAIL = "mini@demo.local"
DEMO_PASSWORD = "mini-demo-1234"


def main() -> None:
    with SessionLocal() as db:
        learner = db.execute(
            select(Learner).where(Learner.learner_no == DEMO_LEARNER_NO)
        ).scalar_one_or_none()
        if learner is None:
            raise SystemExit(f"未找到演示学习者 {DEMO_LEARNER_NO}，请先执行 python -m app.seed")
        if learner.email and learner.password_hash:
            print({"learner_no": learner.learner_no, "email": learner.email, "updated": False})
            return
        learner.email = DEMO_EMAIL
        learner.password_salt, learner.password_hash = hash_password(DEMO_PASSWORD)
        db.commit()
        print({"learner_no": learner.learner_no, "email": learner.email, "updated": True})


if __name__ == "__main__":
    main()
