import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, ArrowDownLeft, ArrowRight, ArrowUpRight, BarChart3, Building2, Calendar, CheckCircle2, ClipboardList, Home, Laptop, ListChecks, Loader2, MoreHorizontal, Maximize2, Minus, Plus, PlusCircle, RefreshCw, RotateCcw, Search, History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HomeHeader } from '@/components/home/HomeHeader';
import { CartsFleetPanel } from '@/components/carts/CartsFleetPanel';
import { useProfileRole } from '@/hooks/use-profile-role';
import { useAuth } from '@/contexts/AuthContext';
import { useOrganization } from '@/contexts/OrganizationContext';
import { getActiveLoans, getLoanHistory } from '@/services/loanService';
import { getChromebooks } from '@/services/chromebookService';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import '@/styles/zelote-home.css';

type HomeRoute = 'registration' | 'dashboard' | 'loan' | 'inventory' | 'audit' | 'quick-register' | 'return' | 'scheduling' | 'history';
interface MainMenuProps {
  onNavigate: (route: HomeRoute, tab?: 'form' | 'active', chromebookId?: string) => void;
}

export function MainMenu({ onNavigate }: MainMenuProps) {
  const { role, loading: roleLoading, isAdmin } = useProfileRole();
  const { user } = useAuth();
  const { organization } = useOrganization();
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [roomSearch, setRoomSearch] = useState('');
  const [activityFilter, setActivityFilter] = useState<'all' | 'out' | 'in'>('all');
  const [zoom, setZoom] = useState(1);
  const [now, setNow] = useState(() => new Date());
  const searchRef = useRef<HTMLInputElement>(null);
  const fleetRef = useRef<HTMLDivElement>(null);
  const enabled = !!user && isAdmin;
  const devicesQuery = useQuery({ queryKey: ['home-devices', user?.id], queryFn: getChromebooks, enabled, refetchInterval: 60000 });
  const loansQuery = useQuery({ queryKey: ['home-active-loans', user?.id], queryFn: getActiveLoans, enabled, refetchInterval: 60000 });
  const historyQuery = useQuery({ queryKey: ['home-history', user?.id], queryFn: () => getLoanHistory(), enabled, refetchInterval: 60000 });
  const devices = devicesQuery.data ?? [];
  const loans = loansQuery.data ?? [];
  const history = historyQuery.data ?? [];
  const name = String(user?.user_metadata?.first_name || user?.user_metadata?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'Bem-vindo');
  const greeting = now.getHours() < 12 ? 'Bom dia' : now.getHours() < 18 ? 'Boa tarde' : 'Boa noite';
  const shift = now.getHours() < 12 ? 'Manhã' : now.getHours() < 18 ? 'Tarde' : 'Noite';
  const available = devices.filter(d => d.status === 'disponivel').length;
  const dataError = devicesQuery.isError || loansQuery.isError || historyQuery.isError;
  const refreshing = devicesQuery.isFetching || loansQuery.isFetching || historyQuery.isFetching;

  const refresh = () => { void devicesQuery.refetch(); void loansQuery.refetch(); void historyQuery.refetch(); };
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable)) return;
      if (event.key === '/' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) {
        event.preventDefault(); searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const actionLoans = useMemo(() => loans.filter(loan => {
    if (loan.status === 'devolvido') return false;
    if (loan.expected_return_date && now <= new Date(loan.expected_return_date)) return false;
    return now.getTime() - new Date(loan.loan_date).getTime() >= 24 * 3600000;
  }).sort((a, b) => new Date(a.loan_date).getTime() - new Date(b.loan_date).getTime()), [loans, now]);

  const events = useMemo(() => history.flatMap(loan => {
    const items = [{ id: `${loan.id}-out`, type: 'out' as const, name: loan.student_name, device: loan.chromebook_id, date: loan.loan_date }];
    if (loan.return_date) return [...items, { id: `${loan.id}-in`, type: 'in' as const, name: loan.returned_by_name || loan.student_name, device: loan.chromebook_id, date: loan.return_date }];
    return items;
  }).filter(event => activityFilter === 'all' || event.type === activityFilter)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 6), [history, activityFilter]);

  const rooms = useMemo(() => {
    const grouped = new Map<string, typeof devices>();
    for (const device of devices) {
      if (device.status !== 'fixo') continue;
      const room = device.classroom?.trim() || device.location?.trim() || 'Sem sala vinculada';
      grouped.set(room, [...(grouped.get(room) ?? []), device]);
    }
    const term = roomSearch.trim().toLocaleLowerCase('pt-BR');
    return Array.from(grouped.entries()).sort(([a], [b]) => a.localeCompare(b, 'pt-BR', { numeric: true }))
      .filter(([room, items]) => !term || room.toLocaleLowerCase('pt-BR').includes(term) || items.some(d => d.chromebook_id.toLowerCase().includes(term)));
  }, [devices, roomSearch]);
  const searchResults = search.trim() ? devices.filter(device => `${device.chromebook_id} ${device.model} ${device.classroom || ''}`.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 6) : [];
  const openDevice = (device: typeof devices[number]) => {
    const loan = loans.find(item => item.chromebook_id === device.chromebook_id);
    setSearchOpen(false); setSearch('');
    if (loan) onNavigate('return', undefined, device.chromebook_id);
    else onNavigate('inventory');
  };
  const modules = [
    { title: 'Agendamento', icon: Calendar, route: 'scheduling' as const },
    { title: 'Inventário', icon: Laptop, route: 'inventory' as const },
    { title: 'Histórico', icon: History, route: 'history' as const },
    { title: 'Cadastros', icon: PlusCircle, route: 'registration' as const },
    { title: 'Contagem', icon: ListChecks, route: 'audit' as const },
    { title: 'Dashboard', icon: BarChart3, route: 'dashboard' as const },
  ];
  const dateLabel = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const formatEventDate = (date: string) => new Date(date).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const fullscreen = async () => {
    if (document.fullscreenElement) { await document.exitFullscreen(); return; }
    try { await fleetRef.current?.requestFullscreen(); } catch { fleetRef.current?.scrollIntoView({ block: 'start' }); }
  };

  if (roleLoading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  if (!isAdmin) return null;

  return <div className="zh-home">
    <HomeHeader name={name} role={role} onLoan={() => onNavigate('loan', 'form')} onReturn={() => onNavigate('return')} search={
      <div className="zh-search">
        <form role="search" onSubmit={event => { event.preventDefault(); if (searchResults.length === 1) openDevice(searchResults[0]); else setSearchOpen(true); }}>
          <Search size={16} className="shrink-0" /><input ref={searchRef} value={search} onChange={e => { setSearch(e.target.value); setSearchOpen(true); }} onFocus={() => setSearchOpen(true)} onBlur={() => window.setTimeout(() => setSearchOpen(false), 150)} onKeyDown={e => { if (e.key === 'Escape') setSearchOpen(false); }} aria-label="Bipagem e busca rápida" placeholder="Bipe ID ou busque um equipamento..." autoComplete="off" /><kbd className="zh-shortcut">/</kbd>
        </form>
        {searchOpen && search.trim() && <div className="zh-suggestions" aria-label="Resultados da busca">
          {devicesQuery.isLoading ? <p className="zh-empty">Buscando equipamentos…</p> : searchResults.length ? searchResults.map(device => <Button key={device.id} variant="ghost" className="zh-btn zh-result" onMouseDown={e => e.preventDefault()} onClick={() => openDevice(device)}><span><span className="zh-id">{device.chromebook_id}</span><small>{device.model} · {device.status === 'emprestado' ? 'Abrir devolução' : 'Abrir inventário'}</small></span><ArrowRight size={15} /></Button>) : <p className="zh-empty">{devicesQuery.isError ? 'Não foi possível consultar os equipamentos.' : 'Nenhum equipamento encontrado.'}</p>}
        </div>}
      </div>
    } />
    <nav className="zh-rail" aria-label="Navegação rápida">
      <Button variant="ghost" className="zh-btn zh-icon-btn zh-current" aria-label="Início" title="Início" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><Home size={19} /></Button>
      <Button variant="ghost" className="zh-btn zh-icon-btn" aria-label="Carrinhos agora" title="Carrinhos agora" onClick={() => document.getElementById('fleet')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}><ClipboardList size={19} /></Button>
      <Button variant="ghost" className="zh-btn zh-icon-btn" aria-label="Chromebooks fixos nas salas" title="Salas fixas" onClick={() => document.getElementById('building-map')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}><Building2 size={19} /></Button>
      <span className="zh-rail-divider" />
      {modules.map(({ title, route, icon: Icon }) => <Button key={route} variant="ghost" className="zh-btn zh-icon-btn" aria-label={title} title={title} onClick={() => onNavigate(route)}><Icon size={19} /></Button>)}
    </nav>
    <main className="zh-shell">
      <section className="zh-welcome" aria-label="Boas-vindas">
        <div className="zh-school">{organization.logo_url ? <img src={organization.logo_url} alt={organization.name} /> : <span className="zh-school-icon"><Building2 size={24} /></span>}<div><strong>{organization.name}</strong><small>Gestão de Chromebooks</small></div></div>
        <div className="zh-greeting"><span className="zh-eyebrow">SEU BALCÃO, EM DIA</span><h1>{greeting}, {name}</h1><p>Uma visão simples para cuidar de cada equipamento.</p></div>
        <div className="zh-date"><strong>{dateLabel}</strong><span><i className="zh-status-dot" />Turno da {shift.toLowerCase()}</span></div>
      </section>
      <section className="zh-stats" aria-label="Resumo da frota">
        <article className="zh-stat zh-stat-available"><span className="zh-stat-icon"><Laptop size={22} /></span><span>Disponíveis</span><strong>{devicesQuery.isLoading || devicesQuery.isError ? '—' : available}</strong><small>{devicesQuery.isLoading ? 'Consultando equipamentos…' : devicesQuery.isError ? 'Consulta indisponível' : 'Prontos para uma nova retirada'}</small></article>
        <article className="zh-stat zh-stat-use"><span className="zh-stat-icon"><ArrowUpRight size={22} /></span><span>Em uso</span><strong>{loansQuery.isLoading || loansQuery.isError ? '—' : loans.length}</strong><small>{loansQuery.isLoading ? 'Consultando empréstimos…' : loansQuery.isError ? 'Consulta indisponível' : 'Empréstimos ativos agora'}</small></article>
      </section>
      {!loansQuery.isLoading && !loansQuery.isError && actionLoans.length > 0 && <button className="zh-attention" onClick={() => document.getElementById('queue-title')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}><span><strong>{actionLoans.length} {actionLoans.length === 1 ? 'empréstimo precisa' : 'empréstimos precisam'} de atenção</strong><small>Confira as devoluções pendentes</small></span><ArrowRight size={18} /></button>}
      <div className="zh-mobile-actions" aria-label="Ações rápidas"><Button className="zh-btn zh-btn-primary" onClick={() => onNavigate('loan', 'form')}><PlusCircle size={19} />Nova retirada</Button><Button className="zh-btn" onClick={() => onNavigate('return')}><RotateCcw size={19} />Dar baixa</Button></div>
      <nav className="zh-modules" aria-label="Módulos do sistema">{modules.map(({ title, route, icon: Icon }) => <Button variant="outline" key={route} className="zh-btn zh-module" onClick={() => onNavigate(route)}><Icon size={15} />{title}</Button>)}</nav>
      {dataError && <div className="zh-error" role="alert"><span>Não foi possível carregar todas as informações. Os dados disponíveis foram preservados.</span><Button className="zh-btn" onClick={refresh}><RefreshCw size={15} />Tentar novamente</Button></div>}
      <div className="zh-overview">
        <div ref={fleetRef} className="zh-fleet-wrap">
          <div className="zh-fleet-scroll"><div className="zh-fleet-content" style={{ zoom }}><CartsFleetPanel /></div></div>
          <div className="zh-fleet-tools" role="toolbar" aria-label="Controles dos carrinhos"><Button variant="ghost" className="zh-btn" aria-label="Diminuir zoom dos carrinhos" title="Diminuir zoom" onClick={() => setZoom(z => Math.max(.75, z - .25))} disabled={zoom <= .75}><Minus size={15} /></Button><Button variant="ghost" className="zh-btn" aria-label="Redefinir zoom dos carrinhos" title="Redefinir zoom" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</Button><Button variant="ghost" className="zh-btn" aria-label="Aumentar zoom dos carrinhos" title="Aumentar zoom" onClick={() => setZoom(z => Math.min(1.5, z + .25))} disabled={zoom >= 1.5}><Plus size={15} /></Button><Button variant="ghost" className="zh-btn" aria-label="Expandir carrinhos" title="Expandir carrinhos" onClick={() => void fullscreen()}><Maximize2 size={15} /></Button></div>
        </div>
        <aside className="zh-aside">
          <section className="zh-section" aria-labelledby="queue-title"><div className="zh-section-head"><div><div className="zh-heading"><h2 id="queue-title">Precisa de ação</h2><span className="zh-count">{loansQuery.isLoading || loansQuery.isError ? '—' : actionLoans.length}</span></div><p>Empréstimos que precisam de devolução</p></div><Button variant="ghost" className="zh-btn zh-icon-btn" aria-label="Atualizar informações" title="Atualizar informações" onClick={refresh}><RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} /></Button></div>
            {loansQuery.isLoading ? <div className="zh-empty"><Loader2 size={18} className="animate-spin" />Consultando empréstimos…</div> : loansQuery.isError ? <div className="zh-empty">Não foi possível consultar os empréstimos.</div> : actionLoans.length ? <ul className="zh-action-list">{actionLoans.map(loan => { const hours = Math.floor((now.getTime() - new Date(loan.loan_date).getTime()) / 3600000); return <li key={loan.id} className="zh-action-row"><span className="zh-avatar">{loan.student_name?.slice(0, 1).toUpperCase() || '?'}</span><div className="zh-person"><strong title={loan.student_name}>{loan.student_name}</strong><p><span className="zh-id">{loan.chromebook_id}</span> · <span className={`zh-time ${hours > 48 ? 'zh-critical' : ''}`}>{hours}h</span></p></div><Button variant="ghost" className="zh-btn zh-return-btn" title={`Dar baixa em ${loan.chromebook_id}`} aria-label={`Dar baixa em ${loan.chromebook_id}`} onClick={() => onNavigate('return', undefined, loan.chromebook_id)}><RotateCcw size={16} /></Button></li>; })}</ul> : <div className="zh-empty"><CheckCircle2 size={22} />Nenhum empréstimo precisa de ação agora.</div>}
          </section>
          <section className="zh-section" aria-labelledby="recent-title"><div className="zh-section-head"><div className="zh-heading"><h2 id="recent-title">Atividade recente</h2><Activity size={15} /></div><Button variant="ghost" className="zh-btn zh-link" onClick={() => onNavigate('history')}>Ver tudo<ArrowUpRight size={13} /></Button></div>
            <div className="zh-filters" role="group" aria-label="Filtrar atividade recente">{([{ value: 'all', label: 'Tudo' }, { value: 'out', label: 'Retiradas' }, { value: 'in', label: 'Devoluções' }] as const).map(filter => <Button key={filter.value} variant="ghost" className="zh-btn zh-filter" aria-pressed={activityFilter === filter.value} onClick={() => setActivityFilter(filter.value)}>{filter.label}</Button>)}</div>
            {historyQuery.isLoading ? <div className="zh-empty"><Loader2 size={18} className="animate-spin" />Carregando atividade…</div> : historyQuery.isError ? <div className="zh-empty">Não foi possível consultar a atividade recente.</div> : events.length ? <ul className="zh-activity-list">{events.map(event => <li key={event.id} className="zh-event"><span className={`zh-event-icon ${event.type === 'in' ? 'zh-in' : ''}`}>{event.type === 'in' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}</span><div><p><strong>{event.name}</strong> {event.type === 'in' ? 'devolveu' : 'retirou'} <span className="zh-id">{event.device}</span></p><small>{formatEventDate(event.date)}</small></div></li>)}</ul> : <div className="zh-empty">Nenhuma movimentação encontrada.</div>}
          </section>
        </aside>
      </div>
      <section id="building-map" className="zh-section zh-rooms" aria-labelledby="map-title"><div className="zh-section-head"><div><h2 id="map-title">Chromebooks fixos nas salas</h2><p>{devicesQuery.isLoading || devicesQuery.isError ? 'Consultando equipamentos fixos' : `${devices.filter(d => d.status === 'fixo').length} equipamentos fixos · localização cadastrada no inventário`}</p></div><div className="zh-room-tools"><input type="search" placeholder="Filtrar sala ou Chromebook…" aria-label="Filtrar sala ou Chromebook fixo" value={roomSearch} onChange={e => setRoomSearch(e.target.value)} /><Button variant="ghost" className="zh-btn zh-link" onClick={() => onNavigate('inventory')}>Inventário<ArrowUpRight size={14} /></Button></div></div>
        {devicesQuery.isLoading ? <div className="zh-empty"><Loader2 size={18} className="animate-spin" />Consultando salas…</div> : devicesQuery.isError ? <div className="zh-empty">Não foi possível carregar os equipamentos fixos.</div> : rooms.length ? <div className="zh-room-canvas">{rooms.map(([room, items]) => <article key={room} className="zh-room"><div className="zh-room-head"><div><h3>{room}</h3><small>{items.length} {items.length === 1 ? 'equipamento fixo' : 'equipamentos fixos'}</small></div><Building2 size={18} /></div><div className="zh-room-devices">{items.map(device => <Button variant="outline" key={device.id} className="zh-btn zh-device" title={`${device.chromebook_id} · ${device.model}`} onClick={() => onNavigate('inventory')}><Laptop size={13} />{device.chromebook_id}</Button>)}</div></article>)}</div> : <div className="zh-empty"><Building2 size={24} />{roomSearch ? 'Nenhuma sala ou equipamento corresponde à busca.' : 'Nenhum Chromebook fixo cadastrado no inventário.'}</div>}
      </section>
      <footer className="zh-footer"><span>ZELOTE · {organization.name}</span><span>{refreshing ? 'Atualizando informações…' : dataError ? 'Algumas informações não estão disponíveis' : `Última consulta: ${new Date(Math.max(devicesQuery.dataUpdatedAt, loansQuery.dataUpdatedAt, historyQuery.dataUpdatedAt) || now.getTime()).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}</span></footer>
    </main>
    <nav className="zh-bottom-nav" aria-label="Navegação do celular">
      <Button variant="ghost" className="zh-btn zh-bottom-item zh-current" aria-current="page" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><Home size={21} /><span>Início</span></Button>
      <Button variant="ghost" className="zh-btn zh-bottom-item" onClick={() => onNavigate('scheduling')}><Calendar size={21} /><span>Agendamento</span></Button>
      <Button variant="ghost" className="zh-btn zh-bottom-item" onClick={() => onNavigate('inventory')}><Laptop size={21} /><span>Equipamentos</span></Button>
      <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" className="zh-btn zh-bottom-item"><MoreHorizontal size={21} /><span>Mais</span></Button></DropdownMenuTrigger><DropdownMenuContent align="end" side="top" className="zh-more-menu">{modules.filter(module => module.route !== 'scheduling' && module.route !== 'inventory').map(({ title, route, icon: Icon }) => <DropdownMenuItem key={route} onClick={() => onNavigate(route)}><Icon size={18} />{title}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
    </nav>
  </div>;
}
