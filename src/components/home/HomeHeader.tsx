import type { ReactNode } from 'react';
import { Bell, ChevronDown, History, LogOut, Moon, Plus, RotateCcw, Settings, Shield, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { NotificationFeed } from '@/components/NotificationFeed';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';

interface HomeHeaderProps {
  search: ReactNode;
  name: string;
  role: string | null;
  onLoan: () => void;
  onReturn: () => void;
}

export function HomeHeader({ search, name, role, onLoan, onReturn }: HomeHeaderProps) {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [notificationOpen, setNotificationOpen] = useState(false);
  return <header className="zh-topbar">
    <div className="zh-topbar-inner">
      <div className="zh-brand"><span className="zh-brand-mark"><Shield size={19} /></span><span className="zh-wordmark">ZELOTE</span></div>
      {search}
      <div className="zh-top-actions">
        <Button className="zh-btn zh-btn-primary zh-desktop-action" onClick={onLoan} title="Nova retirada"><Plus size={16} /><span>Nova retirada</span></Button>
        <Button className="zh-btn zh-desktop-action" onClick={onReturn} title="Dar baixa"><RotateCcw size={15} /><span className="zh-action-label">Dar baixa</span></Button>
        <Popover open={notificationOpen} onOpenChange={setNotificationOpen}>
          <PopoverTrigger asChild><Button variant="ghost" className="zh-btn zh-icon-btn" aria-label="Notificações" title="Notificações"><Bell size={18} /></Button></PopoverTrigger>
          <PopoverContent align="end" className="w-[min(380px,calc(100vw-24px))] p-0"><NotificationFeed onClose={() => setNotificationOpen(false)} /></PopoverContent>
        </Popover>
        <Button variant="ghost" className="zh-btn zh-icon-btn" aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'} title="Alterar aparência" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" className="zh-btn zh-icon-btn sm:w-auto" aria-label="Abrir perfil" title="Perfil"><span className="zh-avatar">{name.slice(0, 1).toUpperCase()}</span><span className="zh-profile-name">{name}</span><ChevronDown size={13} className="hidden sm:block" /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="break-all">{user?.email}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate('/settings')}><Settings size={16} className="mr-2" />Configurações</DropdownMenuItem>
            {(role === 'admin' || role === 'super_admin') && <DropdownMenuItem onClick={() => navigate('/historico')}><History size={16} className="mr-2" />Histórico completo</DropdownMenuItem>}
            {role === 'super_admin' && <DropdownMenuItem onClick={() => navigate('/admin-saas')}><Shield size={16} className="mr-2" />Painel SaaS</DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={async () => { await logout(); navigate('/login', { replace: true }); }}><LogOut size={16} className="mr-2" />Sair</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  </header>;
}
