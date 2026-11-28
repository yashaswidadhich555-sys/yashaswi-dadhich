import React from 'react';
import {
  ArrowRight,
  Code2,
  Lock,
  MessageSquare,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { BrandMark } from './BrandMark.tsx';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
  onEnterWorkspace: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenAuth,
  onEnterWorkspace,
}) => {
  const { user, brand, theme, setTheme } = useAuth();

  const handleStartChatting = () => {
    if (user) {
      onEnterWorkspace();
    } else {
      onOpenAuth('register');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0D11] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Navigation Bar (Strict 3-zone contract) */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-white/[0.07] bg-slate-50/90 dark:bg-[#0B0D11]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="flex items-center gap-2.5 text-lg font-display font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            <BrandMark size={26} />
            <span>{brand.brandName}</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400">
            <a
              href="#features"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#safety"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Safety
            </a>
            <a
              href="#about"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              About
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleStartChatting}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{user ? 'Open Workspace' : 'Start Chatting'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-6 pt-16 pb-20 lg:pt-24 lg:pb-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6">
              <p className="text-[11px] font-mono tracking-widest text-slate-500 dark:text-slate-400 mb-4">
                {brand.developerAttribution}
              </p>
              <h1 className="font-display text-balance text-4xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-tight leading-[1.08] text-slate-900 dark:text-white">
                Meet Your New AI Assistant.
              </h1>
              <p className="mt-5 text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-400 max-w-xl">
                {brand.brandTagline} Ask follow-up questions across science, code,
                mathematics, writing, and everyday reasoning—with private cloud
                history and live streaming responses.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleStartChatting}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-6 py-3 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{user ? 'Continue to Chat' : 'Start Chatting'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                {!user && (
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#12151C] hover:bg-slate-100 dark:hover:bg-white/[0.05] px-5 py-3 text-sm font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Log In
                  </button>
                )}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span>Text-Only Focused Workspace</span>
                <span aria-hidden="true">·</span>
                <span>Private Account History</span>
                <span aria-hidden="true">·</span>
                <span>Multi-Turn Context Memory</span>
              </div>
            </div>

            {/* Interactive Architectural Preview Window */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] shadow-xl overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.07] px-5 py-3.5 bg-slate-50/80 dark:bg-white/[0.02]">
                  <div className="flex items-center gap-2">
                    <BrandMark size={20} />
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {brand.brandName} Conversation Preview
                    </span>
                  </div>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {brand.aiModel}
                  </span>
                </div>

                <div className="p-5 space-y-5 text-sm">
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-blue-600 px-4 py-2.5 text-white">
                      Explain Big-O time complexity of binary search with a clean TypeScript example.
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <BrandMark size={24} className="shrink-0 mt-0.5" />
                    <div className="space-y-3 text-slate-700 dark:text-slate-300 min-w-0 flex-1">
                      <p>
                        Binary search runs in <strong className="text-slate-900 dark:text-white">O(log n)</strong> time
                        because each comparison eliminates half of the remaining sorted search interval.
                      </p>
                      <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100 dark:bg-[#0B0D11] p-3.5 font-mono text-xs overflow-x-auto text-slate-800 dark:text-slate-200">
                        <pre>{`function binarySearch(nums: number[], target: number): number {
  let left = 0, right = nums.length - 1;
  while (left <= right) {
    const mid = left + Math.floor((right - left) / 2);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) left = mid + 1;
    else right = mid - 1;
  }
  return -1;
}`}</pre>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Space complexity is O(1) iteratively. Ask a follow-up to compare recursive vs. iterative trade-offs.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Bento Section */}
        <section
          id="features"
          className="border-t border-slate-200/80 dark:border-white/[0.07] py-20"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium tracking-wide text-blue-600 dark:text-blue-400 mb-2">
                Core Capabilities
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                Engineered for clear thinking across every discipline.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-7">
                <MessageSquare className="w-5 h-5 text-blue-600 dark:text-blue-400 mb-4" />
                <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  Natural Multi-Turn Context Memory
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400 max-w-xl">
                  Follow up naturally without repeating yourself. Every conversation
                  retains full thread history so you can refine code, iterate on
                  essays, or drill deeper into complex science and mathematics step by step.
                </p>
                <div className="mt-5 flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span>Real-time SSE streaming</span>
                  <span aria-hidden="true">·</span>
                  <span>Regenerate &amp; Stop controls</span>
                  <span aria-hidden="true">·</span>
                  <span>Instant response copy</span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-7">
                <Code2 className="w-5 h-5 text-blue-600 dark:text-blue-400 mb-4" />
                <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  Structured Code &amp; Tables
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Full Markdown support with crisp comparison tables, formatted
                  headings, and syntax-highlighted programming blocks with one-click copy.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-7">
                <Lock className="w-5 h-5 text-blue-600 dark:text-blue-400 mb-4" />
                <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  Private Account History
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Your chats are saved to your personal database workspace. Search,
                  rename, organize, or delete conversations anytime—never visible to other users.
                </p>
              </div>

              <div className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-7">
                <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 mb-4" />
                <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  Configurable Provider Architecture &amp; Server Security
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400 max-w-xl">
                  All LLM requests run strictly through authenticated backend API routes
                  with rate limiting, input validation, and environment-isolated credentials—never
                  exposing secrets in browser code.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section
          id="how-it-works"
          className="border-t border-slate-200/80 dark:border-white/[0.07] py-20"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium tracking-wide text-blue-600 dark:text-blue-400 mb-2">
                How It Works
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                From question to clarity in three steps.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div>
                <p className="font-display text-sm font-semibold text-blue-600 dark:text-blue-400">
                  01. Create Your Account
                </p>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Sign in with Google or Email
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Register independently in seconds so your friends and teammates each get
                  their own isolated workspace and preferences.
                </p>
              </div>
              <div>
                <p className="font-display text-sm font-semibold text-blue-600 dark:text-blue-400">
                  02. Ask Anything in Text
                </p>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Stream Grounded Answers
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Write prompts for coding, math, academic research, or translation. Watch
                  responses stream cleanly with full markdown formatting.
                </p>
              </div>
              <div>
                <p className="font-display text-sm font-semibold text-blue-600 dark:text-blue-400">
                  03. Pick Up Anywhere
                </p>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Persistent Cloud Sync
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Every message is persisted in PostgreSQL. Log in from desktop, tablet, or
                  phone to search and continue previous threads.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Privacy & Safety Section */}
        <section
          id="safety"
          className="border-t border-slate-200/80 dark:border-white/[0.07] py-20"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7">
                <p className="text-xs font-medium tracking-wide text-blue-600 dark:text-blue-400 mb-2">
                  Privacy &amp; Responsible AI
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Built with strict data isolation and safety boundaries.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Every user route verifies ownership against your authenticated identity so
                  private conversations stay strictly yours. Incoming prompts and generated
                  outputs pass through responsible safety checks that block harmful or
                  abusive material while supporting legitimate educational inquiry.
                </p>
              </div>
              <div className="lg:col-span-5 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <div className="rounded-xl border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#0B0D11] p-4">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Honest Uncertainty
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    When no live web search is connected, the assistant acknowledges limits instead of inventing facts.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#0B0D11] p-4">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Full User Control
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Clear individual threads, wipe all history, or permanently delete your account anytime in Settings.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Modern Footer */}
      <footer
        id="about"
        className="border-t border-slate-200/80 dark:border-white/[0.07] py-12"
      >
        <div className="mx-auto max-w-6xl px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <BrandMark size={22} />
              <span className="font-display font-bold text-slate-900 dark:text-white">
                {brand.brandName}
              </span>
            </div>
            <p className="text-[11px] font-mono tracking-wider text-slate-500 dark:text-slate-400">
              {brand.developerAttribution}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-400">
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-900 dark:hover:text-white">
              How It Works
            </a>
            <a href="#safety" className="hover:text-slate-900 dark:hover:text-white">
              Safety
            </a>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
