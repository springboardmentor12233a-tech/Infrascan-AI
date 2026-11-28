"""Tests for /maintenance endpoints."""
from tests.conftest import auth_header

def test_create_task_as_manager(client, manager_token, sample_inspection, sample_asset):
    r = client.post("/maintenance", json={
        "inspection_id": sample_inspection.inspection_id, "asset_id": sample_asset.asset_id,
        "title": "Fix crack on pillar", "priority": "high_priority",
    }, headers=auth_header(manager_token))
    assert r.status_code == 201
    assert r.json()["title"] == "Fix crack on pillar"

def test_create_task_as_inspector_forbidden(client, inspector_token, sample_inspection, sample_asset):
    r = client.post("/maintenance", json={
        "inspection_id": sample_inspection.inspection_id, "asset_id": sample_asset.asset_id,
        "title": "Test", "priority": "low_priority",
    }, headers=auth_header(inspector_token))
    assert r.status_code == 403

def test_list_tasks(client, admin_token, db_session, sample_inspection, sample_asset, admin_user):
    from app.models.maintenance_task import MaintenanceTask
    t = MaintenanceTask(inspection_id=sample_inspection.inspection_id, asset_id=sample_asset.asset_id,
        title="Check foundation", priority="medium_priority", status="pending", created_by=admin_user.user_id)
    db_session.add(t); db_session.commit()
    r = client.get("/maintenance", headers=auth_header(admin_token))
    assert r.status_code == 200
    assert len(r.json()) >= 1

def test_update_task_status(client, admin_token, db_session, sample_inspection, sample_asset, admin_user):
    from app.models.maintenance_task import MaintenanceTask
    t = MaintenanceTask(inspection_id=sample_inspection.inspection_id, asset_id=sample_asset.asset_id,
        title="Update me", priority="low_priority", status="pending", created_by=admin_user.user_id)
    db_session.add(t); db_session.commit(); db_session.refresh(t)
    r = client.put(f"/maintenance/{t.task_id}", json={"status": "in_progress"}, headers=auth_header(admin_token))
    assert r.status_code == 200
    assert r.json()["status"] == "in_progress"

def test_delete_task(client, admin_token, db_session, sample_inspection, sample_asset, admin_user):
    from app.models.maintenance_task import MaintenanceTask
    t = MaintenanceTask(inspection_id=sample_inspection.inspection_id, asset_id=sample_asset.asset_id,
        title="Delete me", priority="low_priority", status="pending", created_by=admin_user.user_id)
    db_session.add(t); db_session.commit(); db_session.refresh(t)
    r = client.delete(f"/maintenance/{t.task_id}", headers=auth_header(admin_token))
    assert r.status_code == 204
