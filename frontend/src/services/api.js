const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  try {
    const token = localStorage.getItem('infrascan_token');
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...options.headers,
    };

    const response = await fetch(url, {
      ...options,
      headers,
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.detail || `HTTP Error ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.warn(`API Error [${endpoint}]:`, error.message);
    throw error;
  }
}

export const api = {
  // Authentication & RBAC
  login: async (email, password) => {
    const res = await request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    if (res.access_token) {
      localStorage.setItem('infrascan_token', res.access_token);
      localStorage.setItem('infrascan_user', JSON.stringify(res.user));
    }
    return res;
  },
  register: async (userData) => {
    return await request('/auth/register', { method: 'POST', body: JSON.stringify(userData) });
  },
  logout: () => {
    localStorage.removeItem('infrascan_token');
    localStorage.removeItem('infrascan_user');
  },
  getCurrentStoredUser: () => {
    try {
      const u = localStorage.getItem('infrascan_user');
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  },
  getUsers: (role) => request(role ? `/auth/users?role=${encodeURIComponent(role)}` : '/auth/users'),
  getMe: () => request('/auth/me'),
  switchRole: async (role) => {
    const res = await request(`/auth/switch-demo-user/${encodeURIComponent(role)}`, { method: 'POST' });
    if (res.access_token) {
      localStorage.setItem('infrascan_token', res.access_token);
      localStorage.setItem('infrascan_user', JSON.stringify(res.user));
    }
    return res;
  },

  // Stats
  getStats: () => request('/stats'),

  // Assets
  getAssets: (type) => request(type ? `/assets?asset_type=${encodeURIComponent(type)}` : '/assets'),
  getAsset: (id) => request(`/assets/${id}`),
  createAsset: (data) => request('/assets', { method: 'POST', body: JSON.stringify(data) }),

  // Inspections
  getInspections: (status, assetId) => {
    let q = [];
    if (status) q.push(`status=${encodeURIComponent(status)}`);
    if (assetId) q.push(`asset_id=${assetId}`);
    const qs = q.length > 0 ? `?${q.join('&')}` : '';
    return request(`/inspections${qs}`);
  },
  getInspection: (id) => request(`/inspections/${id}`),
  getInspectionFindings: (id) => request(`/inspections/${id}/findings`),
  createInspection: (data) => request('/inspections', { method: 'POST', body: JSON.stringify(data) }),
  getProgression: (id) => request(`/inspections/${id}/progression`),

  // Tasks
  getTasks: (status, priority) => {
    let q = [];
    if (status) q.push(`status=${encodeURIComponent(status)}`);
    if (priority) q.push(`priority=${encodeURIComponent(priority)}`);
    const qs = q.length > 0 ? `?${q.join('&')}` : '';
    return request(`/tasks${qs}`);
  },
  createTask: (data) => request('/tasks', { method: 'POST', body: JSON.stringify(data) }),
  updateTask: (id, data) => request(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  // AI Models & Benchmarks
  getModels: () => request('/models'),
  getBenchmarks: () => request('/models/benchmarks'),
  evaluateModels: (datasetName) =>
    request(
      datasetName
        ? `/models/evaluate?dataset_name=${encodeURIComponent(datasetName)}`
        : '/models/evaluate',
      { method: 'POST' }
    ),
  getInfo: () => request('/info'),
  getHealth: () => request('/health'),

  // AI Analysis & Image Upload
  uploadAndAnalyzeInspection: async (inspectionId, formData) => {
    const url = `${API_BASE}/analysis/inspect/${inspectionId}/upload`;
    const token = localStorage.getItem('infrascan_token');
    const res = await fetch(url, {
      method: 'POST',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `Upload & analysis failed (${res.status})`);
    }
    return await res.json();
  },

  batchUploadAndAnalyzeInspection: async (inspectionId, formData) => {
    const url = `${API_BASE}/analysis/inspect/${inspectionId}/batch-upload`;
    const token = localStorage.getItem('infrascan_token');
    const res = await fetch(url, {
      method: 'POST',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `Batch upload & analysis failed (${res.status})`);
    }
    return await res.json();
  },

  quickScan: async (formData) => {
    const url = `${API_BASE}/analysis/quick-scan`;
    const token = localStorage.getItem('infrascan_token');
    const res = await fetch(url, {
      method: 'POST',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `Quick scan failed (${res.status})`);
    }
    return await res.json();
  },

  // Reports
  getReportPdfUrl: (inspectionId) => `${API_BASE}/reports/inspection/${inspectionId}/pdf`,
  getReportCsvUrl: (inspectionId) => `${API_BASE}/reports/inspection/${inspectionId}/csv`,
  getReportExcelUrl: (inspectionId) => `${API_BASE}/reports/inspection/${inspectionId}/excel`,
};
