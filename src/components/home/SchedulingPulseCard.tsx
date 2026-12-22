import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { fromDbTime } from '@/services/reservationService';

interface LiteReservation {
  date: string;
  time_slot: string;
  quantity_requested: number;
  is_minecraft?: boolean | null;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface SchedulingPulseCardProps {
  totalFleetCapacity: number;
  onOpenScheduling: () => void;
}

const WEEKDAY_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];

function getMondayOfCurrentWeek(): Date {
  const now = new Date();
  const day = now.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diff);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

export const SchedulingPulseCard: React.FC<SchedulingPulseCardProps> = ({
  totalFleetCapacity,
  onOpenScheduling,
}) => {
  const [reservations, setReservations] = useState<LiteReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<string>(() => toIsoDate(new Date()));

  const weekDays = useMemo(() => {
    const monday = getMondayOfCurrentWeek();
    return Array.from({ length: 5 }, (_, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      return {
        iso: toIsoDate(d),
        label: WEEKDAY_LABELS[idx],
        dayNum: d.getDate(),
      };
    });
  }, []);

  const fetchWeek = useCallback(async (isInitial = false) => {
    const start = weekDays[0]?.iso;
    const end = weekDays[weekDays.length - 1]?.iso;
    if (!start || !end) return;

    if (isInitial) setLoading(true);
    setLoadError(null);
    const { data, error } = await supabase
      .from('reservations')
      .select('date, time_slot, quantity_requested, is_minecraft')
      .gte('date', start)
      .lte('date', end)
      .order('date', { ascending: true })
      .order('time_slot', { ascending: true });

    if (error) {
      setLoadError(error.message);
      setReservations([]);
    } else {
      setReservations(
        (data || []).map((r: any) => ({
          date: String(r.date || '').slice(0, 10),
          time_slot: fromDbTime(r.time_slot || ''),
          quantity_requested: Number(r.quantity_requested) || 0,
          is_minecraft: Boolean(r.is_minecraft),
        }))
      );
    }
    setLoading(false);
  }, [weekDays]);

  useEffect(() => {
    void fetchWeek(true);
    const onFocus = () => void fetchWeek(false);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [fetchWeek]);

  const todayIso = useMemo(() => toIsoDate(new Date()), []);

  const dayStats = useMemo(() => {
    const map = new Map<
      string,
      { total: number; minecraft: number; slots: Map<string, { qty: number; minecraft: boolean }> }
    >();

    weekDays.forEach((d) => {
      map.set(d.iso, { total: 0, minecraft: 0, slots: new Map() });
    });

    reservations.forEach((r) => {
      const entry = map.get(r.date);
      if (!entry) return;
      const qty = Math.max(0, Number(r.quantity_requested) || 0);
      entry.total += qty;
      if (r.is_minecraft) entry.minecraft += qty;

      const prevSlot = entry.slots.get(r.time_slot) || { qty: 0, minecraft: false };
      entry.slots.set(r.time_slot, {
        qty: prevSlot.qty + qty,
        minecraft: prevSlot.minecraft || Boolean(r.is_minecraft),
      });
    });

    return map;
  }, [reservations, weekDays]);

  const maxDayQty = useMemo(() => {
    let max = 1;
    dayStats.forEach((s) => {
      if (s.total > max) max = s.total;
    });
    return max;
  }, [dayStats]);

  const weekMinecraftTotal = useMemo(() => {
    let sum = 0;
    dayStats.forEach((s) => {
      sum += s.minecraft;
    });
    return sum;
  }, [dayStats]);

  const activeDayIso = dayStats.has(selectedDay) ? selectedDay : todayIso;
  const activeStats = dayStats.get(activeDayIso) || {
    total: 0,
    minecraft: 0,
    slots: new Map<string, { qty: number; minecraft: boolean }>(),
  };

  const todayStats = dayStats.get(todayIso) || { total: 0, minecraft: 0, slots: new Map() };
  const safeCapacity = Math.max(1, totalFleetCapacity);
  const usagePct = Math.min(100, Math.round((todayStats.total / safeCapacity) * 100));

  const tempMeta =
    usagePct >= 75
      ? { label: 'Pico', color: 'text-light-error dark:text-dark-error', bar: 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500' }
      : usagePct >= 45
        ? { label: 'Intenso', color: 'text-amber-600 dark:text-amber-400', bar: 'bg-gradient-to-r from-emerald-500 via-amber-400 to-orange-500' }
        : usagePct >= 15
          ? { label: 'Moderado', color: 'text-light-primary dark:text-dark-primary', bar: 'bg-gradient-to-r from-sky-500 to-blue-500' }
          : { label: 'Tranquilo', color: 'text-emerald-600 dark:text-emerald-400', bar: 'bg-gradient-to-r from-emerald-500 to-teal-400' };

  const sortedSlots = useMemo(() => {
    return Array.from(activeStats.slots.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(0, 6);
  }, [activeStats]);

  return (
    <section
      aria-label="Termômetro e agenda semanal"
      className="flex-1 bg-white dark:bg-dark-surface-container-low border border-[#C9D4E4] dark:border-dark-outline-variant/80 rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_1px_2px_rgba(15,23,42,0.05),0_8px_24px_-16px_rgba(15,23,42,0.22)] dark:shadow-sm p-4 sm:p-5 flex flex-col gap-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-headline text-[15.5px] font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface truncate">
              Agenda da semana
            </h3>
            {weekMinecraftTotal > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 font-label text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap tabular-nums">
                <span className="w-1.5 h-1.5 rounded-[2px] bg-emerald-500" aria-hidden="true" />
                Minecraft · {weekMinecraftTotal}
              </span>
            )}
          </div>
          <p className="mt-0.5 font-body text-[11.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Chromebooks agendados e horários de aula
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenScheduling}
          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-light-outline-variant/75 dark:border-dark-outline-variant/75 bg-light-surface-container-low/50 dark:bg-dark-surface-container/50 font-label text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:border-light-primary/50 hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-all active:scale-[0.97] shrink-0"
        >
          Agenda
          <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
            arrow_forward
          </span>
        </button>
      </div>

      {/* Termômetro de uso do dia */}
      <div className="relative rounded-xl border border-[#D5DEEB] dark:border-dark-outline-variant/65 bg-[#F4F7FB] dark:bg-dark-surface-container/55 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-label text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-dark-on-surface-variant">
            <span className="material-symbols-outlined text-[14px] text-slate-500 dark:text-dark-on-surface-variant" aria-hidden="true">
              device_thermostat
            </span>
            Termômetro hoje
          </span>
          <span className={cn('font-label text-[11.5px] font-bold tabular-nums', tempMeta.color)}>
            {tempMeta.label} · {usagePct}%
          </span>
        </div>

        <div className="h-2.5 rounded-full bg-[#DCE4F0] dark:bg-dark-surface-container-high p-[2px] overflow-hidden">
          <div
            className={cn('h-full rounded-full transition-[width] duration-300', tempMeta.bar)}
            style={{ width: `${Math.max(todayStats.total > 0 ? 8 : 0, usagePct)}%` }}
          />
        </div>

        <div className="flex items-center justify-between font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
          <span>
            <b className="font-semibold text-light-on-surface dark:text-dark-on-surface">{todayStats.total}</b>{' '}
            agendados hoje
          </span>
          <span>capacidade {safeCapacity}</span>
        </div>
      </div>

      {/* Gráfico em blocos (estilo voxel / Minecraft) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span className="font-label font-semibold uppercase tracking-wide">Por dia (toque p/ ver aulas)</span>
          <span className="inline-flex items-center gap-2 font-body text-[10.5px]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-[2px] bg-light-primary dark:bg-dark-primary" /> Normal
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-[2px] bg-emerald-500" /> Minecraft
            </span>
          </span>
        </div>

        {loading ? (
          <div className="h-[88px] rounded-xl border border-dashed border-light-outline-variant/60 dark:border-dark-outline-variant/60 grid place-items-center font-body text-[11.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Carregando agenda...
          </div>
        ) : (
          <div className="grid grid-cols-5 gap-2 pt-1">
            {weekDays.map((day) => {
              const st = dayStats.get(day.iso) || { total: 0, minecraft: 0 };
              const blocks = st.total > 0 ? Math.max(1, Math.min(6, Math.round((st.total / maxDayQty) * 6))) : 0;
              const mcBlocks =
                st.minecraft > 0 ? Math.max(1, Math.min(blocks, Math.round((st.minecraft / Math.max(1, st.total)) * blocks))) : 0;
              const isSelected = activeDayIso === day.iso;
              const isToday = day.iso === todayIso;

              return (
                <button
                  key={day.iso}
                  type="button"
                  onClick={() => setSelectedDay(day.iso)}
                  className={cn(
                    'flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-colors',
                    isSelected
                      ? 'border-light-primary/70 dark:border-dark-primary/60 bg-[#EEF3FF] dark:bg-dark-primary/10'
                      : 'border-[#DCE4F0] dark:border-dark-outline-variant/40 bg-[#F8FAFD] dark:bg-transparent hover:border-[#B9C7DC] dark:hover:border-dark-outline-variant'
                  )}
                >
                  <span className="font-mono text-[10.5px] font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {st.total}
                  </span>

                  <div className="flex flex-col-reverse gap-[3px] h-[54px] w-full max-w-[26px] justify-start">
                    {Array.from({ length: 6 }).map((_, idx) => {
                      const filled = idx < blocks;
                      const isMc = filled && idx < mcBlocks;
                      return (
                        <span
                          key={idx}
                          className={cn(
                            'h-[6px] w-full rounded-[2px]',
                            !filled && 'bg-[#E1E8F2] dark:bg-dark-surface-container-high/45',
                            filled && !isMc && 'bg-light-primary dark:bg-dark-primary',
                            isMc && 'bg-emerald-600 dark:bg-emerald-500'
                          )}
                        />
                      );
                    })}
                  </div>

                  <div className="flex flex-col items-center leading-tight">
                    <span
                      className={cn(
                        'font-label text-[10.5px] font-semibold',
                        isToday
                          ? 'text-light-primary dark:text-dark-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      )}
                    >
                      {day.label}
                    </span>
                    <span className="font-mono text-[9.5px] opacity-60 tabular-nums">
                      {String(day.dayNum).padStart(2, '0')}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Horários de aulas do dia selecionado */}
      <div className="space-y-1.5 pt-1 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-label font-semibold uppercase tracking-wide text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Horários ({weekDays.find((d) => d.iso === activeDayIso)?.label || 'Hoje'})
          </span>
          <span className="font-mono text-[10.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {activeStats.total} chromes
          </span>
        </div>

        {sortedSlots.length === 0 ? (
          <p className="py-2 text-center font-body text-[11.5px] text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/75">
            {loadError ? `Erro ao carregar: ${loadError}` : 'Nenhum agendamento para este dia.'}
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {sortedSlots.map(([slot, info]) => (
              <span
                key={slot}
                className={cn(
                  'inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border font-mono text-[10.5px] font-medium tabular-nums',
                  info.minecraft
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low/70 dark:bg-dark-surface-container/60 text-light-on-surface dark:text-dark-on-surface'
                )}
              >
                <span className="opacity-75">{slot}</span>
                <b className="font-bold">{info.qty}</b>
              </span>
            ))}
          </div>
        )}
      </div>
      {/* Resumo da semana (preenche a base do card de forma equilibrada) */}
      <div className="mt-auto grid grid-cols-3 gap-2 pt-3 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
        <div className="rounded-xl border border-[#DCE4F0] dark:border-dark-outline-variant/50 bg-[#F4F7FB] dark:bg-dark-surface-container/50 px-2.5 py-2 text-center">
          <div className="font-mono text-[14px] font-bold text-slate-900 dark:text-dark-on-surface tabular-nums">
            {Array.from(dayStats.values()).reduce((sum, d) => sum + d.total, 0)}
          </div>
          <div className="font-label text-[10px] font-medium text-slate-500 dark:text-dark-on-surface-variant">
            Na semana
          </div>
        </div>
        <div className="rounded-xl border border-[#DCE4F0] dark:border-dark-outline-variant/50 bg-[#F4F7FB] dark:bg-dark-surface-container/50 px-2.5 py-2 text-center">
          <div className="font-mono text-[14px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {weekMinecraftTotal}
          </div>
          <div className="font-label text-[10px] font-medium text-slate-500 dark:text-dark-on-surface-variant">
            Minecraft
          </div>
        </div>
        <div className="rounded-xl border border-[#DCE4F0] dark:border-dark-outline-variant/50 bg-[#F4F7FB] dark:bg-dark-surface-container/50 px-2.5 py-2 text-center">
          <div className="font-mono text-[14px] font-bold text-slate-900 dark:text-dark-on-surface tabular-nums">
            {weekDays.reduce((best, d) => {
              const st = dayStats.get(d.iso)?.total || 0;
              return st > (dayStats.get(best.iso)?.total || 0) ? d : best;
            }, weekDays[0])?.label || '—'}
          </div>
          <div className="font-label text-[10px] font-medium text-slate-500 dark:text-dark-on-surface-variant">
            Dia pico
          </div>
        </div>
      </div>
    </section>
  );
};
