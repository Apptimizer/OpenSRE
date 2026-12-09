import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatCard } from './StatCard';

describe('StatCard', () => {
  it('renders label and value', () => {
    render(<StatCard label="Active tokens" value={3} />);
    expect(screen.getByText('Active tokens')).toBeInTheDocument();
    expect(screen.getByText('3')).toHaveClass('text-slate-700');
  });

  it('applies the tone class to the value only', () => {
    render(<StatCard label="Revoked" value={2} tone="danger" />);
    expect(screen.getByText('2')).toHaveClass('text-rose-600');
    expect(screen.getByText('Revoked')).not.toHaveClass('text-rose-600');
  });
});
