import logger from '@/utils/logger';
import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useProfileRole } from '@/hooks/use-profile-role';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/hooks/use-toast';
import { validatePassword } from '@/utils/passwordValidation';
import {
  Shield,
  KeyRound,
  Save,
  Loader2,
  Check,
  X,
  CheckCircle2,
  Eye,
  EyeOff,
  Clock,
  Mail,
  AlertCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type RoleBadgeInfo = {
  label: string;
  className: string;
};

const getRoleInfo = (role: string | null | undefined): RoleBadgeInfo => {
  switch (role) {
    case 'super_admin':
      return {
        label: 'Super Administrador',
        className: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/25',
      };
    case 'admin':
      return {
        label: 'Administrador',
        className: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25',
      };
    case 'professor':
    case 'teacher':
      return {
        label: 'Professor',
        className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
      };
    case 'manutencao':
      return {
        label: 'Manutenção / TI',
        className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25',
      };
    default:
      return {
        label: 'Operador / Funcionário',
        className: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/25',
      };
  }
};

const getStrengthBarColor = (score: number) => {
  if (score === 0) return 'bg-border';
  if (score <= 1) return 'bg-destructive';
  if (score <= 2) return 'bg-orange-500';
  if (score <= 3) return 'bg-amber-500';
  if (score === 4) return 'bg-yellow-400';
  return 'bg-emerald-500';
};

const getStrengthText = (score: number) => {
  if (score === 0) return 'Digite uma senha';
  if (score <= 2) return 'Senha fraca';
  if (score <= 3) return 'Senha média';
  if (score === 4) return 'Senha forte';
  return 'Senha muito forte';
};

const PROVIDER_LABELS: Record<string, { label: string; icon: 'google' | 'email' }> = {
  google: { label: 'Google', icon: 'google' },
  email: { label: 'E-mail e senha', icon: 'email' },
};

export function UserProfileCard() {
  const { user } = useAuth();
  const { role } = useProfileRole();

  // Estado persistido vs. rascunho para permitir Cancelar / detectar alterações
  const [savedFirstName, setSavedFirstName] = useState('');
  const [savedLastName, setSavedLastName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSavedAt, setProfileSavedAt] = useState<string | null>(null);

  // Estado de senha
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      if (!user?.id) {
        setIsLoadingProfile(false);
        return;
      }
      setLoadError(null);
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('first_name, last_name, name, updated_at')
          .eq('id', user.id)
          .maybeSingle();

        if (error) throw error;
        if (active && data) {
          const fn = data.first_name || '';
          const ln = data.last_name || '';
          setSavedFirstName(fn);
          setSavedLastName(ln);
          setFirstName(fn);
          setLastName(ln);
          if ('updated_at' in data && data.updated_at) {
            setProfileSavedAt(String(data.updated_at));
          }
        }
      } catch (err: any) {
        logger.error('Erro ao carregar perfil:', err);
        if (active) {
          setLoadError('Não foi possível carregar seus dados do perfil.');
        }
      } finally {
        if (active) setIsLoadingProfile(false);
      }
    }
    loadProfile();
    return () => {
      active = false;
    };
  }, [user?.id]);

  const isDirty = firstName.trim() !== savedFirstName.trim() || lastName.trim() !== savedLastName.trim();

  const handleCancelProfile = () => {
    setFirstName(savedFirstName);
    setLastName(savedLastName);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !isDirty) return;

    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();

    if (!trimmedFirst && !trimmedLast) {
      toast({
        title: 'Nome inválido',
        description: 'Informe ao menos o primeiro nome ou sobrenome.',
        variant: 'destructive',
      });
      return;
    }

    setIsSavingProfile(true);
    try {
      const fullName = [trimmedFirst, trimmedLast].filter(Boolean).join(' ');

      const { error } = await supabase
        .from('profiles')
        .update({
          first_name: trimmedFirst || null,
          last_name: trimmedLast || null,
          name: fullName || null,
        })
        .eq('id', user.id);

      if (error) throw error;

      setSavedFirstName(trimmedFirst);
      setSavedLastName(trimmedLast);
      setFirstName(trimmedFirst);
      setLastName(trimmedLast);
      setProfileSavedAt(new Date().toISOString());

      toast({
        title: 'Perfil atualizado',
        description: 'Seus dados foram salvos com sucesso.',
        variant: 'success',
      });
    } catch (err: any) {
      logger.error('Erro ao atualizar perfil:', err);
      toast({
        title: 'Erro ao atualizar perfil',
        description: err.message || 'Ocorreu um erro ao salvar.',
        variant: 'destructive',
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const passwordVal = useMemo(() => validatePassword(newPassword), [newPassword]);
  const passwordRequirements = useMemo(
    () => [
      { met: passwordVal.hasMinLength, text: 'Mínimo de 8 caracteres' },
      { met: passwordVal.hasUpperCase, text: 'Pelo menos 1 letra maiúscula' },
      { met: passwordVal.hasLowerCase, text: 'Pelo menos 1 letra minúscula' },
      { met: passwordVal.hasNumber, text: 'Pelo menos 1 número' },
      { met: passwordVal.hasSpecialChar, text: 'Pelo menos 1 caractere especial (!@#$%...)' },
    ],
    [passwordVal]
  );
  const strengthScore = useMemo(
    () => passwordRequirements.filter((req) => req.met).length,
    [passwordRequirements]
  );
  const passwordsMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword) return;

    if (newPassword !== confirmPassword) {
      toast({
        title: 'Senhas não coincidem',
        description: 'A nova senha e a confirmação devem ser idênticas.',
        variant: 'destructive',
      });
      return;
    }

    if (!passwordVal.isValid) {
      toast({
        title: 'Senha fraca',
        description: 'Atenda a todos os requisitos de segurança antes de salvar.',
        variant: 'destructive',
      });
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;

      setPasswordSuccess(true);
      setNewPassword('');
      setConfirmPassword('');
      toast({
        title: 'Senha alterada com sucesso',
        description: 'Sua nova senha de acesso já está em vigor.',
        variant: 'success',
      });
      setTimeout(() => setPasswordSuccess(false), 5000);
    } catch (err: any) {
      logger.error('Erro ao alterar senha:', err);
      toast({
        title: 'Erro ao alterar senha',
        description: err.message || 'Não foi possível atualizar a senha.',
        variant: 'destructive',
      });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const roleInfo = getRoleInfo(role);
  const displayName =
    [firstName, lastName].filter(Boolean).join(' ') ||
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'Usuário';

  const initials =
    firstName && lastName
      ? `${firstName[0]}${lastName[0]}`.toUpperCase()
      : displayName.slice(0, 2).toUpperCase();

  const lastAccessLabel = user?.last_sign_in_at
    ? new Date(user.last_sign_in_at).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  // Provedores reais vinculados à conta no Supabase Auth
  const connectedProviders = useMemo(() => {
    const raw = new Set<string>();
    const metaProviders = user?.app_metadata?.providers;
    if (Array.isArray(metaProviders)) {
      metaProviders.forEach((p) => {
        if (typeof p === 'string' && p.trim()) raw.add(p.toLowerCase());
      });
    }
    if (typeof user?.app_metadata?.provider === 'string' && user.app_metadata.provider.trim()) {
      raw.add(user.app_metadata.provider.toLowerCase());
    }
    if (Array.isArray(user?.identities)) {
      user.identities.forEach((id) => {
        if (id?.provider) raw.add(id.provider.toLowerCase());
      });
    }
    if (raw.size === 0 && user?.email) {
      raw.add('email');
    }
    return Array.from(raw);
  }, [user]);

  return (
    <div className="space-y-6">
      {/* 1. Informações pessoais — adaptado de 21st.dev Edit Profile Form (ID 26134) */}
      <section className="rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low overflow-hidden">
        <div className="px-5 py-4 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold tracking-tight">Editar perfil</h3>
            <p className="text-xs opacity-65 mt-0.5">
              Atualize seu nome de exibição e confira suas informações institucionais.
            </p>
          </div>
          {isDirty && (
            <span className="inline-flex items-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2.5 py-0.5 text-[11px] font-semibold shrink-0">
              Alterações não salvas
            </span>
          )}
        </div>

        <div className="p-5">
          {loadError && (
            <div className="mb-4 p-3 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive text-xs font-medium flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{loadError}</span>
            </div>
          )}

          {isLoadingProfile ? (
            <div className="flex items-center justify-center py-10 gap-2 text-xs opacity-65">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span>Carregando perfil…</span>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-6">
              {/* Coluna esquerda: Formulário */}
              <form
                id="profile-form"
                onSubmit={handleSaveProfile}
                className="flex-1 min-w-0 sm:pe-6 sm:border-e border-light-outline-variant/40 dark:border-dark-outline-variant/60 space-y-4 sm:order-first order-last"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="user-first-name" className="text-xs font-medium opacity-80">
                      Nome
                    </Label>
                    <Input
                      id="user-first-name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Ex: Carlos"
                      className="h-10 rounded-xl border-light-outline-variant/60 dark:border-dark-outline-variant bg-background text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="user-last-name" className="text-xs font-medium opacity-80">
                      Sobrenome
                    </Label>
                    <Input
                      id="user-last-name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Ex: Silva"
                      className="h-10 rounded-xl border-light-outline-variant/60 dark:border-dark-outline-variant bg-background text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="user-email-readonly" className="text-xs font-medium opacity-80">
                    E-mail institucional
                  </Label>
                  <div className="relative">
                    <Input
                      id="user-email-readonly"
                      value={user?.email || ''}
                      disabled
                      readOnly
                      className="h-10 rounded-xl border-light-outline-variant/50 dark:border-dark-outline-variant bg-muted/60 pr-9 opacity-80 cursor-not-allowed text-sm"
                    />
                    <Mail className="h-4 w-4 opacity-45 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                  <p className="text-[11px] opacity-60">
                    Gerenciado pela instituição; não pode ser alterado por aqui.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium opacity-80">
                    Função / Nível de acesso
                  </Label>
                  <div className="h-10 px-3 rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container/50 text-xs font-semibold flex items-center gap-2">
                    <Shield className="h-4 w-4 text-light-primary dark:text-dark-primary shrink-0" />
                    <span className="truncate">{roleInfo.label}</span>
                    <span className="ms-auto text-[10px] font-medium opacity-55 shrink-0">
                      Somente leitura
                    </span>
                  </div>
                </div>
              </form>

              {/* Coluna direita: Prévia do Avatar (ref. 26134) */}
              <div className="sm:w-52 shrink-0 flex flex-col items-center justify-center text-center gap-3 py-2">
                <div className="w-full text-start sm:text-center space-y-0.5 sm:mb-1">
                  <p className="text-xs font-semibold">Identidade</p>
                  <p className="text-[11px] opacity-60">
                    Como seu perfil aparece no Zelote
                  </p>
                </div>
                <div className="h-24 w-24 rounded-full bg-light-primary/10 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary flex items-center justify-center font-bold text-3xl ring-1 ring-light-primary/20 dark:ring-dark-primary/30 select-none">
                  {initials}
                </div>
                <div className="space-y-1.5 min-w-0 w-full">
                  <p className="text-sm font-semibold truncate">{displayName}</p>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                      roleInfo.className
                    )}
                  >
                    <Shield className="h-3 w-3" />
                    {roleInfo.label}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* CardFooter (ref. 26134) */}
        <div className="px-5 py-3.5 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60 bg-light-surface-container-low/30 dark:bg-dark-surface-container/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-xs opacity-65">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>
              {profileSavedAt
                ? `Atualizado em ${new Date(profileSavedAt).toLocaleDateString('pt-BR')}`
                : lastAccessLabel
                  ? `Último acesso: ${lastAccessLabel}`
                  : 'Sessão ativa'}
            </span>
          </div>
          <div className="flex items-center gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCancelProfile}
              disabled={!isDirty || isSavingProfile || isLoadingProfile}
              className="h-9 px-3.5 rounded-xl text-xs font-semibold flex-1 sm:flex-none"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="profile-form"
              size="sm"
              disabled={!isDirty || isSavingProfile || isLoadingProfile}
              className="h-9 px-4 rounded-xl text-xs font-semibold flex-1 sm:flex-none"
            >
              {isSavingProfile ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> Salvando…
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5 mr-1.5" /> Salvar alterações
                </>
              )}
            </Button>
          </div>
        </div>
      </section>

      <Separator />

      {/* 2. Segurança e senha — adaptado de 21st.dev Account Settings (ID 46773) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        <div className="space-y-1">
          <h3 className="text-base font-semibold tracking-tight">Segurança e senha</h3>
          <p className="text-xs opacity-65 leading-relaxed">
            Defina uma senha forte para proteger seu acesso ao Zelote. A alteração vale imediatamente na próxima entrada.
          </p>
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-5">
          {passwordSuccess && (
            <div className="p-3 mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold text-xs flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Senha atualizada com sucesso!
            </div>
          )}

          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-password" className="text-xs font-medium opacity-80">
                Nova senha
              </Label>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Digite a nova senha"
                  autoComplete="new-password"
                  className="h-10 rounded-xl bg-background pr-10 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md opacity-60 hover:opacity-100 transition-opacity"
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-new-password" className="text-xs font-medium opacity-80">
                Confirmar nova senha
              </Label>
              <div className="relative">
                <Input
                  id="confirm-new-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a nova senha"
                  autoComplete="new-password"
                  className={cn(
                    'h-10 rounded-xl bg-background pr-10 text-sm',
                    passwordsMismatch && 'border-destructive focus-visible:ring-destructive'
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Ocultar confirmação' : 'Mostrar confirmação'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md opacity-60 hover:opacity-100 transition-opacity"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {passwordsMismatch && (
                <p className="text-[11px] text-destructive font-medium flex items-center gap-1">
                  <AlertCircle className="h-3 w-3 shrink-0" />
                  As senhas digitadas não coincidem.
                </p>
              )}
            </div>

            {/* Barra de força de 5 segmentos (ref. 46773) */}
            <div className="space-y-2.5 pt-1">
              <div className="flex h-1.5 w-full gap-1" aria-hidden="true">
                {Array.from({ length: 5 }).map((_, index) => (
                  <span
                    key={index}
                    className={cn(
                      'h-full flex-1 rounded-full transition-all duration-300 ease-out',
                      index < strengthScore ? getStrengthBarColor(strengthScore) : 'bg-border'
                    )}
                  />
                ))}
              </div>
              <p className="text-xs font-medium">
                {getStrengthText(strengthScore)}
                <span className="opacity-60 font-normal"> — requisitos obrigatórios:</span>
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {passwordRequirements.map((req, index) => (
                  <li key={index} className="flex items-center gap-1.5 text-xs">
                    {req.met ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <X className="h-3.5 w-3.5 opacity-40 shrink-0" />
                    )}
                    <span
                      className={cn(
                        req.met
                          ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                          : 'opacity-65'
                      )}
                    >
                      {req.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-2 flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={isUpdatingPassword || !passwordVal.isValid || passwordsMismatch || !confirmPassword}
                className="h-9 px-4 rounded-xl text-xs font-semibold max-sm:w-full"
              >
                {isUpdatingPassword ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> Atualizando senha…
                  </>
                ) : (
                  <>
                    <KeyRound className="h-3.5 w-3.5 mr-1.5" /> Alterar senha
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>
      </section>

      <Separator />

      {/* 3. Acesso conectado (provedores reais do Supabase Auth — adaptado de ID 46773) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        <div className="space-y-1">
          <h3 className="text-base font-semibold tracking-tight">Contas conectadas</h3>
          <p className="text-xs opacity-65 leading-relaxed">
            Métodos de autenticação atualmente vinculados à sua conta no Zelote.
          </p>
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-5 space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {connectedProviders.map((providerKey) => {
              const meta = PROVIDER_LABELS[providerKey] || {
                label: providerKey.charAt(0).toUpperCase() + providerKey.slice(1),
                icon: 'email' as const,
              };
              return (
                <div
                  key={providerKey}
                  className="inline-flex h-9 items-center gap-2 rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container/50 px-3 text-xs font-semibold"
                >
                  {meta.icon === 'google' ? (
                    <span className="h-4 w-4 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300 flex items-center justify-center text-[10px] font-bold">
                      G
                    </span>
                  ) : (
                    <Mail className="h-3.5 w-3.5 opacity-70" />
                  )}
                  <span>{meta.label}</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" title="Ativo" />
                </div>
              );
            })}
          </div>
          <p className="text-[11px] opacity-60">
            Para alterar o provedor institucional de login, entre em contato com o administrador da escola.
          </p>
        </div>
      </section>

      {/* Barra flutuante de alterações não salvas (ref. 21st.dev Unsaved changes) */}
      {isDirty && !isLoadingProfile && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-md rounded-2xl border border-light-outline-variant/80 dark:border-dark-outline-variant bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md shadow-lg px-4 py-2.5 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-3 duration-200"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0 animate-pulse" aria-hidden="true" />
            <span className="text-xs font-semibold truncate">Alterações não salvas</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleCancelProfile}
              disabled={isSavingProfile}
              className="h-8 px-2.5 rounded-xl text-xs font-semibold"
            >
              Descartar
            </Button>
            <Button
              type="submit"
              form="profile-form"
              size="sm"
              disabled={isSavingProfile}
              className="h-8 px-3 rounded-xl text-xs font-semibold"
            >
              {isSavingProfile ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                'Salvar'
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
