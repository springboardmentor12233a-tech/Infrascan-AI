import React, { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AppFooter } from './components/AppFooter'

const Login = lazy(() => import('./pages/Login').then((m) => ({ default: m.Login })))
const Register = lazy(() => import('./pages/Register').then((m) => ({ default: m.Register })))
const Home = lazy(() => import('./pages/Home').then((m) => ({ default: m.Home })))
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })))
const Profile = lazy(() => import('./pages/Profile').then((m) => ({ default: m.Profile })))
const Users = lazy(() => import('./pages/Users').then((m) => ({ default: m.Users })))
const Assets = lazy(() => import('./pages/Assets').then((m) => ({ default: m.Assets })))
const AssetDetailPage = lazy(() => import('./pages/AssetDetail').then((m) => ({ default: m.AssetDetailPage })))
const Inspections = lazy(() => import('./pages/Inspections').then((m) => ({ default: m.Inspections })))
const Upload = lazy(() => import('./pages/Upload').then((m) => ({ default: m.Upload })))
const NewInspection = lazy(() => import('./pages/NewInspection').then((m) => ({ default: m.NewInspection })))
const PublicCheck = lazy(() => import('./pages/PublicCheck').then((m) => ({ default: m.PublicCheck })))
const InspectionDetailPage = lazy(() => import('./pages/InspectionDetail').then((m) => ({ default: m.InspectionDetailPage })))
const MapPage = lazy(() => import('./pages/MapPage').then((m) => ({ default: m.MapPage })))
const MaintenancePage = lazy(() => import('./pages/MaintenancePage').then((m) => ({ default: m.MaintenancePage })))
const ReportPage = lazy(() => import('./pages/ReportPage').then((m) => ({ default: m.ReportPage })))
const HistoryPage = lazy(() => import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage })))

function LoadingPage() {
  return <main className="app-screen grid min-h-[60vh] place-items-center p-6" role="status"><div className="app-card flex items-center gap-3 px-5 py-4 text-sm text-[var(--text-secondary)]"><span className="h-4 w-4 animate-spin rounded-full border-2 border-teal-600 border-r-transparent" />Loading workspace…</div></main>
}

export const App: React.FC = () => (
  <AuthProvider>
    <BrowserRouter>
      <Suspense fallback={<LoadingPage />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/public-check" element={<PublicCheck />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/assets" element={<ProtectedRoute><Assets /></ProtectedRoute>} />
          <Route path="/assets/:id" element={<ProtectedRoute><AssetDetailPage /></ProtectedRoute>} />
          <Route path="/inspections" element={<ProtectedRoute><Inspections /></ProtectedRoute>} />
          <Route path="/inspections/:id" element={<ProtectedRoute><InspectionDetailPage /></ProtectedRoute>} />
          <Route path="/inspections/:id/report" element={<ProtectedRoute><ReportPage /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/map" element={<ProtectedRoute><MapPage /></ProtectedRoute>} />
          <Route path="/history" element={<ProtectedRoute><HistoryPage /></ProtectedRoute>} />
          <Route path="/upload" element={<ProtectedRoute allowedRoles={['inspector', 'civil_engineer', 'admin']}><Upload /></ProtectedRoute>} />
          <Route path="/analyze" element={<ProtectedRoute allowedRoles={['inspector', 'civil_engineer', 'admin']}><Upload /></ProtectedRoute>} />
          <Route path="/new-inspection" element={<ProtectedRoute allowedRoles={['civil_engineer', 'manager', 'admin']}><NewInspection /></ProtectedRoute>} />
          <Route path="/maintenance" element={<ProtectedRoute allowedRoles={['civil_engineer', 'manager', 'admin', 'maintenance_engineer']}><MaintenancePage /></ProtectedRoute>} />
          <Route path="/users" element={<ProtectedRoute allowedRoles={['admin']}><Users /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <AppFooter />
    </BrowserRouter>
  </AuthProvider>
)

export default App
