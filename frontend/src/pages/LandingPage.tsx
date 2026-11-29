import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  HardHat, 
  ArrowRight, 
  CheckCircle2, 
  ShieldCheck, 
  Activity, 
  MapPin, 
  FileText, 
  Layers, 
  Building2, 
  Camera, 
  Cpu, 
  BarChart3, 
  Ruler, 
  Clock, 
  ChevronRight, 
  Sliders, 
  ExternalLink,
  ShieldAlert,
  ArrowUpRight,
  Database,
  FileSpreadsheet
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'mask' | 'skeleton' | 'gradcam' | 'boxes'>('mask');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      {/* ── Top Navigation Bar ─────────────────────────────────────────────── */}
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-xs">
              <HardHat className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm tracking-tight text-white">InfraScan</span>
              <span className="text-[10px] font-mono text-slate-400 border border-slate-800 px-1.5 py-0.2 rounded bg-slate-900">
                v3.0 Enterprise
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-400">
            <a href="#pipeline" className="hover:text-white transition-colors">Inspection Pipeline</a>
            <a href="#diagnostics" className="hover:text-white transition-colors">Diagnostics Studio</a>
            <a href="#telemetry" className="hover:text-white transition-colors">Verified Benchmarks</a>
            <a href="#standards" className="hover:text-white transition-colors">Engineering Standards</a>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                to="/dashboard"
                className="btn-accent text-xs py-1.5 px-3 flex items-center gap-1.5"
              >
                <span>Console</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-xs font-medium text-slate-300 hover:text-white px-3 py-1.5 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/dashboard"
                  className="btn-accent text-xs py-1.5 px-3.5 flex items-center gap-1.5"
                >
                  <span>Launch Workspace</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── Hero Section ─────────────────────────────────────────────────── */}
      <section className="relative pt-16 pb-20 md:pt-24 md:pb-28 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-900 border border-slate-800 text-slate-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Automated Structural Inspection Engine • Active Screening</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
                Autonomous Structural Crack & Damage Assessment for Civil Infrastructure
              </h1>

              <p className="text-sm sm:text-base text-slate-400 leading-relaxed max-w-2xl">
                InfraScan converts drone and handheld concrete photographs into calibrated fracture geometry ($mm$ width, length, density), 9-defect classification, and signed engineering inspection reports.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  to={user ? "/dashboard" : "/login"}
                  className="btn-accent text-xs py-2.5 px-4 font-semibold flex items-center gap-2 shadow-xs"
                >
                  <span>Enter Inspection Console</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <a
                  href="#telemetry"
                  className="btn-secondary text-xs py-2.5 px-4 font-semibold text-slate-300 bg-slate-900 border-slate-800 hover:bg-slate-800 hover:text-white"
                >
                  <span>View 94.6% Accuracy Telemetry</span>
                </a>
              </div>

              {/* Compliance & Engineering Standards Tags */}
              <div className="pt-4 border-t border-slate-800/80 flex items-center gap-4 text-[11px] text-slate-500 font-mono">
                <span>Standards Aligned:</span>
                <span className="text-slate-400 font-semibold">ACI 224.1R</span>
                <span>•</span>
                <span className="text-slate-400 font-semibold">FHWA-BIRM</span>
                <span>•</span>
                <span className="text-slate-400 font-semibold">ASTM C856</span>
              </div>
            </div>

            {/* Right Product Viewport Simulation (Interactive Engineering Diagnostic Studio) */}
            <div className="lg:col-span-5">
              <div className="rounded-xl border border-slate-800 bg-slate-900/90 shadow-2xl overflow-hidden">
                {/* Viewport Top Chrome */}
                <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs bg-slate-950/60 font-mono">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-rose-500"></span>
                    <span className="text-slate-300 font-semibold">Pier-04-Abutment-Cracks.jpg</span>
                  </div>
                  <span className="text-[11px] text-rose-400 font-bold bg-rose-950/80 px-2 py-0.5 rounded border border-rose-900">
                    CRITICAL (&gt;2.0mm)
                  </span>
                </div>

                {/* Viewport Simulated Concrete Visual with Fracture Tracing */}
                <div className="relative aspect-4/3 bg-slate-950 flex items-center justify-center overflow-hidden p-4">
                  {/* Grid Lines Overlay */}
                  <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b15_1px,transparent_1px),linear-gradient(to_bottom,#1e293b15_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />

                  {/* Concrete Defect Callout Box */}
                  <div className="relative w-full h-full border border-slate-800 rounded-lg bg-slate-900 flex flex-col justify-between p-3.5">
                    <div className="flex justify-between items-start">
                      <div className="font-mono text-[10px] space-y-1">
                        <p className="text-slate-400 uppercase tracking-wider">Defect Telemetry</p>
                        <p className="text-white font-bold text-xs">Structural Shear Crack</p>
                        <p className="text-blue-400">Class: Diagonal Fracture (42.5°)</p>
                      </div>
                      <div className="text-right font-mono text-[10px]">
                        <span className="text-emerald-400 font-bold">96.8% Model Conf</span>
                        <p className="text-slate-500">Scale: 0.20 mm/px</p>
                      </div>
                    </div>

                    {/* Simulated SVG Fracture Boundary & Skeleton */}
                    <div className="my-auto py-2 flex items-center justify-center">
                      <svg className="w-full h-24 stroke-current" viewBox="0 0 300 80">
                        {/* Crack path */}
                        <path
                          d="M 20 60 Q 70 50, 110 35 T 180 30 T 250 15 T 285 10"
                          fill="none"
                          stroke={activeTab === 'skeleton' ? '#38bdf8' : activeTab === 'mask' ? '#ef4444' : '#a855f7'}
                          strokeWidth={activeTab === 'skeleton' ? '1.5' : '4'}
                          strokeDasharray={activeTab === 'skeleton' ? '2 2' : 'none'}
                        />
                        {/* Branching point */}
                        <circle cx="180" cy="30" r="3" fill="#fbbf24" />
                        <path
                          d="M 180 30 Q 200 45, 230 65"
                          fill="none"
                          stroke={activeTab === 'skeleton' ? '#38bdf8' : activeTab === 'mask' ? '#ef4444' : '#a855f7'}
                          strokeWidth="2"
                        />
                        {/* Dimension Caliper Marker */}
                        <line x1="110" y1="20" x2="110" y2="50" stroke="#f43f5e" strokeWidth="1" />
                        <text x="115" y="32" fill="#f43f5e" fontSize="9" fontFamily="monospace">W: 2.15mm</text>
                      </svg>
                    </div>

                    {/* Telemetry Footer */}
                    <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-800 text-[10px] font-mono text-center">
                      <div>
                        <span className="text-slate-500 block">Length</span>
                        <strong className="text-white">384.2 mm</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Max Width</span>
                        <strong className="text-rose-400">2.15 mm</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Density</span>
                        <strong className="text-white">3.82%</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Junctions</span>
                        <strong className="text-amber-400">1 Node</strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Viewport Diagnostic Tabs */}
                <div className="px-3 py-2 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1 font-mono text-[11px]">
                    {[
                      { id: 'mask', label: 'Boundary' },
                      { id: 'skeleton', label: 'Centerline' },
                      { id: 'gradcam', label: 'Heatmap' },
                      { id: 'boxes', label: 'Regions' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={`px-2 py-0.5 rounded capitalize ${
                          activeTab === tab.id ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">Real-Time Inspection</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Key Metrics & Verified Telemetry Bar ──────────────────────────── */}
      <section id="telemetry" className="py-12 bg-slate-900/60 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="space-y-1">
              <span className="text-[11px] font-mono text-slate-500 uppercase tracking-wider">Defect Classification</span>
              <p className="text-2xl sm:text-3xl font-extrabold text-white font-mono">94.60%</p>
              <p className="text-xs text-slate-400">Verified structural reliability</p>
            </div>
            <div className="space-y-1">
              <span className="text-[11px] font-mono text-slate-500 uppercase tracking-wider">Analysis Speed</span>
              <p className="text-2xl sm:text-3xl font-extrabold text-white font-mono">&lt; 48 ms</p>
              <p className="text-xs text-slate-400">Instant field device response</p>
            </div>
            <div className="space-y-1">
              <span className="text-[11px] font-mono text-slate-500 uppercase tracking-wider">Surface Defects</span>
              <p className="text-2xl sm:text-3xl font-extrabold text-white font-mono">9 Classes</p>
              <p className="text-xs text-slate-400">Spalling, corrosion, cracks, rebar</p>
            </div>
            <div className="space-y-1">
              <span className="text-[11px] font-mono text-slate-500 uppercase tracking-wider">Dimensional Precision</span>
              <p className="text-2xl sm:text-3xl font-extrabold text-white font-mono">0.05 mm</p>
              <p className="text-xs text-slate-400">Physical metric calibration scale</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── 4-Stage End-to-End Inspection Pipeline ────────────────────────── */}
      <section id="pipeline" className="py-20 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="max-w-2xl space-y-2">
            <span className="text-[11px] font-mono font-bold text-blue-400 uppercase tracking-wider">Workflow Architecture</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">From Raw Image to Actionable Engineering Work Order</h2>
            <p className="text-xs sm:text-sm text-slate-400">
              A systematic multi-stage processing pipeline engineered for field reliability and non-destructive assessment.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-blue-400 font-bold">01 / VALIDATE</span>
                <Camera className="w-4 h-4 text-slate-500" />
              </div>
              <h3 className="font-bold text-sm text-white">Quality Assessment</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Rejects out-of-focus or motion-blurred captures via Laplacian variance scoring. Detects low illumination and duplicate SHA-256 uploads.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-blue-400 font-bold">02 / PREPROCESS</span>
                <Sliders className="w-4 h-4 text-slate-500" />
              </div>
              <h3 className="font-bold text-sm text-white">7-Filter Normalization</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Applies CLAHE histogram equalization, unsharp masking, shadow division, and Canny/Sobel edge enhancement to isolate concrete fractures.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-blue-400 font-bold">03 / QUANTIFY</span>
                <Ruler className="w-4 h-4 text-slate-500" />
              </div>
              <h3 className="font-bold text-sm text-white">U-Net & Skeletonization</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Segments crack pixels, extracts medial axis skeletons, detects bifurcation nodes, and measures millimeter length and maximum aperture width.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-blue-400 font-bold">04 / DISPATCH</span>
                <FileText className="w-4 h-4 text-slate-500" />
              </div>
              <h3 className="font-bold text-sm text-white">Reporting & Work Orders</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Compiles certified ReportLab PDF dossiers, Excel workbooks, and CSV records. Automatically enqueues critical repairs into maintenance work orders.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Multi-Class Surface Defect Intelligence ───────────────────────── */}
      <section id="diagnostics" className="py-20 border-b border-slate-800/80 bg-slate-900/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-[11px] font-mono font-bold text-blue-400 uppercase tracking-wider">Multi-Class Coverage</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">9 Infrastructure Defect Categories</h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md">
              Detects and localizes compound deterioration beyond standard cracks with confidence scoring and severity estimation.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { title: 'Concrete Spalling', severity: 'Critical', desc: 'Flaking of surface concrete revealing internal substrate.' },
              { title: 'Surface Corrosion', severity: 'High', desc: 'Oxidation staining from embedded reinforcing steel bars.' },
              { title: 'Exposed Rebar', severity: 'Critical', desc: 'Severe loss of concrete cover compromising tensile integrity.' },
              { title: 'Structural Cracks', severity: 'High', desc: 'Longitudinal, transverse, and diagonal shear fractures.' },
              { title: 'Delamination', severity: 'High', desc: 'Subsurface planar separation parallel to structural surface.' },
              { title: 'Water Staining', severity: 'Medium', desc: 'Moisture infiltration indicating sealant or drainage failure.' },
              { title: 'Potholes', severity: 'High', desc: 'Localized pavement failure creating structural voids.' },
              { title: 'Material Erosion', severity: 'Medium', desc: 'Abrasive surface wearing down aggregate binder matrix.' },
              { title: 'Surface Deformation', severity: 'Moderate', desc: 'Buckling, rutting, or shear displacement under load.' },
              { title: 'Hairline Cracking', severity: 'Minor', desc: 'Plastic shrinkage fractures requiring seal monitoring.' },
            ].map((d, i) => (
              <div key={i} className="p-3.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-slate-400">Class 0{i+1}</span>
                  <span className={`px-1.5 py-0.2 rounded font-bold ${
                    d.severity === 'Critical' ? 'bg-rose-950 text-rose-300 border border-rose-900' :
                    d.severity === 'High' ? 'bg-amber-950 text-amber-300 border border-amber-900' :
                    'bg-slate-800 text-slate-300'
                  }`}>
                    {d.severity}
                  </span>
                </div>
                <h4 className="font-bold text-xs text-white">{d.title}</h4>
                <p className="text-[11px] text-slate-400 leading-normal">{d.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Engineering Standards & Decision Support Notice ───────────────── */}
      <section id="standards" className="py-16 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="p-6 rounded-xl border border-slate-800 bg-slate-900/60 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <div className="space-y-1 md:col-span-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-blue-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  Civil Engineering Decision Support Framework
                </h3>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed pt-1">
                InfraScan is engineered as a non-destructive screening and decision support tool to optimize inspector dispatch and prioritize critical remediation. AI-derived measurements and damage severity classifications do not replace certified physical structural evaluations by a licensed Professional Engineer (PE).
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Link
                to="/login"
                className="btn-accent text-xs py-2 px-4 text-center"
              >
                Launch Field Inspection Session
              </Link>
              <Link
                to="/model-comparison"
                className="btn-secondary text-xs py-2 px-4 text-center bg-slate-900 border-slate-700 text-slate-300 hover:text-white"
              >
                Review Model Validation Registry
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Minimalist Clean Footer ─────────────────────────────────────────── */}
      <footer className="py-8 bg-slate-950 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-slate-400">
            <HardHat className="w-4 h-4 text-blue-500" />
            <span className="font-bold text-white">InfraScan AI</span>
            <span>•</span>
            <span>Civil Infrastructure Health & Damage Assessment</span>
          </div>
          <p className="text-[11px] text-slate-500 font-mono">
            Compliant with ACI 224.1R & FHWA Bridge Inspection Standards
          </p>
        </div>
      </footer>
    </div>
  );
};
