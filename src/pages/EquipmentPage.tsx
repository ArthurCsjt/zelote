import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { useProfileRole } from '@/hooks/use-profile-role';
import { findEquipment, findRoomName, type EquipmentRecord } from '@/services/equipmentService';
import * as api from '@/services/prontuarioService';
import { cn } from '@/lib/utils';

const STATUS: Record<string, string> = { disponivel: 'Disponível', emprestado: 'Emprestado', fixo: 'Fixo em sala', manutencao: 'Em manutenção', fora_uso: 'Fora de uso' };
const TABS = ['Agora', 'Histórico', 'Manutenção', 'Conferências'] as const;
type Tab = (typeof TABS)[number];
const CARD = 'rounded-2xl border border-light-outline-variant/70 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4';
const FIELD = 'w-full rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-2 text-base sm:text-sm';
const BTN = 'h-11 px-4 rounded-xl text-sm font-semibold bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary disabled:opacity-50';
const when = (d: string) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const message = (err: any) =>
  ['42P01', 'PGRST205'].includes(err?.code) || /bucket not found/i.test(err?.message || '')
    ? 'Falta rodar o SQL do prontuário no Supabase.'
    : err?.message || 'Não foi possível carregar.';

/** Carrega uma parte da ficha; um erro aqui não derruba as outras. */
function useLoad<T>(load: (() => Promise<T>) | null, key: string) {
  const [state, setState] = useState<{ data: T | null; error: string | null }>({ data: null, error: null });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!load) return;
    let cancelled = false;
    load().then(
      (data) => !cancelled && setState({ data, error: null }),
      (err) => !cancelled && setState({ data: null, error: message(err) })
    );
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);
  return { ...state, reload: useCallback(() => setVersion((v) => v + 1), []) };
}

const PAGE_SIZE = 10;
const PAGE_BTN = 'h-11 px-4 inline-flex items-center gap-1 text-sm font-semibold disabled:opacity-35';

const Timeline = ({ items, error, empty }: { items: api.TimelineItem[] | null; error: string | null; empty: string }) => {
  const [page, setPage] = useState(0);
  if (error) return <p role="alert" className="text-sm text-amber-600">{error}</p>;
  if (!items) return <p role="status" className="text-sm opacity-70">Carregando…</p>;
  if (!items.length) return <p className="text-sm opacity-70">{empty}</p>;
  const pages = Math.ceil(items.length / PAGE_SIZE);
  const current = Math.min(page, pages - 1);
  const start = current * PAGE_SIZE;
  return (
    <div className="space-y-4">
    <ol className="space-y-3 border-l-2 border-light-outline-variant/60 dark:border-dark-outline-variant pl-4">
      {items.slice(start, start + PAGE_SIZE).map((i, n) => (
        <li key={n} className="relative">
          <span className="absolute -left-[21px] top-1.5 w-2 h-2 rounded-full bg-light-primary dark:bg-dark-primary" aria-hidden="true" />
          <p className="text-sm font-semibold">{i.title}</p>
          {i.detail && <p className="text-[13px] break-words">{i.detail}</p>}
          <time className="text-xs opacity-60">{when(i.date)}</time>
        </li>
      ))}
    </ol>
      {pages > 1 && (
        <nav aria-label="Páginas" className="flex flex-col items-center gap-2">
          <div className="inline-flex divide-x divide-light-outline-variant dark:divide-dark-outline-variant rounded-xl border border-light-outline-variant dark:border-dark-outline-variant">
            <button type="button" className={PAGE_BTN} disabled={current === 0} onClick={() => setPage(current - 1)}>‹ Mais novos</button>
            <button type="button" className={PAGE_BTN} disabled={current === pages - 1} onClick={() => setPage(current + 1)}>Mais antigos ›</button>
          </div>
          <p role="status" className="text-xs opacity-60">
            {start + 1}–{Math.min(start + PAGE_SIZE, items.length)} de {items.length}
          </p>
        </nav>
      )}
    </div>
  );
};

const EquipmentPage: React.FC = () => {
  const code = (useParams().code || '').toUpperCase();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { role } = useProfileRole();
  const isAdmin = role === 'admin' || role === 'super_admin';
  const [tab, setTab] = useState<Tab>('Agora');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const info = useLoad(async () => {
    const item = await findEquipment(code);
    return { item, room: item?.room_id ? await findRoomName(item.room_id) : null };
  }, code);
  const item = info.data?.item as (EquipmentRecord & Record<string, any>) | null | undefined;
  const folder = item ? `${(item as any).organization_id}/${item.id}` : '';
  const ready = Boolean(item && isAdmin);

  const timeline = useLoad(ready ? () => api.loadTimeline(item!.id, item!.chromebook_id) : null, `t${folder}${isAdmin}`);
  const checks = useLoad(ready ? () => api.loadChecks(item!.id) : null, `c${folder}${isAdmin}`);
  const issues = useLoad(ready ? () => api.loadIssues(item!.id) : null, `i${folder}${isAdmin}`);
  const photos = useLoad(ready ? () => api.listPhotos(folder) : null, `p${folder}${isAdmin}`);

  const run = async (action: () => Promise<void>, done: string, after: () => void) => {
    setBusy(true);
    try {
      await action();
      toast.success(done);
      after();
    } catch (err) {
      toast.error(message(err));
    } finally {
      setBusy(false);
    }
  };

  const rows: [string, unknown][] = item
    ? [['Patrimônio', item.patrimony_number], ['Número de série', item.serial_number], ['Fabricante', item.manufacturer], ['Modelo', item.model],
       ['Condição', item.condition], ['Sala', info.data?.room], ['Vaga do carrinho', item.cart_id ? (item.cart_slot ?? 0) + 1 : null], ['Localização', item.location]]
    : [];
  const open = issues.data?.filter((i) => i.status === 'aberto').length ?? 0;

  return (
    <Layout title="Prontuário" showBackButton onBack={() => navigate('/')}>
      <div className="max-w-2xl mx-auto space-y-3 pb-24">
        {info.error && <p role="alert" className={CARD}>{info.error}</p>}
        {!info.data && !info.error && <p role="status" className={CARD}>Carregando…</p>}
        {info.data && !item && <p className={CARD}>{code} não está no inventário.</p>}
        {item && (
          <>
            <header className={cn(CARD, 'flex items-center justify-between gap-3')}>
              <div className="min-w-0">
                <h1 className="font-mono text-xl font-bold break-all">{item.chromebook_id}</h1>
                <p className="text-sm opacity-70">{item.model}</p>
              </div>
              <span className="shrink-0 rounded-full border px-3 py-1 text-xs font-semibold">{STATUS[item.status || ''] ?? item.status}</span>
            </header>

            {isAdmin && (
              <div role="tablist" className="flex gap-1 overflow-x-auto no-scrollbar p-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container">
                {TABS.map((t) => (
                  <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                    className={cn('h-10 flex-1 shrink-0 px-3 rounded-full text-[13px] font-medium', tab === t && 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high shadow-sm font-semibold')}>
                    {t}{t === 'Manutenção' && open > 0 ? ` (${open})` : ''}
                  </button>
                ))}
              </div>
            )}

            {tab === 'Agora' && (
              <>
                <dl className={cn(CARD, 'grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm')}>
                  {rows.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => (
                    <React.Fragment key={k}><dt className="opacity-60">{k}</dt><dd className="font-medium break-words">{String(v)}</dd></React.Fragment>
                  ))}
                </dl>
                {isAdmin && (
                  <section className={cn(CARD, 'space-y-3')}>
                    <h2 className="text-sm font-bold">Fotos do equipamento</h2>
                    {photos.error && <p role="alert" className="text-sm text-amber-600">{photos.error}</p>}
                    <div className="grid grid-cols-3 gap-2">
                      {photos.data?.map((p) => (
                        <figure key={p.path} className="relative">
                          <a href={p.url} target="_blank" rel="noreferrer"><img src={p.url} alt={`Foto de ${code}`} className="w-full aspect-square object-cover rounded-xl" /></a>
                          <button type="button" aria-label="Excluir foto" disabled={busy}
                            onClick={() => window.confirm('Excluir esta foto?') && run(() => api.removePhoto(p.path), 'Foto excluída', photos.reload)}
                            className="absolute top-1 right-1 h-9 w-9 rounded-full bg-black/60 text-white">×</button>
                        </figure>
                      ))}
                      <label className="aspect-square grid place-items-center text-center text-xs font-semibold rounded-xl border-2 border-dashed border-light-outline-variant dark:border-dark-outline-variant cursor-pointer">
                        {busy ? 'Enviando…' : '+ Foto'}
                        <input type="file" accept="image/*" className="sr-only" disabled={busy}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (file) void run(() => api.uploadPhoto(folder, file), 'Foto enviada', photos.reload);
                          }} />
                      </label>
                    </div>
                  </section>
                )}
              </>
            )}

            {isAdmin && tab === 'Histórico' && <div className={CARD}><Timeline items={timeline.data} error={timeline.error} empty="Nenhum empréstimo ou movimentação registrado." /></div>}
            {isAdmin && tab === 'Conferências' && <div className={CARD}><Timeline items={checks.data} error={checks.error} empty="Este aparelho ainda não foi contado em uma auditoria." /></div>}

            {isAdmin && tab === 'Manutenção' && (
              <section className={cn(CARD, 'space-y-3')}>
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="Descreva o problema (tela, teclado, bateria…)" aria-label="Descrição do problema" className={FIELD} />
                <button type="button" disabled={busy || !text.trim()} className={cn(BTN, 'w-full')}
                  onClick={() => run(() => api.addIssue(item.id, text, user?.email ?? null), 'Problema registrado', () => { setText(''); issues.reload(); })}>
                  Registrar problema
                </button>
                {issues.error && <p role="alert" className="text-sm text-amber-600">{issues.error}</p>}
                {issues.data && !issues.data.length && <p className="text-sm opacity-70">Nenhum problema registrado.</p>}
                <ul className="space-y-2">
                  {issues.data?.map((i) => (
                    <li key={i.id} className="rounded-xl border border-light-outline-variant/70 dark:border-dark-outline-variant p-3 space-y-1">
                      <p className="text-sm font-medium break-words">{i.description}</p>
                      <p className="text-xs opacity-60">{when(i.created_at)}{i.created_by_email ? ` · ${i.created_by_email}` : ''}</p>
                      {i.status === 'resolvido' ? (
                        <p className="text-[13px] text-emerald-600 dark:text-emerald-400">Resolvido{i.solution ? `: ${i.solution}` : ''}</p>
                      ) : (
                        <form className="flex gap-2 pt-1" onSubmit={(e) => {
                          e.preventDefault();
                          const solution = String(new FormData(e.currentTarget).get('solucao') || '');
                          void run(() => api.resolveIssue(i.id, solution), 'Problema resolvido', issues.reload);
                        }}>
                          <input name="solucao" placeholder="Solução aplicada" aria-label="Solução aplicada" className={cn(FIELD, 'flex-1 min-w-0')} />
                          <button type="submit" disabled={busy} className="h-11 px-3 rounded-xl border text-sm font-semibold shrink-0">Resolver</button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </Layout>
  );
};

export default EquipmentPage;
