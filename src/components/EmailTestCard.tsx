import logger from '@/utils/logger';
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Mail, Loader2, Send, AlertCircle } from 'lucide-react';
import { GlassCard } from './ui/GlassCard';
import { Input } from './ui/input';
import { Label } from './ui/label';

export const EmailTestCard: React.FC = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);

  const isValidEmail = (input: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(input);
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newEmail = e.target.value;
    setEmail(newEmail);
    if (newEmail && !isValidEmail(newEmail)) {
      setEmailError('Formato de e-mail inválido.');
    } else {
      setEmailError(null);
    }
  };

  const handleSendTestEmail = async () => {
    if (!isValidEmail(email)) {
      setEmailError('Por favor, insira um e-mail válido.');
      return;
    }
    
    setIsLoading(true);
    
    const testPayload = {
      toEmail: email,
      professorName: "Arthur Alencar (Teste)",
      subject: "Aula de Informática - 3º Ano A",
      date: "25/12/2024",
      time: "10h00",
      quantity: 15,
    };

    try {
      const { data, error } = await supabase.functions.invoke('send-reservation-email', {
        body: testPayload,
        headers: {
          'Authorization': `Bearer ${await supabase.auth.getSession().then(s => s.data.session?.access_token)}`,
        }
      });

      if (error) throw error;

      toast({
        title: "E-mail de Teste Enviado!",
        description: `Verifique a caixa de entrada de ${email}. Resend ID: ${data.resendId}`,
        variant: "success",
      });

    } catch (e: any) {
      logger.error("Erro ao enviar e-mail de teste:", e);
      toast({
        title: "Falha no Envio de Teste",
        description: e.message || "Verifique a chave RESEND_API_KEY e o log da Edge Function.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const isButtonDisabled = isLoading || !isValidEmail(email);

  return (
    <section className="rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 space-y-4">
      <header className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-light-primary/10 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary flex items-center justify-center shrink-0">
          <Mail className="h-5 w-5" />
        </div>
        <div className="space-y-0.5">
          <h3 className="text-base font-bold tracking-tight">Teste de envio de e-mail (Resend)</h3>
          <p className="text-xs opacity-65">
            Dispare um e-mail de confirmação de agendamento para verificar a integração com o Resend.
          </p>
        </div>
      </header>

      <div className="flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="test-email" className="text-xs font-semibold">
            E-mail de destino
          </Label>
          <Input 
            id="test-email"
            type="email"
            value={email}
            onChange={handleEmailChange}
            placeholder="exemplo@dominio.com"
            className={`h-10 rounded-xl bg-background text-sm ${emailError ? 'border-destructive' : ''}`}
          />
          {emailError && (
            <p className="text-xs text-destructive flex items-center gap-1">
              <AlertCircle className="h-3 w-3" />
              {emailError}
            </p>
          )}
        </div>
        <Button 
          onClick={handleSendTestEmail}
          disabled={isButtonDisabled}
          className="h-10 px-4 rounded-xl text-xs font-semibold shrink-0"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              Enviando...
            </>
          ) : (
            <>
              <Send className="mr-1.5 h-3.5 w-3.5" />
              Enviar teste
            </>
          )}
        </Button>
      </div>
    </section>
  );
};