import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, StateView } from '@daynex/ui';
import { apiRequest } from '../../lib/api-client';

interface NotificationDto {
  id: string;
  title: string;
  message: string;
  category: string;
  readAt: string | null;
  createdAt: string;
}

export const NotificationsView: React.FC = () => {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiRequest<NotificationDto[]>('/notifications'),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiRequest('/notifications/read-all', { method: 'POST' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <Badge tone="accent">NOTIFICATIONS</Badge>
          <h1 style={{ margin: '8px 0 4px', fontSize: '1.5rem' }}>Alerts & Reminders</h1>
          <p style={{ margin: 0, color: 'var(--dnx-text-secondary)', fontSize: '0.9rem' }}>
            Study reminders, missed-session rescheduling alerts, and approval prompts.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => markAllMutation.mutate()}>
          Mark All Read
        </Button>
      </div>

      {query.isLoading ? (
        <StateView kind="loading" title="Loading notifications" />
      ) : query.isError ? (
        <StateView kind="error" title="Could not load notifications" description={query.error.message} />
      ) : !query.data || query.data.length === 0 ? (
        <StateView kind="empty" title="All caught up" description="You have no notifications right now." />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {query.data.map((n) => (
            <Card key={n.id} elevated={!n.readAt} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <strong>{n.title}</strong>
                  <Badge tone={n.readAt ? 'neutral' : 'accent'}>{n.category}</Badge>
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--dnx-text-secondary)', marginTop: '4px' }}>
                  {n.message}
                </div>
              </div>
              {!n.readAt ? (
                <Button size="sm" variant="secondary" onClick={() => markReadMutation.mutate(n.id)}>
                  Mark Read
                </Button>
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
