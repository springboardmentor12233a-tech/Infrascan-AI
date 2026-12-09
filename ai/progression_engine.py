"""
InfraScan Damage Progression & Historical Analysis Engine (Module 15)
Compares chronological inspections for the same infrastructure asset to compute:
- Crack Length Growth (Delta px / mm and % increase)
- Crack Width Dilation (Delta max and avg width)
- Total Damaged Area Expansion (% growth)
- New Defect Formation Detection
- Structural Progression Severity Trend (STABLE, MODERATE, CRITICAL ACCELERATION)
"""

from typing import Dict, Any, Optional
from datetime import datetime


class ProgressionEngine:
    """
    Computes quantitative damage progression metrics across multi-epoch inspections.
    """

    @classmethod
    def compare_findings(
        cls,
        previous_finding: Dict[str, Any],
        current_finding: Dict[str, Any],
        days_between: int = 30
    ) -> Dict[str, Any]:
        """
        Compare two inspection findings and calculate precise delta progression metrics.
        """
        prev_len = float(previous_finding.get("crack_length_px") or 0.0)
        curr_len = float(current_finding.get("crack_length_px") or 0.0)
        delta_len_px = round(curr_len - prev_len, 1)
        pct_len_growth = round(((curr_len - prev_len) / max(1.0, prev_len)) * 100, 1) if prev_len > 0 else 0.0

        prev_w = float(previous_finding.get("max_crack_width_px") or 0.0)
        curr_w = float(current_finding.get("max_crack_width_px") or 0.0)
        delta_w_px = round(curr_w - prev_w, 2)
        pct_w_growth = round(((curr_w - prev_w) / max(0.1, prev_w)) * 100, 1) if prev_w > 0 else 0.0

        prev_area = float(previous_finding.get("crack_area_px") or 0.0)
        curr_area = float(current_finding.get("crack_area_px") or 0.0)
        delta_area_px = round(curr_area - prev_area, 1)
        pct_area_growth = round(((curr_area - prev_area) / max(1.0, prev_area)) * 100, 1) if prev_area > 0 else 0.0

        # Calibrated mm metrics if available
        prev_len_mm = previous_finding.get("calibrated_crack_length_mm")
        curr_len_mm = current_finding.get("calibrated_crack_length_mm")
        delta_len_mm = round(curr_len_mm - prev_len_mm, 2) if (curr_len_mm and prev_len_mm) else None

        prev_w_mm = previous_finding.get("calibrated_max_width_mm")
        curr_w_mm = current_finding.get("calibrated_max_width_mm")
        delta_w_mm = round(curr_w_mm - prev_w_mm, 3) if (curr_w_mm and prev_w_mm) else None

        # Check for new defect categories
        prev_cat = previous_finding.get("damage_category", "Unknown")
        curr_cat = current_finding.get("damage_category", "Unknown")
        new_defects_detected = prev_cat != curr_cat and curr_cat not in ["No visible damage", prev_cat]

        # Determine progression risk trend
        if pct_len_growth > 30.0 or pct_w_growth > 40.0 or delta_w_px >= 3.0 or new_defects_detected:
            trend = "CRITICAL_ACCELERATION"
            trend_label = "Critical Defect Acceleration"
            severity_badge = "Critical"
            action = "Immediate structural engineer dispatch required. Defect widening exceeds tolerance limits."
        elif pct_len_growth > 8.0 or pct_w_growth > 12.0 or delta_w_px >= 1.0:
            trend = "MODERATE_PROGRESSION"
            trend_label = "Moderate Progression"
            severity_badge = "High"
            action = "Schedule follow-up verification within 30 days. Defect growth detected."
        elif pct_len_growth < -5.0 or pct_w_growth < -5.0:
            trend = "REMEDIATED"
            trend_label = "Defect Remediated / Stabilized"
            severity_badge = "Low"
            action = "Surface remediation or sealing verified. Maintain routine monitoring."
        else:
            trend = "STABLE"
            trend_label = "Stable (No Significant Growth)"
            severity_badge = "Low"
            action = "Defect dimensions remain within baseline tolerances. Standard cyclic inspection schedule."

        # Growth velocity (rate per month)
        months = max(0.5, days_between / 30.0)
        growth_velocity_mm_per_month = round((delta_w_mm or 0.0) / months, 3) if delta_w_mm else None

        return {
            "days_elapsed": days_between,
            "trend": trend,
            "trend_label": trend_label,
            "severity_badge": severity_badge,
            "recommended_action": action,
            "new_defects_observed": new_defects_detected,
            "previous_inspection_id": previous_finding.get("inspection_id"),
            "current_inspection_id": current_finding.get("inspection_id"),
            "metrics": {
                "length_growth_pct": pct_len_growth,
                "delta_length_px": delta_len_px,
                "delta_length_mm": delta_len_mm,
                "width_growth_pct": pct_w_growth,
                "delta_max_width_px": delta_w_px,
                "delta_max_width_mm": delta_w_mm,
                "area_growth_pct": pct_area_growth,
                "delta_area_px": delta_area_px,
                "growth_velocity_mm_per_month": growth_velocity_mm_per_month
            }
        }
