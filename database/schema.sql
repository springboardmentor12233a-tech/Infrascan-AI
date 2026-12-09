-- InfraScan PostgreSQL Relational DDL Schema
-- Civil Infrastructure Crack & Damage Assessment Platform

-- 1. Users & Role-Based Access
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('Administrator', 'Civil Engineer', 'Infrastructure Inspector', 'Maintenance Engineer', 'Infrastructure Manager')),
    department VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Infrastructure Assets
CREATE TABLE IF NOT EXISTS infrastructure_assets (
    id SERIAL PRIMARY KEY,
    asset_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(200) NOT NULL,
    asset_type VARCHAR(100) NOT NULL CHECK (asset_type IN ('Bridge', 'Building', 'Road', 'Tunnel', 'Dam', 'Concrete structure', 'Retaining wall', 'Sidewalk', 'Industrial structure')),
    location_name VARCHAR(255) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    construction_year INT,
    material_type VARCHAR(100) NOT NULL,
    department VARCHAR(150),
    inspection_frequency_months INT DEFAULT 6,
    status VARCHAR(50) DEFAULT 'OPERATIONAL',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. AI Models Registry
CREATE TABLE IF NOT EXISTS ai_models (
    id SERIAL PRIMARY KEY,
    model_name VARCHAR(150) NOT NULL,
    version VARCHAR(50) NOT NULL,
    model_type VARCHAR(100) NOT NULL,
    framework VARCHAR(100) DEFAULT 'OpenCV + DeepLearning Hybrid',
    supported_classes TEXT NOT NULL,
    accuracy_score DOUBLE PRECISION,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Inspections
CREATE TABLE IF NOT EXISTS inspections (
    id SERIAL PRIMARY KEY,
    asset_id INT NOT NULL REFERENCES infrastructure_assets(id) ON DELETE CASCADE,
    inspector_id INT REFERENCES users(id) ON DELETE SET NULL,
    inspection_date DATE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'REQUIRES_REVIEW')),
    weather_conditions VARCHAR(150),
    notes TEXT,
    overall_condition_rating VARCHAR(50) DEFAULT 'Pending Review',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Inspection Images
CREATE TABLE IF NOT EXISTS inspection_images (
    id SERIAL PRIMARY KEY,
    inspection_id INT NOT NULL REFERENCES inspections(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size INT NOT NULL,
    width INT,
    height INT,
    blur_score DOUBLE PRECISION,
    is_blurry BOOLEAN DEFAULT FALSE,
    brightness_score DOUBLE PRECISION,
    image_hash VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Damage Findings
CREATE TABLE IF NOT EXISTS damage_findings (
    id SERIAL PRIMARY KEY,
    inspection_image_id INT NOT NULL REFERENCES inspection_images(id) ON DELETE CASCADE,
    ai_model_id INT REFERENCES ai_models(id) ON DELETE SET NULL,
    damage_category VARCHAR(100) NOT NULL,
    confidence DOUBLE PRECISION NOT NULL,
    severity VARCHAR(50) NOT NULL CHECK (severity IN ('No Visible Damage', 'Low', 'Medium', 'High', 'Critical')),
    crack_type VARCHAR(100),
    crack_length_px DOUBLE PRECISION,
    avg_crack_width_px DOUBLE PRECISION,
    max_crack_width_px DOUBLE PRECISION,
    crack_area_px DOUBLE PRECISION,
    crack_density_pct DOUBLE PRECISION,
    orientation_angle DOUBLE PRECISION,
    is_calibrated BOOLEAN DEFAULT FALSE,
    calibrated_crack_length_mm DOUBLE PRECISION,
    calibrated_max_width_mm DOUBLE PRECISION,
    bounding_boxes_json TEXT,
    mask_path VARCHAR(500),
    overlay_path VARCHAR(500),
    heatmap_path VARCHAR(500),
    is_demo_prediction BOOLEAN DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Maintenance Tasks
CREATE TABLE IF NOT EXISTS maintenance_tasks (
    id SERIAL PRIMARY KEY,
    finding_id INT REFERENCES damage_findings(id) ON DELETE SET NULL,
    asset_id INT NOT NULL REFERENCES infrastructure_assets(id) ON DELETE CASCADE,
    assigned_to_id INT REFERENCES users(id) ON DELETE SET NULL,
    priority VARCHAR(50) NOT NULL CHECK (priority IN ('Routine Monitoring', 'Low Priority', 'Medium Priority', 'High Priority', 'Urgent Engineering Review')),
    title VARCHAR(200) NOT NULL,
    description TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'VERIFIED')),
    due_date DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP WITH TIME ZONE
);

-- 8. Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_id INT,
    details_json TEXT,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for high-throughput queries
CREATE INDEX IF NOT EXISTS idx_assets_code ON infrastructure_assets(asset_code);
CREATE INDEX IF NOT EXISTS idx_inspections_asset ON inspections(asset_id);
CREATE INDEX IF NOT EXISTS idx_inspections_date ON inspections(inspection_date);
CREATE INDEX IF NOT EXISTS idx_images_inspection ON inspection_images(inspection_id);
CREATE INDEX IF NOT EXISTS idx_findings_image ON damage_findings(inspection_image_id);
CREATE INDEX IF NOT EXISTS idx_tasks_asset ON maintenance_tasks(asset_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON maintenance_tasks(status);
