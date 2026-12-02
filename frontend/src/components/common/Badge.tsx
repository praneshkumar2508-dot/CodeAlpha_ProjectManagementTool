import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'error' | 'indigo' | 'violet' | 'cyan' | 'slate';
  size?: 'sm' | 'md';
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  size = 'md',
}) => {
  const variantStyles = {
    default: 'bg-zinc-100 text-zinc-700 border-zinc-200',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    warning: 'bg-amber-50 text-amber-700 border-amber-200/80',
    error: 'bg-red-50 text-red-700 border-red-200/80',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    violet: 'bg-purple-50 text-purple-700 border-purple-200/80',
    cyan: 'bg-blue-50 text-[#0070F3] border-blue-200/80',
    slate: 'bg-zinc-100 text-zinc-700 border-zinc-200',
  };

  const sizeStyles = {
    sm: 'text-[10px] px-2 py-0.5 font-medium',
    md: 'text-xs px-2.5 py-1 font-medium',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${variantStyles[variant]} ${sizeStyles[size]}`}
    >
      {children}
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: string }> = ({ priority }) => {
  switch (priority) {
    case 'URGENT':
      return (
        <Badge variant="error" size="sm">
          <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
          Urgent
        </Badge>
      );
    case 'HIGH':
      return (
        <Badge variant="warning" size="sm">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
          High
        </Badge>
      );
    case 'MEDIUM':
      return (
        <Badge variant="indigo" size="sm">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
          Medium
        </Badge>
      );
    case 'LOW':
    default:
      return (
        <Badge variant="default" size="sm">
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
          Low
        </Badge>
      );
  }
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  switch (status) {
    case 'COMPLETED':
      return (
        <Badge variant="success" size="sm">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
          Completed
        </Badge>
      );
    case 'IN_PROGRESS':
      return (
        <Badge variant="cyan" size="sm">
          <span className="w-1.5 h-1.5 rounded-full bg-[#0070F3]" />
          In Progress
        </Badge>
      );
    case 'IN_REVIEW':
      return (
        <Badge variant="violet" size="sm">
          <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
          In Review
        </Badge>
      );
    case 'BLOCKED':
      return (
        <Badge variant="error" size="sm">
          <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
          Blocked
        </Badge>
      );
    case 'TODO':
    default:
      return (
        <Badge variant="default" size="sm">
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
          To Do
        </Badge>
      );
  }
};

export default Badge;
