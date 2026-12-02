import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AuthLayout,
  AuthInput,
  AuthButton,
  AuthAlert,
} from '../components/auth';
import { authService } from '../services/auth';
import { ArrowLeft, CheckCircle2, Loader2, ShieldAlert } from 'lucide-react';

export const ResetPassword: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();

  const [isValidating, setIsValidating] = useState(true);
  const [isTokenValid, setIsTokenValid] = useState(false);
  const [tokenMessage, setTokenMessage] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<{
    newPassword?: string;
    confirmPassword?: string;
    general?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    const checkToken = async () => {
      if (!token.trim()) {
        setIsTokenValid(false);
        setTokenMessage('Missing password reset token. Please request a new reset link from the login page.');
        setIsValidating(false);
        return;
      }

      try {
        const res = await authService.validateResetToken(token);
        setIsTokenValid(res.valid);
        if (!res.valid) {
          setTokenMessage(res.message);
        }
      } catch (err: any) {
        setIsTokenValid(false);
        setTokenMessage(
          err?.response?.data?.detail ||
            'Unable to validate your reset link. It may have expired or already been used.'
        );
      } finally {
        setIsValidating(false);
      }
    };

    checkToken();
  }, [token]);

  const validateForm = (): boolean => {
    const nextErrors: { newPassword?: string; confirmPassword?: string } = {};

    if (!newPassword) {
      nextErrors.newPassword = 'New password is required.';
    } else if (newPassword.length < 8) {
      nextErrors.newPassword = 'Password must be at least 8 characters.';
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your new password.';
    } else if (newPassword !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      await authService.resetPassword(token, newPassword);
      setIsSuccess(true);
      setTimeout(() => {
        navigate('/login?reset=success', { replace: true });
      }, 1500);
    } catch (err: any) {
      const detail =
        err?.response?.data?.detail ||
        'Reset link is invalid, expired, or has already been used.';
      setErrors({ general: detail });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      heading="Set a new password"
      subtitle="Choose a strong password for your TeamFlow AI account."
    >
      {isValidating ? (
        <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#0070F3]" />
          <p className="text-xs text-zinc-500">Verifying your reset link...</p>
        </div>
      ) : isSuccess ? (
        <div className="py-4 space-y-4 text-center">
          <div className="mx-auto w-11 h-11 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-zinc-900">Password updated</h3>
            <p className="text-xs text-zinc-500">
              Your password has been changed successfully. Redirecting you to sign in...
            </p>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#0070F3] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Sign In
          </Link>
        </div>
      ) : !isTokenValid ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-red-50 border border-red-200/80 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-xs font-semibold text-red-900">Invalid or expired reset link</h3>
              <p className="text-xs text-red-700 mt-1 leading-relaxed">
                {tokenMessage || 'This password reset link cannot be used. Please request a new link.'}
              </p>
            </div>
          </div>

          <Link
            to="/login"
            className="w-full h-10 px-4 rounded-lg text-xs font-medium text-white bg-zinc-900 hover:bg-black transition-colors flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Sign In
          </Link>
        </div>
      ) : (
        <>
          {errors.general && (
            <AuthAlert
              type="error"
              message={errors.general}
              onDismiss={() => setErrors((prev) => ({ ...prev, general: undefined }))}
            />
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <AuthInput
              label="New password"
              isPassword
              name="newPassword"
              required
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (errors.newPassword) setErrors((prev) => ({ ...prev, newPassword: undefined }));
              }}
              error={errors.newPassword}
            />

            <AuthInput
              label="Confirm new password"
              isPassword
              name="confirmPassword"
              required
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (errors.confirmPassword)
                  setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
              }}
              error={errors.confirmPassword}
            />

            <div className="pt-2">
              <AuthButton type="submit" isLoading={isSubmitting}>
                Update Password
              </AuthButton>
            </div>
          </form>

          <div className="mt-6 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign In
            </Link>
          </div>
        </>
      )}
    </AuthLayout>
  );
};

export default ResetPassword;
