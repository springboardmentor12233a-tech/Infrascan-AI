# InfraScan AI — User Guide

A comprehensive guide for all user roles — Inspector, Civil Engineer, Infrastructure Manager, Maintenance Engineer, and Administrator.

---

## 1. Getting Started

### 1.1 Registration

1. Navigate to the InfraScan login page.
2. Click **"Register"** (or go to `/register`).
3. Fill in:
   - **Full Name** — Your real name as displayed on inspections and reports.
   - **Email** — Must be unique. Used for login.
   - **Password** — Minimum 6 characters.
4. Click **Register**. Your account is created with the default role of `inspector`.
5. An administrator may change your role after registration.

### 1.2 Login

1. Navigate to `/login`.
2. Enter your registered email and password.
3. Click **Login**. You will be redirected to the Dashboard.

### 1.3 Profile Management

1. Click your avatar/name in the top-right corner of the navigation bar.
2. Navigate to **Profile** (`/profile`).
3. You can:
   - Update your display name.
   - Change your password (requires current password).
   - View your role and account status.

---

## 2. Navigation

The top navigation bar includes:

| Link | Description | Access |
|---|---|---|
| **Dashboard** | Role-specific overview | All roles |
| **Assets** | Infrastructure asset registry | All roles |
| **Inspections** | Inspection management | All roles |
| **Map** | Geographic damage map | All roles |
| **Maintenance** | Maintenance task board | Engineer, Manager, Admin, Maintenance Engineer |
| **Users** | User management | Admin only |
| **🔔 Bell** | Notification center | All roles |
| **Profile** | Account settings | All roles |

---

## 3. Infrastructure Assets

### 3.1 Viewing Assets

Navigate to **Assets** (`/assets`). You will see a list of all registered infrastructure assets.

Each asset card shows:
- Asset name and type (building, bridge, road, tunnel, etc.)
- Material type
- Location (address, GPS)
- Importance level (Low / Medium / High)
- Construction year
- Inspection frequency

### 3.2 Creating an Asset

> Required role: `admin` or `civil_engineer`

1. On the Assets page, click **"+ Add Asset"**.
2. Fill in:
   - **Name** — Descriptive name (e.g., "Highway Bridge #42").
   - **Asset Type** — Select from: building, bridge, road, tunnel, dam, concrete_structure, retaining_wall, industrial.
   - **Material Type** — Select from: concrete, asphalt, steel, masonry, other.
   - **Address** — Physical location (optional).
   - **Latitude/Longitude** — GPS coordinates.
   - **Construction Year** — Year the structure was built.
   - **Responsible Department** — Managing department.
   - **Inspection Frequency** — Recommended interval in days.
   - **Importance Level** — low, medium, or high.
3. Click **Create**. The asset appears in the registry and on the map.

### 3.3 Asset Detail

Click an asset name to view its detail page, including:
- Full metadata
- List of associated inspections
- Historical inspection timeline

---

## 4. Inspections

### 4.1 Viewing Inspections

Navigate to **Inspections** (`/inspections`). Lists all inspections with:
- Inspection ID
- Associated asset name
- Assigned inspector
- Scheduled date
- Status (Assigned → In Progress → Completed → Reviewed)

### 4.2 Creating an Inspection

> Required role: `admin` or `civil_engineer`

1. Click **"Schedule Inspection"**.
2. Select:
   - **Asset** — The infrastructure asset to inspect.
   - **Inspector** — Assigned inspector from the user registry.
   - **Inspection Date** — Scheduled date.
3. Click **Create**. The inspector receives a notification.

### 4.3 Inspection Detail

Click an inspection to view the detail page (`/inspections/{id}`), which shows:
- Status badge and inspection metadata
- Photo gallery with original/enhanced toggle
- Quality metrics per image (sharpness, brightness)
- Preprocessing status
- **AI Analysis Panel** — per-image AI detection results (see Section 6)
- **Report Generation** — download inspection reports

### 4.4 Updating Inspection Status

Authorized users can advance the inspection status:
- **Assigned** → **In Progress** (inspector starts work)
- **In Progress** → **Completed** (inspector finishes)
- **Completed** → **Reviewed** (engineer reviews)

---

## 5. Image Upload & Preprocessing

### 5.1 Uploading Images

> Required role: `inspector`, `civil_engineer`, or `admin`

1. Navigate to **Upload** (`/upload`).
2. Select the target inspection from the dropdown.
3. Choose image source: Phone, Camera, or Drone.
4. Drag and drop or click to select image files (JPEG, PNG).
5. Click **Upload**. The system will:
   - Validate image quality (blur, brightness, resolution).
   - Extract EXIF metadata (GPS, capture time).
   - Compute file hash for deduplication.
   - Assign quality status: Passed / Warning / Rejected.

### 5.2 Preprocessing

After upload, images can be preprocessed (CLAHE enhancement):

1. On the inspection detail page, click **"⚡ Re-run Pipeline (All Photos)"** for batch processing, or **"🔄 Re-run Preprocessing"** on individual image cards.
2. The system applies:
   - LAB color space conversion
   - CLAHE (Contrast Limited Adaptive Histogram Equalization)
   - Noise reduction
3. Toggle between **Original** and **Enhanced** views on each image card.

---

## 6. AI Analysis

### 6.1 Running Analysis

On the inspection detail page, each image card has an **AI Analysis Panel** that includes:
- **"🔬 Run AI Analysis"** button to trigger crack detection.
- Configurable confidence threshold (default: 0.25).

When triggered:
1. The system queues the analysis as a background task.
2. The panel polls for results automatically.
3. Once complete, results are displayed inline.

### 6.2 Analysis Results

The AI Analysis Panel shows:

#### Detection Results
- **Has Crack**: Yes/No indicator with confidence score.
- **Damage Categories**: List of detected damage types with confidence bars.
- **Bounding Boxes**: Drawn on the overlay image.

#### Severity Assessment
- **Severity Badge**: Color-coded indicator (Green=None, Yellow=Minor, Orange=Moderate, Red=Severe, Dark Red=Critical).
- **Severity Score**: Composite score (0–100).
- **Explanation**: Rule-by-rule breakdown of why the severity was assigned.
- **Maintenance Priority**: Recommended priority level.

#### Crack Geometry
- Crack length (pixels)
- Crack width (pixels)
- Crack area (pixels²)
- Orientation (degrees)
- Branching count
- Crack density

#### Visualizations
Toggle between three views:
- **Overlay**: Original image with segmentation mask and bounding boxes.
- **Mask**: Binary segmentation mask.
- **XAI**: Composite 2×2 panel with original, overlay, mask, and summary.

### 6.3 Engineer Review & Override

> Required role: `civil_engineer` or `admin`

Engineers can override the AI severity assessment:
1. In the AI Analysis Panel, click the severity override control.
2. Select the corrected severity level (0–4).
3. Add optional notes explaining the override.
4. Click **Override**. The system records the engineer's decision.

> [!IMPORTANT]
> AI severity assessment is advisory only. Critical findings (Level 4) always recommend qualified engineering review.

---

## 7. Geographic Damage Map

Navigate to **Map** (`/map`) to view an interactive map showing:
- All infrastructure assets as colored markers.
- Marker color indicates highest severity: green (none), yellow (minor), orange (moderate), red (severe), dark red (critical).
- Click a marker to see asset details and recent inspection summary.
- Filter by severity level using the sidebar controls.
- Legend explains the color coding.
- Stats sidebar shows asset counts by severity.

---

## 8. Maintenance Tasks

Navigate to **Maintenance** (`/maintenance`).

### 8.1 Viewing Tasks

The task board shows all maintenance work items with:
- Title and description
- Priority badge (Routine / Low / Medium / High / Urgent)
- Status (Pending / In Progress / Completed / Cancelled)
- Assigned engineer
- Due date and follow-up inspection date

Filter by status and priority using the dropdown menus.

### 8.2 Creating Tasks

> Required role: `civil_engineer`, `manager`, or `admin`

1. Click **"+ Create Task"**.
2. Fill in:
   - **Title** — Task description.
   - **Inspection** — Related inspection.
   - **Asset** — Target asset.
   - **Priority** — Select priority level.
   - **Assigned To** — Assign an engineer.
   - **Due Date** — Target completion date.
   - **Follow-Up Inspection** — Schedule follow-up (optional).
3. Click **Create**.

### 8.3 Updating Tasks

Click the status advancement button on any task to progress it:
- Pending → In Progress → Completed

---

## 9. Dashboards

Navigate to **Dashboard** (`/dashboard`). Content varies by role:

### Inspector Dashboard
- Assigned inspections count
- Pending and completed inspections
- Total uploaded images
- Detected defects
- Recent inspection history

### Civil Engineer Dashboard
- Analyzed images count
- Cracked images percentage
- Severity distribution breakdown
- Pending review items
- Average AI confidence

### Infrastructure Manager Dashboard
- Total assets and inspections
- Active (in-progress) inspections
- High-priority findings
- Critical assessments count
- Completion rate
- Damage trends

### Administrator Dashboard
- Total users, assets, inspections, images
- AI prediction count
- Maintenance task count
- Audit log entries
- Platform health overview

### Maintenance Engineer Dashboard
- Assigned tasks
- Pending, in-progress, and completed counts

---

## 10. Reports

### 10.1 Generating Reports

From an inspection detail page, use the **Report** button to generate reports in four formats:

| Format | Contents | Use Case |
|---|---|---|
| **PDF** | Full professional report with images, tables, charts, disclaimer | Formal submission, archival |
| **CSV** | Tabular prediction data | Data analysis, spreadsheets |
| **Excel** | Multi-sheet workbook with metadata, predictions, severity | Data analysis with structure |
| **JSON** | Machine-readable complete data export | API integration, automation |

### 10.2 PDF Report Contents

The PDF report includes:
- Professional cover page with project branding
- Inspection metadata (ID, date, inspector, asset)
- Infrastructure asset details
- Original and analyzed images
- AI detection results with confidence scores
- Crack measurements
- Severity assessment with explanation
- Maintenance priority recommendation
- Model version and performance metrics
- Engineering disclaimer
- Page numbers and footer

### 10.3 Report History

Navigate to `/inspections/{id}/report` to see all previously generated reports for an inspection, with download links.

---

## 11. Notifications

The 🔔 bell icon in the navigation bar shows your unread notification count.

Click the bell to see:
- Recent notifications with timestamps
- Notification type icons
- Mark individual as read
- Mark all as read

Notification types include:
- Inspection assigned
- Inspection completed
- Damage detected
- Severe damage alert
- Engineering review required
- Maintenance task assigned
- Report generated

---

## 12. Limitations

> [!CAUTION]
> **Important Safety Notice**
>
> InfraScan's AI analysis is an assistive tool designed to support — NOT replace — professional engineering judgment. The system:
>
> - **Cannot** determine structural safety or load-bearing capacity.
> - **Cannot** assess subsurface or internal damage.
> - **Cannot** replace physical testing (core sampling, load testing, etc.).
> - **Cannot** provide legally binding assessments.
>
> All critical findings (Severity Level 4) explicitly recommend review by a qualified structural engineer. Pixel-based measurements are approximations unless a physical calibration reference is provided.
