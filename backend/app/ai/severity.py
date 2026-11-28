"""
Damage Severity Assessment Engine
Rule-based severity scoring with explainable reasoning.

Severity Levels:
  0 — No Visible Damage
  1 — Minor Damage
  2 — Moderate Damage
  3 — Severe Damage
  4 — Critical / Requires Urgent Engineering Review

IMPORTANT: This system provides AI-assisted severity estimation from image analysis only.
           It cannot determine actual structural safety. Critical findings must recommend
           qualified engineering review.
"""
import logging
from dataclasses import dataclass
from typing import Dict, List, Optional

logger = logging.getLogger(__name__)

SEVERITY_LABELS = {
    0: "No Visible Damage",
    1: "Minor Damage",
    2: "Moderate Damage",
    3: "Severe Damage",
    4: "Critical / Requires Urgent Engineering Review",
}

PRIORITY_LABELS = {
    0: "routine_monitoring",
    1: "low_priority",
    2: "medium_priority",
    3: "high_priority",
    4: "urgent_engineering_review",
}

# High-risk damage categories that escalate severity
HIGH_RISK_CATEGORIES = {
    "exposed_reinforcement",
    "concrete_spalling",
    "delamination",
}

# Moderate-risk categories
MODERATE_RISK_CATEGORIES = {
    "surface_corrosion",
    "pothole",
    "surface_deformation",
}

# Material severity multipliers (some materials degrade faster)
MATERIAL_MULTIPLIERS = {
    "concrete": 1.0,
    "asphalt": 0.9,
    "steel": 1.1,    # Corrosion concern
    "masonry": 1.05,
    "other": 1.0,
}

# Importance level score boost
IMPORTANCE_BOOSTS = {
    "high": 15,
    "medium": 5,
    "low": 0,
}


@dataclass
class SeverityResult:
    """Output of the severity assessment engine."""
    severity_level: int           # 0–4
    severity_label: str
    severity_score: float         # 0–100 composite score
    maintenance_priority: str
    explanation: str
    rule_contributions: List[Dict]  # Each rule's contribution for transparency


def assess_severity(
    has_crack: bool,
    overall_confidence: float,
    damage_categories: List[str],
    damage_category_scores: Dict[str, float],
    crack_coverage_ratio: float,
    crack_length_px: float = 0.0,
    crack_width_px: float = 0.0,
    material_type: Optional[str] = None,
    importance_level: Optional[str] = None,
    previous_severity: Optional[int] = None,
) -> SeverityResult:
    """
    Compute damage severity from AI detection results using configurable rules.

    All inputs are from image analysis — results are estimates only.
    Structural safety determination requires a qualified engineer.
    """
    score = 0.0
    rules: List[Dict] = []

    # --- Rule 1: No crack detected ---
    if not has_crack or overall_confidence < 0.1:
        return SeverityResult(
            severity_level=0,
            severity_label=SEVERITY_LABELS[0],
            severity_score=0.0,
            maintenance_priority="routine_monitoring",
            explanation="No visible crack or damage detected in this image with sufficient confidence.",
            rule_contributions=[{"rule": "no_detection", "contribution": 0}],
        )

    # --- Rule 2: Base score from detection confidence ---
    conf_score = overall_confidence * 25  # max 25 pts
    score += conf_score
    rules.append({"rule": "detection_confidence", "value": round(overall_confidence, 3), "contribution": round(conf_score, 2)})

    # --- Rule 3: Crack coverage ratio ---
    if crack_coverage_ratio < 0.005:
        coverage_score = 5
        coverage_desc = "very small (<0.5% area)"
    elif crack_coverage_ratio < 0.02:
        coverage_score = 15
        coverage_desc = "small (0.5–2% area)"
    elif crack_coverage_ratio < 0.05:
        coverage_score = 25
        coverage_desc = "moderate (2–5% area)"
    elif crack_coverage_ratio < 0.15:
        coverage_score = 35
        coverage_desc = "large (5–15% area)"
    else:
        coverage_score = 50
        coverage_desc = "extensive (>15% area)"

    score += coverage_score
    rules.append({"rule": "crack_coverage_ratio", "value": round(crack_coverage_ratio, 4), "description": coverage_desc, "contribution": coverage_score})

    # --- Rule 4: High-risk damage categories ---
    high_risk_found = [c for c in damage_categories if c in HIGH_RISK_CATEGORIES]
    if high_risk_found:
        hr_score = len(high_risk_found) * 15
        score += hr_score
        rules.append({"rule": "high_risk_categories", "categories": high_risk_found, "contribution": hr_score})

    # --- Rule 5: Moderate-risk categories ---
    mod_risk_found = [c for c in damage_categories if c in MODERATE_RISK_CATEGORIES]
    if mod_risk_found:
        mr_score = len(mod_risk_found) * 8
        score += mr_score
        rules.append({"rule": "moderate_risk_categories", "categories": mod_risk_found, "contribution": mr_score})

    # --- Rule 6: Material multiplier ---
    material = (material_type or "concrete").lower()
    multiplier = MATERIAL_MULTIPLIERS.get(material, 1.0)
    if multiplier != 1.0:
        mat_adjustment = score * (multiplier - 1.0)
        score += mat_adjustment
        rules.append({"rule": "material_multiplier", "material": material, "multiplier": multiplier, "adjustment": round(mat_adjustment, 2)})

    # --- Rule 7: Asset importance boost ---
    importance = (importance_level or "medium").lower()
    importance_boost = IMPORTANCE_BOOSTS.get(importance, 5)
    if importance_boost > 0:
        score += importance_boost
        rules.append({"rule": "importance_level", "level": importance, "contribution": importance_boost})

    # --- Rule 8: Worsening trend (if previous severity available) ---
    if previous_severity is not None and previous_severity >= 2:
        trend_score = 10
        score += trend_score
        rules.append({"rule": "worsening_trend", "previous_severity": previous_severity, "contribution": trend_score})

    # Clamp score to 0–100
    score = min(max(score, 0.0), 100.0)

    # --- Map score to level ---
    if score < 10:
        level = 0
    elif score < 30:
        level = 1
    elif score < 55:
        level = 2
    elif score < 75:
        level = 3
    else:
        level = 4

    # Force critical if high-risk categories detected with high confidence
    if high_risk_found and overall_confidence > 0.7 and crack_coverage_ratio > 0.05:
        level = max(level, 3)

    priority = PRIORITY_LABELS[level]
    label = SEVERITY_LABELS[level]

    # --- Build explanation ---
    explanation_parts = [
        f"AI analysis detected {'cracks and damage' if damage_categories else 'cracks'} "
        f"with {overall_confidence:.0%} confidence.",
        f"Crack coverage: {crack_coverage_ratio:.1%} of image area ({_coverage_desc(crack_coverage_ratio)}).",
    ]
    if high_risk_found:
        explanation_parts.append(
            f"High-risk damage categories identified: {', '.join(high_risk_found)}. "
            "These require qualified engineering assessment."
        )
    if mod_risk_found:
        explanation_parts.append(f"Moderate-risk categories present: {', '.join(mod_risk_found)}.")
    if previous_severity and previous_severity >= 2:
        explanation_parts.append(
            f"Previous inspection recorded severity level {previous_severity} — worsening trend detected."
        )
    explanation_parts.append(
        "DISCLAIMER: This assessment is AI-generated from image analysis only and cannot "
        "determine structural safety. A qualified civil engineer must review critical findings."
    )

    return SeverityResult(
        severity_level=level,
        severity_label=label,
        severity_score=round(score, 2),
        maintenance_priority=priority,
        explanation=" ".join(explanation_parts),
        rule_contributions=rules,
    )


def _coverage_desc(ratio: float) -> str:
    if ratio < 0.005:
        return "hairline"
    if ratio < 0.02:
        return "minor"
    if ratio < 0.05:
        return "moderate"
    if ratio < 0.15:
        return "significant"
    return "extensive"
