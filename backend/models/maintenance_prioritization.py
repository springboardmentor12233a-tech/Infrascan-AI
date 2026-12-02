
from pathlib import Path
import pandas as pd

BASE_DIR = Path(__file__).resolve().parents[2]

INPUT_FILE = (
    BASE_DIR
    / "data"
    / "segmentation"
    / "crack_severity_assessment.csv"
)

OUTPUT_FILE = (
    BASE_DIR
    / "data"
    / "segmentation"
    / "maintenance_priorities.csv"
)

PRIORITY_RULES = {
    "High": {
        "priority": "Critical",
        "action": "Urgent engineering inspection",
        "recommended_response": "Immediate review",
    },
    "Medium": {
        "priority": "Moderate",
        "action": "Schedule maintenance inspection",
        "recommended_response": "Plan inspection",
    },
    "Low": {
        "priority": "Routine",
        "action": "Continue routine monitoring",
        "recommended_response": "Routine monitoring",
    },
}


def generate_priorities():
    if not INPUT_FILE.exists():
        raise FileNotFoundError(
            f"Severity file not found: {INPUT_FILE}"
        )

    df = pd.read_csv(INPUT_FILE)

    required_columns = [
        "image",
        "severity",
        "crack_coverage_percent",
    ]

    missing = [
        column for column in required_columns
        if column not in df.columns
    ]

    if missing:
        raise ValueError(
            f"Missing required columns: {missing}"
        )

    df["severity"] = df["severity"].astype(str).str.strip()

    unknown = sorted(
        set(df["severity"].unique()) - set(PRIORITY_RULES)
    )

    if unknown:
        raise ValueError(
            f"Unknown severity values: {unknown}"
        )

    df["maintenance_priority"] = df["severity"].map(
        lambda value: PRIORITY_RULES[value]["priority"]
    )

    df["recommended_action"] = df["severity"].map(
        lambda value: PRIORITY_RULES[value]["action"]
    )

    df["recommended_response"] = df["severity"].map(
        lambda value: PRIORITY_RULES[value]["recommended_response"]
    )

    df = df.sort_values(
        by="crack_coverage_percent",
        ascending=False,
    )

    OUTPUT_FILE.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    df.to_csv(OUTPUT_FILE, index=False)

    print("Maintenance prioritization completed.")
    print("Total inspections:", len(df))
    print("\nPriority distribution:")
    print(df["maintenance_priority"].value_counts())

    print("\nTop 10 priority records:")
    print(
        df[
            [
                "image",
                "severity",
                "crack_coverage_percent",
                "maintenance_priority",
                "recommended_action",
            ]
        ].head(10).to_string(index=False)
    )

    print("\nSaved to:", OUTPUT_FILE)


if __name__ == "__main__":
    generate_priorities()
