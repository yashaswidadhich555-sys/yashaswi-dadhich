import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Cpu,
  RefreshCw,
  Save,
  Shield,
  Sliders,
  Users,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { BrandMark } from './BrandMark.tsx';

interface AdminDashboardProps {
  onBackToChat: () => void;
}

interface AdminOverviewData {
  analytics: {
    totals: {
      users: number;
      conversations: number;
      messages: number;
      requests24h: number;
      avgLatencyMs: number;
      helpfulFeedback: number;
      unhelpfulFeedback: number;
    };
    recentUsage: {
      id: number;
      provider: string;
      model: string;
      promptChars: number;
      responseChars: number;
      latencyMs: number;
      status: string;
      createdAt: string;
    }[];
    users: {
      uid: string;
      email: string;
      displayName: string;
      authProvider: string;
      role: string;
      isActive: boolean;
      createdAt: string;
    }[];
  };
  settings: {
    brandName: string;
    brandTagline: string;
    aiProvider: string;
    aiModel: string;
    openaiCompatibleBaseUrl: string;
    systemInstructions: string;
    dailyMessageLimitPerUser: number;
    maxInputChars: number;
    rateLimitPerMinute: number;
    maintenanceMode: boolean;
    allowNewRegistrations: boolean;
  };
  availability: {
    geminiConfigured: boolean;
    openaiConfigured: boolean;
    compatibleConfigured: boolean;
  };
  health: {
    status: string;
    database: string;
    uptimeSeconds: number;
    memoryMb: number;
    nodeVersion: string;
  };
}

type AdminTab = 'overview' | 'ai' | 'limits' | 'users';

const GEMINI_MODELS = [
  { id: 'gemini-4-hydrogen', label: 'gemini-4-hydrogen (Fast & Balanced · Default)' },
  { id: 'gemini-3.1-flash-lite', label: 'gemini-3.1-flash-lite (Ultra Lightweight)' },
  { id: 'gemini-4-neon', label: 'gemini-4-neon (Complex Reasoning · Paid Key)' },
  { id: 'gemini-4-carbon', label: 'gemini-4-carbon (Deep Architecture · Paid Key)' },
  { id: 'gemini-4-argon', label: 'gemini-4-argon (Paid Key)' },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onBackToChat }) => {
  const { user, getAuthToken, refreshBrand } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Editable form state
  const [brandName, setBrandName] = useState('Vespera');
  const [brandTagline, setBrandTagline] = useState('');
  const [aiProvider, setAiProvider] = useState('gemini');
  const [aiModel, setAiModel] = useState('gemini-4-hydrogen');
  const [openaiCompatibleBaseUrl, setOpenaiCompatibleBaseUrl] = useState(
    'https://api.openai.com/v1'
  );
  const [systemInstructions, setSystemInstructions] = useState('');
  const [dailyLimit, setDailyLimit] = useState(100);
  const [maxInputChars, setMaxInputChars] = useState(8000);
  const [rateLimitPerMinute, setRateLimitPerMinute] = useState(20);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [allowNewRegistrations, setAllowNewRegistrations] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Authentication required.');
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load admin dashboard.');

      const overview = json as AdminOverviewData;
      setData(overview);
      setBrandName(overview.settings.brandName);
      setBrandTagline(overview.settings.brandTagline);
      setAiProvider(overview.settings.aiProvider);
      setAiModel(overview.settings.aiModel);
      setOpenaiCompatibleBaseUrl(overview.settings.openaiCompatibleBaseUrl);
      setSystemInstructions(overview.settings.systemInstructions);
      setDailyLimit(overview.settings.dailyMessageLimitPerUser);
      setMaxInputChars(overview.settings.maxInputChars);
      setRateLimitPerMinute(overview.settings.rateLimitPerMinute);
      setMaintenanceMode(overview.settings.maintenanceMode);
      setAllowNewRegistrations(overview.settings.allowNewRegistrations);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [getAuthToken]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Authentication required.');

      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          brandName,
          brandTagline,
          aiProvider,
          aiModel,
          openaiCompatibleBaseUrl,
          systemInstructions,
          dailyMessageLimitPerUser: dailyLimit,
          maxInputChars,
          rateLimitPerMinute,
          maintenanceMode,
          allowNewRegistrations,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save platform settings.');

      await refreshBrand();
      await loadOverview();
      setNotice('Platform settings saved and applied.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleUser = async (
    targetUid: string,
    updates: { isActive?: boolean; role?: string }
  ) => {
    setError(null);
    setNotice(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Authentication required.');
      const res = await fetch(`/api/admin/users/${encodeURIComponent(targetUid)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updates),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update user.');
      await loadOverview();
      setNotice('User permissions updated.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update user.');
    }
  };

  if (user?.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B0D11] p-6">
        <div className="max-w-md rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-8 text-center">
          <Shield className="w-8 h-8 text-red-500 mx-auto mb-3" />
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            This console is restricted to designated platform administrators.
          </p>
          <button
            type="button"
            onClick={onBackToChat}
            className="mt-6 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-medium text-white cursor-pointer"
          >
            Return to Chat
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0D11] text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 dark:border-white/[0.08] bg-white/90 dark:bg-[#12151C]/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToChat}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/[0.1] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Chat</span>
            </button>
            <div className="flex items-center gap-2">
              <BrandMark size={22} />
              <span className="font-display text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap">
                Admin Console
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/[0.1] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {/* Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-200/70 dark:bg-white/[0.04] w-fit mb-6 overflow-x-auto max-w-full">
          {(
            [
              { id: 'overview', label: 'Overview & Health', icon: <Activity className="w-3.5 h-3.5" /> },
              { id: 'ai', label: 'AI & Branding', icon: <Cpu className="w-3.5 h-3.5" /> },
              { id: 'limits', label: 'Limits & Access', icon: <Sliders className="w-3.5 h-3.5" /> },
              { id: 'users', label: 'Users', icon: <Users className="w-3.5 h-3.5" /> },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t.id
                  ? 'bg-white dark:bg-[#12151C] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        {notice && (
          <div className="mb-5 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
            {notice}
          </div>
        )}

        {loading && !data ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] animate-pulse"
              />
            ))}
          </div>
        ) : data ? (
          <>
            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Registered Users
                    </p>
                    <p className="mt-2 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {data.analytics.totals.users}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Total Conversations
                    </p>
                    <p className="mt-2 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {data.analytics.totals.conversations}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Total Messages
                    </p>
                    <p className="mt-2 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {data.analytics.totals.messages}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      24h API Requests · Avg Latency
                    </p>
                    <p className="mt-2 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {data.analytics.totals.requests24h}{' '}
                      <span className="text-sm font-mono font-normal text-slate-500 dark:text-slate-400">
                        · {data.analytics.totals.avgLatencyMs}ms
                      </span>
                    </p>
                  </div>
                </div>

                {/* System Health & Feedback summary */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-6">
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
                      Application Health &amp; Providers
                    </h2>
                    <div className="space-y-2.5 text-sm">
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">PostgreSQL Database</span>
                        <span className="font-medium text-emerald-600 dark:text-emerald-400">
                          Connected
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Server Uptime</span>
                        <span className="font-mono tabular-nums">{data.health.uptimeSeconds}s</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Memory RSS</span>
                        <span className="font-mono tabular-nums">{data.health.memoryMb} MB</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">GEMINI_API_KEY</span>
                        <span
                          className={
                            data.availability.geminiConfigured
                              ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                              : 'text-amber-600 dark:text-amber-400 font-medium'
                          }
                        >
                          {data.availability.geminiConfigured ? 'Configured in Server Env' : 'Missing'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">OPENAI_API_KEY</span>
                        <span className="text-slate-700 dark:text-slate-300">
                          {data.availability.openaiConfigured ? 'Configured in Server Env' : 'Not set'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-6">
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
                      Response Feedback Totals
                    </h2>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="rounded-xl border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#0B0D11] p-4">
                        <p className="text-xs text-slate-500 dark:text-slate-400">Helpful</p>
                        <p className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                          {data.analytics.totals.helpfulFeedback}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#0B0D11] p-4">
                        <p className="text-xs text-slate-500 dark:text-slate-400">Unhelpful</p>
                        <p className="mt-1 font-display text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                          {data.analytics.totals.unhelpfulFeedback}
                        </p>
                      </div>
                    </div>
                    <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                      Privacy guarantee: Private user conversation contents are never displayed
                      in administrator usage telemetry.
                    </p>
                  </div>
                </div>

                {/* Recent API Usage Logs (metadata only, no user message content) */}
                <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 dark:border-white/[0.08]">
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      Recent API Usage Telemetry
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-white/[0.03] text-slate-500 dark:text-slate-400">
                        <tr>
                          <th className="px-5 py-3 font-medium">Provider</th>
                          <th className="px-5 py-3 font-medium">Model</th>
                          <th className="px-5 py-3 font-medium text-right">Prompt Chars</th>
                          <th className="px-5 py-3 font-medium text-right">Response Chars</th>
                          <th className="px-5 py-3 font-medium text-right">Latency</th>
                          <th className="px-5 py-3 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                        {data.analytics.recentUsage.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-5 py-6 text-center text-slate-500">
                              No API requests logged yet.
                            </td>
                          </tr>
                        ) : (
                          data.analytics.recentUsage.map((log) => (
                            <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                              <td className="px-5 py-3 font-medium">{log.provider}</td>
                              <td className="px-5 py-3 font-mono">{log.model}</td>
                              <td className="px-5 py-3 text-right font-mono tabular-nums">
                                {log.promptChars}
                              </td>
                              <td className="px-5 py-3 text-right font-mono tabular-nums">
                                {log.responseChars}
                              </td>
                              <td className="px-5 py-3 text-right font-mono tabular-nums">
                                {log.latencyMs}ms
                              </td>
                              <td className="px-5 py-3">
                                <span
                                  className={
                                    log.status === 'success'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : log.status === 'blocked_safety'
                                        ? 'text-amber-600 dark:text-amber-400'
                                        : 'text-red-600 dark:text-red-400'
                                  }
                                >
                                  {log.status}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {(tab === 'ai' || tab === 'limits') && (
              <form
                onSubmit={handleSaveSettings}
                className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-6 space-y-6"
              >
                {tab === 'ai' ? (
                  <>
                    <div>
                      <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                        AI Provider, System Prompt &amp; Branding
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Provider API keys are read strictly from server environment secrets
                        (GEMINI_API_KEY, OPENAI_API_KEY, or COMPATIBLE_LLM_API_KEY).
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Brand Name
                        </label>
                        <input
                          type="text"
                          required
                          value={brandName}
                          onChange={(e) => setBrandName(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0B0D11] px-3.5 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Brand Tagline
                        </label>
                        <input
                          type="text"
                          required
                          value={brandTagline}
                          onChange={(e) => setBrandTagline(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0B0D11] px-3.5 py-2 text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Active AI Provider
                        </label>
                        <select
                          value={aiProvider}
                          onChange={(e) => {
                            const next = e.target.value;
                            setAiProvider(next);
                            if (next === 'gemini') setAiModel('gemini-4-hydrogen');
                            else if (next === 'openai') setAiModel('gpt-4o-mini');
                          }}
                          className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0B0D11] px-3.5 py-2 text-sm"
                        >
                          <option value="gemini">Google Gemini API (GEMINI_API_KEY)</option>
                          <option value="openai">OpenAI API (OPENAI_API_KEY)</option>
                          <option value="openai_compatible">
                            OpenAI-Compatible Endpoint (COMPATIBLE_LLM_API_KEY)
                          </option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Model Identifier
                        </label>
                        {aiProvider === 'gemini' ? (
                          <select
                            value={aiModel}
                            onChange={(e) => setAiModel(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0B0D11] px-3.5 py-2 text-sm font-mono"
                          >
                            {GEMINI_MODELS.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            required
                            value={aiModel}
                            onChange={(e) => setAiModel(e.target.value)}
                            placeholder="gpt-4o-mini"
                            className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0B0D11] px-3.5 py-2 text-sm font-mono"
                          />
                        )}
                      </div>
                    </div>

                    {aiProvider === 'openai_compatible' && (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Compatible Base URL
                        </label>
                        <input
                          type="url"
                          required
                          value={openaiCompatibleBaseUrl}
                          onChange={(e) => setOpenaiCompatibleBaseUrl(e.target.value)}
                          placeholder="https://api.openai.com/v1"
                          className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0B0D11] px-3.5 py-2 text-sm font-mono"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Global System Instructions (server-side only)
                      </label>
                      <textarea
                        rows={5}
                        required
                        value={systemInstructions}
                        onChange={(e) => setSystemInstructions(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm leading-relaxed"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                        Usage Quotas &amp; Platform Access
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Protect server stability and configure registration controls.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Daily Message Limit / User
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={10000}
                          value={dailyLimit}
                          onChange={(e) => setDailyLimit(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0B0D11] px-3.5 py-2 text-sm font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Max Input Characters
                        </label>
                        <input
                          type="number"
                          min={200}
                          max={32000}
                          value={maxInputChars}
                          onChange={(e) => setMaxInputChars(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0B0D11] px-3.5 py-2 text-sm font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Rate Limit (req / min)
                        </label>
                        <input
                          type="number"
                          min={2}
                          max={120}
                          value={rateLimitPerMinute}
                          onChange={(e) => setRateLimitPerMinute(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0B0D11] px-3.5 py-2 text-sm font-mono tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-white/[0.08] p-4 cursor-pointer">
                        <div>
                          <p className="text-sm font-medium">Allow New Account Registrations</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Allow visitors to sign up via email or Google
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={allowNewRegistrations}
                          onChange={(e) => setAllowNewRegistrations(e.target.checked)}
                          className="h-4 w-4 accent-blue-600"
                        />
                      </label>

                      <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-white/[0.08] p-4 cursor-pointer">
                        <div>
                          <p className="text-sm font-medium">Maintenance Mode</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Temporarily pause chat generation for non-admin users
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={maintenanceMode}
                          onChange={(e) => setMaintenanceMode(e.target.checked)}
                          className="h-4 w-4 accent-blue-600"
                        />
                      </label>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save Platform Settings'}</span>
                </button>
              </form>
            )}

            {tab === 'users' && (
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 dark:border-white/[0.08]">
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Registered Accounts ({data.analytics.users.length})
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-white/[0.03] text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="px-5 py-3 font-medium">Name</th>
                        <th className="px-5 py-3 font-medium">Email</th>
                        <th className="px-5 py-3 font-medium">Provider</th>
                        <th className="px-5 py-3 font-medium">Role</th>
                        <th className="px-5 py-3 font-medium">Status</th>
                        <th className="px-5 py-3 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                      {data.analytics.users.map((u) => (
                        <tr key={u.uid} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                          <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                            {u.displayName}
                          </td>
                          <td className="px-5 py-3 text-slate-600 dark:text-slate-400">
                            {u.email}
                          </td>
                          <td className="px-5 py-3">{u.authProvider}</td>
                          <td className="px-5 py-3 font-medium">{u.role}</td>
                          <td className="px-5 py-3">
                            <span
                              className={
                                u.isActive
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-red-600 dark:text-red-400'
                              }
                            >
                              {u.isActive ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right space-x-2 whitespace-nowrap">
                            {u.uid !== user.uid && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleUser(u.uid, {
                                      role: u.role === 'admin' ? 'user' : 'admin',
                                    })
                                  }
                                  className="rounded-lg border border-slate-200 dark:border-white/[0.1] px-2.5 py-1 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                                >
                                  {u.role === 'admin' ? 'Remove Admin' : 'Make Admin'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleUser(u.uid, { isActive: !u.isActive })
                                  }
                                  className="rounded-lg border border-slate-200 dark:border-white/[0.1] px-2.5 py-1 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                                >
                                  {u.isActive ? 'Suspend' : 'Activate'}
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        ) : null}
      </main>
    </div>
  );
};
