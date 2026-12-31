import { useSchoolSlots } from '@/services/schoolScheduleService';
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { toast } from '@/hooks/use-toast';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import '@/styles/scheduling-glass-nav.css';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ChevronLeft, ChevronRight, Calendar, Loader2, Monitor, AlertTriangle, CalendarDays, CalendarRange, Plus } from 'lucide-react';
import { useDatabase } from '@/hooks/useDatabase';
import { useAuth } from '@/contexts/AuthContext';
import { useOrganization } from '@/contexts/OrganizationContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format, startOfMonth, endOfMonth, isSaturday, isSunday, addDays, isSameWeek } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { getStartOfWeek, formatWeekRange, changeWeek, getWeekDays, changeMonth, getInitialSchedulingDate } from '@/utils/scheduling';
import { SchedulingCalendar } from '@/components/scheduling/SchedulingCalendar';
import { SchedulingMonthView } from '@/components/scheduling/SchedulingMonthView';
import { MyReservationsView } from '@/components/scheduling/MyReservationsView';
import { LiquidGlassNav } from '@/components/scheduling/LiquidGlassNav';
import { LiquidGlassSegmented } from '@/components/ui/liquid-glass-segmented';
import { getUserReservations } from '@/services/reservationService';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useNavigate } from 'react-router-dom';
const fetchProfessores = async () => {
  const {
    data,
    error
  } = await supabase.from('professores').select('id, nome_completo').order('nome_completo', {
    ascending: true
  });
  if (error) throw error;
  return data;
};
const SchedulingPage = () => {
  // Horários editados em Configurações
  const slotsVersion = useSchoolSlots();
  const {
    user
  } = useAuth();
  const {
    getReservationsForWeek,
    getTotalAvailableChromebooks,
    getSystemSetting,
    updateSystemSetting,
    getBlockedDates,
  } = useDatabase();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { organization } = useOrganization();
  const featuredRoomName = organization.settings?.featured_room_name || 'Sala Google';
  const shouldReduceMotion = useReducedMotion();
  const [currentDate, setCurrentDate] = useState(getInitialSchedulingDate());
  const [viewMode, setViewMode] = useState<'weekly' | 'monthly' | 'my_reservations'>('weekly');
  const [calendarFilter, setCalendarFilter] = useState<'all' | 'sala_google' | 'mine'>('all');

  const { data: blockedDates = [] } = useQuery({
    queryKey: ['blocked-dates'],
    queryFn: getBlockedDates,
    staleTime: 60000,
  });
  const lastWeeklyDate = useRef<Date | null>(null);
  const lastMonthlyDate = useRef<Date | null>(null);
  const [isMonthsExpanded, setIsMonthsExpanded] = useState(false);
  const [isCommandCenterExpanded, setIsCommandCenterExpanded] = useState(true);
  const {
    startDate,
    endDate,
    displayRange
  } = useMemo(() => {
    if (viewMode === 'weekly') {
      const weekDays = getWeekDays(currentDate);
      const start = format(weekDays[0], 'yyyy-MM-dd');
      const end = format(weekDays[weekDays.length - 1], 'yyyy-MM-dd');
      return {
        startDate: start,
        endDate: end,
        displayRange: formatWeekRange(currentDate)
      };
    } else {
      const start = startOfMonth(currentDate);
      const end = endOfMonth(currentDate);
      return {
        startDate: format(start, 'yyyy-MM-dd'),
        endDate: format(end, 'yyyy-MM-dd'),
        displayRange: format(currentDate, 'MMMM yyyy', {
          locale: ptBR
        }).charAt(0).toUpperCase() + format(currentDate, 'MMMM yyyy', {
          locale: ptBR
        }).slice(1)
      };
    }
  }, [currentDate, viewMode]);
  const {
    data: totalAvailableChromebooks = 0,
    isLoading: isLoadingTotal
  } = useQuery({
    queryKey: ['totalAvailableChromebooks'],
    queryFn: getTotalAvailableChromebooks,
    staleTime: 1000 * 60 * 60
  });
  const {
    data: reservations = [],
    isLoading: isLoadingReservations,
    refetch
  } = useQuery({
    queryKey: ['reservations', startDate, endDate],
    queryFn: () => getReservationsForWeek(startDate, endDate),
    enabled: !!user && viewMode !== 'my_reservations'
  });
  const {
    data: userUpcomingCount = 0,
    refetch: refetchUserCount
  } = useQuery({
    queryKey: ['userReservationsCount', user?.id],
    queryFn: async () => {
      if (!user?.id) return 0;
      const list = await getUserReservations(user.id);
      const now = new Date();
      return list.filter(res => {
        const [h, m] = (res.time_slot || '00h00').split('h');
        const dt = new Date(`${res.date}T${(h || '0').padStart(2, '0')}:${(m || '0').padStart(2, '0')}:00`);
        const end = new Date(dt.getTime() + 50 * 60 * 1000);
        return end >= now;
      }).length;
    },
    enabled: !!user?.id,
  });
  const {
    data: rawProfessores = [],
    isLoading: isLoadingProfessores
  } = useQuery({
    queryKey: ['professoresList'],
    queryFn: fetchProfessores,
    staleTime: Infinity
  });

  const professores = useMemo(() => {
    return (rawProfessores || []).map((p: { id: string; nome_completo: string }) => ({
      id: p.id,
      nome_completo: p.nome_completo,
    }));
  }, [rawProfessores]);

  const handleDateChange = (direction: 'next' | 'prev') => {
    if (viewMode === 'weekly') {
      setCurrentDate(prev => changeWeek(prev, direction));
    } else {
      setCurrentDate(prev => changeMonth(prev, direction));
    }
  };
  const handleViewModeChange = (v: 'weekly' | 'monthly' | 'my_reservations') => {
    // Salva a data atual da aba que esta sendo deixada
    if (viewMode === 'weekly') {
      lastWeeklyDate.current = currentDate;
    } else if (viewMode === 'monthly') {
      lastMonthlyDate.current = currentDate;
    }
    setViewMode(v);
    if (v === 'weekly') {
      setCurrentDate(lastWeeklyDate.current ?? getStartOfWeek(new Date()));
    } else if (v === 'monthly') {
      setCurrentDate(lastMonthlyDate.current ?? startOfMonth(currentDate));
    }
    // 'my_reservations': nao altera currentDate (scroll sera executado no onExitComplete)
  };
  const LIMIT_KEY = 'zelote_chromebook_operational_limit';

  // Lê do localStorage imediatamente, com fallback para o total físico
  const [operationalLimit, setOperationalLimit] = useState<number>(() => {
    const stored = localStorage.getItem(LIMIT_KEY);
    return stored ? parseInt(stored) : 0;
  });

  // Quando o total físico carrega, usa como fallback se não houver valor salvo
  useEffect(() => {
    const stored = localStorage.getItem(LIMIT_KEY);
    if (!stored && totalAvailableChromebooks > 0) {
      setOperationalLimit(totalAvailableChromebooks);
    }
  }, [totalAvailableChromebooks]);

  useEffect(() => {
    if (!isLoadingTotal && totalAvailableChromebooks > 0) {
      getSystemSetting('chromebook_operational_limit', null).then((val) => {
        if (val !== null && val !== undefined) {
          const parsed = typeof val === 'number' ? val : parseInt(val);
          if (!isNaN(parsed)) {
            setOperationalLimit(parsed);
            localStorage.setItem(LIMIT_KEY, parsed.toString());
          }
        }
      }).catch(() => {/* silencioso se tabela não existir */ });
    }
  }, [isLoadingTotal, totalAvailableChromebooks, getSystemSetting]);

  const handleUpdateLimit = async (newLimit: number) => {
    // 1. Atualiza o estado React imediatamente (feedback visual instantâneo)
    setOperationalLimit(newLimit);
    // 2. Persiste no localStorage (funciona sempre)
    localStorage.setItem(LIMIT_KEY, newLimit.toString());
    // 3. Tenta salvar no banco em segundo plano
    updateSystemSetting('chromebook_operational_limit', newLimit).catch(() => {/* silencioso */ });
    toast({ title: "Limite atualizado", description: `Limite operacional definido para ${newLimit} Chromebooks.`, variant: "success" });
  };

  const handleReservationSuccess = useCallback(() => {
    refetch();
    refetchUserCount();
    queryClient.invalidateQueries({
      queryKey: ['totalAvailableChromebooks']
    });
    queryClient.invalidateQueries({
      queryKey: ['userReservations']
    });
    queryClient.invalidateQueries({
      queryKey: ['userReservationsCount']
    });
  }, [refetch, refetchUserCount, queryClient]);

  const handleNewReservationFromMonth = (targetDate: Date) => {
    setCurrentDate(targetDate);
    setViewMode('weekly');
    toast({
      title: "Selecione o horário",
      description: `Grade da semana de ${format(targetDate, "dd/MM", { locale: ptBR })}. Escolha o horário para agendar.`,
    });
  };

  // Sincronização em tempo real via Supabase Realtime (com debounce de ~300ms e cobertura de todas as abas)
  useEffect(() => {
    let debounceTimer: NodeJS.Timeout | null = null;

    const invalidateAll = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['reservations'] });
        queryClient.invalidateQueries({ queryKey: ['totalAvailableChromebooks'] });
        queryClient.invalidateQueries({ queryKey: ['userReservations'] });
        queryClient.invalidateQueries({ queryKey: ['userReservationsCount'] });
      }, 300);
    };

    const channel = supabase
      .channel('schema-db-changes-reservations')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'reservations',
        },
        invalidateAll
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'loans',
        },
        invalidateAll
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'returns',
        },
        invalidateAll
      )
      .subscribe();

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const isLoading = isLoadingTotal || isLoadingReservations || isLoadingProfessores;

  return (
    <Layout
      key={slotsVersion}
      title="Agendamento"
      showBackButton
      onBack={() => navigate('/')}
      showBackgroundGrid
      showFloatingShapes
    >
      <div className="-mt-3 sm:-mt-5 space-y-1.5 sm:space-y-2 max-w-7xl mx-auto relative z-10 pb-28 sm:pb-32">
      {/* ── Filtro SVG de Refração (Lensing) para Liquid Glass ── */}
      <svg aria-hidden="true" width="0" height="0" style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        <defs>
          <filter id="liquid-glass" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.015 0.015" numOctaves="2" seed="2" result="noise" />
            <feGaussianBlur in="noise" stdDeviation="1.5" result="smoothNoise" />
            <feDisplacementMap in="SourceGraphic" in2="smoothNoise" scale="8" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      {/* ── Glass Nav Row ── Filtro Semanal + Barra de Data na mesma linha (separados) ── */}
      {(viewMode === 'weekly' || viewMode !== 'my_reservations') && (
        <div className="flex flex-col lg:flex-row lg:items-center gap-2 relative z-10">
          {/* Barra rápida de Filtro Semanal (Liquid Glass 21st.dev com gota óptica arrastável) */}
          {viewMode === 'weekly' && (
            <div className="flex items-center shrink-0" role="group" aria-label="Filtrar grade semanal">
              <LiquidGlassSegmented
                variant="surface"
                height={44}
                ariaLabel="Filtrar grade semanal"
                value={calendarFilter}
                onChange={(id) => setCalendarFilter(id as 'all' | 'sala_google' | 'mine')}
                options={[
                  { id: 'all', label: 'Todos' },
                  { id: 'sala_google', label: featuredRoomName },
                  { id: 'mine', label: 'Minha Grade' },
                ]}
              />
            </div>
          )}

          {/* Week Selector + Year/Month Selector (Visível apenas em Semanal e Histórico) */}
          <AnimatePresence initial={false}>
            {(viewMode === 'weekly' || viewMode === 'monthly') && (
              <motion.div
                key="period-bar"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0, marginTop: 0, marginBottom: 0 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: 'easeOut' }}
                className="period-bar-motion flex-1 min-w-0"
              >
                <div className="period-bar glass">
                  {/* ── Week / Period Navigator ── */}
                  <div className="period-bar__surface period-bar__period">
                    <button
                      onClick={() => handleDateChange('prev')}
                      disabled={isLoading}
                      className="period-bar__arrow period-bar__arrow--left"
                      aria-label="Período anterior"
                    >
                      <ChevronLeft size={16} strokeWidth={2.5} />
                    </button>

                    <div className="period-bar__period-label">
                      {displayRange}
                    </div>

                    <button
                      onClick={() => handleDateChange('next')}
                      disabled={isLoading}
                      className="period-bar__arrow period-bar__arrow--right"
                      aria-label="Próximo período"
                    >
                      <ChevronRight size={16} strokeWidth={2.5} />
                    </button>

                    {!isSameWeek(currentDate, getInitialSchedulingDate(), { weekStartsOn: 1 }) && (
                      <button
                        type="button"
                        onClick={() => setCurrentDate(getInitialSchedulingDate())}
                        className="period-bar__today-btn"
                        title="Voltar para a semana atual"
                      >
                        Hoje
                      </button>
                    )}
                  </div>

                  {/* ── Year + Month Selector ── */}
                  <div className="period-bar__surface">
                    {/* Year control */}
                    <div className="period-bar__year-control">
                      <button
                        onClick={() => setCurrentDate(new Date(currentDate.getFullYear() - 1, currentDate.getMonth(), 1))}
                        className="period-bar__year-btn"
                        aria-label="Ano anterior"
                      >
                        <ChevronLeft size={14} strokeWidth={2.5} />
                      </button>
                      <span className="period-bar__year-value">{currentDate.getFullYear()}</span>
                      <button
                        onClick={() => setCurrentDate(new Date(currentDate.getFullYear() + 1, currentDate.getMonth(), 1))}
                        className="period-bar__year-btn"
                        aria-label="Próximo ano"
                      >
                        <ChevronRight size={14} strokeWidth={2.5} />
                      </button>
                    </div>

                    {/* Month pills (Liquid Glass 21st.dev droplet) */}
                    <div className="period-bar__months">
                      <LiquidGlassSegmented
                        variant="embedded"
                        height={34}
                        ariaLabel="Selecionar mês"
                        value={String(currentDate.getMonth())}
                        onChange={(id) => {
                          const i = Number(id);
                          let targetDate = new Date(currentDate.getFullYear(), i, 1);
                          if (isSaturday(targetDate)) targetDate = addDays(targetDate, 2);
                          else if (isSunday(targetDate)) targetDate = addDays(targetDate, 1);
                          setCurrentDate(targetDate);
                        }}
                        options={Array.from({ length: 12 }, (_, i) => {
                          const date = new Date(currentDate.getFullYear(), i, 1);
                          const isCurrentMonth = i === currentDate.getMonth();
                          const isTodayMonth = i === new Date().getMonth() && currentDate.getFullYear() === new Date().getFullYear();
                          const todayIdx = new Date().getMonth();
                          const isVisibleByDefault = (i >= todayIdx && i <= todayIdx + 3) || (todayIdx > 8 && i < (todayIdx + 4) % 12);
                          const shouldShow = isMonthsExpanded || isVisibleByDefault || isCurrentMonth;
                          if (!shouldShow) return null;

                          const rawLabel = format(date, 'MMM', { locale: ptBR }).replace('.', '');
                          const label = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
                          return {
                            id: String(i),
                            label,
                            dot: isTodayMonth && !isCurrentMonth,
                          };
                        }).filter((item): item is { id: string; label: string; dot: boolean } => item !== null)}
                      />

                      <button
                        onClick={() => setIsMonthsExpanded(!isMonthsExpanded)}
                        className="period-bar__expand-btn"
                        title={isMonthsExpanded ? 'Ver menos' : 'Ver todos os meses'}
                        aria-label="Alternar meses"
                      >
                        <motion.div animate={{ rotate: isMonthsExpanded ? 45 : 0 }} transition={{ type: 'spring', stiffness: 200 }}>
                          <Plus size={14} strokeWidth={2.5} />
                        </motion.div>
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Weekend Warning */}
      {viewMode === 'weekly' && getWeekDays(currentDate).length === 0 && <div className="mt-4 p-3 border-3 border-warning/50 bg-warning/10 flex items-center gap-2">
        <AlertTriangle className="h-5 w-5 text-warning" />
        <span className="text-sm font-bold uppercase tracking-tight">
          Final de semana selecionado. Não há horários disponíveis.
        </span>
      </div>}

      {/* Calendar Grid - Neo Brutal - Slimmer */}
      <motion.div
        initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="w-full overflow-visible"
      >
        <AnimatePresence
          mode="wait"
          initial={false}
          onExitComplete={() => {
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'auto' });
            }
          }}
        >
          <motion.div
            key={viewMode}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: 0.15,
              ease: 'easeOut',
            }}
            className="w-full"
          >
            {viewMode === 'weekly' ? (
              <SchedulingCalendar
                currentDate={currentDate}
                reservations={reservations}
                totalAvailableChromebooks={operationalLimit}
                physicalTotal={totalAvailableChromebooks}
                currentUser={user}
                isLoading={isLoading}
                onReservationSuccess={handleReservationSuccess}
                onUpdateLimit={handleUpdateLimit}
                professores={professores}
                blockedDates={blockedDates}
                calendarFilter={calendarFilter}
              />
            ) : viewMode === 'monthly' ? (
              <SchedulingMonthView
                currentDate={currentDate}
                reservations={reservations}
                totalAvailableChromebooks={operationalLimit}
                isLoading={isLoading}
                onReservationSuccess={handleReservationSuccess}
                onNewReservation={handleNewReservationFromMonth}
              />
            ) : (
              <MyReservationsView
                currentUser={user}
                onReservationSuccess={handleReservationSuccess}
                onGoToCalendar={() => handleViewModeChange('weekly')}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* Legenda Discreta e Polida (Apenas Visão Semanal) */}
      {viewMode === 'weekly' && (
        <div className="pt-2 pb-6 flex justify-center">
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-4 py-2 rounded-2xl bg-card/70 dark:bg-card/50 backdrop-blur-md border border-border/70 shadow-sm text-xs text-muted-foreground">
            <span className="font-semibold text-foreground/70 text-[11px] uppercase tracking-wider">
              Legenda:
            </span>

            {/* Minha Reserva */}
            <div className="flex items-center gap-1.5" title="Horário agendado por você">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-500 ring-2 ring-blue-500/20 shrink-0" />
              <span className="font-medium text-foreground/90">Minha Reserva</span>
            </div>

            {/* Disponível */}
            <div className="flex items-center gap-1.5" title="Totalmente livre para agendamento">
              <span className="h-2.5 w-2.5 rounded-full border border-dashed border-muted-foreground/60 bg-transparent shrink-0" />
              <span className="font-medium text-foreground/90">Disponível</span>
            </div>

            {/* Parcial */}
            <div className="flex items-center gap-1.5" title="Parte dos Chromebooks já foi reservada">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-amber-400/20 shrink-0" />
              <span className="font-medium text-foreground/90">Parcial</span>
            </div>

            {/* Esgotado */}
            <div className="flex items-center gap-1.5" title="Todos os Chromebooks do horário estão ocupados">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-rose-500/20 shrink-0" />
              <span className="font-medium text-foreground/90">Esgotado</span>
            </div>

            {/* Minecraft */}
            <div className="flex items-center gap-1.5" title="Aula com uso da licença Minecraft">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-500/20 shrink-0" />
              <span className="font-medium text-foreground/90">Minecraft</span>
            </div>

            {/* Não Retirada */}
            <div className="flex items-center gap-1.5" title="Reserva cujo horário expirou sem retirada dos equipamentos">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-amber-500/30 shrink-0 flex items-center justify-center text-[8px] text-black font-black">!</span>
              <span className="font-medium text-amber-600 dark:text-amber-400">Não Retirada</span>
            </div>

            {/* Divisor */}
            <div className="hidden sm:block w-px h-3.5 bg-border shrink-0" />

            {/* Mapa de Calor Discreto */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-muted-foreground">Ocupação:</span>
              <div 
                className="flex items-center gap-0.5 h-2 w-14 rounded-full overflow-hidden bg-muted p-0.5" 
                title="Mapa de calor: verde (livre) ➔ amarelo/laranja (parcial) ➔ vermelho (esgotado)"
              >
                <div className="h-full flex-1 rounded-full bg-emerald-400" />
                <div className="h-full flex-1 rounded-full bg-amber-400" />
                <div className="h-full flex-1 rounded-full bg-orange-500" />
                <div className="h-full flex-1 rounded-full bg-red-500" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>

      {/* Barra de Navegação Inferior Liquid Glass */}
      <LiquidGlassNav
        activeTab={viewMode}
        onTabChange={handleViewModeChange}
        badgeCount={userUpcomingCount}
        variant="glass"
      />
    </Layout>
  );
};
export default SchedulingPage;

