import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chessboard, type Arrow, type SquareRenderer } from 'react-chessboard';
import { ArrowLeft, ArrowRight, ChevronRight, Cpu, Crosshair, Layers } from 'lucide-react';
import { CLASSIFICATION_META } from '../utils/classificationMeta';
import { CLASSIFICATION_SHOWCASES } from '../utils/classificationShowcases';
import { findCheckedKingSquare, getBoardVisualConfig } from '../utils/boardStyles';
import type { MoveClassification } from '../types/chess';
import { ClassificationBadge } from './ClassificationBadge';
import { type SitePageTab } from './SiteChrome';

interface GuidePageProps {
  activeSection: Exclude<SitePageTab, 'home'>;
  onGoToAnalyzer: () => void;
  onScrollToSection: (section: Exclude<SitePageTab, 'home'>) => void;
}

function ResignFlagIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M4 4.5C4 3.67 4.67 3 5.5 3c1.9 0 3.7.5 5.4 1.4 1.3.7 2.7 1.1 4.1 1.1 1.2 0 2.4-.2 3.5-.7A1.2 1.2 0 0 1 20 5.9v8.8a1.2 1.2 0 0 1-.8 1.1c-1.2.5-2.6.7-4.1.7-1.7 0-3.3-.4-4.7-1.2-1.1-.6-2.2-1-3.4-1.1V20.5a1.5 1.5 0 0 1-3 0V4.5Z" />
    </svg>
  );
}

const STEPS = [
  {
    step: '01',
    title: 'Paste a Game URL or PGN',
    description:
      'Copy any Chess.com live/daily URL, Lichess game link, or raw PGN moves into the analyzer console.',
  },
  {
    step: '02',
    title: 'Run Stockfish 19 (Latest NNUE)',
    description:
      'Clears UCI hash and runs fixed-depth MultiPV=2 evaluation (D10, D12, or D15) using the latest Stockfish 19.',
  },
  {
    step: '03',
    title: 'Review Every Move & Tactic',
    description:
      'Step through moves with arrow keys, see classification badges on each piece, and follow automatic best-move arrows.',
  },
];

const ENGINE_SPECS = [
  {
    badge: 'WASM + NNUE',
    title: 'Stockfish 19 Local Engine',
    description:
      'Evaluates every position directly inside an isolated Web Worker using Stockfish 19 NNUE WebAssembly—zero queues or paywalls.',
  },
  {
    badge: 'MULTI-PV 2',
    title: 'Deterministic Depth Presets',
    description:
      'Clears UCI hash tables before every review and searches the top 2 candidate moves at Fast (D10), Balanced (D12), or Deep (D15).',
  },
  {
    badge: 'WIN% + ACPL',
    title: 'Calibrated Player Accuracy',
    description:
      'Combines win-probability shifts, sliding-window volatility weighting, and harmonic mean scoring for realistic White & Black accuracy.',
  },
];

export function GuidePage({
  activeSection,
  onGoToAnalyzer,
  onScrollToSection,
}: GuidePageProps) {
  const [selectedCls, setSelectedCls] = useState<MoveClassification>('brilliant');
  const [hoveredCls, setHoveredCls] = useState<MoveClassification | null>(null);
  const itemRefs = useRef<Partial<Record<MoveClassification, HTMLButtonElement | null>>>({});

  useEffect(() => {
    onScrollToSection(activeSection);
  }, [activeSection, onScrollToSection]);

  // IntersectionObserver updates the sticky desktop board smoothly as each vertical classification item scrolls into center
  useEffect(() => {
    const desktopMq = window.matchMedia('(min-width: 1024px)');
    if (!desktopMq.matches) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const cls = entry.target.getAttribute('data-cls') as MoveClassification | null;
            if (cls) {
              setSelectedCls(cls);
            }
          }
        }
      },
      {
        rootMargin: '-38% 0px -38% 0px',
        threshold: 0.05,
      }
    );

    for (const showcase of CLASSIFICATION_SHOWCASES) {
      const node = itemRefs.current[showcase.classification];
      if (node) observer.observe(node);
    }

    return () => observer.disconnect();
  }, []);

  const activeCls = hoveredCls ?? selectedCls;
  const activeShowcase = useMemo(
    () =>
      CLASSIFICATION_SHOWCASES.find((s) => s.classification === activeCls) ??
      CLASSIFICATION_SHOWCASES[0],
    [activeCls]
  );

  const boardVisuals = useMemo(() => getBoardVisualConfig('monochrome'), []);

  const squareStyles = useMemo<Record<string, React.CSSProperties>>(() => {
    const styles: Record<string, React.CSSProperties> = {
      [activeShowcase.from]: { backgroundColor: 'rgba(59, 130, 246, 0.30)' },
      [activeShowcase.to]: { backgroundColor: 'rgba(59, 130, 246, 0.48)' },
    };
    const checkedSquare = findCheckedKingSquare(activeShowcase.fenAfter);
    if (checkedSquare) {
      styles[checkedSquare] = { backgroundColor: 'rgba(245, 158, 11, 0.85)' };
    }
    return styles;
  }, [activeShowcase]);

  const squareRenderer = useCallback<SquareRenderer>(
    ({ square, children }) => {
      const isDestination = square === activeShowcase.to;
      const meta = isDestination ? CLASSIFICATION_META[activeShowcase.classification] : null;

      return (
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            ...squareStyles[square],
          }}
        >
          {children}
          {meta && (
            <span
              title={`${meta.label}: ${activeShowcase.san}`}
              className="pointer-events-none absolute top-0.5 right-0.5 z-20 rounded-full ring-2 ring-[#161512] shadow-md flex items-center justify-center select-none transition-transform duration-300"
            >
              <ClassificationBadge
                classification={activeShowcase.classification}
                className="w-5 h-5 sm:w-[22px] sm:h-[22px]"
              />
            </span>
          )}
        </div>
      );
    },
    [activeShowcase, squareStyles]
  );

  const arrows: Arrow[] = useMemo(() => {
    if (!activeShowcase.bestFrom || !activeShowcase.bestTo) {
      return [];
    }
    return [
      {
        startSquare: activeShowcase.bestFrom,
        endSquare: activeShowcase.bestTo,
        color: 'rgba(16, 185, 129, 0.92)',
      },
    ];
  }, [activeShowcase]);

  const activeMeta = CLASSIFICATION_META[activeShowcase.classification];

  return (
    <div className="relative flex-1 bg-[#070709] text-[#eae8e3]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 65% 35% at 50% 0%, rgba(255, 255, 255, 0.06), transparent 70%)',
        }}
      />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-20 pb-16 space-y-14">
        {/* Page Intro */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-8">
          <div className="space-y-2.5 max-w-2xl">
            <button
              type="button"
              onClick={onGoToAnalyzer}
              aria-label="Back to Analyzer"
              title="Back to Analyzer"
              className="group inline-flex items-center gap-2 py-1 text-[#b4b4bc] hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5 transition-transform duration-200 group-hover:-translate-x-1" />
              <ResignFlagIcon className="w-5 h-5 transition-transform duration-200 group-hover:scale-105" />
            </button>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
              How OpenReview Works
            </h1>
            <p className="text-sm text-[#a1a1aa] leading-relaxed">
              Powered by the latest Stockfish 19 NNUE engine for Chess.com links, Lichess URLs, and raw PGNs
            </p>
          </div>

          <button
            type="button"
            onClick={onGoToAnalyzer}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-white hover:bg-[#e4e4e7] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#08090c] transition-colors shrink-0 cursor-pointer"
          >
            Open Analyzer
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Section 1: Step-by-Step Workflow */}
        <section id="how-it-works" className="scroll-mt-28 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs uppercase tracking-wider text-[#d4d4d8]">
            <Layers className="w-4 h-4 text-white" />
            <span>3-Step Review Workflow</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-white/10 bg-[#0d0e12]/90 p-6 flex flex-col gap-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
              >
                <span className="text-xs font-mono text-[#8e8e96]">STEP {item.step}</span>
                <h2 className="text-base font-semibold text-white">{item.title}</h2>
                <p className="text-xs text-[#94949c] leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 2: Stockfish Engine & Deterministic Accuracy */}
        <section id="engine" className="scroll-mt-28 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs uppercase tracking-wider text-[#d4d4d8]">
            <Cpu className="w-4 h-4 text-white" />
            <span>Stockfish 19 NNUE Architecture</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ENGINE_SPECS.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-white/10 bg-[#0d0e12]/90 p-6 flex flex-col gap-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
              >
                <span className="text-xs font-mono text-[#8e8e96]">{item.badge}</span>
                <h2 className="text-base font-semibold text-white">{item.title}</h2>
                <p className="text-xs text-[#94949c] leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Interactive Sticky Board + Vertical Classifications Pathway Showcase */}
        <section id="features" className="scroll-mt-28 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-2 text-xs uppercase tracking-wider text-[#d4d4d8]">
                <Crosshair className="w-4 h-4 text-white" />
                <span>Move Classifications & Board Overlays</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1.5">
                Every move, explained visually
              </h2>
            </div>
            <p className="text-xs text-[#8e8e96]">
              <span className="hidden lg:inline">
                Scroll or hover any classification to preview it on the board
              </span>
              <span className="lg:hidden">
                Tap any move icon to preview it on the board below
              </span>
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,430px)_1fr] gap-4 lg:gap-8 items-start">
            {/* Mobile Compact 4x2 Icon Tile Switcher (replaces vertical scroll list on mobile) */}
            <div className="lg:hidden w-full max-w-[390px] mx-auto rounded-2xl border border-white/15 bg-[#0d0e12]/90 backdrop-blur-md p-2.5 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)]">
              <div className="grid grid-cols-4 gap-2">
                {CLASSIFICATION_SHOWCASES.map((showcase) => {
                  const meta = CLASSIFICATION_META[showcase.classification];
                  const isSelected = activeCls === showcase.classification;

                  return (
                    <button
                      key={showcase.classification}
                      type="button"
                      onClick={() => {
                        setSelectedCls(showcase.classification);
                        setHoveredCls(null);
                      }}
                      aria-pressed={isSelected}
                      className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2 px-1 transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-white/40 bg-[#181922] shadow-sm'
                          : 'border-white/[0.08] bg-[#08090c] hover:border-white/20'
                      }`}
                    >
                      <ClassificationBadge
                        classification={showcase.classification}
                        className="w-8 h-8"
                      />
                      <span
                        className={`text-[10px] font-medium leading-none truncate max-w-full ${
                          isSelected ? 'text-white' : 'text-[#a1a1aa]'
                        }`}
                      >
                        {meta.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sticky Left Chessboard Showcase (and Mobile Centerpiece + Bottom Description) */}
            <div className="w-full max-w-[390px] mx-auto lg:max-w-none lg:sticky lg:top-24 scroll-mt-20 rounded-2xl border border-white/15 bg-[#0d0e12]/90 backdrop-blur-md p-3.5 sm:p-4 space-y-3 sm:space-y-3.5 shadow-[0_28px_70px_-18px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-xs font-semibold ${activeMeta.bgClass} ${activeMeta.textClass} ${activeMeta.borderClass}`}
                  >
                    <ClassificationBadge
                      classification={activeShowcase.classification}
                      className="w-4 h-4"
                    />
                    <span>{activeMeta.label}</span>
                  </span>
                  <span className="font-mono font-semibold text-white">
                    {activeShowcase.moveLabel}
                  </span>
                </div>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#08090c] border border-white/10 text-[#d4d4d8]">
                  {activeShowcase.evalShift}
                </span>
              </div>

              <div className="w-full aspect-square rounded-xl overflow-hidden border border-white/15 bg-[#0a0b0e]">
                <Chessboard
                  options={{
                    id: 'guide-showcase-board',
                    position: activeShowcase.fenAfter,
                    pieces: boardVisuals.pieces,
                    squareStyles,
                    squareRenderer,
                    arrows,
                    allowDragging: false,
                    animationDurationInMs: 280,
                    darkSquareStyle: boardVisuals.darkSquareStyle,
                    lightSquareStyle: boardVisuals.lightSquareStyle,
                    darkSquareNotationStyle: boardVisuals.darkSquareNotationStyle,
                    lightSquareNotationStyle: boardVisuals.lightSquareNotationStyle,
                  }}
                />
              </div>

              <div className="rounded-xl bg-[#08090c] border border-white/[0.08] p-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">
                    {activeShowcase.tagline}
                  </span>
                  {activeShowcase.bestMoveSan && (
                    <span className="text-[11px] font-mono text-[#34d399]">
                      Better: {activeShowcase.bestMoveSan}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#94949c] leading-relaxed">
                  {activeShowcase.description}
                </p>
              </div>
            </div>

            {/* Right Vertical Column of Classifications (Desktop Only: Scroll & Hover) */}
            <div
              onMouseLeave={() => setHoveredCls(null)}
              className="hidden lg:block space-y-3"
            >
              {CLASSIFICATION_SHOWCASES.map((showcase, idx) => {
                const meta = CLASSIFICATION_META[showcase.classification];
                const isActive = activeCls === showcase.classification;
                const indexLabel = String(idx + 1).padStart(2, '0');

                return (
                  <button
                    key={showcase.classification}
                    ref={(el) => {
                      itemRefs.current[showcase.classification] = el;
                    }}
                    data-cls={showcase.classification}
                    type="button"
                    onMouseEnter={() => {
                      if (window.matchMedia('(hover: hover)').matches) {
                        setHoveredCls(showcase.classification);
                      }
                    }}
                    onFocus={() => {
                      if (window.matchMedia('(hover: hover)').matches) {
                        setHoveredCls(showcase.classification);
                      }
                    }}
                    onClick={() => {
                      setSelectedCls(showcase.classification);
                      setHoveredCls(null);
                    }}
                    className={`group relative w-full text-left rounded-2xl border p-4 sm:p-5 transition-all duration-300 cursor-pointer overflow-hidden ${isActive
                      ? 'border-white/30 bg-[#12131a] opacity-100 lg:translate-x-1 shadow-[0_14px_32px_-14px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.09)]'
                      : 'border-white/[0.07] bg-[#0b0c10]/75 opacity-80 lg:opacity-65 hover:opacity-95 hover:border-white/15'
                      }`}
                  >
                    {/* Active vertical accent bar */}
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: meta.color }}
                      className={`absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full transition-all duration-300 ${isActive ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-50'
                        }`}
                    />

                    <div className="flex items-start justify-between gap-3 sm:gap-4">
                      <div className="space-y-1.5 sm:space-y-2">
                        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                          <span className="font-mono text-[11px] text-[#8a8a94]">
                            {indexLabel}
                          </span>
                          <ClassificationBadge
                            classification={showcase.classification}
                            className="w-7 h-7"
                          />
                          <span className="text-sm sm:text-base font-semibold text-white">
                            {meta.label}
                          </span>
                          <span className="font-mono text-xs text-[#a1a1aa]">
                            · {showcase.moveLabel}
                          </span>
                        </div>

                        <p className="text-xs text-[#94949c] leading-relaxed sm:pl-7">
                          {showcase.description}
                        </p>
                      </div>

                      <div className="shrink-0 flex flex-col items-end gap-1.5 pt-0.5">
                        <ChevronRight
                          className={`w-4 h-4 transition-all duration-300 ${isActive
                            ? 'text-white translate-x-0.5'
                            : 'text-[#52525b] group-hover:text-[#a1a1aa]'
                            }`}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
