import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

const variantStyles: Record<NonNullable<ButtonProps['variant']>, React.CSSProperties> = {
  primary: {
    backgroundColor: 'var(--dnx-accent)',
    color: '#0A0A0B',
    border: '1px solid var(--dnx-accent)',
    fontWeight: 600,
  },
  secondary: {
    backgroundColor: 'var(--dnx-bg-elevated)',
    color: 'var(--dnx-text-primary)',
    border: '1px solid var(--dnx-border-strong)',
    fontWeight: 500,
  },
  ghost: {
    backgroundColor: 'transparent',
    color: 'var(--dnx-text-secondary)',
    border: '1px solid transparent',
    fontWeight: 500,
  },
  danger: {
    backgroundColor: 'rgba(217, 92, 92, 0.14)',
    color: 'var(--dnx-status-danger)',
    border: '1px solid rgba(217, 92, 92, 0.35)',
    fontWeight: 500,
  },
};

const sizeStyles: Record<NonNullable<ButtonProps['size']>, React.CSSProperties> = {
  sm: { padding: '6px 12px', fontSize: '0.8125rem' },
  md: { padding: '8px 16px', fontSize: '0.875rem' },
  lg: { padding: '10px 20px', fontSize: '0.9375rem' },
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  style,
  disabled,
  children,
  ...rest
}) => {
  return (
    <button
      {...rest}
      disabled={disabled}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        borderRadius: 'var(--dnx-radius-sm)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        transition: 'all var(--dnx-transition-fast)',
        lineHeight: 1.25,
        ...variantStyles[variant],
        ...sizeStyles[size],
        ...style,
      }}
    >
      {children}
    </button>
  );
};
