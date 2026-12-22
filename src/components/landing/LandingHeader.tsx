import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Menu, Moon, Sun, X } from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface LandingHeaderProps {
  onOpenAuth: () => void;
}

const NAV_LINKS = [
  { label: 'Overview', href: '#overview' },
  { label: 'Capabilities', href: '#resources' },
  { label: 'Interface', href: '#practice' },
  { label: 'Android & Sync', href: '#sync' },
];

export const LandingHeader: React.FC<LandingHeaderProps> = ({ onOpenAuth }) => {
  const { appData, auth, resolvedTheme, updateSettings } = useEduVault();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const toggleTheme = () => {
    updateSettings({ themeMode: resolvedTheme === 'dark' ? 'light' : 'dark' });
  };

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-colors duration-200 ${
        scrolled
          ? 'bg-[#151A17]/95 border-b border-[#F5F2EA]/12 text-[#F5F2EA]'
          : 'bg-[#151A17]/82 border-b border-[#F5F2EA]/8 text-[#F5F2EA]'
      }`}
    >
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Wordmark */}
        <a
          href="#top"
          className="font-display text-xl font-bold tracking-tight text-[#F5F2EA] flex items-center gap-2.5 whitespace-nowrap shrink-0"
        >
          <span className="inline-block w-2.5 h-2.5 bg-[#D4F35E]" aria-hidden="true" />
          <span>{appData.projectContext.productName}</span>
        </a>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary landing navigation">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-[#F5F2EA]/80 hover:text-[#D4F35E] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#D4F35E]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Install App + Theme Toggle + Single Primary Action */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <PWAInstallButton variant="header" />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
            className="w-10 h-10 inline-flex items-center justify-center border border-[#F5F2EA]/20 text-[#F5F2EA]/85 hover:text-[#D4F35E] hover:border-[#D4F35E] transition-colors cursor-pointer"
          >
            {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#D4F35E] text-[#151A17] hover:bg-[#e3fa87] transition-colors whitespace-nowrap shrink-0 cursor-pointer ev-tactile-btn"
          >
            <span>{auth.isAuthenticated ? 'Open Workspace' : 'Enter Workspace'}</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mobile Controls */}
        <div className="md:hidden flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="header" />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
            className="inline-flex items-center justify-center w-11 h-11 text-[#F5F2EA] border border-[#F5F2EA]/20 cursor-pointer"
          >
            {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex items-center justify-center w-11 h-11 text-[#F5F2EA] border border-[#F5F2EA]/20 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#151A17] border-t border-[#F5F2EA]/12 px-5 py-6 space-y-5">
          <nav className="flex flex-col space-y-1" aria-label="Mobile landing navigation">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="py-3 text-base font-medium text-[#F5F2EA] border-b border-[#F5F2EA]/10 hover:text-[#D4F35E]"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenAuth();
            }}
            className="w-full py-3.5 px-4 text-sm font-semibold bg-[#D4F35E] text-[#151A17] text-center cursor-pointer"
          >
            {auth.isAuthenticated ? 'Open Workspace' : 'Enter EduVault Workspace'}
          </button>
        </div>
      )}
    </header>
  );
};
