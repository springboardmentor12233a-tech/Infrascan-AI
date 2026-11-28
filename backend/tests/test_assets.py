"""Tests for /assets endpoints."""
from tests.conftest import auth_header

def test_create_asset_as_admin(client, admin_token):
    r = client.post("/assets", json={
        "name": "Highway Bridge", "asset_type": "bridge", "material_type": "concrete",
        "address": "NH-48 KM 120", "latitude": 28.5, "longitude": 77.1,
        "construction_year": 2015, "responsible_department": "NHAI",
        "inspection_frequency_days": 90, "importance_level": "high",
    }, headers=auth_header(admin_token))
    assert r.status_code == 201
    assert r.json()["name"] == "Highway Bridge"

def test_create_asset_as_inspector_forbidden(client, inspector_token):
    r = client.post("/assets", json={
        "name": "Test", "asset_type": "road", "material_type": "asphalt",
        "latitude": 28.5, "longitude": 77.1, "construction_year": 2020,
        "responsible_department": "PWD", "inspection_frequency_days": 90, "importance_level": "low",
    }, headers=auth_header(inspector_token))
    assert r.status_code == 403

def test_list_assets(client, admin_token, sample_asset):
    r = client.get("/assets", headers=auth_header(admin_token))
    assert r.status_code == 200

def test_get_asset_detail(client, admin_token, sample_asset):
    r = client.get(f"/assets/{sample_asset.asset_id}", headers=auth_header(admin_token))
    assert r.status_code == 200
    assert r.json()["name"] == "Test Bridge"

def test_update_asset(client, admin_token, sample_asset):
    r = client.put(f"/assets/{sample_asset.asset_id}", json={"name": "Updated Bridge"}, headers=auth_header(admin_token))
    assert r.status_code == 200
    assert r.json()["name"] == "Updated Bridge"
