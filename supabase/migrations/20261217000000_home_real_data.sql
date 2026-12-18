-- ============================================================================
-- Home real data: salas/andares/planta no banco + marca da organização
-- Remove a dependência de localStorage e heurísticas de andar na Home.
-- ============================================================================

-- 1. Salas / espaços do prédio (inclui salas vazias)
CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  floor text NOT NULL DEFAULT 'Terreo' CHECK (floor IN ('Terreo', '1Andar', '2Andar', 'Subsolo')),
  kind text NOT NULL DEFAULT 'sala' CHECK (kind IN ('sala', 'carrinho')),
  geometry jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, name)
);

CREATE INDEX IF NOT EXISTS idx_rooms_organization ON public.rooms (organization_id);

-- 2. Planta visual por andar (formas e dimensões do espaço)
CREATE TABLE IF NOT EXISTS public.building_plans (
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  floor text NOT NULL CHECK (floor IN ('Terreo', '1Andar', '2Andar', 'Subsolo')),
  shapes jsonb NOT NULL DEFAULT '[]'::jsonb,
  space_geo jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, floor)
);

-- 3. Vínculo do chromebook com a sala
ALTER TABLE public.chromebooks
  ADD COLUMN IF NOT EXISTS room_id uuid REFERENCES public.rooms(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_chromebooks_room_id ON public.chromebooks (room_id);

-- 4. Backfill: cria salas a partir da localização atual e vincula os equipamentos
INSERT INTO public.rooms (organization_id, name, floor)
SELECT DISTINCT c.organization_id, btrim(c.location), 'Terreo'
FROM public.chromebooks c
WHERE c.location IS NOT NULL
  AND btrim(c.location) <> ''
  AND lower(btrim(c.location)) <> 'carrinho'
  AND c.cart_id IS NULL
  AND c.deleted_at IS NULL
ON CONFLICT (organization_id, name) DO NOTHING;

UPDATE public.chromebooks c
SET room_id = r.id
FROM public.rooms r
WHERE c.room_id IS NULL
  AND c.organization_id = r.organization_id
  AND c.location IS NOT NULL
  AND btrim(c.location) = r.name
  AND lower(btrim(c.location)) <> 'carrinho';

-- 5. RLS multi-tenant (mesmo padrão de 20261203000000_multi_tenant_rls_isolation.sql)
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.building_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Tenant isolation" ON public.rooms;
CREATE POLICY "Tenant isolation" ON public.rooms
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (organization_id = public.get_my_organization_id())
  WITH CHECK (organization_id = public.get_my_organization_id());

DROP POLICY IF EXISTS "Tenant isolation" ON public.building_plans;
CREATE POLICY "Tenant isolation" ON public.building_plans
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (organization_id = public.get_my_organization_id())
  WITH CHECK (organization_id = public.get_my_organization_id());

DROP POLICY IF EXISTS "Authenticated can read rooms" ON public.rooms;
CREATE POLICY "Authenticated can read rooms"
  ON public.rooms FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Admins can manage rooms" ON public.rooms;
CREATE POLICY "Admins can manage rooms"
  ON public.rooms FOR ALL TO authenticated
  USING (public.get_my_role() IN ('admin', 'super_admin'))
  WITH CHECK (public.get_my_role() IN ('admin', 'super_admin'));

DROP POLICY IF EXISTS "Authenticated can read building_plans" ON public.building_plans;
CREATE POLICY "Authenticated can read building_plans"
  ON public.building_plans FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Admins can manage building_plans" ON public.building_plans;
CREATE POLICY "Admins can manage building_plans"
  ON public.building_plans FOR ALL TO authenticated
  USING (public.get_my_role() IN ('admin', 'super_admin'))
  WITH CHECK (public.get_my_role() IN ('admin', 'super_admin'));

-- Trigger de preenchimento automático de organization_id
DROP TRIGGER IF EXISTS trg_set_organization_id ON public.rooms;
CREATE TRIGGER trg_set_organization_id
  BEFORE INSERT ON public.rooms
  FOR EACH ROW EXECUTE FUNCTION public.set_organization_id_default();

DROP TRIGGER IF EXISTS trg_set_organization_id ON public.building_plans;
CREATE TRIGGER trg_set_organization_id
  BEFORE INSERT ON public.building_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_organization_id_default();

-- 6. Marca da instituição persistida na organização
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS brand_subtitle text;

DROP POLICY IF EXISTS "Org admins can update their organization" ON public.organizations;
CREATE POLICY "Org admins can update their organization"
  ON public.organizations FOR UPDATE TO authenticated
  USING (id = public.get_my_organization_id() AND public.get_my_role() IN ('admin', 'super_admin'))
  WITH CHECK (id = public.get_my_organization_id());

NOTIFY pgrst, 'reload schema';
