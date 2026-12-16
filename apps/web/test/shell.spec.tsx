import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { UserProfileDto } from '@daynex/contracts';
import { DarkShadowShell } from '../src/shell/DarkShadowShell';
import { NAV_ITEMS } from '../src/shell/nav-items';

afterEach(() => {
  cleanup();
});

const mockUser: UserProfileDto = {
  id: 'u-1',
  email: 'alex@daynex.local',
  name: 'Alex Mercer',
  timezone: 'UTC',
  createdAt: '2026-12-16T00:00:00Z',
  preferences: {
    dailyStudyMinutes: 180,
    preferredWindows: [],
    trackBalance: { programmingPercent: 50, institutePercent: 50 },
    reminderSettings: {},
  },
};

describe('DarkShadowShell Launcher', () => {
  it('renders all 14 application modules with accessible labels', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <DarkShadowShell user={mockUser} onLogout={vi.fn()}>
          <div>Content</div>
        </DarkShadowShell>
      </MemoryRouter>,
    );

    expect(NAV_ITEMS).toHaveLength(14);
    for (const item of NAV_ITEMS) {
      expect(screen.getByRole('link', { name: item.label })).toBeTruthy();
    }
  });

  it('collapses launcher to icon rail while preserving accessible labels', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <DarkShadowShell user={mockUser} onLogout={vi.fn()}>
          <div>Content</div>
        </DarkShadowShell>
      </MemoryRouter>,
    );

    const collapseBtn = screen.getByRole('button', { name: 'Collapse launcher' });
    fireEvent.click(collapseBtn);
    expect(screen.getByRole('button', { name: 'Expand launcher' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Command Center' })).toBeTruthy();
  });

  it('filters launcher items via search input', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <DarkShadowShell user={mockUser} onLogout={vi.fn()}>
          <div>Content</div>
        </DarkShadowShell>
      </MemoryRouter>,
    );

    const search = screen.getByLabelText('Search modules and resources');
    fireEvent.change(search, { target: { value: 'Drive' } });
    expect(screen.getByRole('link', { name: 'Google Drive Manager' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Quiz Generator' })).toBeNull();
  });
});
