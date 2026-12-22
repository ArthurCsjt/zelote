/**
 * Fonte única da navegação da Home: destinos, rotas e metadados dos módulos.
 * Consumida pelo rail desktop (FloatingPillRail), pelo dock mobile (MainMenu)
 * e pelo roteador de views (Index) para evitar mapas duplicados.
 */
export type HomeModuleTarget =
  | 'loan'
  | 'return'
  | 'scheduling'
  | 'inventory'
  | 'registration'
  | 'audit'
  | 'dashboard'
  | 'history';

export type HomeDockTarget = HomeModuleTarget | 'more';

export type HomeMoreMenuItemId = 'registration' | 'audit' | 'history';

export const HOME_MODULE_ROUTES: Record<HomeModuleTarget, string> = {
  loan: '/emprestimos',
  return: '/devolucao',
  scheduling: '/agendamento',
  inventory: '/inventario',
  registration: '/cadastros',
  audit: '/contagem',
  dashboard: '/dashboard',
  history: '/historico',
};

export interface HomeModuleInfo {
  /** Rótulo completo (rail desktop, menu "Mais" e acessibilidade) */
  label: string;
  /** Rótulo compacto usado no dock mobile */
  shortLabel: string;
  description: string;
  /** Nome do ícone Material Symbols usado no rail */
  icon: string;
  ariaLabel?: string;
  /** Rotas que deixam o módulo ativo no rail */
  paths: string[];
}

export const HOME_MODULES: Record<HomeModuleTarget, HomeModuleInfo> = {
  loan: {
    label: 'Empréstimo',
    shortLabel: 'Empréstimos',
    description: 'Novos empréstimos e empréstimos ativos',
    icon: 'qr_code_scanner',
    paths: ['/emprestimos'],
  },
  return: {
    label: 'Devolução',
    shortLabel: 'Devolução',
    description: 'Registro de devoluções',
    icon: 'assignment_return',
    paths: ['/devolucao', '/devolucoes'],
  },
  scheduling: {
    label: 'Agendamento',
    shortLabel: 'Agenda',
    description: 'Reservas de lotes e horários',
    icon: 'calendar_month',
    paths: ['/agendamento'],
  },
  inventory: {
    label: 'Inventário',
    shortLabel: 'Inventário',
    description: 'Equipamentos e QR codes',
    icon: 'laptop_chromebook',
    paths: ['/inventario'],
  },
  history: {
    label: 'Histórico',
    shortLabel: 'Histórico',
    description: 'Empréstimos, devoluções e registros',
    icon: 'history',
    ariaLabel: 'Histórico e auditoria',
    paths: ['/historico'],
  },
  registration: {
    label: 'Cadastros',
    shortLabel: 'Cadastros',
    description: 'Alunos, professores e equipamentos',
    icon: 'group',
    paths: ['/cadastros'],
  },
  audit: {
    label: 'Contagem',
    shortLabel: 'Contagem',
    description: 'Auditoria e contagem física',
    icon: 'fact_check',
    paths: ['/contagem', '/auditoria'],
  },
  dashboard: {
    label: 'Dashboard',
    shortLabel: 'Dashboard',
    description: 'Análise de uso e estatísticas',
    icon: 'bar_chart',
    paths: ['/dashboard'],
  },
};

export const HOME_ANCHORS = [
  { id: 'hero-banner', label: 'Início', icon: 'home' },
  { id: 'building-map', label: 'Chromes fixos', icon: 'map' },
] as const;

export const HOME_RAIL_MODULES: HomeModuleTarget[] = [
  'loan',
  'return',
  'scheduling',
  'inventory',
  'history',
  'registration',
  'audit',
  'dashboard',
];

export const HOME_DOCK_TARGETS: HomeDockTarget[] = [
  'loan',
  'return',
  'scheduling',
  'inventory',
  'dashboard',
  'more',
];

export const HOME_MORE_TARGETS: HomeMoreMenuItemId[] = [
  'registration',
  'audit',
  'history',
];
