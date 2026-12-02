import React, { useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { authService } from '../../services/auth';

interface SocialAuthButtonProps {
  label?: string;
}

export const SocialAuthButton: React.FC<SocialAuthButtonProps> = ({
  label = 'Continue with Google',
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleClick = async () => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const { authorization_url } = await authService.startGoogleOAuth();
      if (!authorization_url) {
        throw new Error('Missing Google authorization URL from server.');
      }
      window.location.assign(authorization_url);
    } catch (err: any) {
      const detail =
        err?.response?.data?.detail ||
        err?.message ||
        'Unable to start Google sign-in. Please verify OAuth configuration.';
      setErrorMessage(detail);
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full">
      <button
        type="button"
        disabled={isLoading}
        onClick={handleClick}
        className="w-full h-10 px-4 rounded-lg font-medium text-sm text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50 active:bg-zinc-100 transition-colors duration-150 flex items-center justify-center gap-3 shadow-sm focus:outline-none focus:ring-4 focus:ring-[#0070F3]/15 select-none disabled:opacity-60"
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin text-zinc-500" />
        ) : (
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.98 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
            />
          </svg>
        )}
        <span>{isLoading ? 'Redirecting to Google...' : label}</span>
      </button>

      {errorMessage && (
        <div
          role="alert"
          className="mt-2 flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200/80 rounded-lg p-2.5 animate-fadeIn"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
};
