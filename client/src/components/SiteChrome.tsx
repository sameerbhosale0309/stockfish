import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Cpu, Crosshair, Layers, Play } from 'lucide-react';

export type SitePageTab = 'home' | 'how-it-works' | 'engine' | 'features';

interface SiteHeaderProps {
  activeTab: SitePageTab;
  onSelectTab: (tab: SitePageTab) => void;
}

const ALL_NAV_ITEMS: Array<{
  id: SitePageTab;
  label: string;
  Icon: typeof Play;
}> = [
    { id: 'home', label: 'Analyze', Icon: Play },
    { id: 'how-it-works', label: 'How It Works', Icon: Layers },
    { id: 'engine', label: 'Engine', Icon: Cpu },
    { id: 'features', label: 'Features', Icon: Crosshair },
  ];

export function SiteHeader({ activeTab, onSelectTab }: SiteHeaderProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [togglePulseKey, setTogglePulseKey] = useState(0);
  const headerRef = useRef<HTMLElement | null>(null);

  // Exclude the current page so only the 3 destination pages remain in the navbar
  const visibleItems = ALL_NAV_ITEMS.filter((item) => item.id !== activeTab);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    const handlePointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [mobileMenuOpen]);

  const handleToggleMobileMenu = () => {
    setTogglePulseKey((k) => k + 1);
    setMobileMenuOpen((prev) => !prev);
  };

  return (
    <header ref={headerRef} className="fixed top-2.5 inset-x-0 z-40 px-4 sm:px-6 pointer-events-none">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Left Brand (Visible on both Mobile & Desktop) */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onSelectTab('home');
          }}
          className="pointer-events-auto flex items-center gap-2 sm:gap-2.5 cursor-pointer text-left shrink-0 rounded-full bg-[#070709]/60 md:bg-transparent backdrop-blur-md md:backdrop-blur-none px-2.5 py-1.5 md:p-0 border border-white/10 md:border-transparent"
        >
          <span className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-[#e4e4e7] text-[#070709] font-bold text-sm sm:text-base shadow-sm">
            ♞
          </span>
          <span className="font-semibold tracking-tight text-sm sm:text-[15px] text-[#f4f4f5]">
            OpenReview
          </span>
        </button>

        {/* Desktop Center Sleek Single-Row Capsule Navbar */}
        <nav
          aria-label="Primary"
          onMouseLeave={() => setHoveredIndex(null)}
          className="pointer-events-auto hidden md:block animate-nav-capsule w-[416px] rounded-full bg-white/95 backdrop-blur-xl border border-white/90 p-1.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.75)]"
        >
          <div className="relative grid grid-cols-3 items-center">
            {/* Full-height Sliding Pill matching the rounded-full inner pill shape */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 left-0 w-1/3 rounded-full bg-[#0d1613] shadow-[0_4px_12px_-3px_rgba(13,22,19,0.55)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${hoveredIndex === null ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
                }`}
              style={{ transform: `translateX(${(hoveredIndex ?? 0) * 100}%)` }}
            />

            {visibleItems.map(({ id, label, Icon }, idx) => {
              const isHovered = hoveredIndex === idx;
              return (
                <button
                  key={id}
                  type="button"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onFocus={() => setHoveredIndex(idx)}
                  onBlur={() => setHoveredIndex(null)}
                  onClick={() => {
                    setHoveredIndex(null);
                    onSelectTab(id);
                  }}
                  style={{ animationDelay: `${idx * 60}ms` }}
                  className="animate-nav-item relative z-10 h-8 sm:h-9 rounded-full flex items-center justify-center gap-1.5 px-3 cursor-pointer select-none focus:outline-none"
                >
                  <span
                    className={`text-xs font-semibold tracking-tight whitespace-nowrap transition-colors duration-200 ${isHovered ? 'text-white' : 'text-[#181a1f]'
                      }`}
                  >
                    {label}
                  </span>
                  <span
                    className={`inline-flex items-center justify-center w-4 h-4 rounded-full transition-all duration-250 ${isHovered
                      ? 'bg-white text-[#0d1613] scale-100 opacity-100'
                      : 'bg-[#181a1f]/10 text-[#4b5158] scale-90 opacity-75'
                      }`}
                  >
                    <Icon strokeWidth={2.2} className="w-2.5 h-2.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Right Status Pill (Desktop) */}
        <div className="pointer-events-auto hidden md:flex items-center justify-end shrink-0">
          {/* <span className="px-3 py-1.5 rounded-full border border-white/15 bg-[#0d0e12]/75 backdrop-blur-md text-[11px] text-[#b5b5be]">
            Stockfish 19 WASM
          </span> */}
        </div>

        {/* Mobile Right: Kinetic 3-Light-Lines Menu Toggle */}
        <button
          type="button"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          onClick={handleToggleMobileMenu}
          className={`pointer-events-auto md:hidden group relative flex h-10 w-10 items-center justify-center rounded-xl border backdrop-blur-xl transition-all duration-300 cursor-pointer ${mobileMenuOpen
            ? 'border-white/40 bg-white/15 shadow-md scale-95'
            : 'border-white/20 bg-[#0d0e12]/85 shadow-[0_10px_28px_-8px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.14)] hover:border-white/35'
            }`}
        >
          {togglePulseKey > 0 && (
            <span
              key={togglePulseKey}
              aria-hidden="true"
              className="animate-hamburger-ring pointer-events-none absolute inset-0 rounded-xl border border-white/60"
            />
          )}
          <span className="relative flex flex-col items-end justify-center w-5 h-4">
            {/* Top light line */}
            <span
              className={`block h-[2px] rounded-full bg-[#f4f4f5] shadow-[0_0_8px_rgba(255,255,255,0.55)] transition-all duration-400 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${mobileMenuOpen
                ? 'w-5 translate-y-[6px] rotate-45'
                : 'w-5 group-hover:w-3.5'
                }`}
            />
            {/* Middle light line */}
            <span
              className={`my-[4px] block h-[2px] rounded-full bg-[#e4e4e7] shadow-[0_0_8px_rgba(255,255,255,0.45)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${mobileMenuOpen
                ? 'w-0 translate-x-3 opacity-0'
                : 'w-3.5 group-hover:w-5'
                }`}
            />
            {/* Bottom light line */}
            <span
              className={`block h-[2px] rounded-full bg-[#f4f4f5] shadow-[0_0_8px_rgba(255,255,255,0.55)] transition-all duration-400 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${mobileMenuOpen
                ? 'w-5 -translate-y-[6px] -rotate-45'
                : 'w-4 group-hover:w-4.5'
                }`}
            />
          </span>
        </button>
      </div>

      {/* Mobile Animated Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="pointer-events-auto md:hidden mt-2.5 mx-auto max-w-md animate-mobile-drawer rounded-2xl border border-white/15 bg-[#0b0c10]/95 backdrop-blur-2xl p-2 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.1)]">
          <div className="flex items-center justify-between px-3 pt-1.5 pb-2 border-b border-white/10">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8e8e96]">
              Navigation
            </span>
            <span className="px-2 py-0.5 rounded-full border border-white/10 bg-white/[0.04] text-[10px] text-[#b5b5be]">
              Stockfish 19
            </span>
          </div>

          <div className="mt-1.5 space-y-1">
            {visibleItems.map(({ id, label, Icon }, idx) => (
              <button
                key={id}
                type="button"
                style={{ animationDelay: `${idx * 65}ms` }}
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSelectTab(id);
                }}
                className="animate-mobile-item group w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#e4e4e7] hover:bg-white hover:text-[#08090c] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white group-hover:bg-[#08090c]/10 group-hover:text-[#08090c] transition-colors">
                    <Icon className="w-3.5 h-3.5" strokeWidth={2.2} />
                  </span>
                  <span>{label}</span>
                </span>
                <ArrowUpRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}

export function WhiteChessFooter() {
  return (
    <footer className="relative bg-white text-[#2b2d31] border-t border-black/10 overflow-hidden">
      <div className="relative">
        {/* Subtle Crown Silhouette anchored to the right side of the footer */}
        <svg
          aria-hidden="true"
          viewBox="0 0 160 110"
          className="pointer-events-none absolute right-3 sm:right-6 top-3 sm:top-1/2 sm:-translate-y-1/2 h-[74px] sm:h-[112px] w-auto fill-[#2b2d31]/[0.07]"
        >
          <path d="M18 96L6 30l32 34L62 16l18 46 18-46 24 48 32-34-12 66H18zm-2 6h128v8H16v-8z" />
        </svg>

        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between md:min-h-[144px]">
          {/* Left: Stepped Charcoal & White Checkerboard + King + Brand */}
          <div className="w-full md:w-auto flex items-center self-stretch shrink-0 select-none border-b border-black/10 md:border-b-0">
            <div className="grid grid-cols-5 grid-rows-3" aria-hidden="true">
              {/* Row 1 */}
              <div className="w-9 h-9 sm:w-12 sm:h-12 bg-[#2b2d31]" />
              <div className="w-9 h-9 sm:w-12 sm:h-12 bg-white" />
              <div className="w-9 h-9 sm:w-12 sm:h-12 bg-[#2b2d31]" />
              <div className="w-9 h-9 sm:w-12 sm:h-12 bg-white" />
              <div className="w-9 h-9 sm:w-12 sm:h-12 bg-white" />
              {/* Row 2 */}
              <div className="w-9 h-9 sm:w-12 sm:h-12 bg-white" />
              <div className="w-9 h-9 sm:w-12 sm:h-12 bg-[#2b2d31]" />
              <div className="w-9 h-9 sm:w-12 sm:h-12 bg-white" />
              <div className="w-9 h-9 sm:w-12 sm:h-12 bg-[#2b2d31]" />
              <div className="w-9 h-9 sm:w-12 sm:h-12 bg-white flex items-center justify-center pl-1">
                <svg
                  viewBox="0 0 32 36"
                  className="w-7 h-7 sm:w-8 sm:h-8 fill-[#2b2d31]"
                  role="img"
                  aria-label="Chess King"
                >
                  <path d="M15 2h2v3h3v2h-3v2.3c2.8.5 5 2.8 5 5.7 0 1.9-.9 3.6-2.3 4.7L21.5 26H10.5l1.8-6.3A5.8 5.8 0 0 1 10 15c0-2.9 2.2-5.2 5-5.7V7h-3V5h3V2zM8 28h16v3H8v-3zm-1 4h18v2H7v-2z" />
                </svg>
              </div>
              {/* Row 3 */}
              <div className="w-9 h-9 sm:w-12 sm:h-12 bg-[#2b2d31]" />
              <div className="w-9 h-9 sm:w-12 sm:h-12 bg-white" />
              <div className="w-9 h-9 sm:w-12 sm:h-12 bg-[#2b2d31]" />
              <div className="w-9 h-9 sm:w-12 sm:h-12 bg-white" />
              <div className="w-9 h-9 sm:w-12 sm:h-12 bg-white" />
            </div>

            <span className="pl-2 pr-6 text-base sm:text-xl font-normal tracking-tight text-[#2b2d31]">
              OpenReview
            </span>
          </div>

          {/* Right: Horizontal Grandmaster Quotes Split by Center Rule (Mobile & Desktop) */}
          <div className="relative w-full md:w-auto flex-1 flex items-center justify-center px-4 sm:px-10 py-3.5 sm:py-6">
            <div className="relative z-10 w-full sm:w-auto flex flex-row items-stretch gap-3 sm:gap-5 max-w-xl text-[10px] sm:text-xs leading-snug sm:leading-relaxed text-[#4b4e54]">
              <blockquote className="flex-1 min-w-0 sm:flex-initial sm:max-w-[290px] flex flex-col justify-center space-y-1">
                <p className="italic">
                  “Without the element of enjoyment, it is not worth trying to excel at anything.”
                </p>
                <footer className="not-italic font-semibold text-[#2b2d31]">
                  — Magnus Carlsen
                </footer>
              </blockquote>

              <div
                aria-hidden="true"
                className="w-[2px] shrink-0 bg-[#2b2d31]/65"
              />

              <blockquote className="flex-1 min-w-0 sm:flex-initial sm:shrink-0 flex flex-col justify-center space-y-1">
                <p className="italic">“Never stop dreaming and fighting.”</p>
                <footer className="not-italic font-semibold text-[#2b2d31]">
                  — Viswanathan Anand
                </footer>
              </blockquote>
            </div>
          </div>
        </div>
      </div>

      {/* Copyright & LinkedIn Bottom Bar */}
      <div className="border-t border-black/10 bg-[#f8f9fa]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-2.5 pb-[max(2.25rem,env(safe-area-inset-bottom))] md:py-2.5 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-1.5 md:gap-2 text-[11px] text-[#555860]">
          <div className="hidden md:block" />
          <span className="text-center">
            © {new Date().getFullYear()} OpenReview. All rights reserved.
          </span>
          <span className="text-center md:text-right">
            Built By - {' '}
            <a
              href="https://www.linkedin.com/in/sameerbhosale03"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#2b2d31] underline decoration-[#2b2d31]/40 underline-offset-2 hover:decoration-[#2b2d31] transition-colors"
            >
              LinkedIn
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
