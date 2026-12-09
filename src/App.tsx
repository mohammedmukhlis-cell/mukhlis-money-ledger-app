import { useState } from 'react';
import { Toaster } from 'sonner';
import { BottomNav, type NavTab } from './components/layout/BottomNav';
import { GuideModal } from './components/ui/GuideModal';
import { LockScreen } from './components/ui/LockScreen';
import { ManualEntryModal } from './components/ui/ManualEntryModal';
import { OnboardingModal } from './components/ui/OnboardingModal';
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
    requestPermissions,
    addTransaction,
    unlockWithBiometrics,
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
      <div className="min-h-screen flex items-center justify-center bg-[#F7F7F5] dark:bg-[#09090B]">
        <div className="w-6 h-6 rounded-full border-2 border-zinc-300 dark:border-zinc-700 border-t-zinc-900 dark:border-t-zinc-100 animate-spin" />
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
        <GuideModal open={showGuide} onClose={handleCloseGuide} />
      </>
    );
  }

  const renderTab = () => {
    switch (tab) {
      case 'home':
        return <HomeView onOpenLedger={() => setTab('history')} onOpenGuide={() => setGuideOpen(true)} />;
      case 'analytics':
        return <AnalyticsView />;
      case 'history':
        return <HistoryView />;
      case 'settings':
        return <SettingsView onOpenGuide={() => setGuideOpen(true)} />;
    }
  };

  return (
    <div
      className="min-h-screen bg-[#F7F7F5] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100"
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
