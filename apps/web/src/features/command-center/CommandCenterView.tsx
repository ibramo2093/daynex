import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { StudySessionOutcome, StudyTaskStatus } from '@daynex/contracts';
import { Badge, Button, Card, StateView } from '@daynex/ui';
import { apiRequest } from '../../lib/api-client';

interface StudyTaskDto {
  id: string;
  title: string;
  estimatedMinutes: number;
  status: StudyTaskStatus;
  startPage: number | null;
  endPage: number | null;
  resource: { id: string; title: string; type: string; canonicalUrl: string | null } | null;
}

interface ActiveSessionDto {
  id: string;
  taskId: string;
  startedAt: string;
  task: StudyTaskDto;
}

export const CommandCenterView: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeSession, setActiveSession] = useState<ActiveSessionDto | null>(null);
  const [sessionNotes, setSessionNotes] = useState('');

  const tasksQuery = useQuery({
    queryKey: ['study-tasks'],
    queryFn: () => apiRequest<StudyTaskDto[]>('/study-tasks'),
  });

  const startMutation = useMutation({
    mutationFn: (taskId: string) =>
      apiRequest<ActiveSessionDto>('/study-sessions', {
        method: 'POST',
        body: JSON.stringify({ taskId }),
      }),
    onSuccess: (session) => {
      setActiveSession(session);
      void queryClient.invalidateQueries({ queryKey: ['study-tasks'] });
    },
  });

  const finishMutation = useMutation({
    mutationFn: ({ sessionId, outcome }: { sessionId: string; outcome: StudySessionOutcome }) =>
      apiRequest(`/study-sessions/${sessionId}/complete`, {
        method: 'PATCH',
        body: JSON.stringify({ outcome, notes: sessionNotes || undefined }),
      }),
    onSuccess: () => {
      setActiveSession(null);
      setSessionNotes('');
      void queryClient.invalidateQueries({ queryKey: ['study-tasks'] });
    },
  });

  const tasks = tasksQuery.data ?? [];
  const completedCount = tasks.filter((t) => t.status === StudyTaskStatus.COMPLETED).length;
  const pendingTasks = tasks.filter(
    (t) => t.status === StudyTaskStatus.PENDING || t.status === StudyTaskStatus.IN_PROGRESS,
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <Badge tone="accent">COMMAND CENTER</Badge>
          <h1 style={{ margin: '8px 0 4px', fontSize: '1.5rem' }}>Today&apos;s Execution</h1>
          <p style={{ margin: 0, color: 'var(--dnx-text-secondary)', fontSize: '0.9rem' }}>
            {completedCount} of {tasks.length} tasks completed · Stay focused on your next action.
          </p>
        </div>
        <Link to="/planner" style={{ textDecoration: 'none' }}>
          <Button variant="secondary">Open Daily Planner</Button>
        </Link>
      </div>

      {activeSession ? (
        <Card elevated style={{ borderColor: 'var(--dnx-accent-border)' }}>
          <Badge tone="accent">ACTIVE SESSION</Badge>
          <h2 style={{ margin: '8px 0 4px', fontSize: '1.15rem' }}>{activeSession.task.title}</h2>
          <p style={{ margin: '0 0 12px', fontSize: '0.84rem', color: 'var(--dnx-text-secondary)' }}>
            Started at {new Date(activeSession.startedAt).toLocaleTimeString()} · Est.{' '}
            {activeSession.task.estimatedMinutes} min
          </p>
          <textarea
            value={sessionNotes}
            onChange={(e) => setSessionNotes(e.target.value)}
            placeholder="Session notes or key takeaways..."
            rows={2}
            style={{
              width: '100%',
              padding: '8px 10px',
              borderRadius: '6px',
              border: '1px solid var(--dnx-border-strong)',
              background: 'var(--dnx-bg-canvas)',
              color: 'var(--dnx-text-primary)',
              marginBottom: '12px',
            }}
          />
          <div style={{ display: 'flex', gap: '10px' }}>
            <Button
              onClick={() =>
                finishMutation.mutate({
                  sessionId: activeSession.id,
                  outcome: StudySessionOutcome.COMPLETED,
                })
              }
            >
              Complete Session
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                finishMutation.mutate({
                  sessionId: activeSession.id,
                  outcome: StudySessionOutcome.PAUSED,
                })
              }
            >
              Pause
            </Button>
            <Button
              variant="ghost"
              onClick={() =>
                finishMutation.mutate({
                  sessionId: activeSession.id,
                  outcome: StudySessionOutcome.SKIPPED,
                })
              }
            >
              Skip
            </Button>
          </div>
        </Card>
      ) : null}

      {tasksQuery.isLoading ? (
        <StateView kind="loading" title="Loading today's tasks" />
      ) : tasksQuery.isError ? (
        <StateView kind="error" title="Could not load tasks" description={tasksQuery.error.message} />
      ) : pendingTasks.length === 0 ? (
        <StateView
          kind="empty"
          title="No pending study tasks"
          description="Add tasks in the Daily Planner or create a Learning Path to begin."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {pendingTasks.map((task) => (
            <Card key={task.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <div>
                <div style={{ fontWeight: 600 }}>{task.title}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--dnx-text-secondary)', marginTop: '4px' }}>
                  {task.estimatedMinutes} min
                  {task.startPage && task.endPage ? ` · PDF pp. ${task.startPage}–${task.endPage}` : ''}
                  {task.resource ? ` · Source: ${task.resource.title}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Badge tone={task.status === StudyTaskStatus.IN_PROGRESS ? 'accent' : 'neutral'}>
                  {task.status}
                </Badge>
                <Button
                  size="sm"
                  onClick={() => startMutation.mutate(task.id)}
                  disabled={Boolean(activeSession) || startMutation.isPending}
                >
                  Start
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
