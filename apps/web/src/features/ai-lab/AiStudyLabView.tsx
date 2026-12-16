import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, StateView } from '@daynex/ui';
import { apiRequest } from '../../lib/api-client';

interface WeakAttemptDto {
  id: string;
  score: number;
  submittedAt: string;
  quiz: {
    id: string;
    title: string;
    topicId: string | null;
    resourceId: string | null;
    sourceRange: string | null;
  };
}

export const AiStudyLabView: React.FC = () => {
  const queryClient = useQueryClient();
  const weakQuery = useQuery({
    queryKey: ['weak-topics'],
    queryFn: () => apiRequest<WeakAttemptDto[]>('/quizzes/weak-topics'),
  });

  const proposeRevisionMutation = useMutation({
    mutationFn: (attempt: WeakAttemptDto) =>
      apiRequest('/study-tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: `Revision: ${attempt.quiz.title} (score ${attempt.score}%)`,
          topicId: attempt.quiz.topicId ?? undefined,
          resourceId: attempt.quiz.resourceId ?? undefined,
          estimatedMinutes: 30,
          priority: 5,
          isRevision: true,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['study-tasks'] });
    },
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <Badge tone="accent">AI STUDY LAB</Badge>
          <h1 style={{ margin: '8px 0 4px', fontSize: '1.5rem' }}>Weak-Topic Detection & Revision</h1>
          <p style={{ margin: 0, color: 'var(--dnx-text-secondary)', fontSize: '0.9rem' }}>
            Wrong answers propose targeted revision tasks for your approval—never silently rewriting your plan.
          </p>
        </div>
        <Link to="/quizzes" style={{ textDecoration: 'none' }}>
          <Button variant="secondary">Open Quiz Generator</Button>
        </Link>
      </div>

      {weakQuery.isLoading ? (
        <StateView kind="loading" title="Analyzing quiz attempts" />
      ) : weakQuery.isError ? (
        <StateView kind="error" title="Could not load weak topics" description={weakQuery.error.message} />
      ) : !weakQuery.data || weakQuery.data.length === 0 ? (
        <StateView
          kind="empty"
          title="No weak topics detected"
          description="Complete quizzes in the Quiz Generator. Any score under 75% will surface targeted revision proposals here."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {weakQuery.data.map((attempt) => (
            <Card key={attempt.id} elevated style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <strong>{attempt.quiz.title}</strong>
                  <Badge tone="warning">Score {attempt.score}%</Badge>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--dnx-text-secondary)', marginTop: '4px' }}>
                  {attempt.quiz.sourceRange ?? 'Full source'} · Attempted {new Date(attempt.submittedAt).toLocaleDateString()}
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => proposeRevisionMutation.mutate(attempt)}
                disabled={proposeRevisionMutation.isPending}
              >
                Schedule 30m Revision
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
