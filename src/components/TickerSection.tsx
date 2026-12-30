const TICKER_ITEMS = [
  'UGC videos',
  'Video ads',
  'AI commercials',
  'Motion graphics',
  'Static image ads',
  'Dropshipping ads',
];

function OrangeDiamond() {
  return (
    <svg
      aria-hidden="true"
      width="10"
      height="10"
      viewBox="0 0 10 10"
      className="text-[#FF5A1F] shrink-0"
      fill="currentColor"
    >
      <path d="M5 0L10 5L5 10L0 5Z" />
    </svg>
  );
}

export function TickerSection() {
  return (
    <section
      aria-label="Formats we produce"
      className="bg-[#110D0B] border-y border-[rgba(255,232,214,0.10)] py-5 sm:py-6 overflow-hidden select-none"
    >
      <div className="ticker-track">
        {[0, 1].map((dupIndex) => (
          <div
            key={dupIndex}
            aria-hidden={dupIndex === 1}
            className="flex items-center gap-8 sm:gap-12 pr-8 sm:pr-12"
          >
            {TICKER_ITEMS.map((label) => (
              <div key={`${dupIndex}-${label}`} className="flex items-center gap-8 sm:gap-12">
                <span className="text-lg sm:text-2xl font-bold tracking-tight text-[#F6EFE9] whitespace-nowrap">
                  {label}
                </span>
                <OrangeDiamond />
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
