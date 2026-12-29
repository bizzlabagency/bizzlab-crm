import type { ComponentProps } from 'react';

export function Card({ className = '', ...props }: ComponentProps<'section'>) {
  return (
    <section
      {...props}
      className={`bizzlab-card rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-8 ${className}`}
    />
  );
}