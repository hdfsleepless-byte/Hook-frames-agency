import {
  Clapperboard,
  Film,
  Image as ImageIcon,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { Eyebrow } from './BrandPrimitives';

interface ServiceCardItem {
  title: string;
  description: string;
  tags: string[];
  icon: typeof UserCheck;
  spanClass: string;
}

const SERVICE_CARDS: ServiceCardItem[] = [
  {
    title: 'AI UGC videos',
    description:
      'Creator-style videos with AI presenters and natural voices that talk about your product the way a real customer would.',
    tags: ['Testimonials', 'Unboxing', 'Problem and solution', 'Product demos', 'etc...'],
    icon: UserCheck,
    spanClass: 'md:col-span-2 lg:col-span-2',
  },
  {
    title: 'Video ads',
    description: 'Hook-first short ads cut for TikTok, Reels, Shorts and Meta.',
    tags: ['Hooks', 'Captions', 'CTAs', 'etc...'],
    icon: Film,
    spanClass: 'md:col-span-1 lg:col-span-1',
  },
  {
    title: 'AI commercials',
    description:
      'Cinematic product films without a crew, a set or a shoot day.',
    tags: ['Product films', 'Brand stories', 'etc...'],
    icon: Clapperboard,
    spanClass: 'md:col-span-1 lg:col-span-1',
  },
  {
    title: 'Motion graphics',
    description:
      'Animated explainers, kinetic type and logo reveals that make an offer easy to grasp.',
    tags: ['Explainers', 'Logo reveals', 'etc...'],
    icon: Sparkles,
    spanClass: 'md:col-span-1 lg:col-span-1',
  },
  {
    title: 'Static image ads',
    description: 'Product visuals and ad creatives in every size you run.',
    tags: ['1:1', '4:5', '9:16', 'etc...'],
    icon: ImageIcon,
    spanClass: 'md:col-span-1 lg:col-span-1',
  },
];

export function ServicesSection() {
  return (
    <section id="services" className="scroll-mt-24 py-20 sm:py-28">
      <div className="max-w-[1240px] mx-auto px-5">
        <div className="max-w-[680px]">
          <Eyebrow>What we make</Eyebrow>
          <h2
            className="mt-4 font-bold text-[#F6EFE9] tracking-[-0.035em] leading-[1.05]"
            style={{ fontSize: 'clamp(32px, 4.6vw, 59px)' }}
          >
            Everything your ads need,{' '}
            <span className="font-accent-serif text-[#A69D95] font-normal tracking-normal">
              in one place
            </span>
          </h2>
          <p className="mt-5 text-base sm:text-[18px] leading-[1.55] text-[#A69D95]">
            Pick one format or run them together. Every piece is made to be
            watched on a phone, with a hook in the first second.
          </p>
        </div>

        {/* Bento grid: row 1 = 2/3 + 1/3, row 2 = 3 equal */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {SERVICE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <article
                key={card.title}
                className={`${card.spanClass} rounded-[28px] bg-[#171210] border border-[rgba(255,232,214,0.10)] p-7 sm:p-8 flex flex-col justify-between transition-all duration-200 ease-out hover:-translate-y-1 hover:border-[#FF5A1F]/45 hover:shadow-[0_20px_50px_-24px_rgba(255,90,31,0.45)]`}
              >
                <div>
                  <div className="w-[46px] h-[46px] rounded-[14px] bg-[#FF5A1F]/12 border border-[#FF5A1F]/25 text-[#FF8F45] flex items-center justify-center">
                    <Icon className="w-5 h-5" strokeWidth={1.6} />
                  </div>
                  <h3 className="mt-6 text-[22px] font-bold text-[#F6EFE9] tracking-tight">
                    {card.title}
                  </h3>
                  <p className="mt-2.5 text-[15px] sm:text-base leading-[1.55] text-[#A69D95]">
                    {card.description}
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap gap-2">
                  {card.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-3 py-1 rounded-full text-xs font-medium text-[#A69D95] bg-[#211914] border border-[rgba(255,232,214,0.08)] whitespace-nowrap"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </article>
            );
          })}

        </div>
      </div>
    </section>
  );
}
