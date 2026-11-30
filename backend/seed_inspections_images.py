"""
seed_inspections_images.py
Inserts inspections + inspection images for the 6 already-seeded assets.
Run from backend/ with venv active: python seed_inspections_images.py
"""
import sys, os, json, hashlib, requests
from datetime import date, timedelta

sys.path.insert(0, os.path.dirname(__file__))

from app.database import SessionLocal
from app.models.inspection_image import InspectionImage, QualityStatus
from app.models.work_order import WorkOrder
from app.models.user import User

BASE_URL        = "http://localhost:8000"
ADMIN_EMAIL     = "admin@infrascan.ai"
ADMIN_PASS      = "Admin123!"
INSPECTOR_EMAIL = "inspector@infrascan.ai"
INSPECTOR_PASS  = "Inspector123!"

def login(email, password):
    r = requests.post(f"{BASE_URL}/auth/login",
                      data={"username": email, "password": password},
                      headers={"Content-Type": "application/x-www-form-urlencoded"},
                      timeout=10)
    r.raise_for_status()
    return r.json()["access_token"]

def ah(token):
    return {"Authorization": f"Bearer {token}"}

def md5_for(name):
    return hashlib.md5(name.encode()).hexdigest()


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
        dict(days_ago=90,  status="completed",   notes="Follow-up after repairs. Repaired columns show no recurrence. Roof parapet has new hairline cracking from thermal cycling."),
    ],
    "RDW-501": [
        dict(days_ago=100, status="completed",   notes="Quarterly pavement condition survey. Sections 5A–5C exhibit alligator cracking with max width 3.1 mm. Potholes at 3 locations."),
        dict(days_ago=15,  status="in_progress", notes="Pre-maintenance survey ahead of overlay. High-resolution imaging of distress pattern required for mill depth determination."),
    ],
    "RWL-601": [
        dict(days_ago=370, status="completed",   notes="Annual wall inspection. 12 m section shows diagonal cracking typical of differential settlement. Wall plumb within 15 mm tolerance."),
        dict(days_ago=80,  status="completed",   notes="Supplementary inspection. Crack widths stable vs last year. Weep holes clear and functional."),
    ],
}

IMAGE_SPECS = [
    # (asset_code, insp_idx, filename, severity, crack_type, len_mm, w_mm, risk, damage_types, notes)
    ("BRG-101", 0, "brg101_deck_01.jpg",     "Moderate",  "Transverse",    820.0, 1.1, 48.0,
     [{"label":"Structural Crack","confidence":0.91},{"label":"Surface Corrosion","confidence":0.63}],
     "Transverse crack across deck width at Pier 4 soffit. Moderate width, monitoring recommended."),
    ("BRG-101", 0, "brg101_beam_02.jpg",     "Minor",     "Hairline",      210.0, 0.3, 22.0,
     [{"label":"Structural Crack","confidence":0.74}],
     "Hairline crack on east beam web. Likely shrinkage. No reinforcement exposure."),
    ("BRG-101", 1, "brg101_pier4_01.jpg",    "Severe",    "Longitudinal", 1420.0, 1.6, 71.0,
     [{"label":"Structural Crack","confidence":0.96},{"label":"Exposed Rebar","confidence":0.52}],
     "Crack width increased to 1.6 mm. Approaching critical 2.0 mm threshold. Engineering review advised."),

    ("TUN-201", 0, "tun201_crown_01.jpg",    "Minor",     "Hairline",       95.0, 0.2, 18.0,
     [{"label":"Structural Crack","confidence":0.68},{"label":"Water Staining / Leakage","confidence":0.81}],
     "Hairline crack at crown with active water seepage staining. Grouting recommended."),
    ("TUN-201", 1, "tun201_wall_01.jpg",     "No Damage", None,              0.0, 0.0,  5.0,
     [],
     "Post-seismic check. Wall surface intact. No new cracking detected."),

    ("DAM-301", 0, "dam301_face_01.jpg",     "Moderate",  "Longitudinal",  640.0, 0.7, 43.0,
     [{"label":"Structural Crack","confidence":0.88},{"label":"Material Erosion","confidence":0.44}],
     "Longitudinal crack on downstream face panel 7. Width 0.7 mm – within monitoring threshold."),
    ("DAM-301", 0, "dam301_face_02.jpg",     "Severe",    "Diagonal",      870.0, 0.8, 65.0,
     [{"label":"Structural Crack","confidence":0.93},{"label":"Delamination","confidence":0.57}],
     "Diagonal crack near base of downstream face. Delamination suspected. Specialist review required."),
    ("DAM-301", 1, "dam301_spillway_01.jpg", "Minor",     "Random",        130.0, 0.4, 20.0,
     [{"label":"Material Erosion","confidence":0.72}],
     "Minor erosion-induced random cracking on spillway apron. Routine seal recommended."),

    ("BLD-401", 0, "bld401_col_b2_01.jpg",  "Critical",  "Vertical",      580.0, 2.4, 88.0,
     [{"label":"Concrete Spalling","confidence":0.97},{"label":"Exposed Rebar","confidence":0.89},{"label":"Structural Crack","confidence":0.95}],
     "CRITICAL: Column B2-07 — 2.4 mm vertical crack with full spalling and rebar exposure. Immediate shoring required."),
    ("BLD-401", 1, "bld401_parapet_01.jpg", "Minor",     "Hairline",       88.0, 0.2, 14.0,
     [{"label":"Structural Crack","confidence":0.61}],
     "Hairline crack on roof parapet – thermal cycling induced. Seal and monitor."),

    ("RDW-501", 0, "rdw501_sec5b_01.jpg",   "Severe",    "Alligator",    3200.0, 3.1, 79.0,
     [{"label":"Structural Crack","confidence":0.92},{"label":"Surface Deformation","confidence":0.75},{"label":"Potholes","confidence":0.88}],
     "Alligator cracking pattern 3.1 mm max width with surface deformation. 3 potholes within 20 m span."),
    ("RDW-501", 0, "rdw501_sec5a_01.jpg",   "Moderate",  "Transverse",    980.0, 1.4, 52.0,
     [{"label":"Structural Crack","confidence":0.85}],
     "Transverse thermal cracks at 2 m intervals. Overlay recommended next maintenance cycle."),
    ("RDW-501", 1, "rdw501_mill_01.jpg",    "Severe",    "Alligator",    2900.0, 2.8, 74.0,
     [{"label":"Structural Crack","confidence":0.90},{"label":"Potholes","confidence":0.78}],
     "Pre-overlay imaging confirms full-depth distress. Mill depth recommendation: 50 mm."),

    ("RWL-601", 0, "rwl601_wall_01.jpg",    "Moderate",  "Diagonal",      720.0, 0.9, 46.0,
     [{"label":"Structural Crack","confidence":0.86},{"label":"Surface Deformation","confidence":0.38}],
     "Diagonal cracks consistent with differential settlement. Width 0.9 mm. Annual monitoring adequate."),
    ("RWL-601", 1, "rwl601_wall_02.jpg",    "Moderate",  "Diagonal",      730.0, 0.9, 44.0,
     [{"label":"Structural Crack","confidence":0.84}],
     "Year-on-year comparison: crack widths stable (+0.0 mm delta). Settlement stabilised."),
]


def seed():
    print("\n🔐 Logging in...")
    admin_token     = login(ADMIN_EMAIL, ADMIN_PASS)
    inspector_token = login(INSPECTOR_EMAIL, INSPECTOR_PASS)

    # Resolve inspector user id via /auth/me
    me = requests.get(f"{BASE_URL}/auth/me", headers=ah(inspector_token), timeout=10).json()
    inspector_id = me["id"]
    print(f"   ✓ inspector_id = {inspector_id}")

    # Resolve asset codes → ids
    r = requests.get(f"{BASE_URL}/assets/", headers=ah(admin_token),
                     params={"limit": 100}, timeout=10)
    items = r.json() if isinstance(r.json(), list) else r.json().get("items", [])
    asset_id_map = {x["asset_code"]: x["id"] for x in items}
    print(f"   ✓ Found {len(asset_id_map)} assets: {list(asset_id_map.keys())}")

    # ── Inspections ──────────────────────────────────────────────────────────
    print("\n[1/2] Seeding inspections...")
    insp_id_map = {}
    for asset_code, insp_list in INSPECTIONS.items():
        asset_id = asset_id_map.get(asset_code)
        if not asset_id:
            print(f"   ✗ Asset {asset_code} not found, skipping")
            continue
        for idx, insp in enumerate(insp_list):
            idate = (date.today() - timedelta(days=insp["days_ago"])).isoformat()
            payload = dict(
                asset_id=asset_id,
                inspector_id=inspector_id,
                inspection_date=idate,
                status=insp["status"],
                notes=insp["notes"],
            )
            r = requests.post(f"{BASE_URL}/inspections/",
                              headers=ah(inspector_token), json=payload, timeout=10)
            if r.status_code in (200, 201):
                iid = r.json()["id"]
                insp_id_map[(asset_code, idx)] = iid
                print(f"   ✓ {asset_code}[{idx}] → id={iid}  ({insp['status']})")
            else:
                print(f"   ✗ {asset_code}[{idx}] FAILED {r.status_code}: {r.text[:250]}")

    # ── Images (direct DB) ───────────────────────────────────────────────────
    print("\n[2/2] Seeding inspection images (DB direct)...")
    db = SessionLocal()
    img_count = 0
    try:
        for spec in IMAGE_SPECS:
            ac, idx, fname, severity, crack_type, clen, cw, risk, dmg, expl = spec
            iid = insp_id_map.get((ac, idx))
            if not iid:
                print(f"   ✗ No inspection for {ac}[{idx}], skip {fname}")
                continue
            img = InspectionImage(
                inspection_id       = iid,
                original_filename   = fname,
                file_path           = f"uploads/{fname}",
                md5_hash            = md5_for(fname),
                width               = 1920,
                height              = 1080,
                file_size_kb        = 1210.0,
                blur_score          = 320.5,
                brightness          = 118.2,
                quality_status      = QualityStatus.OK,
                has_crack           = (severity != "No Damage"),
                confidence_score    = round(risk / 100, 2),
                severity_level      = severity,
                crack_type          = crack_type,
                crack_length_mm     = clen,
                max_crack_width_mm  = cw,
                avg_crack_width_mm  = round(cw * 0.65, 2),
                crack_area_mm2      = round(clen * cw * 0.4, 1),
                crack_length_px     = int(clen / 0.312) if clen > 0 else 0,
                max_crack_width_px  = round(cw / 0.312, 1) if cw > 0 else 0,
                avg_crack_width_px  = round((cw * 0.65) / 0.312, 1) if cw > 0 else 0,
                crack_density_pct   = round((clen * cw * 0.4) / (1920 * 1080 * 0.312**2) * 100, 4),
                crack_area_px       = int(clen * cw * 0.4 / 0.312**2) if clen > 0 else 0,
                orientation_deg     = round(clen % 90, 1),
                branching_points    = int(clen // 80),
                calibration_mm_per_px = 0.312,
                risk_score          = risk,
                damage_types        = json.dumps(dmg),
                is_tiled            = False,
            )
            db.add(img)
            img_count += 1

        db.commit()
        print(f"   ✓ Inserted {img_count} image records")

        # Patch existing work orders with real inspection ids
        print("\n   Linking work orders to inspections...")
        from app.models.work_order import WorkOrder
        patch_map = {
            # title fragment → inspection key
            "BRG-101: Pier 4":        ("BRG-101", 1),
            "BRG-101: Deck":          ("BRG-101", 0),
            "BLD-401: Column B2-07":  ("BLD-401", 0),
            "RDW-501: Section":       ("RDW-501", 1),
            "DAM-301: Downstream":    ("DAM-301", 0),
            "TUN-201: Crown":         ("TUN-201", 0),
            "RWL-601":                ("RWL-601", 0),
            "BLD-401: Roof":          ("BLD-401", 1),
        }
        wos = db.query(WorkOrder).all()
        for wo in wos:
            for frag, key in patch_map.items():
                if frag in wo.title and insp_id_map.get(key):
                    wo.inspection_id = insp_id_map[key]
                    break
        db.commit()
        print("   ✓ Work orders linked")

    finally:
        db.close()

    print("\n" + "=" * 60)
    print("✅  Inspections + Images seeding COMPLETE")
    print("=" * 60)
    print(f"   Inspections: {len(insp_id_map)}")
    print(f"   Images:      {img_count}")
    print("\n   🌐 http://localhost:5173  →  log in to explore")


if __name__ == "__main__":
    seed()
