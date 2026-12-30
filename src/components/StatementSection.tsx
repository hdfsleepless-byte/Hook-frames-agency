const PILLARS = [
  {
    title: 'No shoots, no logistics',
    body: 'AI replaces the crew, the set and the shipping. You send a product link and get finished ads back.',
  },
  {
    title: 'Made for the feed',
    body: 'Hook-first openings, clear captions and pacing that fits how people scroll.',
  },
  {
    title: 'Built to test',
    body: 'Several angles per product, so you can find what converts and then put money behind it.',
  },
];

export function StatementSection() {
  return (
    <section className="bg-[#110D0B] border-y border-[rgba(255,232,214,0.10)] py-20 sm:py-28">
      <div className="max-w-[1240px] mx-auto px-5">
        <p
          className="font-bold text-[#F6EFE9] tracking-[-0.035em] leading-[1.05] max-w-[22ch]"
          style={{ fontSize: 'clamp(34px, 5vw, 70px)' }}
        >
          Brands don&apos;t need{' '}
          <span className="font-accent-serif text-[#FF8F45] font-normal tracking-normal">
            more
          </span>{' '}
          ads. They need ads people{' '}
          <span className="font-accent-serif text-[#FF8F45] font-normal tracking-normal">
            actually watch.
          </span>
        </p>

        <div className="mt-14 sm:mt-16 grid grid-cols-1 md:grid-cols-3 gap-8 sm:gap-10">
          {PILLARS.map((pillar) => (
            <div
              key={pillar.title}
              className="border-t border-[rgba(255,232,214,0.14)] pt-6"
            >
              <h3 className="text-[20px] sm:text-[22px] font-bold text-[#F6EFE9] tracking-tight">
                {pillar.title}
              </h3>
              <p className="mt-2.5 text-[15px] sm:text-base leading-[1.55] text-[#A69D95]">
                {pillar.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
