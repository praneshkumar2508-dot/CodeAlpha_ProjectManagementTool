import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  AuthLayout,
  AuthInput,
  AuthButton,
  SocialAuthButton,
  AuthDivider,
  AuthAlert,
} from '../components/auth';
import { ShieldCheck } from 'lucide-react';

export const Signup: React.FC = () => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);

  const [errors, setErrors] = useState<{
    fullName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
    agreeTerms?: string;
    general?: string;
  }>({});

  const [isLoading, setIsLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const { register } = useAuth();
  const navigate = useNavigate();

  const validate = (): boolean => {
    const newErrors: {
      fullName?: string;
      email?: string;
      password?: string;
      confirmPassword?: string;
      agreeTerms?: string;
    } = {};

    if (!fullName.trim()) {
      newErrors.fullName = 'Full name is required.';
    }

    if (!email.trim()) {
      newErrors.email = 'Work email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = 'Please enter a valid work email address.';
    }

    if (!password) {
      newErrors.password = 'Password is required.';
    } else if (password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters.';
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password.';
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match.';
    }

    if (!agreeTerms) {
      newErrors.agreeTerms = 'You must agree to the Terms and Conditions.';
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
      // Derive a clean, valid alphanumeric username from email or full name
      const baseUsername = email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '');
      const uniqueSuffix = Math.floor(100 + Math.random() * 900);
      const generatedUsername = baseUsername.length >= 3 ? baseUsername : `user_${uniqueSuffix}`;

      await register({
        full_name: fullName.trim(),
        username: generatedUsername,
        email: email.trim().toLowerCase(),
        password,
        role: 'PROJECT_MANAGER',
        department: 'Product & Engineering',
      });

      setSuccessMessage('Account created successfully! Launching onboarding welcome...');
      setTimeout(() => {
        navigate('/onboarding');
      }, 400);
    } catch (err: any) {
      const detail =
        err.response?.data?.detail ||
        'Registration failed. A user with this email or username may already exist.';
      setErrors({ general: detail });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      heading="Create your account"
      subtitle="Start collaborating with your team today."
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

      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        {/* Full Name */}
        <AuthInput
          label="Full name"
          type="text"
          name="fullName"
          required
          autoComplete="name"
          placeholder="e.g. Alex Rivera"
          value={fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
          }}
          error={errors.fullName}
        />

        {/* Work Email */}
        <AuthInput
          label="Work email"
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

        {/* Password */}
        <AuthInput
          label="Password"
          isPassword
          name="password"
          required
          autoComplete="new-password"
          placeholder="At least 6 characters"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
          }}
          error={errors.password}
          helperText={!errors.password ? 'Must be at least 6 characters long' : undefined}
        />

        {/* Confirm Password */}
        <AuthInput
          label="Confirm password"
          isPassword
          name="confirmPassword"
          required
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (errors.confirmPassword) {
              setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
            }
          }}
          error={errors.confirmPassword}
        />

        {/* Terms and Conditions Checkbox */}
        <div className="pt-1">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={agreeTerms}
              onChange={(e) => {
                setAgreeTerms(e.target.checked);
                if (errors.agreeTerms) {
                  setErrors((prev) => ({ ...prev, agreeTerms: undefined }));
                }
              }}
              className="mt-0.5 w-4 h-4 rounded border-zinc-300 text-zinc-900 focus:ring-[#0070F3] focus:ring-offset-0 focus:ring-2 cursor-pointer flex-shrink-0"
            />
            <span className="text-xs text-zinc-600 leading-tight">
              I agree to the{' '}
              <a
                href="#terms"
                onClick={(e) => {
                  e.preventDefault();
                  alert('Terms of Service: By signing up, you agree to fair use and workspace security policies.');
                }}
                className="text-[#0070F3] hover:underline font-medium"
              >
                Terms of Service
              </a>{' '}
              and{' '}
              <a
                href="#privacy"
                onClick={(e) => {
                  e.preventDefault();
                  alert('Privacy Policy: We never sell your team data. Encrypted in transit and at rest.');
                }}
                className="text-[#0070F3] hover:underline font-medium"
              >
                Privacy Policy
              </a>
              .
            </span>
          </label>
          {errors.agreeTerms && (
            <p className="mt-1 text-xs text-red-600 font-medium flex items-center gap-1">
              <span className="w-1 h-1 rounded-full bg-red-600 inline-block" />
              {errors.agreeTerms}
            </p>
          )}
        </div>

        {/* Create Account Button */}
        <div className="pt-2">
          <AuthButton type="submit" isLoading={isLoading}>
            Create Account
          </AuthButton>
        </div>
      </form>

      {/* Divider */}
      <AuthDivider label="OR CONTINUE WITH" />

      {/* Google Sign-up Button */}
      <SocialAuthButton label="Sign up with Google" />

      {/* Footer Navigation Link */}
      <div className="mt-6 text-center text-xs text-zinc-500">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-medium text-[#0070F3] hover:text-[#0051b3] hover:underline transition-colors"
        >
          Sign in
        </Link>
      </div>

      <div className="mt-6 pt-4 border-t border-zinc-100 flex items-center justify-center gap-1.5 text-[11px] text-zinc-400">
        <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
        <span>Enterprise-grade data encryption & privacy</span>
      </div>
    </AuthLayout>
  );
};

export default Signup;
