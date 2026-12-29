interface BrandMarkProps {
  variant?: 'color' | 'white';
  size?: number;
  className?: string;
}

export function BrandMark({
  variant = 'color',
  size = 32,
  className = '',
}: BrandMarkProps) {
  const src =
    variant === 'white'
      ? '/brand/bizzlab-logo-white.png'
      : '/brand/bizzlab-logo.png';

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      decoding="async"
      className={`shrink-0 object-contain select-none ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
