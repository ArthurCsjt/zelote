# Preparar o Zelote para o aplicativo de celular

## Objetivo e limite desta etapa
Migrar o site existente para TanStack Start no mesmo projeto, preservando o funcionamento e a aparência do Zelote. Esta etapa não cria o aplicativo de celular nem publica nas lojas. O aplicativo será acrescentado em um pedido posterior, depois da migração concluída e validada.

A mudança não é um redesenho: manter a Home, os carrinhos embutidos e os demais menus. Não alterar o visual do login ou do cadastro, não inventar equipamentos, salas ou números e não criar outro modelo de dados.

## O que foi confirmado
- O projeto usa React 18, Vite, React Router e Tailwind 3.
- A navegação atual inclui login, recuperação de senha, Home, inventário, empréstimos, devoluções, agendamento, auditoria, histórico, configurações, impressão e páginas legais.
- As páginas operacionais são protegidas por autenticação em `src/App.tsx`; essa proteção precisa permanecer equivalente.
- A Home já contém cabeçalho próprio e painel de carrinhos embutido. O roteiro existente ainda lista sua validação como pendente; não considerar essa entrega concluída sem testar.
- O projeto está conectado ao Supabase externo existente; não há chave de serviço armazenada, conforme a configuração informada pela plataforma.
- Há quatro funções locais: convite, exclusão de usuário, envio de e-mail de reserva e envio de notificações. A classificação de cada uma será feita após leitura completa, sem presumir que todas podem mudar de lugar.
- Existe instalação pelo navegador, com `vite-plugin-pwa`, um arquivo personalizado `src/sw.ts`, cache, página offline e tratamento de notificações. Não é apenas uma dependência instalada sem uso.
- Leitura por câmera e geração de PDF usam bibliotecas que precisam ser verificadas no novo ambiente.

## Ordem de execução

### 1. Autorizar e conferir o ponto de partida
Ao executar, abrir a aprovação própria da atualização da Lovable. Em seguida, confirmar a elegibilidade e executar a verificação inicial obrigatória. Se a versão atual não passar, interromper antes de converter arquivos e informar a falha encontrada; a correção da versão inicial é uma tarefa separada.

Registrar a navegação, os controles de acesso, os estilos personalizados e as configurações atuais. Preservar cópias dos arquivos e testes substituídos conforme o procedimento oficial.

### 2. Trocar a estrutura sem mudar a experiência
Aplicar a estrutura oficial do TanStack Start e atualizar as dependências correspondentes. Converter os endereços das páginas mantendo seus caminhos, páginas de destino e comportamento de voltar/navegar.

Manter os recursos compartilhados de autenticação, organização, impressão, mensagens e sincronização, com a mesma ordem e configuração. Preservar recuperação de senha e retorno do login com Google.

### 3. Preservar acesso e dados
Inventariar todos os controles de acesso e verificar mecanicamente que nenhuma página protegida ficou pública e que nenhuma condição foi perdida.

Continuar usando a conexão atual com o Supabase. Não copiar dados, não criar outro serviço de armazenamento e não alterar tabelas ou regras de empréstimo apenas por causa da migração.

Examinar as quatro funções e seus chamadores. Transferir apenas as que forem internas e compatíveis com os requisitos de segurança e credenciais. Manter as que precisarem continuar no serviço atual e explicar o motivo. Não apagar funções já publicadas durante esta etapa, para preservar a possibilidade de retorno.

### 4. Preservar a identidade visual
Transportar cores, fontes, bordas, sombras, animações e temas claro/escuro para o novo sistema de estilos. Corrigir diferenças entre versões para conservar a aparência, não para redesenhar as telas.

Manter a Home com seu cabeçalho próprio, os carrinhos dentro da página e os estilos isolados. Comparar a apresentação no computador e no navegador do celular; essa comparação ainda não é o teste de um aplicativo nativo.

### 5. Tratar instalação e notificações com transparência
Seguir o procedimento oficial para o arquivo personalizado de instalação: conservar `src/sw.ts`, os ícones e os metadados de instalação, removendo somente a integração incompatível com a estrutura anterior.

Limitação importante: o arquivo personalizado será preservado, mas deixará de ser gerado automaticamente nessa migração. Usuários que já instalaram o site podem continuar usando a versão antiga armazenada. Funcionamento offline, atualização dessas instalações e notificações não serão declarados preservados sem verificação; a reintegração compatível ficará indicada como pendência separada. Não aplicar uma limpeza automática que apague silenciosamente essa lógica.

### 6. Verificar antes de concluir
- Passar pelas verificações de compilação, tipos, carregamento das páginas no servidor e funcionamento no navegador.
- Executar os testes relevantes, preservando os testes atuais e documentando os que precisarem de adaptação.
- Conferir bloqueio de páginas sem login, navegação pública e tratamento de página inexistente.
- Com uma sessão autorizada disponível, verificar Home, carrinhos, inventário, agendamento, empréstimos, devoluções e permissões. Não simular acesso administrativo nem efetuar exclusões, convites ou movimentações reais só para testar.
- Verificar câmera e PDF; caso o ambiente não permita alguma verificação, informar exatamente o que não foi exercitado.
- Conferir a nova Home e manter sua validação como pendência caso falte uma sessão de teste.

Só mudar a configuração de publicação para a nova estrutura depois das verificações obrigatórias. Manter a conversão em uma alteração reversível pelo histórico da conversa. O site publicado permanece na versão atual até uma nova publicação.

## Detalhes técnicos
Usar os modelos e scripts oficiais de migração. Gerar as páginas em `src/routes`, preservar os provedores no ponto de entrada compartilhado e usar a camada de compatibilidade de navegação para manter os chamadores existentes. Adaptar acessos a recursos exclusivos do navegador e importações de câmera/PDF ao carregamento no servidor. Manter as opções atuais do TanStack Query. Transportar os estilos personalizados com inventário verificável. Registrar a classificação das funções e os resultados das verificações sem desativar a checagem de tipos para ocultar erros.

## Entrega esperada
Site convertido e verificado, com relatório curto do que foi preservado, do que foi realmente testado e das pendências de instalação/notificações ou credenciais. Depois disso, o aplicativo de celular poderá ser acrescentado neste mesmo projeto em um pedido separado, respeitando a disponibilidade apresentada pela Lovable naquele momento.

A migração usa créditos, e não é possível garantir um custo fixo nem que cinco créditos sejam suficientes.
