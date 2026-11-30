"""migrate_db.py - Add missing columns to inspection_images table."""
import sqlite3

conn = sqlite3.connect("infrascan.db")
cur  = conn.cursor()

cur.execute("PRAGMA table_info(inspection_images)")
existing = {row[1] for row in cur.fetchall()}
print("Existing columns:", len(existing))

to_add = [
    ("severity_explanation",        "VARCHAR(1000)", "NULL"),
    ("is_calibrated",               "BOOLEAN",       "0"),
    ("calibration_method",          "VARCHAR(50)",   "NULL"),
    ("calibration_uncertainty_pct", "FLOAT",         "NULL"),
]

for col, typ, default in to_add:
    if col not in existing:
        sql = f"ALTER TABLE inspection_images ADD COLUMN {col} {typ} DEFAULT {default}"
        print(f"  + Adding: {col}")
        cur.execute(sql)
    else:
        print(f"  ✓ Exists: {col}")

conn.commit()
conn.close()
print("Migration complete.")
