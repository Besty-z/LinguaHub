from app.services.question_meta import (
    APPLIED_WRITING,
    ARGUMENTATIVE,
    EXPOSITORY,
    TRANSLATION,
    infer_question_type,
)


def test_writing_translation_by_tag():
    assert (
        infer_question_type(
            "writing",
            "把下面这句话翻译成英文：学习需要长期坚持。（约 30 词）",
            ["翻译"],
        )
        == TRANSLATION
    )


def test_writing_translation_by_prompt():
    assert (
        infer_question_type("writing", "翻译下面这句话：实践出真知。")
        == TRANSLATION
    )
    assert (
        infer_question_type(
            "writing",
            "Translate the following sentence into English: 熟能生巧。",
        )
        == TRANSLATION
    )


def test_writing_translation_does_not_affect_essays():
    assert (
        infer_question_type(
            "writing",
            "Write an essay on the importance of sleep for effective study. You should write at least 150 words.",
            ["议论文"],
        )
        == ARGUMENTATIVE
    )
    assert (
        infer_question_type(
            "writing",
            "Write an email to invite a friend to a campus lecture on study skills. (about 100 words)",
            ["应用文"],
        )
        == APPLIED_WRITING
    )
    assert (
        infer_question_type(
            "writing",
            "Write a short essay on the benefits of reading before bed. You should write at least 120 words.",
            ["说明文"],
        )
        == EXPOSITORY
    )
