"""Tests for /inspections endpoints."""
from tests.conftest import auth_header

def test_create_inspection(client, admin_token, sample_asset, inspector_user):
    r = client.post("/inspections", json={
        "asset_id": sample_asset.asset_id, "inspector_id": inspector_user.user_id, "inspection_date": "2026-12-01",
    }, headers=auth_header(admin_token))
    assert r.status_code == 201

def test_list_inspections(client, admin_token, sample_inspection):
    r = client.get("/inspections", headers=auth_header(admin_token))
    assert r.status_code == 200

def test_get_inspection(client, admin_token, sample_inspection):
    r = client.get(f"/inspections/{sample_inspection.inspection_id}", headers=auth_header(admin_token))
    assert r.status_code == 200
    assert r.json()["status"] == "assigned"

def test_update_status_valid(client, inspector_token, sample_inspection):
    r = client.put(f"/inspections/{sample_inspection.inspection_id}/status",
                   json={"status": "in_progress"}, headers=auth_header(inspector_token))
    assert r.status_code == 200
    assert r.json()["status"] == "in_progress"
