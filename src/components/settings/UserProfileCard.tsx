import logger from '@/utils/logger';
import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useProfileRole } from '@/hooks/use-profile-role';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { validatePassword } from '@/utils/passwordValidation';
import {
  User,
  Shield,
  KeyRound,
  Save,
  Loader2,
  CheckCircle2,
  Eye,
  EyeOff,
  Clock,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function UserProfileCard() {
  const { user } = useAuth();
  const { role } = useProfileRole();

  // Profile data states
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);

  // Password update states
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  // Fetch current profile details
  useEffect(() => {
    async function loadProfile() {
      if (!user?.id) return;
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('first_name, last_name, name')
          .eq('id', user.id)
          .maybeSingle();

        if (error) throw error;
        if (data) {
          setFirstName(data.first_name || '');
          setLastName(data.last_name || '');
        }
      } catch (err: any) {
        logger.error('Erro ao carregar perfil:', err);
      } finally {
        setIsLoadingProfile(false);
      }
    }
    loadProfile();
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;

    setIsSavingProfile(true);
    try {
      const trimmedFirst = firstName.trim();
      const trimmedLast = lastName.trim();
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

      toast({
        title: 'Perfil Atualizado',
        description: 'Seus dados foram atualizados com sucesso.',
        variant: 'success',
      });
    } catch (err: any) {
      toast({
        title: 'Erro ao atualizar perfil',
        description: err.message || 'Ocorreu um erro ao salvar.',
        variant: 'destructive',
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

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

    const validation = validatePassword(newPassword);
    if (!validation.isValid) {
      toast({
        title: 'Senha fraca',
        description: 'A senha deve ter no mínimo 8 caracteres, incluindo maiúscula, minúscula, número e caractere especial.',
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
      toast({
        title: 'Erro ao alterar senha',
        description: err.message || 'Não foi possível atualizar a senha.',
        variant: 'destructive',
      });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const passwordVal = validatePassword(newPassword);

  const getRoleLabel = () => {
    switch (role) {
      case 'super_admin':
        return { label: 'Super Administrador', color: 'bg-purple-600 text-white' };
      case 'admin':
        return { label: 'Administrador', color: 'bg-blue-600 text-white' };
      case 'professor':
        return { label: 'Professor', color: 'bg-emerald-600 text-white' };
      case 'manutencao':
        return { label: 'Manutenção / TI', color: 'bg-amber-500 text-black' };
      default:
        return { label: 'Operador / Funcionário', color: 'bg-zinc-800 text-white' };
    }
  };

  const roleInfo = getRoleLabel();
  const initials = (firstName && lastName)
    ? `${firstName[0]}${lastName[0]}`.toUpperCase()
    : user?.email ? user.email.slice(0, 2).toUpperCase() : 'US';

  return (
    <div className="space-y-4">
      {/* 1. Header do Perfil com Avatar e Badge */}
      <section className="rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-14 w-14 rounded-full bg-light-primary/10 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary flex items-center justify-center font-bold text-xl shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg sm:text-xl font-bold tracking-tight text-foreground truncate">
                  {[firstName, lastName].filter(Boolean).join(' ') || user?.email?.split('@')[0] || 'Usuário'}
                </h3>
                <span className={cn("inline-flex items-center gap-1 rounded-full text-[11px] font-semibold px-2.5 py-0.5", roleInfo.color)}>
                  <Shield className="h-3 w-3" />
                  {roleInfo.label}
                </span>
              </div>
              <p className="text-xs sm:text-sm opacity-65 truncate mt-0.5">{user?.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs opacity-70 rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container/50 px-3 py-2 shrink-0">
            <Clock className="h-3.5 w-3.5 text-light-primary dark:text-dark-primary" />
            <span>Último acesso: {user?.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString('pt-BR') : 'Hoje'}</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 2. Formulário de Informações Pessoais */}
        <section className="rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 pb-3 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60 mb-4">
              <div className="w-9 h-9 rounded-xl bg-light-primary/10 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary flex items-center justify-center shrink-0">
                <User className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold tracking-tight">Dados cadastrais</h4>
                <p className="text-xs opacity-65">Atualize seu nome de exibição no Zelote</p>
              </div>
            </div>

            {isLoadingProfile ? (
              <div className="flex items-center justify-center p-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : (
              <form id="profile-form" onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="user-first-name" className="text-xs font-semibold">
                      Nome
                    </Label>
                    <Input
                      id="user-first-name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Ex: Carlos"
                      className="h-10 rounded-xl bg-background text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="user-last-name" className="text-xs font-semibold">
                      Sobrenome
                    </Label>
                    <Input
                      id="user-last-name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Ex: Silva"
                      className="h-10 rounded-xl bg-background text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="user-email-readonly" className="text-xs font-semibold">
                    E-mail institucional
                  </Label>
                  <Input
                    id="user-email-readonly"
                    value={user?.email || ''}
                    disabled
                    readOnly
                    className="h-10 rounded-xl bg-muted/60 opacity-75 cursor-not-allowed text-sm"
                  />
                  <p className="text-[11px] opacity-60">
                    Gerenciado pela instituição; não pode ser alterado diretamente.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Nível de acesso
                  </Label>
                  <div className="px-3 py-2.5 rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container/50 text-xs font-semibold flex items-center gap-2">
                    <Shield className="h-4 w-4 text-light-primary dark:text-dark-primary" />
                    <span>{roleInfo.label}</span>
                  </div>
                </div>
              </form>
            )}
          </div>

          <div className="pt-4 mt-5 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60">
            <Button
              type="submit"
              form="profile-form"
              disabled={isSavingProfile || isLoadingProfile}
              className="w-full h-10 rounded-xl text-sm font-semibold"
            >
              {isSavingProfile ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" /> Salvando dados...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" /> Salvar alterações
                </>
              )}
            </Button>
          </div>
        </section>

        {/* 3. Formulário de Troca de Senha */}
        <section className="rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 pb-3 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60 mb-4">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <KeyRound className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold tracking-tight">Segurança e senha</h4>
                <p className="text-xs opacity-65">Defina uma nova senha de acesso</p>
              </div>
            </div>

            {passwordSuccess && (
              <div className="p-3 mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold text-xs flex items-center gap-2 animate-in fade-in">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Senha atualizada com sucesso!
              </div>
            )}

            <form id="password-form" onSubmit={handleUpdatePassword} className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="new-password" className="text-xs font-semibold">
                    Nova senha
                  </Label>
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-xs font-medium opacity-70 hover:opacity-100 flex items-center gap-1"
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {showPassword ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
                <Input
                  id="new-password"
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres com símbolos"
                  className="h-10 rounded-xl bg-background text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-new-password" className="text-xs font-semibold">
                  Confirmar nova senha
                </Label>
                <Input
                  id="confirm-new-password"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a nova senha"
                  className="h-10 rounded-xl bg-background text-sm"
                />
              </div>

              {/* Indicadores de Requisitos da Senha */}
              {newPassword.length > 0 && (
                <div className="p-3 rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container/50 space-y-1.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span className={cn("h-2 w-2 rounded-full", passwordVal.hasMinLength ? "bg-emerald-500" : "bg-red-500")} />
                    <span className={passwordVal.hasMinLength ? "text-emerald-700 dark:text-emerald-400 font-medium" : "opacity-65"}>
                      Mínimo de 8 caracteres
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn("h-2 w-2 rounded-full", passwordVal.hasUpperCase && passwordVal.hasLowerCase ? "bg-emerald-500" : "bg-red-500")} />
                    <span className={passwordVal.hasUpperCase && passwordVal.hasLowerCase ? "text-emerald-700 dark:text-emerald-400 font-medium" : "opacity-65"}>
                      Letras maiúsculas e minúsculas
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn("h-2 w-2 rounded-full", passwordVal.hasNumber ? "bg-emerald-500" : "bg-red-500")} />
                    <span className={passwordVal.hasNumber ? "text-emerald-700 dark:text-emerald-400 font-medium" : "opacity-65"}>
                      Pelo menos um número
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn("h-2 w-2 rounded-full", passwordVal.hasSpecialChar ? "bg-emerald-500" : "bg-red-500")} />
                    <span className={passwordVal.hasSpecialChar ? "text-emerald-700 dark:text-emerald-400 font-medium" : "opacity-65"}>
                      Caractere especial (!@#$%...)
                    </span>
                  </div>
                </div>
              )}
            </form>
          </div>

          <div className="pt-4 mt-5 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60">
            <Button
              type="submit"
              form="password-form"
              variant="secondary"
              disabled={isUpdatingPassword || !newPassword || !passwordVal.isValid}
              className="w-full h-10 rounded-xl text-sm font-semibold"
            >
              {isUpdatingPassword ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" /> Atualizando senha...
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4 mr-2" /> Alterar minha senha
                </>
              )}
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
