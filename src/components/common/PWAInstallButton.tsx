import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'workspace';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'workspace' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  // Show direct install on Chrome/Edge/Android when prompt is ready, or mobile fallback guide
  if (!isInstallable && !isIOS && !isAndroid) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleAction()}
        title="Install EduVault as an app"
        className={
          variant === 'header'
            ? 'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#F5F2EA]/25 text-[#F5F2EA] hover:border-[#D4F35E] hover:text-[#D4F35E] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'h-10 px-3 inline-flex items-center gap-1.5 border border-[var(--ev-hairline)] text-xs font-semibold text-[var(--ev-charcoal)] hover:border-[var(--ev-forest)] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
        ) : (
          <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">
          {isInstallable ? 'Install App' : isIOS ? 'Add to Home' : 'Install App'}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#151A17]/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install EduVault app instructions"
        >
          <div className="w-full max-w-sm bg-[var(--ev-surface-elevated)] text-[var(--ev-charcoal)] border border-[var(--ev-hairline-strong)] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold">
                  {isIOS ? 'Install EduVault on iPhone / iPad' : 'Install EduVault on Android'}
                </h3>
                <p className="text-xs text-[var(--ev-muted)] mt-1">
                  Run EduVault full-screen from your home screen with offline caching.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1 text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs space-y-2 list-decimal list-inside text-[var(--ev-charcoal)]">
                <li>Tap the <strong>Share</strong> button in Safari&apos;s toolbar.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to launch EduVault like a native app.</li>
              </ol>
            ) : (
              <ol className="text-xs space-y-2 list-decimal list-inside text-[var(--ev-charcoal)]">
                <li>Open Chrome&apos;s <strong>⋮</strong> menu in the top-right corner.</li>
                <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                <li>Confirm <strong>Install</strong> to place EduVault in your Android app drawer.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 text-xs font-semibold bg-[#151A17] text-[#D4F35E] cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
