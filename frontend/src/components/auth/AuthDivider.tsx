import React from 'react';

interface AuthDividerProps {
  label?: string;
}

export const AuthDivider: React.FC<AuthDividerProps> = ({ label = 'OR' }) => {
  return (
    <div className="relative my-5 flex items-center justify-center">
      <div className="w-full border-t border-zinc-200" />
      <span className="absolute bg-white px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
        {label}
      </span>
    </div>
  );
};
