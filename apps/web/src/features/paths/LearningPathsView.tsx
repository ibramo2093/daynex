import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LearningPathStatus, TopicStatus, WorkspaceType } from '@daynex/contracts';
import { Badge, Button, Card, StateView } from '@daynex/ui';
import { apiRequest, ApiClientError } from '../../lib/api-client';

interface WorkspaceRef {
  id: string;
  name: string;
  type: WorkspaceType;
}

interface TopicDto {
  id: string;
  title: string;
  status: TopicStatus;
  estimatedMinutes: number;
  priority: number;
}

interface StageDto {
  id: string;
  title: string;
  orderIndex: number;
  prerequisiteStageIds: string[];
  milestoneLabel: string | null;
  topics: TopicDto[];
}

interface LearningPathDto {
  id: string;
  title: string;
  description: string | null;
  status: LearningPathStatus;
  priority: number;
  workspace: WorkspaceRef;
  stages: StageDto[];
}

export const LearningPathsView: React.FC = () => {
  const queryClient = useQueryClient();
  const [workspaceId, setWorkspaceId] = useState('');
  const [title, setTitle] = useState('');
  const [stageTitle, setStageTitle] = useState<Record<string, string>>({});
  const [topicTitle, setTopicTitle] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const workspacesQuery = useQuery({
    queryKey: ['workspaces'],
    queryFn: () => apiRequest<WorkspaceRef[]>('/workspaces'),
  });

  const pathsQuery = useQuery({
    queryKey: ['learning-paths'],
    queryFn: () => apiRequest<LearningPathDto[]>('/learning-paths'),
  });

  const createPathMutation = useMutation({
    mutationFn: () =>
      apiRequest('/learning-paths', {
        method: 'POST',
        body: JSON.stringify({
          workspaceId: workspaceId || workspacesQuery.data?.[0]?.id,
          title,
        }),
      }),
    onSuccess: () => {
      setTitle('');
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['learning-paths'] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : 'Failed to create path'),
  });

  const addStageMutation = useMutation({
    mutationFn: ({ pathId, stageName, orderIndex }: { pathId: string; stageName: string; orderIndex: number }) =>
      apiRequest(`/learning-paths/${pathId}/stages`, {
        method: 'POST',
        body: JSON.stringify({ title: stageName, orderIndex }),
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['learning-paths'] }),
  });

  const addTopicMutation = useMutation({
    mutationFn: ({ stageId, topicName }: { stageId: string; topicName: string }) =>
      apiRequest(`/learning-paths/stages/${stageId}/topics`, {
        method: 'POST',
        body: JSON.stringify({ title: topicName, estimatedMinutes: 45 }),
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['learning-paths'] }),
  });

  const toggleTopicMutation = useMutation({
    mutationFn: ({ topicId, status }: { topicId: string; status: TopicStatus }) =>
      apiRequest(`/learning-paths/topics/${topicId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['learning-paths'] }),
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <Badge tone="accent">CURRICULUM</Badge>
        <h1 style={{ margin: '8px 0 4px', fontSize: '1.5rem' }}>Learning Paths</h1>
        <p style={{ margin: 0, color: 'var(--dnx-text-secondary)', fontSize: '0.9rem' }}>
          Structure paths into ordered stages, prerequisites, milestones, and topics.
        </p>
      </div>

      <Card>
        <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Create Learning Path</h2>
        {!workspacesQuery.data || workspacesQuery.data.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--dnx-text-secondary)' }}>
            Create a Programming or Institute workspace first before adding a learning path.
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createPathMutation.mutate();
            }}
            style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'flex-end' }}
          >
            <label style={{ flex: '1 1 200px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
              <span>Workspace</span>
              <select
                value={workspaceId || workspacesQuery.data[0]?.id || ''}
                onChange={(e) => setWorkspaceId(e.target.value)}
                style={{
                  padding: '9px 12px',
                  borderRadius: '6px',
                  border: '1px solid var(--dnx-border-strong)',
                  background: 'var(--dnx-bg-canvas)',
                  color: 'var(--dnx-text-primary)',
                }}
              >
                {workspacesQuery.data.map((ws) => (
                  <option key={ws.id} value={ws.id}>
                    [{ws.type}] {ws.name}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ flex: '2 1 260px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
              <span>Path Title</span>
              <input
                required
                minLength={2}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Kubernetes & Platform Engineering"
                style={{
                  padding: '9px 12px',
                  borderRadius: '6px',
                  border: '1px solid var(--dnx-border-strong)',
                  background: 'var(--dnx-bg-canvas)',
                  color: 'var(--dnx-text-primary)',
                }}
              />
            </label>
            <Button type="submit" disabled={createPathMutation.isPending}>
              {createPathMutation.isPending ? 'Creating...' : 'Create Path'}
            </Button>
          </form>
        )}
        {error ? (
          <div role="alert" style={{ marginTop: '10px', color: 'var(--dnx-status-danger)', fontSize: '0.85rem' }}>
            {error}
          </div>
        ) : null}
      </Card>

      {pathsQuery.isLoading ? (
        <StateView kind="loading" title="Loading learning paths" />
      ) : pathsQuery.isError ? (
        <StateView kind="error" title="Could not load learning paths" description={pathsQuery.error.message} />
      ) : !pathsQuery.data || pathsQuery.data.length === 0 ? (
        <StateView kind="empty" title="No learning paths yet" description="Create your first path above." />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {pathsQuery.data.map((path) => (
            <Card key={path.id} elevated>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <Badge tone="neutral">{path.workspace.type} · {path.workspace.name}</Badge>
                  <h3 style={{ margin: '8px 0 4px', fontSize: '1.1rem' }}>{path.title}</h3>
                </div>
                <Badge tone="accent">{path.status}</Badge>
              </div>

              <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {path.stages.map((stage) => (
                  <Card key={stage.id} padding="12px" style={{ backgroundColor: 'var(--dnx-bg-canvas)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '0.9rem' }}>
                        Stage {stage.orderIndex}: {stage.title}
                      </strong>
                      <span style={{ fontSize: '0.75rem', color: 'var(--dnx-text-muted)' }}>
                        {stage.topics.length} topics
                      </span>
                    </div>

                    <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {stage.topics.map((topic) => (
                        <div
                          key={topic.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '6px 8px',
                            borderRadius: '6px',
                            border: '1px solid var(--dnx-border-subtle)',
                          }}
                        >
                          <span style={{ fontSize: '0.84rem' }}>
                            {topic.title} ({topic.estimatedMinutes}m)
                          </span>
                          <Button
                            size="sm"
                            variant={topic.status === TopicStatus.COMPLETED ? 'primary' : 'secondary'}
                            onClick={() =>
                              toggleTopicMutation.mutate({
                                topicId: topic.id,
                                status:
                                  topic.status === TopicStatus.COMPLETED
                                    ? TopicStatus.IN_PROGRESS
                                    : TopicStatus.COMPLETED,
                              })
                            }
                          >
                            {topic.status}
                          </Button>
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const val = topicTitle[stage.id]?.trim();
                        if (!val) return;
                        addTopicMutation.mutate({ stageId: stage.id, topicName: val });
                        setTopicTitle((prev) => ({ ...prev, [stage.id]: '' }));
                      }}
                      style={{ marginTop: '8px', display: 'flex', gap: '8px' }}
                    >
                      <input
                        value={topicTitle[stage.id] ?? ''}
                        onChange={(e) =>
                          setTopicTitle((prev) => ({ ...prev, [stage.id]: e.target.value }))
                        }
                        placeholder="Add topic..."
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          fontSize: '0.8rem',
                          borderRadius: '6px',
                          border: '1px solid var(--dnx-border-subtle)',
                          background: 'var(--dnx-bg-surface)',
                          color: 'var(--dnx-text-primary)',
                        }}
                      />
                      <Button type="submit" size="sm" variant="secondary">
                        Add Topic
                      </Button>
                    </form>
                  </Card>
                ))}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const val = stageTitle[path.id]?.trim();
                    if (!val) return;
                    addStageMutation.mutate({
                      pathId: path.id,
                      stageName: val,
                      orderIndex: path.stages.length + 1,
                    });
                    setStageTitle((prev) => ({ ...prev, [path.id]: '' }));
                  }}
                  style={{ display: 'flex', gap: '8px', marginTop: '4px' }}
                >
                  <input
                    value={stageTitle[path.id] ?? ''}
                    onChange={(e) =>
                      setStageTitle((prev) => ({ ...prev, [path.id]: e.target.value }))
                    }
                    placeholder="Add stage (e.g. Core Concepts)..."
                    style={{
                      flex: 1,
                      padding: '7px 10px',
                      fontSize: '0.82rem',
                      borderRadius: '6px',
                      border: '1px solid var(--dnx-border-subtle)',
                      background: 'var(--dnx-bg-canvas)',
                      color: 'var(--dnx-text-primary)',
                    }}
                  />
                  <Button type="submit" size="sm" variant="secondary">
                    Add Stage
                  </Button>
                </form>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
