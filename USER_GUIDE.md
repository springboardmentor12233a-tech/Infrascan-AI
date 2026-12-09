# InfraScan — Civil Infrastructure Inspection & AI Operations Manual
## Field Inspector & Civil Engineer Operational Guide

---

## 1. Introduction & Operational Philosophy

**InfraScan** is an automated visual screening and quantitative defect assessment platform designed for civil and structural engineers, field inspection teams, and municipal maintenance authorities.

> [!IMPORTANT]
> **Engineering Disclaimer**: InfraScan provides automated non-destructive preliminary screening of visible surface distress. Visual assessments alone do not certify or guarantee internal structural capacity, steel rebar condition, or foundation stability. All critical and high-severity findings require on-site validation by a licensed Professional Engineer (PE).

---

## 2. Field Photography Best Practices

To ensure maximum accuracy in computer vision defect segmentation and width profiling, field inspectors should adhere to the following capture protocols:

| Parameter | Recommended Specification | Reason |
| :--- | :--- | :--- |
| **Angle of Incidence** | Perpendicular ($90^\circ \pm 10^\circ$) to surface | Avoids perspective foreshortening and skewed width measurements. |
| **Distance from Surface** | $0.5\text{ m}$ to $1.5\text{ m}$ | Preserves micro-fissure resolution without losing structural context. |
| **Illumination** | Diffuse, indirect sunlight or uniform floodlight | Harsh directional shadows mimic cracks; underexposure hides fissures. |
| **Minimum Resolution** | $\ge 1280 \times 720\text{ px}$ (Full HD preferred) | Ensures cracks thinner than $1\text{ mm}$ occupy multiple detector pixels. |
| **Metric Scale Marker** | Place standard calibration ruler or coin in view | Allows entering calibration scale ($\text{mm/px}$) for absolute metric sizing. |

---

## 3. Step-by-Step Inspection Workflow

### Step 1: Launch Application
1. Start backend server:
   ```bash
   cd InfraScan/backend
   .\venv\Scripts\activate
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
2. Start frontend client:
   ```bash
   cd InfraScan/frontend
   npm run dev
   ```
3. Open browser at `http://localhost:5173`.

### Step 2: Select Infrastructure Asset
- Navigate to the **Assets** view from the sidebar.
- Inspect the interactive Leaflet GIS map showing civil assets (bridges, retaining walls, tunnels).
- Click **"Inspect Asset"** on the target asset card.

### Step 3: Schedule & Upload Inspection Photo
- Navigate to **Schedule Inspection**.
- Confirm target asset, date, and current weather conditions.
- Drag and drop or browse for the high-resolution surface image.
- **Image Quality Check**: Review the automated pre-analysis feedback:
  - Resolution check (Sharpness / HD verification)
  - Blur score (Laplacian variance)
  - Luminance profiling (Over/underexposure detection)
- *(Optional)* Enter the **Scale Calibration factor** in `mm/pixel` (default: `0.25 mm/px`).
- Click **"Execute OpenCV & AI Crack Analysis"**.

### Step 4: AI Diagnostic Multi-Layer Viewer
- The system automatically transitions to the **AI Defect Diagnostics** page upon processing completion.
- Use the layer selector tabs to examine the 5 visual outputs:
  1. **1. Original Image**: Unaltered high-resolution field capture.
  2. **2. Preprocessed (CLAHE)**: Contrast-equalized surface highlighting subtle fissures.
  3. **3. Crack Detection (HUD & BBoxes)**: Labeled bounding boxes, confidence tags, neon skeleton centerlines, and metric headers.
  4. **4. Segmentation Mask**: Pure black background with neon crack pixels for geometric isolation.
  5. **5. Grad-CAM Heatmap**: Jet color-mapped attention gradient highlighting stress concentration zones.
- Use zoom controls ($80\%$ to $250\%$) to inspect fine hairline bifurcations.

---

## 4. Quantitative Measurements & Severity Standards

InfraScan computes quantitative parameters compliant with **ACI 224R-01** (*Control of Cracking in Concrete Structures*):

### Quantitative Geometry Outputs:
- **Estimated Crack Length**: Arc length integration across the medial skeleton centerline.
- **Maximum Crack Width**: Peak Euclidean distance transform measurement ($W = 2 \times r$).
- **Average Crack Width**: Mean width along the entire fissure path.
- **Surface Damage Density**: Percentage of inspected surface face occupied by the fracture.
- **Orientation Angle**: Principal axis angle classifying the crack as:
  - *Longitudinal / Vertical* ($65^\circ - 115^\circ$)
  - *Horizontal* ($0^\circ - 25^\circ$ or $155^\circ - 180^\circ$)
  - *Diagonal / Shear*
  - *Alligator / Map Cracking* (multiple intersecting branches)
  - *Hairline* (average width $\le 2.2\text{ px}$)

### Severity Classifications:
| Severity Level | Risk Score | Prescribed Engineering Action | Urgency Window |
| :--- | :---: | :--- | :---: |
| **Low** | $0 - 24$ | Log in dossier; schedule routine 6-month visual re-inspection. | 180 Days |
| **Medium** | $25 - 54$ | Clean fissure line; apply elastomeric sealant or epoxy injection. | 90 Days |
| **High** | $55 - 79$ | Non-destructive evaluation (NDE); install crack gauge; structural repair. | 30 Days |
| **Critical** | $80 - 100$ | Immediate engineering safety intervention; evaluate load restriction. | 7 Days |

---

## 5. Automated Maintenance Routing

- When an inspection finding is evaluated as **High** or **Critical** severity, the system automatically creates a new **Maintenance Task** in the database.
- Review tasks in the **Maintenance Tasks** board to track repair status (*Open*, *In Progress*, *Resolved*, *Verified*), assigned engineers, and statutory due dates.

---

## 6. Audit-Ready Report Generation

From the **Report Center** or directly from the **Diagnostics Panel**:
1. **Download PDF Certificate**: Official engineering certificate rendered with ReportLab, complete with asset metadata, quantitative geometry tables, side-by-side photographic evidence, maintenance orders, and PE sign-off lines.
2. **Export Excel (.xlsx)**: Multi-tab workbook generated via openpyxl containing Overview, Defect Geometry, and Maintenance Directives.
3. **Export CSV**: Tabular records formatted for municipal asset management databases.
4. **Print View**: Browser-optimized high-contrast printable dossier.
