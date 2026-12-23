import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  BarChart3,
  Bot,
  Calendar,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Package,
  Settings,
  Shield,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { auth, googleProvider, testConnection } from './firebase.ts';
import type {
  AppLanguage,
  Appointment,
  BillingRecord,
  Business,
  BusinessMember,
  CampaignRecord,
  Customer,
  FollowupRecord,
  InventoryItem,
  ModuleId,
  OrderRecord,
} from './types/domain.ts';
import { PLATFORM_ADMIN_EMAIL } from './types/domain.ts';
import { t } from './i18n/translations.ts';
import {
  fetchMyBusinesses,
  listAppointments,
  listBillingRecords,
  listCampaigns,
  listCustomers,
  listFollowups,
  listInventory,
  listMembers,
  listOrders,
  seedSampleBusinessData,
  updateBusinessSettings,
  updateUserPreferences,
  upsertUserProfile,
} from './services/firestoreService.ts';
import { PublicSite, type PublicPage } from './components/public/PublicSite.tsx';
import { OnboardingWizard } from './components/app/OnboardingWizard.tsx';
import { DashboardView } from './components/app/DashboardView.tsx';
import { CustomersView } from './components/app/CustomersView.tsx';
import { AppointmentsView } from './components/app/AppointmentsView.tsx';
import { InventoryView, OrdersView } from './components/app/OrdersInventoryView.tsx';
import { FollowupsView } from './components/app/FollowupsView.tsx';
import { AiAssistantView } from './components/app/AiAssistantView.tsx';
import { MarketingView } from './components/app/MarketingView.tsx';
import { AnalyticsView } from './components/app/AnalyticsView.tsx';
import { AdminView, BillingView, SettingsView } from './components/app/BillingSettingsAdminView.tsx';
import { StatusNotice } from './components/common/UiPrimitives.tsx';

type AppTab =
  | 'dashboard'
  | 'customers'
  | 'appointments'
  | 'orders'
  | 'inventory'
  | 'followups'
  | 'ai_assistant'
  | 'marketing'
  | 'analytics'
  | 'billing'
  | 'settings'
  | 'admin';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [view, setView] = useState<'public' | 'app'>('public');
  const [publicPage, setPublicPage] = useState<PublicPage>('home');
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [uiLanguage, setUiLanguage] = useState<AppLanguage>('en');
  const [aiLanguage, setAiLanguage] = useState<AppLanguage>('en');

  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [activeBusiness, setActiveBusiness] = useState<Business | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [followups, setFollowups] = useState<FollowupRecord[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [billingRecords, setBillingRecords] = useState<BillingRecord[]>([]);
  const [members, setMembers] = useState<BusinessMember[]>([]);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (fbUser && fbUser.emailVerified) {
        try {
          const profile = await upsertUserProfile({
            uid: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || 'Business Owner',
            photoURL: fbUser.photoURL || undefined,
          });
          setUiLanguage(profile.uiLanguage || 'en');
          setAiLanguage(profile.aiLanguage || 'en');
          setLoadingWorkspace(true);
          const list = await fetchMyBusinesses(fbUser.uid);
          setBusinesses(list);
          if (list.length > 0) {
            const preferred = list.find((b) => b.id === profile.defaultBusinessId) || list[0];
            setActiveBusiness(preferred);
            setUiLanguage(preferred.uiLanguage || 'en');
            setAiLanguage(preferred.aiLanguage || 'en');
          } else {
            setActiveBusiness(null);
          }
        } catch (err) {
          setWorkspaceError(err instanceof Error ? err.message : 'Unable to load workspace.');
        } finally {
          setLoadingWorkspace(false);
        }
      } else {
        setBusinesses([]);
        setActiveBusiness(null);
      }
    });
    return unsub;
  }, []);

  const refreshBusinessData = useCallback(async (bizId?: string) => {
    const id = bizId || activeBusiness?.id;
    if (!id || !auth.currentUser) return;
    setWorkspaceError('');
    try {
      const [bizList, cust, appt, ord, inv, fup, camp, bill, mem] = await Promise.all([
        fetchMyBusinesses(auth.currentUser.uid),
        listCustomers(id),
        listAppointments(id),
        listOrders(id),
        listInventory(id),
        listFollowups(id),
        listCampaigns(id),
        listBillingRecords(id),
        listMembers(id),
      ]);
      setBusinesses(bizList);
      const latest = bizList.find((b) => b.id === id);
      if (latest) setActiveBusiness(latest);
      setCustomers(cust);
      setAppointments(appt);
      setOrders(ord);
      setInventory(inv);
      setFollowups(fup);
      setCampaigns(camp);
      setBillingRecords(bill);
      setMembers(mem);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Error loading business records.');
    }
  }, [activeBusiness?.id]);

  useEffect(() => {
    if (view === 'app' && activeBusiness?.id && user) {
      refreshBusinessData(activeBusiness.id);
    }
  }, [view, activeBusiness?.id, user, refreshBusinessData]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
      setView('app');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setView('public');
    setPublicPage('home');
    setActiveTab('dashboard');
  };

  const handleLanguageChange = async (kind: 'ui' | 'ai', lang: AppLanguage) => {
    if (kind === 'ui') setUiLanguage(lang);
    else setAiLanguage(lang);

    if (user) {
      updateUserPreferences(user.uid, kind === 'ui' ? { uiLanguage: lang } : { aiLanguage: lang }).catch(() => {});
    }
    if (activeBusiness) {
      updateBusinessSettings(activeBusiness.id, kind === 'ui' ? { uiLanguage: lang } : { aiLanguage: lang }).catch(() => {});
    }
  };

  const handleSeedSample = async () => {
    if (!activeBusiness || !user) return;
    setSeeding(true);
    try {
      await seedSampleBusinessData(activeBusiness.id, user.uid, activeBusiness.category);
      await refreshBusinessData(activeBusiness.id);
    } finally {
      setSeeding(false);
    }
  };

  const isPlatformAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === PLATFORM_ADMIN_EMAIL.toLowerCase()
  );

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white text-sm text-slate-600">
        Loading VyapaarMitra AI...
      </div>
    );
  }

  // Public Website Mode
  if (view === 'public') {
    return (
      <PublicSite
        page={publicPage}
        setPage={setPublicPage}
        uiLanguage={uiLanguage}
        setUiLanguage={(l) => handleLanguageChange('ui', l)}
        onSignIn={handleSignIn}
        signingIn={signingIn}
        authError={authError}
        isAuthenticated={Boolean(user)}
        onEnterWorkspace={() => setView('app')}
      />
    );
  }

  // Require login for app workspace
  if (!user) {
    return (
      <PublicSite
        page="auth"
        setPage={(p) => {
          setPublicPage(p);
          setView('public');
        }}
        uiLanguage={uiLanguage}
        setUiLanguage={(l) => handleLanguageChange('ui', l)}
        onSignIn={handleSignIn}
        signingIn={signingIn}
        authError={authError}
        isAuthenticated={false}
        onEnterWorkspace={() => setView('app')}
      />
    );
  }

  if (loadingWorkspace) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading your workspace...
      </div>
    );
  }

  // First-run onboarding when authenticated user has no business workspace yet
  if (!activeBusiness) {
    return (
      <OnboardingWizard
        user={{
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || 'Business Owner',
        }}
        onComplete={(biz) => {
          setBusinesses([biz]);
          setActiveBusiness(biz);
          setUiLanguage(biz.uiLanguage);
          setAiLanguage(biz.aiLanguage);
          refreshBusinessData(biz.id);
        }}
      />
    );
  }

  const strings = t(uiLanguage);
  const enabledSet = new Set<ModuleId>(activeBusiness.enabledModules);

  const navItems: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }>; visible: boolean }> = [
    { id: 'dashboard', label: strings.appNav.dashboard, icon: LayoutDashboard, visible: true },
    { id: 'customers', label: strings.appNav.customers, icon: Users, visible: enabledSet.has('customers') },
    { id: 'appointments', label: strings.appNav.appointments, icon: Calendar, visible: enabledSet.has('appointments') },
    { id: 'orders', label: strings.appNav.orders, icon: ShoppingBag, visible: enabledSet.has('orders') },
    { id: 'inventory', label: strings.appNav.inventory, icon: Package, visible: enabledSet.has('inventory') },
    { id: 'followups', label: strings.appNav.followups, icon: MessageSquare, visible: enabledSet.has('followups') },
    { id: 'ai_assistant', label: strings.appNav.aiAssistant, icon: Bot, visible: enabledSet.has('ai_assistant') },
    { id: 'marketing', label: strings.appNav.marketing, icon: Megaphone, visible: enabledSet.has('marketing') },
    { id: 'analytics', label: strings.appNav.analytics, icon: BarChart3, visible: enabledSet.has('analytics') },
    { id: 'billing', label: strings.appNav.billing, icon: CreditCard, visible: true },
    { id: 'settings', label: strings.appNav.settings, icon: Settings, visible: true },
    { id: 'admin', label: strings.appNav.admin, icon: Shield, visible: isPlatformAdmin },
  ];

  const selectTab = (tab: AppTab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop & Mobile Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0b1c36] text-slate-200 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <button
            type="button"
            onClick={() => setView('public')}
            className="text-base font-bold tracking-tight text-white whitespace-nowrap"
          >
            VyapaarMitra AI
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-slate-300 hover:text-white"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 py-3 border-b border-white/10">
          <p className="text-[11px] text-slate-400 mb-1">Active Workspace</p>
          <select
            value={activeBusiness.id}
            onChange={(e) => {
              const found = businesses.find((b) => b.id === e.target.value);
              if (found) setActiveBusiness(found);
            }}
            className="w-full bg-white/10 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
          >
            {businesses.map((b) => (
              <option key={b.id} value={b.id} className="text-slate-900">
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#0891b2] text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <div className="text-xs text-slate-400 truncate">{user.email}</div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> {strings.appNav.signOut}
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 text-slate-700"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm text-slate-500 truncate">
              <span className="text-[#0b1c36] font-medium">{activeBusiness.name}</span>
              <span className="mx-2 text-slate-300">/</span>
              <span className="capitalize">{activeTab.replace('_', ' ')}</span>
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-600">
              <span className="text-slate-400">UI:</span>
              <select
                value={uiLanguage}
                onChange={(e) => handleLanguageChange('ui', e.target.value as AppLanguage)}
                aria-label="Interface language"
                className="border border-slate-200 rounded-md px-2 py-1 text-xs bg-white"
              >
                <option value="en">EN</option>
                <option value="hi">हिन्दी</option>
                <option value="te">తెలుగు</option>
              </select>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-600">
              <span className="text-slate-400">AI:</span>
              <select
                value={aiLanguage}
                onChange={(e) => handleLanguageChange('ai', e.target.value as AppLanguage)}
                aria-label="AI conversation language"
                className="border border-slate-200 rounded-md px-2 py-1 text-xs bg-white"
              >
                <option value="en">EN</option>
                <option value="hi">हिन्दी</option>
                <option value="te">తెలుగు</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => setView('public')}
              className="text-xs font-medium text-slate-600 hover:text-[#0b1c36] whitespace-nowrap"
            >
              Website
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {workspaceError && (
            <div className="mb-6">
              <StatusNotice type="error" message={workspaceError} onDismiss={() => setWorkspaceError('')} />
            </div>
          )}

          {activeTab === 'dashboard' && (
            <DashboardView
              business={activeBusiness}
              uiLanguage={uiLanguage}
              customers={customers}
              appointments={appointments}
              orders={orders}
              inventory={inventory}
              followups={followups}
              onNavigate={(tab) => selectTab(tab as AppTab)}
              onSeedSample={handleSeedSample}
              seeding={seeding}
            />
          )}

          {activeTab === 'customers' && (
            <CustomersView
              businessId={activeBusiness.id}
              uid={user.uid}
              customers={customers}
              onRefresh={() => refreshBusinessData(activeBusiness.id)}
              defaultLanguage={aiLanguage}
            />
          )}

          {activeTab === 'appointments' && (
            <AppointmentsView
              businessId={activeBusiness.id}
              uid={user.uid}
              appointments={appointments}
              customers={customers}
              onRefresh={() => refreshBusinessData(activeBusiness.id)}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersView
              businessId={activeBusiness.id}
              uid={user.uid}
              orders={orders}
              customers={customers}
              onRefresh={() => refreshBusinessData(activeBusiness.id)}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryView
              businessId={activeBusiness.id}
              uid={user.uid}
              inventory={inventory}
              onRefresh={() => refreshBusinessData(activeBusiness.id)}
            />
          )}

          {activeTab === 'followups' && (
            <FollowupsView
              business={activeBusiness}
              uid={user.uid}
              aiLanguage={aiLanguage}
              customers={customers}
              followups={followups}
              onRefresh={() => refreshBusinessData(activeBusiness.id)}
            />
          )}

          {activeTab === 'ai_assistant' && (
            <AiAssistantView
              business={activeBusiness}
              uid={user.uid}
              aiLanguage={aiLanguage}
              setAiLanguage={(l) => handleLanguageChange('ai', l)}
              customers={customers}
              appointments={appointments}
              orders={orders}
              inventory={inventory}
              followups={followups}
              onRefresh={() => refreshBusinessData(activeBusiness.id)}
            />
          )}

          {activeTab === 'marketing' && (
            <MarketingView
              business={activeBusiness}
              uid={user.uid}
              aiLanguage={aiLanguage}
              campaigns={campaigns}
              onRefresh={() => refreshBusinessData(activeBusiness.id)}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              business={activeBusiness}
              aiLanguage={aiLanguage}
              customers={customers}
              appointments={appointments}
              orders={orders}
              inventory={inventory}
              followups={followups}
            />
          )}

          {activeTab === 'billing' && (
            <BillingView
              business={activeBusiness}
              uid={user.uid}
              billingRecords={billingRecords}
              onRefresh={() => refreshBusinessData(activeBusiness.id)}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              business={activeBusiness}
              members={members}
              uiLanguage={uiLanguage}
              setUiLanguage={(l) => handleLanguageChange('ui', l)}
              aiLanguage={aiLanguage}
              setAiLanguage={(l) => handleLanguageChange('ai', l)}
              onRefresh={() => refreshBusinessData(activeBusiness.id)}
              exportPayload={{
                business: activeBusiness,
                customers,
                appointments,
                orders,
                inventory,
                followups,
                campaigns,
                billingRecords,
              }}
            />
          )}

          {activeTab === 'admin' && isPlatformAdmin && <AdminView />}
        </main>
      </div>
    </div>
  );
}
