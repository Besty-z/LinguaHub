"""Native wx.request cannot PATCH; aliases retain ownership and validation."""
from sqlalchemy import select

from app.models import ExerciseQuestion


def register(client, name):
    response = client.post('/api/auth/register', json={
        'email': f'{name}@mini-alias.test', 'password': 'mini-test-1234', 'display_name': name,
    })
    assert response.status_code == 201
    return {'Authorization': f"Bearer {response.json()['access_token']}"}


def test_post_plan_and_activity_aliases_share_data_and_ownership(client):
    owner, other = register(client, 'owner'), register(client, 'other')
    created = client.post('/api/plans', headers=owner, json={
        'exam': 'CET6', 'startLevel': '四级基础', 'targetScore': 550,
        'weeks': 2, 'dailyMinutes': 30,
    })
    assert created.status_code == 201
    no = created.json()['planNo']
    result = client.post(f'/api/plans/{no}', headers=owner, json={'status': 'Paused'})
    assert result.status_code == 200
    assert client.get(f'/api/plans/{no}', headers=owner).json()['status'] == 'Paused'
    assert client.post(f'/api/plans/{no}', headers=other, json={'status': 'Active'}).status_code == 404
    assert client.post(f'/api/plans/{no}', headers=owner, json={'status': 'Completed'}).status_code == 409
    assert client.post(f'/api/plans/{no}', headers=owner, json={'dailyMinutes': 1}).status_code == 422
    activity = client.get(f'/api/plans/{no}/activities', headers=owner).json()[0]['id']
    endpoint = f'/api/plans/{no}/activities/{activity}'
    assert client.post(endpoint, headers=other, json={'status': 'completed'}).status_code == 404
    assert client.post(endpoint, headers=owner, json={'status': 'completed'}).json()['done'] is True
    assert client.get(f'/api/plans/{no}/activities', headers=owner).json()[0]['done'] is True
    assert client.post(endpoint, headers=owner, json={'status': 'invalid'}).status_code == 422


def test_vocabulary_alias_is_personal_and_requires_saved_word(client):
    owner, other = register(client, 'word-owner'), register(client, 'word-other')
    no = client.get('/api/vocabulary/search?q=mitigate', headers=owner).json()[0]['vocabulary_no']
    client.post(f'/api/vocabulary/{no}/favorite', headers=owner)
    endpoint = f'/api/vocabulary/review/{no}'
    assert client.post(endpoint, headers=other, json={'status': 'mastered'}).status_code == 404
    assert client.post(endpoint, headers=owner, json={'status': 'mastered'}).json()['status'] == 'mastered'
    assert client.get('/api/vocabulary/review', headers=owner).json()[0]['status'] == 'mastered'
    assert client.post(endpoint, headers=owner, json={'status': 'invalid'}).status_code == 422


def test_mistake_alias_uses_same_owned_record(client, db_session):
    owner, other = register(client, 'mistake-owner'), register(client, 'mistake-other')
    q = client.get('/api/practice/questions?skill=reading&exam_track=CET6', headers=owner).json()[0]
    key = db_session.scalar(select(ExerciseQuestion.answer_key).where(ExerciseQuestion.question_no == q['question_no']))
    wrong = 'D' if key != 'D' else 'A'
    attempt = client.post(f"/api/practice/questions/{q['question_no']}/attempts", headers=owner, json={'answer': wrong}).json()
    endpoint = f"/api/mistakes/{attempt['mistake_no']}"
    assert client.post(endpoint, headers=other, json={'status': 'cleared'}).status_code == 404
    assert client.post(endpoint, headers=owner, json={'status': 'reviewing'}).json()['status'] == 'reviewing'
    assert client.get(endpoint, headers=owner).json()['status'] == 'reviewing'
    assert client.post(endpoint, headers=owner, json={'status': 'invalid'}).status_code == 422
