import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription,
  DialogFooter
} from './ui/dialog';
import { AlertTriangle } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { useDatabase } from '@/hooks/useDatabase';
import { GlassCard } from './ui/GlassCard'; // Importando GlassCard

export function AdvancedSettings() {
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [confirmationText, setConfirmationText] = useState('');
  const { deleteAllStudents, loading } = useDatabase();

  const handleDeleteClick = () => {
    setIsDeleteModalOpen(true);
    setConfirmationText('');
  };

  const handleConfirmDelete = async () => {
    if (confirmationText !== 'APAGAR TODOS OS ALUNOS') {
      toast({
        title: "Confirmação incorreta",
        description: "Digite exatamente a frase solicitada para confirmar.",
        variant: "destructive",
      });
      return;
    }

    const success = await deleteAllStudents();
    if (success) {
      setIsDeleteModalOpen(false);
      setConfirmationText('');
    }
  };

  const isConfirmationValid = confirmationText === 'APAGAR TODOS OS ALUNOS';

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-red-500/30 bg-background/80 dark:bg-background/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <h4 className="text-sm font-bold text-red-600 dark:text-red-400 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Reiniciar cadastros de alunos
          </h4>
          <p className="text-xs opacity-75 leading-relaxed">
            Apaga permanentemente todos os alunos cadastrados no sistema (geralmente usado no fim do ano letivo antes de importar a nova lista). Esta ação não pode ser desfeita.
          </p>
        </div>
        <Button 
          variant="destructive" 
          size="sm"
          onClick={handleDeleteClick}
          className="h-9 px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          Apagar todos os alunos
        </Button>
      </div>

      <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <DialogContent className="sm:max-w-[440px] rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant">
          <DialogHeader className="space-y-3">
            <DialogTitle className="text-red-600 dark:text-red-400 flex items-center gap-2 text-base font-bold">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              Confirmar exclusão permanente
            </DialogTitle>
            <DialogDescription className="space-y-3 text-left">
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25">
                <p className="text-xs font-semibold text-red-700 dark:text-red-300">
                  Atenção: esta ação é irreversível.
                </p>
                <p className="text-xs opacity-80 mt-0.5">
                  Todos os registros de alunos serão removidos permanentemente do banco de dados.
                </p>
              </div>
              <p className="text-xs text-foreground">
                Para confirmar, digite exatamente{" "}
                <code className="bg-muted px-1.5 py-0.5 rounded-md font-mono text-[11px] font-semibold">
                  APAGAR TODOS OS ALUNOS
                </code>{" "}
                no campo abaixo.
              </p>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-1">
            <Label htmlFor="confirmation" className="text-xs font-semibold">Confirmação</Label>
            <Input
              id="confirmation"
              value={confirmationText}
              onChange={(e) => setConfirmationText(e.target.value)}
              placeholder="Digite APAGAR TODOS OS ALUNOS"
              className="h-10 rounded-xl text-sm"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button 
              variant="outline" 
              onClick={() => setIsDeleteModalOpen(false)}
              className="rounded-xl text-xs font-semibold"
            >
              Cancelar
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleConfirmDelete}
              disabled={!isConfirmationValid || loading}
              className="rounded-xl text-xs font-semibold"
            >
              {loading ? 'Excluindo...' : 'Confirmar exclusão'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}