import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';

export const ToastViewport: React.FC = () => {
  const { toasts, dismissToast } = useEduVault();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? AlertCircle
              : Info;
        const accentColor =
          toast.type === 'success'
            ? 'text-[var(--ev-lime)]'
            : toast.type === 'error'
              ? 'text-[#F09A6E]'
              : 'text-[var(--ev-lime)]';

        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex items-start gap-3 px-4 py-3.5 bg-[#151A17] text-[#F5F2EA] border border-[#F5F2EA]/18 shadow-xl"
          >
            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${accentColor}`} aria-hidden="true" />
            <p className="text-xs sm:text-sm leading-snug flex-1">{toast.text}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#F5F2EA]/60 hover:text-[#F5F2EA] p-0.5 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
