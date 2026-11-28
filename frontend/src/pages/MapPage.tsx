import React, { useEffect, useRef, useState } from 'react'
import { Navbar } from '../components/Navbar'
import client from '../api/client'

interface AssetFeature {
  type: 'Feature'
  geometry: { type: 'Point'; coordinates: [number, number] }
  properties: {
    asset_id: number
    name: string
    asset_type: string
    material_type: string
    importance_level: string
    address: string
    inspection_count: number
    max_severity_level: number
    max_severity_label: string
    latest_inspection_date: string | null
  }
}

const SEVERITY_COLORS = ['#27AE60', '#17A589', '#F0B429', '#E67E22', '#C0392B']
const SEVERITY_LABELS = ['No Damage', 'Minor', 'Moderate', 'Severe', 'Critical']

export const MapPage: React.FC = () => {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<any>(null)
  const [features, setFeatures] = useState<AssetFeature[]>([])
  const [loading, setLoading] = useState(true)
  const [filterSeverity, setFilterSeverity] = useState<number | null>(null)
  const [selected, setSelected] = useState<AssetFeature | null>(null)
  const [leafletLoaded, setLeafletLoaded] = useState(false)

  useEffect(() => {
    // Dynamically load Leaflet CSS and JS
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link')
      link.id = 'leaflet-css'
      link.rel = 'stylesheet'
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
      document.head.appendChild(link)
    }

    if (!(window as any).L) {
      const script = document.createElement('script')
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
      script.onload = () => setLeafletLoaded(true)
      document.head.appendChild(script)
    } else {
      setLeafletLoaded(true)
    }
  }, [])

  useEffect(() => {
    client.get('/dashboard/assets/geospatial')
      .then(res => setFeatures(res.data.features || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!leafletLoaded || !mapRef.current || mapInstanceRef.current) return

    const L = (window as any).L
    const map = L.map(mapRef.current, {
      center: [20.5937, 78.9629],  // Center on India
      zoom: 5,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map)

    mapInstanceRef.current = map
  }, [leafletLoaded])

  useEffect(() => {
    if (!leafletLoaded || !mapInstanceRef.current || features.length === 0) return

    const L = (window as any).L
    const map = mapInstanceRef.current

    // Clear existing markers
    map.eachLayer((layer: any) => {
      if (layer instanceof L.CircleMarker || layer instanceof L.Marker) {
        map.removeLayer(layer)
      }
    })

    const filtered = filterSeverity !== null
      ? features.filter(f => f.properties.max_severity_level === filterSeverity)
      : features

    filtered.forEach(feature => {
      const [lng, lat] = feature.geometry.coordinates
      const sev = feature.properties.max_severity_level
      const color = SEVERITY_COLORS[sev] || '#888'

      const marker = L.circleMarker([lat, lng], {
        radius: 10 + feature.properties.inspection_count * 2,
        fillColor: color,
        color: '#fff',
        weight: 2,
        opacity: 0.9,
        fillOpacity: 0.8,
      }).addTo(map)

      marker.bindPopup(`
        <div style="min-width:200px;font-family:sans-serif">
          <b style="font-size:14px">${feature.properties.name}</b><br/>
          <span style="color:#888;font-size:12px">${feature.properties.asset_type.replace(/_/g,' ')} · ${feature.properties.material_type}</span><br/>
          <hr style="margin:6px 0;border-color:#eee"/>
          <div style="font-size:12px">
            <b>Severity:</b> <span style="color:${color}">${feature.properties.max_severity_label}</span><br/>
            <b>Inspections:</b> ${feature.properties.inspection_count}<br/>
            ${feature.properties.latest_inspection_date ? `<b>Last Inspection:</b> ${feature.properties.latest_inspection_date}<br/>` : ''}
            ${feature.properties.address ? `<b>Address:</b> ${feature.properties.address}` : ''}
          </div>
          <a href="/assets/${feature.properties.asset_id}" style="color:#2D7DD2;font-size:12px">View Asset →</a>
        </div>
      `)

      marker.on('click', () => setSelected(feature))
    })

    // Fit bounds
    if (filtered.length > 0) {
      const bounds = L.latLngBounds(filtered.map(f => [f.geometry.coordinates[1], f.geometry.coordinates[0]]))
      map.fitBounds(bounds, { padding: [40, 40] })
    }
  }, [leafletLoaded, features, filterSeverity])

  return (
    <div className="min-h-screen bg-slate-900">
      <Navbar />
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Infrastructure Damage Map</h1>
            <p className="text-slate-400 text-sm">Geographic view of all infrastructure assets and damage severity</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-400">Filter:</span>
            <button
              onClick={() => setFilterSeverity(null)}
              className={`px-3 py-1 text-xs rounded-lg transition-colors ${filterSeverity === null ? 'bg-teal-600 text-white' : 'bg-slate-700 text-slate-300'}`}
            >All</button>
            {SEVERITY_LABELS.map((lbl, i) => (
              <button
                key={i}
                onClick={() => setFilterSeverity(filterSeverity === i ? null : i)}
                className={`px-3 py-1 text-xs rounded-lg transition-colors ${filterSeverity === i ? 'text-white' : 'bg-slate-700 text-slate-300'}`}
                style={filterSeverity === i ? { backgroundColor: SEVERITY_COLORS[i] } : {}}
              >{lbl}</button>
            ))}
          </div>
        </div>

        <div className="flex gap-4">
          {/* Map */}
          <div className="flex-1 relative">
            {loading && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-800 rounded-xl">
                <div className="text-slate-400">Loading map data…</div>
              </div>
            )}
            {!leafletLoaded && !loading && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-800 rounded-xl">
                <div className="text-slate-400">Loading Leaflet map library…</div>
              </div>
            )}
            <div ref={mapRef} className="h-[600px] rounded-xl border border-slate-700" />
          </div>

          {/* Legend + Asset details */}
          <div className="w-64 space-y-4">
            {/* Legend */}
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-slate-300 mb-3">Severity Legend</h3>
              <div className="space-y-2">
                {SEVERITY_LABELS.map((lbl, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full" style={{ backgroundColor: SEVERITY_COLORS[i] }} />
                    <span className="text-xs text-slate-400">{lbl}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-500 mt-3">Circle size ∝ inspection count</p>
            </div>

            {/* Stats */}
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-slate-300 mb-3">Summary</h3>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-xs text-slate-400">Total Assets</span>
                  <span className="text-xs text-white font-medium">{features.length}</span>
                </div>
                {SEVERITY_LABELS.map((lbl, i) => {
                  const count = features.filter(f => f.properties.max_severity_level === i).length
                  return count > 0 ? (
                    <div key={i} className="flex justify-between">
                      <span className="text-xs text-slate-400">{lbl}</span>
                      <span className="text-xs font-medium" style={{ color: SEVERITY_COLORS[i] }}>{count}</span>
                    </div>
                  ) : null
                })}
              </div>
            </div>

            {/* Selected asset details */}
            {selected && (
              <div className="bg-slate-800 border border-teal-700 rounded-xl p-4">
                <h3 className="text-sm font-semibold text-teal-400 mb-2">{selected.properties.name}</h3>
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Type</span>
                    <span className="text-slate-300 capitalize">{selected.properties.asset_type.replace(/_/g, ' ')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Severity</span>
                    <span style={{ color: SEVERITY_COLORS[selected.properties.max_severity_level] }}>
                      {selected.properties.max_severity_label}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Inspections</span>
                    <span className="text-slate-300">{selected.properties.inspection_count}</span>
                  </div>
                </div>
                <a href={`/assets/${selected.properties.asset_id}`}
                  className="mt-3 block text-center text-xs text-teal-400 hover:text-teal-300 py-1 border border-teal-700 rounded-lg">
                  View Asset →
                </a>
              </div>
            )}

            {features.length === 0 && !loading && (
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 text-center text-slate-400 text-sm">
                No assets with location data found.
                <br />
                <a href="/assets" className="text-teal-400 text-xs mt-1 block">Add assets →</a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
