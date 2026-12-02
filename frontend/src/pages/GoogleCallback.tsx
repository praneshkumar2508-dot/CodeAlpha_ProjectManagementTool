import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthLayout, AuthAlert } from '../components/auth';
import { useAuth } from '../context/AuthContext';
import { ArrowLeft, Loader2 } from 'lucide-react';

const ERROR_MESSAGES: Record<string, string> = {
  access_denied: 'Google sign-in was cancelled. You can try again or sign in with your work email.',
  oauth_rejected: 'Google rejected the authentication request. Please try again.',
  invalid_state: 'Your Google sign-in session expired or became invalid. Please try again.',
  invalid_request: 'Incomplete OAuth response received from Google. Please try again.',
  verification_failed: 'We could not verify your Google account token. Please try again.',
  account_conflict: 'This email is already associated with a different Google account.',
  account_disabled: 'Your TeamFlow AI account is currently deactivated.',
};

export const GoogleCallback: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { loginWithGoogleCode } = useAuth();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const hasAttemptedExchange = useRef(false);

  useEffect(() => {
    const errorCode = searchParams.get('error');
    const errorDesc = searchParams.get('error_description');
    const code = searchParams.get('code');

    if (errorCode) {
      setErrorMessage(
        ERROR_MESSAGES[errorCode] ||
          errorDesc ||
          'Google authentication could not be completed.'
      );
      return;
    }

    if (!code) {
      setErrorMessage('No Google login code was provided. Please try signing in again.');
      return;
    }

    // Prevent React 18 StrictMode double-execution from reusing the single-use exchange code
    if (hasAttemptedExchange.current) return;
    hasAttemptedExchange.current = true;

    const completeLogin = async () => {
      try {
        const loggedInUser = await loginWithGoogleCode(code);
        if (!loggedInUser.has_seen_onboarding) {
          navigate('/onboarding', { replace: true });
        } else {
          navigate('/dashboard', { replace: true });
        }
      } catch (err: any) {
        const detail =
          err?.response?.data?.detail ||
          'Google authentication session expired. Please try signing in again.';
        setErrorMessage(detail);
      }
    };

    completeLogin();
  }, [searchParams, loginWithGoogleCode, navigate]);

  return (
    <AuthLayout
      heading={errorMessage ? 'Google sign-in failed' : 'Completing sign-in'}
      subtitle={
        errorMessage
          ? 'We could not sign you in with Google.'
          : 'Verifying your Google credentials with TeamFlow AI...'
      }
    >
      {errorMessage ? (
        <div className="space-y-4">
          <AuthAlert type="error" message={errorMessage} />
          <Link
            to="/login"
            className="w-full h-10 px-4 rounded-lg text-xs font-medium text-white bg-zinc-900 hover:bg-black transition-colors flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Sign In
          </Link>
        </div>
      ) : (
        <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#0070F3]" />
          <p className="text-xs text-zinc-500">Securing your workspace session...</p>
        </div>
      )}
    </AuthLayout>
  );
};

export default GoogleCallback;
