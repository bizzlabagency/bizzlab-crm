import type { ComponentProps } from 'react';

const variants = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover',
  secondary: 'border border-border bg-surface text-text hover:bg-canvas',
  danger: 'bg-danger text-on-primary hover:opacity-90',
};

type ButtonProps = ComponentProps<'button'> & {
  isLoading?: boolean;
  variant?: keyof typeof variants;
};

export function Button({
  isLoading = false,
  variant = 'primary',
  disabled,
  children,
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      className={`inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`}
    >
      {isLoading ? 'Memproses…' : children}
    </button>
  );
}