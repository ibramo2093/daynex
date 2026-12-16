import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
  glass?: boolean;
  padding?: string;
}

export const Card: React.FC<CardProps> = ({
  elevated = false,
  glass = false,
  padding = '18px',
  style,
  children,
  ...rest
}) => {
  return (
    <div
      {...rest}
      style={{
        backgroundColor: glass
          ? 'var(--dnx-bg-glass)'
          : elevated
            ? 'var(--dnx-bg-elevated)'
            : 'var(--dnx-bg-surface)',
        backdropFilter: glass ? 'blur(12px)' : undefined,
        border: '1px solid var(--dnx-border-subtle)',
        borderRadius: 'var(--dnx-radius-md)',
        boxShadow: elevated ? 'var(--dnx-shadow-md)' : 'var(--dnx-shadow-sm)',
        padding,
        ...style,
      }}
    >
      {children}
    </div>
  );
};
