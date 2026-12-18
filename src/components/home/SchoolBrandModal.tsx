import React, { useState } from 'react';
import type { SchoolBrand } from '@/types/zelote-home';
import { ModalShell } from './ModalShell';

interface SchoolBrandModalProps {
  brand: SchoolBrand;
  onSave: (brand: SchoolBrand) => Promise<void>;
  onReset: () => Promise<void>;
  onClose: () => void;
}

export const SchoolBrandModal: React.FC<SchoolBrandModalProps> = ({
  brand,
  onSave,
  onReset,
  onClose,
}) => {
  const [name, setName] = useState(brand.name);
  const [sub, setSub] = useState(brand.sub);
  const [logoUrl, setLogoUrl] = useState(brand.logoUrl);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasCustom = Boolean(brand.sub || brand.logoUrl);

  const run = async (fn: () => Promise<void>) => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await fn();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível salvar a marca no banco de dados.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title="Marca do colégio (SaaS)"
      sub="Configure o logo e o nome exibidos no topo do painel."
      icon="school"
      okLabel={saving ? 'Salvando...' : 'Salvar marca'}
      altLabel={hasCustom ? 'Restaurar padrão' : null}
      error={error || undefined}
      onClose={onClose}
      onAlt={() => void run(onReset)}
      onOk={() => {
        if (!name.trim()) {
          setError('Informe o nome da instituição.');
          return;
        }
        void run(() => onSave({ name: name.trim(), sub: sub.trim(), logoUrl }));
      }}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4 p-3.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/70 dark:border-dark-outline-variant">
          <div className="w-14 h-14 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant grid place-items-center overflow-hidden shrink-0">
            {logoUrl ? (
              <img src={logoUrl} alt="Prévia" referrerPolicy="no-referrer" className="w-full h-full object-contain p-1" />
            ) : (
              <span className="material-symbols-outlined text-[26px] text-light-on-surface-variant" aria-hidden="true">
                school
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <label
              htmlFor="brand-file"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary font-label text-label-sm cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                upload
              </span>
              <span>Enviar imagem (PNG, SVG, JPG)</span>
            </label>
            <input
              id="brand-file"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => setLogoUrl(String(reader.result || ''));
                reader.readAsDataURL(file);
              }}
            />
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
              Recomendado: logo quadrado ou horizontal transparente.
            </p>
          </div>
        </div>
        <div>
          <label htmlFor="brand-name-in" className="block font-label text-label-sm text-light-on-surface-variant mb-1">
            Nome do colégio / rede
          </label>
          <input
            id="brand-name-in"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Colégio Horizonte"
            className="w-full h-10 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 font-body text-body-md"
          />
        </div>
        <div>
          <label htmlFor="brand-sub-in" className="block font-label text-label-sm text-light-on-surface-variant mb-1">
            Unidade ou subtítulo
          </label>
          <input
            id="brand-sub-in"
            type="text"
            value={sub}
            onChange={(e) => setSub(e.target.value)}
            placeholder="Ex.: Unidade Centro · Turno Manhã"
            className="w-full h-10 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 font-body text-body-md"
          />
        </div>
      </div>
    </ModalShell>
  );
};
