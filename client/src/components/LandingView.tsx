import { useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { AnalysisDepthPreset } from '../hooks/useGameAnalysis';

type PieceStyle = CSSProperties & { '--piece-opacity'?: number };

const PIXEL_ACCENT_CHARS = new Set(['e', 'o', 'p', 'u', 'y']);

function renderPixelHybridText(text: string) {
  return Array.from(text).map((char, index) =>
    PIXEL_ACCENT_CHARS.has(char) ? (
      <span
        key={index}
        style={{ fontFamily: "'Pixelify Sans', sans-serif" }}
        className="font-bold tracking-[-0.02em] text-[1.03em] leading-none"
      >
        {char}
      </span>
    ) : (
      <span key={index}>{char}</span>
    )
  );
}

interface LandingViewProps {
  onSubmitInput: (rawInput: string, preset: AnalysisDepthPreset) => Promise<void>;
  isLoading: boolean;
  error: string | null;
}

export function LandingView({ onSubmitInput, isLoading, error }: LandingViewProps) {
  const [input, setInput] = useState('');
  const [preset, setPreset] = useState<AnalysisDepthPreset>('balanced');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    await onSubmitInput(input, preset);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col justify-center md:justify-start relative overflow-hidden bg-[#070709]">
      {/* Subtle silver-white studio rim glows behind the chess pieces */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 16% 58%, rgba(255, 255, 255, 0.16), transparent 38%), radial-gradient(circle at 84% 48%, rgba(255, 255, 255, 0.15), transparent 40%), radial-gradient(circle at 50% 52%, rgba(226, 232, 240, 0.08), transparent 48%)',
        }}
      />

      {/* Hero Stage Container */}
      <section className="relative md:flex-1 flex flex-col justify-center">

        {/* Translucent Glowing Chess Piece Silhouettes — rise smoothly from bottom on load */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden md:block absolute inset-0 overflow-hidden select-none"
        >
          {/* Knight Left */}
          <img
            src="/images/knight.jpg"
            alt=""
            width={682}
            height={1024}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            className="animate-piece-rise absolute bottom-[-2%] left-[-2%] w-[34%] max-w-[460px] h-[86%] object-cover object-[68%_50%] brightness-110 contrast-105 mix-blend-screen drop-shadow-[0_0_28px_rgba(255,255,255,0.16)]"
            style={
              {
                '--piece-opacity': 0.55,
                animationDelay: '100ms',
                maskImage: 'radial-gradient(ellipse 52% 68% at 62% 52%, black 22%, transparent 74%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 52% 68% at 62% 52%, black 22%, transparent 74%)',
              } as PieceStyle
            }
          />

          {/* Rook Inner-Left */}
          <img
            src="/images/rook.jpg"
            alt=""
            width={576}
            height={1024}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            className="animate-piece-rise absolute bottom-[4%] left-[18%] w-[20%] max-w-[270px] h-[54%] object-cover object-center brightness-110 mix-blend-screen drop-shadow-[0_0_22px_rgba(255,255,255,0.14)]"
            style={
              {
                '--piece-opacity': 0.4,
                animationDelay: '180ms',
                maskImage: 'radial-gradient(ellipse 62% 64% at 50% 50%, black 20%, transparent 74%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 62% 64% at 50% 50%, black 20%, transparent 74%)',
              } as PieceStyle
            }
          />

          {/* Telemetry Bust Upper Center-Right */}
          <img
            src="/images/oracle.jpg"
            alt=""
            width={735}
            height={490}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            className="animate-piece-rise absolute top-[2%] right-[13%] w-[28%] max-w-[390px] h-[56%] object-cover object-top brightness-105 mix-blend-screen drop-shadow-[0_0_26px_rgba(255,255,255,0.14)]"
            style={
              {
                '--piece-opacity': 0.5,
                animationDelay: '220ms',
                maskImage: 'radial-gradient(ellipse 56% 62% at 60% 48%, black 22%, transparent 74%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 56% 62% at 60% 48%, black 22%, transparent 74%)',
              } as PieceStyle
            }
          />

          {/* Queen Far-Right */}
          <img
            src="/images/queen.jpg"
            alt=""
            width={576}
            height={1024}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            className="animate-piece-rise absolute bottom-[-2%] right-[-1%] w-[30%] max-w-[410px] h-[80%] object-cover object-[64%_50%] brightness-110 contrast-105 mix-blend-screen drop-shadow-[0_0_28px_rgba(255,255,255,0.16)]"
            style={
              {
                '--piece-opacity': 0.55,
                animationDelay: '140ms',
                maskImage: 'radial-gradient(ellipse 50% 70% at 60% 52%, black 22%, transparent 74%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 50% 70% at 60% 52%, black 22%, transparent 74%)',
              } as PieceStyle
            }
          />
        </div>

        {/* Hero Section + Game Review Input Console */}
        <div className="relative z-10 max-w-[700px] w-full mx-auto px-5 sm:px-6 pt-20 pb-5 md:py-10 flex flex-col items-center">
          <h1
            aria-label="Unlimited chess game review, without the paywall"
            className="animate-hero-title text-center text-[clamp(1.38rem,5.9vw,1.78rem)] sm:text-[44px] md:text-[48px] font-bold tracking-tight text-white leading-[1.16] sm:leading-[1.12] [text-wrap:balance]"
          >
            <span aria-hidden="true">
              {renderPixelHybridText('Unlimited chess game review,')}
              <br />
              <span className="text-[#d4d4d8]">
                {renderPixelHybridText('without the paywall')}
              </span>
            </span>
          </h1>

          <p
            style={{ animationDelay: '100ms' }}
            className="animate-hero-rise mt-3 sm:mt-4 text-center text-[13px] sm:text-[14.5px] text-[#a1a1aa] leading-relaxed max-w-[330px] sm:max-w-[520px] [text-wrap:balance]"
          >
            Paste a Chess.com URL, Lichess link, or PGN for Stockfish 19 analysis
          </p>

          {/* Architectural Game Review Input Console */}
          <form
            onSubmit={handleSubmit}
            style={{ animationDelay: '170ms' }}
            className="animate-hero-rise mt-5 sm:mt-8 w-full max-w-[600px] rounded-2xl border border-white/15 bg-[#0e0f13]/92 backdrop-blur-md p-3.5 sm:p-6 shadow-[0_20px_50px_-14px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <label
                htmlFor="game-input"
                className="text-[11px] sm:text-xs font-medium tracking-wide text-[#e4e4e7]"
              >
                Game URL or PGN
              </label>
              <span className="text-[10px] sm:text-[11px] text-[#8a8a94]">
                Chess.com · Lichess · Raw PGN
              </span>
            </div>

            <textarea
              ref={textareaRef}
              id="game-input"
              rows={2}
              data-lenis-prevent
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Paste Chess.com or Lichess URL, or PGN moves"
              className={`w-full min-h-[54px] sm:min-h-[82px] rounded-xl bg-[#08090c] border border-white/10 px-3 py-2 sm:px-4 sm:py-3 text-xs sm:text-sm leading-snug sm:leading-relaxed text-[#f4f4f5] placeholder:text-[#7c7c86] focus:outline-none focus:border-white/50 focus:bg-[#0a0b0f] transition-colors resize-none ${input.length === 0 ? 'overflow-hidden' : 'overflow-y-auto'
                }`}
            />

            {error && (
              <div
                role="alert"
                className="mt-2.5 sm:mt-3 rounded-lg border border-[#ca3431]/45 bg-[#ca3431]/12 px-3 py-2 sm:px-3.5 sm:py-2.5 text-xs text-[#f38d8a]"
              >
                {error}
              </div>
            )}

            {/* Control Bar inside Card */}
            <div className="mt-3 sm:mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center justify-between sm:justify-start gap-2">
                <span className="text-[11px] sm:text-xs text-[#8b8b94]">Engine depth:</span>
                <div className="inline-flex items-center rounded-lg bg-[#08090c] border border-white/10 p-0.5">
                  {(
                    [
                      { id: 'fast', label: 'Fast' },
                      { id: 'balanced', label: 'Balanced' },
                      { id: 'deep', label: 'Deep' },
                    ] as const
                  ).map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setPreset(option.id)}
                      className={`px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-medium rounded-md transition-colors cursor-pointer ${preset === option.id
                        ? 'bg-white/12 text-white border border-white/30'
                        : 'border border-transparent text-[#85858e] hover:text-[#f4f4f5]'
                        }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-white hover:bg-[#e4e4e7] disabled:opacity-45 disabled:hover:bg-white px-4 sm:px-5 py-2 text-xs sm:text-sm font-semibold text-[#08090c] transition-colors cursor-pointer shadow-sm"
              >
                {isLoading ? 'Loading game…' : 'Analyze Game'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Subtle Verification Strip — linked up under hero on mobile, pinned to bottom of fold on desktop */}
      <div
        style={{ animationDelay: '580ms' }}
        className="animate-hero-rise relative z-20 md:border-t md:border-white/[0.05] bg-transparent shrink-0"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-3.5 grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-x-4 sm:gap-x-8 gap-y-2 text-[11px] text-[#94949c]">
          {[
            'Unlimited free reviews',
            'Stockfish 19',
            'Move annotations & accuracy',
            'No account required',
          ].map((item) => (
            <span key={item} className="inline-flex items-center justify-center sm:justify-start gap-1.5">
              <Check className="w-3.5 h-3.5 text-[#e4e4e7] shrink-0" />
              <span>{item}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
