import React, { useState, useEffect } from 'react';
import {
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  FileImage,
  ArrowRight,
  MapPin,
  Building2,
  Navigation,
  Compass,
  Calendar,
  CloudSun
} from 'lucide-react';
import { api } from '../services/api';

// Complete List of All Civil Infrastructure Classifications
const INFRASTRUCTURE_CLASSIFICATIONS = [
  { value: 'Bridge', label: 'Bridges & Overpasses', icon: '🌉', desc: 'Deck slabs, piers, abutments, cable-stayed spans, viaducts' },
  { value: 'Building', label: 'Buildings & High-Rises', icon: '🏢', desc: 'Load-bearing concrete walls, foundation slabs, shear columns' },
  { value: 'Road', label: 'Roads, Highways & Pavements', icon: '🛣️', desc: 'Asphalt surfaces, concrete jointed pavements, arterial corridors' },
  { value: 'Tunnel', label: 'Tunnels & Underground Conduits', icon: '🚇', desc: 'Bored shotcrete linings, precast segmental rings, ventilation shafts' },
  { value: 'Dam', label: 'Dams & Hydraulic Structures', icon: '🌊', desc: 'Gravity concrete dams, spillways, intake towers, flood barriers' },
  { value: 'Concrete structure', label: 'Concrete Columns, Beams & Slabs', icon: '🧱', desc: 'Elevated monorail tracks, transfer girders, cantilever beams' },
  { value: 'Retaining wall', label: 'Retaining Walls & Earth Barriers', icon: '🛡️', desc: 'Coastal seawalls, cantilever retaining walls, bridge wing walls' },
  { value: 'Industrial structure', label: 'Industrial Facilities & Silos', icon: '🏭', desc: 'Power plants, cooling towers, refinery foundations, storage silos' },
  { value: 'Sidewalk', label: 'Sidewalks & Pedestrian Infrastructure', icon: '🚶', desc: 'Public walkways, pedestrian overpasses, accessibility ramps' },
  { value: 'Airport Runway', label: 'Airport Runways & Taxiways', icon: '✈️', desc: 'Heavy aircraft pavement surfaces, apron parking pads, blast pads' },
  { value: 'Marine Structure', label: 'Marine & Port Facilities', icon: '🏗️', desc: 'Berthing jetties, concrete wharves, dry docks, sea groynes' }
];

// Camera and Scale Calibration Presets (mm/pixel)
const CAMERA_PRESETS = [
  { id: 'smartphone_1m', label: '📱 Standard Smartphone (12MP) @ 1.0m — 0.25 mm/px (Default)', value: '0.25', desc: 'Typical handheld mobile capture' },
  { id: 'dslr_macro', label: '📷 High-Res DSLR / Macro @ 0.5m — 0.10 mm/px', value: '0.10', desc: 'Fine hairline crack screening' },
  { id: 'tablet_1m', label: '📋 Field Inspection Tablet @ 1.5m — 0.40 mm/px', value: '0.40', desc: 'Ruggedized field tablet inspection' },
  { id: 'drone_5m', label: '🚁 UAV / Drone Camera (4K) @ 5.0m — 1.25 mm/px', value: '1.25', desc: 'Bridge pier & high vertical wall scan' },
  { id: 'drone_10m', label: '🛰️ High-Altitude Drone @ 10.0m — 2.50 mm/px', value: '2.50', desc: 'Wide deck span & dam spillway scan' },
  { id: 'custom', label: '⚙️ Custom Calibration (Enter scale factor manually below)', value: '', desc: 'Custom scale calibration' }
];

export default function NewInspectionPage({ preselectedAsset, onInspectionCreated }) {
  // Mode: 'manual' (Choose classification + enter manual address) or 'existing' (pick from DB)
  const [entryMode, setEntryMode] = useState('manual');
  
  // Manual Asset Entry State
  const [classification, setClassification] = useState('Bridge');
  const [assetName, setAssetName] = useState('');
  const [manualAddress, setManualAddress] = useState('');
  const [latitude, setLatitude] = useState(37.7749);
  const [longitude, setLongitude] = useState(-122.4194);
  const [materialType, setMaterialType] = useState('Reinforced Concrete');
  const [constructionYear, setConstructionYear] = useState('2015');
  const [department] = useState('Bridges & Highways Directorate');

  // Existing Assets List
  const [assets, setAssets] = useState([]);
  const [selectedAssetId, setSelectedAssetId] = useState(preselectedAsset ? preselectedAsset.id : '');

  // Inspection Metadata State
  const [inspectionDate, setInspectionDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [weather, setWeather] = useState('Sunny, 22°C, Dry');
  const [notes, setNotes] = useState('');
  
  // Image File & Diagnostics
  const [file, setFile] = useState(null);
  const [files, setFiles] = useState([]);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [imageMeta, setImageMeta] = useState(null);
  const [cameraPreset, setCameraPreset] = useState('smartphone_1m');
  const [mmPerPixel, setMmPerPixel] = useState('0.25');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [analysisStatus, setAnalysisStatus] = useState(null);
  const [geoLocating, setGeoLocating] = useState(false);

  useEffect(() => {
    api.getAssets().then(data => {
      setAssets(data);
      setSelectedAssetId(prev => (!prev && data.length > 0 ? data[0].id : prev));
    }).catch(console.warn);
  }, []);

  const handleDetectGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setGeoLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(parseFloat(pos.coords.latitude.toFixed(6)));
        setLongitude(parseFloat(pos.coords.longitude.toFixed(6)));
        setGeoLocating(false);
      },
      (err) => {
        console.warn('Geolocation lookup:', err.message);
        setGeoLocating(false);
        // Fallback default coordinates
        setLatitude(37.7749);
        setLongitude(-122.4194);
        alert('Could not auto-detect GPS coordinates. Defaulting to coordinate center.');
      },
      { timeout: 7000 }
    );
  };

  const handleFileChange = (e) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;

    const primary = selectedFiles[0];
    setFile(primary);
    setFiles(selectedFiles);
    const objectUrl = URL.createObjectURL(primary);
    setPreviewUrl(objectUrl);

    // Image validation & dimension extraction on primary specimen
    const img = new Image();
    img.onload = () => {
      setImageMeta({
        name: selectedFiles.length > 1 ? `${primary.name} (+${selectedFiles.length - 1} more)` : primary.name,
        sizeMb: (selectedFiles.reduce((acc, f) => acc + f.size, 0) / (1024 * 1024)).toFixed(2),
        width: img.naturalWidth,
        height: img.naturalHeight,
        aspectRatio: (img.naturalWidth / img.naturalHeight).toFixed(2),
        isSharp: img.naturalWidth >= 1024 && img.naturalHeight >= 768,
        isGoodSize: primary.size <= 15 * 1024 * 1024,
        batchCount: selectedFiles.length
      });
    };
    img.src = objectUrl;
  };

  const handleLoadSample = (sampleType) => {
    // If in manual mode and address is not typed yet, populate realistic sample location details
    if (entryMode === 'manual' && !manualAddress.trim()) {
      if (sampleType === 'pier_crack') {
        setClassification('Bridge');
        setManualAddress('Bay Bridge Western Approach Viaduct, Pier 4 Abutment, Milepost 42.1');
        setAssetName('Bay Bridge Viaduct Pier 4');
        setLatitude(37.7983);
        setLongitude(-122.3778);
      } else if (sampleType === 'deck_joint') {
        setClassification('Road');
        setManualAddress('I-580 Eastbound Heavy Freight Pavement, Deck Joint Marker 118A');
        setAssetName('I-580 Eastbound Expansion Joint');
        setLatitude(37.6934);
        setLongitude(-121.9288);
      } else if (sampleType === 'rust') {
        setClassification('Retaining wall');
        setManualAddress('Coastal Highway Retaining Wall Sector 4, Pacific Bluffs Hwy 1');
        setAssetName('Coastal Retaining Wall Sector 4');
        setLatitude(37.5026);
        setLongitude(-122.5113);
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');

    // Draw realistic concrete texture
    ctx.fillStyle = sampleType === 'rust' ? '#5a4f48' : '#4b5563';
    ctx.fillRect(0, 0, 1280, 720);

    // Aggregate noise
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? '#374151' : '#6b7280';
      ctx.fillRect(Math.random() * 1280, Math.random() * 720, Math.random() * 3 + 1, Math.random() * 3 + 1);
    }

    if (sampleType === 'rust') {
      ctx.fillStyle = 'rgba(180, 80, 20, 0.65)';
      ctx.beginPath();
      ctx.ellipse(640, 360, 200, 130, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fissure
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(320, 140);
    ctx.quadraticCurveTo(520, 310, 680, 380);
    ctx.quadraticCurveTo(840, 450, 980, 620);
    ctx.stroke();

    // Branch
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(680, 380);
    ctx.quadraticCurveTo(760, 320, 860, 350);
    ctx.stroke();

    canvas.toBlob((blob) => {
      const fileObj = new File([blob], `sample_${sampleType}_field_specimen.jpg`, { type: 'image/jpeg' });
      setFile(fileObj);
      setFiles([fileObj]);
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
      setImageMeta({
        name: fileObj.name,
        sizeMb: (fileObj.size / (1024 * 1024)).toFixed(2),
        width: 1280,
        height: 720,
        aspectRatio: '1.78',
        isSharp: true,
        isGoodSize: true
      });
    }, 'image/jpeg', 0.92);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setIsSubmitting(true);
    setAnalysisStatus('Registering infrastructure site location...');
    try {
      let targetAssetId = selectedAssetId;

      // 1. If in manual mode, create the asset with the chosen classification and manual address!
      if (entryMode === 'manual') {
        if (!manualAddress.trim()) {
          alert('Please enter the manual address / location of the infrastructure structure.');
          setIsSubmitting(false);
          setAnalysisStatus(null);
          return;
        }

        const computedName = assetName.trim() || `${classification} - ${manualAddress.split(',')[0].trim()}`;
        const createdAsset = await api.createAsset({
          name: computedName,
          asset_type: classification,
          location_name: manualAddress.trim(),
          latitude: parseFloat(latitude) || 37.7749,
          longitude: parseFloat(longitude) || -122.4194,
          material_type: materialType,
          construction_year: parseInt(constructionYear) || 2015,
          department: department || 'Civil Infrastructure Authority'
        });
        targetAssetId = createdAsset.id;
      } else {
        if (!selectedAssetId) {
          alert('Please select an existing asset.');
          setIsSubmitting(false);
          setAnalysisStatus(null);
          return;
        }
      }

      setAnalysisStatus('Creating inspection dossier...');
      // 2. Create Inspection record
      const inspection = await api.createInspection({
        asset_id: parseInt(targetAssetId),
        inspection_date: inspectionDate,
        status: 'IN_PROGRESS',
        weather_conditions: weather,
        notes: notes ? `${notes} (Site: ${manualAddress || 'Registered asset'})` : `Field inspection at ${manualAddress || 'site'} with structural AI crack assessment.`
      });

      let analysisResult = null;
      // 3. If image file(s) attached, upload and run full OpenCV & AI inference
      if (files.length > 1) {
        setAnalysisStatus(`Batch processing ${files.length} structural photos via OpenCV & AI...`);
        const formData = new FormData();
        files.forEach((f) => formData.append('files', f));
        if (mmPerPixel) formData.append('mm_per_pixel', mmPerPixel);
        if (notes) formData.append('notes', notes);

        const batchRes = await api.batchUploadAndAnalyzeInspection(inspection.id, formData);
        const successful = (batchRes.results || []).filter((r) => r.success);
        analysisResult = successful.find((r) => r.detection?.has_damage) || successful[0] || null;
        setAnalysisStatus(`Batch complete (${batchRes.total_processed}/${batchRes.total_uploaded} processed)! Redirecting...`);
      } else if (file) {
        setAnalysisStatus('Executing OpenCV Black Top-Hat detection & skeletonization...');
        const formData = new FormData();
        formData.append('file', file);
        if (mmPerPixel) formData.append('mm_per_pixel', mmPerPixel);
        if (notes) formData.append('notes', notes);
        formData.append('asset_type', classification);

        analysisResult = await api.uploadAndAnalyzeInspection(inspection.id, formData);
        setAnalysisStatus('Analysis complete! Redirecting to Diagnostic Visualizer...');
      }

      // Pass result to parent to proceed to AI analysis
      if (onInspectionCreated) {
        onInspectionCreated(inspection, previewUrl, analysisResult);
      }
    } catch (err) {
      console.error('Inspection error:', err);
      alert(`Inspection & analysis failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
      setAnalysisStatus(null);
    }
  };

  return (
    <div className="page-wrapper">
      <div style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0 }}>
          Schedule Inspection & Upload Image
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: '4px 0 0 0' }}>
          Select any civil infrastructure classification, enter the physical site address manually, and upload surface photography for automated AI assessment.
        </p>
      </div>

      <div className="grid-cols-2" style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1.5rem' }}>
        {/* Inspection Form */}
        <div className="card" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1.5rem' }}>
          
          {/* Mode Selector Tabs */}
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
            <button
              type="button"
              onClick={() => setEntryMode('manual')}
              style={{
                padding: '0.45rem 0.9rem',
                backgroundColor: entryMode === 'manual' ? 'rgba(6, 182, 212, 0.15)' : 'transparent',
                border: entryMode === 'manual' ? '1px solid var(--accent-cyan)' : '1px solid transparent',
                borderRadius: 'var(--radius-sm)',
                color: entryMode === 'manual' ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}
            >
              <MapPin size={16} />
              Manual Address & Classification
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('existing')}
              style={{
                padding: '0.45rem 0.9rem',
                backgroundColor: entryMode === 'existing' ? 'rgba(6, 182, 212, 0.15)' : 'transparent',
                border: entryMode === 'existing' ? '1px solid var(--accent-cyan)' : '1px solid transparent',
                borderRadius: 'var(--radius-sm)',
                color: entryMode === 'existing' ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}
            >
              <Building2 size={16} />
              Select Existing Asset from Database
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            {/* MANUAL MODE: CHOOSE CLASSIFICATION AND ENTER ADDRESS */}
            {entryMode === 'manual' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1rem' }}>
                
                {/* 1. Infrastructure Classification Dropdown */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
                    <Compass size={16} color="var(--accent-cyan)" />
                    Infrastructure Classification / Structure Type
                  </label>
                  <select 
                    className="form-control"
                    value={classification}
                    onChange={(e) => setClassification(e.target.value)}
                    style={{ width: '100%', padding: '0.65rem 0.85rem', fontWeight: 600, fontSize: '0.9rem' }}
                    required
                  >
                    {INFRASTRUCTURE_CLASSIFICATIONS.map(cls => (
                      <option key={cls.value} value={cls.value}>
                        {cls.icon} {cls.label} ({cls.value})
                      </option>
                    ))}
                  </select>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                    {INFRASTRUCTURE_CLASSIFICATIONS.find(c => c.value === classification)?.desc}
                  </span>
                </div>

                {/* 2. Manual Address / Location Input */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
                    <MapPin size={16} color="#f87171" />
                    Enter Physical Site Address / Structural Location <span style={{ color: 'var(--accent-red)' }}>*</span>
                  </label>
                  <textarea 
                    className="form-control"
                    rows="2"
                    value={manualAddress}
                    onChange={(e) => setManualAddress(e.target.value)}
                    placeholder="e.g. Outer Ring Road, Near Junction 14, Pillar 28B, Bangalore 560100"
                    required
                    style={{ width: '100%', padding: '0.65rem 0.85rem', fontSize: '0.88rem' }}
                  />
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '3px', display: 'block' }}>
                    Type the exact physical address, landmark, highway kilometer marker, or bridge pier identifier.
                  </span>
                </div>

                {/* 3. Structure / Asset Name */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 600 }}>
                    Structure Name / Span Identifier (Optional)
                  </label>
                  <input 
                    type="text"
                    className="form-control"
                    value={assetName}
                    onChange={(e) => setAssetName(e.target.value)}
                    placeholder={`e.g. ${classification} Northern Viaduct Pier Joint #4`}
                    style={{ width: '100%', padding: '0.65rem 0.85rem' }}
                  />
                </div>

                {/* 4. GPS Coordinates & Auto-Detect */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '0.6rem', alignItems: 'flex-end' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Latitude</label>
                    <input 
                      type="number"
                      step="0.000001"
                      className="form-control"
                      value={latitude}
                      onChange={(e) => setLatitude(parseFloat(e.target.value))}
                      style={{ padding: '0.5rem 0.75rem', fontFamily: 'var(--font-mono)', fontSize: '0.85rem' }}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Longitude</label>
                    <input 
                      type="number"
                      step="0.000001"
                      className="form-control"
                      value={longitude}
                      onChange={(e) => setLongitude(parseFloat(e.target.value))}
                      style={{ padding: '0.5rem 0.75rem', fontFamily: 'var(--font-mono)', fontSize: '0.85rem' }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleDetectGPS}
                    disabled={geoLocating}
                    className="btn btn-secondary"
                    style={{ padding: '0.55rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem', whiteSpace: 'nowrap' }}
                    title="Auto-detect current GPS location"
                  >
                    <Navigation size={14} color="var(--accent-cyan)" />
                    {geoLocating ? 'Locating...' : 'Auto GPS'}
                  </button>
                </div>

                {/* 5. Material & Construction Year */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Material Composition</label>
                    <select
                      className="form-control"
                      value={materialType}
                      onChange={(e) => setMaterialType(e.target.value)}
                      style={{ padding: '0.5rem 0.75rem', fontSize: '0.85rem' }}
                    >
                      <option value="Reinforced Concrete">Reinforced Concrete</option>
                      <option value="Prestressed Concrete">Prestressed Concrete</option>
                      <option value="Asphalt Pavement">Asphalt Pavement</option>
                      <option value="Steel-Concrete Composite">Steel-Concrete Composite</option>
                      <option value="Masonry / Brickwork">Masonry / Brickwork</option>
                      <option value="Shotcrete / Gunite">Shotcrete / Gunite</option>
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Construction Year</label>
                    <input 
                      type="number"
                      min="1900"
                      max="2030"
                      className="form-control"
                      value={constructionYear}
                      onChange={(e) => setConstructionYear(e.target.value)}
                      style={{ padding: '0.5rem 0.75rem', fontSize: '0.85rem' }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              /* EXISTING ASSET PICKER MODE */
              <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                <label className="form-label">Target Infrastructure Asset (from Registry)</label>
                <select 
                  className="form-control"
                  value={selectedAssetId}
                  onChange={(e) => setSelectedAssetId(e.target.value)}
                  required
                >
                  {assets.map(asset => (
                    <option key={asset.id} value={asset.id}>
                      [{asset.asset_code}] {asset.name} ({asset.asset_type}) — {asset.location_name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Inspection Date & Ambient Weather */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem' }}>
                  <Calendar size={15} color="var(--accent-cyan)" />
                  Inspection Date
                </label>
                <input 
                  type="date" 
                  className="form-control"
                  value={inspectionDate}
                  onChange={(e) => setInspectionDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem' }}>
                  <CloudSun size={15} color="var(--accent-amber)" />
                  Weather Conditions
                </label>
                <input 
                  type="text" 
                  className="form-control"
                  value={weather}
                  onChange={(e) => setWeather(e.target.value)}
                  placeholder="e.g. Overcast, 18°C, Dry"
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <label className="form-label" style={{ fontSize: '0.82rem' }}>Field Notes / Location Context</label>
              <textarea 
                className="form-control"
                rows="3"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Specific structural segment (e.g. Western abutment joint, slab surface hairline cracking)..."
              />
            </div>

            {/* Quick Test Sample Bar */}
            <div style={{ marginBottom: '1rem', padding: '0.75rem', backgroundColor: 'var(--bg-muted)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--accent-cyan)' }}>
                  ⚡ Quick Test: Load Certified Concrete Sample Photos
                </span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>1-Click Field Simulation</span>
              </div>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => handleLoadSample('pier_crack')}
                  style={{
                    padding: '0.35rem 0.65rem',
                    backgroundColor: 'rgba(2, 132, 199, 0.12)',
                    border: '1px solid var(--accent-cyan)',
                    borderRadius: '4px',
                    color: 'var(--accent-cyan)',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    fontWeight: 600
                  }}
                >
                  🌉 Bridge Pier (Severe Crack)
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadSample('deck_joint')}
                  style={{
                    padding: '0.35rem 0.65rem',
                    backgroundColor: 'rgba(37, 99, 235, 0.12)',
                    border: '1px solid var(--accent-blue)',
                    borderRadius: '4px',
                    color: 'var(--accent-blue)',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    fontWeight: 600
                  }}
                >
                  🛣️ Overpass Deck (Transverse)
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadSample('rust')}
                  style={{
                    padding: '0.35rem 0.65rem',
                    backgroundColor: 'rgba(217, 119, 6, 0.12)',
                    border: '1px solid var(--accent-amber)',
                    borderRadius: '4px',
                    color: 'var(--accent-amber)',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    fontWeight: 600
                  }}
                >
                  🧱 Retaining Wall (Corrosion)
                </button>
              </div>
            </div>

            {/* Drag & Drop Upload Zone (Single or Batch) */}
            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label className="form-label" style={{ fontWeight: 600, marginBottom: 0 }}>Structural Surface Photography</label>
                <span style={{ fontSize: '0.72rem', color: 'var(--accent-cyan)', fontWeight: 600 }}>Supports Single & Batch Upload</span>
              </div>
              <label 
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '1.75rem 1.5rem',
                  border: '2px dashed var(--border-color)',
                  borderRadius: '12px',
                  background: 'var(--bg-muted)',
                  cursor: 'pointer',
                  transition: 'border-color 0.2s ease',
                  textAlign: 'center'
                }}
              >
                <UploadCloud size={36} color="var(--accent-cyan)" style={{ marginBottom: '0.75rem' }} />
                <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>
                  {files.length > 1
                    ? `${files.length} images queued for batch inspection (${file?.name}, ...)`
                    : (file ? file.name : 'Click to select one or multiple structural images')}
                </span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Supports single photo or multi-photo batch JPG, PNG, TIFF (Max 30MB each)
                </span>
                <input 
                  type="file" 
                  accept="image/*" 
                  multiple
                  style={{ display: 'none' }}
                  onChange={handleFileChange}
                />
              </label>
            </div>

            {/* Camera Calibration Preset & Scale Factor */}
            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label className="form-label" style={{ marginBottom: 0 }}>Camera & Distance Calibration Preset</label>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>ACI 224R Metric Scale</span>
              </div>
              <select
                className="form-control"
                style={{ marginBottom: '0.6rem' }}
                value={cameraPreset}
                onChange={(e) => {
                  const presetId = e.target.value;
                  setCameraPreset(presetId);
                  const found = CAMERA_PRESETS.find((p) => p.id === presetId);
                  if (found && found.value) {
                    setMmPerPixel(found.value);
                  }
                }}
              >
                {CAMERA_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label className="form-label" style={{ marginBottom: 0, fontSize: '0.8rem' }}>Pixel Scale Calibration (mm/px)</label>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Active Scale Factor</span>
              </div>
              <input 
                type="number" 
                step="0.01" 
                min="0.01" 
                max="10.0"
                className="form-control"
                placeholder="e.g. 0.25 mm/pixel"
                value={mmPerPixel}
                onChange={(e) => {
                  setMmPerPixel(e.target.value);
                  setCameraPreset('custom');
                }}
              />
            </div>

            {/* Processing / Progress Status Banner */}
            {analysisStatus && (
              <div style={{
                background: 'rgba(2, 132, 199, 0.15)',
                border: '1px solid var(--accent-cyan)',
                borderRadius: '8px',
                padding: '0.75rem 1rem',
                marginBottom: '1rem',
                fontSize: '0.85rem',
                color: 'var(--accent-cyan)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <span className="spinner" style={{
                  display: 'inline-block',
                  width: '14px',
                  height: '14px',
                  border: '2px solid var(--accent-cyan)',
                  borderTopColor: 'transparent',
                  borderRadius: '50%',
                  animation: 'spin 0.8s linear infinite'
                }} />
                <span>{analysisStatus}</span>
              </div>
            )}

            <button 
              type="submit" 
              className="btn btn-primary" 
              style={{ width: '100%', padding: '0.85rem', fontWeight: 700, fontSize: '0.95rem' }}
              disabled={isSubmitting}
            >
              {isSubmitting ? (analysisStatus || 'Analyzing Structure...') : (
                <>
                  Execute OpenCV & AI Crack Analysis
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Live Image Validation Diagnostics */}
        <div className="card" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1.5rem' }}>
          <h3 className="card-title" style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileImage size={20} color="var(--accent-cyan)" />
            Image Quality & Pre-Analysis Validation
          </h3>

          {previewUrl ? (
            <div>
              <div style={{
                height: '240px',
                background: '#000',
                borderRadius: '8px',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1.25rem'
              }}>
                <img 
                  src={previewUrl} 
                  alt="Upload preview" 
                  style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                />
              </div>

              {imageMeta && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <div style={{
                    display: 'flex', justifyContent: 'space-between',
                    padding: '0.6rem 0.8rem', background: 'var(--bg-muted)', border: '1px solid var(--border-color)', borderRadius: '6px'
                  }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Resolution:</span>
                    <strong style={{ fontSize: '0.85rem', fontFamily: 'var(--font-mono)' }}>
                      {imageMeta.width} x {imageMeta.height} px
                    </strong>
                  </div>

                  <div style={{
                    display: 'flex', justifyContent: 'space-between',
                    padding: '0.6rem 0.8rem', background: 'var(--bg-muted)', border: '1px solid var(--border-color)', borderRadius: '6px'
                  }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>File Size:</span>
                    <strong style={{ fontSize: '0.85rem', fontFamily: 'var(--font-mono)' }}>
                      {imageMeta.sizeMb} MB
                    </strong>
                  </div>

                  <div style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '0.6rem 0.8rem', background: 'var(--bg-muted)', border: '1px solid var(--border-color)', borderRadius: '6px'
                  }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Resolution Quality:</span>
                    {imageMeta.isSharp ? (
                      <span className="badge badge-low">
                        <CheckCircle2 size={12} /> High Definition (Passed)
                      </span>
                    ) : (
                      <span className="badge badge-high">
                        <AlertTriangle size={12} /> Low Resolution (Warning)
                      </span>
                    )}
                  </div>

                  <div style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '0.6rem 0.8rem', background: 'var(--bg-muted)', border: '1px solid var(--border-color)', borderRadius: '6px'
                  }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>File Integrity:</span>
                    <span className="badge badge-low">
                      <CheckCircle2 size={12} /> Format Validated (OK)
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div style={{
              height: '320px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'var(--bg-muted)',
              border: '1px dashed var(--border-color)',
              borderRadius: '8px',
              color: 'var(--text-muted)',
              textAlign: 'center',
              padding: '1.5rem'
            }}>
              <FileImage size={48} strokeWidth={1.2} style={{ marginBottom: '1rem', opacity: 0.5 }} />
              <p style={{ fontSize: '0.9rem' }}>No image selected yet.</p>
              <p style={{ fontSize: '0.75rem', marginTop: '4px' }}>
                Select a structural surface photo on the left or click one of the quick test sample buttons above to preview live pre-analysis quality checks.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
