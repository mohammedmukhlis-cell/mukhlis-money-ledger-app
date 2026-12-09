import { Suspense, lazy, useState } from 'react';
import { Toaster } from 'sonner';
import { BottomNav, type NavTab } from './components/layout/BottomNav';
import { LockScreen } from './components/ui/LockScreen';
import { ManualEntryModal } from './components/ui/ManualEntryModal';
import { OnboardingModal } from './components/ui/OnboardingModal';
import { HomeView } from './components/views/HomeView';
import { LedgerProvider } from './context/LedgerContext';
import { useLedger } from './context/useLedger';
import { ThemeProvider } from './utils/ThemeContext';
import { useSwipe } from './utils/useSwipe';

const AnalyticsView = lazy(() =>
  import('./components/views/AnalyticsView').then((m) => ({ default: m.AnalyticsView })),
);
const HistoryView = lazy(() =>
  import('./components/views/HistoryView').then((m) => ({ default: m.HistoryView })),
);
const SettingsView = lazy(() =>
  import('./components/views/SettingsView').then((m) => ({ default: m.SettingsView })),
);

const TAB_ORDER: NavTab[] = ['home', 'analytics', 'history', 'settings'];

function AppContent() {
  const [tab, setTab] = useState<NavTab>('home');
  const [manualModalOpen, setManualModalOpen] = useState(false);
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

  if (
    !onboardingDismissed &&
    transactions.length === 0 &&
    (permissionStatus === 'unknown' || permissionStatus === 'denied')
  ) {
    return (
      <OnboardingModal
        onGrantPermissions={() => void requestPermissions()}
        onContinueOfflineManual={() => {
          localStorage.setItem('onboarding_dismissed', 'true');
          setOnboardingDismissed(true);
        }}
      />
    );
  }

  const renderTab = () => {
    switch (tab) {
      case 'home':
        return <HomeView onOpenLedger={() => setTab('history')} />;
      case 'analytics':
        return <AnalyticsView />;
      case 'history':
        return <HistoryView />;
      case 'settings':
        return <SettingsView />;
    }
  };

  return (
    <div
      className="min-h-screen bg-[#F7F7F5] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100"
      {...swipeHandlers}
    >
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-zinc-300 dark:border-zinc-700 border-t-zinc-900 dark:border-t-zinc-100 animate-spin" />
          </div>
        }
      >
        {renderTab()}
      </Suspense>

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
