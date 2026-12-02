import React from 'react';
import { Loader2 } from 'lucide-react';

interface AuthButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean;
  variant?: 'primary' | 'secondary' | 'outline';
}

export const AuthButton: React.FC<AuthButtonProps> = ({
  children,
  isLoading = false,
  variant = 'primary',
  disabled,
  className = '',
  ...props
}) => {
  const baseStyles =
    'w-full h-10 px-4 rounded-lg font-medium text-sm flex items-center justify-center gap-2 transition-all duration-150 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed select-none';

  const variants = {
    primary:
      'bg-zinc-900 hover:bg-black text-white active:scale-[0.99] shadow-sm focus:ring-4 focus:ring-[#0070F3]/20',
    secondary:
      'bg-zinc-100 hover:bg-zinc-200 text-zinc-900 active:scale-[0.99] focus:ring-4 focus:ring-zinc-300/40',
    outline:
      'bg-white hover:bg-zinc-50 border border-zinc-200 hover:border-zinc-300 text-zinc-800 shadow-sm active:scale-[0.99] focus:ring-4 focus:ring-[#0070F3]/15',
  };

  return (
    <button
      disabled={disabled || isLoading}
      className={`${baseStyles} ${variants[variant]} ${className}`}
      {...props}
    >
      {isLoading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin text-current" />
          <span>Processing...</span>
        </>
      ) : (
        children
      )}
    </button>
  );
};
