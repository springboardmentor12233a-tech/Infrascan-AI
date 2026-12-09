import React, { Suspense, lazy, useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import AuthPage from './pages/AuthPage';
import { api } from './services/api';

const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const AssetsPage = lazy(() => import('./pages/AssetsPage'));
const NewInspectionPage = lazy(() => import('./pages/NewInspectionPage'));
const AnalysisPage = lazy(() => import('./pages/AnalysisPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const MaintenancePage = lazy(() => import('./pages/MaintenancePage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('infrascan_theme') || 'light');
  const [currentUser, setCurrentUser] = useState(() => api.getCurrentStoredUser());
  const [activeTab, setActiveTab] = useState('dashboard');
  const [currentRole, setCurrentRole] = useState(() => {
    const stored = api.getCurrentStoredUser();
    return stored?.role || 'Civil Engineer';
  });
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [currentInspection, setCurrentInspection] = useState(null);
  const [inspectionImageSrc, setInspectionImageSrc] = useState(null);
  const [analysisResult, setAnalysisResult] = useState(null);

  // Apply light/dark theme to document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('infrascan_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
    if (user?.role) {
      setCurrentRole(user.role);
    }
    setActiveTab('dashboard');
  };

  const handleLogout = () => {
    api.logout();
    setCurrentUser(null);
    setActiveTab('dashboard');
  };

  const handleSelectAssetForInspection = (asset) => {
    setSelectedAsset(asset);
    setActiveTab('new-inspection');
  };

  const handleInspectionCreated = (inspection, imageSrc, result) => {
    setCurrentInspection(inspection);
    setInspectionImageSrc(imageSrc);
    setAnalysisResult(result);
    setActiveTab('analysis');
  };

  const handleInspectHistoricalItem = (inspection) => {
    setCurrentInspection(inspection);
    setAnalysisResult(null);
    setActiveTab('analysis');
  };

  const handleRoleChange = async (newRole) => {
    setCurrentRole(newRole);
    try {
      const res = await api.switchRole(newRole);
      if (res && res.user) {
        setCurrentUser(res.user);
      }
    } catch (e) {
      console.warn('Role switch fallback:', e);
      if (currentUser) {
        const updated = { ...currentUser, role: newRole };
        setCurrentUser(updated);
        localStorage.setItem('infrascan_user', JSON.stringify(updated));
      }
    }
  };

  // If not logged in, render the Field Worker Authentication & Registration portal
  if (!currentUser) {
    return <AuthPage onLoginSuccess={handleLoginSuccess} theme={theme} onToggleTheme={toggleTheme} />;
  }

  return (
    <div className="app-container">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      <div className="main-content">
        <Navbar
          currentUser={currentUser}
          currentRole={currentRole}
          onRoleChange={handleRoleChange}
          onLogout={handleLogout}
          theme={theme}
          onToggleTheme={toggleTheme}
        />

        <main style={{ flex: 1 }}>
          <Suspense
            fallback={
              <div className="page-wrapper" style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                Loading module...
              </div>
            }
          >
            {activeTab === 'dashboard' && (
              <DashboardPage onNavigate={setActiveTab} />
            )}

            {activeTab === 'assets' && (
              <AssetsPage onSelectAssetForInspection={handleSelectAssetForInspection} />
            )}

            {activeTab === 'new-inspection' && (
              <NewInspectionPage
                preselectedAsset={selectedAsset}
                onInspectionCreated={handleInspectionCreated}
              />
            )}

            {activeTab === 'analysis' && (
              <AnalysisPage
                currentInspection={currentInspection}
                inspectionImageSrc={inspectionImageSrc}
                analysisResult={analysisResult}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'history' && (
              <HistoryPage onInspectItem={handleInspectHistoricalItem} />
            )}

            {activeTab === 'maintenance' && (
              <MaintenancePage />
            )}

            {activeTab === 'reports' && (
              <ReportsPage />
            )}

            {activeTab === 'models' && (
              <SettingsPage />
            )}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
