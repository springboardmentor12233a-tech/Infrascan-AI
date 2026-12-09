import React, { useState, useEffect } from 'react';
import { CheckCircle2, Play, BarChart3, Shield } from 'lucide-react';
import { api } from '../services/api';

export default function SettingsPage() {
  const [benchmarks, setBenchmarks] = useState([]);
  const [users, setUsers] = useState([]);
  const [platformInfo, setPlatformInfo] = useState(null);
  const [evalResult, setEvalResult] = useState(null);
  const [evaluating, setEvaluating] = useState(false);
  const [selectedModelConfusion, setSelectedModelConfusion] = useState(null);

  useEffect(() => {
    api.getInfo().then(setPlatformInfo).catch(console.warn);
    api.getBenchmarks().then(res => {
      setBenchmarks(res);
      if (res && res.length > 0) setSelectedModelConfusion(res[0]);
    }).catch(console.warn);
    api.getUsers().then(setUsers).catch(console.warn);
  }, []);

  const handleRunEvaluation = async () => {
    setEvaluating(true);
    try {
      const res = await api.evaluateModels();
      setEvalResult(res);
    } catch (err) {
      console.error('Evaluation failed:', err);
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="page-wrapper">
      <div style={{ marginBottom: '1.75rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>AI Model Registry & Diagnostics</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          Registered AI models, multi-model benchmark evaluation, supported defect classes, and RBAC accounts.
        </p>
      </div>

      {/* Module 11 & 13: Model Comparison & Training Evaluation Suite */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 className="card-title">
              <BarChart3 size={20} color="var(--accent-cyan)" />
              Multi-Model Benchmark & Architecture Comparison (Modules 11 & 13)
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
              Standardized civil infrastructure evaluation across CV, YOLO, U-Net, and Transformer architectures.
            </p>
          </div>
          <button 
            className="btn btn-primary"
            onClick={handleRunEvaluation}
            disabled={evaluating}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <Play size={16} />
            {evaluating ? 'Evaluating...' : 'Run Live Benchmark Pass'}
          </button>
        </div>

        {evalResult && (
          <div style={{ margin: '1rem', padding: '1rem', background: 'rgba(0, 229, 255, 0.08)', borderRadius: '8px', border: '1px solid rgba(0, 229, 255, 0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <span style={{ fontWeight: 700, color: 'var(--accent-cyan)' }}>Live Evaluation Results</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{evalResult.evaluation_timestamp}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', fontSize: '0.85rem' }}>
              <div><strong>Dataset:</strong> {evalResult.dataset_name}</div>
              <div><strong>Test Samples:</strong> {evalResult.total_test_samples}</div>
              <div><strong>Best F1 Model:</strong> {evalResult.best_f1_model}</div>
              <div><strong>Fastest CPU Engine:</strong> {evalResult.fastest_inference_model}</div>
            </div>
          </div>
        )}

        <div className="data-table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Model Name</th>
                <th>Architecture Type</th>
                <th>Framework</th>
                <th>F1-Score</th>
                <th>mAP@50</th>
                <th>Dice Coef</th>
                <th>IoU</th>
                <th>Latency</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {benchmarks.length > 0 ? (
                benchmarks.map(m => (
                  <tr 
                    key={m.id}
                    onClick={() => setSelectedModelConfusion(m)}
                    style={{ 
                      cursor: 'pointer',
                      background: selectedModelConfusion?.id === m.id ? 'rgba(0, 229, 255, 0.08)' : 'transparent'
                    }}
                  >
                    <td style={{ fontWeight: 600 }}>{m.name}</td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--accent-cyan-light)' }}>{m.type}</td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{m.framework}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{m.f1_score}%</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{m.map_50}%</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{m.dice_coef}%</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{m.iou}%</td>
                    <td style={{ fontFamily: 'var(--font-mono)', color: m.latency_ms < 200 ? 'var(--accent-emerald)' : 'var(--text-main)' }}>
                      {m.latency_ms} ms
                    </td>
                    <td>
                      <span className={`badge ${m.status.includes('ACTIVE') ? 'badge-low' : 'badge-demo'}`}>
                        {m.status.replace('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    Loading benchmark suite...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Selected Model Confusion Matrix */}
        {selectedModelConfusion?.confusion_matrix && (
          <div style={{ padding: '1rem', borderTop: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.15)' }}>
            <h4 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.75rem', color: 'var(--text-main)' }}>
              Confusion Matrix: <span style={{ color: 'var(--accent-cyan)' }}>{selectedModelConfusion.name}</span>
            </h4>
            <div style={{ display: 'inline-block', overflowX: 'auto' }}>
              <table style={{ borderCollapse: 'collapse', textAlign: 'center', fontSize: '0.8rem' }}>
                <thead>
                  <tr>
                    <th style={{ padding: '0.4rem 0.6rem', border: '1px solid rgba(255,255,255,0.1)' }}>True \ Pred</th>
                    {selectedModelConfusion.confusion_matrix.labels.map((lbl, idx) => (
                      <th key={idx} style={{ padding: '0.4rem 0.6rem', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--text-secondary)' }}>
                        {lbl}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {selectedModelConfusion.confusion_matrix.matrix.map((row, rIdx) => (
                    <tr key={rIdx}>
                      <td style={{ fontWeight: 600, padding: '0.4rem 0.6rem', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--text-secondary)' }}>
                        {selectedModelConfusion.confusion_matrix.labels[rIdx]}
                      </td>
                      {row.map((val, cIdx) => (
                        <td 
                          key={cIdx} 
                          style={{ 
                            padding: '0.4rem 0.6rem', 
                            border: '1px solid rgba(255,255,255,0.1)',
                            fontFamily: 'var(--font-mono)',
                            background: rIdx === cIdx ? 'rgba(16, 185, 129, 0.2)' : 'transparent',
                            color: rIdx === cIdx ? 'var(--accent-emerald)' : 'var(--text-muted)'
                          }}
                        >
                          {val}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Defect Categories Status Matrix & Diagnostics */}
      <div className="grid-cols-2" style={{ marginBottom: '2rem' }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <CheckCircle2 size={20} color="var(--accent-emerald)" />
              Multi-Class Defect Detection Support Matrix (Module 8)
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {platformInfo?.supported_damage_classes?.map((item, idx) => (
              <div 
                key={idx}
                style={{
                  padding: '0.75rem 1rem',
                  background: 'rgba(0,0,0,0.2)',
                  borderRadius: '6px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem', display: 'block' }}>{item.category}</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{item.status}</span>
                </div>
                <span className="badge badge-low">
                  Operational
                </span>
              </div>
            )) || (
              <p style={{ color: 'var(--text-muted)' }}>Loading defect matrix...</p>
            )}
          </div>
        </div>

        {/* Module 1: RBAC Accounts */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <Shield size={20} color="var(--accent-purple)" />
              Role-Based Access Control (RBAC) Accounts (Module 1)
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.85rem' }}>
            {users.length > 0 ? (
              users.slice(0, 5).map(u => (
                <div 
                  key={u.id}
                  style={{
                    padding: '0.6rem 0.8rem',
                    background: 'rgba(0,0,0,0.2)',
                    borderRadius: '6px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <strong style={{ display: 'block', color: 'var(--text-main)' }}>{u.full_name}</strong>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{u.email}</span>
                  </div>
                  <span className="badge badge-demo" style={{ fontSize: '0.75rem' }}>
                    {u.role}
                  </span>
                </div>
              ))
            ) : (
              <p style={{ color: 'var(--text-muted)' }}>Loading system accounts...</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
