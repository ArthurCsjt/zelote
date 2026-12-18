import React, { useState, useMemo } from 'react';
import type { CartWithSlots, CartChromebookItem } from '@/types/carts';
import type { UserType } from '@/types/database';
import { ModalShell } from './ModalShell';
import { toast } from 'sonner';

export interface BulkLoanFormValues {
  studentName: string;
  email: string;
  ra?: string;
  userType: UserType;
  purpose: string;
  expectedReturnDate: Date;
}

interface CartBulkLoanModalProps {
  /** Retirada a partir de um carrinho inteiro */
  cart?: CartWithSlots | null;
  /** Retirada a partir de uma seleção múltipla (pode envolver vários carrinhos) */
  items?: CartChromebookItem[];
  initialSelectedIds?: string[];
  onClose: () => void;
  onConfirm: (items: CartChromebookItem[], form: BulkLoanFormValues) => Promise<void>;
}

function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultReturnDate(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(18, 0, 0, 0);
  return d;
}

export const CartBulkLoanModal: React.FC<CartBulkLoanModalProps> = ({
  cart,
  items: presetItems,
  initialSelectedIds,
  onClose,
  onConfirm,
}) => {
  const [qrInput, setQrInput] = useState('');
  const [qrReadCount, setQrReadCount] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(initialSelectedIds || [])
  );

  const [studentName, setStudentName] = useState('');
  const [email, setEmail] = useState('');
  const [ra, setRa] = useState('');
  const [userType, setUserType] = useState<UserType>('professor');
  const [purpose, setPurpose] = useState('');
  const [returnInput, setReturnInput] = useState(() => toDatetimeLocalValue(defaultReturnDate()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allItems = useMemo(() => {
    if (presetItems) return presetItems;
    if (!cart) return [];
    return cart.slots.filter((s): s is CartChromebookItem => Boolean(s));
  }, [cart, presetItems]);

  const availableItems = useMemo(
    () => allItems.filter((s) => s.state === 'free' || s.state === 'loose'),
    [allItems]
  );

  const cap = cart ? cart.shelves * cart.per_shelf : allItems.length;

  const handleToggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleQrRead = () => {
    const code = qrInput.trim().toUpperCase();
    if (!code) return;
    const match = availableItems.find(
      (i) => i.chromebook_id.toUpperCase() === code || i.chromebook_id.toUpperCase().endsWith(code)
    );
    if (!match) {
      toast.error(`Equipamento "${code}" não encontrado disponível.`);
      return;
    }
    setSelectedIds((prev) => new Set(prev).add(match.id));
    setQrReadCount((c) => c + 1);
    setQrInput('');
    toast.success(`${match.chromebook_id} marcado!`);
  };

  const handleConfirm = async () => {
    if (saving) return;
    if (selectedIds.size === 0) {
      setError('Selecione pelo menos um equipamento.');
      return;
    }
    if (!studentName.trim()) {
      setError('Informe o nome do professor, aluno ou responsável.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Informe um e-mail válido para o responsável.');
      return;
    }
    if (!purpose.trim()) {
      setError('Informe a finalidade do empréstimo.');
      return;
    }
    const expectedReturnDate = new Date(returnInput);
    if (Number.isNaN(expectedReturnDate.getTime())) {
      setError('Informe uma data de devolução prevista válida.');
      return;
    }

    const selectedItems = allItems.filter((i) => selectedIds.has(i.id));
    if (selectedItems.length === 0) {
      setError('Nenhum dos equipamentos selecionados está disponível.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onConfirm(selectedItems, {
        studentName: studentName.trim(),
        email: email.trim(),
        ra: ra.trim() || undefined,
        userType,
        purpose: purpose.trim(),
        expectedReturnDate,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível registrar a retirada em lote.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={cart ? `Retirada em lote · ${cart.name}` : 'Retirada em lote · selecionados'}
      sub={`${cart ? `${cart.code} · ` : ''}${availableItems.length} disponíveis de ${cap} máquinas`}
      icon="qr_code_scanner"
      size="wide"
      okLabel={saving ? 'Registrando...' : 'Confirmar retirada em lote'}
      error={error || undefined}
      onClose={onClose}
      onOk={() => void handleConfirm()}
    >
      <div className="space-y-4">
        {/* Leitura de QR Code */}
        <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/40 dark:bg-dark-surface-container/40 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              <span className="material-symbols-outlined text-[16px] text-light-primary">qr_code_scanner</span>
              Leitura de QR Code dos Chromebooks
            </span>
            <span className="px-2 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container font-mono text-mono-xs text-light-on-surface-variant">
              {qrReadCount} lidos por QR
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleQrRead();
                }
              }}
              placeholder="Bipe o QR Code (ex.: CHR005) e pressione Enter..."
              className="flex-1 h-9 px-3 rounded-lg border border-light-primary bg-light-surface-container-lowest dark:bg-dark-surface font-body text-body-sm"
            />
            <button
              type="button"
              onClick={handleQrRead}
              className="h-9 px-3.5 rounded-lg bg-light-primary/10 text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-primary/20"
            >
              Ler
            </button>
            <button
              type="button"
              onClick={() => {
                setQrInput('');
                setSelectedIds(new Set());
                setQrReadCount(0);
              }}
              className="h-9 px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:bg-light-surface-container"
            >
              Limpar
            </button>
          </div>
          <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Aponte o leitor para o QR Code de cada máquina para marcar automaticamente.
          </p>
        </div>

        {/* Dados do responsável */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">
              Nome do responsável *
            </label>
            <input
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Nome do professor, aluno ou responsável"
              className="w-full h-9 px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface font-body text-body-sm"
            />
          </div>
          <div>
            <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">
              E-mail *
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@instituicao.com.br"
              className="w-full h-9 px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface font-body text-body-sm"
            />
          </div>
          <div>
            <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">
              Tipo de usuário
            </label>
            <select
              value={userType}
              onChange={(e) => setUserType(e.target.value as UserType)}
              className="w-full h-9 px-2.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface font-body text-body-sm"
            >
              <option value="professor">Professor</option>
              <option value="aluno">Aluno</option>
              <option value="funcionario">Funcionário</option>
            </select>
          </div>
          <div>
            <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">
              RA (opcional)
            </label>
            <input
              type="text"
              value={ra}
              onChange={(e) => setRa(e.target.value)}
              placeholder="Somente para alunos"
              className="w-full h-9 px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface font-body text-body-sm"
            />
          </div>
          <div>
            <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">
              Finalidade *
            </label>
            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Ex.: Aula de projetos"
              className="w-full h-9 px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface font-body text-body-sm"
            />
          </div>
          <div>
            <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">
              Devolução prevista *
            </label>
            <input
              type="datetime-local"
              value={returnInput}
              onChange={(e) => setReturnInput(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface font-body text-body-sm"
            />
          </div>
        </div>

        {/* Equipamentos do carrinho */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Equipamentos disponíveis
            </span>
            <span className="font-mono text-mono-xs text-light-on-surface-variant">
              {selectedIds.size} selecionados
            </span>
          </div>

          {allItems.length === 0 ? (
            <div className="py-6 text-center rounded-lg border border-dashed border-light-outline-variant font-body text-body-sm text-light-on-surface-variant">
              Nenhum equipamento alocado neste carrinho ainda.
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 max-h-48 overflow-y-auto p-1">
              {allItems.map((item) => {
                const isAvail = item.state === 'free' || item.state === 'loose';
                const checked = selectedIds.has(item.id);
                const num = item.chromebook_id.replace(/\D/g, '').slice(-3).padStart(3, '0') || item.chromebook_id;
                return (
                  <label
                    key={item.id}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border font-mono text-mono-xs cursor-pointer transition-colors ${
                      !isAvail
                        ? 'opacity-45 cursor-not-allowed bg-light-surface-container border-light-outline-variant/50'
                        : checked
                          ? 'border-light-primary bg-light-primary/10 text-light-primary'
                          : 'border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface hover:border-light-primary/60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={!isAvail}
                      checked={checked}
                      onChange={() => handleToggle(item.id)}
                      className="rounded border-light-outline-variant"
                    />
                    <span>{num}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};
