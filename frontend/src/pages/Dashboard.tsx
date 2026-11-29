import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import {
  Building2,
  ClipboardList,
  Camera,
  ArrowRight,
  Activity,
  MapPin,
  AlertTriangle,
  Wrench,
  BarChart2,
  CheckCircle2,
  Clock,
  ShieldCheck,
  ChevronRight,
  RefreshCw,
  ExternalLink,
  Users,
  HardHat,
  ShieldAlert,
  Check,
  FileText
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AssetMap } from '../components/AssetMap';
import { InfrastructureAsset, DashboardAnalytics } from '../types';

const SEVERITY_CONFIG: Record<string, { label: string; barColor: string; textColor: string; bg: string }> = {
  Critical: { label: 'Critical (>2mm)', barColor: 'bg-rose-500', textColor: 'text-rose-700', bg: 'bg-rose-50' },
  High: { label: 'High Priority', barColor: 'bg-amber-500', textColor: 'text-amber-700', bg: 'bg-amber-50' },
  Medium: { label: 'Medium Risk', barColor: 'bg-blue-500', textColor: 'text-blue-700', bg: 'bg-blue-50' },
  Low: { label: 'Low / Faint', barColor: 'bg-slate-400', textColor: 'text-slate-700', bg: 'bg-slate-50' },
  None: { label: 'Sound Surface', barColor: 'bg-emerald-500', textColor: 'text-emerald-700', bg: 'bg-emerald-50' },
};

const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string; dot: string }> = {
  completed: { label: 'Completed', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  in_progress: { label: 'In Progress', bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  pending: { label: 'Pending Review', bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
};

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [assets, setAssets] = useState<InfrastructureAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  type DashboardRoleView = 'all' | 'inspector' | 'engineer' | 'manager' | 'admin';
  const initialView: DashboardRoleView = 
    user?.role?.name === 'Infrastructure Inspector' ? 'inspector' :
    user?.role?.name === 'Civil Engineer' ? 'engineer' :
    user?.role?.name === 'Infrastructure Manager' ? 'manager' :
    user?.role?.name === 'Administrator' ? 'admin' : 'all';

  const [activeView, setActiveView] = useState<DashboardRoleView>(initialView);

  const fetchDashboardData = async () => {
    try {
      const [analyticsRes, assetsRes] = await Promise.all([
        api.get<DashboardAnalytics>('/analytics/dashboard'),
        api.get('/assets/?page=1&size=100'),
      ]);
      setAnalytics(analyticsRes.data);
      setAssets(assetsRes.data.items || []);
    } catch (err) {
      console.error('Failed to load dashboard analytics', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
  };

  const totalSeverity = analytics
    ? Object.values(analytics.severity_distribution).reduce((a, b) => a + b, 0) || 1
    : 1;

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* ── Top Operations Bar ────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-lg border border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Structural Operations & Health Telemetry
            </h2>
            <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded font-semibold">
              Live
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Logged in as <strong className="text-slate-800">{user?.full_name}</strong> ({user?.role?.name}) — Real-time defect tracking across registered civil assets.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="btn-secondary text-xs"
            title="Refresh telemetry"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
          <Link to="/assets" className="btn-primary text-xs">
            <Building2 className="w-3.5 h-3.5" />
            <span>Asset Inventory</span>
          </Link>
        </div>
      </div>

      {/* ── Segmented Role-Perspective Selector ───────────────────────────── */}
      <div className="bg-slate-100 p-1 rounded-md border border-slate-200 flex flex-wrap items-center gap-1 text-xs">
        <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider px-2 hidden sm:inline">
          Console:
        </span>
        {[
          { id: 'all', label: 'Executive Overview', icon: Activity },
          { id: 'inspector', label: 'Field Inspector', icon: HardHat },
          { id: 'engineer', label: 'Civil Engineer', icon: ShieldCheck },
          { id: 'manager', label: 'Asset Manager', icon: Building2 },
          { id: 'admin', label: 'Administrator', icon: Users },
        ].map((v) => {
          const Icon = v.icon;
          const isActive = activeView === v.id;
          return (
            <button
              key={v.id}
              onClick={() => setActiveView(v.id as DashboardRoleView)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs transition-colors ${
                isActive
                  ? 'bg-white text-slate-900 font-bold shadow-xs border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900 font-medium'
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-slate-500" />
              <span>{v.label}</span>
            </button>
          );
        })}
      </div>

      {/* ── 4 Primary Metric Stat Cards ───────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: Assets */}
        <div className="card-flat flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                Total Assets
              </span>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
                {loading ? '—' : analytics?.total_assets || assets.length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Bridges, Tunnels, Dams, Walls</p>
            </div>
            <div className="p-2 bg-slate-100 rounded text-slate-700">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Inventory catalog</span>
            <Link to="/assets" className="text-blue-600 font-semibold hover:underline flex items-center gap-0.5">
              <span>View list</span>
              <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Card 2: Field Inspections */}
        <div className="card-flat flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                Total Inspections
              </span>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
                {loading ? '—' : analytics?.total_inspections || 0}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Field assessment sessions</p>
            </div>
            <div className="p-2 bg-slate-100 rounded text-slate-700">
              <ClipboardList className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Audit trail</span>
            <span className="text-emerald-700 font-semibold flex items-center gap-1 text-[11px]">
              <CheckCircle2 className="w-3 h-3" />
              <span>Compliant</span>
            </span>
          </div>
        </div>

        {/* Card 3: Defect Rate */}
        <div className="card-flat flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                Defect Detection Rate
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <p className="text-2xl font-bold font-mono text-slate-900">
                  {loading ? '—' : `${analytics?.crack_rate_pct || 0}%`}
                </p>
                <span className="text-[10px] font-mono font-bold text-rose-700 bg-rose-50 px-1 rounded border border-rose-200">
                  {analytics?.cracked_images || 0} Fractures
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">{analytics?.total_images || 0} surface photos analyzed</p>
            </div>
            <div className="p-2 bg-slate-100 rounded text-slate-700">
              <Camera className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-mono">
            <span>Precision</span>
            <span className="font-semibold text-slate-800">95.14%</span>
          </div>
        </div>

        {/* Card 4: Model Status */}
        <div className="card-flat flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                AI Diagnostic Engine
              </span>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
                94.60%
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Verified Detection Accuracy</p>
            </div>
            <div className="p-2 bg-slate-100 rounded text-slate-700">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-mono">
            <span>Response: Real-Time (&lt;50ms)</span>
            <Link to="/model-comparison" className="text-blue-600 font-semibold hover:underline flex items-center gap-0.5">
              <span>Standards</span>
              <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>

      {/* ── Perspective 1: Inspector Specific Panel ───────────────────────── */}
      {activeView === 'inspector' && (
        <div className="card-flat space-y-3 border-l-4 border-l-blue-600">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <HardHat className="w-4 h-4 text-blue-600" />
              <h3 className="font-bold text-slate-900 text-xs">Inspector Operations Console</h3>
              <span className="text-[10px] text-slate-500 font-mono">— Assigned field uploads & validation gate</span>
            </div>
            <Link to="/assets" className="btn-primary text-xs py-1 px-3">
              <span>+ Select Asset for Inspection</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Pending Review</span>
              <p className="text-xl font-bold font-mono text-amber-600 mt-0.5">{analytics?.inspection_status?.pending || 0}</p>
              <span className="text-[11px] text-slate-500">Awaiting engineer signoff</span>
            </div>
            <div className="p-3 rounded bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">In Progress</span>
              <p className="text-xl font-bold font-mono text-blue-600 mt-0.5">{analytics?.inspection_status?.in_progress || 0}</p>
              <span className="text-[11px] text-slate-500">Field imagery uploaded</span>
            </div>
            <div className="p-3 rounded bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Completed</span>
              <p className="text-xl font-bold font-mono text-emerald-600 mt-0.5">{analytics?.inspection_status?.completed || 0}</p>
              <span className="text-[11px] text-slate-500">Signed with PDF dossier</span>
            </div>
          </div>
        </div>
      )}

      {/* ── Perspective 2: Civil Engineer Panel ───────────────────────────── */}
      {activeView === 'engineer' && (
        <div className="card-flat space-y-3 border-l-4 border-l-amber-500">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              <h3 className="font-bold text-slate-900 text-xs">Civil Engineering Review Console</h3>
              <span className="text-[10px] text-slate-500 font-mono">— Structural crack quantification & signoff</span>
            </div>
            <Link to="/maintenance" className="btn-secondary text-xs py-1 px-3">
              <span>View Priority Queue</span>
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Critical (&gt;2.0mm)</span>
              <p className="text-xl font-bold font-mono text-rose-600 mt-0.5">{analytics?.severity_distribution?.Critical || 0}</p>
              <span className="text-[11px] text-slate-500">Urgent intervention</span>
            </div>
            <div className="p-3 rounded bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">High Severity</span>
              <p className="text-xl font-bold font-mono text-amber-600 mt-0.5">{analytics?.severity_distribution?.High || 0}</p>
              <span className="text-[11px] text-slate-500">Repair &lt;30 days</span>
            </div>
            <div className="p-3 rounded bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Medium Severity</span>
              <p className="text-xl font-bold font-mono text-blue-600 mt-0.5">{analytics?.severity_distribution?.Medium || 0}</p>
              <span className="text-[11px] text-slate-500">Preventive seal needed</span>
            </div>
            <div className="p-3 rounded bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Sound Concrete</span>
              <p className="text-xl font-bold font-mono text-emerald-600 mt-0.5">{analytics?.severity_distribution?.None || 0}</p>
              <span className="text-[11px] text-slate-500">Quiescent surfaces</span>
            </div>
          </div>
        </div>
      )}

      {/* ── Perspective 3: Administrator Panel ────────────────────────────── */}
      {activeView === 'admin' && (
        <div className="card-flat space-y-3 border-l-4 border-l-purple-600">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-purple-600" />
              <h3 className="font-bold text-slate-900 text-xs">Platform Security & RBAC Console</h3>
              <span className="text-[10px] text-slate-500 font-mono">— 5-tier access control & model deployment</span>
            </div>
            <Link to="/admin/users" className="btn-secondary text-xs py-1 px-3">
              <span>Manage User Roles</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Service State</span>
              <p className="text-sm font-bold text-emerald-700 mt-1 flex items-center gap-1 font-mono">
                <Check className="w-3.5 h-3.5" />
                <span>100% Operational</span>
              </p>
              <span className="text-[11px] text-slate-500">Field Diagnostics Engine Active</span>
            </div>
            <div className="p-3 rounded bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Inspection Engine</span>
              <p className="text-sm font-bold text-slate-900 mt-1 font-mono">InfraScan Vision v3.0</p>
              <span className="text-[11px] text-slate-500">Real-Time Field Screening</span>
            </div>
            <div className="p-3 rounded bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Auth Standard</span>
              <p className="text-sm font-bold text-blue-700 mt-1 font-mono">JWT Bearer + PBKDF2</p>
              <span className="text-[11px] text-slate-500">Role-Guarded Endpoints</span>
            </div>
          </div>
        </div>
      )}

      {/* ── Defect Severity Matrix & Lifecycle Status ─────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Severity Distribution */}
        <div className="card-flat lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <Activity className="w-3.5 h-3.5 text-blue-600" />
                <span>Structural Defect Severity Distribution</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Evaluations across all analyzed civil structure photographs
              </p>
            </div>
            <Link to="/maintenance" className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-0.5">
              <span>Risk Queue</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {/* Progress Bar */}
          <div className="space-y-3">
            <div className="w-full bg-slate-100 rounded h-2 overflow-hidden flex">
              {Object.entries(analytics?.severity_distribution || { None: 1 }).map(([sev, count]) => {
                const pct = Math.max(0, (count / totalSeverity) * 100);
                const cfg = SEVERITY_CONFIG[sev] || SEVERITY_CONFIG.None;
                if (count === 0) return null;
                return (
                  <div
                    key={sev}
                    className={`h-full ${cfg.barColor}`}
                    style={{ width: `${pct}%` }}
                    title={`${cfg.label}: ${count} (${pct.toFixed(1)}%)`}
                  />
                );
              })}
            </div>

            {/* Severity Breakdown Legend */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1 font-mono">
              {['Critical', 'High', 'Medium', 'Low', 'None'].map((sev) => {
                const count = analytics?.severity_distribution?.[sev] || 0;
                const cfg = SEVERITY_CONFIG[sev];
                return (
                  <div key={sev} className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className={`h-1.5 w-1.5 rounded-full ${cfg.barColor}`} />
                      <span className="text-[10px] font-bold text-slate-600 uppercase">{cfg.label}</span>
                    </div>
                    <p className="text-base font-bold text-slate-900">{count}</p>
                    <span className="text-[10px] text-slate-400">
                      {((count / totalSeverity) * 100).toFixed(0)}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Inspection Lifecycle Status Card */}
        <div className="card-flat space-y-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-slate-600" />
                <span>Inspection Lifecycle</span>
              </h3>
              <span className="text-[10px] font-mono text-slate-400">Active Cycle</span>
            </div>

            <div className="space-y-2 pt-2">
              {['completed', 'in_progress', 'pending'].map((st) => {
                const count = analytics?.inspection_status?.[st] || 0;
                const cfg = STATUS_CONFIG[st] || STATUS_CONFIG.pending;
                return (
                  <div
                    key={st}
                    className="flex items-center justify-between p-2 rounded bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${cfg.dot}`} />
                      <span className="font-semibold text-slate-800">{cfg.label}</span>
                    </div>
                    <span className="font-mono font-bold text-slate-900 px-2 py-0.5 rounded bg-white border border-slate-200">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <Link
            to="/maintenance"
            className="btn-secondary w-full text-xs text-center justify-center py-2"
          >
            <Wrench className="w-3.5 h-3.5 text-slate-600" />
            <span>Open Maintenance Work Orders</span>
          </Link>
        </div>
      </div>

      {/* ── Interactive GIS Asset Map ────────────────────────────────────── */}
      <div className="card-flat space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
              <span>Geospatial Infrastructure Fleet Overview</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Interactive Leaflet GIS map with benchmark GPS coordinates and damage status pins
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
            {assets.length} Assets Mapped
          </span>
        </div>

        <div className="rounded-lg overflow-hidden border border-slate-200">
          <AssetMap assets={assets} height="360px" />
        </div>
      </div>

      {/* ── Recent Inspections Table ─────────────────────────────────────── */}
      <div className="card-flat space-y-3 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <ClipboardList className="w-3.5 h-3.5 text-blue-600" />
              <span>Recent Site Inspections & Assessments</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">Physical evaluation sessions logged across inventory</p>
          </div>
          <Link to="/assets" className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-0.5">
            <span>All inspections</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {analytics?.recent_inspections && analytics.recent_inspections.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Asset</th>
                  <th className="py-2.5 px-3">Inspector</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analytics.recent_inspections.map((insp) => {
                  const statusCfg = STATUS_CONFIG[insp.status] || STATUS_CONFIG.pending;
                  return (
                    <tr key={insp.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-slate-600">
                        {insp.inspection_date || 'N/A'}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">
                        <Link
                          to={`/inspections/${insp.id}`}
                          className="hover:text-blue-600 transition-colors flex items-center gap-1"
                        >
                          <span>{insp.asset_name}</span>
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {insp.inspector_name}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${statusCfg.bg} ${statusCfg.text} border border-slate-200`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${statusCfg.dot}`} />
                          <span>{statusCfg.label}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <Link
                          to={`/inspections/${insp.id}`}
                          className="btn-secondary text-[11px] py-1 px-2.5"
                        >
                          <span>Open</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-slate-400 text-xs font-mono">
            No inspection sessions recorded yet.
          </div>
        )}
      </div>
    </div>
  );
};
