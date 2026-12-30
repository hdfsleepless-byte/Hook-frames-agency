import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';

type Variant = 'primary' | 'secondary' | 'ember';

interface BaseProps {
  variant?: Variant;
  children: ReactNode;
  className?: string;
  showArrow?: boolean;
  compact?: boolean;
}

type ButtonProps = BaseProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
    href?: undefined;
  };

type AnchorProps = BaseProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children'> & {
    href: string;
  };

export type ActionPillProps = ButtonProps | AnchorProps;

export function ActionPillButton(props: ActionPillProps) {
  const {
    variant = 'primary',
    children,
    className = '',
    showArrow = true,
    compact = false,
    ...rest
  } = props;

  const baseClasses =
    'group inline-flex items-center justify-center rounded-full font-semibold whitespace-nowrap shrink-0 transition-transform duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 min-h-[44px] cursor-pointer';

  const variantClasses: Record<Variant, string> = {
    primary:
      'bg-[#F6EFE9] text-[#160B05] hover:bg-white shadow-[0_8px_30px_-10px_rgba(255,90,31,0.35)]',
    secondary:
      'bg-transparent text-[#F6EFE9] border border-[rgba(255,232,214,0.20)] hover:border-[rgba(255,232,214,0.40)] hover:bg-[#171210]/60',
    ember:
      'bg-[#FF5A1F] text-[#160B05] hover:bg-[#FF6E38] shadow-[0_10px_32px_-10px_rgba(255,90,31,0.55)]',
  };

  const spacingClasses = showArrow
    ? compact
      ? 'pl-3.5 pr-1 py-1 gap-2 text-[13px] sm:pl-4 sm:pr-1.5 sm:py-1.5 sm:gap-2.5 sm:text-sm'
      : 'pl-6 pr-1.5 py-1.5 gap-3.5 text-[15px]'
    : compact
      ? 'px-4 py-2 text-[13px] sm:px-5 sm:py-2.5 sm:text-sm'
      : 'px-6 py-3 text-[15px]';

  const circleClasses: Record<Variant, string> = {
    primary: 'bg-[#FF5A1F] text-[#F6EFE9]',
    secondary: 'bg-[#211914] text-[#F6EFE9] border border-[rgba(255,232,214,0.16)]',
    ember: 'bg-[#160B05] text-[#FF5A1F]',
  };

  const circleSize = compact ? 'w-8 h-8 sm:w-9 sm:h-9' : 'w-9 h-9';

  const content = (
    <>
      <span>{children}</span>
      {showArrow && (
        <span
          aria-hidden="true"
          className={`${circleSize} rounded-full flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 ${circleClasses[variant]}`}
        >
          <ArrowRight className="w-4 h-4" strokeWidth={2.25} />
        </span>
      )}
    </>
  );

  const combined = `${baseClasses} ${variantClasses[variant]} ${spacingClasses} ${className}`;

  if ('href' in props && props.href !== undefined) {
    const { href, ...anchorProps } = rest as Omit<AnchorProps, keyof BaseProps>;
    return (
      <a href={href} className={combined} {...anchorProps}>
        {content}
      </a>
    );
  }

  const buttonProps = rest as Omit<ButtonProps, keyof BaseProps>;
  return (
    <button type={buttonProps.type ?? 'button'} className={combined} {...buttonProps}>
      {content}
    </button>
  );
}
