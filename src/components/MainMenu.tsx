import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useQuery } from '@tanstack/react-query';
import {
  Activity, BarChart3, CalendarDays, ClipboardList, History, Laptop,
  ListChecks, Plus, RotateCcw, School, ShieldCheck, ChevronRight,
} from 'lucide-react';

import { useAuth } from '@/contexts/AuthContext';
import { useOrganization } from '@/contexts/OrganizationContext';
import { useProfileRole } from '@/hooks/use-profile-role';
import { useDatabase } from '@/hooks/useDatabase';
import type { Chromebook } from '@/types/database';
import { cn } from '@/lib/utils';

import { CartsFleetPanel } from './carts/CartsFleetPanel';
import { FixedChromebooksPanel } from './dashboard/FixedChromebooksPanel';
import { LongDurationLoansPanel } from './LongDurationLoansPanel';
import { ActivityFeed } from './ActivityFeed';
import '@/styles/home-shell.css';

type HomeRoute =
  | 'registration' | 'dashboard' | 'loan' | 'inventory' | 'audit'
  | 'quick-register' | 'return' | 'scheduling' | 'history';

interface MainMenuProps {
  onNavigate: (route: HomeRoute, tab?: 'form' | 'active') => void;
}

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
};

export function MainMenu({ onNavigate }: MainMenuProps) {
  const { role, loading: roleLoading } = useProfileRole();
  const { user } = useAuth();
  const { organization } = useOrganization();
  const { getChromebooks } = useDatabase();

  const { data: devices = [], isLoading: devicesLoading } = useQuery<Chromebook[]>({
    queryKey: ['home-fixed-chromebooks'],
    queryFn: getChromebooks,
    enabled: !roleLoading && role !== 'professor',
    staleTime: 60_000,
  });

  const fixedGroups = useMemo(() => {
    const grouped = new Map<string, Chromebook[]>();
    devices.filter(device => device.status === 'fixo').forEach(device => {
      const room = (device.classroom || device.location || 'Sem sala definida').trim();
      grouped.set(room, [...(grouped.get(room) || []), device]);
    });
    return Array.from(grouped.entries())
      .map(([classroom, items]) => ({
        classroom,
        count: items.length,
        items: [...items].sort((a, b) => a.chromebook_id.localeCompare(b.chromebook_id)),
      }))
      .sort((a, b) => a.classroom.localeCompare(b.classroom, 'pt-BR', { numeric: true }));
  }, [devices]);

  const firstName =
    user?.user_metadata?.full_name?.split(' ')[0] ||
    user?.user_metadata?.name?.split(' ')[0] ||
    user?.email?.split('@')[0] ||
    'equipe';

  const dateLabel = format(new Date(), "EEEE, d 'de' MMMM", { locale: ptBR });
  const formattedDate = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1);
  const fixedTotal = devices.filter(device => device.status === 'fixo').length;
  const isAdmin = role === 'admin' || role === 'super_admin';

  const modules = [
    { label: 'Agendamento', icon: CalendarDays, route: 'scheduling' as const, roles: ['admin', 'super_admin', 'professor', 'user'] },
    { label: 'Inventário', icon: Laptop, route: 'inventory' as const, roles: ['admin', 'super_admin', 'user'] },
    { label: 'Histórico', icon: History, route: 'history' as const, roles: ['admin', 'super_admin'] },
    { label: 'Cadastros', icon: Plus, route: 'registration' as const, roles: ['admin', 'super_admin', 'user'] },
    { label: 'Contagem', icon: ListChecks, route: 'audit' as const, roles: ['admin', 'super_admin'] },
    { label: 'Dashboard', icon: BarChart3, route: 'dashboard' as const, roles: ['admin', 'super_admin', 'user'] },
  ].filter(item => item.roles.includes(role || 'user'));

  const scrollTo = (id: string) =>
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  if (roleLoading) {
    return <div className="flex min-h-64 items-center justify-center text-muted-foreground">Carregando ambiente...</div>;
  }
  if (role === 'professor') return null;

  return (
    <div className="zl-home">
      <nav className="zl-rail" aria-label="Navegação rápida">
        <button type="button" className="zl-rail-button is-active" aria-label="Início" title="Início" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <School />
        </button>
        <button type="button" className="zl-rail-button" aria-label="Carrinhos agora" title="Carrinhos agora" onClick={() => scrollTo('fleet')}>
          <Laptop />
        </button>
        <button type="button" className="zl-rail-button" aria-label="Chromebooks fixos nas salas" title="Chromebooks fixos" onClick={() => scrollTo('building-map')}>
          <Activity />
        </button>
        <span className="zl-rail-separator" />
        {modules.map(({ label, icon: Icon, route }) => (
          <button key={label} type="button" className="zl-rail-button" aria-label={label} title={label} onClick={() => onNavigate(route)}>
            <Icon />
          </button>
        ))}
      </nav>

      <div className="zl-home-content">
        <section className="zl-hero" aria-label="Boas-vindas e marca da instituição">
          <div className="zl-hero-greeting">
            <span className="zl-eyebrow">VISÃO GERAL · OPERAÇÃO</span>
            <h1>{greeting()}, {firstName}</h1>
            <p>Acompanhe os equipamentos, movimentações e espaços em um só lugar.</p>
            <div className="zl-hero-actions">
              <button type="button" className="zl-button-primary" onClick={() => onNavigate('loan', 'form')}>
                <ClipboardList /> Nova retirada
              </button>
              <button type="button" className="zl-button-secondary" onClick={() => onNavigate('return')}>
                <RotateCcw /> Dar baixa
              </button>
            </div>
          </div>

          <div className="zl-school-brand">
            {organization?.logo_url
              ? <img src={organization.logo_url} alt={organization.name || 'Logo da instituição'} />
              : <span className="zl-school-mark"><School /></span>}
            <div>
              <strong>{organization?.name || 'Zelote'}</strong>
              <span>Gestão de equipamentos</span>
            </div>
          </div>

          <div className="zl-hero-date">
            <strong>{formattedDate}</strong>
            <span><i /> Ambiente operacional</span>
          </div>
        </section>

        <div className="zl-home-grid">
          <section className="zl-fleet-column" aria-label="Gestão dos carrinhos">
            <CartsFleetPanel />
          </section>

          <aside className="zl-home-aside">
            <section className="zl-panel zl-modules">
              <div className="zl-panel-heading">
                <div>
                  <h2>Módulos</h2>
                  <p>Acesso rápido às áreas do Zelote</p>
                </div>
                <ShieldCheck />
              </div>
              <div className="zl-module-list">
                {modules.map(({ label, icon: Icon, route }) => (
                  <button key={label} type="button" className="zl-module-link" onClick={() => onNavigate(route)}>
                    <span className="zl-module-icon"><Icon /></span>
                    <span>{label}</span>
                    <ChevronRight className="zl-module-chevron" />
                  </button>
                ))}
              </div>
            </section>

            {isAdmin && (
              <section className="zl-panel zl-attention">
                <LongDurationLoansPanel />
              </section>
            )}

            <section className="zl-panel zl-activity">
              <div className="zl-panel-heading">
                <div>
                  <h2>Atividade recente</h2>
                  <p>Movimentações registradas no sistema</p>
                </div>
              </div>
              <ActivityFeed />
            </section>
          </aside>
        </div>

        <section id="building-map" className="zl-fixed-section" aria-labelledby="zl-fixed-title">
          <div className="zl-section-heading">
            <div>
              <span className="zl-eyebrow">DISTRIBUIÇÃO POR AMBIENTE</span>
              <h2 id="zl-fixed-title">Chromebooks fixos nas salas</h2>
              <p>Equipamentos alocados permanentemente em salas e espaços da instituição.</p>
            </div>
            <span className="zl-fixed-count">{devicesLoading ? '…' : fixedTotal} equipamentos</span>
          </div>
          <div className="zl-fixed-panel">
            <FixedChromebooksPanel groups={fixedGroups} totalFixed={fixedTotal} />
          </div>
        </section>
      </div>
    </div>
  );
}
