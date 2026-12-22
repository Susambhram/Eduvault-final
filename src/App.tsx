import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { EduVaultProvider, useEduVault } from './context/EduVaultContext';
import { LandingPage } from './components/landing/LandingPage';
import { AuthPage } from './components/auth/AuthPage';
import { WorkspaceShell } from './components/dashboard/WorkspaceShell';
import { StudentOverview } from './components/dashboard/StudentOverview';
import { StudyResourcesView } from './components/dashboard/StudyResourcesView';
import { PreviousPapersView } from './components/dashboard/PreviousPapersView';
import { LabProgramsView } from './components/dashboard/LabProgramsView';
import { AssignmentsView } from './components/dashboard/AssignmentsView';
import { AiAssistantView } from './components/dashboard/AiAssistantView';
import { PracticeTestsView } from './components/dashboard/PracticeTestsView';
import { MyProgressView } from './components/dashboard/MyProgressView';
import { AnnouncementsView } from './components/dashboard/AnnouncementsView';
import { FacultyConsoleView } from './components/dashboard/FacultyConsoleView';
import { FacultyLabProgramsView } from './components/dashboard/FacultyLabProgramsView';
import { AdminPortalView } from './components/dashboard/AdminPortalView';
import { HelpView } from './components/dashboard/HelpView';
import { SettingsView } from './components/dashboard/SettingsView';
import { ToastViewport } from './components/common/ToastViewport';

function AppContent() {
  const {
    authReady,
    firestoreOffline,
    appData,
    appDataLoading,
    appDataError,
    appView,
    setAppView,
    activePage,
    auth,
    settings,
  } = useEduVault();
  const [osReducedMotion, setOsReducedMotion] = useState(false);
  const [browserOffline, setBrowserOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setOsReducedMotion(mq.matches);
    const listener = (e: MediaQueryListEvent) => setOsReducedMotion(e.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  useEffect(() => {
    const goOnline = () => setBrowserOffline(false);
    const goOffline = () => setBrowserOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  useEffect(() => {
    const { productName, subtitle, institution } = appData.projectContext;
    if (!productName) return;
    const title = `${productName} — ${subtitle}`;
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute(
      'content',
      `${subtitle} for ${institution}. Real-time Firebase-synced notes, previous papers, lab programs, assignments, and practice tests.`,
    );
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
  }, [appData.projectContext]);

  if (!authReady) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-6 bg-[var(--ev-ivory)] text-[var(--ev-charcoal)] px-6">
        <div className="flex items-center gap-3">
          <span className="inline-block w-3 h-3 bg-[var(--ev-forest)]" aria-hidden="true" />
          <span className="font-display text-2xl font-bold tracking-tight">EduVault</span>
        </div>
        <div className="w-full max-w-sm space-y-3" aria-label="Loading workspace">
          <div className="h-2.5 w-full bg-[var(--ev-surface)] overflow-hidden">
            <div className="h-full w-1/2 bg-[var(--ev-forest)]" />
          </div>
          <p role="status" className="text-xs text-center text-[var(--ev-muted)]">
            Connecting to Firebase academic workspace…
          </p>
        </div>
      </main>
    );
  }

  if (appDataError && appView === 'workspace' && !auth.isAuthenticated) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[var(--ev-ivory)] text-[var(--ev-charcoal)] px-6 text-center">
        <h1 className="font-display text-2xl font-bold">
          {appData.projectContext.productName || 'EduVault'}
        </h1>
        <p role="alert" className="max-w-md text-sm text-[var(--ev-muted)]">
          {appDataError}
        </p>
        <button
          type="button"
          onClick={() => setAppView('auth')}
          className="px-5 py-2.5 bg-[#151A17] text-[#D4F35E] text-sm font-semibold cursor-pointer ev-tactile-btn"
        >
          Return to Sign In
        </button>
      </main>
    );
  }

  const effectiveView =
    appView === 'workspace' && !auth.isAuthenticated ? 'auth' : appView;

  const handleOpenAuth = () => {
    setAppView(auth.isAuthenticated ? 'workspace' : 'auth');
    window.scrollTo({ top: 0 });
  };

  const isAdmin = auth.actualRole === 'admin';
  const isFaculty = auth.actualRole === 'faculty';

  return (
    <>
      {(firestoreOffline || browserOffline) && (
        <div
          role="status"
          className="bg-[#B8734A] text-[#FAF8F3] px-4 py-1.5 text-xs font-medium flex items-center justify-center gap-2"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Offline cache active — your study data will sync automatically when reconnected.</span>
        </div>
      )}

      {effectiveView === 'landing' && (
        <LandingPage
          onOpenAuth={handleOpenAuth}
          reducedMotion={settings.reducedMotion || osReducedMotion}
        />
      )}

      {effectiveView === 'auth' && (
        <AuthPage
          onBackToLanding={() => {
            setAppView('landing');
            window.scrollTo({ top: 0 });
          }}
        />
      )}

      {effectiveView === 'workspace' && (
        <WorkspaceShell>
          {appDataLoading ? (
            <div className="space-y-6" aria-busy="true" aria-label="Syncing Firestore catalog">
              <div className="h-28 bg-[var(--ev-surface)] border border-[var(--ev-hairline)]" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="h-36 bg-[var(--ev-surface)] border border-[var(--ev-hairline)]" />
                <div className="h-36 bg-[var(--ev-surface)] border border-[var(--ev-hairline)]" />
                <div className="h-36 bg-[var(--ev-surface)] border border-[var(--ev-hairline)]" />
              </div>
            </div>
          ) : isAdmin ? (
            <>
              {activePage === 'help' ? (
                <HelpView />
              ) : activePage === 'settings' ? (
                <SettingsView />
              ) : (
                <AdminPortalView />
              )}
            </>
          ) : isFaculty ? (
            <>
              {activePage === 'faculty-labs' ? (
                <FacultyLabProgramsView />
              ) : activePage === 'help' ? (
                <HelpView />
              ) : activePage === 'settings' ? (
                <SettingsView />
              ) : (
                <FacultyConsoleView />
              )}
            </>
          ) : (
            <>
              {activePage === 'resources' ? (
                <StudyResourcesView />
              ) : activePage === 'papers' ? (
                <PreviousPapersView />
              ) : activePage === 'labs' ? (
                <LabProgramsView />
              ) : activePage === 'assignments' ? (
                <AssignmentsView />
              ) : activePage === 'assistant' ? (
                <AiAssistantView />
              ) : activePage === 'tests' ? (
                <PracticeTestsView />
              ) : activePage === 'progress' ? (
                <MyProgressView />
              ) : activePage === 'announcements' ? (
                <AnnouncementsView />
              ) : activePage === 'help' ? (
                <HelpView />
              ) : activePage === 'settings' ? (
                <SettingsView />
              ) : (
                <StudentOverview />
              )}
            </>
          )}
        </WorkspaceShell>
      )}

      <ToastViewport />
    </>
  );
}

export default function App() {
  return (
    <EduVaultProvider>
      <AppContent />
    </EduVaultProvider>
  );
}
