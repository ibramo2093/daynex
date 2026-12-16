import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { ResourceType } from '@daynex/contracts';
import { Badge, Button, Card, StateView } from '@daynex/ui';
import { apiRequest, ApiClientError } from '../../lib/api-client';

interface VideoResourceDto {
  id: string;
  title: string;
  canonicalUrl: string | null;
  metadata: {
    platform?: string;
    completed?: boolean;
    watchedSeconds?: number;
    notes?: Array<{ note: string; watchedSeconds: number; createdAt: string }>;
  };
  workspace: { id: string; name: string; type: string };
}

export const VideoResourceManagerView: React.FC = () => {
  const queryClient = useQueryClient();
  const [workspaceId, setWorkspaceId] = useState('');
  const [title, setTitle] = useState('');
  const [canonicalUrl, setCanonicalUrl] = useState('');
  const [noteInput, setNoteInput] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const workspacesQuery = useQuery({
    queryKey: ['workspaces'],
    queryFn: () => apiRequest<Array<{ id: string; name: string; type: string }>>('/workspaces'),
  });

  const videosQuery = useQuery({
    queryKey: ['resources', ResourceType.VIDEO],
    queryFn: () => apiRequest<VideoResourceDto[]>(`/resources?type=${ResourceType.VIDEO}`),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest('/resources', {
        method: 'POST',
        body: JSON.stringify({
          workspaceId: workspaceId || workspacesQuery.data?.[0]?.id,
          type: ResourceType.VIDEO,
          title,
          canonicalUrl,
        }),
      }),
    onSuccess: () => {
      setTitle('');
      setCanonicalUrl('');
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['resources', ResourceType.VIDEO] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : 'Failed to save video'),
  });

  const progressMutation = useMutation({
    mutationFn: ({
      id,
      completed,
      timestampNote,
    }: {
      id: string;
      completed?: boolean;
      timestampNote?: string;
    }) =>
      apiRequest(`/resources/${id}/video-progress`, {
        method: 'PATCH',
        body: JSON.stringify({ completed, timestampNote }),
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['resources', ResourceType.VIDEO] }),
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <Badge tone="accent">VIDEO LIBRARY</Badge>
        <h1 style={{ margin: '8px 0 4px', fontSize: '1.5rem' }}>Video Resource Manager</h1>
        <p style={{ margin: 0, color: 'var(--dnx-text-secondary)', fontSize: '0.9rem' }}>
          Store canonical video URLs, open original sources directly, and track timestamp notes.
        </p>
      </div>

      <Card>
        <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Add Video Resource</h2>
        {!workspacesQuery.data || workspacesQuery.data.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--dnx-text-secondary)' }}>
            Create a workspace first to add video resources.
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'flex-end' }}
          >
            <label style={{ flex: '1 1 180px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
              <span>Workspace</span>
              <select
                value={workspaceId || workspacesQuery.data[0]?.id || ''}
                onChange={(e) => setWorkspaceId(e.target.value)}
                style={{
                  padding: '9px 10px',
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
            <label style={{ flex: '1 1 200px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
              <span>Title</span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. MIT 6.824 Lecture 1: MapReduce"
                style={{
                  padding: '9px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--dnx-border-strong)',
                  background: 'var(--dnx-bg-canvas)',
                  color: 'var(--dnx-text-primary)',
                }}
              />
            </label>
            <label style={{ flex: '2 1 260px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
              <span>Canonical URL</span>
              <input
                type="url"
                required
                value={canonicalUrl}
                onChange={(e) => setCanonicalUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                style={{
                  padding: '9px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--dnx-border-strong)',
                  background: 'var(--dnx-bg-canvas)',
                  color: 'var(--dnx-text-primary)',
                }}
              />
            </label>
            <Button type="submit" disabled={createMutation.isPending}>
              Add Video
            </Button>
          </form>
        )}
        {error ? (
          <div role="alert" style={{ marginTop: '10px', color: 'var(--dnx-status-danger)', fontSize: '0.85rem' }}>
            {error}
          </div>
        ) : null}
      </Card>

      {videosQuery.isLoading ? (
        <StateView kind="loading" title="Loading video resources" />
      ) : videosQuery.isError ? (
        <StateView kind="error" title="Could not load videos" description={videosQuery.error.message} />
      ) : !videosQuery.data || videosQuery.data.length === 0 ? (
        <StateView kind="empty" title="No videos saved yet" description="Add a canonical video URL above." />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {videosQuery.data.map((video) => (
            <Card key={video.id} elevated>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <strong>{video.title}</strong>
                    <Badge tone={video.metadata?.completed ? 'success' : 'neutral'}>
                      {video.metadata?.completed ? 'COMPLETED' : 'IN PROGRESS'}
                    </Badge>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--dnx-text-secondary)', marginTop: '4px' }}>
                    {video.workspace.name} · {(video.metadata?.notes ?? []).length} notes
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {video.canonicalUrl ? (
                    <a
                      href={video.canonicalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ textDecoration: 'none' }}
                    >
                      <Button size="sm" variant="secondary">
                        <ExternalLink size={14} />
                        Open Original
                      </Button>
                    </a>
                  ) : null}
                  <Button
                    size="sm"
                    variant={video.metadata?.completed ? 'secondary' : 'primary'}
                    onClick={() =>
                      progressMutation.mutate({
                        id: video.id,
                        completed: !video.metadata?.completed,
                      })
                    }
                  >
                    {video.metadata?.completed ? 'Mark Incomplete' : 'Mark Complete'}
                  </Button>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = noteInput[video.id]?.trim();
                  if (!val) return;
                  progressMutation.mutate({ id: video.id, timestampNote: val });
                  setNoteInput((prev) => ({ ...prev, [video.id]: '' }));
                }}
                style={{ marginTop: '10px', display: 'flex', gap: '8px' }}
              >
                <input
                  value={noteInput[video.id] ?? ''}
                  onChange={(e) =>
                    setNoteInput((prev) => ({ ...prev, [video.id]: e.target.value }))
                  }
                  placeholder="Add timestamp note (e.g. 14:20 - Raft leader election)..."
                  style={{
                    flex: 1,
                    padding: '6px 10px',
                    fontSize: '0.82rem',
                    borderRadius: '6px',
                    border: '1px solid var(--dnx-border-subtle)',
                    background: 'var(--dnx-bg-canvas)',
                    color: 'var(--dnx-text-primary)',
                  }}
                />
                <Button type="submit" size="sm" variant="secondary">
                  Save Note
                </Button>
              </form>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
