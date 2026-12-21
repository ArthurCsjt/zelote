import { useState, useMemo, useEffect, useRef } from "react";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { toast } from "@/hooks/use-toast";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Badge } from "./ui/badge";
import { Checkbox } from "./ui/checkbox";
import { Computer, Plus, QrCode, Calendar, Clock, Loader2, CheckCircle, User, BookOpen, AlertTriangle, MessageSquare, X } from "lucide-react";
import { QRCodeReader } from "./QRCodeReader";
import { format } from "date-fns";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { Calendar as CalendarComponent } from "./ui/calendar";
import { cn } from "@/lib/utils";
import { validateLoanFormData, sanitizeQRCodeData, normalizeChromebookId } from "@/utils/security";
import { useDatabase } from '@/hooks/useDatabase';
import UserAutocomplete from "./UserAutocomplete";
import PurposeAutocomplete from "./PurposeAutocomplete";
import { useUserSearch } from '@/hooks/useUserSearch';
import type { UserSearchResult } from '@/hooks/useUserSearch';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardTitle, CardHeader } from "./ui/card";
import { GlassCard } from "./ui/GlassCard";
import { DeviceListInput } from "./DeviceListInput";

import { Textarea } from "./ui/textarea";
import { ConfirmLoanDialog } from "./ConfirmLoanDialog"; // NOVO IMPORT

import { formatLocalDate } from "@/utils/dateUtils";

// Define a interface dos dados do formulário de empréstimo
interface LoanFormData {
    studentName: string;
    ra?: string;
    email: string;
    chromebookId: string; // Mantido para validação, mas não usado diretamente no payload
    purpose: string;
    userType: 'aluno' | 'professor' | 'funcionario';
    loanType: 'individual' | 'lote'; // Mantido para tipagem
    expectedReturnDate?: Date;
    // NOVO CAMPO: Observações
    notes?: string;
    reservationId?: string;
}

// Define a interface das props do componente
interface LoanFormProps {
    onBack?: () => void;
    initialReservationData?: any;
    /** Lista inicial de equipamentos (ex.: pré-carregada por carrinho no modal flutuante) */
    initialDeviceIds?: string[];
}

/**
 * Componente de formulário para realizar novos empréstimos de Chromebooks
 */
export function LoanForm({ onBack, initialReservationData, initialDeviceIds }: LoanFormProps) {
    // === ESTADOS (STATES) ===

    const { createLoan, bulkCreateLoans, loading } = useDatabase();
    const queryClient = useQueryClient();
    const { users } = useUserSearch();

    const [formData, setFormData] = useState<LoanFormData>({
        studentName: "", ra: "", email: "", chromebookId: "", purpose: "", userType: 'aluno', loanType: 'lote', notes: '', reservationId: undefined
    });

    const [selectedUser, setSelectedUser] = useState<UserSearchResult | null>(null);

    // --- PRE-FILL LOGIC FROM RESERVATION ---
    const appliedReservationIdRef = useRef<string | null>(null);

    useEffect(() => {
        if (!initialReservationData) return;
        const reservation = initialReservationData;

        // Se já aplicamos esta mesma reserva nesta instância do formulário e o usuário está selecionado, não sobrescreve
        if (appliedReservationIdRef.current === reservation.id && selectedUser) return;

        const targetEmail = (reservation.prof_email || '').trim().toLowerCase();
        const targetName = (reservation.prof_name || '').trim().toLowerCase();

        // 1. Tenta encontrar o usuário na lista global de busca (por e-mail insensível a maiúsculas/minúsculas ou por nome)
        const foundUser = users.find(u => {
            const uEmail = (u.email || '').trim().toLowerCase();
            const uName = (u.name || '').trim().toLowerCase();
            return (targetEmail && uEmail === targetEmail) || (targetName && uName === targetName);
        });

        // 2. Se não encontrar no inventário, cria o perfil sintético para NUNCA travar a validação
        const activeUser: UserSearchResult = foundUser || {
            id: reservation.professor_id || reservation.created_by || 'res-prof',
            name: reservation.prof_name || reservation.prof_email?.split('@')[0] || 'Professor',
            email: reservation.prof_email || '',
            type: 'professor',
            searchable: `${reservation.prof_name || ''} ${reservation.prof_email || ''} professor`.toLowerCase(),
        };

        setSelectedUser(activeUser);
        appliedReservationIdRef.current = reservation.id || 'res-applied';

        setFormData(prev => ({
            ...prev,
            studentName: activeUser.name,
            ra: activeUser.ra || '',
            email: activeUser.email,
            userType: activeUser.type || 'professor',
            purpose: reservation.justification || '',
            notes: `Reserva do dia ${formatLocalDate(reservation.date)} às ${reservation.time_slot}. Quantidade solicitada: ${reservation.quantity_requested || 0} Chromebooks.`,
            reservationId: reservation.id,
        }));

        // Confirma automaticamente a finalidade se houver uma justificativa
        if (reservation.justification) {
            setIsPurposeConfirmed(true);
        }
    }, [initialReservationData, users]);
    const [hasReturnDeadline, setHasReturnDeadline] = useState(false);
    const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
    const [deviceIds, setDeviceIds] = useState<string[]>(() => {
        if (initialDeviceIds) return initialDeviceIds;
        try {
            const saved = sessionStorage.getItem('zelote_loan_device_ids');
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    }); // Lista de IDs de dispositivos

    // Sincroniza quando o modal flutuante troca de carrinho
    useEffect(() => {
        if (initialDeviceIds !== undefined) {
            setDeviceIds(initialDeviceIds);
        }
    }, [initialDeviceIds]);

    // Salva continuamente a lista de IDs para evitar perda em re-renders ou eventos de background
    useEffect(() => {
        if (initialDeviceIds !== undefined) return;
        try {
            sessionStorage.setItem('zelote_loan_device_ids', JSON.stringify(deviceIds));
        } catch {}
    }, [deviceIds, initialDeviceIds]);

    // NOVO ESTADO: Confirmação manual da finalidade
    const [isPurposeConfirmed, setIsPurposeConfirmed] = useState(false);

    // NOVO ESTADO: Modal de confirmação
    const [showConfirmDialog, setShowConfirmDialog] = useState(false);

    // === LÓGICA DE PASSOS E VALIDAÇÃO ===
    const isUserSelected = !!selectedUser;
    // A finalidade é considerada "definida" se estiver confirmada OU se estiver vazia (campo opcional)
    const isPurposeDefined = isPurposeConfirmed || !formData.purpose.trim();
    const isDevicesAdded = deviceIds.length > 0;

    // NOVO CÁLCULO DE PASSO ATUAL (4 PASSOS) - ORDEM: Equipamento, Solicitante, Finalidade, Prazo
    const currentStep: 1 | 2 | 3 | 4 = useMemo(() => {
        if (!isDevicesAdded) return 1;
        if (!isUserSelected) return 2;
        if (!isPurposeDefined) return 3;
        return 4;
    }, [isDevicesAdded, isUserSelected, isPurposeDefined]);

    // === FUNÇÕES DE MANIPULAÇÃO (HANDLERS) ===

    const handleUserSelect = (user: UserSearchResult) => {
        setSelectedUser(user);
        // Reseta a confirmação da finalidade ao mudar o usuário
        setIsPurposeConfirmed(false);
        setFormData(prev => ({
            ...prev,
            studentName: user.name,
            ra: user.ra || '',
            email: user.email,
            userType: user.type,
            purpose: '', // Limpa a finalidade ao mudar o usuário
            notes: '', // Limpa as notas
        }));
    };

    const handleUserClear = () => {
        setSelectedUser(null);
        setIsPurposeConfirmed(false); // Reseta a confirmação
        setFormData(prev => ({
            ...prev,
            studentName: "",
            ra: "",
            email: "",
            userType: 'aluno',
            purpose: '',
            notes: '',
        }));
    };

    const handlePurposeClear = () => {
        setFormData(prev => ({
            ...prev,
            purpose: '',
        }));
        setIsPurposeConfirmed(false); // Permite re-edição
    };

    const handlePurposeConfirm = (value: string) => {
        setFormData(prev => ({ ...prev, purpose: value.trim() }));
        setIsPurposeConfirmed(true);
    };

    const resetForm = () => {
        setDeviceIds([]);
        try {
            sessionStorage.removeItem('zelote_loan_device_ids');
        } catch {}
        setFormData({
            studentName: "", ra: "", email: "", chromebookId: "", purpose: "", userType: 'aluno', loanType: 'lote', notes: ''
        });
        setSelectedUser(null);
        setHasReturnDeadline(false);
        setIsPurposeConfirmed(false); // Reseta a confirmação
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        e.stopPropagation();

        // 1. Validação de Usuário
        if (!selectedUser) {
            toast({
                title: "Erro de Validação",
                description: "Selecione o solicitante usando a busca automática.",
                variant: "destructive",
            });
            return;
        }

        // 2. Validação de Finalidade (Agora depende de isPurposeDefined)
        if (!isPurposeDefined) {
            toast({
                title: "Erro",
                description: "Confirme a finalidade do empréstimo no Passo 2.",
                variant: "destructive",
            });
            return;
        }

        // 3. Validação de Dispositivos
        if (deviceIds.length === 0) {
            toast({
                title: "Erro",
                description: "Adicione pelo menos um dispositivo para empréstimo.",
                variant: "destructive",
            });
            return;
        }

        // 4. Abrir modal de confirmação ao invés de enviar direto
        setShowConfirmDialog(true);
    };

    // NOVA FUNÇÃO: Confirmar e enviar após revisão
    const handleConfirmLoan = async () => {
        setShowConfirmDialog(false);

        // Determinar o tipo de empréstimo
        const loanType: 'individual' | 'lote' = deviceIds.length === 1 ? 'individual' : 'lote';

        // Preparar dados para Empréstimo em Lote (Bulk)
        const loanDataList: LoanFormData[] = deviceIds.map(deviceId => ({
            studentName: formData.studentName,
            ra: formData.ra || '',
            email: formData.email,
            chromebookId: deviceId,
            purpose: formData.purpose,
            userType: formData.userType,
            loanType: loanType,
            expectedReturnDate: hasReturnDeadline && formData.expectedReturnDate ? formData.expectedReturnDate : undefined,
            notes: formData.notes,
            reservationId: formData.reservationId,
        }));

        const { successCount, errorCount } = await bulkCreateLoans(loanDataList);

        if (successCount > 0) {
            resetForm();
            toast({
                title: "Sucesso",
                description: `${successCount} Chromebooks emprestados com sucesso. ${errorCount > 0 ? `(${errorCount} falha(s))` : ''}`,
                variant: "success",
            });
            // Invalida as queries de histórico, estoque e reserva para atualizar imediatamente a interface
            queryClient.invalidateQueries({ queryKey: ['loan-history'] });
            queryClient.invalidateQueries({ queryKey: ['chromebooks'] });
            queryClient.invalidateQueries({ queryKey: ['reservations'] });
            queryClient.invalidateQueries({ queryKey: ['active-loans'] });
        } else if (errorCount > 0) {
            // Erros já são toastados dentro do useDatabase
        }
    };

    // Determina o placeholder do campo de finalidade baseado no tipo de usuário
    const purposePlaceholder = !selectedUser
        ? '📝 Ex: Professor Silva, Matemática'
        : selectedUser.type === 'professor'
            ? '🎓 Ex: Professor Silva, Matemática - 3º ano'
            : selectedUser.type === 'funcionario'
                ? '💼 Ex: João Silva, Suporte Técnico'
                : '📚 Ex: Maria Santos, Atividade em Sala';

    // Lógica para exibir o cartão de confirmação da finalidade
    const renderPurposeInput = () => {
        if (isPurposeConfirmed) {
            // Tenta identificar se o valor é um usuário formatado (ex: Professor: Nome)
            const isUserSelection = formData.purpose.includes(': ');
            const displayValue = isUserSelection ? formData.purpose.split(': ')[1] : formData.purpose;
            const displayType = isUserSelection ? formData.purpose.split(': ')[0] : 'Finalidade Livre';

            return (
                <div
                    className={cn(
                        "p-3 border-4 border-black dark:border-white shadow-[6px_6px_0px_0px_rgba(34,197,94,0.3)] cursor-pointer transition-all",
                        "bg-green-100 dark:bg-green-950/20"
                    )}
                    onClick={handlePurposeClear}
                >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 border-2 border-black bg-white flex items-center justify-center shadow-[2px_2px_0_0_#000]">
                                <CheckCircle className="h-5 w-5 text-green-600" />
                            </div>
                            <div className="min-w-0">
                                <p className="font-black text-sm uppercase truncate text-black dark:text-white leading-tight">{displayValue}</p>
                                <p className="text-[10px] font-bold uppercase text-green-700 dark:text-green-400">{displayType}</p>
                            </div>
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                                e.stopPropagation();
                                handlePurposeClear();
                            }}
                            disabled={loading}
                            className="bg-white border-2 border-black rounded-none h-8 w-8 p-0"
                        >
                            <X className="h-4 w-4 text-red-500" />
                        </Button>
                    </div>
                </div>
            );
        }

        // Se não estiver definido, mostra o campo de busca/input
        return (
            <div className="flex gap-2 items-start">
                <div className="flex-1">
                    <PurposeAutocomplete
                        value={formData.purpose}
                        onChange={(value) => setFormData({ ...formData, purpose: value })}
                        disabled={loading}
                        placeholder={purposePlaceholder}
                        userType={formData.userType}
                        onConfirm={handlePurposeConfirm} // Passa a função de confirmação
                    />
                </div>
            </div>
        );
    };

    // === RENDERIZAÇÃO DA INTERFACE (UI) ===
    return (
        <div className="animate-fade-in">

            {/* NOVO: Cabeçalho de Passos */}


            <form onSubmit={handleSubmit} className="space-y-6 relative z-10 w-full max-w-full overflow-hidden min-w-0">

                {/* Banner de Reserva Vinculada (quando vindo do Agendamento) */}
                {initialReservationData && (
                    <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border-2 md:border-3 border-black dark:border-white shadow-[3px_3px_0px_0px_rgba(59,130,246,0.6)] flex flex-wrap items-center justify-between gap-2 rounded-none">
                        <div className="flex items-center gap-2 min-w-0">
                            <span className="h-3 w-3 rounded-full bg-blue-500 animate-pulse shrink-0" />
                            <p className="text-xs font-black uppercase text-blue-900 dark:text-blue-200 truncate">
                                Vinculado à Reserva: {formData.studentName || initialReservationData.prof_name} ({initialReservationData.quantity_requested || 0} Chromebooks solicitados)
                            </p>
                        </div>
                        <Badge variant="outline" className="border-2 border-black dark:border-white font-black uppercase text-[10px] bg-white dark:bg-zinc-900 shrink-0">
                            {formatLocalDate(initialReservationData.date)} • {initialReservationData.time_slot}
                        </Badge>
                    </div>
                )}

                <div className="grid md:grid-cols-2 gap-6 w-full min-w-0">

                    {/* ═══ COLUNA ESQUERDA (EQUIPAMENTO) ═══ */}
                    <div className="h-full flex flex-col w-full min-w-0">

                        {/* ═══ SEÇÃO 1: EQUIPAMENTO ═══ */}
                        <div className={cn(
                            "neo-card border-l-6 md:border-l-[12px] border-2 md:border-4 transition-all duration-300 h-full flex flex-col w-full max-w-full overflow-hidden min-w-0",
                            isDevicesAdded 
                                ? "border-l-emerald-500 border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-[3px_3px_0px_0px_rgba(16,185,129,0.3)] md:shadow-[6px_6px_0px_0px_rgba(16,185,129,0.3)]"
                                : currentStep === 1 
                                    ? "border-l-amber-500 border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/20 shadow-[3px_3px_0px_0px_rgba(245,158,11,0.3)] md:shadow-[6px_6px_0px_0px_rgba(245,158,11,0.3)] ring-4 ring-amber-400 dark:ring-amber-500 ring-offset-2 animate-gentle-pulse"
                                    : "border-l-red-500 border-red-300 dark:border-red-800 bg-red-50/30 dark:bg-red-950/10 shadow-[3px_3px_0px_0px_rgba(239,68,68,0.2)] md:shadow-[6px_6px_0px_0px_rgba(239,68,68,0.2)]"
                        )}>
                            <CardHeader className={cn(
                                "p-3 pb-2 border-b-3 transition-colors",
                                isDevicesAdded
                                    ? "border-emerald-500/30 bg-gradient-to-r from-emerald-500 to-teal-600"
                                    : currentStep === 1
                                        ? "border-amber-500/30 bg-gradient-to-r from-amber-400 to-orange-500"
                                        : "border-red-500/30 bg-gradient-to-r from-red-500 to-rose-600"
                            )}>
                                <div className="flex items-center justify-between">
                                    <CardTitle className="text-base font-black uppercase tracking-tight flex items-center gap-2 text-white [text-shadow:1px_1px_rgba(0,0,0,0.5)]">
                                        {isDevicesAdded ? <CheckCircle className="h-5 w-5 text-white" /> : <Computer className="h-5 w-5" />}
                                        Equipamento
                                    </CardTitle>
                                    <Badge variant="outline" className={cn(
                                        "rounded-full border-2 font-black transition-all text-xs px-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]",
                                        deviceIds.length === 0
                                            ? "bg-white/20 border-white text-white/70 shadow-none opacity-60"
                                            : "bg-white border-white text-emerald-600 scale-110 -translate-x-1"
                                    )}>
                                        {deviceIds.length === 0
                                            ? 'NENHUM'
                                            : `${deviceIds.length} ${deviceIds.length === 1 ? 'CHROME' : 'CHROMES'}`
                                        }
                                    </Badge>
                                </div>
                            </CardHeader>

                            <CardContent className="px-2 py-3 sm:p-3 flex-1 flex flex-col">
                                <DeviceListInput
                                    deviceIds={deviceIds}
                                    setDeviceIds={setDeviceIds}
                                    disabled={loading}
                                    filterStatus="disponivel"
                                    actionLabel="Empréstimo"
                                />

                                {/* Validação em tempo real para Dispositivos */}
                                {deviceIds.length === 0 && (
                                    <div className="text-xs font-bold text-red-600 flex items-center gap-1 mt-2 uppercase">
                                        <AlertTriangle className="h-4 w-4" />
                                        Adicione pelo menos um dispositivo
                                    </div>
                                )}
                            </CardContent>
                        </div>
                    </div>

                    {/* ═══ COLUNA DIREITA (SOLICITANTE, FINALIDADE, PRAZO) ═══ */}
                    <div className="space-y-6 w-full min-w-0">
                        {/* ═══ SEÇÃO 2: SOLICITANTE ═══ */}
                        <div className={cn(
                            "neo-card border-l-6 md:border-l-[12px] border-2 md:border-4 transition-all duration-300 w-full max-w-full overflow-hidden min-w-0",
                            isUserSelected
                                ? "border-l-emerald-500 border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-[3px_3px_0px_0px_rgba(16,185,129,0.3)] md:shadow-[6px_6px_0px_0px_rgba(16,185,129,0.3)]"
                                : currentStep === 2 && isDevicesAdded
                                    ? "border-l-amber-500 border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/20 shadow-[3px_3px_0px_0px_rgba(245,158,11,0.3)] md:shadow-[6px_6px_0px_0px_rgba(245,158,11,0.3)] ring-4 ring-amber-400 dark:ring-amber-500 ring-offset-2 animate-gentle-pulse"
                                    : "border-l-red-500 border-red-300 dark:border-red-800 bg-red-50/30 dark:bg-red-950/10 shadow-[3px_3px_0px_0px_rgba(239,68,68,0.2)] md:shadow-[6px_6px_0px_0px_rgba(239,68,68,0.2)]"
                        )}>
                            <CardHeader className={cn(
                                "p-3 pb-2 border-b-3 transition-colors",
                                isUserSelected
                                    ? "border-emerald-500/30 bg-gradient-to-r from-emerald-500 to-teal-600"
                                    : currentStep === 2 && isDevicesAdded
                                        ? "border-amber-500/30 bg-gradient-to-r from-amber-400 to-orange-500"
                                        : "border-red-500/30 bg-gradient-to-r from-red-500 to-rose-600"
                            )}>
                                <CardTitle className="text-base font-black uppercase tracking-tight flex items-center gap-2 text-white [text-shadow:1px_1px_rgba(0,0,0,0.5)]">
                                    {isUserSelected ? <CheckCircle className="h-5 w-5 text-white" /> : <User className="h-5 w-5" />}
                                    Solicitante
                                </CardTitle>
                            </CardHeader>

                            <CardContent className="p-3 space-y-2">
                                {/* Busca de Usuário */}
                                <div className="space-y-1">
                                    <Label className="text-sm font-bold uppercase text-foreground flex items-center gap-1 sr-only">
                                        Buscar por Nome, RA ou Email
                                        <span className="text-destructive">*</span>
                                    </Label>
                                    <UserAutocomplete
                                        selectedUser={selectedUser}
                                        onSelect={handleUserSelect}
                                        onClear={handleUserClear}
                                        disabled={loading}
                                    />
                                    {/* Validação em tempo real para Solicitante */}
                                    {!selectedUser && (
                                        <div className="text-xs font-bold text-red-600 flex items-center gap-1 mt-1 uppercase">
                                            <AlertTriangle className="h-4 w-4" />
                                            Selecione um solicitante
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </div>
                        {/* ═══ SEÇÃO 3: FINALIDADE ═══ */}
                        <div className={cn(
                            "neo-card border-l-6 md:border-l-[12px] border-2 md:border-4 transition-all duration-300 w-full max-w-full overflow-hidden min-w-0",
                            isPurposeDefined
                                ? "border-l-emerald-500 border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-[3px_3px_0px_0px_rgba(16,185,129,0.3)] md:shadow-[6px_6px_0px_0px_rgba(16,185,129,0.3)]"
                                : formData.purpose.trim() && !isPurposeConfirmed
                                    ? "border-l-red-500 border-red-400 bg-red-50 dark:bg-red-950/20 shadow-[3px_3px_0px_0px_rgba(239,68,68,0.3)] md:shadow-[6px_6px_0px_0px_rgba(239,68,68,0.3)]"
                                    : "border-l-amber-500 border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/20 shadow-[3px_3px_0px_0px_rgba(245,158,11,0.3)] md:shadow-[6px_6px_0px_0px_rgba(245,158,11,0.3)]"
                        )}>
                            <CardHeader className={cn(
                                "p-3 pb-2 border-b-3 transition-colors",
                                isPurposeDefined
                                    ? "border-emerald-500/30 bg-gradient-to-r from-emerald-500 to-teal-600"
                                    : formData.purpose.trim() && !isPurposeConfirmed
                                        ? "border-red-500/30 bg-gradient-to-r from-red-500 to-rose-600"
                                        : "border-blue-500/30 bg-gradient-to-r from-blue-400 to-cyan-500"
                            )}>
                                <CardTitle className="text-base font-black uppercase tracking-tight flex items-center gap-2 text-white [text-shadow:1px_1px_rgba(0,0,0,0.5)]">
                                    {isPurposeDefined ? <CheckCircle className="h-5 w-5 text-white" /> : <BookOpen className="h-5 w-5" />}
                                    Finalidade (Opcional)
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-3 space-y-2">
                                <div className="space-y-1">
                                    <Label className="text-sm font-bold uppercase text-foreground flex items-center gap-1">
                                        Finalidade do Empréstimo
                                    </Label>

                                    {renderPurposeInput()}

                                    {formData.purpose.trim() && !isPurposeConfirmed && (
                                        <div className="text-xs font-bold text-amber-600 flex items-center gap-1 mt-1 uppercase">
                                            <AlertTriangle className="h-4 w-4" />
                                            Confirme a finalidade digitada
                                        </div>
                                    )}
                                </div>

                                {/* NOVO CAMPO: Observações Adicionais */}
                                <div className="space-y-1 pt-2 border-t border-black/5 dark:border-white/5">
                                    <Label className="text-sm font-bold uppercase text-foreground flex items-center gap-1">
                                        <MessageSquare className="h-4 w-4" />
                                        Observações (Opcional)
                                    </Label>
                                    <Textarea
                                        id="notes"
                                        value={formData.notes || ''}
                                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                        placeholder="Ex: Devolver antes das 15h."
                                        className="neo-input min-h-[60px]"
                                        disabled={loading}
                                    />
                                </div>
                            </CardContent>
                        </div>

                        {/* ═══ SEÇÃO 4: PRAZO E CONFIRMAÇÃO ═══ */}
                        <div className={cn(
                            "neo-card border-l-6 md:border-l-[12px] border-2 md:border-4 transition-all duration-300 w-full max-w-full overflow-hidden min-w-0",
                            hasReturnDeadline && formData.expectedReturnDate
                                ? "border-l-emerald-500 border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-[3px_3px_0px_0px_rgba(16,185,129,0.3)] md:shadow-[6px_6px_0px_0px_rgba(16,185,129,0.3)]"
                                : "border-l-emerald-500/60 border-emerald-200 dark:border-emerald-900 bg-green-50/20 dark:bg-green-950/10 shadow-[3px_3px_0px_0px_rgba(34,197,94,0.15)] md:shadow-[6px_6px_0px_0px_rgba(34,197,94,0.15)]"
                        )}>
                            <CardHeader className="p-3 pb-2 border-b-3 border-emerald-500/30 bg-gradient-to-r from-emerald-500 to-teal-600">
                                <CardTitle className="text-base font-black uppercase tracking-tight flex items-center gap-2 text-white [text-shadow:1px_1px_rgba(0,0,0,0.5)]">
                                    {hasReturnDeadline && formData.expectedReturnDate ? <CheckCircle className="h-5 w-5 text-white" /> : <Clock className="h-5 w-5" />}
                                    Prazo (Opcional)
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-3">
                                <div className="space-y-2">
                                    {/* Checkbox de prazo */}
                                    <div className="flex items-start space-x-2">
                                        <Checkbox
                                            id="returnDeadline"
                                            checked={hasReturnDeadline}
                                            onCheckedChange={(checked) => {
                                                const isChecked = !!checked;
                                                setHasReturnDeadline(isChecked);
                                                if (isChecked) {
                                                    // Pré-define a data e hora atuais se o prazo for ativado
                                                    if (!formData.expectedReturnDate) {
                                                        setFormData(prev => ({ ...prev, expectedReturnDate: new Date() }));
                                                    }
                                                } else {
                                                    setFormData({ ...formData, expectedReturnDate: undefined });
                                                }
                                            }}
                                            className="mt-0.5 w-5 h-5 border-2 border-black data-[state=checked]:bg-black data-[state=checked]:text-white rounded-none"
                                            disabled={loading}
                                        />
                                        <div className="flex-1">
                                            <Label
                                                htmlFor="returnDeadline"
                                                className="text-sm font-bold uppercase text-foreground cursor-pointer flex items-center gap-2"
                                            >
                                                Definir prazo de devolução
                                            </Label>
                                            <p className="text-xs font-mono text-muted-foreground mt-0.5">
                                                Adicione uma data limite
                                            </p>
                                        </div>
                                    </div>

                                    {/* Seletor de data/hora (aparece quando checkbox marcado) */}
                                    {hasReturnDeadline && (
                                        <div className="pl-7 space-y-3 animate-in slide-in-from-left-5">
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                {/* Data */}
                                                <Popover open={isDatePickerOpen} onOpenChange={setIsDatePickerOpen}>
                                                    <PopoverTrigger asChild>
                                                        <Button
                                                            variant="outline"
                                                            className={cn(
                                                                "justify-start text-left font-mono neo-input w-full",
                                                                !formData.expectedReturnDate && "text-muted-foreground"
                                                            )}
                                                        >
                                                            <Calendar className="mr-2 h-4 w-4" />
                                                            {formData.expectedReturnDate ? (
                                                                format(formData.expectedReturnDate, "dd/MM/yyyy")
                                                            ) : (
                                                                <span>SELECIONAR DATA</span>
                                                            )}
                                                        </Button>
                                                    </PopoverTrigger>
                                                    <PopoverContent
                                                        className="w-auto p-0 bg-card border-2 border-black rounded-none shadow-[4px_4px_0px_0px_#000]"
                                                        align="start"
                                                    >
                                                        <CalendarComponent
                                                            mode="single"
                                                            selected={formData.expectedReturnDate}
                                                            onSelect={(date) => {
                                                                if (date) {
                                                                    const currentTime = formData.expectedReturnDate || new Date();
                                                                    const newDateTime = new Date(date);
                                                                    newDateTime.setHours(currentTime.getHours());
                                                                    newDateTime.setMinutes(currentTime.getMinutes());
                                                                    setFormData({ ...formData, expectedReturnDate: newDateTime });
                                                                }
                                                                setIsDatePickerOpen(false);
                                                            }}
                                                            disabled={(date) => date < new Date()}
                                                            initialFocus
                                                        />
                                                    </PopoverContent>
                                                </Popover>

                                                {/* Hora */}
                                                <div className="flex gap-2 items-center">
                                                    <Input
                                                        type="number"
                                                        placeholder="HH"
                                                        min="0"
                                                        max="23"
                                                        value={formData.expectedReturnDate ? String(formData.expectedReturnDate.getHours()).padStart(2, '0') : ''}
                                                        onChange={(e) => {
                                                            const hours = parseInt(e.target.value) || 0;
                                                            if (hours >= 0 && hours <= 23) {
                                                                const newDate = formData.expectedReturnDate || new Date();
                                                                newDate.setHours(hours);
                                                                setFormData({ ...formData, expectedReturnDate: newDate });
                                                            }
                                                        }}
                                                        className="text-center w-16 neo-input"
                                                    />
                                                    <span className="font-black">:</span>
                                                    <Input
                                                        type="number"
                                                        placeholder="MM"
                                                        min="0"
                                                        max="59"
                                                        value={formData.expectedReturnDate ? String(formData.expectedReturnDate.getMinutes()).padStart(2, '0') : ''}
                                                        onChange={(e) => {
                                                            const minutes = parseInt(e.target.value) || 0;
                                                            if (minutes >= 0 && minutes <= 59) {
                                                                const newDate = formData.expectedReturnDate || new Date();
                                                                newDate.setMinutes(minutes);
                                                                setFormData({ ...formData, expectedReturnDate: newDate });
                                                            }
                                                        }}
                                                        className="text-center w-16 neo-input"
                                                    />
                                                </div>
                                            </div>

                                            {/* Preview da data/hora */}
                                            {formData.expectedReturnDate && (
                                                <div className="flex items-center gap-2 text-xs text-foreground neo-card p-2 bg-white dark:bg-black border-l-4 border-l-green-500 shadow-none">
                                                    <Clock className="h-4 w-4 text-green-600" />
                                                    <span className="font-bold uppercase">
                                                        Prazo Final: {format(formData.expectedReturnDate, "dd/MM/yyyy 'às' HH:mm")}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </div>
                    </div>
                </div>

                {/* ═══ BOTÃO DE SUBMISSÃO ═══ */}
                <div className="pt-2 pb-4">
                    <Button
                        type="submit"
                        size="lg"
                        className={cn(
                            "w-full h-16 text-lg sm:text-xl font-black uppercase tracking-wide rounded-2xl",
                            "bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700",
                            "text-white border-4 border-black dark:border-white",
                            "shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] md:shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-[4px_4px_0px_0px_rgba(255,255,255,0.9)] md:dark:shadow-[8px_8px_0px_0px_rgba(255,255,255,0.9)]",
                            "hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] hover:translate-x-[2px] hover:translate-y-[2px]",
                            "active:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[4px] active:translate-y-[4px]",
                            "transition-all duration-150",
                            "disabled:opacity-60 disabled:cursor-not-allowed disabled:shadow-none disabled:transform-none disabled:bg-gray-300 dark:disabled:bg-zinc-800 disabled:text-gray-600 dark:disabled:text-zinc-400"
                        )}
                        disabled={
                            loading ||
                            !isDevicesAdded ||
                            !isUserSelected ||
                            !isPurposeDefined
                        }
                    >
                    {loading ? (
                        <>
                            <Loader2 className="mr-2 h-6 w-6 animate-spin" />
                            PROCESSANDO...
                        </>
                    ) : !isUserSelected ? (
                        <>
                            <User className="mr-2 h-6 w-6" />
                            ❌ Solicitante Pendente
                        </>
                    ) : (formData.purpose.trim() && !isPurposeConfirmed) ? (
                        <>
                            <BookOpen className="mr-2 h-6 w-6" />
                            ❌ Finalidade não confirmada
                        </>
                    ) : !isDevicesAdded ? (
                        <>
                            <Computer className="mr-2 h-6 w-6" />
                            ❌ Equipamento Pendente
                        </>
                    ) : (
                        <>
                            <CheckCircle className="mr-2 h-6 w-6" />
                            ✅ Registrar Empréstimo ({deviceIds.length})
                        </>
                    )}
                </Button>
                </div>
            </form>

            {/* Modal de Confirmação */}
            <ConfirmLoanDialog
                open={showConfirmDialog}
                onOpenChange={setShowConfirmDialog}
                formData={formData}
                deviceIds={deviceIds}
                hasReturnDeadline={hasReturnDeadline}
                onConfirm={handleConfirmLoan}
                loading={loading}
            />
        </div>
    );
}