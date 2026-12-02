import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface AuthInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helperText?: string;
  isPassword?: boolean;
  rightAction?: React.ReactNode;
}

export const AuthInput: React.FC<AuthInputProps> = ({
  label,
  error,
  helperText,
  isPassword = false,
  rightAction,
  id,
  type = 'text',
  className = '',
  required,
  ...props
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const inputId = id || label.toLowerCase().replace(/\s+/g, '-');
  const inputType = isPassword ? (showPassword ? 'text' : 'password') : type;

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-1.5">
        <label
          htmlFor={inputId}
          className="text-xs font-medium text-zinc-700 select-none flex items-center gap-1"
        >
          <span>{label}</span>
          {required && <span className="text-zinc-400 font-normal">*</span>}
        </label>
        {rightAction}
      </div>

      <div className="relative rounded-lg">
        <input
          id={inputId}
          type={inputType}
          required={required}
          className={`
            w-full h-10 px-3.5 text-sm text-zinc-900 bg-white
            border rounded-lg placeholder:text-zinc-400
            transition-colors duration-150 font-normal
            focus:outline-none
            ${
              error
                ? 'border-red-500 focus:border-red-500 focus:ring-4 focus:ring-red-500/10'
                : 'border-zinc-200 hover:border-zinc-300 focus:border-[#0070F3] focus:ring-4 focus:ring-[#0070F3]/10'
            }
            ${isPassword ? 'pr-10' : ''}
            ${className}
          `}
          {...props}
        />

        {isPassword && (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 focus:outline-none transition-colors p-1"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {error ? (
        <p className="mt-1.5 text-xs text-red-600 font-medium flex items-center gap-1">
          <span className="w-1 h-1 rounded-full bg-red-600 inline-block" />
          {error}
        </p>
      ) : helperText ? (
        <p className="mt-1.5 text-xs text-zinc-400">{helperText}</p>
      ) : null}
    </div>
  );
};
