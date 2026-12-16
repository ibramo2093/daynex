import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { WorkspaceType } from '@daynex/contracts';
import { Badge, Button, Card, StateView } from '@daynex/ui';
import { apiRequest, ApiClientError } from '../../lib/api-client';

interface WorkspaceSummary {
  id: string;
  type: WorkspaceType;
  name: string;
  description: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  _count?: {
    learningPaths: number;
    resources: number;
  };
}

export interface WorkspaceViewProps {
  type: WorkspaceType;
  title: string;
  subtitle: string;
  namePlaceholder: string;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({
  type,
  title,
  subtitle,
  namePlaceholder,
}) => {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const queryKey = ['workspaces', type];
  const workspacesQuery = useQuery({
    queryKey,
    queryFn: () => apiRequest<WorkspaceSummary[]>(`/workspaces?type=${type}`),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest<WorkspaceSummary>('/workspaces', {
        method: 'POST',
        body: JSON.stringify({
          type,
          name,
          description: description || undefined,
        }),
      }),
    onSuccess: () => {
      setName('');
      setDescription('');
      setError(null);
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create workspace');
    },
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <Badge tone="accent">{type}</Badge>
        <h1 style={{ margin: '8px 0 4px', fontSize: '1.5rem' }}>{title}</h1>
        <p style={{ margin: 0, color: 'var(--dnx-text-secondary)', fontSize: '0.9rem' }}>
          {subtitle}
        </p>
      </div>

      <Card>
        <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>
          Create {type === WorkspaceType.PROGRAMMING ? 'Programming Track' : 'Institute Subject'}
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'flex-end' }}
        >
          <label style={{ flex: '1 1 220px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
            <span>Name</span>
            <input
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={namePlaceholder}
              style={{
                padding: '9px 12px',
                borderRadius: '6px',
                border: '1px solid var(--dnx-border-strong)',
                background: 'var(--dnx-bg-canvas)',
                color: 'var(--dnx-text-primary)',
              }}
            />
          </label>
          <label style={{ flex: '2 1 280px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
            <span>Focus / Syllabus Notes</span>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional scope, exam date, or target specialization"
              style={{
                padding: '9px 12px',
                borderRadius: '6px',
                border: '1px solid var(--dnx-border-strong)',
                background: 'var(--dnx-bg-canvas)',
                color: 'var(--dnx-text-primary)',
              }}
            />
          </label>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? 'Creating...' : 'Add Workspace'}
          </Button>
        </form>
        {error ? (
          <div role="alert" style={{ marginTop: '10px', color: 'var(--dnx-status-danger)', fontSize: '0.85rem' }}>
            {error}
          </div>
        ) : null}
      </Card>

      {workspacesQuery.isLoading ? (
        <StateView kind="loading" title="Loading workspaces" />
      ) : workspacesQuery.isError ? (
        <StateView
          kind="error"
          title="Could not load workspaces"
          description={workspacesQuery.error.message}
          actionLabel="Retry"
          onAction={() => void workspacesQuery.refetch()}
        />
      ) : !workspacesQuery.data || workspacesQuery.data.length === 0 ? (
        <StateView
          kind="empty"
          title={`No ${type.toLowerCase()} workspaces yet`}
          description="Create your first workspace above to organize learning paths and resources."
        />
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: '16px',
          }}
        >
          {workspacesQuery.data.map((ws) => (
            <Card key={ws.id} elevated>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Badge tone="neutral">{ws.type}</Badge>
                <span style={{ fontSize: '0.75rem', color: 'var(--dnx-text-muted)' }}>
                  {ws._count?.learningPaths ?? 0} paths · {ws._count?.resources ?? 0} resources
                </span>
              </div>
              <h3 style={{ margin: '10px 0 6px', fontSize: '1.05rem' }}>{ws.name}</h3>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--dnx-text-secondary)' }}>
                {ws.description || 'No description provided.'}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
