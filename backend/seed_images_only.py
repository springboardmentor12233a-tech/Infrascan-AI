"""
seed_images_only.py - Direct DB insert of inspection images.
No backend server needed. Run from backend/ with venv active:
    python seed_images_only.py

Inspections already seeded:
  BRG-101[0]=4, BRG-101[1]=5
  TUN-201[0]=6, TUN-201[1]=7
  DAM-301[0]=8, DAM-301[1]=9
  BLD-401[0]=10, BLD-401[1]=11
  RDW-501[0]=12, RDW-501[1]=13
  RWL-601[0]=14, RWL-601[1]=15
"""
import sys, os, json, hashlib
sys.path.insert(0, os.path.dirname(__file__))

from app.database import SessionLocal
from app.models.inspection_image import InspectionImage, QualityStatus
from app.models.work_order import WorkOrder

INSP_ID = {
    ("BRG-101", 0): 4,  ("BRG-101", 1): 5,
    ("TUN-201", 0): 6,  ("TUN-201", 1): 7,
    ("DAM-301", 0): 8,  ("DAM-301", 1): 9,
    ("BLD-401", 0): 10, ("BLD-401", 1): 11,
    ("RDW-501", 0): 12, ("RDW-501", 1): 13,
    ("RWL-601", 0): 14, ("RWL-601", 1): 15,
}

# (asset_code, insp_idx, filename, severity, crack_type, len_mm, w_mm, risk, damage_types)
IMAGE_SPECS = [
    ("BRG-101", 0, "brg101_deck_01.jpg",    "Moderate", "Transverse",    820.0, 1.1, 48.0,
     [{"label":"Structural Crack","confidence":0.91},{"label":"Surface Corrosion","confidence":0.63}]),
    ("BRG-101", 0, "brg101_beam_02.jpg",    "Minor",    "Hairline",      210.0, 0.3, 22.0,
     [{"label":"Structural Crack","confidence":0.74}]),
    ("BRG-101", 1, "brg101_pier4_01.jpg",   "Severe",   "Longitudinal", 1420.0, 1.6, 71.0,
     [{"label":"Structural Crack","confidence":0.96},{"label":"Exposed Rebar","confidence":0.52}]),

    ("TUN-201", 0, "tun201_crown_01.jpg",   "Minor",    "Hairline",       95.0, 0.2, 18.0,
     [{"label":"Structural Crack","confidence":0.68},{"label":"Water Staining / Leakage","confidence":0.81}]),
    ("TUN-201", 1, "tun201_wall_01.jpg",    "No Damage", None,             0.0, 0.0,  5.0, []),

    ("DAM-301", 0, "dam301_face_01.jpg",    "Moderate", "Longitudinal",  640.0, 0.7, 43.0,
     [{"label":"Structural Crack","confidence":0.88},{"label":"Material Erosion","confidence":0.44}]),
    ("DAM-301", 0, "dam301_face_02.jpg",    "Severe",   "Diagonal",      870.0, 0.8, 65.0,
     [{"label":"Structural Crack","confidence":0.93},{"label":"Delamination","confidence":0.57}]),
    ("DAM-301", 1, "dam301_spillway_01.jpg","Minor",    "Random",        130.0, 0.4, 20.0,
     [{"label":"Material Erosion","confidence":0.72}]),

    ("BLD-401", 0, "bld401_col_b2_01.jpg",  "Critical", "Vertical",      580.0, 2.4, 88.0,
     [{"label":"Concrete Spalling","confidence":0.97},{"label":"Exposed Rebar","confidence":0.89},{"label":"Structural Crack","confidence":0.95}]),
    ("BLD-401", 1, "bld401_parapet_01.jpg", "Minor",    "Hairline",       88.0, 0.2, 14.0,
     [{"label":"Structural Crack","confidence":0.61}]),

    ("RDW-501", 0, "rdw501_sec5b_01.jpg",   "Severe",   "Alligator",    3200.0, 3.1, 79.0,
     [{"label":"Structural Crack","confidence":0.92},{"label":"Surface Deformation","confidence":0.75},{"label":"Potholes","confidence":0.88}]),
    ("RDW-501", 0, "rdw501_sec5a_01.jpg",   "Moderate", "Transverse",    980.0, 1.4, 52.0,
     [{"label":"Structural Crack","confidence":0.85}]),
    ("RDW-501", 1, "rdw501_mill_01.jpg",    "Severe",   "Alligator",    2900.0, 2.8, 74.0,
     [{"label":"Structural Crack","confidence":0.90},{"label":"Potholes","confidence":0.78}]),

    ("RWL-601", 0, "rwl601_wall_01.jpg",    "Moderate", "Diagonal",      720.0, 0.9, 46.0,
     [{"label":"Structural Crack","confidence":0.86},{"label":"Surface Deformation","confidence":0.38}]),
    ("RWL-601", 1, "rwl601_wall_02.jpg",    "Moderate", "Diagonal",      730.0, 0.9, 44.0,
     [{"label":"Structural Crack","confidence":0.84}]),
]

def md5(s):
    return hashlib.md5(s.encode()).hexdigest()

def seed():
    db = SessionLocal()
    try:
        # Check for duplicates
        existing = {img.original_filename for img in db.query(InspectionImage).all()}
        print(f"Existing images: {len(existing)}")

        inserted = 0
        skipped  = 0
        for ac, idx, fname, severity, crack_type, clen, cw, risk, dmg in IMAGE_SPECS:
            if fname in existing:
                print(f"  ↩ skip (exists): {fname}")
                skipped += 1
                continue
            iid = INSP_ID.get((ac, idx))
            if not iid:
                print(f"  ✗ no inspection id for {ac}[{idx}]")
                continue
            img = InspectionImage(
                inspection_id      = iid,
                original_filename  = fname,
                file_path          = f"uploads/{fname}",
                md5_hash           = md5(fname),
                width              = 1920,
                height             = 1080,
                file_size_kb       = 1210.0,
                blur_score         = 320.5,
                brightness         = 118.2,
                quality_status     = QualityStatus.OK,
                has_crack          = (severity != "No Damage"),
                confidence_score   = round(risk / 100, 2),
                severity_level     = severity,
                crack_type         = crack_type,
                crack_length_mm    = clen,
                max_crack_width_mm = cw,
                avg_crack_width_mm = round(cw * 0.65, 2),
                crack_area_mm2     = round(clen * cw * 0.4, 1),
                crack_length_px    = int(clen / 0.312) if clen > 0 else 0,
                max_crack_width_px = round(cw / 0.312, 1) if cw > 0 else 0,
                avg_crack_width_px = round((cw * 0.65) / 0.312, 1) if cw > 0 else 0,
                crack_density_pct  = round((clen * cw * 0.4) / (1920*1080*0.312**2)*100, 4),
                crack_area_px      = int(clen * cw * 0.4 / 0.312**2) if clen > 0 else 0,
                orientation_deg    = round(clen % 90, 1),
                branching_points   = int(clen // 80),
                calibration_mm_per_px = 0.312,
                risk_score         = risk,
                damage_types       = json.dumps(dmg),
                is_tiled           = False,
            )
            db.add(img)
            inserted += 1
            print(f"  ✓ {fname}  [{severity}]  risk={risk}")

        db.commit()
        print(f"\n✅ Images inserted: {inserted}  (skipped {skipped})")

        # Link work orders to inspections
        print("\nLinking work orders → inspections...")
        patch = {
            "BRG-101: Pier 4":        4,
            "BRG-101: Deck":          5,
            "BLD-401: Column B2-07": 10,
            "RDW-501:":              13,
            "DAM-301: Downstream":    8,
            "TUN-201: Crown":         6,
            "RWL-601":               14,
            "BLD-401: Roof":         11,
        }
        wos = db.query(WorkOrder).all()
        linked = 0
        for wo in wos:
            for frag, iid in patch.items():
                if frag in wo.title:
                    wo.inspection_id = iid
                    linked += 1
                    break
        db.commit()
        print(f"✅ Work orders linked: {linked}")

        print("\n" + "="*50)
        print("All sample data is now in the database!")
        print("="*50)
        print("  Assets:        6")
        print("  Inspections:  12")
        print(f"  Images:       {inserted + skipped}")
        print("  Work Orders:   8")
        print("  Notifications: 5")

    finally:
        db.close()

if __name__ == "__main__":
    seed()
