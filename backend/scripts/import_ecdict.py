"""
ECDICT 词典导入脚本
====================

用途：将仓库根目录 ECDICT-master/ecdict.csv 导入 PostgreSQL vocabulary_entries 表。

ECDICT 列头：
    word, phonetic, definition, translation, pos, collins, oxford, tag, bnc, frq, exchange, detail, audio

映射到 vocabulary_entries 表：
    lemma            ← word
    phonetic         ← phonetic
    part_of_speech   ← pos
    definitions      ← [translation]  （ECDICT 的 definition 大多为空，中文释义在 translation 里）
    examples         ← []  （ECDICT 无例句列）
    source           ← "ECDICT"
    vocabulary_no    ← VOC-{year}-{4位序号}  （按 numbering_sequences 前缀 VOC 取号）

用法（在 backend/ 目录下）：
    # 导入全量 77 万行（慢，约 5-10 分钟）
    python -m scripts.import_ecdict

    # 只导入高频词（frq > 3 或 bnc > 0，快，约 1-2 分钟，约 20-30 万行）
    python -m scripts.import_ecdict --frq-min 3

    # 先试 mini.csv（约 1.5 万行，10 秒内）
    python -m scripts.import_ecdict --mini

    # 清空后重导
    python -m scripts.import_ecdict --reset
"""

from __future__ import annotations

import argparse
import csv
import sys
import time
from pathlib import Path

# 让 backend/app 可导入
_BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(_BACKEND_DIR))

from sqlalchemy import create_engine, select, text
from sqlalchemy.orm import Session

from app.config import settings
from app.db import Base  # noqa: F401  触发所有模型注册
from app.models import NumberSequence, VocabularyEntry

# ---- CSV 路径 ----
_PROJECT_ROOT = _BACKEND_DIR.parent
_ECDICT_DIR = _PROJECT_ROOT / "ECDICT-master"
_FULL_CSV = _ECDICT_DIR / "ecdict.csv"
_MINI_CSV = _ECDICT_DIR / "ecdict.mini.csv"


def _next_vocab_no(session: Session, year: int) -> str:
    """从 numbering_sequences 取下一个编号，前缀 VOC"""
    seq = session.get(NumberSequence, ("VOC", year))
    if seq is None:
        seq = NumberSequence(prefix="VOC", year=year, last_value=0)
        session.add(seq)
        session.flush()
    seq.last_value += 1
    return f"VOC-{year}-{seq.last_value:04d}"


def _clean_list(value: str | None) -> list[str]:
    """ECDICT 的 translation 按 \\n 分行，每行自带词性前缀（n./v./adj./prep./suf./[网络]/[医] 等），
    保留这些前缀直接作为 definitions 元素，队友前端渲染时就是带词性的中文释义。"""
    if not value:
        return []
    # ECDICT CSV 里换行可能是真 \n，也可能是字面量字符串 \\n（两个字符）
    normalized = value.replace("\\n", "\n").replace("\\r\\n", "\n")
    parts = [p.strip() for p in normalized.split("\n") if p.strip()]
    return parts[:20]  # 最多 20 条释义


# ---- 词性识别 ----
# 英文词性缩写（ECDICT 里常见，a. = adj. 的缩写必须包含）
_EN_POS = {
    "n.", "v.", "vi.", "vt.", "a.", "adj.", "adv.", "prep.", "conj.",
    "pron.", "aux.", "num.", "int.", "art.", "abbrev.", "abbr.",
    "suf.", "pref.", "comb.",
    "phr.", "phrase.",
}

# 中文领域标记（ECDICT 特色，先列缩写再列全称，匹配时按长度倒序）
_CN_POS = [
    # 领域缩写（ECDICT 最常用）
    "[经]", "[医]", "[化]", "[生]", "[计]", "[农]", "[建]", "[机]", "[电]",
    "[物]", "[数]", "[语]", "[文]", "[法]", "[军]", "[政]", "[史]", "[哲]",
    "[宗]", "[艺]", "[音]", "[画]", "[修]", "[体]", "[航]", "[地]", "[商]",
    "[服]", "[教]", "[乐]", "[戏]", "[旅]", "[冶]", "[纺]", "[制]", "[食]",
    "[逻]", "[考]", "[摄]", "[古]", "[俚]", "[口]", "[美]", "[英]", "[澳]",
    # 领域全称（较少）
    "[网络]", "[经济]", "[机械]", "[医学]", "[化学]", "[生物]", "[计算机]",
]


def _extract_main_pos(parts: list[str]) -> str | None:
    """从 definitions 里提取主词性，存入 vocabulary_entries.part_of_speech。

    返回规则：
    - 有英文词性（n./v./a. 等）+ 可选领域标记 → 组合返回（如 "n. [计]"）
    - 只有领域标记（[经]/[医] 等，无英文词性）→ 返回领域标记（短语类）
    - 完全无标记 → None
    """
    en_found: list[str] = []
    cn_found: list[str] = []
    for line in parts:
        for en in _EN_POS:
            if line.startswith(en + " ") or line == en:
                if en not in en_found:
                    en_found.append(en)
                break
        for cn in _CN_POS:
            if cn in line:
                if cn not in cn_found:
                    cn_found.append(cn)
                break
    if not en_found and not cn_found:
        return None
    # 英文词性优先 + 领域标记跟进；只有领域标记也返回
    combined = en_found[:2] + cn_found[:1]  # 上限 3
    return " ".join(combined)


def _has_english_pos(parts: list[str]) -> bool:
    """判定是否有英文词性（n./v./a./...），领域标记不算。
    用于决定 definition 里是否保留词性前缀。"""
    for line in parts:
        for en in _EN_POS:
            if line.startswith(en + " ") or line == en:
                return True
    return False


def _strip_pos_prefix(line: str) -> str:
    """去掉 definitions 行首的词性/领域前缀（n./v./a./[医]/[网络] 等）。
    用于短语/无词性词条，让释义显示干净。"""
    s = line.strip()
    # 中文领域标记优先去掉（更长的先匹配，避免 [经济] 被 [经] 部分匹配）
    for cn in sorted(_CN_POS, key=len, reverse=True):
        if s.startswith(cn + " "):
            s = s[len(cn) + 1:].strip()
            break
        if s == cn:
            return ""
    # 英文词性前缀
    for en in sorted(_EN_POS, key=len, reverse=True):
        if s.startswith(en + " "):
            s = s[len(en) + 1:].strip()
            break
        if s == en:
            return ""
    return s


def _classify_meta(tag: str | None, bnc: str | None, frq: str | None) -> tuple[str, str]:
    """按 ECDICT 的 tag 与 bnc/frq 排名归类考试方向与词频。

    tag 形如 "cet4 cet6 ky ielts"；bnc/frq 是语料库排名（越小越高频，0 表示未知）。
    """
    tokens = set((tag or "").lower().split())
    tracks = [
        name
        for name, key in (("CET4", "cet4"), ("CET6", "cet6"), ("IELTS", "ielts"))
        if key in tokens
    ]
    ranks: list[int] = []
    for value in (bnc, frq):
        try:
            rank = int(value or 0)
        except ValueError:
            rank = 0
        if rank > 0:
            ranks.append(rank)
    rank = min(ranks) if ranks else 0
    if rank and rank <= 3000:
        frequency = "high"
    elif rank and rank <= 9000:
        frequency = "medium"
    else:
        frequency = "low"
    return ",".join(tracks), frequency


def _iter_rows(csv_path: Path, frq_min: int = 0, bnc_min: int = 0, limit: int = 0):
    """逐行读 CSV，过滤低频词，yield 清洗后的 dict"""
    with open(csv_path, encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for i, row in enumerate(reader):
            if limit and i >= limit:
                break
            # 频率过滤：frq 是词频分级（1-10），bnc 是 Brown 语料库频次
            try:
                frq = int(row.get("frq") or 0)
                bnc = int(row.get("bnc") or 0)
            except ValueError:
                frq = bnc = 0
            if frq < frq_min and bnc < bnc_min:
                continue
            # 必须有英文词
            word = (row.get("word") or "").strip()
            if not word:
                continue
            meta = _classify_meta(row.get("tag"), row.get("bnc"), row.get("frq"))
            definitions = _clean_list(row.get("translation"))
            pos = _extract_main_pos(definitions)
            # 无英文词性（n./v./a. 等）的短语/词条 → definition 里也不带词性前缀，显示干净
            if not _has_english_pos(definitions):
                definitions = [
                    stripped for d in definitions
                    if (stripped := _strip_pos_prefix(d))  # 去掉前缀后非空才保留
                ]
            yield {
                "lemma": word[:64],
                "phonetic": (row.get("phonetic") or "").strip()[:80] or None,
                "part_of_speech": pos,
                "definitions": definitions,
                "examples": [],
                "source": "ECDICT",
                "exam_tracks": meta[0],
                "frequency": meta[1],
            }


def import_ecdict(
    csv_path: Path,
    batch_size: int = 2000,
    frq_min: int = 0,
    bnc_min: int = 0,
    limit: int = 0,
    reset: bool = False,
) -> None:
    engine = create_engine(str(settings.database_url))
    year = time.localtime().tm_year

    t0 = time.time()

    with Session(engine) as session:
        if reset:
            session.execute(text("TRUNCATE TABLE vocabulary_entries RESTART IDENTITY CASCADE"))
            session.execute(text("DELETE FROM number_sequences WHERE prefix = 'VOC'"))
            session.commit()
            print("[reset] vocabulary_entries 已清空，编号序列已重置")

        # 先读已有 lemma，用于跳过重复（CSV 里 ECDICT 本身无重复，但防重导冲突）
        existing = {
            r[0]
            for r in session.execute(select(VocabularyEntry.lemma)).all()
        }
        print(f"[pre] DB 已存在 {len(existing)} 个 lemma，将跳过")

        count = 0
        skipped = 0
        batch: list[dict] = []
        batch_start_no = None

        for row in _iter_rows(csv_path, frq_min=frq_min, bnc_min=bnc_min, limit=limit):
            if row["lemma"] in existing:
                skipped += 1
                continue
            existing.add(row["lemma"])  # 防止本次 batch 内重复

            # 取编号
            vocab_no = _next_vocab_no(session, year)
            row["vocabulary_no"] = vocab_no

            if batch_start_no is None:
                batch_start_no = vocab_no
            batch.append(row)
            count += 1

            if len(batch) >= batch_size:
                session.execute(VocabularyEntry.__table__.insert(), batch)
                session.commit()
                print(
                    f"[+{count}] VOC-{year}-{str(count).zfill(4)} ~ 提交 {len(batch)} 行 "
                    f"(累计跳过 {skipped})"
                )
                batch = []
                batch_start_no = None

        # 最后一批
        if batch:
            session.execute(VocabularyEntry.__table__.insert(), batch)
            session.commit()

        dt = time.time() - t0
        print(
            f"\n[done] 新导入 {count} 个词，跳过 {skipped} 个，"
            f"用时 {dt:.1f}s，平均 {dt / max(count, 1) * 1000:.2f} ms/词"
        )

        # 验证
        total = session.execute(
            select(VocabularyEntry).where(VocabularyEntry.source == "ECDICT")
        ).scalars().all()
        print(f"[verify] vocabulary_entries 中共 {len(total)} 条 ECDICT 记录")


def main() -> None:
    ap = argparse.ArgumentParser(description="导入 ECDICT 词典")
    ap.add_argument("--mini", action="store_true", help="用 mini.csv（约 1.5 万行，快速）")
    ap.add_argument("--frq-min", type=int, default=0, help="词频下限（frq 1-10，0=不过滤）")
    ap.add_argument("--bnc-min", type=int, default=0, help="BNC 频次下限（0=不过滤）")
    ap.add_argument("--limit", type=int, default=0, help="最多导入行数（0=全部）")
    ap.add_argument("--batch", type=int, default=2000, help="每批提交行数")
    ap.add_argument("--reset", action="store_true", help="清空后重导")
    args = ap.parse_args()

    csv_path = _MINI_CSV if args.mini else _FULL_CSV
    if not csv_path.exists():
        print(f"[error] CSV 不存在：{csv_path}")
        sys.exit(1)

    print(f"[start] 源文件: {csv_path}")
    import_ecdict(
        csv_path=csv_path,
        batch_size=args.batch,
        frq_min=args.frq_min,
        bnc_min=args.bnc_min,
        limit=args.limit,
        reset=args.reset,
    )


if __name__ == "__main__":
    main()
