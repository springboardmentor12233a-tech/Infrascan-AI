"""Tests for /analysis endpoints."""
from tests.conftest import auth_header

def test_get_results_not_run(client, admin_token, sample_image):
    r = client.get(f"/analysis/images/{sample_image.image_id}/results", headers=auth_header(admin_token))
    assert r.status_code == 200
    assert r.json()["status"] == "not_run"

def test_get_results_completed(client, admin_token, db_session, sample_image):
    from app.models.ai_prediction import AIPrediction
    from app.models.severity_assessment import SeverityAssessment
    pred = AIPrediction(image_id=sample_image.image_id, status="completed", has_crack=True,
        overall_confidence=0.85, damage_categories=["crack"], damage_category_scores={"crack": 0.85},
        bounding_boxes=[], crack_pixel_count=5000, total_pixel_count=2073600, crack_coverage_ratio=0.0024,
        inference_time_ms=150.0)
    db_session.add(pred); db_session.commit(); db_session.refresh(pred)
    sev = SeverityAssessment(prediction_id=pred.prediction_id, severity_level=2, severity_label="Moderate Damage",
        severity_score=42.0, maintenance_priority="medium_priority", severity_explanation="Test explanation")
    db_session.add(sev); db_session.commit()
    r = client.get(f"/analysis/images/{sample_image.image_id}/results", headers=auth_header(admin_token))
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "completed"
    assert data["has_crack"] == True
    assert data["severity"]["severity_level"] == 2

def test_severity_override_as_engineer(client, engineer_token, db_session, sample_image):
    from app.models.ai_prediction import AIPrediction
    from app.models.severity_assessment import SeverityAssessment
    pred = AIPrediction(image_id=sample_image.image_id, status="completed", has_crack=True, overall_confidence=0.9)
    db_session.add(pred); db_session.commit(); db_session.refresh(pred)
    sev = SeverityAssessment(prediction_id=pred.prediction_id, severity_level=2, severity_label="Moderate",
        severity_score=40.0, maintenance_priority="medium_priority")
    db_session.add(sev); db_session.commit()
    r = client.put(f"/analysis/predictions/{pred.prediction_id}/severity-override?severity_level=3",
                   json={"notes": "Looks worse in person"}, headers=auth_header(engineer_token))
    assert r.status_code == 200
    assert r.json()["engineer_severity_override"] == 3
    assert r.json()["is_reviewed"] == True

def test_severity_override_as_inspector_forbidden(client, inspector_token, db_session, sample_image):
    from app.models.ai_prediction import AIPrediction
    from app.models.severity_assessment import SeverityAssessment
    pred = AIPrediction(image_id=sample_image.image_id, status="completed", has_crack=True, overall_confidence=0.9)
    db_session.add(pred); db_session.commit(); db_session.refresh(pred)
    sev = SeverityAssessment(prediction_id=pred.prediction_id, severity_level=1, severity_label="Minor",
        severity_score=20.0, maintenance_priority="low_priority")
    db_session.add(sev); db_session.commit()
    r = client.put(f"/analysis/predictions/{pred.prediction_id}/severity-override?severity_level=4",
                   headers=auth_header(inspector_token))
    assert r.status_code == 403

def test_inspection_summary(client, admin_token, sample_inspection):
    r = client.get(f"/analysis/inspections/{sample_inspection.inspection_id}/summary", headers=auth_header(admin_token))
    assert r.status_code == 200
    assert "image_count" in r.json()
