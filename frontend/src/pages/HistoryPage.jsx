import React, { useState, useEffect } from 'react';
import { Search, Eye, GitCompare, TrendingUp, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';

export default function HistoryPage({ onInspectItem }) {
  const [inspections, setInspections] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedProgression, setSelectedProgression] = useState(null);
  const [loadingProgression, setLoadingProgression] = useState(false);

  useEffect(() => {
    api.getInspections().then(setInspections).catch(console.warn);
  }, []);

  const handleFetchProgression = async (inspectionId) => {
    setLoadingProgression(true);
    try {
      const data = await api.getProgression(inspectionId);
      setSelectedProgression(data);
    } catch (err) {
      console.error('Failed to load progression:', err);
    } finally {
      setLoadingProgression(false);
    }
  };

  const filtered = inspections.filter(item => {
    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    const matchesSearch = item.notes?.toLowerCase().includes(search.toLowerCase()) || 
                          item.weather_conditions?.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="page-wrapper">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>Historical Inspection Records</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Audit trail of completed field evaluations, environmental parameters, and structural condition ratings.
          </p>
        </div>

        {inspections.length > 0 && (
          <button 
            className="btn btn-primary"
            onClick={() => handleFetchProgression(inspections[0].id)}
          >
            <GitCompare size={18} />
            Analyze Latest Asset Progression
          </button>
        )}
      </div>

      {/* Module 15: Damage Progression & Growth Comparison */}
      {selectedProgression && (
        <div className="card" style={{ marginBottom: '2rem', border: '1px solid var(--accent-cyan)' }}>
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className="card-title">
              <TrendingUp size={20} color="var(--accent-cyan)" />
              Damage Progression & Growth Analysis (Module 15) — {selectedProgression.asset_name || 'Selected Asset'}
            </h3>
            <button 
              className="btn btn-secondary" 
              style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
              onClick={() => setSelectedProgression(null)}
            >
              Close
            </button>
          </div>

          {selectedProgression.has_prior_inspection ? (
            <div style={{ padding: '1rem' }}>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1.25rem' }}>
                <span className={`badge ${
                  selectedProgression.trend === 'CRITICAL_ACCELERATION' ? 'badge-critical' :
                  selectedProgression.trend === 'MODERATE_PROGRESSION' ? 'badge-high' : 'badge-low'
                }`} style={{ fontSize: '0.85rem', padding: '0.4rem 0.8rem' }}>
                  {selectedProgression.trend_label}
                </span>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  Time Interval: {selectedProgression.days_elapsed} days elapsed ({selectedProgression.prior_inspection_date} → {selectedProgression.current_inspection_date})
                </span>
              </div>

              {/* Metric Cards Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
                <div style={{ padding: '0.75rem', background: 'var(--bg-muted)', border: '1px solid var(--border-color)', borderRadius: '6px', borderLeft: '4px solid var(--accent-cyan)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Crack Length Delta</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                    {selectedProgression.metrics.delta_length_px > 0 ? `+${selectedProgression.metrics.delta_length_px}` : selectedProgression.metrics.delta_length_px} px
                  </div>
                  <div style={{ fontSize: '0.75rem', color: selectedProgression.metrics.length_growth_pct > 10 ? '#ef4444' : 'var(--text-secondary)' }}>
                    ({selectedProgression.metrics.length_growth_pct > 0 ? `+${selectedProgression.metrics.length_growth_pct}` : selectedProgression.metrics.length_growth_pct}% growth)
                  </div>
                </div>

                <div style={{ padding: '0.75rem', background: 'var(--bg-muted)', border: '1px solid var(--border-color)', borderRadius: '6px', borderLeft: '4px solid #f59e0b' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Max Width Dilation</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                    {selectedProgression.metrics.delta_max_width_px > 0 ? `+${selectedProgression.metrics.delta_max_width_px}` : selectedProgression.metrics.delta_max_width_px} px
                  </div>
                  <div style={{ fontSize: '0.75rem', color: selectedProgression.metrics.width_growth_pct > 10 ? '#ef4444' : 'var(--text-secondary)' }}>
                    ({selectedProgression.metrics.width_growth_pct > 0 ? `+${selectedProgression.metrics.width_growth_pct}` : selectedProgression.metrics.width_growth_pct}% growth)
                  </div>
                </div>

                <div style={{ padding: '0.75rem', background: 'var(--bg-muted)', border: '1px solid var(--border-color)', borderRadius: '6px', borderLeft: '4px solid #a855f7' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Defect Area Expansion</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                    {selectedProgression.metrics.delta_area_px > 0 ? `+${selectedProgression.metrics.delta_area_px}` : selectedProgression.metrics.delta_area_px} px²
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    ({selectedProgression.metrics.area_growth_pct > 0 ? `+${selectedProgression.metrics.area_growth_pct}` : selectedProgression.metrics.area_growth_pct}%)
                  </div>
                </div>

                <div style={{ padding: '0.75rem', background: 'var(--bg-muted)', border: '1px solid var(--border-color)', borderRadius: '6px', borderLeft: '4px solid var(--accent-emerald)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Growth Velocity</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                    {selectedProgression.metrics.growth_velocity_mm_per_month ? `${selectedProgression.metrics.growth_velocity_mm_per_month} mm/mo` : 'Calibrated on scale'}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Monthly rate
                  </div>
                </div>
              </div>

              <div style={{ padding: '0.75rem', background: 'rgba(0, 229, 255, 0.05)', borderRadius: '6px', border: '1px solid rgba(0, 229, 255, 0.2)' }}>
                <strong>Engineering Recommendation:</strong> {selectedProgression.recommended_action}
              </div>
            </div>
          ) : (
            <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              <CheckCircle2 size={32} color="var(--accent-emerald)" style={{ margin: '0 auto 0.5rem auto' }} />
              <p style={{ fontWeight: 600, color: 'var(--text-main)' }}>{selectedProgression.message}</p>
              <p style={{ fontSize: '0.8rem' }}>Condition Rating: {selectedProgression.current_inspection?.condition || 'Logged'}</p>
            </div>
          )}
        </div>
      )}

      {/* Filter and Search Bar */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
          <input 
            type="text" 
            className="form-control" 
            style={{ paddingLeft: '38px' }}
            placeholder="Search by notes or weather..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {['ALL', 'COMPLETED', 'IN_PROGRESS', 'SCHEDULED'].map(st => (
            <button
              key={st}
              className={`viewer-tab-btn ${statusFilter === st ? 'active' : ''}`}
              onClick={() => setStatusFilter(st)}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Inspections Table */}
      <div className="card">
        <div className="data-table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Inspection Date</th>
                <th>Status</th>
                <th>Weather Conditions</th>
                <th>Overall Condition</th>
                <th>Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length > 0 ? (
                filtered.map((insp) => (
                  <tr key={insp.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>#{insp.id}</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{insp.inspection_date}</td>
                    <td>
                      <span className={`badge ${insp.status === 'COMPLETED' ? 'badge-low' : 'badge-high'}`}>
                        {insp.status}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{insp.weather_conditions || 'Not recorded'}</td>
                    <td>
                      <span style={{ fontWeight: 600, color: 'var(--accent-cyan-light)' }}>
                        {insp.overall_condition_rating || 'Pending Review'}
                      </span>
                    </td>
                    <td style={{ maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>
                      {insp.notes || 'Routine assessment.'}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}
                          onClick={() => onInspectItem && onInspectItem(insp)}
                        >
                          <Eye size={14} /> View
                        </button>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', borderColor: 'var(--accent-cyan)' }}
                          title="Analyze defect progression against prior inspection"
                          disabled={loadingProgression}
                          onClick={() => handleFetchProgression(insp.id)}
                        >
                          <TrendingUp size={14} color="var(--accent-cyan)" /> {loadingProgression ? 'Loading...' : 'Progression'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                    No inspection records matching query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
