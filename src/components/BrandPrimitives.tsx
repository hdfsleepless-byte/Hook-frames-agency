interface EyebrowProps {
  children: string;
  centered?: boolean;
}

export function Eyebrow({ children, centered = false }: EyebrowProps) {
  return (
    <div
      className={`inline-flex items-center gap-2.5 ${centered ? 'justify-center' : ''}`}
    >
      <span
        aria-hidden="true"
        className="w-2 h-2 rounded-full bg-[#FF5A1F] shadow-[0_0_12px_2px_rgba(255,90,31,0.85)] shrink-0"
      />
      <span className="eyebrow-label">{children}</span>
    </div>
  );
}

interface EmberSphereLogoProps {
  size?: 'sm' | 'md';
}

export function EmberSphereLogo({ size = 'md' }: EmberSphereLogoProps) {
  const dims = size === 'sm' ? 'w-6 h-6' : 'w-7 h-7';
  return (
    <span
      aria-hidden="true"
      className={`${dims} rounded-full shrink-0 relative inline-block shadow-[0_0_18px_rgba(255,90,31,0.7)]`}
      style={{
        background:
          'radial-gradient(circle at 35% 30%, #FFD4B3 0%, #FF8F45 28%, #FF5A1F 68%, #6D1A08 100%)',
      }}
    />
  );
}
