import React from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { Login } from './pages/Login'
import { Register } from './pages/Register'
import { Dashboard } from './pages/Dashboard'
import { Profile } from './pages/Profile'
import { Users } from './pages/Users'
import { Assets } from './pages/Assets'
import { AssetDetailPage } from './pages/AssetDetail'
import { Inspections } from './pages/Inspections'
import { Upload } from './pages/Upload'
import { InspectionDetailPage } from './pages/InspectionDetail'
import { MapPage } from './pages/MapPage'
import { MaintenancePage } from './pages/MaintenancePage'
import { ReportPage } from './pages/ReportPage'
import { HistoryPage } from './pages/HistoryPage'

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public authentication routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Authenticated routes — all roles */}
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/assets" element={<ProtectedRoute><Assets /></ProtectedRoute>} />
          <Route path="/assets/:id" element={<ProtectedRoute><AssetDetailPage /></ProtectedRoute>} />
          <Route path="/inspections" element={<ProtectedRoute><Inspections /></ProtectedRoute>} />
          <Route path="/inspections/:id" element={<ProtectedRoute><InspectionDetailPage /></ProtectedRoute>} />
          <Route path="/inspections/:id/report" element={<ProtectedRoute><ReportPage /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/map" element={<ProtectedRoute><MapPage /></ProtectedRoute>} />
          <Route path="/history" element={<ProtectedRoute><HistoryPage /></ProtectedRoute>} />

          {/* Upload — inspector, civil_engineer, admin */}
          <Route path="/upload" element={
            <ProtectedRoute allowedRoles={['inspector', 'civil_engineer', 'admin']}>
              <Upload />
            </ProtectedRoute>
          } />

          {/* Maintenance — civil_engineer, manager, admin, maintenance_engineer */}
          <Route path="/maintenance" element={
            <ProtectedRoute allowedRoles={['civil_engineer', 'manager', 'admin', 'maintenance_engineer']}>
              <MaintenancePage />
            </ProtectedRoute>
          } />

          {/* Admin only */}
          <Route path="/users" element={
            <ProtectedRoute allowedRoles={['admin']}>
              <Users />
            </ProtectedRoute>
          } />

          {/* Default redirect */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
