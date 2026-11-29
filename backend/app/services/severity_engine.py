"""
app/services/severity_engine.py – Engineering-Grounded Severity & Decision Support Engine
Implements AASHTO / ACI 224R-01 aligned structural damage assessment:
- Categorizes damage into exact tiers:
  * "No Visible Damage"
  * "Minor"
  * "Moderate"
  * "Severe"
  * "Critical / Requires Urgent Engineering Review"
- Evaluates crack max width, length, density, damage area, defect type, material, structure type, and inspection history
- Configurable via backend/app/config/severity_rules.yaml
- Returns a fully traceable explanation string
- Uses pixel-based thresholds only when the image is uncalibrated
"""

import os
import yaml
from typing import Dict, Any, List, Optional, Tuple

CONFIG_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "config", "severity_rules.yaml")
)

SEVERITY_ORDER = [
    "No Visible Damage",
    "Minor",
    "Moderate",
    "Severe",
    "Critical / Requires Urgent Engineering Review"
]

SEVERITY_RANK = {name: idx for idx, name in enumerate(SEVERITY_ORDER)}


def load_severity_rules() -> Dict[str, Any]:
    if os.path.exists(CONFIG_PATH):
        try:
            with open(CONFIG_PATH, "r", encoding="utf-8") as f:
                return yaml.safe_load(f)
        except Exception:
            pass
    return {}


def evaluate_structural_severity(
    has_damage: bool,
    damage_types: Optional[List[Dict[str, Any]]] = None,
    crack_max_width_mm: Optional[float] = None,
    crack_length_mm: Optional[float] = None,
    crack_density_pct: Optional[float] = None,
    damage_area_mm2: Optional[float] = None,
    # Pixel metrics for uncalibrated images
    crack_max_width_px: Optional[float] = None,
    crack_length_px: Optional[float] = None,
    damage_area_px: Optional[float] = None,
    # Context
    is_calibrated: bool = False,
    material_type: str = "Concrete",
    structure_type: str = "Bridge",
    asset_age_years: Optional[int] = None,
    days_since_last_inspection: Optional[int] = None,
    inspection_frequency_days: Optional[int] = None,
) -> Dict[str, Any]:
    """
    Evaluates severity and produces a traceable engineering explanation.
    """
    if not has_damage and not damage_types:
        return {
            "severity_level": "No Visible Damage",
            "explanation": "No crack or surface defects detected during automated vision assessment.",
            "triggered_factors": [],
            "risk_score_multiplier": 1.0
        }

    rules = load_severity_rules()
    material_key = (material_type or "concrete").lower()
    if "concrete" in material_key:
        mat_rules = rules.get("materials", {}).get("concrete", {})
    elif "asphalt" in material_key or "bitumen" in material_key:
        mat_rules = rules.get("materials", {}).get("asphalt", {})
    elif "masonry" in material_key or "brick" in material_key:
        mat_rules = rules.get("materials", {}).get("masonry", {})
    elif "steel" in material_key:
        mat_rules = rules.get("materials", {}).get("steel", {})
    else:
        mat_rules = rules.get("materials", {}).get("concrete", {})

    structure_key = (structure_type or "bridge").lower()
    struct_rules = rules.get("structures", {}).get(structure_key, {})
    risk_mult = struct_rules.get("risk_multiplier", 1.0)
    urgent_conditions = struct_rules.get("urgent_conditions", [])

    highest_rank = 1  # Default to Minor if damage exists
    factors: List[str] = []

    def bump(tier_name: str, reason: str):
        nonlocal highest_rank
        rank = SEVERITY_RANK.get(tier_name, 1)
        if rank > highest_rank:
            highest_rank = rank
        factors.append(reason)

    # 1. Multi-class damage type floor checks
    floors = rules.get("damage_type_severity_floors", {})
    if damage_types:
        for dt in damage_types:
            dtype = dt.get("damage_type") or dt.get("label", "")
            if dtype in floors:
                floor_tier = floors[dtype]
                bump(floor_tier, f"Defect '{dtype}' triggers minimum severity tier: {floor_tier}")

            if dtype in urgent_conditions:
                bump(
                    "Critical / Requires Urgent Engineering Review",
                    f"Defect '{dtype}' is classified as an urgent hazard for {structure_type} structures."
                )

    # 2. Geometry & Aperture thresholds
    if is_calibrated and crack_max_width_mm is not None:
        # Calibrated mm evaluation
        w_rules = mat_rules.get("crack_width_mm", {})
        if crack_max_width_mm >= w_rules.get("critical", 3.0):
            bump("Critical / Requires Urgent Engineering Review", f"Crack aperture ({crack_max_width_mm:.2f} mm) exceeds critical threshold ({w_rules.get('critical')} mm)")
        elif crack_max_width_mm >= w_rules.get("severe", 1.5):
            bump("Severe", f"Crack aperture ({crack_max_width_mm:.2f} mm) exceeds severe threshold ({w_rules.get('severe')} mm)")
        elif crack_max_width_mm >= w_rules.get("moderate", 0.5):
            bump("Moderate", f"Crack aperture ({crack_max_width_mm:.2f} mm) exceeds moderate threshold ({w_rules.get('moderate')} mm)")
        elif crack_max_width_mm >= w_rules.get("minor", 0.2):
            bump("Minor", f"Crack aperture ({crack_max_width_mm:.2f} mm) exceeds minor threshold ({w_rules.get('minor')} mm)")

        # Length evaluation
        l_rules = mat_rules.get("crack_length_mm", {})
        if crack_length_mm is not None:
            if crack_length_mm >= l_rules.get("critical", 1000.0):
                bump("Critical / Requires Urgent Engineering Review", f"Crack length ({crack_length_mm:.1f} mm) exceeds critical threshold ({l_rules.get('critical')} mm)")
            elif crack_length_mm >= l_rules.get("severe", 500.0):
                bump("Severe", f"Crack length ({crack_length_mm:.1f} mm) exceeds severe threshold ({l_rules.get('severe')} mm)")
            elif crack_length_mm >= l_rules.get("moderate", 200.0):
                bump("Moderate", f"Crack length ({crack_length_mm:.1f} mm) exceeds moderate threshold ({l_rules.get('moderate')} mm)")

        # Area evaluation
        a_rules = mat_rules.get("damage_area_mm2", {})
        if damage_area_mm2 is not None:
            if damage_area_mm2 >= a_rules.get("critical", 25000.0):
                bump("Critical / Requires Urgent Engineering Review", f"Damage area ({damage_area_mm2:.1f} mm²) exceeds critical threshold ({a_rules.get('critical')} mm²)")
            elif damage_area_mm2 >= a_rules.get("severe", 8000.0):
                bump("Severe", f"Damage area ({damage_area_mm2:.1f} mm²) exceeds severe threshold ({a_rules.get('severe')} mm²)")
            elif damage_area_mm2 >= a_rules.get("moderate", 1500.0):
                bump("Moderate", f"Damage area ({damage_area_mm2:.1f} mm²) exceeds moderate threshold ({a_rules.get('moderate')} mm²)")

    else:
        # Uncalibrated pixel evaluation
        px_rules = rules.get("uncalibrated_pixel_rules", {})
        if crack_max_width_px is not None:
            w_px = px_rules.get("max_width_px", {})
            if crack_max_width_px >= w_px.get("critical", 40.0):
                bump("Critical / Requires Urgent Engineering Review", f"Uncalibrated pixel width ({crack_max_width_px:.1f} px) exceeds critical threshold ({w_px.get('critical')} px)")
            elif crack_max_width_px >= w_px.get("severe", 22.0):
                bump("Severe", f"Uncalibrated pixel width ({crack_max_width_px:.1f} px) exceeds severe threshold ({w_px.get('severe')} px)")
            elif crack_max_width_px >= w_px.get("moderate", 10.0):
                bump("Moderate", f"Uncalibrated pixel width ({crack_max_width_px:.1f} px) exceeds moderate threshold ({w_px.get('moderate')} px)")
            elif crack_max_width_px >= w_px.get("minor", 4.0):
                bump("Minor", f"Uncalibrated pixel width ({crack_max_width_px:.1f} px) exceeds minor threshold ({w_px.get('minor')} px)")

        if crack_length_px is not None:
            l_px = px_rules.get("length_px", {})
            if crack_length_px >= l_px.get("critical", 1000.0):
                bump("Critical / Requires Urgent Engineering Review", f"Uncalibrated crack length ({crack_length_px} px) exceeds critical threshold ({l_px.get('critical')} px)")
            elif crack_length_px >= l_px.get("severe", 500.0):
                bump("Severe", f"Uncalibrated crack length ({crack_length_px} px) exceeds severe threshold ({l_px.get('severe')} px)")
            elif crack_length_px >= l_px.get("moderate", 200.0):
                bump("Moderate", f"Uncalibrated crack length ({crack_length_px} px) exceeds moderate threshold ({l_px.get('moderate')} px)")

    # 3. Density check
    if crack_density_pct is not None:
        dens_rules = rules.get("uncalibrated_pixel_rules", {}).get("density_pct", {})
        if crack_density_pct >= dens_rules.get("critical", 8.0):
            bump("Critical / Requires Urgent Engineering Review", f"Crack surface density ({crack_density_pct:.1f}%) exceeds critical threshold ({dens_rules.get('critical')}%)")
        elif crack_density_pct >= dens_rules.get("severe", 4.0):
            bump("Severe", f"Crack surface density ({crack_density_pct:.1f}%) exceeds severe threshold ({dens_rules.get('severe')}%)")
        elif crack_density_pct >= dens_rules.get("moderate", 1.5):
            bump("Moderate", f"Crack surface density ({crack_density_pct:.1f}%) exceeds moderate threshold ({dens_rules.get('moderate')}%)")

    # 4. Aging and Overdue Inspection History modifiers
    if asset_age_years is not None and asset_age_years > 50 and highest_rank in [2, 3]:
        bump(SEVERITY_ORDER[min(highest_rank + 1, 4)], f"Aging structure factor ({asset_age_years} years old) elevated severity tier.")

    if days_since_last_inspection is not None and inspection_frequency_days is not None:
        if days_since_last_inspection > (inspection_frequency_days * 1.5) and highest_rank in [2, 3]:
            bump(SEVERITY_ORDER[min(highest_rank + 1, 4)], f"Overdue inspection interval ({days_since_last_inspection} days vs {inspection_frequency_days} scheduled) elevated severity tier.")

    final_severity = SEVERITY_ORDER[highest_rank]
    explanation = " | ".join(factors) if factors else f"Surface defect evaluated within {final_severity} structural baseline."

    return {
        "severity_level": final_severity,
        "explanation": explanation,
        "triggered_factors": factors,
        "risk_score_multiplier": risk_mult
    }
