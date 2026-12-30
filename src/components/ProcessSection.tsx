import { Eyebrow } from './BrandPrimitives';

const PROCESS_STEPS = [
  {
    number: '1',
    title: 'Brief',
    body: 'Send your product, offer and audience. We confirm the goal and where the ads will run.',
  },
  {
    number: '2',
    title: 'Concept',
    body: 'We write hooks and scripts and share a quick storyboard for your approval.',
  },
  {
    number: '3',
    title: 'Create',
    body: 'We generate visuals and voices, edit, add sound and captions, and polish every frame.',
  },
  {
    number: '4',
    title: 'Deliver',
    body: 'You get final files in every size you need, with revisions to get it right.',
  },
];

export function ProcessSection() {
  return (
    <section id="process" className="scroll-mt-24 py-20 sm:py-28">
      <div className="max-w-[1240px] mx-auto px-5">
        <Eyebrow>How it works</Eyebrow>
        <h2
          className="mt-4 font-bold text-[#F6EFE9] tracking-[-0.035em] leading-[1.05] max-w-[16ch]"
          style={{ fontSize: 'clamp(32px, 4.6vw, 59px)' }}
        >
          From brief to{' '}
          <span className="font-accent-serif text-[#A69D95] font-normal tracking-normal">
            ready-to-run
          </span>{' '}
          ads
        </h2>

        <div className="mt-12 sm:mt-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-7">
          {PROCESS_STEPS.map((step) => (
            <div
              key={step.number}
              className="relative border-t border-[rgba(255,232,214,0.14)] pt-8"
            >
              {/* Glowing orange dot sitting on top line */}
              <span
                aria-hidden="true"
                className="absolute -top-[5px] left-0 w-2.5 h-2.5 rounded-full bg-[#FF5A1F] shadow-[0_0_12px_2px_rgba(255,90,31,0.85)]"
              />
              <span
                aria-hidden="true"
                className="block font-accent-serif text-[52px] sm:text-[60px] leading-none text-[#FF8F45] mb-4"
              >
                {step.number}
              </span>
              <h3 className="text-[22px] font-bold text-[#F6EFE9] tracking-tight">
                {step.title}
              </h3>
              <p className="mt-2.5 text-[15px] sm:text-base leading-[1.55] text-[#A69D95]">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
