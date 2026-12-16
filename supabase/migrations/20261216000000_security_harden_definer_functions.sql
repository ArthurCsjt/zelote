-- ============================================================================
-- Hardening de Segurança — fechamento de funções privilegiadas (backdoors)
-- Data: 2026-12-16
--
-- Contexto: auditoria identificou funções SECURITY DEFINER expostas via
-- PostgREST sem verificação de chamador e uma view com regressão de RLS.
--
-- 1. Remove execute_sql (executa SQL arbitrário como definer; não usada pelo app)
-- 2. Corrige get_all_users (exige admin/super_admin e restaura colunas esperadas)
-- 3. Recria loan_history com security_invoker (aplica RLS do chamador)
-- 4. Endurece create_student/create_teacher/create_staff (bloqueia anônimos;
--    restringe a admins ou à auto-sincronização do próprio e-mail)
-- 5. Endurece get_overdue_loans/get_upcoming_due_loans (papéis autorizados)
-- 6. Remove RPCs legadas inseguras/não usadas:
--    create_organization_onboarding (autopromoção a admin) e create_reservation
-- 7. Remove EXECUTE de PUBLIC/anon de todas as funções SECURITY DEFINER em public,
--    exceto as duas usadas por telas públicas (resolve_organization_by_domain e
--    get_public_schedule_showcase).
-- ============================================================================

-- 0. Garante o valor super_admin no enum user_role.
--    A migração 20250811160321 recriou o enum sem ele e nenhuma migração
--    posterior o adicionou de volta, embora policies e a UI o usem.
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'super_admin';

-- ----------------------------------------------------------------------------
-- 1. remove execute_sql (qualquer overload existente em public)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_fn record;
BEGIN
  FOR v_fn IN
    SELECT n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'execute_sql'
  LOOP
    EXECUTE format(
      'REVOKE ALL ON FUNCTION %I.%I(%s) FROM PUBLIC, anon, authenticated',
      v_fn.nspname, v_fn.proname, v_fn.args
    );
    EXECUTE format('DROP FUNCTION %I.%I(%s)', v_fn.nspname, v_fn.proname, v_fn.args);
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 2. get_all_users: exige admin/super_admin e restaura o contrato esperado
--    pela UI (name, last_sign_in_at) e exclui perfis soft-deleted.
--    DROP antes do CREATE porque o tipo de retorno divergiu entre migrações
--    (4 colunas em 20260225000002 x 5 colunas em 20251212000002).
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.get_all_users();

CREATE OR REPLACE FUNCTION public.get_all_users()
RETURNS TABLE (
  id uuid,
  email text,
  name text,
  role text,
  last_sign_in_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_role text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required';
  END IF;

  SELECT p.role::text
    INTO v_caller_role
  FROM public.profiles p
  WHERE p.id = auth.uid();

  IF v_caller_role IS NULL OR v_caller_role NOT IN ('admin', 'super_admin') THEN
    RAISE EXCEPTION 'Unauthorized: Only admins or super_admins can access this function';
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    COALESCE(au.email::text, p.email::text) AS email,
    p.name::text AS name,
    p.role::text AS role,
    au.last_sign_in_at
  FROM public.profiles p
  LEFT JOIN auth.users au ON au.id = p.id
  WHERE p.deleted_at IS NULL
    AND (au.id IS NULL OR au.deleted_at IS NULL)
  ORDER BY au.last_sign_in_at DESC NULLS LAST;
END;
$$;

REVOKE ALL ON FUNCTION public.get_all_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_all_users() TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. loan_history com security_invoker = true (a 20260225000004 removeu a
--    opção adicionada em 20260225000001, fazendo a view rodar como owner e
--    ignorar a RLS de loans/returns/chromebooks/profiles).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.loan_history
WITH (security_invoker = true)
AS
 SELECT l.id,
    l.student_name,
    l.student_ra,
    l.student_email,
    l.purpose,
    l.user_type,
    l.loan_type,
    l.loan_date,
    l.expected_return_date,
    l.reservation_id,
    c.chromebook_id,
    c.model AS chromebook_model,
    ( SELECT profiles.email
           FROM profiles
          WHERE profiles.id = l.created_by) AS created_by_email,
    r.return_date,
    r.returned_by_name,
    r.returned_by_email,
    r.returned_by_type,
    r.notes AS return_notes,
    ( SELECT profiles.email
           FROM profiles
          WHERE profiles.id = r.created_by) AS return_registered_by_email,
        CASE
            WHEN r.id IS NOT NULL THEN 'devolvido'::text
            WHEN l.expected_return_date < now() THEN 'atrasado'::text
            ELSE 'ativo'::text
        END AS status
   FROM loans l
     JOIN chromebooks c ON l.chromebook_id = c.id
     LEFT JOIN returns r ON l.id = r.loan_id
  ORDER BY l.loan_date DESC;

REVOKE ALL ON public.loan_history FROM PUBLIC, anon;
GRANT SELECT ON public.loan_history TO authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT SELECT ON public.loan_history TO service_role;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 4. get_overdue_loans / get_upcoming_due_loans: restringe a papéis que já
--    podem ler empréstimos pela RLS (admin, super_admin, professor, manutencao).
--    DROP antes do CREATE para evitar conflito caso o tipo de retorno no banco
--    vivo tenha divergido das migrações.
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.get_overdue_loans();
DROP FUNCTION IF EXISTS public.get_upcoming_due_loans();

CREATE OR REPLACE FUNCTION public.get_overdue_loans()
RETURNS TABLE (
  loan_id uuid,
  chromebook_id text,
  student_name text,
  student_email text,
  loan_date timestamp with time zone,
  expected_return_date timestamp with time zone,
  days_overdue integer
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    l.id AS loan_id,
    c.chromebook_id,
    l.student_name,
    l.student_email,
    l.loan_date,
    l.expected_return_date,
    EXTRACT(days FROM (now() - l.expected_return_date))::integer AS days_overdue
  FROM public.loans l
  JOIN public.chromebooks c ON l.chromebook_id = c.id
  WHERE EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role::text IN ('admin', 'super_admin', 'professor', 'manutencao')
    )
    AND l.expected_return_date IS NOT NULL
    AND l.expected_return_date < now()
    AND NOT EXISTS (
      SELECT 1 FROM public.returns r WHERE r.loan_id = l.id
    );
$$;

CREATE OR REPLACE FUNCTION public.get_upcoming_due_loans()
RETURNS TABLE (
  loan_id uuid,
  chromebook_id text,
  student_name text,
  student_email text,
  loan_date timestamp with time zone,
  expected_return_date timestamp with time zone,
  days_until_due integer
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    l.id AS loan_id,
    c.chromebook_id,
    l.student_name,
    l.student_email,
    l.loan_date,
    l.expected_return_date,
    EXTRACT(days FROM (l.expected_return_date - now()))::integer AS days_until_due
  FROM public.loans l
  JOIN public.chromebooks c ON l.chromebook_id = c.id
  WHERE EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role::text IN ('admin', 'super_admin', 'professor', 'manutencao')
    )
    AND l.expected_return_date IS NOT NULL
    AND l.expected_return_date > now()
    AND l.expected_return_date <= (now() + INTERVAL '3 days')
    AND NOT EXISTS (
      SELECT 1 FROM public.returns r WHERE r.loan_id = l.id
    );
$$;

REVOKE ALL ON FUNCTION public.get_overdue_loans() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_overdue_loans() TO authenticated;

REVOKE ALL ON FUNCTION public.get_upcoming_due_loans() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_upcoming_due_loans() TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. create_student / create_teacher / create_staff
--    Antes: qualquer pessoa (inclusive anônima) conseguia chamar as RPCs e
--    inserir registros com privilégios de definer.
--    Agora: exige usuário autenticado; admins/super_admins cadastram qualquer
--    e-mail permitido; os demais só podem criar o próprio registro (fluxo de
--    auto-sincronização no primeiro login, em userSync.ts).
--    DROP antes do CREATE para evitar conflito de tipo de retorno com o banco vivo.
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.create_student(TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.create_teacher(TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.create_staff(TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.create_student(
  p_nome_completo TEXT,
  p_ra TEXT,
  p_email TEXT,
  p_turma TEXT
)
RETURNS TABLE (
  id UUID,
  nome_completo TEXT,
  ra TEXT,
  email TEXT,
  turma TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_caller_role TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required';
  END IF;

  SELECT p.role::text INTO v_caller_role
  FROM public.profiles p
  WHERE p.id = auth.uid();

  IF v_caller_role IS NULL OR v_caller_role NOT IN ('admin', 'super_admin') THEN
    RAISE EXCEPTION 'Acesso negado: apenas administradores podem cadastrar alunos.';
  END IF;

  -- Validação: Email deve terminar com @sj.g12.br
  IF p_email NOT LIKE '%@sj.g12.br' THEN
    RAISE EXCEPTION 'Email de aluno deve terminar com @sj.g12.br';
  END IF;

  -- Validação: Nome completo não pode estar vazio
  IF p_nome_completo IS NULL OR TRIM(p_nome_completo) = '' THEN
    RAISE EXCEPTION 'Nome completo é obrigatório';
  END IF;

  -- Validação: RA não pode estar vazio
  IF p_ra IS NULL OR TRIM(p_ra) = '' THEN
    RAISE EXCEPTION 'RA é obrigatório';
  END IF;

  -- Validação: Email não pode estar vazio
  IF p_email IS NULL OR TRIM(p_email) = '' THEN
    RAISE EXCEPTION 'Email é obrigatório';
  END IF;

  -- Validação: Turma não pode estar vazia
  IF p_turma IS NULL OR TRIM(p_turma) = '' THEN
    RAISE EXCEPTION 'Turma é obrigatória';
  END IF;

  -- Verificar se o RA já existe
  IF EXISTS (SELECT 1 FROM public.alunos WHERE public.alunos.ra = TRIM(p_ra)) THEN
    RAISE EXCEPTION 'RA ou E-mail informado já está em uso';
  END IF;

  -- Verificar se o email já existe
  IF EXISTS (SELECT 1 FROM public.alunos WHERE public.alunos.email = TRIM(LOWER(p_email))) THEN
    RAISE EXCEPTION 'RA ou E-mail informado já está em uso';
  END IF;

  -- Inserir aluno
  RETURN QUERY
  INSERT INTO public.alunos (nome_completo, ra, email, turma)
  VALUES (
    TRIM(p_nome_completo),
    TRIM(p_ra),
    TRIM(LOWER(p_email)),
    TRIM(p_turma)
  )
  RETURNING
    public.alunos.id,
    public.alunos.nome_completo,
    public.alunos.ra,
    public.alunos.email,
    public.alunos.turma,
    public.alunos.created_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_teacher(
  p_nome_completo TEXT,
  p_email TEXT,
  p_materia TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  nome_completo TEXT,
  email TEXT,
  materia TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_caller_role TEXT;
  v_caller_email TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required';
  END IF;

  SELECT p.role::text, LOWER(p.email)
    INTO v_caller_role, v_caller_email
  FROM public.profiles p
  WHERE p.id = auth.uid();

  IF v_caller_role IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: profile not found';
  END IF;

  IF v_caller_role NOT IN ('admin', 'super_admin')
     AND LOWER(TRIM(p_email)) IS DISTINCT FROM v_caller_email THEN
    RAISE EXCEPTION 'Acesso negado: apenas administradores podem cadastrar professores.';
  END IF;

  -- Validação: Email deve terminar com @sj.pro.br
  IF p_email NOT LIKE '%@sj.pro.br' THEN
    RAISE EXCEPTION 'Email de professor deve terminar com @sj.pro.br';
  END IF;

  -- Validação: Nome completo não pode estar vazio
  IF p_nome_completo IS NULL OR TRIM(p_nome_completo) = '' THEN
    RAISE EXCEPTION 'Nome completo é obrigatório';
  END IF;

  -- Validação: Email não pode estar vazio
  IF p_email IS NULL OR TRIM(p_email) = '' THEN
    RAISE EXCEPTION 'Email é obrigatório';
  END IF;

  -- Verificar se o email já existe
  IF EXISTS (SELECT 1 FROM public.professores WHERE public.professores.email = TRIM(LOWER(p_email))) THEN
    RAISE EXCEPTION 'O e-mail informado já está em uso';
  END IF;

  -- Inserir professor COM o campo materia
  RETURN QUERY
  INSERT INTO public.professores (nome_completo, email, materia)
  VALUES (
    TRIM(p_nome_completo),
    TRIM(LOWER(p_email)),
    CASE WHEN p_materia IS NOT NULL AND TRIM(p_materia) != ''
         THEN TRIM(p_materia)
         ELSE NULL
    END
  )
  RETURNING
    public.professores.id,
    public.professores.nome_completo,
    public.professores.email,
    public.professores.materia,
    public.professores.created_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_staff(
  p_nome_completo TEXT,
  p_email TEXT
)
RETURNS TABLE (
  id UUID,
  nome_completo TEXT,
  email TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_caller_role TEXT;
  v_caller_email TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required';
  END IF;

  SELECT p.role::text, LOWER(p.email)
    INTO v_caller_role, v_caller_email
  FROM public.profiles p
  WHERE p.id = auth.uid();

  IF v_caller_role IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: profile not found';
  END IF;

  IF v_caller_role NOT IN ('admin', 'super_admin')
     AND LOWER(TRIM(p_email)) IS DISTINCT FROM v_caller_email THEN
    RAISE EXCEPTION 'Acesso negado: apenas administradores podem cadastrar funcionários.';
  END IF;

  -- Validação: Email deve terminar com @colegiosaojudas.com.br
  IF p_email NOT LIKE '%@colegiosaojudas.com.br' THEN
    RAISE EXCEPTION 'Email de funcionário deve terminar com @colegiosaojudas.com.br';
  END IF;

  -- Validação: Nome completo não pode estar vazio
  IF p_nome_completo IS NULL OR TRIM(p_nome_completo) = '' THEN
    RAISE EXCEPTION 'Nome completo é obrigatório';
  END IF;

  -- Validação: Email não pode estar vazio
  IF p_email IS NULL OR TRIM(p_email) = '' THEN
    RAISE EXCEPTION 'Email é obrigatório';
  END IF;

  -- Verificar se o email já existe
  IF EXISTS (SELECT 1 FROM public.funcionarios WHERE public.funcionarios.email = TRIM(LOWER(p_email))) THEN
    RAISE EXCEPTION 'O e-mail informado já está em uso';
  END IF;

  -- Inserir funcionário
  RETURN QUERY
  INSERT INTO public.funcionarios (nome_completo, email)
  VALUES (
    TRIM(p_nome_completo),
    TRIM(LOWER(p_email))
  )
  RETURNING
    public.funcionarios.id,
    public.funcionarios.nome_completo,
    public.funcionarios.email,
    public.funcionarios.created_at;
END;
$$;

REVOKE ALL ON FUNCTION public.create_student(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_student(TEXT, TEXT, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.create_teacher(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_teacher(TEXT, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.create_staff(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_staff(TEXT, TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 6. Remove RPCs legadas inseguras e não utilizadas pelo frontend:
--    - create_organization_onboarding: qualquer autenticado podia criar uma
--      organização e se autopromover a admin (bloqueado apenas pelo trigger
--      protect_profile_role; a função é contraditória e não é chamada em lugar
--      nenhum). O painel SaaS usa insert direto com policy de super_admin.
--    - create_reservation: versão antiga quebrada (coluna subject inexistente,
--      aceitava p_created_by/p_professor_id arbitrários); o app insere direto
--      em reservations via reservationService.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_fn record;
BEGIN
  FOR v_fn IN
    SELECT n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('create_organization_onboarding', 'create_reservation')
  LOOP
    EXECUTE format(
      'REVOKE ALL ON FUNCTION %I.%I(%s) FROM PUBLIC, anon, authenticated',
      v_fn.nspname, v_fn.proname, v_fn.args
    );
    EXECUTE format('DROP FUNCTION %I.%I(%s)', v_fn.nspname, v_fn.proname, v_fn.args);
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 7. Endurecimento geral: nada de EXECUTE para anon/PUBLIC em funções
--    SECURITY DEFINER do schema public, exceto as chamadas por telas públicas:
--      - resolve_organization_by_domain (branding no login)
--      - get_public_schedule_showcase (vitrine pública de agendamento)
--    Usuários autenticados e service_role continuam podendo executar; cada
--    função sensível tem sua própria verificação de papel.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_fn record;
  v_has_service_role boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role')
    INTO v_has_service_role;

  FOR v_fn IN
    SELECT n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind = 'f'
      AND p.prosecdef = true
      AND p.proname NOT IN ('resolve_organization_by_domain', 'get_public_schedule_showcase')
  LOOP
    BEGIN
      EXECUTE format(
        'REVOKE EXECUTE ON FUNCTION %I.%I(%s) FROM PUBLIC, anon',
        v_fn.nspname, v_fn.proname, v_fn.args
      );
      EXECUTE format(
        'GRANT EXECUTE ON FUNCTION %I.%I(%s) TO authenticated',
        v_fn.nspname, v_fn.proname, v_fn.args
      );
      IF v_has_service_role THEN
        EXECUTE format(
          'GRANT EXECUTE ON FUNCTION %I.%I(%s) TO service_role',
          v_fn.nspname, v_fn.proname, v_fn.args
        );
      END IF;
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'Sem permissão para ajustar privilégios de %.%(%) — função pode ser de outro owner',
        v_fn.nspname, v_fn.proname, v_fn.args;
    END;
  END LOOP;
END $$;
