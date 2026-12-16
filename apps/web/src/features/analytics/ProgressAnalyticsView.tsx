import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Card, StateView } from '@daynex/ui';
import { apiRequest } from '../../lib/api-client';

interface AnalyticsOverviewDto {
  totalStudyMinutes: number;
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
  quizAttemptsCount: number;
  averageQuizScore: number | null;
  streakDays: number;
  pathProgress: Array<{
    id: string;
    title: string;
    totalTopics: number;
    completedTopics: number;
    progressPercent: number;
  }>;
}

export const ProgressAnalyticsView: React.FC = () => {
  const query = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: () => apiRequest<AnalyticsOverviewDto>('/analytics/overview'),
  });

  if (query.isLoading) return <StateView kind="loading" title="Calculating analytics" />;
  if (query.isError) return <StateView kind="error" title="Could not load analytics" description={query.error.message} />;
  if (!query.data) return <StateView kind="empty" title="No analytics available" />;

  const d = query.data;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <Badge tone="accent">PROGRESS ANALYTICS</Badge>
        <h1 style={{ margin: '8px 0 4px', fontSize: '1.5rem' }}>Learning Telemetry</h1>
        <p style={{ margin: 0, color: 'var(--dnx-text-secondary)', fontSize: '0.9rem' }}>
          Study volume, task completion, quiz retention, and learning path momentum.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
        <Card elevated>
          <div style={{ fontSize: '0.78rem', color: 'var(--dnx-text-secondary)' }}>Total Study Time</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '6px', color: 'var(--dnx-accent)' }}>
            {d.totalStudyMinutes} min
          </div>
        </Card>
        <Card elevated>
          <div style={{ fontSize: '0.78rem', color: 'var(--dnx-text-secondary)' }}>Task Completion</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '6px' }}>
            {d.completionRate}%
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--dnx-text-muted)' }}>
            {d.completedTasks} / {d.totalTasks} tasks
          </div>
        </Card>
        <Card elevated>
          <div style={{ fontSize: '0.78rem', color: 'var(--dnx-text-secondary)' }}>Avg Quiz Score</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '6px' }}>
            {d.averageQuizScore !== null ? `${d.averageQuizScore}%` : '—'}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--dnx-text-muted)' }}>
            {d.quizAttemptsCount} attempts
          </div>
        </Card>
        <Card elevated>
          <div style={{ fontSize: '0.78rem', color: 'var(--dnx-text-secondary)' }}>Active Streak</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '6px' }}>
            {d.streakDays} days
          </div>
        </Card>
      </div>

      <Card>
        <h2 style={{ margin: '0 0 12px', fontSize: '1.05rem' }}>Learning Path Progress</h2>
        {d.pathProgress.length === 0 ? (
          <StateView kind="empty" title="No learning paths yet" description="Create a learning path to track topic completion." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {d.pathProgress.map((p) => (
              <div key={p.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', marginBottom: '4px' }}>
                  <strong>{p.title}</strong>
                  <span>
                    {p.completedTopics}/{p.totalTopics} topics ({p.progressPercent}%)
                  </span>
                </div>
                <div style={{ height: '8px', borderRadius: '999px', backgroundColor: 'var(--dnx-bg-canvas)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${p.progressPercent}%`,
                      height: '100%',
                      backgroundColor: 'var(--dnx-accent)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
