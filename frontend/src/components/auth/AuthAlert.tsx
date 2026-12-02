import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

interface AuthAlertProps {
  type?: 'error' | 'success' | 'info';
  message: string;
  onDismiss?: () => void;
}

export const AuthAlert: React.FC<AuthAlertProps> = ({
  type = 'error',
  message,
  onDismiss,
}) => {
  if (!message) return null;

  const styles = {
    error: {
      wrapper: 'bg-red-50/80 border-red-200/80 text-red-900',
      icon: <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />,
    },
    success: {
      wrapper: 'bg-emerald-50/80 border-emerald-200/80 text-emerald-900',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />,
    },
    info: {
      wrapper: 'bg-blue-50/80 border-blue-200/80 text-blue-900',
      icon: <Info className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />,
    },
  };

  const current = styles[type];

  return (
    <div
      role="alert"
      className={`mb-5 p-3 rounded-lg border text-xs font-normal flex items-start justify-between gap-2.5 transition-all ${current.wrapper}`}
    >
      <div className="flex items-start gap-2.5">
        {current.icon}
        <span className="leading-relaxed">{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-zinc-400 hover:text-zinc-600 focus:outline-none p-0.5"
          aria-label="Dismiss alert"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
