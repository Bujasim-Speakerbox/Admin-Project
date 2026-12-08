import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Plus,
} from 'lucide-react';
import { ClientMovement } from '../types';

interface ClientMovementChartProps {
  movements: ClientMovement[];
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  formatMonthLabel: (month: string) => string;
  onOpenAddClient?: () => void;
}

interface MonthlyPoint {
  month: string;
  shortLabel: string;
  fullLabel: string;
  onboarded: number;
  exit: number;
  net: number;
  higher: 'onboarded' | 'exit' | 'equal';
}

export const ClientMovementChart: React.FC<ClientMovementChartProps> = ({
  movements,
  selectedMonth,
  onSelectMonth,
  formatMonthLabel,
  onOpenAddClient,
}) => {
  const [chartMode, setChartMode] = useState<'grouped' | 'net'>('grouped');
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const monthlyData = useMemo<MonthlyPoint[]>(() => {
    const map = new Map<string, { onboarded: number; exit: number }>();

    movements.forEach((m) => {
      const key = m.month || (m.date ? m.date.substring(0, 7) : '');
      if (!key) return;
      const current = map.get(key) || { onboarded: 0, exit: 0 };
      if (m.clientType === 'exit') {
        current.exit += 1;
      } else {
        current.onboarded += 1;
      }
      map.set(key, current);
    });

    return Array.from(map.keys())
      .sort()
      .map((month) => {
        const counts = map.get(month)!;
        const net = counts.onboarded - counts.exit;
        let shortLabel = month;
        try {
          const [y, m] = month.split('-');
          const d = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
          shortLabel = d.toLocaleDateString('en-US', {
            month: 'short',
            year: '2-digit',
          });
        } catch {
          shortLabel = month;
        }

        return {
          month,
          shortLabel,
          fullLabel: formatMonthLabel(month),
          onboarded: counts.onboarded,
          exit: counts.exit,
          net,
          higher: net > 0 ? 'onboarded' : net < 0 ? 'exit' : 'equal',
        };
      });
  }, [movements, formatMonthLabel]);

  const summary = useMemo(() => {
    let onboardingHighMonths = 0;
    let exitHighMonths = 0;
    let evenMonths = 0;

    monthlyData.forEach((d) => {
      if (d.higher === 'onboarded') onboardingHighMonths += 1;
      else if (d.higher === 'exit') exitHighMonths += 1;
      else evenMonths += 1;
    });

    return { onboardingHighMonths, exitHighMonths, evenMonths };
  }, [monthlyData]);

  // Compute integer Y-axis scale for grouped bars
  const maxBarValue = useMemo(() => {
    const rawMax = monthlyData.reduce(
      (max, d) => Math.max(max, d.onboarded, d.exit),
      0
    );
    if (rawMax <= 4) return 4;
    return Math.ceil(rawMax / 2) * 2;
  }, [monthlyData]);

  const yTicks = useMemo(() => {
    const step = maxBarValue <= 4 ? 1 : Math.ceil(maxBarValue / 4);
    const ticks: number[] = [];
    for (let v = 0; v <= maxBarValue; v += step) {
      ticks.push(v);
    }
    if (ticks[ticks.length - 1] < maxBarValue) {
      ticks.push(maxBarValue);
    }
    return ticks.reverse();
  }, [maxBarValue]);

  const maxAbsNet = useMemo(() => {
    const rawMax = monthlyData.reduce((max, d) => Math.max(max, Math.abs(d.net)), 0);
    return Math.max(2, rawMax);
  }, [monthlyData]);

  return (
    <section
      id="client-movement-chart-section"
      className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 shadow-xs"
    >
      {/* Chart Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-orange-500 shrink-0" />
            <h3 className="text-base font-black text-black tracking-tight">
              Monthly Onboarding vs Exit Analysis
            </h3>
          </div>
          <p className="text-xs text-zinc-500 mt-0.5">
            Compare whether client onboarding or exits are higher each month. Click any month bar to filter below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Legend & Month Verdict Summary */}
          {monthlyData.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-700 tabular-nums">
              <div className="flex items-center gap-1.5 font-semibold">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                <span>Onboarded</span>
                <span className="text-zinc-400">·</span>
                <span className="text-emerald-700 font-bold">
                  {summary.onboardingHighMonths} mo higher
                </span>
              </div>
              <div className="flex items-center gap-1.5 font-semibold">
                <span className="w-2.5 h-2.5 rounded-xs bg-pink-500 inline-block" />
                <span>Exits</span>
                <span className="text-zinc-400">·</span>
                <span className="text-pink-700 font-bold">
                  {summary.exitHighMonths} mo higher
                </span>
              </div>
            </div>
          )}

          {/* Chart Mode Switcher */}
          <div className="inline-flex p-1 bg-zinc-100 border border-zinc-200 rounded-xl">
            <button
              id="chart-mode-grouped-btn"
              type="button"
              onClick={() => setChartMode('grouped')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                chartMode === 'grouped'
                  ? 'bg-white text-black shadow-xs'
                  : 'text-zinc-600 hover:text-black'
              }`}
            >
              Side-by-Side
            </button>
            <button
              id="chart-mode-net-btn"
              type="button"
              onClick={() => setChartMode('net')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                chartMode === 'net'
                  ? 'bg-white text-black shadow-xs'
                  : 'text-zinc-600 hover:text-black'
              }`}
            >
              Net Difference
            </button>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {monthlyData.length === 0 ? (
        <div className="py-10 px-4 mt-4 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 text-center">
          <BarChart3 className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
          <h4 className="text-sm font-bold text-black">No Monthly Movement Data Yet</h4>
          <p className="text-xs text-zinc-500 max-w-md mx-auto mt-1">
            Add onboarded or exit client records to see the month-by-month comparison graph.
          </p>
          {onOpenAddClient && (
            <button
              type="button"
              onClick={onOpenAddClient}
              className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Record First Client</span>
            </button>
          )}
        </div>
      ) : chartMode === 'grouped' ? (
        /* GROUPED BAR CHART: Onboarding vs Exits Side-by-Side per Month */
        <div className="pt-5">
          <div className="overflow-x-auto pb-2">
            <div className="min-w-full inline-flex items-stretch gap-3">
              {/* Y-Axis Labels */}
              <div className="flex flex-col justify-between h-[210px] pr-2 text-[11px] font-mono tabular-nums text-zinc-400 select-none shrink-0 text-right pb-[1px]">
                {yTicks.map((tick) => (
                  <span key={tick} className="leading-none -translate-y-1">
                    {tick}
                  </span>
                ))}
              </div>

              {/* Plot Area + Month Columns */}
              <div className="relative flex-1 min-w-[320px]">
                {/* Horizontal Reference Gridlines */}
                <div className="absolute inset-x-0 top-0 h-[210px] flex flex-col justify-between pointer-events-none">
                  {yTicks.map((tick) => (
                    <div
                      key={tick}
                      className={`w-full border-b ${
                        tick === 0
                          ? 'border-zinc-300'
                          : 'border-dashed border-zinc-200'
                      }`}
                    />
                  ))}
                </div>

                {/* Month Bar Groups */}
                <div className="relative z-10 flex items-end justify-around gap-3 sm:gap-4 px-2">
                  {monthlyData.map((item) => {
                    const onboardPct = (item.onboarded / maxBarValue) * 100;
                    const exitPct = (item.exit / maxBarValue) * 100;
                    const isSelected = selectedMonth === item.month;
                    const isHovered = hoveredMonth === item.month;

                    return (
                      <div
                        key={item.month}
                        className="relative flex flex-col items-center flex-1 min-w-[78px] max-w-[130px]"
                      >
                        {/* Interactive Hover Tooltip */}
                        {isHovered && (
                          <div className="absolute -top-2 -translate-y-full z-30 w-44 p-2.5 rounded-xl bg-zinc-900 text-white shadow-lg text-[11px] pointer-events-none border border-zinc-700">
                            <p className="font-bold text-white border-b border-zinc-700 pb-1 mb-1.5">
                              {item.fullLabel}
                            </p>
                            <div className="space-y-1 tabular-nums">
                              <div className="flex items-center justify-between">
                                <span className="text-emerald-300">Onboarded</span>
                                <span className="font-bold">{item.onboarded}</span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-pink-300">Exit Clients</span>
                                <span className="font-bold">{item.exit}</span>
                              </div>
                              <div className="pt-1 mt-1 border-t border-zinc-700 flex items-center justify-between font-bold">
                                <span className="text-zinc-300">Comparison</span>
                                <span
                                  className={
                                    item.higher === 'onboarded'
                                      ? 'text-emerald-400'
                                      : item.higher === 'exit'
                                      ? 'text-pink-400'
                                      : 'text-zinc-300'
                                  }
                                >
                                  {item.higher === 'onboarded'
                                    ? `Onboard +${item.net}`
                                    : item.higher === 'exit'
                                    ? `Exit +${Math.abs(item.net)}`
                                    : 'Equal (0)'}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          id={`chart-month-bar-${item.month}`}
                          onClick={() =>
                            onSelectMonth(isSelected ? 'all' : item.month)
                          }
                          onMouseEnter={() => setHoveredMonth(item.month)}
                          onMouseLeave={() => setHoveredMonth(null)}
                          onFocus={() => setHoveredMonth(item.month)}
                          onBlur={() => setHoveredMonth(null)}
                          title={`Click to ${isSelected ? 'show all months' : `filter ${item.fullLabel}`}`}
                          className={`w-full flex flex-col items-center rounded-xl transition-colors cursor-pointer px-1.5 pt-1 pb-2 ${
                            isSelected
                              ? 'bg-orange-50/70 ring-1 ring-orange-300'
                              : 'hover:bg-zinc-50'
                          }`}
                        >
                          {/* Bars Area */}
                          <div className="w-full h-[210px] flex items-end justify-center gap-2 sm:gap-2.5 pt-6">
                            {/* Onboarded Bar */}
                            <div className="flex flex-col items-center justify-end h-full w-6 sm:w-8">
                              <span className="text-[11px] font-bold tabular-nums text-emerald-700 mb-1 leading-none">
                                {item.onboarded}
                              </span>
                              <div
                                className={`w-full rounded-t-md transition-all duration-200 ${
                                  item.onboarded > 0
                                    ? 'bg-emerald-500 hover:bg-emerald-600'
                                    : 'bg-zinc-200'
                                }`}
                                style={{
                                  height:
                                    item.onboarded > 0
                                      ? `max(6px, ${onboardPct}%)`
                                      : '2px',
                                }}
                              />
                            </div>

                            {/* Exit Bar */}
                            <div className="flex flex-col items-center justify-end h-full w-6 sm:w-8">
                              <span className="text-[11px] font-bold tabular-nums text-pink-700 mb-1 leading-none">
                                {item.exit}
                              </span>
                              <div
                                className={`w-full rounded-t-md transition-all duration-200 ${
                                  item.exit > 0
                                    ? 'bg-pink-500 hover:bg-pink-600'
                                    : 'bg-zinc-200'
                                }`}
                                style={{
                                  height:
                                    item.exit > 0 ? `max(6px, ${exitPct}%)` : '2px',
                                }}
                              />
                            </div>
                          </div>

                          {/* X-Axis Month Label + Higher Indicator */}
                          <div className="mt-2.5 text-center w-full">
                            <p
                              className={`text-xs font-bold truncate ${
                                isSelected ? 'text-orange-600' : 'text-black'
                              }`}
                            >
                              {item.shortLabel}
                            </p>
                            <p
                              className={`mt-0.5 inline-flex items-center justify-center gap-0.5 text-[10px] font-bold tabular-nums ${
                                item.higher === 'onboarded'
                                  ? 'text-emerald-700'
                                  : item.higher === 'exit'
                                  ? 'text-pink-700'
                                  : 'text-zinc-500'
                              }`}
                            >
                              {item.higher === 'onboarded' ? (
                                <>
                                  <ArrowUpRight className="w-3 h-3" />
                                  <span>+{item.net} High Onboard</span>
                                </>
                              ) : item.higher === 'exit' ? (
                                <>
                                  <ArrowDownRight className="w-3 h-3" />
                                  <span>{item.net} High Exit</span>
                                </>
                              ) : (
                                <>
                                  <Minus className="w-3 h-3" />
                                  <span>Balanced</span>
                                </>
                              )}
                            </p>
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* NET DIFFERENCE DIVERGING BAR VIEW: Above 0 = Onboarding higher, Below 0 = Exit higher */
        <div className="pt-6">
          <div className="overflow-x-auto pb-2">
            <div className="min-w-[320px] relative">
              <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-500 mb-2 px-2">
                <span className="text-emerald-700 font-bold flex items-center gap-1">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  Above line: Onboarding higher
                </span>
                <span className="text-pink-700 font-bold flex items-center gap-1">
                  <ArrowDownRight className="w-3.5 h-3.5" />
                  Below line: Exits higher
                </span>
              </div>

              <div className="relative flex items-stretch justify-around gap-3 sm:gap-4 px-2 h-[220px]">
                {/* Center 0 Baseline */}
                <div className="absolute inset-x-0 top-1/2 border-b-2 border-zinc-300 pointer-events-none" />

                {monthlyData.map((item) => {
                  const pct = (Math.abs(item.net) / maxAbsNet) * 85;
                  const isSelected = selectedMonth === item.month;

                  return (
                    <button
                      key={item.month}
                      type="button"
                      onClick={() =>
                        onSelectMonth(isSelected ? 'all' : item.month)
                      }
                      className={`relative z-10 flex-1 min-w-[74px] max-w-[120px] flex flex-col items-center rounded-xl px-1.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-orange-50/70 ring-1 ring-orange-300'
                          : 'hover:bg-zinc-50'
                      }`}
                    >
                      {/* Top Half (Positive Net = Onboarding Higher) */}
                      <div className="w-full h-1/2 flex flex-col items-center justify-end pb-0.5">
                        {item.net > 0 && (
                          <>
                            <span className="text-[11px] font-bold tabular-nums text-emerald-700 mb-1">
                              +{item.net}
                            </span>
                            <div
                              className="w-8 sm:w-10 rounded-t-md bg-emerald-500"
                              style={{ height: `max(10px, ${pct}%)` }}
                            />
                          </>
                        )}
                        {item.net === 0 && (
                          <span className="text-[10px] font-bold tabular-nums text-zinc-400 mb-1.5">
                            0
                          </span>
                        )}
                      </div>

                      {/* Bottom Half (Negative Net = Exit Higher) */}
                      <div className="w-full h-1/2 flex flex-col items-center justify-start pt-0.5">
                        {item.net < 0 && (
                          <>
                            <div
                              className="w-8 sm:w-10 rounded-b-md bg-pink-500"
                              style={{ height: `max(10px, ${pct}%)` }}
                            />
                            <span className="text-[11px] font-bold tabular-nums text-pink-700 mt-1">
                              {item.net}
                            </span>
                          </>
                        )}
                      </div>

                      {/* Month Label */}
                      <span
                        className={`text-[11px] font-bold mt-1 pb-1 truncate ${
                          isSelected ? 'text-orange-600' : 'text-black'
                        }`}
                      >
                        {item.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
