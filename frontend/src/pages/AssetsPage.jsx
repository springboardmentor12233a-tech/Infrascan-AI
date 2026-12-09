import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Plus, MapPin, LocateFixed } from 'lucide-react';
import LeafletMap from '../components/LeafletMap';
import { api } from '../services/api';

export default function AssetsPage({ onSelectAssetForInspection }) {
  const [assets, setAssets] = useState([]);
  const [filterType, setFilterType] = useState('ALL');
  const [focusedAsset, setFocusedAsset] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const mapSectionRef = useRef(null);

  // New asset form state (Default to India coordinates)
  const [newAsset, setNewAsset] = useState({
    asset_code: '',
    name: '',
    asset_type: 'Bridge',
    location_name: '',
    latitude: 13.0827,
    longitude: 80.2707,
    construction_year: 2015,
    material_type: 'Reinforced Concrete',
    department: 'National Highways & Infrastructure Division'
  });

  const loadAssets = useCallback(async () => {
    try {
      const type = filterType === 'ALL' ? null : filterType;
      const data = await api.getAssets(type);
      setAssets(data);
    } catch (err) {
      console.warn('Failed to load assets', err);
    }
  }, [filterType]);

  useEffect(() => {
    let cancelled = false;
    const type = filterType === 'ALL' ? null : filterType;
    api.getAssets(type)
      .then((data) => {
        if (!cancelled) setAssets(data);
      })
      .catch((err) => console.warn('Failed to load assets', err));
    return () => {
      cancelled = true;
    };
  }, [filterType]);

  async function handleCreateAsset(e) {
    e.preventDefault();
    try {
      await api.createAsset(newAsset);
      setShowAddModal(false);
      setNewAsset({
        asset_code: '',
        name: '',
        asset_type: 'Bridge',
        location_name: '',
        latitude: 13.0827,
        longitude: 80.2707,
        construction_year: 2015,
        material_type: 'Reinforced Concrete',
        department: 'National Highways & Infrastructure Division'
      });
      loadAssets();
    } catch (err) {
      alert(`Error creating asset: ${err.message}`);
    }
  }

  const assetTypes = ['ALL', 'Bridge', 'Concrete structure', 'Tunnel', 'Retaining wall', 'Road', 'Dam'];

  const handleLocateOnMap = (asset) => {
    setFocusedAsset(asset);
    if (mapSectionRef.current) {
      mapSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="page-wrapper">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>Civil Infrastructure Inventory</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Catalog of monitored structural assets with GPS coordinates, materials, and inspection frequencies.
          </p>
        </div>

        <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
          <Plus size={18} />
          Register Asset
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="viewer-tabs" style={{ marginBottom: '1.5rem' }}>
        {assetTypes.map((type) => (
          <button
            key={type}
            className={`viewer-tab-btn ${filterType === type ? 'active' : ''}`}
            onClick={() => setFilterType(type)}
          >
            {type === 'ALL' ? 'All Assets' : type}
          </button>
        ))}
      </div>

      {/* GIS Leaflet Map Container */}
      <div ref={mapSectionRef} className="card" style={{ marginBottom: '2rem', padding: '1.15rem' }}>
        <div className="card-header" style={{ marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h3 className="card-title">
              <MapPin size={20} color="var(--accent-cyan)" />
              Geospatial Defect & Asset Distribution
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
              Switch basemaps (Street, Satellite, Dark GIS, Terrain), filter by status, or jump to any monitored structure.
            </p>
          </div>
          <span className="badge badge-demo">Interactive Multi-Layer GIS</span>
        </div>
        <LeafletMap
          assets={assets}
          onSelectAsset={onSelectAssetForInspection}
          focusedAsset={focusedAsset}
          onFocusAssetChange={setFocusedAsset}
        />
      </div>

      {/* Asset Cards Grid */}
      <div className="grid-cols-2">
        {assets.map((asset) => {
          const isFocused = focusedAsset?.id === asset.id;
          return (
          <div
            key={asset.id}
            className="card"
            style={{
              borderColor: isFocused ? 'var(--accent-cyan)' : undefined,
              boxShadow: isFocused ? '0 0 0 2px rgba(2, 132, 199, 0.2)' : undefined,
              transition: 'border-color 0.2s ease, box-shadow 0.2s ease'
            }}
          >
            <div className="card-header">
              <div>
                <span className="badge badge-demo" style={{ marginBottom: '0.4rem' }}>
                  {asset.asset_code}
                </span>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  {asset.name}
                </h3>
              </div>
              <span className={`badge ${asset.status === 'OPERATIONAL' ? 'badge-low' : 'badge-high'}`}>
                {asset.status}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              <div><strong>Type:</strong> {asset.asset_type}</div>
              <div><strong>Material:</strong> {asset.material_type}</div>
              <div><strong>Location:</strong> {asset.location_name}</div>
              <div><strong>GPS Coordinates:</strong> {asset.latitude.toFixed(4)}, {asset.longitude.toFixed(4)}</div>
              <div><strong>Built:</strong> {asset.construction_year || 'Unknown'} (Every {asset.inspection_frequency_months} mos)</div>
            </div>

            <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button 
                className="btn btn-secondary" 
                style={{ fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                onClick={() => handleLocateOnMap(asset)}
              >
                <LocateFixed size={14} />
                Locate on Map
              </button>
              <button 
                className="btn btn-primary" 
                style={{ fontSize: '0.8rem', padding: '0.4rem 0.85rem' }}
                onClick={() => onSelectAssetForInspection && onSelectAssetForInspection(asset)}
              >
                Inspect Asset
              </button>
            </div>
          </div>
          );
        })}
      </div>

      {/* Register Asset Modal */}
      {showAddModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
        }}>
          <div className="card" style={{ maxWidth: '520px', width: '90%', padding: '2rem' }}>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '1rem', color: 'var(--text-main)' }}>
              Register Infrastructure Asset
            </h3>

            <form onSubmit={handleCreateAsset}>
              <div className="form-group">
                <label className="form-label">Asset Code</label>
                <input 
                  type="text" 
                  className="form-control" 
                  required 
                  placeholder="e.g. BR-2026-X" 
                  value={newAsset.asset_code}
                  onChange={(e) => setNewAsset({ ...newAsset, asset_code: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Asset Name</label>
                <input 
                  type="text" 
                  className="form-control" 
                  required 
                  placeholder="e.g. Harbor Approach Viaduct" 
                  value={newAsset.name}
                  onChange={(e) => setNewAsset({ ...newAsset, name: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Asset Type</label>
                  <select 
                    className="form-control"
                    value={newAsset.asset_type}
                    onChange={(e) => setNewAsset({ ...newAsset, asset_type: e.target.value })}
                  >
                    <option value="Bridge">Bridge</option>
                    <option value="Concrete structure">Concrete structure</option>
                    <option value="Tunnel">Tunnel</option>
                    <option value="Retaining wall">Retaining wall</option>
                    <option value="Road">Road</option>
                    <option value="Dam">Dam</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Material Type</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    required 
                    value={newAsset.material_type}
                    onChange={(e) => setNewAsset({ ...newAsset, material_type: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Location Description</label>
                <input 
                  type="text" 
                  className="form-control" 
                  required 
                  value={newAsset.location_name}
                  onChange={(e) => setNewAsset({ ...newAsset, location_name: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Latitude</label>
                  <input 
                    type="number" 
                    step="0.0001" 
                    className="form-control" 
                    required 
                    value={newAsset.latitude}
                    onChange={(e) => setNewAsset({ ...newAsset, latitude: parseFloat(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Longitude</label>
                  <input 
                    type="number" 
                    step="0.0001" 
                    className="form-control" 
                    required 
                    value={newAsset.longitude}
                    onChange={(e) => setNewAsset({ ...newAsset, longitude: parseFloat(e.target.value) })}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Asset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
