import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import logger from '@/utils/logger';

export interface OrganizationSettings {
  time_slots: string[];
  allow_saturday: boolean;
  featured_room_name: string;
  equipment_label: string;
  equipment_label_plural: string;
  enable_minecraft: boolean;
}

export const DEFAULT_ORG_SETTINGS: OrganizationSettings = {
  time_slots: [
    '07h10', '08h00', '08h50', '10h00', '10h50', '11h40',
    '12h30', '13h10', '14h00', '14h50', '16h00', '16h50', '17h40',
  ],
  allow_saturday: false,
  featured_room_name: 'Sala Google',
  equipment_label: 'Chromebook',
  equipment_label_plural: 'Chromebooks',
  enable_minecraft: true,
};

export interface Organization {
  id: string;
  name: string;
  slug: string;
  allowed_domains: string[];
  logo_url?: string | null;
  primary_color?: string | null;
  equipment_prefix: string;
  is_active: boolean;
  parent_organization_id?: string | null;
  legal_name?: string | null;
  cnpj?: string | null;
  cep?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  phone?: string | null;
  contact_email?: string | null;
  manager_name?: string | null;
  manager_role?: string | null;
  manager_email?: string | null;
  settings?: Partial<OrganizationSettings>;
}

const DEFAULT_ORG: Organization & { settings: OrganizationSettings } = {
  id: 'default-saojudas',
  name: 'Colégio São Judas',
  slug: 'saojudas',
  allowed_domains: ['colegiosaojudas.com.br', 'sj.pro.br'],
  logo_url: null,
  primary_color: '#2f6bf0',
  equipment_prefix: 'CHR',
  is_active: true,
  settings: DEFAULT_ORG_SETTINGS,
};

interface OrganizationContextType {
  organization: Organization;
  loading: boolean;
  resolveByEmail: (email: string) => Promise<Partial<Organization> | null>;
  refreshOrganization: () => Promise<void>;
}

const OrganizationContext = createContext<OrganizationContextType | undefined>(undefined);

export const OrganizationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [organization, setOrganization] = useState<Organization>(DEFAULT_ORG);
  const [loading, setLoading] = useState<boolean>(false);

  const fetchOrganization = useCallback(async () => {
    if (!user?.id) {
      setOrganization(DEFAULT_ORG);
      return;
    }

    setLoading(true);
    try {
      const { data: orgId, error: rpcError } = await (supabase.rpc as any)('get_my_organization_id');
      if (rpcError || !orgId) {
        setOrganization(DEFAULT_ORG);
        return;
      }

      const { data: orgData, error: orgError } = await (supabase.from as any)('organizations')
        .select('*')
        .eq('id', orgId)
        .single();

      if (!orgError && orgData) {
        setOrganization({
          ...(orgData as Organization),
          settings: {
            ...DEFAULT_ORG_SETTINGS,
            ...((orgData as Organization).settings || {}),
          },
        });
      } else {
        setOrganization(DEFAULT_ORG);
      }
    } catch (err) {
      logger.warn('Fallback para organização padrão (migration pendente ou offline):', err);
      setOrganization(DEFAULT_ORG);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchOrganization();
  }, [fetchOrganization]);

  const resolveByEmail = useCallback(async (email: string): Promise<Partial<Organization> | null> => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed.includes('@')) return null;

    try {
      const { data, error } = await (supabase.rpc as any)('resolve_organization_by_domain', {
        p_email: trimmed,
      });

      if (!error && Array.isArray(data) && data.length > 0) {
        return data[0] as Partial<Organization>;
      }
    } catch {
      // Fallback silencioso para domínios padrão se RPC ainda não existir
    }

    const domain = trimmed.split('@')[1];
    if (DEFAULT_ORG.allowed_domains.includes(domain)) {
      return DEFAULT_ORG;
    }

    return null;
  }, []);

  return (
    <OrganizationContext.Provider
      value={{
        organization,
        loading,
        resolveByEmail,
        refreshOrganization: fetchOrganization,
      }}
    >
      {children}
    </OrganizationContext.Provider>
  );
};

export const useOrganization = () => {
  const ctx = useContext(OrganizationContext);
  if (!ctx) {
    throw new Error('useOrganization deve ser usado dentro de OrganizationProvider');
  }
  return ctx;
};
