// @ts-nocheck
import { useState, useEffect } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from '@/contexts/AuthContext';
import { toast } from "@/hooks/use-toast";
import { useProfileRole, type ProfileRole } from '@/hooks/use-profile-role'; // Importando useProfileRole

// Importando todos os componentes de UI necessários
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { MoreHorizontal, Loader2, Trash2, AlertTriangle, User, Edit3, Save, Search, Filter, Plus, Trash, Mail, UserCheck } from "lucide-react";
import { GlassCard } from '@/components/ui/GlassCard'; // Importando GlassCard
import { cn } from '@/lib/utils'; // Importando cn para classes condicionais
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'; // Adicionando importação do Dialog
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { User as AuthUser } from '@supabase/supabase-js'; // Importando o tipo User do Supabase

type UserProfile = {
  id: string;
  email: string;
  name: string | null;
  first_name: string | null;
  last_name: string | null;
  role: ProfileRole;
  last_sign_in_at: string | null;
};

// NOVO COMPONENTE: Diálogo de Edição de Perfil de Usuário (Auth)
interface ProfileEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: UserProfile | null;
  onSuccess: () => void;
  currentUser: AuthUser | null; // Adicionando o usuário logado
}

const ProfileEditDialog: React.FC<ProfileEditDialogProps> = ({ open, onOpenChange, user, onSuccess, currentUser }) => {
  const [name, setName] = useState(user?.name || '');
  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [role, setRole] = useState<ProfileRole>(user?.role || 'user');
  const [isSaving, setIsSaving] = useState(false);
  const { isAdmin, role: currentRole } = useProfileRole();

  useEffect(() => {
    if (user) {
      // Inicializa o estado com o valor atual do usuário
      setName(user.name || '');
      setFirstName(user.first_name || '');
      setLastName(user.last_name || '');
      setRole(user.role);
    }
  }, [user]);

  const handleSave = async () => {
    if (!user || !currentUser) return;
    setIsSaving(true);

    try {
      // 1. Atualizar o nome na tabela profiles
      const { error: nameError } = await supabase
        .from('profiles')
        .update({
          name: name.trim() || null,
          first_name: firstName.trim() || null,
          last_name: lastName.trim() || null
        })
        .eq('id', user.id);

      if (nameError) throw nameError;

      // 2. Atualizar a role (apenas se o usuário logado for admin/super_admin e não estiver editando a si mesmo)
      if (isAdmin && user.id !== currentUser.id) {
        // Super admin pode definir qualquer role, Admin só pode definir 'user' ou 'admin'
        const roleToSet = (currentRole === 'admin' && role === 'super_admin') ? 'admin' : role;

        const { error: roleError } = await supabase
          .from('profiles')
          .update({ role: roleToSet })
          .eq('id', user.id);

        if (roleError) throw roleError;
      }

      toast({ title: 'Perfil atualizado' });
      onSuccess();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: 'Erro ao salvar', description: e.message, variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  if (!user) return null;

  // Usando currentUser.id para comparação síncrona
  const canEditRole = isAdmin && user.id !== currentUser?.id;
  const canSetSuperAdmin = currentRole === 'super_admin';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px] rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-5 pb-4 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
          <DialogTitle className="flex items-center gap-2 text-base font-bold tracking-tight">
            <span className="w-8 h-8 rounded-lg bg-light-primary/10 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary flex items-center justify-center shrink-0">
              <User className="h-4 w-4" />
            </span>
            Editar perfil de acesso
          </DialogTitle>
          <DialogDescription className="text-xs opacity-65 mt-1">
            Atualize o nome e a função de acesso para <span className="font-medium text-foreground">{user.email}</span>.
          </DialogDescription>
        </DialogHeader>
        <div className="px-6 py-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="firstName" className="text-xs font-semibold">Nome</Label>
              <Input id="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} className="h-10 rounded-xl bg-background text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lastName" className="text-xs font-semibold">Sobrenome</Label>
              <Input id="lastName" value={lastName} onChange={(e) => setLastName(e.target.value)} className="h-10 rounded-xl bg-background text-sm" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="name" className="text-xs font-semibold">Nome de exibição</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome completo" className="h-10 rounded-xl bg-background text-sm" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-xs font-semibold">E-mail institucional</Label>
            <Input id="email" value={user.email} readOnly disabled className="h-10 rounded-xl bg-muted/60 opacity-75 cursor-not-allowed text-sm" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="role" className="text-xs font-semibold">Função de acesso</Label>
            <Select value={role || 'user'} onValueChange={(v: ProfileRole) => setRole(v)} disabled={!canEditRole || isSaving}>
              <SelectTrigger className="h-10 rounded-xl bg-background text-xs font-semibold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="user" className="text-xs font-medium">Padrão (Empréstimo e devolução)</SelectItem>
                <SelectItem value="manutencao" className="text-xs font-medium">Manutenção (Agendamento)</SelectItem>
                <SelectItem value="admin" className="text-xs font-medium">Admin (Inventário e usuários)</SelectItem>
                {canSetSuperAdmin && <SelectItem value="super_admin" className="text-xs font-medium">Super Admin (Acesso total)</SelectItem>}
              </SelectContent>
            </Select>
            {!canEditRole && (
              <p className="text-[11px] opacity-60 mt-1">
                Você não pode editar sua própria função ou não tem permissão de administrador.
              </p>
            )}
          </div>
        </div>
        <DialogFooter className="px-6 py-3.5 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60 bg-light-surface-container-low/40 dark:bg-dark-surface-container/40 gap-2 sm:gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={isSaving} className="h-9 px-4 rounded-xl text-xs font-semibold">
            Cancelar
          </Button>
          <Button size="sm" onClick={handleSave} disabled={isSaving} className="h-9 px-5 rounded-xl text-xs font-semibold">
            {isSaving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
            Salvar alterações
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};


const renderRoleBadge = (role: ProfileRole | string | null | undefined) => {
  const normalized = role ? String(role).toLowerCase().trim() : '';
  const base = "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold";

  if (normalized === 'super_admin') {
    return <span className={`${base} bg-purple-500/15 text-purple-700 dark:text-purple-300`}>Super Admin</span>;
  }
  if (normalized === 'admin') {
    return <span className={`${base} bg-blue-500/15 text-blue-700 dark:text-blue-300`}>Admin</span>;
  }
  if (normalized === 'manutencao') {
    return <span className={`${base} bg-amber-500/15 text-amber-700 dark:text-amber-300`}>Manutenção</span>;
  }
  if (normalized === 'professor' || normalized === 'teacher' || normalized === 'docente') {
    return <span className={`${base} bg-emerald-500/15 text-emerald-700 dark:text-emerald-300`}>Professor</span>;
  }
  if (normalized === 'user' || normalized === 'operador') {
    return <span className={`${base} bg-slate-500/15 text-slate-700 dark:text-slate-300`}>Operador</span>;
  }

  return (
    <span className={`${base} bg-slate-500/15 text-slate-700 dark:text-slate-300`}>
      {role ? String(role).replace('_', ' ') : 'Padrão'}
    </span>
  );
};

export const UserManagement = () => {
  const { user: currentUser } = useAuth();
  const { isAdmin, loading: roleLoading } = useProfileRole(); // Usando useProfileRole
  const queryClient = useQueryClient();
  const [userToDelete, setUserToDelete] = useState<UserProfile | null>(null);
  // Removendo estados de exclusão de pendentes, pois a seção será removida
  // const [isDeletePendingOpen, setIsDeletePendingOpen] = useState(false);
  const [pendingInviteToDelete, setPendingInviteToDelete] = useState<UserProfile | null>(null);
  const [ruleToDelete, setRuleToDelete] = useState<{ id: string; email: string } | null>(null);

  // Estados para edição de perfil
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [userToEditProfile, setUserToEditProfile] = useState<UserProfile | null>(null);

  // Search and filter state for active users
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  // Rules state
  const [newRuleEmail, setNewRuleEmail] = useState('');
  const [newRuleRole, setNewRuleRole] = useState<ProfileRole>('manutencao');
  const [isAddingRule, setIsAddingRule] = useState(false);

  // Load email rules
  const { data: emailRules = [], isLoading: isLoadingRules, refetch: refetchRules } = useQuery({
    queryKey: ['email_rules'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('email_rules')
        .select('*')
        .order('created_at', { ascending: false });
        
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: isAdmin && !roleLoading,
  });


  const handleEditProfile = (user: UserProfile) => {
    setUserToEditProfile(user);
    setIsEditProfileOpen(true);
  };

  const handleEditSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ['all_users'] });
  };

  const handleDeleteUserConfirm = async () => {
    if (!userToDelete) return;
    try {
      // Soft delete direto na tabela profiles
      const { error } = await supabase
        .from('profiles')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', userToDelete.id);

      if (error) throw error;

      toast({
        title: "Usuário excluído",
        description: `Usuário ${userToDelete.email} foi excluído.`,
        variant: "success"
      });

      queryClient.invalidateQueries({ queryKey: ['all_users'] });
    } catch (error: any) {
      toast({
        title: "Não foi possível excluir",
        description: `Não foi possível excluir o usuário: ${error.message}`,
        variant: "destructive"
      });
    } finally {
      setUserToDelete(null);
    }
  };

  // Cancela o convite de quem ainda não entrou
  const handleDeletePendingInviteConfirm = async () => {
    if (!pendingInviteToDelete) return;
    try {
      const { error } = await supabase.functions.invoke('delete-user', { body: { userId: pendingInviteToDelete.id } });
      if (error) throw error;
      toast({ title: "Convite cancelado", description: `Convite para ${pendingInviteToDelete.email} foi cancelado.` });
      queryClient.invalidateQueries({ queryKey: ['all_users'] });
    } catch (error: any) {
      toast({ title: "Não foi possível cancelar", description: `Não foi possível cancelar o convite: ${error.message}`, variant: "destructive" });
    } finally {
      setPendingInviteToDelete(null);
    }
  };

  const { data: allUsers = [], isLoading, error } = useQuery<UserProfile[]>({
    queryKey: ['all_users'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_all_users');
      if (error) {
        // Se o erro for de permissão, lançamos um erro específico
        if (error.message.includes('Unauthorized: Only admins or super_admins can access this function')) {
          throw new Error('Acesso negado: Seu perfil não tem permissão de administrador no banco de dados.');
        }
        throw new Error(error.message);
      }
      // Garantir que a role seja mapeada corretamente
      return (data || []).map(u => ({
        ...u,
        role: u.role as ProfileRole
      })) as UserProfile[];
    },
    // Desabilita a consulta se o usuário não for admin ou se o papel ainda estiver carregando
    enabled: isAdmin && !roleLoading,
    // Otimização de cache: mantém os dados 'frescos' por 5 minutos
    staleTime: 1000 * 60 * 5,
    // Não refaz a busca automaticamente ao focar na janela
    refetchOnWindowFocus: false,
  });

  if (roleLoading || isLoading) {
    return (
      <div className="flex justify-center items-center p-10">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="ml-4 text-muted-foreground">Carregando usuários...</p>
      </div>
    );
  }

  // Se não for admin, mas o componente foi renderizado (o que não deveria acontecer em Settings.tsx, mas como fallback)
  if (!isAdmin) {
    return (
      <Card className="border-red-500 bg-red-50">
        <CardContent className="pt-6 flex items-center gap-2 text-red-700">
          <AlertTriangle className="h-5 w-5" />
          <p>Acesso negado. Você não tem permissão para gerenciar usuários.</p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    const isPermissionError = error.message.includes('Acesso negado: Seu perfil não tem permissão de administrador no banco de dados.');

    return (
      <Card className={cn("border-red-500 bg-red-50", isPermissionError ? 'border-l-4' : '')}>
        <CardContent className="pt-6 flex items-center gap-2 text-red-700">
          <AlertTriangle className="h-5 w-5" />
          <p>{isPermissionError ? 'Acesso negado. Seu perfil não tem permissão de administrador no banco de dados.' : `Erro ao carregar usuários: ${error.message}`}</p>
        </CardContent>
      </Card>
    );
  }


  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleEmail.trim()) return;

    setIsAddingRule(true);
    try {
      const { error } = await supabase
        .from('email_rules')
        .insert({
          email: newRuleEmail.trim().toLowerCase(),
          role: newRuleRole
        });

      if (error) throw error;

      toast({
        title: "Regra adicionada",
        description: `Regra para ${newRuleEmail} adicionada com sucesso.`,
        variant: "success"
      });
      setNewRuleEmail('');
      refetchRules();
      queryClient.invalidateQueries({ queryKey: ['all_users'] });
    } catch (err: any) {
      toast({
        title: "Erro ao adicionar regra",
        description: err.message || "Ocorreu um erro.",
        variant: "destructive"
      });
    } finally {
      setIsAddingRule(false);
    }
  };

  const handleDeleteRule = async (ruleId: string, ruleEmail: string) => {
    try {
      const { error } = await supabase
        .from('email_rules')
        .delete()
        .eq('id', ruleId);

      if (error) throw error;

      toast({
        title: "Regra removida",
        description: `Regra para ${ruleEmail} removida com sucesso.`,
        variant: "success"
      });
      refetchRules();
      queryClient.invalidateQueries({ queryKey: ['all_users'] });
    } catch (err: any) {
      toast({
        title: "Erro ao remover regra",
        description: err.message || "Ocorreu um erro.",
        variant: "destructive"
      });
    }
  };

  const pendingUsers = allUsers.filter((user) => !user.last_sign_in_at);
  const activeUsers = allUsers.filter((user) => user.last_sign_in_at !== null);

  const filteredUsers = activeUsers.filter(user => {
    const matchesSearch = 
      (user.name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase());
      
    const matchesRole = roleFilter === 'all' || user.role === roleFilter;
    
    return matchesSearch && matchesRole;
  });

  const userKpis = {
    total: activeUsers.length,
    admins: activeUsers.filter(u => u.role === 'admin' || u.role === 'super_admin').length,
    professores: activeUsers.filter(u => u.role === 'professor').length,
    manutencao: activeUsers.filter(u => u.role === 'manutencao').length,
    operadores: activeUsers.filter(u => u.role === 'user').length,
  };

  return (
    <div className="space-y-4">
      <Tabs defaultValue="users" className="w-full space-y-4">
        <TabsList className="flex w-full h-auto justify-start gap-1 overflow-x-auto no-scrollbar rounded-none bg-transparent p-0 border-0 border-b border-light-outline-variant/60 dark:border-dark-outline-variant shadow-none">
          <TabsTrigger value="users" className="zs-aba h-11 px-4 shrink-0 -mb-px flex items-center gap-2 bg-transparent shadow-none border-b-2 text-sm opacity-65 data-[state=active]:opacity-100 data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:font-semibold data-[state=active]:text-light-primary dark:data-[state=active]:text-dark-primary">
            <UserCheck className="h-4 w-4" />
            <span>Usuários ({activeUsers.length})</span>
          </TabsTrigger>
          <TabsTrigger value="invites" className="zs-aba h-11 px-4 shrink-0 -mb-px flex items-center gap-2 bg-transparent shadow-none border-b-2 text-sm opacity-65 data-[state=active]:opacity-100 data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:font-semibold data-[state=active]:text-light-primary dark:data-[state=active]:text-dark-primary">
            <span>Convites ({pendingUsers.length})</span>
          </TabsTrigger>
          <TabsTrigger value="rules" className="zs-aba h-11 px-4 shrink-0 -mb-px flex items-center gap-2 bg-transparent shadow-none border-b-2 text-sm opacity-65 data-[state=active]:opacity-100 data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:font-semibold data-[state=active]:text-light-primary dark:data-[state=active]:text-dark-primary">
            <Mail className="h-4 w-4" />
            <span>Regras de e-mail ({emailRules.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="invites" className="mt-0">
          <ul className="rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/60">
            {!pendingUsers.length && <li className="p-6 text-center text-sm opacity-65">Ninguém aguardando o primeiro acesso.</li>}
            {pendingUsers.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold truncate">{u.email}</span>
                  <span className="block text-xs opacity-60">Ainda não entrou</span>
                </span>
                <button type="button" onClick={() => setPendingInviteToDelete(u)} className="h-10 px-3 shrink-0 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10">
                  Cancelar convite
                </button>
              </li>
            ))}
          </ul>
        </TabsContent>

        <TabsContent value="rules" className="mt-0">
      {/* 1. Regras de Exceção por E-mail (Padronizado) */}
      <section className="rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-3 pb-3 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
          <div className="w-10 h-10 rounded-xl bg-light-primary/10 text-light-primary dark:bg-dark-primary/20 dark:text-dark-primary shrink-0 flex items-center justify-center">
            <Mail className="h-5 w-5 shrink-0" />
          </div>
          <div>
            <h3 className="text-base font-bold tracking-tight">Regras de exceção por e-mail</h3>
            <p className="text-xs opacity-65">
              Atribuição automática de função ao realizar login institucional
            </p>
          </div>
        </div>

        <form onSubmit={handleAddRule} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container/50 p-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="rule-email" className="text-xs font-semibold">
              Endereço de e-mail
            </Label>
            <Input
              id="rule-email"
              type="email"
              placeholder="exemplo@colegiosaojudas.com.br"
              value={newRuleEmail}
              onChange={(e) => setNewRuleEmail(e.target.value)}
              required
              className="rounded-xl bg-background h-10 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rule-role" className="text-xs font-semibold">
              Função atribuída
            </Label>
            <Select value={newRuleRole || 'user'} onValueChange={(v: ProfileRole) => setNewRuleRole(v)}>
              <SelectTrigger id="rule-role" className="rounded-xl bg-background h-10 text-xs font-semibold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="user" className="text-xs font-medium">Padrão (Operador / Funcionário)</SelectItem>
                <SelectItem value="manutencao" className="text-xs font-medium">Manutenção</SelectItem>
                <SelectItem value="professor" className="text-xs font-medium">Professor</SelectItem>
                <SelectItem value="admin" className="text-xs font-medium">Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={isAddingRule} className="rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90 font-semibold w-full h-10 text-xs">
            {isAddingRule ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4 mr-1.5" />}
            Cadastrar exceção
          </Button>
        </form>

        {isLoadingRules ? (
          <div className="flex justify-center p-6"><Loader2 className="animate-spin h-6 w-6 text-light-primary dark:text-dark-primary" /></div>
        ) : emailRules.length === 0 ? (
          <div className="p-4 rounded-xl border border-dashed border-light-outline-variant/60 dark:border-dark-outline-variant text-center text-xs opacity-65">
            Nenhuma regra de exceção de e-mail cadastrada no momento.
          </div>
        ) : (
          <div className="rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant overflow-x-auto">
            <Table>
              <TableHeader className="bg-light-surface-container-low/60 dark:bg-dark-surface-container/60">
                <TableRow>
                  <TableHead className="font-semibold text-xs">E-mail institucional</TableHead>
                  <TableHead className="font-semibold text-xs">Função / Categoria</TableHead>
                  <TableHead className="font-semibold text-xs text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {emailRules.map((rule: any) => (
                  <TableRow key={rule.id} className="hover:bg-light-surface-container-low/40 dark:hover:bg-dark-surface-container/40">
                    <TableCell className="font-medium text-sm">{rule.email}</TableCell>
                    <TableCell>
                      {renderRoleBadge(rule.role)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => setRuleToDelete({ id: rule.id, email: rule.email })}
                        className="hover:bg-red-500/10 text-red-600 dark:text-red-400 h-8 w-8 p-0 rounded-lg"
                        title="Remover regra de exceção"
                      >
                        <Trash className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
        </TabsContent>

        <TabsContent value="users" className="mt-0">
      {/* 2. Seção de Usuários Ativos */}
      <section className="rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 space-y-4">
        <div className="space-y-4 pb-3 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-light-primary/10 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary shrink-0 flex items-center justify-center">
              <UserCheck className="h-5 w-5 shrink-0" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold tracking-tight whitespace-nowrap">Usuários do sistema</h3>
                <Badge variant="secondary" className="text-[11px] font-semibold tabular-nums rounded-full">
                  {activeUsers.length}
                </Badge>
              </div>
              <p className="text-xs opacity-65">
                Operadores, professores e administradores cadastrados
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 w-full">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 opacity-50" />
              <Input
                placeholder="Buscar por nome ou e-mail..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 h-10 rounded-xl bg-background text-sm"
              />
            </div>
            <div className="w-full sm:w-48">
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="h-10 rounded-xl bg-background text-xs font-semibold">
                  <SelectValue placeholder="Filtrar por função" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="all" className="text-xs font-medium">Todas as funções</SelectItem>
                  <SelectItem value="super_admin" className="text-xs font-medium">Super Admin</SelectItem>
                  <SelectItem value="admin" className="text-xs font-medium">Admin</SelectItem>
                  <SelectItem value="manutencao" className="text-xs font-medium">Manutenção</SelectItem>
                  <SelectItem value="professor" className="font-bold uppercase text-xs">Professor</SelectItem>
                  <SelectItem value="user" className="font-bold uppercase text-xs">Operador</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Mini KPIs de Usuários */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-low/60 dark:bg-dark-surface-container/60 p-3">
            <p className="text-[11px] font-medium opacity-65">Administradores</p>
            <p className="text-xl font-bold tabular-nums text-blue-600 dark:text-blue-400">{userKpis.admins}</p>
          </div>
          <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-low/60 dark:bg-dark-surface-container/60 p-3">
            <p className="text-[11px] font-medium opacity-65">Professores</p>
            <p className="text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{userKpis.professores}</p>
          </div>
          <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-low/60 dark:bg-dark-surface-container/60 p-3">
            <p className="text-[11px] font-medium opacity-65">Manutenção / TI</p>
            <p className="text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">{userKpis.manutencao}</p>
          </div>
          <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-low/60 dark:bg-dark-surface-container/60 p-3">
            <p className="text-[11px] font-medium opacity-65">Operadores</p>
            <p className="text-xl font-bold tabular-nums">{userKpis.operadores}</p>
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="p-8 text-center rounded-xl border border-dashed border-light-outline-variant/60 dark:border-dark-outline-variant text-xs opacity-65">
            Nenhum usuário encontrado para os filtros selecionados.
          </div>
        ) : (
          <>
            {/* Visualização Desktop em Tabela */}
            <div className="hidden md:block rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant overflow-x-auto">
              <Table>
                <TableHeader className="bg-light-surface-container-low/60 dark:bg-dark-surface-container/60">
                  <TableRow>
                    <TableHead className="font-semibold text-xs">Nome de Exibição</TableHead>
                    <TableHead className="font-semibold text-xs">E-mail</TableHead>
                    <TableHead className="font-semibold text-xs">Função</TableHead>
                    <TableHead className="font-semibold text-xs">Último Acesso</TableHead>
                    <TableHead className="font-semibold text-xs text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map(user => (
                    <TableRow key={user.id} className="hover:bg-light-surface-container-low/40 dark:hover:bg-dark-surface-container/40">
                      <TableCell className="font-medium text-sm">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-full bg-light-primary/10 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary flex items-center justify-center font-semibold text-xs shrink-0">
                            {user.name ? user.name.substring(0, 2).toUpperCase() : user.email.substring(0, 2).toUpperCase()}
                          </div>
                          <span>{user.name || 'Sem nome definido'}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{user.email}</TableCell>
                      <TableCell>
                        {renderRoleBadge(user.role)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground tabular-nums">
                        {user.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        }) : 'Nunca logou'}
                      </TableCell>
                      <TableCell className="text-right">
                        {currentUser && user.id !== currentUser.id ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0 rounded-lg">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="rounded-xl">
                              <DropdownMenuLabel className="text-xs font-semibold">Ações do usuário</DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem className="cursor-pointer flex items-center gap-2 text-xs font-medium" onClick={() => handleEditProfile(user)}>
                                <Edit3 className="h-4 w-4" />
                                Editar perfil
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-red-600 focus:text-red-600 focus:bg-red-500/10 cursor-pointer flex items-center gap-2 text-xs font-medium" onClick={() => setUserToDelete(user)}>
                                <Trash2 className="h-4 w-4" />
                                Excluir usuário
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : (
                          <Button variant="outline" size="sm" onClick={() => handleEditProfile(user)} className="h-8 px-2.5 rounded-lg text-xs font-semibold">
                            <Edit3 className="h-3.5 w-3.5 mr-1" /> Editar
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Visualização Mobile em Cards Responsivos */}
            <div className="block md:hidden space-y-2.5">
              {filteredUsers.map(user => (
                <div key={user.id} className="rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-low/40 dark:bg-dark-surface-container/40 p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-light-primary/10 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary flex items-center justify-center font-semibold text-xs shrink-0">
                        {user.name ? user.name.substring(0, 2).toUpperCase() : user.email.substring(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">{user.name || 'Sem nome'}</p>
                        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                      </div>
                    </div>
                    {renderRoleBadge(user.role)}
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60">
                    <span>Acesso: {user.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleDateString('pt-BR') : 'Nunca'}</span>
                    <div className="flex items-center gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => handleEditProfile(user)} className="h-7 px-2.5 rounded-lg text-xs font-semibold">
                        <Edit3 className="h-3 w-3 mr-1" /> Editar
                      </Button>
                      {currentUser && user.id !== currentUser.id && (
                        <Button variant="destructive" size="sm" onClick={() => setUserToDelete(user)} className="h-7 px-2 rounded-lg text-xs">
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
        </TabsContent>
      </Tabs>

      {/* Diálogo de Confirmação para Usuários Ativos */}
      <AlertDialog open={!!userToDelete} onOpenChange={() => setUserToDelete(null)}>
        <AlertDialogContent className="rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold text-red-600 dark:text-red-400 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              Excluir usuário?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs opacity-80 leading-relaxed">
              Esta ação não pode ser desfeita. A conta{' '}
              <span className="font-semibold text-red-600 dark:text-red-400">{userToDelete?.email}</span>{' '}
              será removida permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-2">
            <AlertDialogCancel className="h-9 px-4 rounded-xl text-xs font-semibold">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="h-9 px-4 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white"
              onClick={handleDeleteUserConfirm}
            >
              Excluir usuário
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!pendingInviteToDelete} onOpenChange={() => setPendingInviteToDelete(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Cancelar convite?</AlertDialogTitle>
            <AlertDialogDescription>A conta de {pendingInviteToDelete?.email}, que ainda não entrou, será removida.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Voltar</AlertDialogCancel>
            <AlertDialogAction className="rounded-xl bg-red-600 hover:bg-red-700 text-white" onClick={handleDeletePendingInviteConfirm}>Cancelar convite</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!ruleToDelete} onOpenChange={() => setRuleToDelete(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Remover regra de e-mail?</AlertDialogTitle>
            <AlertDialogDescription>A exceção para {ruleToDelete?.email} deixará de valer.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Voltar</AlertDialogCancel>
            <AlertDialogAction className="rounded-xl bg-red-600 hover:bg-red-700 text-white" onClick={() => ruleToDelete && handleDeleteRule(ruleToDelete.id, ruleToDelete.email)}>Remover</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Diálogo de Edição de Perfil */}
      <ProfileEditDialog
        open={isEditProfileOpen}
        onOpenChange={setIsEditProfileOpen}
        user={userToEditProfile}
        onSuccess={handleEditSuccess}
        currentUser={currentUser}
      />
    </div>
  );
};