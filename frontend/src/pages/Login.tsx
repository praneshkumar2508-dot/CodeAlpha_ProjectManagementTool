import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/auth';
import {
  AuthLayout,
  AuthInput,
  AuthButton,
  SocialAuthButton,
  AuthDivider,
  AuthAlert,
} from '../components/auth';
import { KeyRound } from 'lucide-react';

export const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState<{ email?: string; password?: string; general?: string }>({});
  const [isLoading, setIsLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotSubmitted, setForgotSubmitted] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const remembered = localStorage.getItem('teamflow_remember_email');
    if (remembered) {
      setEmail(remembered);
    }
    const errParam = searchParams.get('error');
    const resetParam = searchParams.get('reset');
    if (errParam) {
      setErrors({ general: errParam });
      setSearchParams({}, { replace: true });
    } else if (resetParam === 'success') {
      setSuccessMessage('Your password has been reset. Please sign in with your new password.');
      setSearchParams({}, { replace: true });
    }
  }, []);

  const validate = (): boolean => {
    const newErrors: { email?: string; password?: string } = {};

    if (!email.trim()) {
      newErrors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      newErrors.password = 'Password is required.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setErrors({});

    if (!validate()) return;

    setIsLoading(true);

    try {
      await login(email.trim(), password);
      if (rememberMe) {
        localStorage.setItem('teamflow_remember_email', email.trim());
      } else {
        localStorage.removeItem('teamflow_remember_email');
      }
      navigate('/dashboard');
    } catch (err: any) {
      const detail =
        err.response?.data?.detail ||
        'Invalid credentials. Please verify your email and password.';
      setErrors({ general: detail });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('password123');
    setErrors({});
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);

    const trimmedEmail = forgotEmail.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setForgotError('Please enter a valid work email address to receive reset instructions.');
      return;
    }

    setForgotSubmitted(true);
    try {
      const res = await authService.forgotPassword(trimmedEmail);
      setShowForgotModal(false);
      setSuccessMessage(res.message);
    } catch (err: any) {
      const detail =
        err?.response?.data?.detail ||
        'Unable to send password reset email right now. Please try again later.';
      setForgotError(detail);
    } finally {
      setForgotSubmitted(false);
    }
  };

  return (
    <AuthLayout
      heading="Welcome back"
      subtitle="Sign in to continue to your workspace."
    >
      {errors.general && (
        <AuthAlert
          type="error"
          message={errors.general}
          onDismiss={() => setErrors((prev) => ({ ...prev, general: undefined }))}
        />
      )}

      {successMessage && (
        <AuthAlert
          type="success"
          message={successMessage}
          onDismiss={() => setSuccessMessage(null)}
        />
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Email Input */}
        <AuthInput
          label="Email address"
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder="name@company.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
          }}
          error={errors.email}
        />

        {/* Password Input */}
        <AuthInput
          label="Password"
          isPassword
          name="password"
          required
          autoComplete="current-password"
          placeholder="••••••••••••"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
          }}
          error={errors.password}
          rightAction={
            <button
              type="button"
              onClick={() => {
                setForgotEmail(email);
                setShowForgotModal(true);
              }}
              className="text-xs text-[#0070F3] hover:text-[#0051b3] font-medium transition-colors"
            >
              Forgot password?
            </button>
          }
        />

        {/* Remember Me Checkbox */}
        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-zinc-300 text-zinc-900 focus:ring-[#0070F3] focus:ring-offset-0 focus:ring-2 cursor-pointer"
            />
            <span className="text-xs text-zinc-600 font-normal">
              Remember me on this device
            </span>
          </label>
        </div>

        {/* Sign In Button */}
        <div className="pt-2">
          <AuthButton type="submit" isLoading={isLoading}>
            Sign In
          </AuthButton>
        </div>
      </form>

      {/* Divider */}
      <AuthDivider label="OR CONTINUE WITH" />

      {/* Google SSO Button */}
      <SocialAuthButton label="Continue with Google" />

      {/* Quick Role Login for Local Development / Explicit Demo Mode Only */}
      {(import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true') && (
        <div className="mt-6 pt-5 border-t border-zinc-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-zinc-400" />
              Quick Role Switcher
            </span>
            <span className="text-[10px] text-zinc-400">password123</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleSelectDemo('admin@teamflow.ai')}
              className="py-1.5 px-2 text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-zinc-100 hover:text-zinc-900 rounded-md border border-zinc-200/80 transition-colors text-center"
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => handleSelectDemo('manager@teamflow.ai')}
              className="py-1.5 px-2 text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-zinc-100 hover:text-zinc-900 rounded-md border border-zinc-200/80 transition-colors text-center"
            >
              Manager
            </button>
            <button
              type="button"
              onClick={() => handleSelectDemo('frontend@teamflow.ai')}
              className="py-1.5 px-2 text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-zinc-100 hover:text-zinc-900 rounded-md border border-zinc-200/80 transition-colors text-center"
            >
              Member
            </button>
          </div>
        </div>
      )}

      {/* Footer Navigation Link */}
      <div className="mt-6 text-center text-xs text-zinc-500">
        Don&apos;t have an account?{' '}
        <Link
          to="/signup"
          className="font-medium text-[#0070F3] hover:text-[#0051b3] hover:underline transition-colors"
        >
          Create an account
        </Link>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white w-full max-w-sm rounded-xl border border-zinc-200 shadow-xl p-6 relative">
            <h3 className="text-lg font-bold !text-zinc-900 mb-1">
              Reset your password
            </h3>
            <p className="text-xs text-zinc-500 mb-4">
              Enter your work email address and we&apos;ll send you a link to reset your password.
            </p>

            <form onSubmit={handleForgotPassword} className="space-y-4">
              {forgotError && (
                <AuthAlert
                  type="error"
                  message={forgotError}
                  onDismiss={() => setForgotError(null)}
                />
              )}

              <AuthInput
                label="Work Email"
                type="email"
                required
                placeholder="name@company.com"
                value={forgotEmail}
                onChange={(e) => {
                  setForgotEmail(e.target.value);
                  if (forgotError) setForgotError(null);
                }}
              />

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowForgotModal(false);
                    setForgotError(null);
                  }}
                  className="flex-1 h-9 px-3 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <AuthButton
                  type="submit"
                  isLoading={forgotSubmitted}
                  className="flex-1 h-9 text-xs"
                >
                  Send Reset Link
                </AuthButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </AuthLayout>
  );
};

export default Login;
