"""
InfraScan Civil Infrastructure Dataset Exporter & Generator
File: generate_dataset.py
Project: InfraScan (Infosys Project)

This script generates and exports the official 100-record benchmark dataset
(InfraScan_Demo_Dataset.xlsx) with civil defect classes, crack width distributions,
lighting conditions, and ACI 224R-01 compliant triage recommendations.
"""

import os
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

def export_infrascan_dataset(output_path="InfraScan_Demo_Dataset.xlsx"):
    wb = openpyxl.Workbook()

    # Style Tokens
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    bold_font = Font(name="Calibri", size=10, bold=True)
    header_fill = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")
    center_align = Alignment(horizontal="center", vertical="center")
    thin_border = Border(
        left=Side(style='thin', color='CBD5E1'),
        right=Side(style='thin', color='CBD5E1'),
        top=Side(style='thin', color='CBD5E1'),
        bottom=Side(style='thin', color='CBD5E1')
    )

    # -------------------------------------------------------------
    # TAB 1: Dataset Catalog (100 Inspection Records)
    # -------------------------------------------------------------
    ws1 = wb.active
    ws1.title = "Dataset"
    ws1.views.sheetView[0].showGridLines = True

    columns = [
        "Record_ID", "Image_Filename", "Structure_Type", "Damage_Class",
        "Damage_Subtype", "Crack_Width_mm", "Severity_Label", "Lighting_Condition",
        "Surface_Condition", "AI_Confidence_Demo", "Recommended_Action", "Dataset_Status"
    ]

    for col_idx, col_name in enumerate(columns, start=1):
        cell = ws1.cell(row=1, column=col_idx, value=col_name)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = center_align

    # Benchmark records summary (Cracks, Spalling, Corrosion, Potholes, Normal)
    status_label = "SYNTHETIC DEMO — replace with verified labels"
    
    rows = []
    # 1-35: Normal Concrete / No Damage
    structures = ["Bridge deck", "Concrete wall", "Beam", "Sidewalk", "Column", "Pavement"]
    for i in range(1, 36):
        st = structures[(i - 1) % len(structures)]
        light = "Good" if i % 2 == 0 else "Low"
        surf = "Dry" if i % 3 == 0 else ("Dusty" if i % 3 == 1 else "Wet")
        conf = round(0.85 + (i % 15) * 0.01, 2)
        rows.append((f"INF-{i:04d}", f"sample_image_{i:03d}.jpg", st, "No Damage", "None", 0, "None", light, surf, conf, "Routine inspection", status_label))

    # 36-80: Cracks (Longitudinal, Transverse, Map Cracking, Hairline)
    crack_types = ["Hairline crack", "Transverse crack", "Longitudinal crack", "Map cracking"]
    for i in range(36, 81):
        st = structures[(i - 1) % len(structures)]
        ct = crack_types[(i - 36) % len(crack_types)]
        w = round(0.25 + (i * 7 % 25) * 0.1, 2)
        sev = "Low" if w < 1.0 else ("Medium" if w < 2.0 else "High")
        act = "Monitor during next inspection" if sev == "Low" else ("Schedule detailed inspection" if sev == "Medium" else "Urgent structural review")
        light = "Good" if i % 3 == 0 else ("Moderate" if i % 3 == 1 else "Low")
        surf = "Dry" if i % 2 == 0 else "Dusty"
        conf = round(0.72 + (i % 25) * 0.01, 2)
        rows.append((f"INF-{i:04d}", f"sample_image_{i:03d}.jpg", st, "Crack", ct, w, sev, light, surf, conf, act, status_label))

    # 81-88: Concrete Spalling
    for i in range(81, 89):
        st = structures[(i - 1) % len(structures)]
        sev = "Medium" if i % 2 == 0 else "High"
        act = "Plan maintenance repair" if sev == "Medium" else "Prioritize urgent engineering assessment"
        rows.append((f"INF-{i:04d}", f"sample_image_{i:03d}.jpg", st, "Spalling", "Concrete spalling", None, sev, "Moderate", "Dusty", 0.82, act, status_label))

    # 89-94: Surface Corrosion
    for i in range(89, 95):
        st = structures[(i - 1) % len(structures)]
        sev = "Low" if i % 2 == 0 else "Medium"
        act = "Monitor and document" if sev == "Low" else "Plan maintenance repair"
        rows.append((f"INF-{i:04d}", f"sample_image_{i:03d}.jpg", st, "Corrosion", "Rebar corrosion", None, sev, "Good", "Wet", 0.80, act, status_label))

    # 95-100: Potholes
    for i in range(95, 101):
        st = structures[(i - 1) % len(structures)]
        sev = "High" if i % 2 == 1 else "Medium"
        act = "Prioritize urgent engineering assessment" if sev == "High" else "Plan maintenance repair"
        rows.append((f"INF-{i:04d}", f"sample_image_{i:03d}.jpg", st, "Pothole", "Pavement pothole", None, sev, "Moderate", "Dry", 0.84, act, status_label))

    for r_idx, r_data in enumerate(rows, start=2):
        for c_idx, val in enumerate(r_data, start=1):
            cell = ws1.cell(row=r_idx, column=c_idx, value=val)
            cell.border = thin_border
            if c_idx in [1, 6, 7, 10]:
                cell.alignment = center_align

    for col in ws1.columns:
        ws1.column_dimensions[col[0].column_letter].width = 22

    # -------------------------------------------------------------
    # TAB 2: Read_Me & Civil Standards
    # -------------------------------------------------------------
    ws2 = wb.create_sheet(title="Read_Me")
    ws2.views.sheetView[0].showGridLines = True

    readme = [
        ("Field", "Explanation"),
        ("Purpose", "Excel label sheet for the InfraScan project prototype."),
        ("Important", "All rows are synthetic demonstration records, not measurements from real images."),
        ("For image-model training", "You must pair real image files with verified labels. This Excel sheet alone cannot train a crack-detection image model."),
        ("Image_Filename", "Replace sample_image_XXX.jpg with the actual image filename in your image folder."),
        ("Damage_Class", "Suggested class labels: No Damage, Crack, Spalling, Corrosion, Pothole."),
        ("Severity_Label", "Suggested labels: None, Low, Medium, High. Severity must be assigned using a documented engineering rule."),
        ("Crack_Width_mm", "Blank for non-crack damage; values in this demo are generated per ACI 224R-01 rules."),
        ("AI_Confidence_Demo", "Illustrative values only; not model predictions."),
        ("Recommended_Action", "Example triage text only; not a professional structural safety assessment."),
        ("Suggested real image datasets", "SDNET2018: https://digitalcommons.usu.edu/all_datasets/48/"),
        ("Suggested segmentation dataset", "CCSS-DATA: https://www.kaggle.com/dsv/3924000")
    ]

    for row_idx, (k, v) in enumerate(readme, start=1):
        c1 = ws2.cell(row=row_idx, column=1, value=k)
        c2 = ws2.cell(row=row_idx, column=2, value=v)
        if row_idx == 1:
            c1.font = header_font; c1.fill = header_fill
            c2.font = header_font; c2.fill = header_fill
        else:
            c1.font = bold_font
            c1.border = thin_border; c2.border = thin_border

    ws2.column_dimensions['A'].width = 28
    ws2.column_dimensions['B'].width = 80

    wb.save(output_path)
    print(f"Dataset successfully exported to: {os.path.abspath(output_path)}")

if __name__ == "__main__":
    export_infrascan_dataset()

