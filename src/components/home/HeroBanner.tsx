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
        className="relative overflow-hidden bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/80 dark:border-dark-outline-variant/80 rounded-2xl shadow-sm px-4 sm:px-6 py-4 sm:py-5 grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_auto_auto] lg:grid-cols-[1.2fr_auto_1fr] items-center gap-x-4 sm:gap-x-6 gap-y-4 transition-shadow duration-200"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full bg-light-primary/[0.04] dark:bg-dark-primary/[0.06] blur-3xl"
        />

        <div className="relative col-span-2 md:col-span-1 min-w-0">
          <h1
            id="hero-greeting"
            className="font-headline text-[22px] sm:text-[26px] lg:text-[30px] leading-[1.12] font-bold text-light-on-surface dark:text-dark-on-surface tracking-tight"
          >
            {displayNameCapitalized ? `${greeting}, ${displayNameCapitalized}` : greeting}
          </h1>

          <div
            id="hero-summary"
            className="mt-2.5 flex flex-wrap items-center gap-2 font-body text-[12px] leading-5 text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums"
          >
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-light-surface-container-low/80 dark:bg-dark-surface-container/70 border border-light-outline-variant/50 dark:border-dark-outline-variant/50 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" aria-hidden="true" />
              <span>
                <b className="font-semibold text-light-on-surface dark:text-dark-on-surface">{totalInCarts}</b>{' '}
                prontos
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-light-surface-container-low/80 dark:bg-dark-surface-container/70 border border-light-outline-variant/50 dark:border-dark-outline-variant/50 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-light-primary dark:bg-dark-primary shrink-0" aria-hidden="true" />
              <span>
                <b className="font-semibold text-light-on-surface dark:text-dark-on-surface">{totalActiveLoans}</b>{' '}
                em uso
              </span>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border whitespace-nowrap ${
                criticalCount > 0
                  ? 'bg-light-error/8 dark:bg-dark-error/12 border-light-error/30 dark:border-dark-error/30 text-light-error dark:text-dark-error'
                  : 'bg-light-surface-container-low/80 dark:bg-dark-surface-container/70 border-light-outline-variant/50 dark:border-dark-outline-variant/50'
              }`}
            >
              <span
                className={
                  criticalCount > 0
                    ? 'w-1.5 h-1.5 rounded-full bg-light-error dark:bg-dark-error shrink-0'
                    : 'w-1.5 h-1.5 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant shrink-0'
                }
                aria-hidden="true"
              />
              <span>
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

        <div className="relative col-start-1 md:col-start-2 flex items-center min-w-0 lg:justify-center lg:border-x lg:border-light-outline-variant/50 dark:lg:border-dark-outline-variant/50 lg:px-7">
          <button
            id="btn-school-brand"
            type="button"
            onClick={handleOpenBrand}
            title="Configurar logo e nome do colégio"
            className="group inline-flex items-center gap-2.5 sm:gap-3 px-2.5 py-2 rounded-xl border border-transparent hover:border-light-outline-variant/70 dark:hover:border-dark-outline-variant/70 hover:bg-light-surface-container-low/70 dark:hover:bg-dark-surface-container/70 transition-all duration-150 min-w-0 max-w-full"
          >
            <div
              id="school-logo-box"
              className={`w-12 h-12 sm:w-13 sm:h-13 rounded-xl border grid place-items-center overflow-hidden shrink-0 shadow-xs transition-all duration-150 group-hover:scale-[1.03] ${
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
                  className="material-symbols-outlined text-[24px] sm:text-[26px] text-light-primary dark:text-dark-primary"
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

        <div className="relative col-start-2 md:col-start-3 flex items-center justify-end min-w-0">
          <div className="inline-flex flex-col items-end gap-1 min-w-0 px-3 py-2 rounded-xl bg-light-surface-container-low/60 dark:bg-dark-surface-container/50 border border-light-outline-variant/50 dark:border-dark-outline-variant/50">
            <div
              id="hero-date"
              className="inline-flex items-center gap-1.5 font-label text-[12px] sm:text-[12.5px] font-semibold text-light-on-surface dark:text-dark-on-surface whitespace-nowrap"
            >
              <span
                className="material-symbols-outlined text-[15px] text-light-primary dark:text-dark-primary"
                aria-hidden="true"
              >
                calendar_today
              </span>
              {dateFormatted}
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
