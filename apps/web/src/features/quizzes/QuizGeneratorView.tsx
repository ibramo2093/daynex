import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QuestionType } from '@daynex/contracts';
import { Badge, Button, Card, StateView } from '@daynex/ui';
import { apiRequest, ApiClientError } from '../../lib/api-client';

interface QuestionDto {
  id: string;
  type: QuestionType;
  prompt: string;
  optionsJson: string[];
  explanation: string;
  sourceEvidence: {
    pageStart?: number;
    pageEnd?: number;
    quote?: string;
    confidence?: string;
  };
}

interface QuizDto {
  id: string;
  title: string;
  sourceRange: string | null;
  difficulty: string;
  modelProvider: string | null;
  questions?: QuestionDto[];
  _count?: { questions: number; attempts: number };
}

interface AttemptResultDto {
  id: string;
  score: number;
  feedbackJson: Record<
    string,
    {
      isCorrect: boolean;
      expectedAnswer?: string;
      expectedConcept?: string;
      explanation: string;
      uncertaintyNote?: string;
    }
  >;
}

export const QuizGeneratorView: React.FC = () => {
  const queryClient = useQueryClient();
  const [resourceId, setResourceId] = useState('');
  const [startPage, setStartPage] = useState(1);
  const [endPage, setEndPage] = useState(15);
  const [count, setCount] = useState(4);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [attemptResult, setAttemptResult] = useState<AttemptResultDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resourcesQuery = useQuery({
    queryKey: ['resources'],
    queryFn: () => apiRequest<Array<{ id: string; title: string; type: string; pageCount: number | null }>>('/resources'),
  });

  const quizzesQuery = useQuery({
    queryKey: ['quizzes'],
    queryFn: () => apiRequest<QuizDto[]>('/quizzes'),
  });

  const activeQuizQuery = useQuery({
    queryKey: ['quiz', activeQuizId],
    queryFn: () => apiRequest<QuizDto>(`/quizzes/${activeQuizId}`),
    enabled: Boolean(activeQuizId),
  });

  const generateMutation = useMutation({
    mutationFn: () => {
      const targetRes = resourceId || resourcesQuery.data?.[0]?.id;
      return apiRequest<QuizDto>('/quizzes/generate', {
        method: 'POST',
        body: JSON.stringify({
          resourceId: targetRes,
          startPage: Number(startPage),
          endPage: Number(endPage),
          count: Number(count),
        }),
      });
    },
    onSuccess: (quiz) => {
      setError(null);
      setAttemptResult(null);
      setAnswers({});
      setActiveQuizId(quiz.id);
      void queryClient.invalidateQueries({ queryKey: ['quizzes'] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : 'Quiz generation failed'),
  });

  const submitMutation = useMutation({
    mutationFn: (quizId: string) =>
      apiRequest<AttemptResultDto>(`/quizzes/${quizId}/attempts`, {
        method: 'POST',
        body: JSON.stringify({ answers }),
      }),
    onSuccess: (res) => {
      setAttemptResult(res);
      void queryClient.invalidateQueries({ queryKey: ['weak-topics'] });
    },
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <Badge tone="accent">SOURCE-GROUNDED QUIZZES</Badge>
        <h1 style={{ margin: '8px 0 4px', fontSize: '1.5rem' }}>Quiz Generator</h1>
        <p style={{ margin: 0, color: 'var(--dnx-text-secondary)', fontSize: '0.9rem' }}>
          Generate MCQ, True/False, Short Answer, and Scenario questions strictly grounded in your study material.
        </p>
      </div>

      <Card>
        <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Generate New Quiz</h2>
        {!resourcesQuery.data || resourcesQuery.data.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--dnx-text-secondary)' }}>
            Upload a PDF in PDF Study Manager first to generate source-grounded quizzes.
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              generateMutation.mutate();
            }}
            style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'flex-end' }}
          >
            <label style={{ flex: '2 1 240px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
              <span>Source Resource</span>
              <select
                value={resourceId || resourcesQuery.data[0]?.id || ''}
                onChange={(e) => setResourceId(e.target.value)}
                style={{
                  padding: '9px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--dnx-border-strong)',
                  background: 'var(--dnx-bg-canvas)',
                  color: 'var(--dnx-text-primary)',
                }}
              >
                {resourcesQuery.data.map((r) => (
                  <option key={r.id} value={r.id}>
                    [{r.type}] {r.title} {r.pageCount ? `(${r.pageCount} pp)` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ width: '90px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
              <span>Start Pg</span>
              <input
                type="number"
                min={1}
                value={startPage}
                onChange={(e) => setStartPage(Number(e.target.value))}
                style={{
                  padding: '9px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--dnx-border-strong)',
                  background: 'var(--dnx-bg-canvas)',
                  color: 'var(--dnx-text-primary)',
                }}
              />
            </label>
            <label style={{ width: '90px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
              <span>End Pg</span>
              <input
                type="number"
                min={1}
                value={endPage}
                onChange={(e) => setEndPage(Number(e.target.value))}
                style={{
                  padding: '9px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--dnx-border-strong)',
                  background: 'var(--dnx-bg-canvas)',
                  color: 'var(--dnx-text-primary)',
                }}
              />
            </label>
            <label style={{ width: '90px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem' }}>
              <span>Questions</span>
              <input
                type="number"
                min={1}
                max={15}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                style={{
                  padding: '9px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--dnx-border-strong)',
                  background: 'var(--dnx-bg-canvas)',
                  color: 'var(--dnx-text-primary)',
                }}
              />
            </label>
            <Button type="submit" disabled={generateMutation.isPending}>
              {generateMutation.isPending ? 'Generating...' : 'Generate Quiz'}
            </Button>
          </form>
        )}
        {error ? (
          <div role="alert" style={{ marginTop: '10px', color: 'var(--dnx-status-danger)', fontSize: '0.85rem' }}>
            {error}
          </div>
        ) : null}
      </Card>

      {activeQuizQuery.data ? (
        <Card elevated>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{activeQuizQuery.data.title}</h2>
              <span style={{ fontSize: '0.8rem', color: 'var(--dnx-text-secondary)' }}>
                {activeQuizQuery.data.sourceRange ?? 'Full source'} · Provider: {activeQuizQuery.data.modelProvider}
              </span>
            </div>
            {attemptResult ? (
              <Badge tone={attemptResult.score >= 70 ? 'success' : 'warning'}>
                Score: {attemptResult.score}%
              </Badge>
            ) : null}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {(activeQuizQuery.data.questions ?? []).map((q, idx) => {
              const fb = attemptResult?.feedbackJson?.[q.id];
              return (
                <Card key={q.id} padding="14px" style={{ backgroundColor: 'var(--dnx-bg-canvas)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <Badge tone="neutral">{q.type}</Badge>
                    <span style={{ fontSize: '0.75rem', color: 'var(--dnx-text-muted)' }}>
                      Q{idx + 1} · Confidence: {q.sourceEvidence.confidence ?? 'HIGH'}
                    </span>
                  </div>
                  <div style={{ fontWeight: 600, marginBottom: '10px', fontSize: '0.92rem' }}>{q.prompt}</div>

                  {q.optionsJson.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {q.optionsJson.map((opt) => (
                        <label
                          key={opt}
                          style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', cursor: 'pointer' }}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            value={opt}
                            checked={answers[q.id] === opt}
                            onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <textarea
                      rows={2}
                      value={answers[q.id] ?? ''}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Write your answer..."
                      style={{
                        width: '100%',
                        padding: '8px',
                        borderRadius: '6px',
                        border: '1px solid var(--dnx-border-strong)',
                        background: 'var(--dnx-bg-surface)',
                        color: 'var(--dnx-text-primary)',
                      }}
                    />
                  )}

                  {fb ? (
                    <div
                      style={{
                        marginTop: '10px',
                        padding: '10px',
                        borderRadius: '6px',
                        backgroundColor: fb.isCorrect
                          ? 'rgba(76,175,125,0.12)'
                          : 'rgba(224,164,75,0.12)',
                        fontSize: '0.82rem',
                      }}
                    >
                      <div>
                        <strong>{fb.isCorrect ? 'Correct' : 'Review Needed'}</strong> — {fb.explanation}
                      </div>
                      {q.sourceEvidence.quote ? (
                        <div style={{ marginTop: '4px', color: 'var(--dnx-text-muted)' }}>
                          Source ({q.sourceEvidence.pageStart ? `pp. ${q.sourceEvidence.pageStart}-${q.sourceEvidence.pageEnd}` : 'excerpt'}): &ldquo;{q.sourceEvidence.quote}&rdquo;
                        </div>
                      ) : null}
                      {fb.uncertaintyNote ? (
                        <div style={{ marginTop: '4px', color: 'var(--dnx-status-warning)' }}>
                          {fb.uncertaintyNote}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </Card>
              );
            })}
          </div>

          <div style={{ marginTop: '16px' }}>
            <Button
              onClick={() => submitMutation.mutate(activeQuizQuery.data!.id)}
              disabled={submitMutation.isPending}
            >
              {submitMutation.isPending ? 'Scoring...' : 'Submit Quiz Attempt'}
            </Button>
          </div>
        </Card>
      ) : null}

      {quizzesQuery.data && quizzesQuery.data.length > 0 ? (
        <Card>
          <h3 style={{ margin: '0 0 10px', fontSize: '0.95rem' }}>Recent Quizzes</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {quizzesQuery.data.map((qz) => (
              <div
                key={qz.id}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <span style={{ fontSize: '0.86rem' }}>
                  {qz.title} {qz.sourceRange ? `(${qz.sourceRange})` : ''} · {qz._count?.questions ?? 0} questions
                </span>
                <Button size="sm" variant="secondary" onClick={() => { setAttemptResult(null); setActiveQuizId(qz.id); }}>
                  Open
                </Button>
              </div>
            ))}
          </div>
        </Card>
      ) : (
        <StateView kind="empty" title="No quizzes generated yet" description="Generate a quiz above to test your retention." />
      )}
    </div>
  );
};
