from pathlib import Path
import pandas as pd
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[2]

INPUT = ROOT / "data" / "segmentation" / "crack_severity_assessment.csv"
OUTPUT = ROOT / "backend" / "models" / "m3_crack_severity_distribution.png"

df = pd.read_csv(INPUT)

counts = df["severity"].value_counts().reindex(
    ["Low", "Medium", "High"], fill_value=0
)

plt.figure(figsize=(8, 5))
counts.plot(kind="bar")
plt.title("InfraScan - Crack Severity Distribution")
plt.xlabel("Severity Level")
plt.ylabel("Number of Images")
plt.xticks(rotation=0)
plt.grid(axis="y", alpha=0.3)

for index, value in enumerate(counts):
    plt.text(index, value + 0.5, str(value), ha="center")

plt.tight_layout()
plt.savefig(OUTPUT, dpi=150)
plt.close()

print("Severity chart saved:", OUTPUT)
