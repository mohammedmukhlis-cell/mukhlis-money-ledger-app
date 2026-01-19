import { useState, lazy, Suspense, useEffect } from 'react';
import { ThemeProvider } from './utils/ThemeContext';
import { useSmsReader } from './utils/useSmsReader';
import { BottomNav } from './components/layout/BottomNav';
import { HomeView } from './components/views/HomeView'; 
import { Lock, Plus } from 'lucide-react';
import { ManualEntryModal } from './components/ui/ManualEntryModal';
import { MeshGradient } from './components/ui/MeshGradient';
import { LiveUpdate } from '@capawesome/capacitor-live-update';
import { Toaster } from 'sonner';

// Lazy Load Views
const AnalyticsView = lazy(() => import('./components/views/AnalyticsView').then(module => ({ default: module.AnalyticsView })));
const HistoryView = lazy(() => import('./components/views/HistoryView').then(module => ({ default: module.HistoryView })));
const SettingsView = lazy(() => import('./components/views/SettingsView').then(module => ({ default: module.SettingsView })));

function AppContent() {
  const [tab, setTab] = useState('home');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { transactions, loading, permissionStatus, requestPermission, refresh, addTransaction, updateTransaction, toggleSoftDelete, renameTransaction } = useSmsReader();

  useEffect(() => {
    const checkUpdate = async () => {
        try {
            // CRITICAL: Signal that the app is ready to prevent rollbacks
            await LiveUpdate.ready();
            
            console.log("LiveUpdate: Checking for updates...");
            const currentBundleResult = await LiveUpdate.getCurrentBundle();
            console.log("LiveUpdate: Current Bundle ID:", currentBundleResult.bundleId);
            const channel = await LiveUpdate.getChannel();
            console.log("LiveUpdate: Active Channel:", channel);

            const result = await LiveUpdate.sync();
            if (result.nextBundleId) {
                console.log("LiveUpdate: New bundle found:", result.nextBundleId);
                await LiveUpdate.reload();
            } else {
                console.log("LiveUpdate: No new bundle found.");
            }
        } catch (e) {
            console.error("LiveUpdate: Failed to check or apply update", e);
        }
    };
    checkUpdate();
  }, []);

  if (loading && permissionStatus !== 'denied') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const renderContent = () => {
    switch (tab) {
      case 'home': return <HomeView transactions={transactions} onRefresh={refresh} onUpdate={updateTransaction} onToggleDelete={toggleSoftDelete} onRename={renameTransaction} />;
      case 'analytics': return <AnalyticsView transactions={transactions} />;
      case 'history': return <HistoryView transactions={transactions} />;
      case 'settings': return <SettingsView />;
      default: return <HomeView transactions={transactions} onRefresh={refresh} onUpdate={updateTransaction} onToggleDelete={toggleSoftDelete} onRename={renameTransaction} />;
    }
  };

  const renderFab = () => {
    switch (tab) {
      case 'home':
        return (
          <button onClick={() => setIsModalOpen(true)} className="fixed bottom-24 right-4 bg-gray-900 dark:bg-white text-white dark:text-gray-900 p-4 rounded-full shadow-2xl hover:scale-110 active:scale-95 transition z-40 border border-white/10">
            <Plus size={24} />
          </button>
        );
      default:
        return null;
    }
  };

  if (permissionStatus === 'denied' || (permissionStatus === 'unknown' && !loading && transactions.length === 0)) {
      return (
          <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-gray-50 dark:bg-gray-900 text-center relative overflow-hidden">
              <MeshGradient />
              <div className="bg-white/40 dark:bg-gray-800/40 backdrop-blur-xl p-8 rounded-[40px] border border-white/20 shadow-2xl relative z-10">
                  <div className="bg-blue-100 dark:bg-blue-900/30 p-5 rounded-full mb-6 text-blue-600 dark:text-blue-400 inline-block">
                      <Lock size={40} />
                  </div>
                  <h1 className="text-3xl font-black mb-3 text-gray-900 dark:text-white tracking-tight">Access Required</h1>
                  <p className="text-gray-500 dark:text-gray-400 mb-8 max-w-xs mx-auto leading-relaxed">
                    The Watcher needs to read your SMS to track your expenses automatically.
                  </p>
                  <div className="space-y-3">
                      <button onClick={requestPermission} className="w-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 py-4 rounded-2xl font-bold shadow-xl active:scale-95 transition-all">
                          Grant Access
                      </button>
                  </div>
              </div>
          </div>
      )
  }

  return (
    <div className="min-h-screen bg-gray-50/50 dark:bg-gray-900/50 font-sans pb-24 transition-colors duration-300 relative">
       <MeshGradient />
       <Suspense fallback={<div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div></div>}>
         <div className="pt-safe pb-safe">{renderContent()}</div>
       </Suspense>
       {renderFab()}
       <ManualEntryModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onSave={addTransaction} />
       <BottomNav currentTab={tab} onTabChange={setTab} />
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
        <AppContent />
        <Toaster position="top-center" richColors theme="system" />
    </ThemeProvider>
  );
}

export default App;