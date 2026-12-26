import React, { useMemo, useState } from 'react';
import type { StudyLog } from '../types';

interface WeeklyStudyChartProps {
  logs: StudyLog[];
  dailyGoal?: number;
  height?: number;
}

export const WeeklyStudyChart: React.FC<WeeklyStudyChartProps> = ({
  logs,
  dailyGoal = 4.5,
  height = 175,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const days = useMemo(() => {
    const out: { dateStr: string; label: string; hours: number; avgFocus: number; topCourse: string }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${day}`;
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const matching = logs.filter((l) => l.date === dateStr);
      const hours = matching.reduce((acc, l) => acc + l.hours, 0);
      const avgFocus = matching.length
        ? Math.round(matching.reduce((acc, l) => acc + l.focus_score, 0) / matching.length)
        : 0;
      const topCourse = matching[0]?.course_code || '—';
      out.push({ dateStr, label, hours: Number(hours.toFixed(1)), avgFocus, topCourse });
    }
    return out;
  }, [logs]);

  const maxVal = Math.max(dailyGoal + 1.2, ...days.map((d) => d.hours), 6);
  const w = 420;
  const h = height;
  const padX = 24;
  const padTop = 18;
  const padBottom = 26;
  const plotW = w - padX * 2;
  const plotH = h - padTop - padBottom;

  const points = days.map((d, idx) => {
    const x = padX + (idx / (days.length - 1)) * plotW;
    const y = padTop + plotH - (d.hours / maxVal) * plotH;
    return { x, y, ...d };
  });

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;
  const goalY = padTop + plotH - (dailyGoal / maxVal) * plotH;

  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full overflow-visible">
        <defs>
          <linearGradient id="study-area-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="study-line-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>

        {/* Daily Goal Dashed Reference Line */}
        <line
          x1={padX}
          y1={goalY}
          x2={w - padX}
          y2={goalY}
          stroke="#38BDF8"
          strokeOpacity="0.35"
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <text x={w - padX} y={goalY - 4} textAnchor="end" className="fill-sky-400/75 text-[9px] font-mono">
          Goal {dailyGoal}h
        </text>

        {/* Subtle vertical bars behind curve */}
        {points.map((p, i) => {
          const barH = Math.max(4, (p.hours / maxVal) * plotH);
          const isActive = hoveredIdx === i;
          return (
            <rect
              key={p.dateStr}
              x={p.x - 10}
              y={padTop + plotH - barH}
              width="20"
              height={barH}
              rx="6"
              fill={isActive ? 'rgba(139,92,246,0.28)' : 'rgba(148,163,184,0.10)'}
              className="transition-all duration-150"
            />
          );
        })}

        {/* Area & Line */}
        <path d={areaPath} fill="url(#study-area-grad)" />
        <path d={linePath} fill="none" stroke="url(#study-line-grad)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />

        {/* Data Points + Hit Targets */}
        {points.map((p, i) => {
          const isActive = hoveredIdx === i;
          return (
            <g
              key={p.dateStr}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle
                cx={p.x}
                cy={p.y}
                r={isActive ? 5.5 : 3.5}
                fill={isActive ? '#38BDF8' : '#8B5CF6'}
                stroke="#0B1224"
                strokeWidth="2"
              />
              <text
                x={p.x}
                y={h - 6}
                textAnchor="middle"
                className={`text-[10px] font-medium ${isActive ? 'fill-sky-400' : 'fill-slate-400'}`}
              >
                {p.label}
              </text>
              <rect x={p.x - 20} y={0} width="40" height={h} fill="transparent" />
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div className="pointer-events-none absolute right-2 top-0 rounded-xl border border-violet-500/30 bg-[var(--bg-surface-solid)] px-3 py-1.5 text-xs shadow-lg">
          <div className="font-semibold text-[var(--text-primary)]">
            {hovered.label} · <span className="font-mono-num text-sky-400">{hovered.hours}h</span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {hovered.topCourse} · Focus {hovered.avgFocus || 90}%
          </div>
        </div>
      )}
    </div>
  );
};
