/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { DashboardShell } from './components/DashboardShell';
import { LandingPage } from './components/LandingPage';
import { OfflineIndicator } from './components/PWAInstallButton';
import { AdminAuthPortal } from './components/admin/AdminAuthPortal';
import { SuperAdminShell } from './components/admin/SuperAdminShell';
import { FleetProvider, useFleet } from './context/FleetContext';

function checkIsAdminUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.pathname.startsWith('/admin') ||
    new URLSearchParams(window.location.search).get('admin') === '1'
  );
}

function FleetMindRouter() {
  const {
    authReady,
    authUser,
    profile,
    isAdmin,
    adminSessionToken,
    adminSessionInfo,
    admin2faVerified,
    passwordRecoveryMode,
  } = useFleet();

  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => checkIsAdminUrl());
  const [view, setView] = useState<'landing' | 'dashboard'>('landing');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register' | 'recovery'>('login');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(() =>
    Boolean((window as unknown as { __gmpQuotaExceeded?: boolean }).__gmpQuotaExceeded)
  );
  const autostartDoneRef = useRef(false);

  useEffect(() => {
    const onPopState = () => setIsAdminRoute(checkIsAdminUrl());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToAdmin = useCallback(() => {
    window.history.pushState({}, '', '/admin');
    setIsAdminRoute(true);
    setAuthModalOpen(false);
  }, []);

  const navigateToMain = useCallback(() => {
    window.history.pushState({}, '', '/');
    setIsAdminRoute(false);
  }, []);

  // Google Maps quota listener
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Open Set New Password modal automatically when arriving via Supabase password recovery link
  useEffect(() => {
    if (passwordRecoveryMode && !isAdminRoute) {
      setAuthModalTab('recovery');
      setAuthModalOpen(true);
    }
  }, [passwordRecoveryMode, isAdminRoute]);

  // Redirect verified CEO / Super Admin directly to CEO Dashboard upon authentication
  useEffect(() => {
    if (!authReady || isAdminRoute || passwordRecoveryMode) return;
    if (authUser && isAdmin && adminSessionInfo?.role === 'super_admin') {
      window.history.pushState({}, '', '/admin');
      setIsAdminRoute(true);
      setAuthModalOpen(false);
    }
  }, [authReady, isAdminRoute, passwordRecoveryMode, authUser, isAdmin, adminSessionInfo]);

  // Switch authenticated users to dashboard; open real auth modal on ?autostart=1 when unauthenticated
  useEffect(() => {
    if (isAdminRoute) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !autostartDoneRef.current && !authUser && !passwordRecoveryMode) {
      autostartDoneRef.current = true;
      setAuthModalTab('login');
      setAuthModalOpen(true);
      return;
    }
    if (authUser) {
      if (passwordRecoveryMode) return;
      if (isAdmin && adminSessionInfo?.role === 'super_admin') return;
      setView('dashboard');
      setAuthModalOpen(false);
    } else if (!profile) {
      setView('landing');
    }
  }, [isAdminRoute, authUser, profile, isAdmin, adminSessionInfo, passwordRecoveryMode]);

  const handleOpenAuth = (mode: 'login' | 'register' = 'login') => {
    setAuthModalTab(passwordRecoveryMode ? 'recovery' : mode);
    setAuthModalOpen(true);
  };

  const handleExplorePlatform = () => {
    if (authUser) {
      setView('dashboard');
      return;
    }
    handleOpenAuth('register');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#060B16] flex flex-col items-center justify-center text-slate-300 text-xs gap-3">
        <div className="rounded-xl bg-white px-3 py-2 shadow-lg">
          <img
            src="/assets/aistudio/FleetMind_Logistics_Logo_d2afd695.png"
            alt="FleetMind"
            className="h-12 w-auto object-contain"
          />
        </div>
        <span>Initializing FleetMind Workspace...</span>
      </div>
    );
  }

  // Completely separated Super Admin route
  if (isAdminRoute) {
    const canEnterControlCenter =
      Boolean(authUser) && isAdmin && Boolean(adminSessionToken) && admin2faVerified;

    return canEnterControlCenter ? (
      <SuperAdminShell onGoMain={navigateToMain} />
    ) : (
      <AdminAuthPortal onGoMain={navigateToMain} />
    );
  }

  return (
    <>
      <OfflineIndicator />
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 flex items-center justify-between gap-4 border-b border-amber-500/40 bg-amber-950/90 px-4 py-2.5 text-sm text-amber-100"
        >
          <span>
            Maps preview quota reached — switch to your own Google Cloud project API key to continue using Google Maps features.
          </span>
          <a
            href="https://console.cloud.google.com/google/maps-apis/credentials"
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-semibold text-amber-300 underline"
          >
            Get API key
          </a>
        </div>
      )}

      {view === 'dashboard' && (authUser || profile) ? (
        <DashboardShell onGoHome={() => setView('landing')} />
      ) : (
        <LandingPage
          onOpenAuth={handleOpenAuth}
          onExplorePlatform={handleExplorePlatform}
          onOpenAdminPortal={navigateToAdmin}
        />
      )}

      <AuthModal
        open={authModalOpen}
        initialMode={authModalTab}
        onClose={() => setAuthModalOpen(false)}
      />
    </>
  );
}

export default function App() {
  return (
    <FleetProvider>
      <FleetMindRouter />
    </FleetProvider>
  );
}
