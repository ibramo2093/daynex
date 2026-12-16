import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PdfExtractionStatus, ResourceType } from '@daynex/contracts';
import { Badge, Button, Card, StateView } from '@daynex/ui';
import { apiRequest, ApiClientError } from '../../lib/api-client';

interface WorkspaceRef {
  id: string;
  name: string;
  type: string;
}

interface PdfResourceDto {
  id: string;
  title: string;
  pageCount: number | null;
  extractionStatus: PdfExtractionStatus | null;
  extractionNote: string | null;
  workspace: WorkspaceRef;
  _count?: { studyTasks: number };
}

export const PdfStudyManagerView: React.FC = () => {
  const queryClient = useQueryClient();
  const [workspaceId, setWorkspaceId] = useState('');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [pagesPerDay, setPagesPerDay] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);

  const workspacesQuery = useQuery({
    queryKey: ['workspaces'],
    queryFn: () => apiRequest<WorkspaceRef[]>('/workspaces'),
  });

  const pdfsQuery = useQuery({
    queryKey: ['resources', ResourceType.PDF],
    queryFn: () => apiRequest<PdfResourceDto[]>(`/resources?type=${ResourceType.PDF}`),
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      const targetWs = workspaceId || workspacesQuery.data?.[0]?.id;
      if (!targetWs || !file) throw new Error('Select a workspace and PDF file');
      const form = new FormData();
      form.append('file', file);
      form.append('workspaceId', targetWs);
      if (title.trim()) form.append('title', title.trim());
      return apiRequest<PdfResourceDto>('/resources/pdf/upload', {
        method: 'POST',
        body: form,
      });
    },
    onSuccess: () => {
      setTitle('');
      setFile(null);
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['resources', ResourceType.PDF] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : 'PDF upload failed'),
  });

  const splitMutation = useMutation({
    mutationFn: ({ resourceId, ppd }: { resourceId: string; ppd: number }) =>
      apiRequest(`/resources/${resourceId}/study-plan`, {
        method: 'POST',
        body: JSON.stringify({ pagesPerDay: ppd, minutesPerTask: 45 }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['resources', ResourceType.PDF] });
      void queryClient.invalidateQueries({ queryKey: ['study-tasks'] });
    },
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <Badge tone="accent">PDF ENGINE</Badge>
        <h1 style={{ margin: '8px 0 4px', fontSize: '1.5rem' }}>PDF Study Manager</h1>
        <p style={{ margin: 0, color: 'var(--dnx-text-secondary)', fontSize: '0.9rem' }}>
          Upload textbooks/notes, inspect extraction status, and split into daily page-range study tasks.
        </p>
      </div>

      <Card>
        <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Upload PDF Document</h2>
        {!workspacesQuery.data || workspacesQuery.data.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--dnx-text-secondary)' }}>
            Create a Programming or Institute workspace first to upload PDFs.
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              uploadMutation.mutate();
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
              <span>Document Title (optional)</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Operating Systems Ch. 1-5"
                style={{
                  padding: '9px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--dnx-border-strong)',
                  background: 'var(--dnx-bg-canvas)',
                  color: 'var(--dnx-text-primary)',
                }}
              />
            </label>
            <label style={{ flex: '1 1 220px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
              <span>PDF File (max 25MB)</span>
              <input
                type="file"
                accept="application/pdf"
                required
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
            <Button type="submit" disabled={uploadMutation.isPending || !file}>
              {uploadMutation.isPending ? 'Processing...' : 'Upload & Extract'}
            </Button>
          </form>
        )}
        {error ? (
          <div role="alert" style={{ marginTop: '10px', color: 'var(--dnx-status-danger)', fontSize: '0.85rem' }}>
            {error}
          </div>
        ) : null}
      </Card>

      {pdfsQuery.isLoading ? (
        <StateView kind="loading" title="Loading PDF resources" />
      ) : pdfsQuery.isError ? (
        <StateView kind="error" title="Could not load PDFs" description={pdfsQuery.error.message} />
      ) : !pdfsQuery.data || pdfsQuery.data.length === 0 ? (
        <StateView kind="empty" title="No PDFs uploaded yet" description="Upload a PDF above to extract pages and generate daily reading ranges." />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {pdfsQuery.data.map((pdf) => (
            <Card key={pdf.id} elevated>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <strong>{pdf.title}</strong>
                    <Badge
                      tone={
                        pdf.extractionStatus === PdfExtractionStatus.EXTRACTED
                          ? 'success'
                          : pdf.extractionStatus === PdfExtractionStatus.OCR_REQUIRED
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      {pdf.extractionStatus ?? 'UNKNOWN'}
                    </Badge>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--dnx-text-secondary)', marginTop: '4px' }}>
                    {pdf.workspace.name} · {pdf.pageCount ?? '?'} pages · {pdf._count?.studyTasks ?? 0} study tasks
                  </div>
                  {pdf.extractionNote ? (
                    <div style={{ fontSize: '0.78rem', color: 'var(--dnx-status-warning)', marginTop: '4px' }}>
                      {pdf.extractionNote}
                    </div>
                  ) : null}
                </div>

                {pdf.pageCount ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="number"
                      min={1}
                      max={pdf.pageCount}
                      value={pagesPerDay[pdf.id] ?? 15}
                      onChange={(e) =>
                        setPagesPerDay((prev) => ({ ...prev, [pdf.id]: Number(e.target.value) }))
                      }
                      aria-label={`Pages per day for ${pdf.title}`}
                      style={{
                        width: '72px',
                        padding: '6px 8px',
                        borderRadius: '6px',
                        border: '1px solid var(--dnx-border-strong)',
                        background: 'var(--dnx-bg-canvas)',
                        color: 'var(--dnx-text-primary)',
                      }}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        splitMutation.mutate({
                          resourceId: pdf.id,
                          ppd: pagesPerDay[pdf.id] ?? 15,
                        })
                      }
                    >
                      Generate Daily Ranges
                    </Button>
                  </div>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
