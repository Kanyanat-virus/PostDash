import React, { useState, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Topbar from './components/Topbar';
import Overview from './pages/Overview';
import CustomerInfo from './pages/CustomerInfo';
import BranchReport from './pages/BranchReport';
import FullReport from './pages/FullReport';
import Login from './pages/Login';
import { ArrowUp, RefreshCw } from 'lucide-react';
import { loadDashboardData } from './services/dataService';
import './App.css';

const Dashboard = () => {
  const [currentTab, setCurrentTab] = useState('overview');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showScrollTop, setShowScrollTop] = useState(false);
  // Where the data on screen came from: { savedAt, fromCache, checking, hasUpdate }
  const [dataStatus, setDataStatus] = useState(null);

  const loadData = useCallback(async (checkForUpdates = true) => {
    try {
      const result = await loadDashboardData({
        checkForUpdates,
        onCheckDone: ({ changed }) => {
          setDataStatus(s => s && { ...s, checking: false, hasUpdate: changed });
        },
      });
      setData(result.data);
      setDataStatus({ savedAt: result.savedAt, fromCache: result.fromCache, checking: !!result.checking, hasUpdate: false });
    } catch (error) {
      console.error("Failed to load data", error);
    } finally {
      setLoading(false);
    }
  }, []);

  const applyUpdate = () => {
    setLoading(true);
    loadData(false);
  };

  useEffect(() => {
    loadData();

    const handleScroll = () => {
      if (window.scrollY > 300) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [loadData]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#fdfaf6] text-gray-900 font-sans relative">
      <Topbar currentTab={currentTab} setCurrentTab={setCurrentTab} data={data} />
      <main className="p-8 max-w-[1600px] mx-auto">
        {!loading && dataStatus?.fromCache && (dataStatus.checking || dataStatus.hasUpdate) && (
          <div className="mb-4 flex flex-wrap items-center justify-end gap-3 text-sm text-gray-500">
            <span>
              ข้อมูลที่บันทึกไว้เมื่อ {new Date(dataStatus.savedAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}
              {dataStatus.checking && ' · กำลังตรวจสอบข้อมูลใหม่…'}
            </span>
            {dataStatus.hasUpdate && (
              <button
                onClick={applyUpdate}
                className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1 text-white shadow hover:bg-indigo-700"
              >
                <RefreshCw size={14} /> มีข้อมูลใหม่ กดเพื่ออัปเดต
              </button>
            )}
          </div>
        )}
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
          </div>
        ) : (
          <div className="animate-fade-in text-left">
            {currentTab === 'overview' && <Overview data={data} />}
            {currentTab === 'customers' && <CustomerInfo data={data} />}
            {currentTab === 'reporting' && <BranchReport data={data} />}
            {currentTab === 'full-report' && <FullReport data={data} />}
          </div>
        )}
      </main>

      {/* Floating Scroll to Top Button */}
      {showScrollTop && (
        <button 
          onClick={scrollToTop}
          className="fixed bottom-8 right-8 p-4 bg-white/80 backdrop-blur-md border border-indigo-100 text-indigo-600 rounded-full shadow-xl hover:bg-indigo-600 hover:text-white transition-all z-50 group active:scale-95"
          title="Scroll to Top"
        >
          <ArrowUp size={24} className="group-hover:-translate-y-1 transition-transform" />
        </button>
      )}
    </div>
  );
};

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          } />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;

