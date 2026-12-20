import pytest
from fastapi import HTTPException

from app.services.auth import (
    hash_password,
    issue_token,
    new_reset_token,
    reset_token_hash,
    token_learner_id,
    verify_password,
)


def test_password_hashing_and_signed_token():
    salt, digest = hash_password("sample-password-8")
    assert verify_password("sample-password-8", salt, digest)
    assert not verify_password("wrong-password", salt, digest)

    token = issue_token(42)
    assert token_learner_id(token) == 42
    with pytest.raises(HTTPException) as error:
        token_learner_id(token + "tampered")
    assert error.value.status_code == 401

    reset_token, digest = new_reset_token()
    assert digest == reset_token_hash(reset_token)
    assert digest != reset_token_hash(reset_token + "tampered")
