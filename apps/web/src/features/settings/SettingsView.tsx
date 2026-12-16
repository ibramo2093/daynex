import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UserProfileDto } from '@daynex/contracts';
import { Badge, Button, Card } from '@daynex/ui';
import { apiRequest, ApiClientError } from '../../lib/api-client';

export const SettingsView: React.FC<{ user: UserProfileDto }> = ({ user }) => {
  const queryClient = useQueryClient();
  const [dailyStudyMinutes, setDailyStudyMinutes] = useState(
    user.preferences?.dailyStudyMinutes ?? 180,
  );
  const [programmingPercent, setProgrammingPercent] = useState(
    user.preferences?.trackBalance?.programmingPercent ?? 50,
  );
  const [timezone, setTimezone] = useState(user.timezone ?? 'UTC');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const institutePercent = 100 - programmingPercent;

  const saveMutation = useMutation({
    mutationFn: () =>
      apiRequest<UserProfileDto>('/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify({
          dailyStudyMinutes: Number(dailyStudyMinutes),
          timezone,
          trackBalance: {
            programmingPercent: Number(programmingPercent),
            institutePercent: Number(institutePercent),
          },
        }),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['me'], updated);
      setError(null);
      setSavedMsg('Preferences saved.');
    },
    onError: (err) => {
      setSavedMsg(null);
      setError(err instanceof ApiClientError ? err.message : 'Failed to save preferences');
    },
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <Badge tone="accent">SETTINGS & INTEGRATIONS</Badge>
        <h1 style={{ margin: '8px 0 4px', fontSize: '1.5rem' }}>System Configuration</h1>
        <p style={{ margin: 0, color: 'var(--dnx-text-secondary)', fontSize: '0.9rem' }}>
          Configure daily capacity, Programming vs. Institute track balance, and timezone.
        </p>
      </div>

      <Card elevated>
        <h2 style={{ margin: '0 0 14px', fontSize: '1.05rem' }}>Study Capacity & Track Balance</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '460px' }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.84rem' }}>
            <span>Daily Study Capacity (minutes)</span>
            <input
              type="number"
              min={15}
              max={720}
              value={dailyStudyMinutes}
              onChange={(e) => setDailyStudyMinutes(Number(e.target.value))}
              style={{
                padding: '9px 10px',
                borderRadius: '6px',
                border: '1px solid var(--dnx-border-strong)',
                background: 'var(--dnx-bg-canvas)',
                color: 'var(--dnx-text-primary)',
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.84rem' }}>
            <span>
              Track Balance: {programmingPercent}% Programming / {institutePercent}% Institute
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={programmingPercent}
              onChange={(e) => setProgrammingPercent(Number(e.target.value))}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.84rem' }}>
            <span>Timezone</span>
            <input
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              style={{
                padding: '9px 10px',
                borderRadius: '6px',
                border: '1px solid var(--dnx-border-strong)',
                background: 'var(--dnx-bg-canvas)',
                color: 'var(--dnx-text-primary)',
              }}
            />
          </label>

          {savedMsg ? <div style={{ color: 'var(--dnx-status-success)', fontSize: '0.84rem' }}>{savedMsg}</div> : null}
          {error ? <div role="alert" style={{ color: 'var(--dnx-status-danger)', fontSize: '0.84rem' }}>{error}</div> : null}

          <div>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Preferences'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
