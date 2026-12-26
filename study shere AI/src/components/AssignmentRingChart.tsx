import React from 'react';
import type { Assignment } from '../types';

interface AssignmentRingChartProps {
  assignments: Assignment[];
}

export const AssignmentRingChart: React.FC<AssignmentRingChartProps> = ({ assignments }) => {
  const total = assignments.length;
  const completed = assignments.filter((a) => a.status === 'completed').length;
  const inProgress = assignments.filter((a) => a.status === 'in_progress' || a.status === 'review').length;
  const avgProgress = total
    ? Math.round(assignments.reduce((acc, a) => acc + a.progress, 0) / total)
    : 0;

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (avgProgress / 100) * circumference;

  return (
    <div className="flex items-center gap-5">
      <div className="relative h-28 w-28 shrink-0">
        <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
          <defs>
            <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
          <circle
            cx="55"
            cy="55"
            r={radius}
            fill="none"
            stroke="rgba(148,163,184,0.16)"
            strokeWidth="10"
          />
          <circle
            cx="55"
            cy="55"
            r={radius}
            fill="none"
            stroke="url(#ring-grad)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono-num text-xl font-bold text-[var(--text-primary)]">{avgProgress}%</span>
          <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">Overall</span>
        </div>
      </div>

      <div className="flex-1 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[var(--text-secondary)]">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Completed
          </span>
          <span className="font-mono-num font-semibold text-[var(--text-primary)]">{completed}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[var(--text-secondary)]">
            <span className="h-2 w-2 rounded-full bg-violet-400" />
            Active
          </span>
          <span className="font-mono-num font-semibold text-[var(--text-primary)]">{inProgress}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[var(--text-secondary)]">
            <span className="h-2 w-2 rounded-full bg-sky-400" />
            Queued
          </span>
          <span className="font-mono-num font-semibold text-[var(--text-primary)]">
            {Math.max(0, total - completed - inProgress)}
          </span>
        </div>
      </div>
    </div>
  );
};
