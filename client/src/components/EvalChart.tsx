import {
  Area,
  AreaChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { EngineEvaluation, MoveReview } from '../types/chess';
import { evalToWinPercent } from '../utils/moveClassifier';
import { CLASSIFICATION_META } from '../utils/classificationMeta';
import { formatEvalLabel } from './EvalBar';

interface EvalChartProps {
  startingEval: EngineEvaluation;
  moves: MoveReview[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

interface ChartPoint {
  ply: number;
  label: string;
  whiteWinPct: number;
  evalLabel: string;
  classification?: MoveReview['classification'];
  san?: string;
}

export function EvalChart({
  startingEval,
  moves,
  currentPly,
  onSelectPly,
}: EvalChartProps) {
  const data: ChartPoint[] = [
    {
      ply: 0,
      label: 'Start',
      whiteWinPct: Math.round(evalToWinPercent(startingEval) * 10) / 10,
      evalLabel: formatEvalLabel(startingEval),
    },
    ...moves.map((m) => ({
      ply: m.ply,
      label: `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san}`,
      whiteWinPct: Math.round(m.winPctAfter * 10) / 10,
      evalLabel: formatEvalLabel(m.evalAfter),
      classification: m.classification,
      san: m.san,
    })),
  ];

  return (
    <div className="bg-[#0d0e12]/88 backdrop-blur-md border border-white/10 rounded-2xl p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs font-medium uppercase tracking-wider text-[#a1a1aa]">
          Win Probability & Advantage
        </span>
        <span className="text-[11px] text-[#8a8a94]">Click any point to jump</span>
      </div>

      <div className="h-28 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 6, right: 6, left: -28, bottom: 0 }}
            onClick={(state) => {
              const idx =
                typeof state?.activeTooltipIndex === 'number'
                  ? state.activeTooltipIndex
                  : undefined;
              if (idx !== undefined && data[idx]) {
                onSelectPly(data[idx].ply);
              }
            }}
          >
            <defs>
              <linearGradient id="whiteAdvantageGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f4f4f5" stopOpacity={0.38} />
                <stop offset="95%" stopColor="#f4f4f5" stopOpacity={0.03} />
              </linearGradient>
            </defs>

            <XAxis dataKey="ply" hide />
            <YAxis domain={[0, 100]} ticks={[0, 50, 100]} hide />

            <ReferenceLine y={50} stroke="#2e3039" strokeDasharray="3 3" />
            <ReferenceLine x={currentPly} stroke="#f4f4f5" strokeWidth={1.5} />

            <Tooltip
              cursor={{ stroke: '#52525b', strokeWidth: 1 }}
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const pt = payload[0].payload as ChartPoint;
                const meta = pt.classification ? CLASSIFICATION_META[pt.classification] : null;
                return (
                  <div className="rounded-lg bg-[#08090c] border border-white/15 px-2.5 py-1.5 text-xs shadow-lg">
                    <div className="flex items-center gap-2 font-medium text-white">
                      <span>{pt.label}</span>
                      <span className="font-mono text-[#d4d4d8]">{pt.evalLabel}</span>
                    </div>
                    <div className="text-[11px] text-[#a1a1aa] mt-0.5 flex items-center gap-2">
                      <span>White win: {pt.whiteWinPct.toFixed(0)}%</span>
                      {meta && (
                        <span style={{ color: meta.color }} className="font-medium">
                          {meta.symbol} {meta.label}
                        </span>
                      )}
                    </div>
                  </div>
                );
              }}
            />

            <Area
              type="monotone"
              dataKey="whiteWinPct"
              stroke="#e4e4e7"
              strokeWidth={1.75}
              fill="url(#whiteAdvantageGrad)"
              isAnimationActive={false}
              activeDot={{ r: 4, fill: '#ffffff', stroke: '#09090b', strokeWidth: 1.5 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
