import { useEffect, useState } from 'react';
import { LuActivity, LuCircleAlert, LuLoaderCircle } from 'react-icons/lu';
import AppPageHeader from '@/components/elements/AppPageHeader';
import AssistantMetricsService, { type AssistantMetrics } from '@/services/assistantMetricsService';

function percent(value: number | null): string {
  return value == null ? '—' : `${Math.round(value * 1000) / 10}%`;
}

function money(value: number | null | undefined): string {
  return `$${(value ?? 0).toFixed(2)}`;
}

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 shadow-sm">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="mt-0.5 text-lg font-semibold text-slate-900 dark:text-slate-100">{value}</p>
      {hint && <p className="text-[11px] text-slate-400 dark:text-slate-500">{hint}</p>}
    </div>
  );
}

export function AssistantMetricsPage() {
  const [days, setDays] = useState(30);
  const [metrics, setMetrics] = useState<AssistantMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (range: number) => {
    setLoading(true);
    setError(null);
    try {
      setMetrics(await AssistantMetricsService.fetch(range));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load assistant metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(days);
  }, [days]);

  return (
    <div className="space-y-4">
      <AppPageHeader
        icon={<LuActivity className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />}
        title="Matthew AI metrics"
        subtitle="Usage, cost, latency, tool failures, feedback and preview edit rates."
        actions={
          <select
            value={days}
            onChange={(event) => setDays(Number(event.target.value))}
            aria-label="Metrics period"
            className="rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-slate-700 dark:text-slate-200"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        }
      />

      {loading && !metrics ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-16 text-slate-400">
          <LuLoaderCircle className="h-6 w-6 animate-spin" />
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <LuCircleAlert className="h-4 w-4 shrink-0" />
          {error}
        </div>
      ) : metrics ? (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            <StatCard label="Messages" value={String(metrics.usage.turns)} />
            <StatCard label="Pages scanned" value={String(metrics.usage.pages)} />
            <StatCard
              label="Voice minutes"
              value={(metrics.usage.voiceSeconds / 60).toFixed(1)}
            />
            <StatCard label="Est. cost" value={money(metrics.usage.estimatedCostUsd)} />
            <StatCard
              label="Feedback"
              value={metrics.feedback.total ? `${metrics.feedback.up} / ${metrics.feedback.down}` : '—'}
              hint={metrics.feedback.total ? `${percent(metrics.feedback.positiveRate)} positive` : 'up / down'}
            />
            <StatCard
              label="Preview edits"
              value={metrics.previews.confirmed ? percent(metrics.previews.editedRate) : '—'}
              hint={`${metrics.previews.edited} of ${metrics.previews.confirmed} confirmed`}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Model calls</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {metrics.modelCalls.total} calls · {percent(metrics.modelCalls.failureRate)} failed · avg{' '}
                {metrics.modelCalls.avgLatencyMs} ms · max {metrics.modelCalls.maxLatencyMs} ms ·{' '}
                {metrics.modelCalls.promptTokens + metrics.modelCalls.completionTokens} tokens ·
                cache hits {metrics.modelCalls.cacheHitTokens}
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="py-1.5 pr-3">Model</th>
                      <th className="py-1.5 pr-3 text-right">Calls</th>
                      <th className="py-1.5 pr-3 text-right">Failed</th>
                      <th className="py-1.5 pr-3 text-right">Avg ms</th>
                      <th className="py-1.5 text-right">Est. cost</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-700 dark:text-slate-200">
                    {metrics.modelCalls.byModel.map((row) => (
                      <tr key={row.model} className="border-t border-slate-100 dark:border-slate-700">
                        <td className="py-1.5 pr-3">{row.model}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">{row.calls}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">{row.failures}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">{row.avgLatencyMs}</td>
                        <td className="py-1.5 text-right tabular-nums">{money(row.estimatedCostUsd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Tool calls</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {metrics.toolCalls.total} calls · {percent(metrics.toolCalls.failureRate)} failed · avg{' '}
                {metrics.toolCalls.avgLatencyMs} ms · max {metrics.toolCalls.maxLatencyMs} ms
              </p>
              <div className="mt-3 max-h-64 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="py-1.5 pr-3">Tool</th>
                      <th className="py-1.5 pr-3 text-right">Calls</th>
                      <th className="py-1.5 pr-3 text-right">Failed</th>
                      <th className="py-1.5 text-right">Avg ms</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-700 dark:text-slate-200">
                    {metrics.toolCalls.byTool.map((row) => (
                      <tr key={row.name} className="border-t border-slate-100 dark:border-slate-700">
                        <td className="py-1.5 pr-3 font-mono text-[11px]">{row.name}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">{row.calls}</td>
                        <td
                          className={`py-1.5 pr-3 text-right tabular-nums ${
                            row.failures > 0 ? 'font-medium text-red-600 dark:text-red-400' : ''
                          }`}
                        >
                          {row.failures}
                        </td>
                        <td className="py-1.5 text-right tabular-nums">{row.avgLatencyMs}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Cost by model</h2>
              <table className="mt-3 w-full text-left text-xs">
                <thead className="text-[10px] uppercase tracking-wide text-slate-400">
                  <tr>
                    <th className="py-1.5 pr-3">Model</th>
                    <th className="py-1.5 pr-3 text-right">Events</th>
                    <th className="py-1.5 pr-3 text-right">Tokens</th>
                    <th className="py-1.5 text-right">Est. cost</th>
                  </tr>
                </thead>
                <tbody className="text-slate-700 dark:text-slate-200">
                  {metrics.usage.byModel.map((row) => (
                    <tr key={row.model} className="border-t border-slate-100 dark:border-slate-700">
                      <td className="py-1.5 pr-3">{row.model}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums">{row.events}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums">
                        {row.inputTokens + row.outputTokens}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">{money(row.estimatedCostUsd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Usage by business
              </h2>
              <div className="mt-3 max-h-64 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="py-1.5 pr-3">Business</th>
                      <th className="py-1.5 pr-3 text-right">Msgs</th>
                      <th className="py-1.5 pr-3 text-right">Pages</th>
                      <th className="py-1.5 pr-3 text-right">Voice s</th>
                      <th className="py-1.5 text-right">Est. cost</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-700 dark:text-slate-200">
                    {metrics.usage.byBusiness.map((row) => (
                      <tr key={row.businessId} className="border-t border-slate-100 dark:border-slate-700">
                        <td className="py-1.5 pr-3">#{row.businessId}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">{row.turns}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">{row.pages}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">{row.voiceSeconds}</td>
                        <td className="py-1.5 text-right tabular-nums">
                          {money(row.estimatedCostUsd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Recent down-rated answers
            </h2>
            {metrics.feedback.recentDown.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">No down-rated answers in this period.</p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                {metrics.feedback.recentDown.map((row) => (
                  <li key={`${row.messageId}-${row.createdAt}`}>
                    Message #{row.messageId} · business #{row.businessId}
                    {row.comment ? ` · “${row.comment}”` : ''}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

export default AssistantMetricsPage;
