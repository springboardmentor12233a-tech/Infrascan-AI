
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]

INPUT = ROOT / "data" / "segmentation" / "crack_geometry_improved.csv"
OUTPUT = ROOT / "data" / "segmentation" / "crack_severity_assessment.csv"

df = pd.read_csv(INPUT)

# Dataset-relative thresholds using coverage quartiles
low_threshold = df["crack_coverage_percent"].quantile(0.25)
high_threshold = df["crack_coverage_percent"].quantile(0.75)

def classify_severity(coverage):
    if coverage <= low_threshold:
        return "Low"
    elif coverage <= high_threshold:
        return "Medium"
    return "High"

df["severity"] = df["crack_coverage_percent"].apply(
    classify_severity
)

df["severity_basis"] = "Dataset-relative crack coverage"

df.to_csv(OUTPUT, index=False)

print("Severity assessment completed.")
print(f"Low threshold: <= {low_threshold:.2f}%")
print(f"Medium threshold: > {low_threshold:.2f}% to <= {high_threshold:.2f}%")
print(f"High threshold: > {high_threshold:.2f}%")

print("\nSeverity distribution:")
print(df["severity"].value_counts().reindex(
    ["Low", "Medium", "High"], fill_value=0
))

print(f"\nOutput saved: {OUTPUT}")
