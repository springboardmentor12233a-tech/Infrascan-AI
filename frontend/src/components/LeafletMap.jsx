import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Maximize2,
  Minimize2,
  Crosshair,
  Search,
  Layers,
  MousePointerClick,
  Lock,
  Unlock,
  MapPin
} from 'lucide-react';

// Status color & label palette
const STATUS_CONFIG = {
  OPERATIONAL: { label: 'Operational', color: '#10b981', pulse: false },
  UNDER_MAINTENANCE: { label: 'Maintenance', color: '#f59e0b', pulse: true },
  REQUIRES_INSPECTION: { label: 'Requires Insp.', color: '#ef4444', pulse: true },
  RESTRICTED: { label: 'Restricted', color: '#8b5cf6', pulse: false },
};

const getStatusConfig = (status) =>
  STATUS_CONFIG[status] || { label: status || 'Operational', color: '#10b981', pulse: false };

// Custom crisp GIS marker icon with optional pulse and active focus halo
const createCustomIcon = (status, isSelected = false, assetType = '') => {
  const { color, pulse } = getStatusConfig(status);
  const shortTag = assetType
    ? assetType.slice(0, 2).toUpperCase()
    : 'IN';

  const size = isSelected ? 34 : 26;
  const anchor = size / 2;

  return L.divIcon({
    className: 'custom-leaflet-pin',
    html: `
      <div style="position: relative; width: ${size}px; height: ${size}px; display: flex; align-items: center; justify-content: center;">
        ${pulse ? `<span class="gis-pin-pulse" style="
          position: absolute;
          top: 50%;
          left: 50%;
          width: ${size}px;
          height: ${size}px;
          border-radius: 50%;
          background-color: ${color};
          pointer-events: none;
        "></span>` : ''}
        ${isSelected ? `<span style="
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: ${size + 8}px;
          height: ${size + 8}px;
          border-radius: 50%;
          border: 2.5px solid #38bdf8;
          box-shadow: 0 0 14px rgba(56, 189, 248, 0.85);
          pointer-events: none;
        "></span>` : ''}
        <div style="
          position: relative;
          background-color: ${color};
          width: ${size - 4}px;
          height: ${size - 4}px;
          border-radius: 50%;
          border: 2.5px solid #ffffff;
          box-shadow: 0 3px 10px rgba(15, 23, 42, 0.45);
          display: flex;
          align-items: center;
          justify-content: center;
          color: #ffffff;
          font-size: ${isSelected ? '10px' : '8.5px'};
          font-weight: 800;
          letter-spacing: -0.03em;
          font-family: Inter, system-ui, sans-serif;
        ">${shortTag}</div>
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [anchor, anchor],
    popupAnchor: [0, -anchor],
  });
};

// Verified Map Tile Providers (No API Keys or Watermarks, English Labels)
const MAP_THEMES = {
  google_streets: {
    name: 'Google Roadmap (English)',
    short: 'Street Map',
    url: 'https://{s}.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}',
    attribution: '&copy; Google Maps',
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    maxZoom: 20,
  },
  google_hybrid: {
    name: 'Google Satellite Hybrid (English)',
    short: 'Satellite',
    url: 'https://{s}.google.com/vt/lyrs=y&hl=en&x={x}&y={y}&z={z}',
    attribution: '&copy; Google Maps Satellite',
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    maxZoom: 20,
  },
  esri_streets: {
    name: 'ESRI World Street (English)',
    short: 'ESRI GIS',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri World Street Map',
    subdomains: ['server'],
    maxZoom: 19,
  },
  esri_dark: {
    name: 'ESRI Dark Gray GIS',
    short: 'Dark GIS',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    overlayUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri Dark Gray Canvas',
    subdomains: ['server'],
    maxZoom: 16,
  },
  esri_topo: {
    name: 'ESRI Topographic Terrain',
    short: 'Terrain',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri Topographic',
    subdomains: ['server'],
    maxZoom: 19,
  },
  osm_standard: {
    name: 'OpenStreetMap Standard',
    short: 'OSM',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    subdomains: ['a', 'b', 'c'],
    maxZoom: 19,
  },
};

// Internal Leaflet controller for bounds, flyTo, scale bar, scroll lock, and resize
function MapController({
  assets,
  defaultCenter,
  defaultZoom,
  focusedAsset,
  fitTrigger,
  scrollEnabled,
  isExpanded,
  markerRefs,
}) {
  const map = useMap();

  // Add metric scale bar once
  useEffect(() => {
    const scaleControl = L.control.scale({ metric: true, imperial: false, position: 'bottomright' });
    scaleControl.addTo(map);
    return () => {
      scaleControl.remove();
    };
  }, [map]);

  // Toggle scroll wheel zoom cleanly
  useEffect(() => {
    if (scrollEnabled) {
      map.scrollWheelZoom.enable();
    } else {
      map.scrollWheelZoom.disable();
    }
  }, [map, scrollEnabled]);

  // Recalculate tile viewport when expanded/collapsed
  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize({ animate: true });
    }, 220);
    return () => clearTimeout(timer);
  }, [map, isExpanded]);

  // Fit bounds when asset list changes or user clicks "Fit All"
  useEffect(() => {
    if (focusedAsset && Number.isFinite(focusedAsset.latitude) && Number.isFinite(focusedAsset.longitude)) {
      return;
    }
    const validPoints = assets
      .filter((a) => Number.isFinite(a.latitude) && Number.isFinite(a.longitude) && a.latitude !== 0)
      .map((a) => [a.latitude, a.longitude]);

    if (validPoints.length === 1) {
      map.setView(validPoints[0], 11, { animate: true });
    } else if (validPoints.length > 1) {
      const bounds = L.latLngBounds(validPoints);
      map.fitBounds(bounds, { paddingTopLeft: [50, 50], paddingBottomRight: [240, 50], maxZoom: 10, animate: true });
    } else {
      map.setView(defaultCenter, defaultZoom);
    }
  }, [assets, fitTrigger, map, defaultCenter, defaultZoom, focusedAsset]);

  // Fly smoothly to focused asset and open its popup
  useEffect(() => {
    if (
      focusedAsset &&
      Number.isFinite(focusedAsset.latitude) &&
      Number.isFinite(focusedAsset.longitude)
    ) {
      map.flyTo([focusedAsset.latitude, focusedAsset.longitude], 12, {
        duration: 0.9,
      });
      const timer = setTimeout(() => {
        const marker = markerRefs.current[focusedAsset.id];
        if (marker) {
          marker.openPopup();
        }
      }, 450);
      return () => clearTimeout(timer);
    }
  }, [focusedAsset, map, markerRefs]);

  return null;
}

export default function LeafletMap({
  assets = [],
  onSelectAsset,
  focusedAsset = null,
  onFocusAssetChange = null,
}) {
  const [activeTheme, setActiveTheme] = useState('google_streets');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [internalFocus, setInternalFocus] = useState(null);
  const [scrollEnabled, setScrollEnabled] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [fitTrigger, setFitTrigger] = useState(0);
  const markerRefs = useRef({});

  // Geographic center of India
  const defaultCenter = useMemo(() => [20.5937, 78.9629], []);
  const defaultZoom = 5;

  const activeFocus = focusedAsset || internalFocus;

  const validAssets = useMemo(
    () =>
      assets.filter(
        (a) =>
          typeof a.latitude === 'number' &&
          typeof a.longitude === 'number' &&
          Number.isFinite(a.latitude) &&
          Number.isFinite(a.longitude)
      ),
    [assets]
  );

  // Status counts across all valid assets
  const statusCounts = useMemo(() => {
    const counts = {
      ALL: validAssets.length,
      OPERATIONAL: 0,
      REQUIRES_INSPECTION: 0,
      UNDER_MAINTENANCE: 0,
      RESTRICTED: 0,
    };
    validAssets.forEach((a) => {
      const key = a.status || 'OPERATIONAL';
      if (counts[key] !== undefined) counts[key] += 1;
    });
    return counts;
  }, [validAssets]);

  // Filtered assets by status & search text
  const visibleAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return validAssets.filter((a) => {
      const statusOk = statusFilter === 'ALL' || (a.status || 'OPERATIONAL') === statusFilter;
      const searchOk =
        !q ||
        (a.name && a.name.toLowerCase().includes(q)) ||
        (a.asset_code && a.asset_code.toLowerCase().includes(q)) ||
        (a.location_name && a.location_name.toLowerCase().includes(q)) ||
        (a.asset_type && a.asset_type.toLowerCase().includes(q));
      return statusOk && searchOk;
    });
  }, [validAssets, statusFilter, searchQuery]);

  const handleSelectFocus = (asset) => {
    setInternalFocus(asset);
    if (onFocusAssetChange) onFocusAssetChange(asset);
  };

  const handleFitAll = () => {
    setInternalFocus(null);
    if (onFocusAssetChange) onFocusAssetChange(null);
    setFitTrigger((n) => n + 1);
  };

  const currentTheme = MAP_THEMES[activeTheme] || MAP_THEMES.google_streets;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {/* Interactive Map Toolbar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.65rem',
          padding: '0.6rem 0.75rem',
          backgroundColor: 'var(--bg-muted)',
          border: '1px solid var(--border-color)',
          borderRadius: '10px',
        }}
      >
        {/* Left: Search & Quick-Jump Asset Selector */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem', flex: '1 1 320px' }}>
          <div style={{ position: 'relative', minWidth: '190px', flex: '1 1 190px', maxWidth: '270px' }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter map assets..."
              className="form-control"
              style={{
                paddingLeft: '30px',
                paddingTop: '0.38rem',
                paddingBottom: '0.38rem',
                fontSize: '0.8rem',
              }}
            />
          </div>

          <select
            aria-label="Quick fly to infrastructure asset"
            className="form-control"
            style={{
              width: 'auto',
              minWidth: '190px',
              maxWidth: '260px',
              paddingTop: '0.38rem',
              paddingBottom: '0.38rem',
              fontSize: '0.8rem',
            }}
            value={activeFocus?.id || ''}
            onChange={(e) => {
              const id = Number(e.target.value);
              const found = visibleAssets.find((a) => a.id === id);
              if (found) handleSelectFocus(found);
              else handleFitAll();
            }}
          >
            <option value="">Jump to Asset ({visibleAssets.length})...</option>
            {visibleAssets.map((a) => (
              <option key={a.id} value={a.id}>
                [{a.asset_code}] {a.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleFitAll}
            title="Reset map bounds to fit all filtered assets"
            style={{ padding: '0.38rem 0.65rem', fontSize: '0.78rem' }}
          >
            <Crosshair size={14} />
            Fit All
          </button>
        </div>

        {/* Right: Basemap Quick Pills + Scroll Lock + Expand */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginRight: '4px' }}>
            <Layers size={14} color="var(--accent-cyan)" />
            {Object.entries(MAP_THEMES).map(([key, theme]) => {
              const active = activeTheme === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTheme(key)}
                  style={{
                    padding: '0.3rem 0.55rem',
                    borderRadius: '6px',
                    fontSize: '0.73rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: active ? '1px solid var(--accent-cyan)' : '1px solid var(--border-color)',
                    backgroundColor: active ? 'var(--accent-cyan)' : 'var(--bg-card)',
                    color: active ? '#ffffff' : 'var(--text-secondary)',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {theme.short}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setScrollEnabled((prev) => !prev)}
            title={scrollEnabled ? 'Disable scroll-wheel zoom' : 'Enable scroll-wheel zoom'}
            style={{
              padding: '0.35rem 0.6rem',
              fontSize: '0.74rem',
              borderColor: scrollEnabled ? 'var(--accent-cyan)' : undefined,
              color: scrollEnabled ? 'var(--accent-cyan)' : undefined,
            }}
          >
            {scrollEnabled ? <Unlock size={13} /> : <Lock size={13} />}
            {scrollEnabled ? 'Wheel On' : 'Wheel Off'}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setIsExpanded((prev) => !prev)}
            title={isExpanded ? 'Collapse map height' : 'Expand map view'}
            style={{ padding: '0.35rem 0.6rem', fontSize: '0.74rem' }}
          >
            {isExpanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            {isExpanded ? 'Compact' : 'Expand'}
          </button>
        </div>
      </div>

      {/* Map Viewport */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: isExpanded ? '660px' : '480px',
          transition: 'height 0.22s ease',
        }}
      >
        {/* Top-Right Clickable Status Filter & GIS Legend */}
        <div
          style={{
            position: 'absolute',
            top: '12px',
            right: '12px',
            zIndex: 1000,
            backgroundColor: 'rgba(15, 23, 42, 0.90)',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            borderRadius: '10px',
            padding: '10px 12px',
            fontSize: '0.72rem',
            color: '#f8fafc',
            boxShadow: '0 8px 20px rgba(0, 0, 0, 0.30)',
            minWidth: '215px',
          }}
        >
          <div
            style={{
              fontWeight: 700,
              marginBottom: '8px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
              borderBottom: '1px solid rgba(255,255,255,0.12)',
              paddingBottom: '5px',
            }}
          >
            <span>GIS Asset Filter</span>
            <span style={{ color: '#38bdf8', fontFamily: 'var(--font-mono)' }}>
              {visibleAssets.length}/{validAssets.length} Shown
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              style={{
                gridColumn: '1 / -1',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '4px 8px',
                borderRadius: '6px',
                border: statusFilter === 'ALL' ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.1)',
                backgroundColor: statusFilter === 'ALL' ? 'rgba(56, 189, 248, 0.18)' : 'rgba(255,255,255,0.04)',
                color: '#f8fafc',
                fontSize: '0.7rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <span>All Assets</span>
              <span>{statusCounts.ALL}</span>
            </button>

            {Object.entries(STATUS_CONFIG).map(([statusKey, cfg]) => {
              const active = statusFilter === statusKey;
              return (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setStatusFilter(active ? 'ALL' : statusKey)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '4px',
                    padding: '4px 7px',
                    borderRadius: '6px',
                    border: active ? `1px solid ${cfg.color}` : '1px solid rgba(255,255,255,0.08)',
                    backgroundColor: active ? `${cfg.color}28` : 'rgba(255,255,255,0.03)',
                    color: '#f1f5f9',
                    fontSize: '0.68rem',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <span
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: cfg.color,
                        flexShrink: 0,
                      }}
                    />
                    <span>{cfg.label}</span>
                  </span>
                  <span style={{ opacity: 0.85, fontWeight: 700 }}>{statusCounts[statusKey] || 0}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom-Left Live Coordinate / Focus HUD */}
        <div
          style={{
            position: 'absolute',
            bottom: '12px',
            left: '12px',
            zIndex: 1000,
            backgroundColor: 'rgba(15, 23, 42, 0.88)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            borderRadius: '8px',
            padding: '6px 10px',
            fontSize: '0.71rem',
            color: '#e2e8f0',
            boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            maxWidth: 'calc(100% - 140px)',
          }}
        >
          <MapPin size={13} color="#38bdf8" style={{ flexShrink: 0 }} />
          {activeFocus ? (
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <strong>{activeFocus.asset_code}</strong> • {activeFocus.latitude.toFixed(4)}° N,{' '}
              {activeFocus.longitude.toFixed(4)}° E
            </span>
          ) : (
            <span>
              <MousePointerClick size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: '-1px' }} />
              Click any pin for structural dossier • Basemap: <strong>{currentTheme.short}</strong>
            </span>
          )}
        </div>

        <MapContainer
          center={defaultCenter}
          zoom={defaultZoom}
          scrollWheelZoom={scrollEnabled}
          style={{ height: '100%', width: '100%', borderRadius: '12px' }}
        >
          <MapController
            assets={visibleAssets}
            defaultCenter={defaultCenter}
            defaultZoom={defaultZoom}
            focusedAsset={activeFocus}
            fitTrigger={fitTrigger}
            scrollEnabled={scrollEnabled}
            isExpanded={isExpanded}
            markerRefs={markerRefs}
          />
          <TileLayer
            key={activeTheme}
            attribution={currentTheme.attribution}
            url={currentTheme.url}
            subdomains={currentTheme.subdomains}
            maxZoom={currentTheme.maxZoom}
          />
          {currentTheme.overlayUrl && (
            <TileLayer
              key={`${activeTheme}-overlay`}
              url={currentTheme.overlayUrl}
              subdomains={currentTheme.subdomains}
              maxZoom={currentTheme.maxZoom}
            />
          )}
          {visibleAssets.map((asset) => {
            const { color: statusColor, label: statusLabel } = getStatusConfig(asset.status);
            const isSelected = activeFocus?.id === asset.id;

            return (
              <Marker
                key={asset.id}
                position={[asset.latitude, asset.longitude]}
                icon={createCustomIcon(asset.status, isSelected, asset.asset_type)}
                ref={(ref) => {
                  if (ref) markerRefs.current[asset.id] = ref;
                }}
                eventHandlers={{
                  click: () => handleSelectFocus(asset),
                }}
              >
                <Tooltip direction="top" offset={[0, -10]} opacity={0.95}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                    <span style={{ color: statusColor }}>●</span> [{asset.asset_code}] {asset.name}
                  </div>
                </Tooltip>

                <Popup maxWidth={280}>
                  <div style={{ minWidth: '220px', color: '#0f172a', fontFamily: 'Inter, system-ui, sans-serif' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                      <span
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          color: '#0284c7',
                          backgroundColor: '#e0f2fe',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          fontFamily: 'JetBrains Mono, monospace',
                        }}
                      >
                        {asset.asset_code}
                      </span>
                      <span
                        style={{
                          padding: '2px 7px',
                          borderRadius: '999px',
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          backgroundColor: `${statusColor}20`,
                          color: statusColor,
                          border: `1px solid ${statusColor}50`,
                        }}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.94rem', fontWeight: 700, color: '#0f172a', lineHeight: 1.3, marginBottom: '6px' }}>
                      {asset.name}
                    </div>

                    <div style={{ fontSize: '0.76rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      <div><strong>Type:</strong> {asset.asset_type}</div>
                      <div><strong>Location:</strong> {asset.location_name}</div>
                      <div><strong>Material:</strong> {asset.material_type}</div>
                      <div>
                        <strong>Built:</strong> {asset.construction_year || 'N/A'} •{' '}
                        <strong>GPS:</strong> {asset.latitude.toFixed(4)}, {asset.longitude.toFixed(4)}
                      </div>
                    </div>

                    {onSelectAsset && (
                      <button
                        type="button"
                        onClick={() => onSelectAsset(asset)}
                        style={{
                          marginTop: '10px',
                          background: 'linear-gradient(135deg, #0284c7, #2563eb)',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '7px',
                          padding: '7px 10px',
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          width: '100%',
                          boxShadow: '0 2px 6px rgba(2, 132, 199, 0.35)',
                        }}
                      >
                        Inspect Structure / Upload Photo
                      </button>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}
