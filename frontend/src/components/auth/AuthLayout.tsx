import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

interface AuthLayoutProps {
  children: React.ReactNode;
  heading: string;
  subtitle: string;
  badge?: string;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({
  children,
  heading,
  subtitle,
  badge,
}) => {
  // Ensure pure light-mode styling on body when mounted, restoring dark theme on unmount
  useEffect(() => {
    const prevBg = document.body.style.backgroundColor;
    const prevImage = document.body.style.backgroundImage;
    const prevColor = document.body.style.color;

    document.body.style.backgroundColor = '#FAFAFA';
    document.body.style.backgroundImage = 'none';
    document.body.style.color = '#18181B';

    return () => {
      document.body.style.backgroundColor = prevBg;
      document.body.style.backgroundImage = prevImage;
      document.body.style.color = prevColor;
    };
  }, []);

  return (
    <div className="min-h-screen w-full bg-[#FAFAFA] font-inter text-zinc-900 flex flex-col justify-between antialiased selection:bg-[#0070F3]/10 selection:text-[#0070F3] relative z-20">
      {/* Subtle top enterprise header */}
      <header className="w-full max-w-7xl mx-auto px-6 py-6 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 group">
          {/* Vercel-inspired minimalist geometric logo with electric blue accent */}
          <div className="w-8 h-8 rounded-lg bg-black text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform duration-150">
            <svg
              className="w-4 h-4 text-white"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <polygon points="12 3 22 21 2 21" />
            </svg>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-base tracking-tight text-zinc-900">
              TEAM FLOW
            </span>
            <span className="text-[10px] font-mono font-bold tracking-wider px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-700 border border-zinc-200 uppercase">
              AI
            </span>
          </div>
        </Link>

        <div className="hidden sm:flex items-center gap-3 text-xs text-zinc-500 font-medium">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Systems Operational
          </span>
          <span className="text-zinc-300">|</span>
          <span className="inline-flex items-center gap-1 text-zinc-500">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
            SOC-2 Type II Certified
          </span>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="w-full max-w-[420px]">
          {/* Card Wrapper */}
          <div className="bg-white rounded-xl border border-zinc-200/80 shadow-[0_1px_3px_0_rgba(0,0,0,0.02),0_1px_2px_-1px_rgba(0,0,0,0.02)] p-6 sm:p-8 transition-all">
            {/* Header */}
            <div className="mb-6 text-center sm:text-left">
              {badge && (
                <div className="inline-block mb-3">
                  <span className="text-[11px] font-semibold text-[#0070F3] bg-[#0070F3]/10 px-2.5 py-1 rounded-full uppercase tracking-wider">
                    {badge}
                  </span>
                </div>
              )}
              <h1 className="text-2xl font-bold tracking-tight !text-zinc-900 mb-1.5 font-inter">
                {heading}
              </h1>
              <p className="text-sm text-zinc-500 font-normal">
                {subtitle}
              </p>
            </div>

            {/* Injected Form Content */}
            {children}
          </div>
        </div>
      </main>

      {/* Enterprise Minimal Footer */}
      <footer className="w-full max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-400 border-t border-zinc-200/60">
        <div className="flex items-center gap-1.5">
          <span>&copy; {new Date().getFullYear()} TeamFlow AI, Inc.</span>
          <span>&middot;</span>
          <span>All rights reserved.</span>
        </div>
        <div className="flex items-center gap-6">
          <a
            href="#terms"
            onClick={(e) => {
              e.preventDefault();
              alert('TeamFlow AI Enterprise Terms of Service - Standard SaaS Agreement.');
            }}
            className="hover:text-zinc-600 transition-colors"
          >
            Terms of Service
          </a>
          <a
            href="#privacy"
            onClick={(e) => {
              e.preventDefault();
              alert('TeamFlow AI Privacy Policy - GDPR & CCPA compliant data protection.');
            }}
            className="hover:text-zinc-600 transition-colors"
          >
            Privacy Policy
          </a>
          <a
            href="#security"
            onClick={(e) => {
              e.preventDefault();
              alert('Security: 256-bit AES encryption at rest and TLS 1.3 in transit.');
            }}
            className="hover:text-zinc-600 transition-colors"
          >
            Security
          </a>
          <a
            href="#help"
            onClick={(e) => {
              e.preventDefault();
              alert('Support contact: support@teamflow.ai');
            }}
            className="hover:text-zinc-600 transition-colors"
          >
            Contact Support
          </a>
        </div>
      </footer>
    </div>
  );
};
