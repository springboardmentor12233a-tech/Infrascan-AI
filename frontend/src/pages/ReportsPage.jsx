import React, { useState, useEffect } from 'react';
import { Download, Printer } from 'lucide-react';
import { api } from '../services/api';

export default function ReportsPage() {
  const [inspections, setInspections] = useState([]);
  const [selectedInspection, setSelectedInspection] = useState(null);
  const [fallbackDate] = useState(() => new Date().toISOString().split('T')[0]);

  useEffect(() => {
    api.getInspections().then(data => {
      setInspections(data);
      if (data.length > 0) {
        setSelectedInspection(data[0]);
      }
    }).catch(console.warn);
  }, []);

  const handleDownloadPDF = () => {
    if (!selectedInspection) return;
    window.open(api.getReportPdfUrl(selectedInspection.id), '_blank');
  };

  const handleDownloadExcel = () => {
    if (!selectedInspection) return;
    window.open(api.getReportExcelUrl(selectedInspection.id), '_blank');
  };

  const handleDownloadCSV = () => {
    if (!selectedInspection) return;
    window.open(api.getReportCsvUrl(selectedInspection.id), '_blank');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="page-wrapper">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>Civil Inspection Report Center</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Generate structured engineering certificates, export multi-format tabular datasets, or print audit logs.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-secondary" onClick={handleDownloadCSV}>
            <Download size={16} /> Export CSV
          </button>
          <button className="btn btn-secondary" onClick={handleDownloadExcel}>
            <Download size={16} /> Export Excel (.xlsx)
          </button>
          <button className="btn btn-primary" onClick={handleDownloadPDF}>
            <Download size={16} /> Download PDF Certificate
          </button>
          <button className="btn btn-secondary" onClick={handlePrint}>
            <Printer size={16} /> Print View
          </button>
        </div>
      </div>

      {/* Selector */}
      <div className="card" style={{ marginBottom: '1.5rem', padding: '1rem 1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Select Inspection Dossier:</span>
          <select 
            className="form-control" 
            style={{ width: 'auto', padding: '0.4rem 0.8rem' }}
            value={selectedInspection ? selectedInspection.id : ''}
            onChange={(e) => {
              const found = inspections.find(i => i.id === parseInt(e.target.value));
              setSelectedInspection(found);
            }}
          >
            {inspections.map(i => (
              <option key={i.id} value={i.id}>
                Inspection #{i.id} — Date: {i.inspection_date} ({i.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Formal Engineering Inspection Certificate Preview */}
      <div className="card" style={{
        background: '#ffffff',
        color: '#111827',
        padding: '3rem',
        borderRadius: '12px',
        maxWidth: '900px',
        margin: '0 auto',
        boxShadow: '0 20px 25px -5px rgba(0,0,0,0.5)',
        border: '2px solid #e5e7eb'
      }}>
        {/* Certificate Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #0284c7', paddingBottom: '1.25rem', marginBottom: '1.5rem' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
              INFRASCAN STRUCTURAL ASSESSMENT DOSSIER
            </h2>
            <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '2px' }}>
              Civil Infrastructure Computer Vision & Defect Localization System
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0284c7' }}>
              DOSSIER #{selectedInspection ? selectedInspection.id : '101'}
            </span>
            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
              Date: {selectedInspection?.inspection_date || fallbackDate}
            </div>
          </div>
        </div>

        {/* Target Asset Meta */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginBottom: '1.5rem', fontSize: '0.88rem' }}>
          <div style={{ padding: '0.85rem', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <strong style={{ display: 'block', color: '#334155', marginBottom: '4px' }}>Asset Classification</strong>
            <div>Name: Bay Bridge Western Approach Viaduct</div>
            <div>Code: BR-101-BAY | Type: Bridge</div>
            <div>Material: Prestressed Concrete</div>
          </div>

          <div style={{ padding: '0.85rem', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <strong style={{ display: 'block', color: '#334155', marginBottom: '4px' }}>Field Inspection Metadata</strong>
            <div>Inspector: Dr. Alan Torres, PE (Lead Structural)</div>
            <div>Ambient Weather: {selectedInspection?.weather_conditions || 'Dry, 19°C, Low Wind'}</div>
            <div>Evaluation Status: {selectedInspection?.status || 'COMPLETED'}</div>
          </div>
        </div>

        {/* AI Damage Findings Table */}
        <h4 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.65rem' }}>
          Visible Damage Findings & Quantitative AI Geometry
        </h4>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
          <thead>
            <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>
              <th style={{ padding: '8px' }}>Defect Class</th>
              <th style={{ padding: '8px' }}>Confidence</th>
              <th style={{ padding: '8px' }}>Assessed Severity</th>
              <th style={{ padding: '8px' }}>Crack Length</th>
              <th style={{ padding: '8px' }}>Max Width</th>
              <th style={{ padding: '8px' }}>Density</th>
            </tr>
          </thead>
          <tbody>
            <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
              <td style={{ padding: '10px 8px', fontWeight: 600 }}>Transverse Crack #1</td>
              <td style={{ padding: '10px 8px' }}>94%</td>
              <td style={{ padding: '10px 8px', color: '#d97706', fontWeight: 600 }}>Medium</td>
              <td style={{ padding: '10px 8px' }}>340.5 px</td>
              <td style={{ padding: '10px 8px' }}>8.2 px</td>
              <td style={{ padding: '10px 8px' }}>0.078%</td>
            </tr>
          </tbody>
        </table>

        {/* Engineering Observations */}
        <div style={{ marginBottom: '1.5rem', padding: '1rem', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
          <strong style={{ color: '#0f172a', fontSize: '0.9rem' }}>Qualified Civil Engineer Evaluation:</strong>
          <p style={{ fontSize: '0.82rem', color: '#475569', marginTop: '4px', lineHeight: '1.5' }}>
            {selectedInspection?.notes || 'Surface transverse crack located near pier bearing shelf. Visual indicators show stable crack lip without rebar corrosion staining. Recommended action: seal crack surface with low-viscosity epoxy and install 2D tell-tale gauge for quarterly monitoring.'}
          </p>
        </div>

        {/* Mandatory Civil Disclaimer Box */}
        <div style={{
          border: '1px solid #f59e0b',
          background: '#fffbeb',
          padding: '0.85rem 1rem',
          borderRadius: '6px',
          fontSize: '0.78rem',
          color: '#92400e',
          marginBottom: '2rem',
          lineHeight: '1.4'
        }}>
          <strong>MANDATORY CIVIL DISCLAIMER:</strong> This report provides automated preliminary screening of visible surface defects using computer vision and deep learning. Photographic AI assessments do not certify internal structural safety or load capacity. All decisions regarding structural rehabilitation or closure require comprehensive on-site engineering review.
        </div>

        {/* Signatures */}
        <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '1.5rem', borderTop: '1px dashed #cbd5e1' }}>
          <div>
            <div style={{ borderBottom: '1px solid #000', width: '200px', height: '30px' }}></div>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Certified Structural Inspector Signature</span>
          </div>
          <div>
            <div style={{ borderBottom: '1px solid #000', width: '200px', height: '30px' }}></div>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Professional Engineer (PE) Seal</span>
          </div>
        </div>
      </div>
    </div>
  );
}
