import React, { useState, useEffect } from 'react';
import { useOrganization } from '@/contexts/OrganizationContext';
import { useAuth } from '@/contexts/AuthContext';
import { useProfileRole } from '@/hooks/use-profile-role';
import { supabase } from '@/integrations/supabase/client';
import type { SchoolBrand } from '@/types/zelote-home';
import { SchoolBrandModal } from './SchoolBrandModal';
import { toast } from 'sonner';

interface HeroBannerProps {
  totalInCarts: number;
  totalActiveLoans: number;
  criticalCount: number;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  totalInCarts,
  totalActiveLoans,
  criticalCount,
}) => {
  const { organization, refreshOrganization } = useOrganization();
  const { user } = useAuth();
  const { isAdmin } = useProfileRole();
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [profileName, setProfileName] = useState<string | null>(null);

  // Nome real do usuário: perfil no banco (profiles), não metadata/localStorage.
  useEffect(() => {
    if (!user?.id) {
      setProfileName(null);
      return;
    }
    let active = true;
    (supabase.from('profiles') as any)
      .select('first_name, name')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data, error }: any) => {
        if (!active || error || !data) return;
        const first = String(data.first_name || '').trim();
        const full = String(data.name || '').trim();
        const resolved = first || (full ? full.split(/\s+/)[0] : '');
        setProfileName(resolved || null);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const hour = now.getHours();
  const greeting =
    hour >= 5 && hour < 12 ? 'Bom dia' : hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite';
  const shiftLabel =
    hour >= 5 && hour < 12 ? 'Turno Manhã' : hour >= 12 && hour < 18 ? 'Turno Tarde' : 'Turno Noite';

  const rawDate = now
    .toLocaleDateString('pt-BR', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    })
    .replace('.', '');
  const dateFormatted = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);

  const metadataName =
    user?.user_metadata?.full_name?.split(' ')[0] ||
    user?.email?.split('@')[0]?.split('.')[0] ||
    '';
  const displayName = profileName || metadataName;
  const displayNameCapitalized = displayName
    ? displayName.charAt(0).toUpperCase() + displayName.slice(1)
    : '';

  const brandName = organization.name?.trim() || '';
  const brandSub = organization.brand_subtitle?.trim() || '';
  const brandLogo = organization.logo_url || '';
  const currentBrand: SchoolBrand = {
    name: brandName,
    sub: brandSub,
    logoUrl: brandLogo,
  };

  const handleOpenBrand = () => {
    if (!isAdmin) {
      toast.error('Apenas administradores podem alterar o logo da instituição.');
      return;
    }
    if (!organization.id) {
      toast.error('Organização do usuário não carregada. Tente novamente em instantes.');
      return;
    }
    setBrandModalOpen(true);
  };

  const handleSaveBrand = async (next: SchoolBrand) => {
    if (!organization.id) throw new Error('Organização do usuário não carregada.');
    const nextName = next.name.trim() || brandName;
    if (!nextName) throw new Error('Informe o nome da instituição.');

    const { error } = await (supabase.from as any)('organizations')
      .update({
        name: nextName,
        brand_subtitle: next.sub.trim() || null,
        logo_url: next.logoUrl || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', organization.id);
    if (error) throw error;

    await refreshOrganization();
    toast.success('Marca da instituição salva.');
  };

  const handleResetBrand = async () => {
    if (!organization.id) throw new Error('Organização do usuário não carregada.');
    const { error } = await (supabase.from as any)('organizations')
      .update({
        brand_subtitle: null,
        logo_url: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', organization.id);
    if (error) throw error;

    await refreshOrganization();
    toast.success('Marca personalizada removida.');
  };

  return (
    <>
      <section
        id="hero-banner"
        aria-label="Boas-vindas e marca da instituição"
        className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-2xl shadow-sm px-4 sm:px-5 lg:px-6 py-3.5 sm:py-4 grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_auto_auto] lg:grid-cols-[1fr_auto_1fr] items-center gap-x-3 sm:gap-x-4 gap-y-3"
      >
        <div className="col-span-2 md:col-span-1 min-w-0">
          <h1
            id="hero-greeting"
            className="font-headline text-[22px] sm:text-[28px] lg:text-[32px] leading-[1.12] font-bold text-light-on-surface dark:text-dark-on-surface tracking-tight"
          >
            {displayNameCapitalized ? `${greeting}, ${displayNameCapitalized}` : greeting}
          </h1>

          <div
            id="hero-summary"
            className="mt-1.5 sm:mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-body text-[12px] sm:text-[12.5px] leading-5 text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums"
          >
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" aria-hidden="true" />
              <span>
                <b className="font-semibold text-light-on-surface dark:text-dark-on-surface">{totalInCarts}</b>{' '}
                prontos nos carrinhos
              </span>
            </span>
            <span className="text-light-outline-variant dark:text-dark-outline-variant" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-light-primary dark:bg-dark-primary shrink-0" aria-hidden="true" />
              <span>
                <b className="font-semibold text-light-on-surface dark:text-dark-on-surface">{totalActiveLoans}</b>{' '}
                em uso
              </span>
            </span>
            <span className="text-light-outline-variant dark:text-dark-outline-variant" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className={
                  criticalCount > 0
                    ? 'w-1.5 h-1.5 rounded-full bg-light-error dark:bg-dark-error shrink-0'
                    : 'w-1.5 h-1.5 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant shrink-0'
                }
                aria-hidden="true"
              />
              <span className={criticalCount > 0 ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant' : ''}>
                <b
                  className={
                    criticalCount > 0
                      ? 'font-semibold text-light-error dark:text-dark-error'
                      : 'font-semibold text-light-on-surface dark:text-dark-on-surface'
                  }
                >
                  {criticalCount}
                </b>{' '}
                atrasos (+24h)
              </span>
            </span>
          </div>
        </div>

        <div className="col-start-1 md:col-start-2 flex items-center min-w-0 lg:justify-center lg:border-x lg:border-light-outline-variant/50 dark:lg:border-dark-outline-variant/50 lg:px-8">
          <button
            id="btn-school-brand"
            type="button"
            onClick={handleOpenBrand}
            title="Configurar logo e nome do colégio"
            className="group inline-flex items-center gap-2 sm:gap-2.5 px-1 sm:px-2 py-1 sm:py-1.5 rounded-xl hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors min-w-0 max-w-full"
          >
            <div
              id="school-logo-box"
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl border grid place-items-center overflow-hidden shrink-0 transition-colors ${
                brandLogo
                  ? 'border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-white dark:bg-dark-surface-container-high'
                  : 'border-light-primary/20 dark:border-dark-primary/20 bg-light-primary/10 dark:bg-dark-primary/10 group-hover:border-light-primary/40 dark:group-hover:border-dark-primary/40'
              }`}
            >
              {brandLogo ? (
                <img
                  src={brandLogo}
                  alt={brandName || 'Logo da instituição'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <span
                  className="material-symbols-outlined text-[19px] sm:text-[20px] text-light-primary dark:text-dark-primary"
                  aria-hidden="true"
                >
                  school
                </span>
              )}
            </div>
            <div className="text-left min-w-0 flex-1 sm:max-w-[200px]">
              <div className="font-headline text-[13.5px] sm:text-[14px] font-semibold leading-tight text-light-on-surface dark:text-dark-on-surface truncate">
                {brandName || 'Instituição não carregada'}
              </div>
              {brandSub && (
                <div className="font-body text-[11px] sm:text-[11.5px] leading-tight text-light-on-surface-variant dark:text-dark-on-surface-variant truncate mt-0.5">
                  {brandSub}
                </div>
              )}
            </div>
          </button>
        </div>

        <div className="col-start-2 md:col-start-3 flex items-center justify-end min-w-0">
          <div className="flex flex-col items-end gap-1 sm:gap-1.5 min-w-0">
            <div
              id="hero-date"
              className="inline-flex items-center gap-1.5 font-label text-[11.5px] sm:text-[12.5px] font-semibold text-light-on-surface dark:text-dark-on-surface whitespace-nowrap"
            >
              <span
                className="material-symbols-outlined text-[14px] sm:text-[15px] text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80"
                aria-hidden="true"
              >
                calendar_today
              </span>
              {dateFormatted}
            </div>
            <div className="inline-flex items-center gap-1.5 h-6 px-2 sm:px-2.5 rounded-full bg-light-surface-container/70 dark:bg-dark-surface-container/70 border border-light-outline-variant/60 dark:border-dark-outline-variant/60 font-body text-[11px] sm:text-[11.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" aria-hidden="true" />
              <span id="hero-shift">{shiftLabel}</span>
              <span className="hidden sm:inline opacity-40" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline">Em tempo real</span>
            </div>
          </div>
        </div>
      </section>

      {brandModalOpen && (
        <SchoolBrandModal
          brand={currentBrand}
          onSave={handleSaveBrand}
          onReset={handleResetBrand}
          onClose={() => setBrandModalOpen(false)}
        />
      )}
    </>
  );
};
