import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ErrorState } from './ErrorState';

describe('ErrorState', () => {
  it('renders title and fallback message, and retries', () => {
    const onRetry = vi.fn();
    render(<ErrorState title="Couldn't load investigations" onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText("Couldn't load investigations")).toBeTruthy();
    expect(screen.getByText("The server didn't respond. Your data is safe.")).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows the error message when known', () => {
    render(<ErrorState title="Couldn't load tools" message="Upstream unavailable" />);
    expect(screen.getByText('Upstream unavailable')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
