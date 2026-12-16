import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DailyPlanStatus, WorkspaceType } from '@daynex/contracts';
import { Badge, Button, Card, StateView } from '@daynex/ui';
import { apiRequest, ApiClientError } from '../../lib/api-client';

interface PlanItemDto {
  id: string;
  taskId: string | null;
  title: string;
  workspaceType: WorkspaceType;
  scheduledStart: string;
  scheduledEnd: string;
  estimatedMinutes: number;
  reason: string | null;
  isBreak: boolean;
}

interface DailyPlanDto {
  id: string;
  planDate: string;
  status: DailyPlanStatus;
  warnings: string[];
  unscheduled: { taskId: string; title: string; reason: string }[];
  items: PlanItemDto[];
}

export const DailyPlannerView: React.FC = () => {
  const queryClient = useQueryClient();
  const [taskTitle, setTaskTitle] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState(45);
  const [priority, setPriority] = useState(3);
  const [error, setError] = useState<string | null>(null);

  const planQuery = useQuery({
    queryKey: ['daily-plan', 'today'],
    queryFn: () => apiRequest<DailyPlanDto | null>('/plans/today'),
  });

  const createTaskMutation = useMutation({
    mutationFn: () =>
      apiRequest('/study-tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: taskTitle,
          estimatedMinutes: Number(estimatedMinutes),
          priority: Number(priority),
        }),
      }),
    onSuccess: () => {
      setTaskTitle('');
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['study-tasks'] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : 'Failed to add task'),
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      apiRequest<DailyPlanDto>('/plans/generate', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
    onSuccess: (plan) => {
      queryClient.setQueryData(['daily-plan', 'today'], plan);
    },
  });

  const confirmMutation = useMutation({
    mutationFn: (planId: string) =>
      apiRequest<DailyPlanDto>(`/plans/${planId}/confirm`, { method: 'POST' }),
    onSuccess: (plan) => {
      queryClient.setQueryData(['daily-plan', 'today'], plan);
    },
  });

  const rescheduleMutation = useMutation({
    mutationFn: () =>
      apiRequest<DailyPlanDto>('/plans/reschedule-missed', { method: 'POST' }),
    onSuccess: (plan) => {
      queryClient.setQueryData(['daily-plan', 'today'], plan);
    },
  });

  const removeItemMutation = useMutation({
    mutationFn: ({ planId, itemId }: { planId: string; itemId: string }) =>
      apiRequest<DailyPlanDto>(`/plans/${planId}/items/${itemId}`, { method: 'DELETE' }),
    onSuccess: (plan) => {
      queryClient.setQueryData(['daily-plan', 'today'], plan);
    },
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <Badge tone="accent">SCHEDULING ENGINE</Badge>
          <h1 style={{ margin: '8px 0 4px', fontSize: '1.5rem' }}>Daily Planner</h1>
          <p style={{ margin: 0, color: 'var(--dnx-text-secondary)', fontSize: '0.9rem' }}>
            Deterministic, conflict-free daily schedule proposal with review and confirmation.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <Button
            variant="secondary"
            onClick={() => rescheduleMutation.mutate()}
            disabled={rescheduleMutation.isPending}
          >
            Reschedule Missed
          </Button>
          <Button
            onClick={() => generateMutation.mutate()}
            disabled={generateMutation.isPending}
          >
            {generateMutation.isPending ? 'Generating...' : 'Generate Plan'}
          </Button>
        </div>
      </div>

      <Card>
        <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Quick-Add Study Task</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createTaskMutation.mutate();
          }}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'flex-end' }}
        >
          <label style={{ flex: '2 1 260px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
            <span>Task Title</span>
            <input
              required
              minLength={2}
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g. Implement BullMQ retry policy"
              style={{
                padding: '9px 12px',
                borderRadius: '6px',
                border: '1px solid var(--dnx-border-strong)',
                background: 'var(--dnx-bg-canvas)',
                color: 'var(--dnx-text-primary)',
              }}
            />
          </label>
          <label style={{ width: '110px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
            <span>Minutes</span>
            <input
              type="number"
              min={5}
              max={360}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
              style={{
                padding: '9px 10px',
                borderRadius: '6px',
                border: '1px solid var(--dnx-border-strong)',
                background: 'var(--dnx-bg-canvas)',
                color: 'var(--dnx-text-primary)',
              }}
            />
          </label>
          <label style={{ width: '100px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
            <span>Priority (1-5)</span>
            <input
              type="number"
              min={1}
              max={5}
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
              style={{
                padding: '9px 10px',
                borderRadius: '6px',
                border: '1px solid var(--dnx-border-strong)',
                background: 'var(--dnx-bg-canvas)',
                color: 'var(--dnx-text-primary)',
              }}
            />
          </label>
          <Button type="submit" variant="secondary" disabled={createTaskMutation.isPending}>
            Add Task
          </Button>
        </form>
        {error ? (
          <div role="alert" style={{ marginTop: '8px', color: 'var(--dnx-status-danger)', fontSize: '0.84rem' }}>
            {error}
          </div>
        ) : null}
      </Card>

      {planQuery.isLoading ? (
        <StateView kind="loading" title="Loading today's schedule" />
      ) : planQuery.isError ? (
        <StateView kind="error" title="Could not load schedule" description={planQuery.error.message} />
      ) : !planQuery.data ? (
        <StateView
          kind="empty"
          title="No plan generated for today"
          description="Add study tasks above and click Generate Plan to build your schedule."
          actionLabel="Generate Plan"
          onAction={() => generateMutation.mutate()}
        />
      ) : (
        <Card elevated>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Today&apos;s Schedule</h2>
              <Badge tone={planQuery.data.status === DailyPlanStatus.CONFIRMED ? 'success' : 'warning'}>
                {planQuery.data.status}
              </Badge>
            </div>
            {planQuery.data.status === DailyPlanStatus.PROPOSED ? (
              <Button
                onClick={() => confirmMutation.mutate(planQuery.data!.id)}
                disabled={confirmMutation.isPending}
              >
                Confirm Schedule
              </Button>
            ) : null}
          </div>

          {planQuery.data.warnings.length > 0 ? (
            <div style={{ marginBottom: '12px', padding: '10px 12px', borderRadius: '6px', backgroundColor: 'rgba(224,164,75,0.12)', fontSize: '0.84rem', color: 'var(--dnx-status-warning)' }}>
              {planQuery.data.warnings.map((w, idx) => (
                <div key={idx}>{w}</div>
              ))}
            </div>
          ) : null}

          {planQuery.data.items.length === 0 ? (
            <StateView
              kind="empty"
              title="No sessions fit in today's windows"
              description="Check unscheduled items below or adjust your study windows in Settings."
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {planQuery.data.items.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '12px 14px',
                    borderRadius: '8px',
                    border: '1px solid var(--dnx-border-subtle)',
                    backgroundColor: item.isBreak ? 'rgba(255,255,255,0.02)' : 'var(--dnx-bg-canvas)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--dnx-accent)', fontFamily: 'var(--dnx-font-mono)' }}>
                      {item.scheduledStart.slice(11, 16)} – {item.scheduledEnd.slice(11, 16)} UTC ({item.estimatedMinutes}m)
                    </div>
                    <div style={{ fontWeight: 600, marginTop: '2px' }}>{item.title}</div>
                    {item.reason ? (
                      <div style={{ fontSize: '0.78rem', color: 'var(--dnx-text-secondary)', marginTop: '2px' }}>
                        {item.reason}
                      </div>
                    ) : null}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Badge tone="neutral">{item.isBreak ? 'BREAK' : item.workspaceType}</Badge>
                    {planQuery.data?.status === DailyPlanStatus.PROPOSED ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          removeItemMutation.mutate({ planId: planQuery.data!.id, itemId: item.id })
                        }
                      >
                        Remove
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}

          {planQuery.data.unscheduled.length > 0 ? (
            <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid var(--dnx-border-subtle)' }}>
              <h3 style={{ margin: '0 0 8px', fontSize: '0.9rem', color: 'var(--dnx-text-secondary)' }}>
                Unscheduled / Deferred Tasks ({planQuery.data.unscheduled.length})
              </h3>
              {planQuery.data.unscheduled.map((u) => (
                <div key={u.taskId} style={{ fontSize: '0.82rem', color: 'var(--dnx-text-muted)', marginBottom: '4px' }}>
                  • <strong>{u.title}</strong>: {u.reason}
                </div>
              ))}
            </div>
          ) : null}
        </Card>
      )}
    </div>
  );
};
