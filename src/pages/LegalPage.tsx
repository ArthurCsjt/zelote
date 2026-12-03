import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

export const LegalPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const isPrivacy = location.pathname.includes('privacidade');

  return (
    <div className="min-h-screen bg-background text-foreground p-6 md:p-12">
      <div className="max-w-3xl mx-auto space-y-6">
        <Button variant="ghost" onClick={() => navigate(-1)} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Button>

        <h1 className="text-2xl font-black">
          {isPrivacy ? 'Política de Privacidade (LGPD)' : 'Termos de Uso — Zelote'}
        </h1>

        {isPrivacy ? (
          <div className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <p>
              O Zelote coleta apenas os dados estritamente necessários para a gestão de empréstimos,
              agendamentos de salas e inventário de equipamentos escolares (nome, e-mail institucional
              e registros de movimentação).
            </p>
            <p>
              Os dados de cada instituição são isolados por organização e utilizados exclusivamente
              para operação interna da escola contratante, em conformidade com a Lei Geral de Proteção
              de Dados (LGPD — Lei nº 13.709/2018).
            </p>
          </div>
        ) : (
          <div className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <p>
              O acesso ao sistema Zelote é restrito a usuários autorizados pela respectiva instituição
              de ensino. Cada organização é responsável pela gestão de seus usuários, salas e
              equipamentos cadastrados.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default LegalPage;
