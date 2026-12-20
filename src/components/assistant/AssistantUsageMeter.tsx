import type { AssistantUsageSummary } from '../../types/assistant';

interface AssistantUsageMeterProps {
  usage: AssistantUsageSummary;
  compact?: boolean;
}

interface UsageRow {
  label: string;
  used: number;
  limit: number;
  percent: number;
  unit: string;
}

function buildRows(usage: AssistantUsageSummary): UsageRow[] {
  return [
    {
      label: 'Messages',
      used: usage.turns.used,
      limit: usage.turns.limit,
      percent: usage.turns.percent,
      unit: '',
    },
    {
      label: 'Scanned pages',
      used: usage.pages.used,
      limit: usage.pages.limit,
      percent: usage.pages.percent,
      unit: '',
    },
    {
      label: 'Voice minutes',
      used: Math.floor(usage.voiceSeconds.used / 60),
      limit: usage.voiceSeconds.limitMinutes,
      percent: usage.voiceSeconds.percent,
      unit: ' min',
    },
  ];
}

export function getUsageWarning(usage: AssistantUsageSummary): string | null {
  const threshold = Math.round((usage.warnRatio || 0.8) * 100);
  const blocked = buildRows(usage).filter((row) => row.limit > 0 && row.used >= row.limit);
  if (blocked.length > 0) {
    return `Monthly limit reached for: ${blocked.map((row) => row.label.toLowerCase()).join(', ')}.`;
  }
  const near = buildRows(usage).filter((row) => row.limit > 0 && row.percent >= threshold);
  if (near.length > 0) {
    return `You're close to your monthly ${near.map((row) => row.label.toLowerCase()).join(', ')} allowance.`;
  }
  return null;
}

export function AssistantUsageMeter({ usage, compact = false }: AssistantUsageMeterProps) {
  const rows = buildRows(usage);
  const threshold = Math.round((usage.warnRatio || 0.8) * 100);

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400 dark:text-slate-500">
        {rows.map((row, index) => (
          <span key={row.label} className="flex items-center gap-2">
            <span
              className={
                row.percent >= 100
                  ? 'text-red-500 font-medium'
                  : row.percent >= threshold
                    ? 'text-amber-600 dark:text-amber-400'
                    : ''
              }
            >
              {row.label}: {row.used}/{row.limit}
              {row.unit}
            </span>
            {index < rows.length - 1 && <span aria-hidden>·</span>}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {rows.map((row) => {
        const barColor =
          row.percent >= 100
            ? 'bg-red-500'
            : row.percent >= threshold
              ? 'bg-amber-500'
              : 'bg-indigo-500';
        return (
          <div key={row.label}>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>{row.label}</span>
              <span className="tabular-nums">
                {row.used}/{row.limit}
                {row.unit}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div
                className={`h-full rounded-full ${barColor}`}
                style={{ width: `${Math.min(100, Math.max(0, row.percent))}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default AssistantUsageMeter;
