"""Tests for /notifications endpoints."""
from tests.conftest import auth_header

def test_list_notifications_empty(client, inspector_token):
    r = client.get("/notifications", headers=auth_header(inspector_token))
    assert r.status_code == 200
    assert r.json()["total"] == 0

def test_create_and_list(client, inspector_token, db_session, inspector_user):
    from app.models.notification import Notification
    n = Notification(user_id=inspector_user.user_id, notification_type="damage_detected", level="high",
        title="Crack Found", message="A significant crack was detected.", is_read=False)
    db_session.add(n); db_session.commit()
    r = client.get("/notifications", headers=auth_header(inspector_token))
    assert r.status_code == 200
    assert r.json()["total"] == 1
    assert r.json()["notifications"][0]["title"] == "Crack Found"

def test_mark_read(client, inspector_token, db_session, inspector_user):
    from app.models.notification import Notification
    n = Notification(user_id=inspector_user.user_id, notification_type="system", level="info",
        title="Test", message="Test msg", is_read=False)
    db_session.add(n); db_session.commit(); db_session.refresh(n)
    r = client.put(f"/notifications/{n.notification_id}/read", headers=auth_header(inspector_token))
    assert r.status_code == 200

def test_mark_all_read(client, inspector_token, db_session, inspector_user):
    from app.models.notification import Notification
    for i in range(3):
        db_session.add(Notification(user_id=inspector_user.user_id, notification_type="system", level="info",
            title=f"N{i}", message="msg", is_read=False))
    db_session.commit()
    r = client.put("/notifications/read-all", headers=auth_header(inspector_token))
    assert r.status_code == 200

def test_unread_count(client, inspector_token, db_session, inspector_user):
    from app.models.notification import Notification
    db_session.add(Notification(user_id=inspector_user.user_id, notification_type="system", level="info",
        title="Unread", message="msg", is_read=False))
    db_session.commit()
    r = client.get("/notifications/unread-count", headers=auth_header(inspector_token))
    assert r.status_code == 200
    assert r.json()["unread_count"] >= 1
