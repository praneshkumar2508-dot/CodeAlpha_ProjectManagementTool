import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Badge, { StatusBadge, PriorityBadge } from '../components/common/Badge';

describe('Badge Component Suite', () => {
  it('renders children text correctly', () => {
    render(<Badge variant="indigo">TeamFlow AI</Badge>);
    expect(screen.getByText('TeamFlow AI')).toBeDefined();
  });

  it('renders status badges with appropriate labels', () => {
    const { rerender } = render(<StatusBadge status="COMPLETED" />);
    expect(screen.getByText('Completed')).toBeDefined();

    rerender(<StatusBadge status="IN_PROGRESS" />);
    expect(screen.getByText('In Progress')).toBeDefined();

    rerender(<StatusBadge status="BLOCKED" />);
    expect(screen.getByText('Blocked')).toBeDefined();
  });

  it('renders priority badges with appropriate labels', () => {
    const { rerender } = render(<PriorityBadge priority="URGENT" />);
    expect(screen.getByText('Urgent')).toBeDefined();

    rerender(<PriorityBadge priority="HIGH" />);
    expect(screen.getByText('High')).toBeDefined();

    rerender(<PriorityBadge priority="MEDIUM" />);
    expect(screen.getByText('Medium')).toBeDefined();

    rerender(<PriorityBadge priority="LOW" />);
    expect(screen.getByText('Low')).toBeDefined();
  });
});
