"""
InfraScan Civil Structural Severity Scoring Engine
Transparent Multi-Factor Risk Assessment (Width, Length, Density & Asset Sensitivity)
"""

from typing import Dict, Any, Optional


class SeverityEngine:
    """
    Evaluates civil engineering risk scores and severity classifications based on
    ACI 224R-01 crack width guidelines, surface density, and asset criticality.
    """

    ASSET_CRITICALITY_MULTIPLIERS = {
        "Bridge": 1.25,
        "Tunnel": 1.30,
        "Dam": 1.35,
        "Column and beam": 1.20,
        "Concrete wall": 1.0,
        "Road and pavement": 0.85,
        "Sidewalk": 0.70
    }

    # ACI 224R-01 Table 4.1: Tolerable Crack Widths for Reinforced Concrete (in mm)
    ACI_224R_TOLERABLE_LIMITS_MM = {
        "Dry air / Protective membrane": 0.41,
        "Humidity, moist air, soil": 0.30,
        "Deicing chemicals / Saline environment": 0.18,
        "Seawater and seawater spray": 0.15,
        "Water-retaining structures": 0.10,
    }

    ASSET_ENVIRONMENT_MAP = {
        "Bridge": "Deicing chemicals / Saline environment",
        "Tunnel": "Humidity, moist air, soil",
        "Dam": "Water-retaining structures",
        "Column and beam": "Humidity, moist air, soil",
        "Concrete wall": "Humidity, moist air, soil",
        "Road and pavement": "Deicing chemicals / Saline environment",
        "Sidewalk": "Dry air / Protective membrane",
    }

    @classmethod
    def evaluate(
        cls,
        has_damage: bool,
        geometry: Dict[str, Any],
        asset_type: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Determines structural severity rating, risk score (0-100), and recommended engineering actions.
        """
        if not has_damage or geometry.get("crack_area_px", 0) == 0:
            return {
                "severity": "No Visible Damage",
                "risk_score": 0.0,
                "overall_condition_rating": "Good",
                "recommended_action": "No structural repairs required. Continue routine periodic inspection cycle.",
                "urgency_days": 365,
                "engineering_rationale": "Surface scan revealed uniform concrete texture with no detected cracks or continuous distress."
            }

        max_width = geometry.get("max_crack_width_px", 0.0)
        avg_width = geometry.get("avg_crack_width_px", 0.0)
        length = geometry.get("crack_length_px", 0.0)
        density = geometry.get("crack_density_pct", 0.0)
        crack_type = geometry.get("crack_type", "Crack")

        # 1. Base width severity score (0 - 50 points)
        if max_width <= 2.5:
            width_score = 15.0
        elif max_width <= 6.0:
            width_score = 28.0
        elif max_width <= 12.0:
            width_score = 40.0
        else:
            width_score = 50.0

        # 2. Length & Continuity score (0 - 25 points)
        if length <= 150.0:
            length_score = 6.0
        elif length <= 400.0:
            length_score = 14.0
        elif length <= 800.0:
            length_score = 20.0
        else:
            length_score = 25.0

        # 3. Surface Density score (0 - 25 points)
        if density <= 0.05:
            density_score = 5.0
        elif density <= 0.15:
            density_score = 12.0
        elif density <= 0.35:
            density_score = 19.0
        else:
            density_score = 25.0

        raw_score = width_score + length_score + density_score

        # Apply Asset Criticality Multiplier
        multiplier = cls.ASSET_CRITICALITY_MULTIPLIERS.get(asset_type, 1.0)
        risk_score = round(min(100.0, raw_score * multiplier), 1)

        # Categorize Severity & Condition Rating
        if risk_score < 25.0:
            severity = "Low"
            condition_rating = "Good"
            urgency_days = 180
            recommended_action = "Document hairline fissure; schedule 6-month visual re-inspection to monitor potential propagation."
            rationale_prefix = "Minor hairline surface cracking within acceptable tolerances."
        elif risk_score < 55.0:
            severity = "Medium"
            condition_rating = "Fair"
            urgency_days = 90
            recommended_action = "Clean fracture line, apply elastomeric sealant or epoxy crack injection to prevent moisture ingress."
            rationale_prefix = "Moderate fissure detected. Moisture penetration could accelerate rebar oxidation if unsealed."
        elif risk_score < 80.0:
            severity = "High"
            condition_rating = "Poor"
            urgency_days = 30
            recommended_action = "Conduct on-site non-destructive evaluation (NDE); install strain gauges and schedule structural repair."
            rationale_prefix = "Significant crack width or surface density approaching serviceability limits."
        else:
            severity = "Critical"
            condition_rating = "Critical"
            urgency_days = 7
            recommended_action = "Immediate engineering safety intervention required. Consider temporary load restriction or shoring."
            rationale_prefix = "Severe structural crack detected exceeding critical safety thresholds."

        # 4. ACI 224R-01 Compliance Check (if scale calibration is available)
        calibrated_width_mm = geometry.get("calibrated_max_width_mm")
        aci_env = cls.ASSET_ENVIRONMENT_MAP.get(asset_type, "Humidity, moist air, soil")
        aci_limit_mm = cls.ACI_224R_TOLERABLE_LIMITS_MM.get(aci_env, 0.30)
        
        aci_compliance = "COMPLIANT"
        aci_exceedance_pct = 0.0
        aci_note = ""

        if calibrated_width_mm is not None and calibrated_width_mm > 0:
            if calibrated_width_mm > aci_limit_mm:
                aci_compliance = "EXCEEDS_ACI_224R_LIMIT"
                aci_exceedance_pct = round(((calibrated_width_mm - aci_limit_mm) / aci_limit_mm) * 100.0, 1)
                aci_note = f" [ACI 224R: Max width {calibrated_width_mm}mm exceeds {aci_limit_mm}mm threshold for {aci_env} by {aci_exceedance_pct}%]."
                if aci_exceedance_pct >= 50.0 and severity in ["Low", "Medium"]:
                    severity = "High"
                    condition_rating = "Poor"
                    urgency_days = min(urgency_days, 30)
            else:
                aci_note = f" [ACI 224R: Max width {calibrated_width_mm}mm conforms to {aci_limit_mm}mm threshold for {aci_env}]."

        rationale = (
            f"{rationale_prefix} Max width: {max_width}px, Avg width: {avg_width}px, "
            f"Estimated length: {length}px, Surface density: {density}%. "
            f"Pattern: {crack_type}. (Asset factor: {multiplier}x for {asset_type or 'General'})."
            f"{aci_note}"
        )

        return {
            "severity": severity,
            "risk_score": risk_score,
            "overall_condition_rating": condition_rating,
            "recommended_action": recommended_action,
            "urgency_days": urgency_days,
            "engineering_rationale": rationale,
            "aci_environment": aci_env,
            "aci_tolerable_limit_mm": aci_limit_mm,
            "aci_compliance_status": aci_compliance,
            "aci_exceedance_pct": aci_exceedance_pct
        }
