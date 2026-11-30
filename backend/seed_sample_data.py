"""
seed_sample_data.py – Insert rich sample data into InfraScan.

Run from the backend/ directory with venv active:
    python seed_sample_data.py

Inserts:
  - 6 infrastructure assets (Bridge, Tunnel, Dam, Building, Road, Retaining Wall)
  - 2 inspections per asset (12 total)
  - 15 inspection images with realistic AI analysis fields
  - 8 work orders
  - 5 notifications
"""

import sys, os, json, hashlib, requests
from datetime import date, timedelta

# ── ensure app package is importable ─────────────────────────────────────────
sys.path.insert(0, os.path.dirname(__file__))

from app.database import SessionLocal
from app.models.infrastructure_asset import InfrastructureAsset, AssetType
from app.models.inspection import Inspection, InspectionStatus
from app.models.inspection_image import InspectionImage, QualityStatus
from app.models.work_order import WorkOrder, WorkOrderStatus, WorkOrderPriority
from app.models.notification import Notification, AlertLevel
from app.models.user import User

BASE_URL = "http://localhost:8000"
ADMIN_EMAIL    = "admin@infrascan.ai"
ADMIN_PASS     = "Admin123!"
INSPECTOR_EMAIL = "inspector@infrascan.ai"
INSPECTOR_PASS  = "Inspector123!"

def login(email, password):
    r = requests.post(
        f"{BASE_URL}/auth/login",
        data={"username": email, "password": password},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        timeout=10,
    )
    r.raise_for_status()
    return r.json()["access_token"]

def ah(token):
    return {"Authorization": f"Bearer {token}"}

# ─────────────────────────────────────────────────────────────────────────────
# 1. ASSETS
# ─────────────────────────────────────────────────────────────────────────────
ASSETS = [
    dict(asset_code="BRG-101", name="Riverside Highway Overpass",          type="Bridge",
         location_text="State Route 12, Mile 28.3, Riverside County",
         latitude=33.9533, longitude=-117.3961, construction_year=1991,
         material_type="Post-tensioned Reinforced Concrete",
         responsible_department="CalTrans District 8 – Bridge Division",
         inspection_frequency_days=180,
         maintenance_history="2018: Deck resurfacing. 2021: Bearing pad replacement on Piers 3–5. 2023: Expansion joint resealing."),
    dict(asset_code="TUN-201", name="Harbor Transit Underground Tunnel",    type="Tunnel",
         location_text="Harbor District, Sector B, beneath Harbor Blvd",
         latitude=33.7366, longitude=-118.2802, construction_year=2007,
         material_type="Precast Segmental Concrete Lining",
         responsible_department="Metropolitan Transit Authority – Tunnels & Underground",
         inspection_frequency_days=90,
         maintenance_history="2020: Waterproofing membrane replaced at Ring 220. 2023: Crack injection at crown sections."),
    dict(asset_code="DAM-301", name="Clearwater Canyon Gravity Dam",        type="Dam",
         location_text="Clearwater River Canyon, Sector North, elevation 1240 m",
         latitude=46.5958, longitude=-120.5031, construction_year=1968,
         material_type="Mass Concrete",
         responsible_department="Bureau of Reclamation – Dam Safety Division",
         inspection_frequency_days=365,
         maintenance_history="2016: Spillway gate replacement. 2022: Downstream face crack grouting. 2024: Drainage gallery inspection."),
    dict(asset_code="BLD-401", name="Central Operations Headquarters",      type="Building",
         location_text="1 Infrastructure Plaza, Downtown District",
         latitude=34.0522, longitude=-118.2437, construction_year=1999,
         material_type="Cast-in-Place Reinforced Concrete Frame",
         responsible_department="Facilities Management Division",
         inspection_frequency_days=365,
         maintenance_history="2020: Column spalling repairs on basement level. 2023: Facade waterproofing coat applied."),
    dict(asset_code="RDW-501", name="Eastern Industrial Arterial Road",     type="Road",
         location_text="Industrial Blvd East, Sections 4A–7C",
         latitude=34.0195, longitude=-117.9145, construction_year=2003,
         material_type="Asphalt over Concrete Base",
         responsible_department="Public Works – Roads & Pavements",
         inspection_frequency_days=90,
         maintenance_history="2021: Pothole patching campaign. 2023: Partial milling and overlay on Section 5B."),
    dict(asset_code="RWL-601", name="Canyon Road Retaining Wall",           type="Retaining Wall",
         location_text="Canyon Road, Station 42+150 to 43+300",
         latitude=34.1478, longitude=-118.1445, construction_year=1985,
         material_type="Reinforced Concrete Cantilever",
         responsible_department="CalTrans District 7 – Geotechnical Section",
         inspection_frequency_days=365,
         maintenance_history="2019: Weep hole clearing. 2022: Crack sealing along top 3 m. 2024: Tilt survey – within tolerance."),
]

# ─────────────────────────────────────────────────────────────────────────────
# 2. INSPECTIONS  (asset_code → list of dicts)
# ─────────────────────────────────────────────────────────────────────────────
INSPECTIONS = {
    "BRG-101": [
        dict(days_ago=320, status="completed",   notes="Routine bi-annual inspection. Deck surface shows early-stage transverse cracking near Pier 4 soffit. No immediate action required; monitoring flagged."),
        dict(days_ago=45,  status="in_progress", notes="Follow-up inspection. Crack width measured at 1.6 mm — approaching 2.0 mm critical threshold."),
    ],
    "TUN-201": [
        dict(days_ago=180, status="completed",   notes="Quarterly lining inspection. Crown exhibits hairline cracking at Rings 310–315. Water seepage staining visible on sidewall."),
        dict(days_ago=20,  status="completed",   notes="Emergency inspection after minor seismic event (ML 3.2). No new structural cracking; existing cracks stable."),
    ],
    "DAM-301": [
        dict(days_ago=400, status="completed",   notes="Annual dam safety inspection per FERC guidelines. Downstream face shows longitudinal cracks 0.4–0.8 mm width in 3 locations."),
        dict(days_ago=60,  status="completed",   notes="Post-storm inspection. Spillway operational; crest showed minor erosion. Drainage gallery dry."),
    ],
    "BLD-401": [
        dict(days_ago=500, status="completed",   notes="Baseline structural inspection. Basement B2 column corners show concrete spalling 100–200 mm depth. Rebar exposure in one column."),
        dict(days_ago=90,  status="completed",   notes="Follow-up after 2020 repairs. Repaired columns show no recurrence. Roof parapet has new hairline cracking from thermal cycling."),
    ],
    "RDW-501": [
        dict(days_ago=100, status="completed",   notes="Quarterly pavement condition survey. Sections 5A–5C exhibit alligator cracking with max width 3.1 mm. Potholes at 3 locations."),
        dict(days_ago=15,  status="in_progress", notes="Pre-maintenance survey ahead of overlay. High-resolution imaging of distress pattern required for mill depth determination."),
    ],
    "RWL-601": [
        dict(days_ago=370, status="completed",   notes="Annual wall inspection. 12 m section shows diagonal cracking pattern typical of differential settlement. Wall plumb within 15 mm tolerance."),
        dict(days_ago=80,  status="completed",   notes="Supplementary inspection. Crack widths stable vs last year. Weep holes clear and functional."),
    ],
}

# ─────────────────────────────────────────────────────────────────────────────
# 3. IMAGE RECORDS  (asset_code, insp_idx, fields…)
# ─────────────────────────────────────────────────────────────────────────────
# severity_level strings must match what the app uses
IMAGE_SPECS = [
    # BRG-101 inspection 0
    ("BRG-101", 0, "brg101_deck_01.jpg",    "Moderate",   "Transverse",   820.0, 1.1, 48.0,
     [{"label":"Structural Crack","confidence":0.91},{"label":"Surface Corrosion","confidence":0.63}],
     "Transverse crack across deck width at Pier 4 soffit. Moderate width, monitoring recommended."),
    ("BRG-101", 0, "brg101_beam_02.jpg",    "Minor",      "Hairline",     210.0, 0.3, 22.0,
     [{"label":"Structural Crack","confidence":0.74}],
     "Hairline crack on east beam web. Likely shrinkage. No reinforcement exposure."),
    # BRG-101 inspection 1
    ("BRG-101", 1, "brg101_pier4_01.jpg",   "Severe",     "Longitudinal", 1420.0, 1.6, 71.0,
     [{"label":"Structural Crack","confidence":0.96},{"label":"Exposed Rebar","confidence":0.52}],
     "Crack width increased to 1.6 mm. Approaching critical 2.0 mm threshold. Engineering review advised."),

    # TUN-201 inspection 0
    ("TUN-201", 0, "tun201_crown_01.jpg",   "Minor",      "Hairline",      95.0, 0.2, 18.0,
     [{"label":"Structural Crack","confidence":0.68},{"label":"Water Staining / Leakage","confidence":0.81}],
     "Hairline crack at crown with active water seepage staining. Grouting recommended."),
    # TUN-201 inspection 1
    ("TUN-201", 1, "tun201_wall_01.jpg",    "No Damage",  None,             0.0, 0.0,  5.0,
     [],
     "Post-seismic check. Wall surface intact. No new cracking detected."),

    # DAM-301 inspection 0
    ("DAM-301", 0, "dam301_face_01.jpg",    "Moderate",   "Longitudinal",  640.0, 0.7, 43.0,
     [{"label":"Structural Crack","confidence":0.88},{"label":"Material Erosion","confidence":0.44}],
     "Longitudinal crack on downstream face panel 7. Width 0.7 mm – within monitoring threshold."),
    ("DAM-301", 0, "dam301_face_02.jpg",    "Severe",     "Diagonal",      870.0, 0.8, 65.0,
     [{"label":"Structural Crack","confidence":0.93},{"label":"Delamination","confidence":0.57}],
     "Diagonal crack near base of downstream face. Delamination suspected. Specialist review required."),
    # DAM-301 inspection 1
    ("DAM-301", 1, "dam301_spillway_01.jpg","Minor",      "Random",        130.0, 0.4, 20.0,
     [{"label":"Material Erosion","confidence":0.72}],
     "Minor erosion-induced random cracking on spillway apron. Routine seal recommended."),

    # BLD-401 inspection 0
    ("BLD-401", 0, "bld401_col_b2_01.jpg",  "Critical",   "Vertical",      580.0, 2.4, 88.0,
     [{"label":"Concrete Spalling","confidence":0.97},{"label":"Exposed Rebar","confidence":0.89},{"label":"Structural Crack","confidence":0.95}],
     "CRITICAL: Column B2-07 has 2.4 mm vertical crack with full spalling and rebar exposure. Immediate shoring required."),
    # BLD-401 inspection 1
    ("BLD-401", 1, "bld401_parapet_01.jpg", "Minor",      "Hairline",       88.0, 0.2, 14.0,
     [{"label":"Structural Crack","confidence":0.61}],
     "Hairline crack on roof parapet – thermal cycling induced. Seal and monitor."),

    # RDW-501 inspection 0
    ("RDW-501", 0, "rdw501_sec5b_01.jpg",   "Severe",     "Alligator",    3200.0, 3.1, 79.0,
     [{"label":"Structural Crack","confidence":0.92},{"label":"Surface Deformation","confidence":0.75},{"label":"Potholes","confidence":0.88}],
     "Alligator cracking pattern 3.1 mm max width with surface deformation. 3 potholes within 20 m span."),
    ("RDW-501", 0, "rdw501_sec5a_01.jpg",   "Moderate",   "Transverse",    980.0, 1.4, 52.0,
     [{"label":"Structural Crack","confidence":0.85}],
     "Transverse thermal cracks at 2 m intervals. Overlay recommended in next maintenance cycle."),
    # RDW-501 inspection 1
    ("RDW-501", 1, "rdw501_mill_01.jpg",    "Severe",     "Alligator",    2900.0, 2.8, 74.0,
     [{"label":"Structural Crack","confidence":0.90},{"label":"Potholes","confidence":0.78}],
     "Pre-overlay imaging confirms full-depth distress. Mill depth recommendation: 50 mm."),

    # RWL-601 inspection 0
    ("RWL-601", 0, "rwl601_wall_01.jpg",    "Moderate",   "Diagonal",      720.0, 0.9, 46.0,
     [{"label":"Structural Crack","confidence":0.86},{"label":"Surface Deformation","confidence":0.38}],
     "Diagonal cracks consistent with differential settlement. Width 0.9 mm. Annual monitoring adequate."),
    # RWL-601 inspection 1
    ("RWL-601", 1, "rwl601_wall_02.jpg",    "Moderate",   "Diagonal",      730.0, 0.9, 44.0,
     [{"label":"Structural Crack","confidence":0.84}],
     "Year-on-year comparison: crack widths stable (+0.0 mm delta). Settlement stabilised."),
]

# ─────────────────────────────────────────────────────────────────────────────
def md5_for(name):
    return hashlib.md5(name.encode()).hexdigest()


def seed_all():
    print("\n🔐 Logging in...")
    admin_token     = login(ADMIN_EMAIL, ADMIN_PASS)
    inspector_token = login(INSPECTOR_EMAIL, INSPECTOR_PASS)
    print("   ✓ Tokens obtained")

    db = SessionLocal()
    try:
        admin     = db.query(User).filter(User.email == ADMIN_EMAIL).first()
        inspector = db.query(User).filter(User.email == INSPECTOR_EMAIL).first()
        maint     = db.query(User).filter(User.email == "maintenance@infrascan.ai").first()

        if not admin:
            print("❌ Admin user not found. Ensure the backend has initialised the DB first.")
            return

        # ── ASSETS ──────────────────────────────────────────────────────────
        print("\n[1/5] Seeding assets...")
        asset_id_map = {}
        for a in ASSETS:
            # Try to find existing
            r = requests.get(f"{BASE_URL}/assets/", headers=ah(admin_token), params={"search": a["asset_code"]}, timeout=10)
            items = r.json() if isinstance(r.json(), list) else r.json().get("items", [])
            existing = [x for x in items if x.get("asset_code") == a["asset_code"]]
            if existing:
                asset_id_map[a["asset_code"]] = existing[0]["id"]
                print(f"   ↩ {a['asset_code']} already exists (id={existing[0]['id']})")
                continue
            r = requests.post(f"{BASE_URL}/assets/", headers=ah(admin_token), json=a, timeout=10)
            if r.status_code in (200, 201):
                aid = r.json()["id"]
                asset_id_map[a["asset_code"]] = aid
                print(f"   ✓ {a['asset_code']} created → id={aid}")
            else:
                print(f"   ✗ {a['asset_code']} FAILED: {r.status_code} {r.text[:300]}")

        # ── INSPECTIONS ──────────────────────────────────────────────────────
        print("\n[2/5] Seeding inspections...")
        insp_id_map = {}
        for asset_code, insp_list in INSPECTIONS.items():
            asset_id = asset_id_map.get(asset_code)
            if not asset_id:
                continue
            for idx, insp in enumerate(insp_list):
                idate = (date.today() - timedelta(days=insp["days_ago"])).isoformat()
                payload = dict(asset_id=asset_id, inspection_date=idate,
                               status=insp["status"], notes=insp["notes"])
                r = requests.post(f"{BASE_URL}/inspections/", headers=ah(inspector_token),
                                  json=payload, timeout=10)
                if r.status_code in (200, 201):
                    iid = r.json()["id"]
                    insp_id_map[(asset_code, idx)] = iid
                    print(f"   ✓ {asset_code}[{idx}] → id={iid}  ({insp['status']})")
                else:
                    print(f"   ✗ {asset_code}[{idx}] FAILED: {r.status_code} {r.text[:300]}")

        # ── IMAGES (direct DB insert) ────────────────────────────────────────
        print("\n[3/5] Seeding inspection images...")
        img_count = 0
        for spec in IMAGE_SPECS:
            asset_code, insp_idx, fname, severity, crack_type, clen, cw, risk, dmg, notes = spec
            iid = insp_id_map.get((asset_code, insp_idx))
            if not iid:
                print(f"   ✗ No inspection for {asset_code}[{insp_idx}], skipping {fname}")
                continue
            img = InspectionImage(
                inspection_id      = iid,
                original_filename  = fname,
                file_path          = f"uploads/{fname}",
                md5_hash           = md5_for(fname),
                width              = 1920,
                height             = 1080,
                file_size_kb       = 1210.0,
                blur_score         = 320.5,
                brightness         = 118.2,
                quality_status     = QualityStatus.OK,
                has_crack          = (severity != "No Damage"),
                confidence_score   = round(risk / 100, 2),
                severity_level     = severity,
                severity_explanation = notes,
                crack_type         = crack_type,
                crack_length_mm    = clen,
                max_crack_width_mm = cw,
                avg_crack_width_mm = round(cw * 0.65, 2),
                crack_area_mm2     = round(clen * cw * 0.4, 1),
                crack_length_px    = int(clen / 0.312) if clen > 0 else 0,
                max_crack_width_px = round(cw / 0.312, 1) if cw > 0 else 0,
                avg_crack_width_px = round((cw * 0.65) / 0.312, 1) if cw > 0 else 0,
                crack_density_pct  = round((clen * cw * 0.4) / (1920 * 1080 * 0.312**2) * 100, 3),
                crack_area_px      = int(clen * cw * 0.4 / 0.312**2) if clen > 0 else 0,
                orientation_deg    = round(clen % 90, 1),
                branching_points   = int(clen // 80),
                is_calibrated      = True,
                calibration_method = "reference_object",
                calibration_mm_per_px = 0.312,
                calibration_uncertainty_pct = 2.5,
                risk_score         = risk,
                damage_types       = json.dumps(dmg),
                is_tiled           = False,
            )
            db.add(img)
            img_count += 1
        db.commit()
        print(f"   ✓ Inserted {img_count} image records")

        # ── WORK ORDERS ──────────────────────────────────────────────────────
        print("\n[4/5] Seeding work orders...")
        today = date.today()
        WO_SPECS = [
            dict(ac="BRG-101", ik=("BRG-101",1),
                 title="BRG-101: Pier 4 Longitudinal Crack – Engineering Intervention",
                 desc="Crack width 1.6 mm approaching 2.0 mm critical threshold. Full structural assessment, epoxy crack injection, and monitoring instrumentation required.",
                 pri=WorkOrderPriority.CRITICAL, sta=WorkOrderStatus.OPEN, cost=48500, due=30),
            dict(ac="BRG-101", ik=("BRG-101",0),
                 title="BRG-101: Deck Transverse Crack – Crack Sealing",
                 desc="Apply elastomeric sealant to transverse deck cracks at Pier 4 soffit area. Re-inspect after 90 days.",
                 pri=WorkOrderPriority.MEDIUM, sta=WorkOrderStatus.IN_PROGRESS, cost=8200, due=60),
            dict(ac="BLD-401", ik=("BLD-401",0),
                 title="BLD-401: Column B2-07 – Emergency Structural Repair",
                 desc="CRITICAL: 2.4 mm crack with spalling and rebar exposure requires immediate temporary shoring, concrete removal, corrosion treatment, and patch repair.",
                 pri=WorkOrderPriority.CRITICAL, sta=WorkOrderStatus.IN_PROGRESS, cost=120000, due=7),
            dict(ac="RDW-501", ik=("RDW-501",1),
                 title="RDW-501: Sections 5A–5C Full Depth Reclamation & Overlay",
                 desc="Mill 50 mm and apply 60 mm hot-mix asphalt overlay. Address pothole sub-base failures at 3 identified locations prior to overlay.",
                 pri=WorkOrderPriority.HIGH, sta=WorkOrderStatus.OPEN, cost=95000, due=45),
            dict(ac="DAM-301", ik=("DAM-301",0),
                 title="DAM-301: Downstream Face Diagonal Crack – Specialist Investigation",
                 desc="Diagonal crack near dam base with possible delamination. Ultrasonic testing and core sampling required before any grouting.",
                 pri=WorkOrderPriority.HIGH, sta=WorkOrderStatus.OPEN, cost=62000, due=21),
            dict(ac="TUN-201", ik=("TUN-201",0),
                 title="TUN-201: Crown Crack Grouting & Waterproofing",
                 desc="Inject polyurethane grout into crown hairline cracks at Rings 310–315. Apply crystalline waterproofing membrane to seepage zone.",
                 pri=WorkOrderPriority.MEDIUM, sta=WorkOrderStatus.OPEN, cost=14500, due=90),
            dict(ac="RWL-601", ik=("RWL-601",0),
                 title="RWL-601: Diagonal Crack Monitoring – Annual Survey",
                 desc="Install tell-tales at 4 crack locations. Update settlement survey benchmarks. No immediate repair required.",
                 pri=WorkOrderPriority.ROUTINE, sta=WorkOrderStatus.OPEN, cost=3200, due=365),
            dict(ac="BLD-401", ik=("BLD-401",1),
                 title="BLD-401: Roof Parapet Hairline Crack Sealing",
                 desc="Seal hairline thermal cracks on roof parapet with UV-stable elastomeric sealant. Apply protective coating.",
                 pri=WorkOrderPriority.LOW, sta=WorkOrderStatus.RESOLVED, cost=1800, due=-10,
                 resolution="Crack sealed with Sikaflex-11FC. Coating applied. Completed 10 days ahead of schedule."),
        ]
        wo_count = 0
        for s in WO_SPECS:
            asset_id = asset_id_map.get(s["ac"])
            insp_id  = insp_id_map.get(s["ik"])
            if not asset_id:
                continue
            due_date = today + timedelta(days=s["due"]) if s["due"] > 0 else today - timedelta(days=abs(s["due"]))
            wo = WorkOrder(
                asset_id      = asset_id,
                inspection_id = insp_id,
                assigned_to_id= maint.id if maint else None,
                title         = s["title"],
                description   = s["desc"],
                priority      = s["pri"],
                status        = s["sta"],
                estimated_cost= float(s["cost"]),
                due_date      = due_date,
                resolution_notes = s.get("resolution"),
            )
            db.add(wo)
            wo_count += 1
        db.commit()
        print(f"   ✓ Inserted {wo_count} work orders")

        # ── NOTIFICATIONS ────────────────────────────────────────────────────
        print("\n[5/5] Seeding notifications...")
        NOTIFS = [
            dict(user_id=inspector.id if inspector else None,
                 title="⚠️ Critical Crack Detected – BRG-101",
                 message="BRG-101 Pier 4: Crack width 1.6 mm approaching 2.0 mm critical threshold. Immediate re-inspection and engineering review required.",
                 alert_level=AlertLevel.CRITICAL, is_read=False),
            dict(user_id=maint.id if maint else None,
                 title="🚨 Emergency Work Order – BLD-401 Column B2-07",
                 message="Column B2-07 spalling with rebar exposure. Emergency shoring WO assigned to your team. Due in 7 days.",
                 alert_level=AlertLevel.CRITICAL, is_read=False),
            dict(user_id=admin.id,
                 title="📋 Sample Dataset Loaded",
                 message="6 infrastructure assets, 12 inspections, 15 image records, and 8 work orders have been seeded successfully.",
                 alert_level=AlertLevel.INFORMATIONAL, is_read=False),
            dict(user_id=inspector.id if inspector else None,
                 title="✅ TUN-201 Post-Seismic Inspection Complete",
                 message="Post-seismic inspection of Harbor Transit Tunnel completed. No new structural defects found. Records filed.",
                 alert_level=AlertLevel.LOW, is_read=True),
            dict(user_id=maint.id if maint else None,
                 title="✅ BLD-401 Parapet Crack Sealing Resolved",
                 message="Work order resolved. Roof parapet cracks sealed with Sikaflex-11FC. Completed ahead of schedule.",
                 alert_level=AlertLevel.LOW, is_read=True),
        ]
        for n in NOTIFS:
            db.add(Notification(**n))
        db.commit()
        print(f"   ✓ Inserted {len(NOTIFS)} notifications")

        print("\n" + "=" * 60)
        print("✅  Sample data seeding COMPLETE")
        print("=" * 60)
        print(f"   Assets:        {len(asset_id_map)}")
        print(f"   Inspections:   {len(insp_id_map)}")
        print(f"   Images:        {img_count}")
        print(f"   Work Orders:   {wo_count}")
        print(f"   Notifications: {len(NOTIFS)}")
        print("\n   🌐 Open http://localhost:5173 and log in to explore.")

    finally:
        db.close()


if __name__ == "__main__":
    seed_all()
