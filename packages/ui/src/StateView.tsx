import React from 'react';
import { Card } from './Card.js';
import { Button } from './Button.js';

export interface StateViewProps {
  kind: 'loading' | 'empty' | 'error' | 'offline' | 'denied';
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const StateView: React.FC<StateViewProps> = ({
  kind,
  title,
  description,
  actionLabel,
  onAction,
}) => {
  const labelMap: Record<StateViewProps['kind'], string> = {
    loading: 'LOADING',
    empty: 'NO DATA',
    error: 'ERROR',
    offline: 'OFFLINE',
    denied: 'ACCESS DENIED',
  };

  return (
    <Card
      role={kind === 'error' ? 'alert' : 'status'}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: '8px',
        padding: '24px',
      }}
    >
      <span
        style={{
          fontSize: '0.7rem',
          letterSpacing: '0.08em',
          fontWeight: 700,
          color: kind === 'error' || kind === 'denied' ? 'var(--dnx-status-danger)' : 'var(--dnx-accent)',
        }}
      >
        {labelMap[kind]}
      </span>
      <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>{title}</h3>
      {description ? (
        <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--dnx-text-secondary)' }}>
          {description}
        </p>
      ) : null}
      {actionLabel && onAction ? (
        <div style={{ marginTop: '6px' }}>
          <Button variant="secondary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      ) : null}
    </Card>
  );
};
