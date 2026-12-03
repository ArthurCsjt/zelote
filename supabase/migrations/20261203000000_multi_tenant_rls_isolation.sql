-- ============================================================================
-- Fase 4: Isolamento RLS Multi-Tenant + Auto-fill de organization_id
-- Usa políticas RESTRICTIVE para garantir isolamento por escola sem quebrar
-- as políticas PERMISSIVE de cargos (admin, professor, user) já existentes.
-- ============================================================================

-- 1. Trigger para preencher organization_id automaticamente em INSERTs
CREATE OR REPLACE FUNCTION public.set_organization_id_default()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.organization_id IS NULL THEN
    NEW.organization_id := public.get_my_organization_id();
  END IF;
  RETURN NEW;
END;
$$;

-- 2. Aplicar política RESTRICTIVE + trigger em todas as tabelas de dados
DO $$
DECLARE
  v_tbl text;
  v_tables text[] := ARRAY[
    'chromebooks',
    'loans',
    'reservations',
    'spaces',
    'inventory_audits',
    'notifications',
    'email_rules'
  ];
BEGIN
  FOREACH v_tbl IN ARRAY v_tables LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = v_tbl
    ) THEN
      -- Garante que RLS está habilitada
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_tbl);

      -- Política RESTRICTIVE: exige que o registro pertença à organização do usuário
      EXECUTE format('DROP POLICY IF EXISTS "Tenant isolation" ON public.%I', v_tbl);
      EXECUTE format(
        'CREATE POLICY "Tenant isolation" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (organization_id = public.get_my_organization_id()) WITH CHECK (organization_id = public.get_my_organization_id())',
        v_tbl
      );

      -- Trigger para preencher organization_id automaticamente se não vier no payload
      EXECUTE format('DROP TRIGGER IF EXISTS trg_set_organization_id ON public.%I', v_tbl);
      EXECUTE format(
        'CREATE TRIGGER trg_set_organization_id BEFORE INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_organization_id_default()',
        v_tbl
      );
    END IF;
  END LOOP;
END $$;
