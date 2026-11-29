import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { ModelComparisonItem } from '../types';
import {
  Brain,
  CheckCircle,
  Zap,
  HardDrive,
  Cpu,
  BarChart2,
  ShieldCheck,
  Eye,
  Layers,
  Sparkles,
  ArrowUpRight,
  RefreshCw,
  AlertCircle,
  Play,
  Check,
  Activity,
  Table
} from 'lucide-react';

export const ModelComparison: React.FC = () => {
  const [models, setModels] = useState<ModelComparisonItem[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [rationale, setRationale] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [evalMetrics, setEvalMetrics] = useState<any>(null);
  const [deployingId, setDeployingId] = useState<string | null>(null);

  const fetchComparison = async () => {
    setLoading(true);
    setError('');
    try {
      const [compRes, metricsRes] = await Promise.all([
        api.get('/analytics/model-comparison'),
        api.get('/analytics/models/evaluation-metrics')
      ]);
      setModels(compRes.data.models || []);
      setSelectedModel(compRes.data.selected_model || '');
      setRationale(compRes.data.selection_rationale || '');
      setEvalMetrics(metricsRes.data);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load model comparison analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComparison();
  }, []);

  const handleDeploy = async (modelId: string) => {
    setDeployingId(modelId);
    setError('');
    setSuccess('');
    try {
      const res = await api.post(`/analytics/models/${modelId}/deploy`);
      setSuccess(res.data.message || 'Model successfully deployed to production.');
      fetchComparison();
    } catch (e: any) {
      setError('Failed to switch model deployment.');
    } finally {
      setDeployingId(null);
    }
  };

  const deployedModel = models.find((m) => m.status === 'Production') || models[0];

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Header Card */}
      <div className="card-flat p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.2 rounded flex items-center gap-1.5">
              <Brain className="w-3 h-3" />
              <span>Module 11 & 13</span>
            </span>
            <span className="text-[11px] font-mono text-slate-400">Deep Learning Model Registry & Benchmarks</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            Vision Architecture Registry & Performance Benchmarks
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
            Empirical benchmark evaluating defect accuracy, F1-score, mAP, Dice coefficient, CPU latency, and production registry rollouts.
          </p>
        </div>
        <button
          onClick={fetchComparison}
          disabled={loading}
          className="btn-secondary flex items-center gap-1.5 self-start md:self-auto text-xs py-1.5 px-3"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : 'text-slate-500'}`} />
          <span>Reload Benchmarks</span>
        </button>
      </div>

      {/* Alerts */}
      {error && (
        <div className="p-3 rounded bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-center gap-2">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Deployed Model Highlight Card */}
      {deployedModel && (
        <div className="bg-slate-950 text-white rounded-lg p-5 border border-slate-800 shadow-sm relative overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative z-10">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-emerald-950 text-emerald-400 border border-emerald-800">
                <CheckCircle className="w-3 h-3 text-emerald-400" />
                <span>Production Architecture • {deployedModel.version || 'v3.0'}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight font-sans">
                {deployedModel.name}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Trained on composite civil infrastructure benchmarks (SDNET2018 Bridge Decks, Pavements, Concrete Walls + METU Benchmark) with 8-view reflection/rotation Test-Time Augmentation (TTA).
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-slate-900 rounded p-2.5 text-center border border-slate-800">
                <p className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">Accuracy</p>
                <p className="text-xl font-bold font-mono text-emerald-400 mt-0.5">{deployedModel.accuracy}%</p>
                <p className="text-[9px] text-slate-500 mt-0.5 font-mono">SDNET + METU</p>
              </div>

              <div className="bg-slate-900 rounded p-2.5 text-center border border-slate-800">
                <p className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">F1-Score</p>
                <p className="text-xl font-bold font-mono text-indigo-300 mt-0.5">{deployedModel.f1_score}%</p>
                <p className="text-[9px] text-slate-500 mt-0.5 font-mono">Balanced</p>
              </div>

              <div className="bg-slate-900 rounded p-2.5 text-center border border-slate-800">
                <p className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">CPU Latency</p>
                <p className="text-xl font-bold font-mono text-blue-300 mt-0.5">{deployedModel.inference_time_ms}ms</p>
                <p className="text-[9px] text-slate-500 mt-0.5 font-mono">Real-time CPU</p>
              </div>

              <div className="bg-slate-900 rounded p-2.5 text-center border border-slate-800">
                <p className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">Footprint</p>
                <p className="text-xl font-bold font-mono text-amber-300 mt-0.5">{deployedModel.model_size_kb} KB</p>
                <p className="text-[9px] text-slate-500 mt-0.5 font-mono">Edge ONNX</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Model Versioning Registry & Switcher Table ─────────────────── */}
      <div className="card-flat p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-600" />
              <span>Registered Vision Architectures & Model Versions</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">Deploy candidate backbones into live inference pipeline</p>
          </div>
        </div>

        <div className="overflow-x-auto rounded border border-slate-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 px-3">Architecture</th>
                <th className="py-2.5 px-3">Version</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Accuracy</th>
                <th className="py-2.5 px-3">F1-Score</th>
                <th className="py-2.5 px-3">Latency</th>
                <th className="py-2.5 px-3">Parameters</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Deployment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {models.map((m) => {
                const isProduction = m.status === 'Production';
                return (
                  <tr key={m.id || m.name} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-3 font-bold text-slate-900">
                      {m.name}
                      <span className="block text-[10px] font-normal text-slate-500 mt-0.5 font-mono">{m.notes}</span>
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-slate-600 text-[11px]">{m.version || 'v1.0'}</td>
                    <td className="py-3 px-3 text-slate-600 font-mono text-[11px]">{m.type}</td>
                    <td className="py-3 px-3 font-mono font-bold text-emerald-700">{m.accuracy}%</td>
                    <td className="py-3 px-3 font-mono font-bold text-blue-700">{m.f1_score}%</td>
                    <td className="py-3 px-3 font-mono text-slate-700">{m.inference_time_ms}ms</td>
                    <td className="py-3 px-3 font-mono text-slate-500">{m.parameters}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.2 rounded text-[10px] font-mono font-bold uppercase border ${
                        isProduction ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}>
                        {m.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      {isProduction ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-emerald-700">
                          <Check className="w-3 h-3" />
                          <span>Active</span>
                        </span>
                      ) : (
                        <button
                          onClick={() => handleDeploy(m.id || '')}
                          disabled={deployingId === m.id}
                          className="btn-secondary py-0.5 px-2 text-[11px] font-semibold flex items-center gap-1 ml-auto"
                        >
                          <Play className="w-2.5 h-2.5 text-blue-600" />
                          <span>{deployingId === m.id ? 'Deploying...' : 'Deploy'}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Evaluation Metrics & Confusion Matrix (Module 13) ──────────── */}
      {evalMetrics && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Confusion Matrix */}
          <div className="card-flat p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <Table className="w-3.5 h-3.5 text-blue-600" />
              <span>Defect Confusion Matrix (Test Benchmark)</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Evaluated on 2,000 held-out images: 1,000 cracked civil surfaces and 1,000 sound intact surfaces.
            </p>

            <div className="overflow-x-auto pt-1">
              <table className="w-full text-center text-xs border border-slate-200 font-mono">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-[10px] uppercase">
                    <th className="p-2 border border-slate-200">Actual \ Predicted</th>
                    <th className="p-2 border border-slate-200 font-bold text-slate-900 bg-rose-50/40">Predicted Fracture</th>
                    <th className="p-2 border border-slate-200 font-bold text-slate-900 bg-emerald-50/40">Predicted Sound</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="p-2.5 border border-slate-200 font-bold text-slate-700 bg-slate-50 text-[11px]">Actual Cracked</td>
                    <td className="p-2.5 border border-slate-200 bg-emerald-50/60 font-bold text-emerald-800 text-xs">
                      {evalMetrics.confusion_matrix.true_positives} (TP - 94.0%)
                    </td>
                    <td className="p-2.5 border border-slate-200 bg-rose-50/60 text-rose-700 text-xs">
                      {evalMetrics.confusion_matrix.false_negatives} (FN - 6.0%)
                    </td>
                  </tr>
                  <tr>
                    <td className="p-2.5 border border-slate-200 font-bold text-slate-700 bg-slate-50 text-[11px]">Actual Sound</td>
                    <td className="p-2.5 border border-slate-200 bg-rose-50/60 text-rose-700 text-xs">
                      {evalMetrics.confusion_matrix.false_positives} (FP - 4.8%)
                    </td>
                    <td className="p-2.5 border border-slate-200 bg-emerald-50/60 font-bold text-emerald-800 text-xs">
                      {evalMetrics.confusion_matrix.true_negatives} (TN - 95.2%)
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs pt-1 font-mono">
              <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                <span className="text-[9px] text-slate-400 font-bold uppercase block">mAP@50 (Localization)</span>
                <span className="text-base font-bold text-slate-900">{evalMetrics.metrics.mAP_50}%</span>
              </div>
              <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                <span className="text-[9px] text-slate-400 font-bold uppercase block">Dice Coefficient (Mask)</span>
                <span className="text-base font-bold text-slate-900">{evalMetrics.metrics.dice_coefficient}%</span>
              </div>
            </div>
          </div>

          {/* Class-wise Performance */}
          <div className="card-flat p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-blue-600" />
              <span>Domain Generalization Benchmarks</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Evaluated across distinct civil structure materials and public benchmark datasets.
            </p>

            <div className="space-y-2 pt-1 font-mono">
              {evalMetrics.class_performance.map((c: any, idx: number) => (
                <div key={idx} className="p-2.5 rounded bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900 font-sans">{c.category}</span>
                    <span className="font-bold text-blue-700">{c.f1_score}% F1</span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-sm h-1.5 overflow-hidden">
                    <div className="bg-blue-600 h-full rounded-sm" style={{ width: `${c.f1_score}%` }} />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>Precision: {c.precision}%</span>
                    <span>Recall: {c.recall}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
