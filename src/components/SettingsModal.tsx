import React, { useEffect, useState } from 'react';
import {
  Info,
  MessageSquare,
  Moon,
  Shield,
  Sliders,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { BrandMark } from './BrandMark.tsx';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onHistoryCleared: () => void;
}

type SettingsTab = 'profile' | 'preferences' | 'privacy' | 'about';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onHistoryCleared,
}) => {
  const {
    user,
    preferences,
    brand,
    quota,
    getAuthToken,
    updatePreferencesLocal,
    updateUserLocal,
    logout,
  } = useAuth();

  const [tab, setTab] = useState<SettingsTab>('profile');
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [theme, setTheme] = useState<'dark' | 'light'>(preferences.theme);
  const [responseStyle, setResponseStyle] = useState<'concise' | 'balanced' | 'detailed'>(
    preferences.responseStyle
  );
  const [sendOnEnter, setSendOnEnter] = useState(preferences.sendOnEnter);
  const [streamResponses, setStreamResponses] = useState(preferences.streamResponses);
  const [customInstructions, setCustomInstructions] = useState(
    preferences.customInstructions
  );

  const [confirmClear, setConfirmClear] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && user) {
      setDisplayName(user.displayName);
      setTheme(preferences.theme);
      setResponseStyle(preferences.responseStyle);
      setSendOnEnter(preferences.sendOnEnter);
      setStreamResponses(preferences.streamResponses);
      setCustomInstructions(preferences.customInstructions);
      setFeedbackMsg(null);
      setErrorMsg(null);
      setConfirmClear(false);
      setDeleteConfirmText('');
    }
  }, [isOpen, user, preferences]);

  if (!isOpen || !user) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedbackMsg(null);
    setErrorMsg(null);

    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated.');

      const payload: Record<string, string> = { displayName };
      if (newPassword.trim()) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }

      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update profile.');

      updateUserLocal(data.user);
      setCurrentPassword('');
      setNewPassword('');
      setFeedbackMsg('Profile updated.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedbackMsg(null);
    setErrorMsg(null);

    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated.');

      const res = await fetch('/api/preferences', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          theme,
          responseStyle,
          sendOnEnter,
          streamResponses,
          customInstructions,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save preferences.');

      updatePreferencesLocal({
        theme: data.preferences.theme,
        responseStyle: data.preferences.responseStyle,
        sendOnEnter: data.preferences.sendOnEnter,
        streamResponses: data.preferences.streamResponses,
        customInstructions: data.preferences.customInstructions,
      });
      setFeedbackMsg('Preferences saved.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearHistory = async () => {
    setSaving(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated.');
      const res = await fetch('/api/conversations', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to clear history.');
      setConfirmClear(false);
      onHistoryCleared();
      setFeedbackMsg('All conversation history has been cleared.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to clear history.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Not authenticated.');
      const res = await fetch('/api/profile', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to delete account.');
      await logout();
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete account.');
    } finally {
      setSaving(false);
    }
  };

  const navItems: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'profile', label: 'Profile', icon: <User className="w-4 h-4" /> },
    { id: 'preferences', label: 'Chat & Theme', icon: <Sliders className="w-4 h-4" /> },
    { id: 'privacy', label: 'Data & Privacy', icon: <Shield className="w-4 h-4" /> },
    { id: 'about', label: 'About', icon: <Info className="w-4 h-4" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="User Settings"
    >
      <div className="relative flex flex-col md:flex-row w-full max-w-3xl max-h-[88vh] overflow-hidden rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] shadow-2xl">
        {/* Sidebar tabs */}
        <div className="w-full md:w-56 border-b md:border-b-0 md:border-r border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#0D1017] p-4">
          <div className="flex items-center justify-between mb-4 px-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Settings
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="md:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] cursor-pointer"
              aria-label="Close settings"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <nav className="flex md:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setFeedbackMsg(null);
                  setErrorMsg(null);
                }}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === item.id
                    ? 'bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                    : 'text-slate-600 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-white/[0.05]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Content panel */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="hidden md:flex justify-end mb-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06] dark:hover:text-slate-200 transition-colors cursor-pointer"
              aria-label="Close settings"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {feedbackMsg && (
            <div className="mb-4 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">
              {feedbackMsg}
            </div>
          )}
          {errorMsg && (
            <div className="mb-4 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Profile Settings
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Signed in as {user.email} · Provider: {user.authProvider}
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0B0D11] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#0B0D11] p-4 flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-400">Daily message usage</span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                  {quota.dailyMessagesUsed} / {quota.dailyMessageLimit}
                </span>
              </div>

              {user.authProvider === 'email' && (
                <div className="pt-4 border-t border-slate-200 dark:border-white/[0.08] space-y-3">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Change Password
                  </h4>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Current Password
                    </label>
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0B0D11] px-3.5 py-2 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      New Password (min 8 chars)
                    </label>
                    <input
                      type="password"
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0B0D11] px-3.5 py-2 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </form>
          )}

          {tab === 'preferences' && (
            <form onSubmit={handleSavePreferences} className="space-y-5">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Appearance &amp; Chat Preferences
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Customize how {brand.brandName} looks and responds to you.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Interface Theme
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      theme === 'dark'
                        ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400'
                        : 'border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Moon className="w-4 h-4" />
                    <span>Dark Mode</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      theme === 'light'
                        ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400'
                        : 'border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Sun className="w-4 h-4" />
                    <span>Light Mode</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Default Response Style
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['concise', 'balanced', 'detailed'] as const).map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setResponseStyle(style)}
                      className={`rounded-xl border px-3 py-2 text-xs font-medium capitalize transition-colors cursor-pointer ${
                        responseStyle === style
                          ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400'
                          : 'border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {style}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-white/[0.08] p-3.5 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      Press Enter to send
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Use Shift + Enter for a new line
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={sendOnEnter}
                    onChange={(e) => setSendOnEnter(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-white/[0.08] p-3.5 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      Stream responses live
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Display tokens progressively as they are generated
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={streamResponses}
                    onChange={(e) => setStreamResponses(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Personal Context Instructions (optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={1200}
                  value={customInstructions}
                  onChange={(e) => setCustomInstructions(e.target.value)}
                  placeholder="Example: I'm a computer science undergraduate; prefer TypeScript examples and concise math proofs."
                  className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Preferences'}
              </button>
            </form>
          )}

          {tab === 'privacy' && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Data &amp; Privacy
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Your conversations are stored strictly under your user ID in Cloud SQL
                  PostgreSQL and are never visible to other accounts or exposed in admin logs.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] p-4 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Clear Conversation History
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Permanently remove all saved chats and messages from your account.
                    </p>
                  </div>
                  {!confirmClear ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/[0.12] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Clear All</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="rounded-lg px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleClearHistory}
                        className="rounded-lg bg-red-600 hover:bg-red-700 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                      >
                        Confirm Clear
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50/40 dark:bg-red-500/5 p-4 space-y-3">
                <h4 className="text-sm font-semibold text-red-700 dark:text-red-300">
                  Delete Account
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Permanently delete your profile, preferences, and all conversation records.
                  Type <strong>DELETE</strong> below to enable deletion.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="Type DELETE"
                    className="flex-1 rounded-xl border border-red-200 dark:border-red-500/30 bg-white dark:bg-[#0B0D11] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={deleteConfirmText !== 'DELETE' || saving}
                    onClick={handleDeleteAccount}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-40 px-4 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Account</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'about' && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <BrandMark size={36} />
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {brand.brandName}
                  </h3>
                  <p className="text-[11px] font-mono tracking-wider text-slate-500 dark:text-slate-400">
                    {brand.developerAttribution}
                  </p>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {brand.brandTagline}
              </p>
              <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#0B0D11] p-4 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <p>
                  <strong className="text-slate-900 dark:text-white">Active AI Engine:</strong>{' '}
                  {brand.aiProvider} ({brand.aiModel})
                </p>
                <p>
                  <strong className="text-slate-900 dark:text-white">Mode:</strong> Text-only
                  conversational assistant
                </p>
                <p>
                  <strong className="text-slate-900 dark:text-white">Safety &amp; Honesty:</strong>{' '}
                  Refuses harmful requests politely and communicates uncertainty when live
                  verification is unavailable.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
