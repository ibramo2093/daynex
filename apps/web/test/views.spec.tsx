import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { StateView } from '@daynex/ui';
import { SettingsView } from '../src/features/settings/SettingsView';

afterEach(() => {
  cleanup();
});

describe('UI Accessibility & State Views', () => {
  it('renders accessible alert role for error StateView and status role for empty StateView', () => {
    render(
      <>
        <StateView kind="error" title="Network Error" description="Retry later" />
        <StateView kind="empty" title="Nothing Here" />
      </>,
    );

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('renders SettingsView with accessible labels and track balance slider', () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <SettingsView
            user={{
              id: 'u-1',
              email: 'a@b.com',
              name: 'Alex',
              timezone: 'UTC',
              createdAt: '2026-12-16T00:00:00Z',
              preferences: {
                dailyStudyMinutes: 180,
                preferredWindows: [],
                trackBalance: { programmingPercent: 60, institutePercent: 40 },
                reminderSettings: {},
              },
            }}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByLabelText(/Daily Study Capacity/i)).toBeTruthy();
    expect(screen.getByText(/60% Programming \/ 40% Institute/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save Preferences' })).toBeTruthy();
  });
});
