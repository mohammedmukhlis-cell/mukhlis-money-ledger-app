import { useState } from 'react';
import { Toaster } from 'sonner';
import { BottomNav, type NavTab } from './components/layout/BottomNav';
import { GuideModal } from './components/ui/GuideModal';
import { LockScreen } from './components/ui/LockScreen';
import { ManualEntryModal } from './components/ui/ManualEntryModal';
import { OnboardingModal } from './components/ui/OnboardingModal';
import { UpdateModal } from './components/ui/UpdateModal';
import { AnalyticsView } from './components/views/AnalyticsView';
import { HistoryView } from './components/views/HistoryView';
import { HomeView } from './components/views/HomeView';
import { SettingsView } from './components/views/SettingsView';
import { LedgerProvider } from './context/LedgerContext';
import { useLedger } from './context/useLedger';
import { ThemeProvider } from './utils/ThemeContext';
import { useSwipe } from './utils/useSwipe';

const TAB_ORDER: NavTab[] = ['home', 'analytics', 'history', 'settings'];

function AppContent() {
  const [tab, setTab] = useState<NavTab>('home');
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [guideSeen, setGuideSeen] = useState(
    () => localStorage.getItem('watcher_guide_seen') === 'true',
  );
  const [onboardingDismissed, setOnboardingDismissed] = useState(
    () => localStorage.getItem('onboarding_dismissed') === 'true',
  );

  const {
    transactions,
    loading,
    permissionStatus,
    isLocked,
    availableUpdate,
    installingUpdate,
    updateProgress,
    requestPermissions,
    addTransaction,
    unlockWithBiometrics,
    installAvailableUpdate,
  } = useLedger();

  const needsOnboarding =
    !onboardingDismissed &&
    transactions.length === 0 &&
    (permissionStatus === 'unknown' || permissionStatus === 'denied');

  const showGuide = guideOpen || (!loading && !isLocked && !needsOnboarding && !guideSeen);

  const handleCloseGuide = () => {
    localStorage.setItem('watcher_guide_seen', 'true');
    setGuideSeen(true);
    setGuideOpen(false);
  };

  const handleSelectCategory = (category: string) => {
    setSelectedCategory(category);
    setTab('history');
  };

  const swipeHandlers = useSwipe({
    onSwipeLeft: () => {
      const idx = TAB_ORDER.indexOf(tab);
      if (idx < TAB_ORDER.length - 1) setTab(TAB_ORDER[idx + 1]);
    },
    onSwipeRight: () => {
      const idx = TAB_ORDER.indexOf(tab);
      if (idx > 0) setTab(TAB_ORDER[idx - 1]);
    },
  });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6FA] dark:bg-[#0B0D12]">
        <div className="w-7 h-7 rounded-full border-2 border-slate-300 dark:border-white/15 border-t-emerald-500 animate-spin" />
      </div>
    );
  }

  if (isLocked) {
    return <LockScreen onUnlock={() => void unlockWithBiometrics()} />;
  }

  if (needsOnboarding) {
    return (
      <>
        <OnboardingModal
          onGrantPermissions={() => void requestPermissions()}
          onContinueOfflineManual={() => {
            localStorage.setItem('onboarding_dismissed', 'true');
            setOnboardingDismissed(true);
          }}
          onOpenGuide={() => setGuideOpen(true)}
        />
        <GuideModal open={guideOpen} onClose={handleCloseGuide} />
      </>
    );
  }

  const renderTab = () => {
    switch (tab) {
      case 'home':
        return (
          <HomeView
            onOpenSpending={() => setTab('analytics')}
            onOpenHistory={() => setTab('history')}
            onOpenGuide={() => setGuideOpen(true)}
            onOpenUpdateModal={() => setUpdateModalOpen(true)}
          />
        );
      case 'analytics':
        return <AnalyticsView onSelectCategory={handleSelectCategory} />;
      case 'history':
        return (
          <HistoryView
            initialCategory={selectedCategory}
            onClearCategory={() => setSelectedCategory(null)}
          />
        );
      case 'settings':
        return (
          <SettingsView
            onOpenGuide={() => setGuideOpen(true)}
            onOpenUpdateModal={() => setUpdateModalOpen(true)}
          />
        );
    }
  };

  return (
    <div
      className="min-h-screen bg-[#F4F6FA] dark:bg-[#0B0D12] text-slate-900 dark:text-slate-100"
      {...swipeHandlers}
    >
      {renderTab()}

      <BottomNav
        activeTab={tab}
        onChangeTab={setTab}
        onOpenManualEntry={() => setManualModalOpen(true)}
      />

      <ManualEntryModal
        open={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        onSave={addTransaction}
      />

      <GuideModal open={showGuide} onClose={handleCloseGuide} />

      <UpdateModal
        open={updateModalOpen}
        update={availableUpdate}
        installing={installingUpdate}
        progress={updateProgress}
        onInstall={installAvailableUpdate}
        onClose={() => setUpdateModalOpen(false)}
      />
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <LedgerProvider>
        <Toaster position="top-center" richColors closeButton />
        <AppContent />
      </LedgerProvider>
    </ThemeProvider>
  );
}

export default App;
