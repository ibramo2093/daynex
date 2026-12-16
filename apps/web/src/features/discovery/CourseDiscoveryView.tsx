import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { CourseRecommendationStatus } from '@daynex/contracts';
import { Badge, Button, Card, StateView } from '@daynex/ui';
import { apiRequest, ApiClientError } from '../../lib/api-client';

interface CourseRecDto {
  id: string;
  provider: string;
  title: string;
  url: string;
  level: string | null;
  prerequisites: string | null;
  estimatedWorkload: string | null;
  relevance: string;
  isVerified: boolean;
  status: CourseRecommendationStatus;
}

const SPECIALIZATIONS = ['DevOps', 'Cloud Engineering', 'Software Development'];

export const CourseDiscoveryView: React.FC = () => {
  const queryClient = useQueryClient();
  const [specialization, setSpecialization] = useState('DevOps');
  const [customUrlTitle, setCustomUrlTitle] = useState('');
  const [customUrlProvider, setCustomUrlProvider] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recsQuery = useQuery({
    queryKey: ['discovery', 'recommendations'],
    queryFn: () => apiRequest<CourseRecDto[]>('/discovery/recommendations'),
  });

  const refreshMutation = useMutation({
    mutationFn: (spec: string) =>
      apiRequest('/discovery/refresh', {
        method: 'POST',
        body: JSON.stringify({ specialization: spec }),
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['discovery'] }),
  });

  const submitUrlMutation = useMutation({
    mutationFn: () =>
      apiRequest('/discovery/submit-url', {
        method: 'POST',
        body: JSON.stringify({
          title: customUrlTitle,
          provider: customUrlProvider,
          url: customUrl,
        }),
      }),
    onSuccess: () => {
      setCustomUrlTitle('');
      setCustomUrlProvider('');
      setCustomUrl('');
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['discovery'] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : 'Failed to submit URL'),
  });

  const decisionMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: CourseRecommendationStatus }) =>
      apiRequest(`/discovery/recommendations/${id}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['discovery'] }),
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <Badge tone="accent">COURSE DISCOVERY</Badge>
          <h1 style={{ margin: '8px 0 4px', fontSize: '1.5rem' }}>Course Discovery & Approval</h1>
          <p style={{ margin: 0, color: 'var(--dnx-text-secondary)', fontSize: '0.9rem' }}>
            Discover relevant courses from open catalogs or custom URLs. DAYNEX never auto-enrolls or purchases.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <select
            aria-label="Specialization"
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
            style={{
              padding: '8px 10px',
              borderRadius: '6px',
              border: '1px solid var(--dnx-border-strong)',
              background: 'var(--dnx-bg-canvas)',
              color: 'var(--dnx-text-primary)',
            }}
          >
            {SPECIALIZATIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <Button
            onClick={() => refreshMutation.mutate(specialization)}
            disabled={refreshMutation.isPending}
          >
            {refreshMutation.isPending ? 'Searching...' : 'Discover Courses'}
          </Button>
        </div>
      </div>

      <Card>
        <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Submit Course URL for Review</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitUrlMutation.mutate();
          }}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'flex-end' }}
        >
          <input
            required
            placeholder="Course Title"
            value={customUrlTitle}
            onChange={(e) => setCustomUrlTitle(e.target.value)}
            style={{
              flex: '1 1 200px',
              padding: '8px 10px',
              borderRadius: '6px',
              border: '1px solid var(--dnx-border-strong)',
              background: 'var(--dnx-bg-canvas)',
              color: 'var(--dnx-text-primary)',
            }}
          />
          <input
            required
            placeholder="Provider (e.g. Coursera, edX)"
            value={customUrlProvider}
            onChange={(e) => setCustomUrlProvider(e.target.value)}
            style={{
              flex: '1 1 150px',
              padding: '8px 10px',
              borderRadius: '6px',
              border: '1px solid var(--dnx-border-strong)',
              background: 'var(--dnx-bg-canvas)',
              color: 'var(--dnx-text-primary)',
            }}
          />
          <input
            required
            type="url"
            placeholder="https://..."
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            style={{
              flex: '2 1 240px',
              padding: '8px 10px',
              borderRadius: '6px',
              border: '1px solid var(--dnx-border-strong)',
              background: 'var(--dnx-bg-canvas)',
              color: 'var(--dnx-text-primary)',
            }}
          />
          <Button type="submit" variant="secondary" disabled={submitUrlMutation.isPending}>
            Add to Queue
          </Button>
        </form>
        {error ? (
          <div role="alert" style={{ marginTop: '8px', color: 'var(--dnx-status-danger)', fontSize: '0.84rem' }}>
            {error}
          </div>
        ) : null}
      </Card>

      {recsQuery.isLoading ? (
        <StateView kind="loading" title="Loading course recommendations" />
      ) : recsQuery.isError ? (
        <StateView kind="error" title="Could not load recommendations" description={recsQuery.error.message} />
      ) : !recsQuery.data || recsQuery.data.length === 0 ? (
        <StateView
          kind="empty"
          title="No recommendations in queue"
          description="Select a specialization and click Discover Courses to populate recommendations."
          actionLabel="Discover DevOps Courses"
          onAction={() => refreshMutation.mutate('DevOps')}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {recsQuery.data.map((rec) => (
            <Card key={rec.id} elevated>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ maxWidth: '720px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <strong>{rec.title}</strong>
                    <Badge tone="neutral">{rec.provider}</Badge>
                    <Badge tone={rec.isVerified ? 'success' : 'warning'}>
                      {rec.isVerified ? 'VERIFIED SOURCE' : 'UNVERIFIED — INSPECT PAGE'}
                    </Badge>
                    <Badge
                      tone={
                        rec.status === CourseRecommendationStatus.APPROVED
                          ? 'success'
                          : rec.status === CourseRecommendationStatus.REJECTED
                            ? 'danger'
                            : 'accent'
                      }
                    >
                      {rec.status}
                    </Badge>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--dnx-text-secondary)', marginTop: '6px' }}>
                    Level: {rec.level ?? 'N/A'} · Workload: {rec.estimatedWorkload ?? 'N/A'} · Prerequisites: {rec.prerequisites ?? 'None'}
                  </div>
                  <p style={{ margin: '6px 0 0', fontSize: '0.85rem', color: 'var(--dnx-text-primary)' }}>
                    {rec.relevance}
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <a href={rec.url} target="_blank" rel="noopener noreferrer">
                    <Button size="sm" variant="ghost">
                      <ExternalLink size={14} />
                      Inspect
                    </Button>
                  </a>
                  <Button
                    size="sm"
                    onClick={() =>
                      decisionMutation.mutate({ id: rec.id, decision: CourseRecommendationStatus.APPROVED })
                    }
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      decisionMutation.mutate({ id: rec.id, decision: CourseRecommendationStatus.SAVED })
                    }
                  >
                    Save
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() =>
                      decisionMutation.mutate({ id: rec.id, decision: CourseRecommendationStatus.REJECTED })
                    }
                  >
                    Reject
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
