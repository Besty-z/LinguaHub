from datetime import date

from app.services.numbering import next_business_no, next_learner_no


def test_business_numbers_increment_and_format(db_session):
    first = next_business_no(db_session, "TSTX", date(2026, 1, 1))
    second = next_business_no(db_session, "TSTX", date(2026, 1, 1))
    assert first == "TSTX-2026-0001"
    assert second == "TSTX-2026-0002"


def test_business_numbers_use_independent_year_sequence(db_session):
    assert next_business_no(db_session, "TSTY", date(2025, 12, 31)) == "TSTY-2025-0001"
    assert next_business_no(db_session, "TSTY", date(2026, 1, 1)) == "TSTY-2026-0001"


def test_business_numbers_are_unique_across_prefixes(db_session):
    assert next_business_no(db_session, "AAAA").startswith("AAAA-")
    assert next_business_no(db_session, "BBBB").endswith("-0001")


def test_learner_number_continues_after_seeded_demo_learner(db_session):
    assert next_learner_no(db_session, date(2026, 1, 1)) == "LRN-2026-0002"
    assert next_learner_no(db_session, date(2026, 1, 1)) == "LRN-2026-0003"
