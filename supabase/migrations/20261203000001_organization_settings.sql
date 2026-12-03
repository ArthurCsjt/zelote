-- ============================================================================
-- Adiciona coluna settings (JSONB) em organizations para personalização por escola:
-- horários (time_slots), sábado (allow_saturday), sala destaque (featured_room_name),
-- nome do equipamento (equipment_label) e recursos extras (enable_minecraft).
-- ============================================================================

ALTER TABLE public.organizations
ADD COLUMN IF NOT EXISTS settings jsonb NOT NULL DEFAULT '{}'::jsonb;
