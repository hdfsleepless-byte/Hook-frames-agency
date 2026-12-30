import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Eyebrow } from './BrandPrimitives';

const FAQ_ITEMS = [
  {
    question: 'What do you need from me to start?',
    answer:
      "Your product link or photos, a few lines on who it's for, and where the ads will run. If you have ads you like, send those too. We handle the scripts, visuals and edit.",
  },
  {
    question: 'Do you use real creators or AI?',
    answer:
      'AI presenters and voices, so there are no shoots, no scheduling and no waiting on people. We choose the look and tone that fits your product.',
  },
  {
    question: 'Which platforms are the ads made for?',
    answer:
      'TikTok, Instagram Reels, YouTube Shorts, Meta feeds, and more. We create custom ads based on what you want—just tell us where you run and what you need, and we will build and export for it.',
  },
  {
    question: 'Can you make ads for my dropshipping store?',
    answer:
      'Yes. We build test-ready packs for one product with several hooks, angles and formats, so you can see what converts before you scale.',
  },
  {
    question: 'How fast can you deliver?',
    answer:
      'It depends on the package and how many ads you need. You get a clear delivery date before work begins.',
  },
  {
    question: 'What if I want changes?',
    answer:
      'Every project includes revision rounds so the final ad matches your brief. The exact number is agreed before we start.',
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faq"
      className="scroll-mt-24 py-20 sm:py-28 border-t border-[rgba(255,232,214,0.10)]"
    >
      <div className="max-w-[1240px] mx-auto px-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-start">
          {/* Sticky left column */}
          <div className="lg:col-span-5 lg:sticky lg:top-28">
            <Eyebrow>Questions</Eyebrow>
            <h2
              className="mt-4 font-bold text-[#F6EFE9] tracking-[-0.035em] leading-[1.05]"
              style={{ fontSize: 'clamp(32px, 4.6vw, 59px)' }}
            >
              Before you{' '}
              <span className="font-accent-serif text-[#A69D95] font-normal tracking-normal">
                ask
              </span>
            </h2>
            <p className="mt-5 text-base sm:text-[18px] leading-[1.55] text-[#A69D95] max-w-[38ch]">
              Can&apos;t find your answer? Message us and we&apos;ll reply with
              details for your product.
            </p>
          </div>

          {/* Right column accordion */}
          <div className="lg:col-span-7 space-y-3.5">
            {FAQ_ITEMS.map((item, index) => {
              const isOpen = openIndex === index;
              const panelId = `faq-panel-${index}`;
              const buttonId = `faq-button-${index}`;
              return (
                <div
                  key={item.question}
                  className={`rounded-[24px] border transition-colors duration-200 ${
                    isOpen
                      ? 'bg-[#171210] border-[rgba(255,232,214,0.20)]'
                      : 'bg-[#171210]/70 border-[rgba(255,232,214,0.10)] hover:border-[rgba(255,232,214,0.18)]'
                  }`}
                >
                  <h3>
                    <button
                      id={buttonId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenIndex(isOpen ? null : index)}
                      className="w-full flex items-center justify-between gap-4 px-6 py-5 sm:px-7 sm:py-6 text-left cursor-pointer min-h-[44px]"
                    >
                      <span className="text-base sm:text-[18px] font-bold text-[#F6EFE9] leading-snug">
                        {item.question}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 transition-all duration-200 ${
                          isOpen
                            ? 'border-[#FF8F45]/60 bg-[#FF5A1F]/15 text-[#FF8F45] rotate-45'
                            : 'border-[rgba(255,232,214,0.18)] text-[#F6EFE9] rotate-0'
                        }`}
                      >
                        <Plus className="w-4 h-4" strokeWidth={2.2} />
                      </span>
                    </button>
                  </h3>

                  {isOpen && (
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      className="px-6 pb-6 sm:px-7 sm:pb-7 pt-0"
                    >
                      <p className="text-[15px] sm:text-base leading-[1.6] text-[#A69D95]">
                        {item.answer}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
