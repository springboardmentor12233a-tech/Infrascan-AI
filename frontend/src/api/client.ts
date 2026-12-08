import axios from 'axios'

export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '')

const client = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

// Attach JWT token to every request
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Auto-redirect to login on 401
client.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default client

// ─── Types ───────────────────────────────────────────────────────────────────

export interface User {
  user_id: number
  full_name: string
  email: string
  role: string
  is_active: boolean
  created_at: string
}

export interface InfrastructureAsset {
  asset_id: number
  name: string
  asset_type: string
  material_type: string
  address?: string
  latitude: number
  longitude: number
  construction_year: number
  responsible_department: string
  inspection_frequency_days: number
  importance_level: string
  created_by?: number
  created_at: string
  last_inspection_date?: string | null
  inspections?: InspectionSummary[]
}

export interface InspectionSummary {
  inspection_id: number
  inspector_id: number
  inspector_name?: string | null
  inspection_date: string
  status: string
  created_at: string
}

// Alias for compatibility with AssetDetail page
export type AssetDetail = InfrastructureAsset & { inspections: InspectionSummary[] }

export interface Inspection {
  inspection_id: number
  asset_id: number
  asset_name?: string | null
  inspector_id: number
  inspector_name?: string | null
  inspection_date: string
  status: string
  created_at: string
  asset?: InfrastructureAsset
  inspector?: User
}

export interface ImageMetadata {
  image_id: number
  inspection_id: number
  uploaded_by?: number
  file_path: string
  original_filename: string
  file_hash: string
  width_px: number
  height_px: number
  file_size_bytes: number
  source: string
  blur_score: number
  brightness_score: number
  quality_status: string
  quality_notes?: string
  gps_latitude?: number
  gps_longitude?: number
  captured_at?: string
  uploaded_at: string
  processed_file_path?: string
  preprocess_status: string
  preprocess_steps?: string
  preprocessed_at?: string
}

export interface UploadResult {
  total_files: number
  accepted_count: number
  warning_count: number
  rejected_count: number
  results: Array<{
    filename: string
    status: string
    message: string
    image?: ImageMetadata
  }>
}

export type UploadResultItem = UploadResult['results'][number]

// ─── Auth API ─────────────────────────────────────────────────────────────────

export const authApi = {
  login: async (email: string, password: string): Promise<{ access_token: string; token_type: string; role: string }> => {
    const form = new URLSearchParams()
    form.append('username', email)
    form.append('password', password)
    const res = await client.post('/auth/login', form, { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })
    return res.data
  },
  register: async (fullName: string, email: string, password: string): Promise<User> => {
    const res = await client.post('/auth/register', { full_name: fullName, email, password })
    return res.data
  },
}

// ─── Users API ────────────────────────────────────────────────────────────────

export const usersApi = {
  getMe: async (): Promise<User> => { const r = await client.get('/users/me'); return r.data },
  updateMe: async (fullName: string): Promise<User> => { const r = await client.put('/users/me', { full_name: fullName }); return r.data },
  changePassword: async (current: string, newPw: string): Promise<{ message: string }> => { const r = await client.post('/users/me/change-password', { old_password: current, new_password: newPw }); return r.data },
  listAll: async (): Promise<User[]> => { const r = await client.get('/users'); return r.data },
  listInspectors: async (): Promise<User[]> => { const r = await client.get('/users/inspectors'); return r.data },
  updateRole: async (userId: number, role: string): Promise<User> => { const r = await client.put(`/users/${userId}/role`, { role }); return r.data },
  updateActive: async (userId: number, isActive: boolean): Promise<User> => { const r = await client.put(`/users/${userId}/active`, { is_active: isActive }); return r.data },
  getInspectors: async (): Promise<User[]> => usersApi.listInspectors(),
  getUsers: async (): Promise<User[]> => usersApi.listAll(),
  updateActiveStatus: async (userId: number, isActive: boolean): Promise<User> => usersApi.updateActive(userId, isActive),
}

// ─── Assets API ───────────────────────────────────────────────────────────────

export const assetsApi = {
  list: async (params?: Record<string, any>): Promise<{ items: InfrastructureAsset[]; total: number; page: number; limit: number }> => {
    const r = await client.get('/assets', { params }); return r.data
  },
  getById: async (id: number): Promise<AssetDetail> => { const r = await client.get(`/assets/${id}`); return r.data },
  create: async (data: Partial<InfrastructureAsset>): Promise<InfrastructureAsset> => { const r = await client.post('/assets', data); return r.data },
  update: async (id: number, data: Partial<InfrastructureAsset>): Promise<InfrastructureAsset> => { const r = await client.put(`/assets/${id}`, data); return r.data },
  delete: async (id: number): Promise<void> => { await client.delete(`/assets/${id}`) },
  getGeoJSON: async (): Promise<any> => { const r = await client.get('/assets/geojson'); return r.data },
}

// ─── Inspections API ──────────────────────────────────────────────────────────

export const inspectionsApi = {
  list: async (params?: Record<string, any>): Promise<Inspection[]> => { const r = await client.get('/inspections', { params }); return r.data },
  getById: async (id: number): Promise<Inspection> => { const r = await client.get(`/inspections/${id}`); return r.data },
  create: async (data: { asset_id: number; inspector_id: number; inspection_date: string; status?: string }): Promise<Inspection> => {
    const r = await client.post('/inspections', data); return r.data
  },
  updateStatus: async (id: number, status: string): Promise<Inspection> => {
    const r = await client.put(`/inspections/${id}/status`, { status }); return r.data
  },
}

// ─── Images API ───────────────────────────────────────────────────────────────

export const imagesApi = {
  listByInspection: async (inspectionId: number): Promise<ImageMetadata[]> => {
    const r = await client.get(`/inspections/${inspectionId}/images`); return r.data
  },
  upload: async (inspectionId: number, files: File[], source: string, onProgress?: (pct: number) => void): Promise<UploadResult> => {
    const form = new FormData()
    files.forEach(f => form.append('files', f))
    form.append('source', source)
    const r = await client.post(`/inspections/${inspectionId}/images`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => { if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100)) },
    })
    return r.data
  },
  getById: async (id: number): Promise<ImageMetadata> => { const r = await client.get(`/images/${id}`); return r.data },
  delete: async (id: number): Promise<void> => { await client.delete(`/images/${id}`) },
  preprocessImage: async (id: number): Promise<ImageMetadata> => { const r = await client.post(`/images/${id}/preprocess`); return r.data },
  preprocessInspection: async (inspectionId: number): Promise<ImageMetadata[]> => {
    const r = await client.post(`/inspections/${inspectionId}/preprocess`); return r.data
  },
  getFileUrl: (id: number) => `${API_BASE_URL}/images/${id}/file`,
  getProcessedUrl: (id: number) => `${API_BASE_URL}/images/${id}/processed`,
  getFileBlobUrl: async (id: number): Promise<string> => {
    const r = await client.get<Blob>(`/images/${id}/file`, { responseType: 'blob' })
    return URL.createObjectURL(r.data)
  },
  getProcessedFileBlobUrl: async (id: number): Promise<string> => {
    const r = await client.get<Blob>(`/images/${id}/processed`, { responseType: 'blob' })
    return URL.createObjectURL(r.data)
  },
}

// ─── Analysis API ─────────────────────────────────────────────────────────────

export const analysisApi = {
  triggerAnalysis: async (imageId: number, confThreshold = 0.25) => {
    const r = await client.post(`/analysis/images/${imageId}/analyze?conf_threshold=${confThreshold}`)
    return r.data
  },
  getResults: async (imageId: number) => { const r = await client.get(`/analysis/images/${imageId}/results`); return r.data },
  getInspectionSummary: async (inspectionId: number) => {
    const r = await client.get(`/analysis/inspections/${inspectionId}/summary`); return r.data
  },
  overrideSeverity: async (predictionId: number, severityLevel: number, notes?: string) => {
    const r = await client.put(`/analysis/predictions/${predictionId}/severity-override?severity_level=${severityLevel}`, { notes })
    return r.data
  },
}

// ─── Dashboard API ────────────────────────────────────────────────────────────

export const dashboardApi = {
  getStats: async () => { const r = await client.get('/dashboard/stats'); return r.data },
  getGeospatial: async () => { const r = await client.get('/dashboard/assets/geospatial'); return r.data },
}

// ─── Maintenance API ──────────────────────────────────────────────────────────

export const maintenanceApi = {
  list: async (params?: Record<string, any>) => { const r = await client.get('/maintenance', { params }); return r.data },
  create: async (data: any) => { const r = await client.post('/maintenance', data); return r.data },
  update: async (id: number, data: any) => { const r = await client.put(`/maintenance/${id}`, data); return r.data },
  delete: async (id: number) => { await client.delete(`/maintenance/${id}`) },
}

// ─── Notifications API ────────────────────────────────────────────────────────

export const notificationsApi = {
  list: async (params?: Record<string, any>) => { const r = await client.get('/notifications', { params }); return r.data },
  markRead: async (id: number) => { await client.put(`/notifications/${id}/read`) },
  markAllRead: async () => { await client.put('/notifications/read-all') },
  getUnreadCount: async () => { const r = await client.get('/notifications/unread-count'); return r.data },
}

// ─── History API ──────────────────────────────────────────────────────────────

export const historyApi = {
  getAssetHistory: async (assetId: number) => { const r = await client.get(`/history/assets/${assetId}/inspections`); return r.data },
  compare: async (inspA: number, inspB: number) => { const r = await client.get(`/history/compare?inspection_a=${inspA}&inspection_b=${inspB}`); return r.data },
}

// ─── Reports API ──────────────────────────────────────────────────────────────

export const reportsApi = {
  generate: async (inspectionId: number, format: string): Promise<Blob> => {
    const r = await client.get(`/reports/inspections/${inspectionId}/generate?report_format=${format}`, { responseType: 'blob' })
    return r.data
  },
  getHistory: async (inspectionId: number) => { const r = await client.get(`/reports/inspections/${inspectionId}/history`); return r.data },
}
