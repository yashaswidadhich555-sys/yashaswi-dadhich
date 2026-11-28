import React, { useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { BrandMark } from './components/BrandMark.tsx';
import { ChatWorkspace } from './components/ChatWorkspace.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';

type ActiveView = 'landing' | 'chat' | 'admin';

const AppShell: React.FC = () => {
  const { user, loading, brand } = useAuth();
  const [view, setView] = useState<ActiveView>('landing');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');

  // Automatically enter chat workspace once signed in if currently on landing
  useEffect(() => {
    if (user && view === 'landing') {
      setView('chat');
    } else if (!user && view !== 'landing') {
      setView('landing');
    }
  }, [user, view]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-[#0B0D11] text-slate-600 dark:text-slate-400">
        <BrandMark size={36} />
        <p className="text-sm font-medium">Loading {brand.brandName}...</p>
      </div>
    );
  }

  return (
    <>
      {view === 'admin' && user?.role === 'admin' ? (
        <AdminDashboard onBackToChat={() => setView('chat')} />
      ) : view === 'chat' && user ? (
        <ChatWorkspace
          onOpenAdmin={() => setView('admin')}
          onGoHome={() => setView('landing')}
        />
      ) : (
        <LandingPage
          onOpenAuth={(mode) => {
            setAuthMode(mode);
            setAuthModalOpen(true);
          }}
          onEnterWorkspace={() => {
            if (user) {
              setView('chat');
            } else {
              setAuthMode('register');
              setAuthModalOpen(true);
            }
          }}
        />
      )}

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authMode}
        onClose={() => setAuthModalOpen(false)}
      />
    </>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
