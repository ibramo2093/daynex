import React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';
}

const toneStyles: Record<NonNullable<BadgeProps['tone']>, React.CSSProperties> = {
  neutral: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    color: 'var(--dnx-text-secondary)',
    border: '1px solid var(--dnx-border-subtle)',
  },
  accent: {
    backgroundColor: 'var(--dnx-accent-muted)',
    color: 'var(--dnx-accent)',
    border: '1px solid var(--dnx-accent-border)',
  },
  success: {
    backgroundColor: 'rgba(76, 175, 125, 0.14)',
    color: 'var(--dnx-status-success)',
    border: '1px solid rgba(76, 175, 125, 0.35)',
  },
  warning: {
    backgroundColor: 'rgba(224, 164, 75, 0.14)',
    color: 'var(--dnx-status-warning)',
    border: '1px solid rgba(224, 164, 75, 0.35)',
  },
  danger: {
    backgroundColor: 'rgba(217, 92, 92, 0.14)',
    color: 'var(--dnx-status-danger)',
    border: '1px solid rgba(217, 92, 92, 0.35)',
  },
  info: {
    backgroundColor: 'rgba(91, 155, 213, 0.14)',
    color: 'var(--dnx-status-info)',
    border: '1px solid rgba(91, 155, 213, 0.35)',
  },
};

export const Badge: React.FC<BadgeProps> = ({ tone = 'neutral', style, children, ...rest }) => (
  <span
    {...rest}
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '5px',
      padding: '2px 8px',
      fontSize: '0.75rem',
      fontWeight: 500,
      borderRadius: '999px',
      lineHeight: 1.4,
      ...toneStyles[tone],
      ...style,
    }}
  >
    {children}
  </span>
);
