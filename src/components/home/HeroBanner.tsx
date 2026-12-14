import React from 'react';
import { useOrganization } from '@/contexts/OrganizationContext';
import { useAuth } from '@/contexts/AuthContext';

interface HeroBannerProps {
  totalInCarts: number;
  totalActiveLoans: number;
  criticalCount: number;
  onQuickLoan: () => void;
  onQuickReturn: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  totalInCarts,
  totalActiveLoans,
  criticalCount,
  onQuickLoan,
  onQuickReturn,
}) => {
  const { organization } = useOrganization();
  const { user } = useAuth();

  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const shiftLabel =
    hour < 12 ? 'Turno Manhã' : hour < 18 ? 'Turno Tarde' : 'Turno Noite';

  const dateFormatted = now.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
  });

  const firstName =
    user?.user_metadata?.full_name?.split(' ')[0] ||
    user?.email?.split('@')[0]?.split('.')[0] ||
    'Operador';

  const orgName = organization?.name || 'Colégio São Judas';
  const orgLogo = organization?.logo_url;

  return (
    <section
      id="hero-banner"
      className="rounded-xl border border-[#C2C6D0] dark:border-[#3A3A42] bg-white dark:bg-[#1A1C1F] p-5 sm:p-6 shadow-sm"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          {orgLogo ? (
            <img
              src={orgLogo}
              alt={orgName}
              className="h-12 w-12 rounded-xl object-contain border border-[#C2C6D0] dark:border-[#3A3A42] bg-white p-1"
            />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#1B3ECF]/10 dark:bg-[#4C6FF5]/20 text-[#1B3ECF] dark:text-[#A1C9FE] border border-[#1B3ECF]/20">
              <span className="material-symbols-outlined text-[26px]">school</span>
            </div>
          )}

          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#42474F] dark:text-[#9AA7BF]">
              <span>{orgName}</span>
              <span>·</span>
              <span className="capitalize">{dateFormatted}</span>
              <span>·</span>
              <span>{shiftLabel}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#1A1C1F] dark:text-[#E2E2E6] mt-0.5">
              {greeting}, <span className="capitalize">{firstName}</span>
            </h1>
            <p className="text-sm text-[#42474F] dark:text-[#9AA7BF] mt-0.5">
              <strong className="text-[#1A1C1F] dark:text-white">{totalInCarts}</strong> nos carrinhos
              {' · '}
              <strong className="text-[#1B3ECF] dark:text-[#A1C9FE]">{totalActiveLoans}</strong> em uso
              {criticalCount > 0 && (
                <>
                  {' · '}
                  <strong className="text-[#BA1A1A] dark:text-[#FFB4AB]">
                    {criticalCount} em atraso crítico (+48h)
                  </strong>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onQuickLoan}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1B3ECF] hover:bg-[#1633AD] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">qr_code_scanner</span>
            Nova Retirada
          </button>
          <button
            type="button"
            onClick={onQuickReturn}
            className="inline-flex items-center gap-2 rounded-lg border border-[#C2C6D0] dark:border-[#3A3A42] bg-[#F3F3F8] dark:bg-[#282A2D] hover:bg-[#E8E8EC] dark:hover:bg-[#333538] px-4 py-2.5 text-sm font-semibold text-[#1A1C1F] dark:text-[#E2E2E6] transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">assignment_return</span>
            Dar Baixa
          </button>
        </div>
      </div>
    </section>
  );
};
