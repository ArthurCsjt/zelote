import { supabase } from '@/integrations/supabase/client';

const db = (table: string) => (supabase.from as any)(table);
const BUCKET = 'equipment-photos';

export interface Issue {
  id: string;
  description: string;
  solution: string | null;
  status: 'aberto' | 'resolvido';
  created_at: string;
  created_by_email: string | null;
  resolved_at: string | null;
}
export interface TimelineItem { date: string; title: string; detail: string }

/** Empréstimos, devoluções e movimentações entre carrinhos, do mais novo ao mais antigo. */
export async function loadTimeline(id: string, code: string): Promise<TimelineItem[]> {
  const [loans, moves, carts] = await Promise.all([
    db('loan_history').select('*').eq('chromebook_id', code).order('loan_date', { ascending: false }).limit(100),
    db('cart_movements').select('*').eq('chromebook_id', id).limit(100),
    db('carts').select('id, name'),
  ]);
  if (loans.error) throw loans.error;
  if (moves.error) throw moves.error;
  const cart = (cartId: string | null, slot: number | null) =>
    cartId ? `${carts.data?.find((c: any) => c.id === cartId)?.name ?? 'Carrinho'}, vaga ${(slot ?? 0) + 1}` : 'Fora do carrinho';
  const items: TimelineItem[] = [];
  for (const l of loans.data ?? []) {
    items.push({ date: l.loan_date, title: 'Empréstimo', detail: [l.student_name, l.purpose].filter(Boolean).join(' · ') });
    if (l.return_date) items.push({ date: l.return_date, title: 'Devolução', detail: [l.returned_by_name || l.returned_by_email, l.return_notes].filter(Boolean).join(' · ') });
  }
  for (const m of moves.data ?? []) {
    items.push({ date: m.created_at || m.moved_at, title: 'Movimentação', detail: `${cart(m.from_cart_id, m.from_slot)} → ${cart(m.to_cart_id, m.to_slot)}` });
  }
  return items.filter((i) => i.date).sort((a, b) => b.date.localeCompare(a.date));
}

export async function loadChecks(id: string): Promise<TimelineItem[]> {
  const { data, error } = await db('audit_items').select('*').eq('chromebook_id', id).order('counted_at', { ascending: false }).limit(50);
  if (error) throw error;
  return (data ?? []).map((a: any) => ({
    date: a.counted_at,
    title: a.location_found ? `Conferido em ${a.location_found}` : 'Conferido',
    detail: [a.condition_found, a.physical_status, a.notes].filter(Boolean).join(' · '),
  }));
}

export async function loadIssues(id: string): Promise<Issue[]> {
  const { data, error } = await db('equipment_issues').select('*').eq('chromebook_id', id).order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function addIssue(chromebookId: string, description: string, email: string | null): Promise<void> {
  const { error } = await db('equipment_issues').insert({ chromebook_id: chromebookId, description: description.trim(), created_by_email: email });
  if (error) throw error;
}

export async function resolveIssue(id: string, solution: string): Promise<void> {
  const { data, error } = await db('equipment_issues')
    .update({ status: 'resolvido', solution: solution.trim() || null, resolved_at: new Date().toISOString() })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Sem permissão para alterar este registro.');
}

export async function listPhotos(folder: string): Promise<{ path: string; url: string }[]> {
  const { data, error } = await supabase.storage.from(BUCKET).list(folder, { sortBy: { column: 'name', order: 'desc' } });
  if (error) throw error;
  const paths = (data ?? []).filter((f) => f.id).map((f) => `${folder}/${f.name}`);
  if (!paths.length) return [];
  const signed = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
  if (signed.error) throw signed.error;
  return signed.data.map((s, i) => ({ path: paths[i], url: s.signedUrl }));
}

/** Reduz a foto da câmera antes de enviar. */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Foto inválida.'))), 'image/jpeg', 0.82));
}

export async function uploadPhoto(folder: string, file: File): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).upload(`${folder}/${Date.now()}.jpg`, await shrink(file), { contentType: 'image/jpeg' });
  if (error) throw error;
}

export async function removePhoto(path: string): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw error;
}
