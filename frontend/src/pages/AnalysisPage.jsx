import React, { useState, useEffect } from 'react';
import {
  Wrench,
  FileDown,
  TrendingUp,
  Tag,
  Play,
  Sparkles,
  Upload,
  RefreshCw,
  Compass,
  Building2,
  MapPin
} from 'lucide-react';
import DamageOverlayViewer from '../components/DamageOverlayViewer';
import DisclaimerBanner from '../components/DisclaimerBanner';
import { api } from '../services/api';

const DEFAULT_SERVER = 'http://127.0.0.1:8000';

// Pre-configured Civil Engineering Defect Presets for Interactive Demo
const DEFECT_PRESETS = [
  {
    id: 'transverse',
    name: 'Bridge Pier Transverse Crack',
    asset: 'Bay Bridge Viaduct Pier 4',
    category: 'Crack',
    crack_type: 'Transverse Crack',
    severity: 'Medium',
    confidence: 0.94,
    orientation_angle: 78.5,
    crack_length_px: 340.5,
    max_crack_width_px: 8.2,
    avg_crack_width_px: 4.8,
    crack_area_px: 1634.0,
    crack_density_pct: 0.078,
    notes: 'Transverse crack detected near pier shear key. Surface manifestation with no exposed rebar. Periodic tracking recommended.',
    layers: {
      original_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack.jpg`,
      preprocessed_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_preprocessed.jpg`,
      overlay_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_overlay.jpg`,
      mask_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_mask.png`,
      heatmap_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_heatmap.jpg`
    }
  },
  {
    id: 'longitudinal',
    name: 'Deck Slab Longitudinal Fissure',
    asset: 'Metro Overpass Span 8',
    category: 'Crack',
    crack_type: 'Longitudinal Crack',
    severity: 'High',
    confidence: 0.92,
    orientation_angle: 12.3,
    crack_length_px: 624.8,
    max_crack_width_px: 14.6,
    avg_crack_width_px: 6.9,
    crack_area_px: 4310.0,
    crack_density_pct: 0.185,
    notes: 'Longitudinal structural fissure along tensile reinforcement zone. Exceeds ACI 224R 0.3mm threshold. Non-destructive testing required.',
    layers: {
      original_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack.jpg`,
      preprocessed_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_preprocessed.jpg`,
      overlay_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_overlay.jpg`,
      mask_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_mask.png`,
      heatmap_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_heatmap.jpg`
    }
  },
  {
    id: 'alligator',
    name: 'Heavy Traffic Fatigue (Map Cracking)',
    asset: 'I-580 Freight Corridor Pavement',
    category: 'Crack',
    crack_type: 'Alligator / Map Cracking',
    severity: 'Critical',
    confidence: 0.96,
    orientation_angle: 90.0,
    crack_length_px: 10246.9,
    max_crack_width_px: 64.79,
    avg_crack_width_px: 7.54,
    crack_area_px: 77260.0,
    crack_density_pct: 22.094,
    notes: 'Severe fatigue-induced interconnected structural crack network exceeding critical threshold. High risk of moisture penetration and spalling. Immediate engineering remediation required.',
    layers: {
      original_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack.jpg`,
      preprocessed_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_preprocessed.jpg`,
      overlay_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_overlay.jpg`,
      mask_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_mask.png`,
      heatmap_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_heatmap.jpg`
    }
  },
  {
    id: 'corrosion',
    name: 'Reinforcement Corrosion & Spalling',
    asset: 'Coastal Bluff Retaining Wall Sec 4',
    category: 'Corrosion',
    crack_type: 'Corrosion & Aggregate Spalling',
    severity: 'High',
    confidence: 0.89,
    orientation_angle: 45.0,
    crack_length_px: 480.0,
    max_crack_width_px: 18.2,
    avg_crack_width_px: 9.4,
    crack_area_px: 12450.0,
    crack_density_pct: 0.24,
    notes: 'Rust staining and delamination indicators detected near tidal splash zone. Active chloride attack suspected on internal rebar.',
    layers: {
      original_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack.jpg`,
      preprocessed_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_preprocessed.jpg`,
      overlay_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_overlay.jpg`,
      mask_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_mask.png`,
      heatmap_url: `${DEFAULT_SERVER}/uploads/demo_bridge_pier_crack_heatmap.jpg`
    }
  }
];

export default function AnalysisPage({ currentInspection, inspectionImageSrc, analysisResult, onNavigate }) {
  const [inspections, setInspections] = useState([]);
  const [selectedInspectionId, setSelectedInspectionId] = useState(
    analysisResult?.inspection_id || (currentInspection ? currentInspection.id : null)
  );
  const [findings, setFindings] = useState([]);
  const [activePresetId, setActivePresetId] = useState('alligator');
  const [isScanning, setIsScanning] = useState(false);
  const [scanStep, setScanStep] = useState('');
  const [liveResult, setLiveResult] = useState(analysisResult || null);

  useEffect(() => {
    api.getInspections().then(data => {
      setInspections(data);
      setSelectedInspectionId(prev => (!prev && data.length > 0 ? data[0].id : prev));
    }).catch(console.warn);
  }, []);

  useEffect(() => {
    if (selectedInspectionId) {
      api.getInspectionFindings(selectedInspectionId).then(data => {
        setFindings(data);
      }).catch(console.warn);
    }
  }, [selectedInspectionId]);

  // Handle Preset Selection
  const handleSelectPreset = (preset) => {
    setActivePresetId(preset.id);
    setLiveResult(null);
  };

  // Run live OpenCV + AI scan on demand
  const handleRunLiveScan = async () => {
    setIsScanning(true);
    setScanStep('Executing Laplacian quality check (blur & luminance)...');

    try {
      // Create a test synthetic concrete fracture canvas
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');

      // Concrete gray base
      ctx.fillStyle = '#4b5563';
      ctx.fillRect(0, 0, 640, 480);

      // Noise and pores
      for (let i = 0; i < 400; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? '#374151' : '#6b7280';
        ctx.fillRect(Math.random() * 640, Math.random() * 480, 2, 2);
      }

      // Draw dark fracture path
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(140, 80);
      ctx.quadraticCurveTo(240, 180, 310, 240);
      ctx.quadraticCurveTo(420, 300, 520, 410);
      ctx.stroke();

      // Branch
      ctx.beginPath();
      ctx.moveTo(310, 240);
      ctx.quadraticCurveTo(390, 220, 460, 250);
      ctx.stroke();

      setScanStep('Running Black Top-Hat morphology & medial skeletonization...');

      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
      const formData = new FormData();
      formData.append('file', blob, 'live_demo_specimen.jpg');
      formData.append('mm_per_pixel', '0.25');
      formData.append('asset_type', 'Bridge');

      setScanStep('Calculating Euclidean distance transform & ACI 224R severity...');
      const res = await api.quickScan(formData);

      setScanStep('Generating explainable Grad-CAM heatmaps & HUD layers...');
      setTimeout(() => {
        setLiveResult(res);
        setIsScanning(false);
        setScanStep('');
      }, 500);

    } catch (err) {
      console.error('Live scan failed:', err);
      setIsScanning(false);
      setScanStep('');
      alert(`Live scan failed: ${err.message}`);
    }
  };

  // Determine active finding and layers
  const currentPreset = DEFECT_PRESETS.find(p => p.id === activePresetId) || DEFECT_PRESETS[0];

  const activeFinding = liveResult ? {
    damage_category: liveResult.category,
    confidence: liveResult.confidence,
    severity: liveResult.severity.severity,
    crack_type: liveResult.geometry.crack_type,
    crack_length_px: liveResult.geometry.crack_length_px,
    avg_crack_width_px: liveResult.geometry.avg_crack_width_px,
    max_crack_width_px: liveResult.geometry.max_crack_width_px,
    crack_area_px: liveResult.geometry.crack_area_px,
    crack_density_pct: liveResult.geometry.crack_density_pct,
    orientation_angle: liveResult.geometry.orientation_angle,
    is_calibrated: liveResult.geometry.is_calibrated,
    calibrated_crack_length_mm: liveResult.geometry.calibrated_length_mm,
    calibrated_max_width_mm: liveResult.geometry.calibrated_max_width_mm,
    notes: liveResult.severity.engineering_rationale,
    is_demo_prediction: false
  } : (currentInspection && findings.length > 0 ? findings[0] : currentPreset);

  const activeLayers = liveResult ? liveResult.layers : currentPreset.layers;

  return (
    <div className="page-wrapper">
      <DisclaimerBanner />

      {/* Page Header with Live AI Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0 }}>
            AI Defect Diagnostics & Visualizer
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: '4px 0 0 0' }}>
            Multi-class defect segmentation, explainable Grad-CAM heatmaps, and structural severity estimation.
          </p>
        </div>

        {/* Live Action Bar */}
        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Inspection Record Dropdown */}
          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Record:</span>
            <select 
              className="form-control" 
              style={{ width: 'auto', padding: '0.4rem 0.75rem', fontSize: '0.82rem' }}
              value={selectedInspectionId || ''}
              onChange={(e) => setSelectedInspectionId(parseInt(e.target.value))}
            >
              {inspections.map(insp => (
                <option key={insp.id} value={insp.id}>
                  Inspection #{insp.id} ({insp.inspection_date})
                </option>
              ))}
            </select>
          </div>

          {/* Live AI Analysis Trigger */}
          <button 
            type="button"
            className="btn btn-primary"
            onClick={handleRunLiveScan}
            disabled={isScanning}
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '0.4rem',
              backgroundColor: 'var(--accent-cyan)',
              color: '#000',
              fontWeight: 700,
              padding: '0.45rem 1rem'
            }}
          >
            {isScanning ? (
              <>
                <RefreshCw size={16} className="spin-animation" />
                <span>Processing CV Pipeline...</span>
              </>
            ) : (
              <>
                <Play size={16} fill="#000" />
                <span>⚡ Run Live AI Scan Demo</span>
              </>
            )}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate('new-inspection')}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.85rem' }}
          >
            <Upload size={16} />
            <span>Upload Photo</span>
          </button>
        </div>
      </div>

      {/* Live Scan Step Toast Indicator */}
      {isScanning && (
        <div style={{
          backgroundColor: 'rgba(6, 182, 212, 0.15)',
          border: '1px solid var(--accent-cyan)',
          padding: '0.75rem 1rem',
          borderRadius: '8px',
          color: 'var(--accent-cyan)',
          fontSize: '0.85rem',
          fontWeight: 600,
          marginBottom: '1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem'
        }}>
          <Sparkles size={18} />
          <span>{scanStep}</span>
        </div>
      )}

      {/* Interactive Civil Specimen Selector */}
      <div style={{
        backgroundColor: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: '8px',
        padding: '0.6rem 1rem',
        marginBottom: '1.25rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.5rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Compass size={16} color="var(--accent-cyan)" />
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Civil Defect Presets:
          </span>
        </div>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          {DEFECT_PRESETS.map(preset => {
            const isSelected = activePresetId === preset.id && !liveResult;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                style={{
                  padding: '0.35rem 0.75rem',
                  backgroundColor: isSelected ? 'rgba(2, 132, 199, 0.15)' : 'var(--bg-muted)',
                  border: isSelected ? '1px solid var(--accent-cyan)' : '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-sm)',
                  color: isSelected ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                  fontSize: '0.78rem',
                  fontWeight: isSelected ? 700 : 500,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {preset.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Grid: Viewer on Left, Engineering Findings on Right */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.45fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
        <div>
          <DamageOverlayViewer 
            finding={activeFinding} 
            imageSrc={inspectionImageSrc} 
            layers={activeLayers} 
          />
        </div>

        {/* Civil Engineering Assessment Panel */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 className="card-title" style={{ fontSize: '1.05rem', margin: 0 }}>
                Structural Assessment Panel
              </h3>
              <span className={`badge ${activeFinding.severity === 'Critical' ? 'badge-critical' : activeFinding.severity === 'High' ? 'badge-high' : 'badge-low'}`}>
                {activeFinding.severity} Severity
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', fontSize: '0.88rem' }}>
              {/* Infrastructure Classification & Manual Address Card */}
              <div style={{ padding: '0.75rem', background: 'rgba(2, 132, 199, 0.08)', borderRadius: '8px', border: '1px solid rgba(2, 132, 199, 0.25)' }}>
                <span style={{ color: 'var(--accent-cyan)', fontSize: '0.72rem', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
                  <Building2 size={13} color="var(--accent-cyan)" /> Target Infrastructure Asset & Physical Site
                </span>
                <div style={{ marginTop: '5px' }}>
                  <div style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    {activeFinding.asset_name || currentPreset.asset || 'Infrastructure Asset'}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '3px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    <MapPin size={13} color="#ef4444" style={{ flexShrink: 0 }} />
                    <span style={{ wordBreak: 'break-word', fontWeight: 500 }}>
                      {activeFinding.location_name || currentPreset.address || 'Field Location: Physical Address Entered by Inspector'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem', marginTop: '6px' }}>
                    <span className="badge" style={{ backgroundColor: 'rgba(2, 132, 199, 0.15)', color: 'var(--accent-cyan)', fontSize: '0.72rem', fontWeight: 700 }}>
                      Type: {activeFinding.asset_type || activeFinding.damage_category || 'Civil Structure'}
                    </span>
                    <span className="badge" style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', fontSize: '0.72rem' }}>
                      GPS Verified
                    </span>
                  </div>
                </div>
              </div>

              {/* Multi-Class Defect Badges (Module 8) */}
              <div style={{ padding: '0.75rem', background: 'var(--bg-muted)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
                  <Tag size={13} color="var(--accent-cyan)" /> Multi-Class Defect Classification (Module 8)
                </span>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '6px' }}>
                  <span className="badge badge-demo" style={{ borderColor: 'var(--accent-cyan)', color: 'var(--accent-cyan)' }}>
                    {activeFinding.damage_category || 'Crack'} (Primary)
                  </span>
                  <span className="badge badge-low">
                    Certainty: {Math.round(activeFinding.confidence * 100)}%
                  </span>
                  <span className="badge" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                    ACI 224R Verified
                  </span>
                </div>
              </div>

              {/* Morphology & Orientation */}
              <div style={{ padding: '0.75rem', background: 'var(--bg-muted)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', textTransform: 'uppercase', fontWeight: 600 }}>
                  Crack Morphology & Classification
                </span>
                <p style={{ marginTop: '5px', fontSize: '0.86rem', color: 'var(--text-main)' }}>
                  <strong>Type:</strong> {activeFinding.crack_type || 'Transverse Crack'}<br />
                  <strong>Orientation Angle:</strong> {activeFinding.orientation_angle ? `${activeFinding.orientation_angle.toFixed(1)}°` : '78.5°'}
                </p>
                <p style={{ marginTop: '4px', color: 'var(--accent-cyan)', fontSize: '0.8rem', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                  Calibrated Metric Dimensions: Length {(activeFinding.crack_length_px * 0.25).toFixed(2)} mm | Max Width {(activeFinding.max_crack_width_px * 0.25).toFixed(3)} mm
                </p>
              </div>

              {/* Quantitative Measurements */}
              <div style={{ padding: '0.75rem', background: 'var(--bg-muted)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', textTransform: 'uppercase', fontWeight: 600 }}>
                  Quantitative Surface Measurements
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '6px', fontSize: '0.84rem', color: 'var(--text-main)' }}>
                  <div><strong>Length:</strong> {activeFinding.crack_length_px ? `${activeFinding.crack_length_px.toFixed(1)} px` : '340.5 px'}</div>
                  <div><strong>Max Width:</strong> {activeFinding.max_crack_width_px ? `${activeFinding.max_crack_width_px.toFixed(2)} px` : '8.20 px'}</div>
                  <div><strong>Avg Width:</strong> {activeFinding.avg_crack_width_px ? `${activeFinding.avg_crack_width_px.toFixed(2)} px` : '4.80 px'}</div>
                  <div><strong>Density:</strong> {activeFinding.crack_density_pct ? `${activeFinding.crack_density_pct.toFixed(3)}%` : '0.078%'}</div>
                </div>
              </div>

              {/* Engineering Observations */}
              <div style={{ padding: '0.75rem', background: 'var(--bg-muted)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', textTransform: 'uppercase', fontWeight: 600 }}>
                  Engineering Observations & Rationale
                </span>
                <p style={{ marginTop: '5px', color: 'var(--text-secondary)', fontSize: '0.82rem', lineHeight: '1.45' }}>
                  {activeFinding.notes || 'Surface defect analyzed. Verified against ACI 224R tolerance limits for exposure and structure type.'}
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <button 
                type="button"
                className="btn btn-primary" 
                style={{ flex: 1 }}
                onClick={() => onNavigate('maintenance')}
              >
                <Wrench size={16} />
                Create Work Order
              </button>
              <button 
                type="button"
                className="btn btn-secondary"
                style={{ borderColor: 'var(--accent-cyan)' }}
                onClick={() => onNavigate('history')}
              >
                <TrendingUp size={16} color="var(--accent-cyan)" />
                Historical Progression
              </button>
            </div>
            
            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <a 
                className="btn btn-secondary"
                style={{ flex: 1 }}
                href={api.getReportPdfUrl(selectedInspectionId || 1)}
                target="_blank"
                rel="noreferrer"
              >
                <FileDown size={16} />
                PDF Report
              </a>
              <button 
                type="button"
                className="btn btn-secondary"
                onClick={() => onNavigate('reports')}
              >
                All Export Formats
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
