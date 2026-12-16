import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { ProposalStatus } from '@daynex/contracts';
import { Badge, Button, Card, StateView } from '@daynex/ui';
import { apiRequest, ApiClientError } from '../../lib/api-client';

interface DriveStatusDto {
  oauthConfigured: boolean;
  requiredScope: string;
  pendingProposalsCount: number;
  connection: {
    id: string;
    provider: string;
    status: string;
    scopes: string[];
    lastSyncStatus: string | null;
    lastSyncAt: string | null;
    _count: { files: number };
  } | null;
}

interface DriveFileDto {
  id: string;
  fileId: string;
  name: string;
  mimeType: string;
  webViewLink: string | null;
  pageCount: number | null;
  isDuplicate: boolean;
  suggestedTrack: string | null;
  suggestedTopic: string | null;
}

interface OrganizationProposalDto {
  id: string;
  fileId: string;
  currentName: string;
  proposedName: string;
  proposedFolder: string;
  rationale: string;
  status: ProposalStatus;
}

export const DriveManagerView: React.FC = () => {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const statusQuery = useQuery({
    queryKey: ['drive', 'status'],
    queryFn: () => apiRequest<DriveStatusDto>('/drive/status'),
  });

  const filesQuery = useQuery({
    queryKey: ['drive', 'files'],
    queryFn: () => apiRequest<DriveFileDto[]>('/drive/files'),
  });

  const proposalsQuery = useQuery({
    queryKey: ['drive', 'proposals'],
    queryFn: () => apiRequest<OrganizationProposalDto[]>('/drive/proposals'),
  });

  const connectMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ authorizationUrl: string }>('/integrations/google-drive/connect', {
        method: 'POST',
      }),
    onSuccess: (res) => {
      window.location.assign(res.authorizationUrl);
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : 'OAuth connection unavailable'),
  });

  const fixtureSyncMutation = useMutation({
    mutationFn: () =>
      apiRequest('/integrations/google-drive/sync', {
        method: 'POST',
        body: JSON.stringify({ useDevFixture: true }),
      }),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['drive'] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : 'Sync failed'),
  });

  const decisionMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approve' | 'reject' }) =>
      apiRequest(`/drive/proposals/${id}/${decision}`, {
        method: 'POST',
        body: JSON.stringify({}),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['drive'] });
    },
  });

  const status = statusQuery.data;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <Badge tone="accent">GOOGLE DRIVE INTELLIGENCE</Badge>
        <h1 style={{ margin: '8px 0 4px', fontSize: '1.5rem' }}>Google Drive Manager</h1>
        <p style={{ margin: 0, color: 'var(--dnx-text-secondary)', fontSize: '0.9rem' }}>
          Read-only indexing, duplicate detection, and explicit approval before any rename or move.
        </p>
      </div>

      <Card elevated>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <strong>Connection Status</strong>
              <Badge tone={status?.connection?.status === 'CONNECTED' ? 'success' : 'neutral'}>
                {status?.connection?.status ?? 'DISCONNECTED'}
              </Badge>
              {status && !status.oauthConfigured ? (
                <Badge tone="warning">OAuth Unconfigured</Badge>
              ) : null}
            </div>
            <p style={{ margin: '6px 0 0', fontSize: '0.82rem', color: 'var(--dnx-text-secondary)' }}>
              Least-privilege scope: <code>{status?.requiredScope ?? 'drive.readonly'}</code>. DAYNEX never renames, moves, deletes, or shares files without explicit approval.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Button
              variant="secondary"
              onClick={() => connectMutation.mutate()}
              disabled={connectMutation.isPending}
            >
              Connect Google Drive
            </Button>
            <Button
              onClick={() => fixtureSyncMutation.mutate()}
              disabled={fixtureSyncMutation.isPending}
            >
              Run Local Dev Fixture Index
            </Button>
          </div>
        </div>
        {error ? (
          <div role="alert" style={{ marginTop: '10px', color: 'var(--dnx-status-danger)', fontSize: '0.84rem' }}>
            {error}
          </div>
        ) : null}
      </Card>

      <Card>
        <h2 style={{ margin: '0 0 12px', fontSize: '1.05rem' }}>
          Organization Approval Queue ({proposalsQuery.data?.filter((p) => p.status === ProposalStatus.PENDING).length ?? 0} pending)
        </h2>
        {proposalsQuery.isLoading ? (
          <StateView kind="loading" title="Loading proposals" />
        ) : !proposalsQuery.data || proposalsQuery.data.length === 0 ? (
          <StateView kind="empty" title="No organization proposals" description="Index authorized Drive files to review suggested naming and folder structures." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {proposalsQuery.data.map((prop) => (
              <div
                key={prop.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid var(--dnx-border-subtle)',
                  backgroundColor: 'var(--dnx-bg-canvas)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                    {prop.currentName} → <span style={{ color: 'var(--dnx-accent)' }}>{prop.proposedName}</span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--dnx-text-secondary)', marginTop: '4px' }}>
                    Target: {prop.proposedFolder} · {prop.rationale}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Badge
                    tone={
                      prop.status === ProposalStatus.APPROVED
                        ? 'success'
                        : prop.status === ProposalStatus.REJECTED
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {prop.status}
                  </Badge>
                  {prop.status === ProposalStatus.PENDING ? (
                    <>
                      <Button
                        size="sm"
                        onClick={() => decisionMutation.mutate({ id: prop.id, decision: 'approve' })}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => decisionMutation.mutate({ id: prop.id, decision: 'reject' })}
                      >
                        Reject
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {filesQuery.data && filesQuery.data.length > 0 ? (
        <Card>
          <h2 style={{ margin: '0 0 12px', fontSize: '1.05rem' }}>
            Indexed Files ({filesQuery.data.length})
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {filesQuery.data.map((file) => (
              <div
                key={file.id}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.86rem' }}
              >
                <div>
                  <strong>{file.name}</strong>{' '}
                  {file.isDuplicate ? <Badge tone="warning">DUPLICATE</Badge> : null}{' '}
                  {file.suggestedTrack ? <Badge tone="neutral">{file.suggestedTrack}</Badge> : null}
                </div>
                {file.webViewLink ? (
                  <a href={file.webViewLink} target="_blank" rel="noopener noreferrer">
                    <Button size="sm" variant="ghost">
                      <ExternalLink size={14} />
                      Source
                    </Button>
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
};
