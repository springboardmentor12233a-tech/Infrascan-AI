import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { 
  Building2, 
  Search, 
  Filter, 
  Plus, 
  MapPin, 
  Eye, 
  Edit3, 
  Trash2,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  ExternalLink,
  RefreshCw
} from 'lucide-react';
import { InfrastructureAsset, AssetType, AssetListResponse } from '../types';
import { useAuth } from '../context/AuthContext';

const ASSET_TYPES: AssetType[] = [
  'Building',
  'Bridge',
  'Road',
  'Tunnel',
  'Dam',
  'Concrete Structure',
  'Retaining Wall',
  'Industrial Structure',
];

export const AssetList: React.FC = () => {
  const { user } = useAuth();
  const [assets, setAssets] = useState<InfrastructureAsset[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const canManage = ['Administrator', 'Infrastructure Manager'].includes(user?.role?.name || '');

  const fetchAssets = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.append('page', page.toString());
      params.append('size', '10');
      if (search.trim()) params.append('search', search.trim());
      if (selectedType) params.append('asset_type', selectedType);

      const res = await api.get<AssetListResponse>(`/assets/?${params.toString()}`);
      setAssets(res.data.items);
      setTotal(res.data.total);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load assets');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssets();
  }, [page, selectedType]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchAssets();
  };

  const handleDelete = async (id: number, code: string) => {
    if (!window.confirm(`Are you sure you want to delete asset ${code}?`)) return;
    try {
      await api.delete(`/assets/${id}`);
      fetchAssets();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to delete asset');
    }
  };

  const totalPages = Math.ceil(total / 10) || 1;

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-lg border border-slate-200">
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight">Civil Infrastructure Assets</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Registered civil structures, engineering records, material specs, and field inspection history ({total} registered)
          </p>
        </div>
        {canManage && (
          <Link to="/assets/new" className="btn-primary text-xs py-1.5 px-3 self-start sm:self-auto">
            <Plus className="w-3.5 h-3.5" />
            <span>Register New Asset</span>
          </Link>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-col md:flex-row items-center gap-2.5">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex items-center gap-2 w-full">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search code, structure name, location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field pl-8"
            />
          </div>
          <button type="submit" className="btn-secondary text-xs py-1.5 px-3 shrink-0">
            Search
          </button>
        </form>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <select
            value={selectedType}
            onChange={(e) => {
              setSelectedType(e.target.value);
              setPage(1);
            }}
            className="input-field py-1.5 text-xs bg-white shrink-0 font-medium"
          >
            <option value="">All Categories</option>
            {ASSET_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {/* Main Data Table */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-2.5">Code</th>
                <th className="px-4 py-2.5">Structure Name</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Physical Location</th>
                <th className="px-4 py-2.5">Year Built</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400 font-mono">
                    <RefreshCw className="w-5 h-5 animate-spin text-blue-600 mx-auto mb-2" />
                    <span>Loading registered civil assets...</span>
                  </td>
                </tr>
              ) : assets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    <Building2 className="w-6 h-6 text-slate-300 mx-auto mb-1" />
                    <p className="font-semibold text-slate-700 text-xs">No infrastructure assets found</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Try adjusting your search criteria or category filter</p>
                  </td>
                </tr>
              ) : (
                assets.map((asset) => (
                  <tr key={asset.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-blue-700">
                      {asset.asset_code}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      <Link
                        to={`/assets/${asset.id}`}
                        className="hover:text-blue-600 transition-colors flex items-center gap-1.5"
                      >
                        <span>{asset.name}</span>
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                        {asset.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs truncate" title={asset.location_text}>
                      {asset.location_text || '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 font-mono">
                      {asset.construction_year || '—'}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                      <Link
                        to={`/assets/${asset.id}`}
                        className="btn-secondary text-[11px] py-1 px-2.5 inline-flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Dossier</span>
                      </Link>
                      {canManage && (
                        <>
                          <Link
                            to={`/assets/${asset.id}/edit`}
                            className="btn-secondary text-[11px] py-1 px-2 text-slate-600 hover:text-slate-900"
                            title="Edit specifications"
                          >
                            <Edit3 className="w-3 h-3" />
                          </Link>
                          <button
                            onClick={() => handleDelete(asset.id, asset.asset_code)}
                            className="btn-secondary text-[11px] py-1 px-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                            title="Delete asset"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="px-4 py-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-mono">
            <span>
              Page <strong className="text-slate-900">{page}</strong> of <strong className="text-slate-900">{totalPages}</strong> ({total} total)
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="btn-secondary py-1 px-2 text-xs disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="btn-secondary py-1 px-2 text-xs disabled:opacity-40"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
