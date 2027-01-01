'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import Image from 'next/image';

/* Real screenshots of the Android app (version 1.3.9), taken with a demo playlist: every film,
   series, channel, logo and picture in them was made up for the demo, so nothing here is
   copyrighted. Take them again when the app's screens change. */
const SIZE = { width: 1920, height: 1080 };

export const HOME_SCREEN = {
  src: '/images/4klive/home.jpg',
  alt: '4Klive home screen on a TV: the last channel watched, Movies, Series, TV Guide, Favorites and Continue watching',
  blur: 'data:image/webp;base64,UklGRlAAAABXRUJQVlA4IEQAAADwAQCdASoQAAkAA4BaJZQAAxYTvBcMfcAA/vDpmurIFBo7cHazImWSmRiSEQmKKpWgQQLwG18z6x4UK1VZaDxAwrIAAA==',
};

const screens = [
  {
    id: 'live-tv',
    name: 'Live TV',
    body: 'Every channel with its logo, what is on now and how long is left. The picture plays on the right before you open it.',
    alt: '4Klive Live TV page: channel groups, a channel list with the current programme and a live picture',
    blur: 'data:image/webp;base64,UklGRkgAAABXRUJQVlA4IDwAAADQAQCdASoQAAkAA4BaJZQC7AEO/t3vIAD+8wk9Vrgm8Riv+5s7E0k4XSdPhblwVKit9zKRpDgLEvP+AAA=',
  },
  {
    id: 'movies',
    name: 'Movies',
    body: 'Pick up where you stopped, then browse by category with big, clear pictures.',
    alt: '4Klive Movies page with a large picture, a Resume button and a Continue watching row',
    blur: 'data:image/webp;base64,UklGRlQAAABXRUJQVlA4IEgAAACwAQCdASoQAAkAA4BaJZwC7ACUffGQAP7yvAxeuG7lXcnPgsjCw+6lDIFnxU7A5xWY1pJcITY1zuvt8puhGgZBOBRZQAgvAAA=',
  },
  {
    id: 'series',
    name: 'Series',
    body: 'Seasons, episodes and your progress on one page. One press resumes the right episode.',
    alt: '4Klive series page with seasons, episode pictures and a Resume S1:E3 button',
    blur: 'data:image/webp;base64,UklGRlQAAABXRUJQVlA4IEgAAADQAQCdASoQAAkAA4BaJZwAAsWM6eiwAAD+8zfqwYRKPOChD4Qn0mmp82nbYYn/HKBe7F4f5eLFo7audV8l/hmizSNRLvmEAAA=',
  },
  {
    id: 'tv-guide',
    name: 'TV Guide',
    body: 'See what is on now and what comes next, channel by channel.',
    alt: '4Klive TV Guide: a programme grid with channels in rows and times in columns',
    blur: 'data:image/webp;base64,UklGRjAAAABXRUJQVlA4ICQAAAAwAQCdASoQAAkAA4BaJZwAA3AA/vHzpAdQFTXfnFnf5FM4EAA=',
  },
  {
    id: 'favorites',
    name: 'Favorites',
    body: 'Your channels, movies and series together. Hold OK to add or remove one.',
    alt: '4Klive Favorites page with rows of channels, movies and series',
    blur: 'data:image/webp;base64,UklGRmAAAABXRUJQVlA4IFQAAAAQAgCdASoQAAkAA4BaJZQCw7Yrdmxio5p4AP7xnaE3qt+HI/okDkVMg91+76BmEbWwWdl/uDZKLwzL2Q116SOFH3A+fh2r6x63h6i1cSpyeYYgaAA=',
  },
  {
    id: 'search',
    name: 'Search',
    body: 'Type two letters and search channels, movies and series at the same time.',
    alt: '4Klive Search page showing channels, movies and series found for the letters li',
    blur: 'data:image/webp;base64,UklGRkIAAABXRUJQVlA4IDYAAADQAQCdASoQAAkAA4BaJZwC7AD0kFvwAAD+8XEs1hdXPgw4JWPOuvptFwk01bWLSSvKVUglIAA=',
  },
];

/** A screenshot inside a thin TV frame. */
export function TvFrame({ src, alt, blur, sizes, priority }: { src: string; alt: string; blur: string; sizes: string; priority?: boolean }) {
  return (
    <div className="tv">
      <div className="tv-screen">
        <Image src={src} alt={alt} {...SIZE} sizes={sizes} priority={priority} placeholder="blur" blurDataURL={blur} className="tv-img" />
      </div>
      <div className="tv-foot" aria-hidden="true" />
      <style jsx>{`
        .tv { width: 100%; }
        .tv-screen {
          border-radius: 14px; overflow: hidden; background: #0f0e0c; padding: 6px;
          border: 1px solid var(--border-strong); box-shadow: 0 30px 80px rgba(0, 0, 0, 0.55);
        }
        .tv-screen :global(.tv-img) { display: block; width: 100%; height: auto; border-radius: 8px; }
        .tv-foot {
          width: 30%; height: 10px; margin: 0 auto; border-radius: 0 0 8px 8px;
          background: linear-gradient(180deg, #26262e, #15151a);
        }
      `}</style>
    </div>
  );
}

export default function AppScreens() {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent) => {
    const last = screens.length - 1;
    const next = { ArrowRight: active === last ? 0 : active + 1, ArrowLeft: active === 0 ? last : active - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  };

  return (
    <section className="section screens" id="screens">
      <div className="container">
        <span className="eyebrow center">Inside the app</span>
        <h2 className="section-title">See it before you install it</h2>
        <p className="section-subtitle">Real screenshots of 4Klive on Android TV. Choose a screen.</p>

        <div className="tabs" role="tablist" aria-label="4Klive screens" onKeyDown={onKeyDown}>
          {screens.map((s, i) => (
            <button
              key={s.id}
              ref={(el) => { tabs.current[i] = el; }}
              type="button"
              role="tab"
              id={`tab-${s.id}`}
              aria-controls={`screen-${s.id}`}
              aria-selected={i === active}
              tabIndex={i === active ? 0 : -1}
              className={i === active ? 'tab is-on' : 'tab'}
              onClick={() => setActive(i)}
            >
              {s.name}
            </button>
          ))}
        </div>

        {/* All the screens are in the page (search engines read them); hidden ones load when opened. */}
        {screens.map((s, i) => (
          <div key={s.id} role="tabpanel" id={`screen-${s.id}`} aria-labelledby={`tab-${s.id}`} hidden={i !== active} className="panel">
            <a href={`/images/4klive/${s.id}.jpg`} target="_blank" rel="noopener" aria-label={`Open the ${s.name} screenshot full size`}>
              <TvFrame src={`/images/4klive/${s.id}.jpg`} alt={s.alt} blur={s.blur} sizes="(max-width: 1060px) 94vw, 1000px" />
            </a>
            <p className="caption">{s.body}</p>
          </div>
        ))}

        <p className="demo-note">
          <span className="tap">Tap a picture to see it full size. </span>
          The films, series and channels shown are made up for the demo. Yours come from your playlist.
        </p>
      </div>

      <style jsx>{`
        .screens { background: var(--surface); }
        .container { max-width: 1000px; margin: 0 auto; padding: 0; }
        .eyebrow.center { display: flex; justify-content: center; margin-bottom: 0.85rem; }
        .section-subtitle { margin-bottom: 1.6rem; }
        .tabs { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem; margin-bottom: 1.6rem; }
        .tab {
          padding: 0.65rem 1.15rem; border-radius: 999px; cursor: pointer; white-space: nowrap;
          font: inherit; font-size: 0.92rem; font-weight: 600; color: var(--text-muted);
          background: rgba(255, 255, 255, 0.05); border: 1px solid var(--border);
          transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
        }
        .tab:hover { color: #fff; border-color: var(--border-strong); }
        .tab.is-on { background: var(--gold); border-color: var(--gold); color: #14110a; }
        .tab:focus-visible, .panel a:focus-visible { outline: 2px solid var(--gold); outline-offset: 3px; }
        .panel a { display: block; border-radius: 14px; }
        .caption { max-width: 60ch; min-height: 3.2em; margin: 1.3rem auto 0; text-align: center; color: #fff; font-size: 1.02rem; line-height: 1.6; }
        .demo-note { margin: 0.6rem auto 0; text-align: center; color: var(--text-muted); font-size: 0.85rem; line-height: 1.55; }
        .tap { display: none; }
        @media (max-width: 760px) {
          .screens { padding-left: 0.9rem; padding-right: 0.9rem; }
          .tabs { display: grid; grid-template-columns: repeat(3, 1fr); }
          .tab { padding: 0.65rem 0.3rem; font-size: 0.88rem; }
          .caption { min-height: 4.8em; }
          .tap { display: inline; }
        }
      `}</style>
    </section>
  );
}
