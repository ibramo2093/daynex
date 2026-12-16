import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { UserProfileDto } from '@daynex/contracts';
import { WorkspaceType } from '@daynex/contracts';
import { Badge, Button, Card, StateView } from '@daynex/ui';
import { apiRequest, ApiClientError } from './lib/api-client';
import { DarkShadowShell } from './shell/DarkShadowShell';
import { WorkspaceView } from './features/workspaces/WorkspaceView';
import { LearningPathsView } from './features/paths/LearningPathsView';
import { DailyPlannerView } from './features/planner/DailyPlannerView';
import { CommandCenterView } from './features/command-center/CommandCenterView';
import { PdfStudyManagerView } from './features/resources/PdfStudyManagerView';
import { VideoResourceManagerView } from './features/resources/VideoResourceManagerView';
import { QuizGeneratorView } from './features/quizzes/QuizGeneratorView';
import { AiStudyLabView } from './features/ai-lab/AiStudyLabView';
import { DriveManagerView } from './features/drive/DriveManagerView';
import { CourseDiscoveryView } from './features/discovery/CourseDiscoveryView';
import { ProgressAnalyticsView } from './features/analytics/ProgressAnalyticsView';
import { NotificationsView } from './features/notifications/NotificationsView';
import { SettingsView } from './features/settings/SettingsView';

function AuthScreen() {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (mode === 'register') {
        return apiRequest<{ user: UserProfileDto }>('/auth/register', {
          method: 'POST',
          body: JSON.stringify({ email, name, password }),
        });
      }
      return apiRequest<{ user: UserProfileDto }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
    },
    onSuccess: (data) => {
      setError(null);
      queryClient.setQueryData(['me'], data.user);
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Authentication failed');
    },
  });

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        background: 'var(--dnx-bg-canvas)',
      }}
    >
      <Card elevated style={{ width: '100%', maxWidth: '420px', padding: '28px' }}>
        <div style={{ marginBottom: '20px' }}>
          <Badge tone="accent">DAYNEX OS</Badge>
          <h1 style={{ margin: '10px 0 6px', fontSize: '1.5rem' }}>
            {mode === 'login' ? 'Sign in to DAYNEX' : 'Create DAYNEX Account'}
          </h1>
          <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--dnx-text-secondary)' }}>
            Personal Learning Operating System
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
        >
          {mode === 'register' ? (
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.85rem' }}>
              <span>Name</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Mercer"
                style={{
                  padding: '10px 12px',
                  borderRadius: '6px',
                  border: '1px solid var(--dnx-border-strong)',
                  background: 'var(--dnx-bg-canvas)',
                  color: 'var(--dnx-text-primary)',
                }}
              />
            </label>
          ) : null}

          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.85rem' }}>
            <span>Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="learner@daynex.local"
              style={{
                padding: '10px 12px',
                borderRadius: '6px',
                border: '1px solid var(--dnx-border-strong)',
                background: 'var(--dnx-bg-canvas)',
                color: 'var(--dnx-text-primary)',
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.85rem' }}>
            <span>Password</span>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{
                padding: '10px 12px',
                borderRadius: '6px',
                border: '1px solid var(--dnx-border-strong)',
                background: 'var(--dnx-bg-canvas)',
                color: 'var(--dnx-text-primary)',
              }}
            />
          </label>

          {error ? (
            <div role="alert" style={{ color: 'var(--dnx-status-danger)', fontSize: '0.85rem' }}>
              {error}
            </div>
          ) : null}

          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending
              ? 'Authenticating...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </Button>
        </form>

        <div style={{ marginTop: '16px', textAlign: 'center' }}>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setError(null);
              setMode(mode === 'login' ? 'register' : 'login');
            }}
          >
            {mode === 'login' ? 'Need an account? Register' : 'Already have an account? Sign in'}
          </Button>
        </div>
      </Card>
    </main>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => apiRequest<UserProfileDto>('/me'),
    retry: false,
  });

  const logoutMutation = useMutation({
    mutationFn: () => apiRequest('/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      queryClient.setQueryData(['me'], null);
    },
  });

  if (meQuery.isLoading) {
    return (
      <main style={{ padding: '40px', maxWidth: '480px', margin: '0 auto' }}>
        <StateView kind="loading" title="Booting DAYNEX" description="Checking active session..." />
      </main>
    );
  }

  if (!meQuery.data) {
    return <AuthScreen />;
  }

  return (
    <BrowserRouter>
      <DarkShadowShell user={meQuery.data} onLogout={() => logoutMutation.mutate()}>
        <Routes>
          <Route path="/" element={<CommandCenterView />} />
          <Route
            path="/programming"
            element={
              <WorkspaceView
                type={WorkspaceType.PROGRAMMING}
                title="Programming Workspace"
                subtitle="Manage technical tracks, specializations, projects, and engineering resources."
                namePlaceholder="e.g. DevOps & Cloud Engineering"
              />
            }
          />
          <Route
            path="/institute"
            element={
              <WorkspaceView
                type={WorkspaceType.INSTITUTE}
                title="Institute Workspace"
                subtitle="Manage academic subjects, lectures, exam dates, and revision plans."
                namePlaceholder="e.g. Operating Systems (CS-301)"
              />
            }
          />
          <Route path="/paths" element={<LearningPathsView />} />
          <Route path="/planner" element={<DailyPlannerView />} />
          <Route path="/pdf-study" element={<PdfStudyManagerView />} />
          <Route path="/videos" element={<VideoResourceManagerView />} />
          <Route path="/quizzes" element={<QuizGeneratorView />} />
          <Route path="/ai-lab" element={<AiStudyLabView />} />
          <Route path="/drive" element={<DriveManagerView />} />
          <Route path="/discovery" element={<CourseDiscoveryView />} />
          <Route path="/analytics" element={<ProgressAnalyticsView />} />
          <Route path="/notifications" element={<NotificationsView />} />
          <Route path="/settings" element={<SettingsView user={meQuery.data} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </DarkShadowShell>
    </BrowserRouter>
  );
}
