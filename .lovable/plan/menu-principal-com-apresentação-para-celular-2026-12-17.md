# Menu principal com apresentação para celular

## Objetivo
Alterar somente o menu principal (Home) para você avaliar como o Zelote ficaria no celular, usando a linguagem visual do markdown enviado. Manter o projeto atual: sem migração para TanStack Start, sem aplicativo nativo e sem publicação nas lojas nesta etapa.

## Referências confirmadas
- O markdown apresenta cartões arredondados, números grandes, superfícies claras/escuras e hierarquia de informações. Seus exemplos de receita e sessões não representam o Zelote e não serão copiados.
- A Home atual já contém busca, ações de retirada/devolução, carrinhos embutidos, pendências, atividade recente e equipamentos fixos.
- A página que contém a Home ainda usa o Layout compartilhado. Ajustar apenas a composição do menu para que seu cabeçalho próprio não concorra com outro cabeçalho; manter o Layout das outras telas.

## Como ficará

```text
ZELOTE                     Notificações · Perfil
Colégio

Bom dia, [nome real]
[ Disponíveis ]          [ Em uso ]
[ Aviso de pendências, quando houver ]

[ Nova retirada ]        [ Dar baixa ]
[ Buscar ou bipar equipamento ]

Carrinhos agora
Barra de estados e legenda
Carrinhos com prateleiras, nichos e bandeja

Precisa de ação
Atividade recente
Chromebooks fixos nas salas

Início · Agendamento · Equipamentos · Mais
```

### 1. Cabeçalho e resumo
Simplificar o topo no celular, com marca, notificações e perfil. Mostrar o colégio e uma saudação curta. Destacar Disponíveis e Em uso em dois cartões com números reais, usando as consultas existentes. Diferenciar carregamento, falha de consulta e ausência de equipamentos; não apresentar zero como informação confirmada quando a consulta falhar.

### 2. Ações e navegação
Colocar Nova retirada e Dar baixa juntas, com área confortável para toque, abaixo do resumo. Manter a busca/bipagem existente acessível.

Criar navegação inferior apenas na Home: Início, Agendamento, Equipamentos e Mais. Equipamentos abre o inventário; Mais reúne os demais atalhos existentes. Respeitar as permissões atuais e não criar botões decorativos sem destino. A navegação inferior não será adicionada às telas de destino nesta etapa.

### 3. Carrinhos embutidos e fiéis
Manter o painel dentro da Home, nunca substituí-lo por um botão que abre um modal vazio. Conservar seu próprio desenho: barra segmentada, legenda, identificação dos carrinhos, prateleiras, nichos numerados, cores de estado e bandeja de equipamentos soltos.

Adaptar o espaço disponível sem descaracterizar o desenho: empilhar os carrinhos e permitir rolagem horizontal localizada nas prateleiras quando necessário. Não comprimir os nichos a ponto de ficarem ilegíveis nem alterar as regras de movimentação. Não criar carrinhos ou ocupações fictícias para preencher a apresentação.

### 4. Informações complementares
Empilhar pendências, últimas movimentações e equipamentos fixos em cartões legíveis. Manter os filtros e ações atuais. Aplicar a aparência suave do markdown aos cartões da Home, mas não impor essa aparência aos carrinhos nem às outras telas. Não acrescentar gráficos de vendas, comparações inventadas ou novos cálculos.

### 5. Preservar o restante
Não redesenhar login, cadastro, inventário, empréstimos, devoluções, agendamento ou Dashboard. Não mudar dados armazenados, autenticação, instalação, notificações externas ou regras de negócio. No computador, manter todos os recursos do menu acessíveis e evitar efeitos colaterais dos ajustes de celular.

## Detalhes técnicos
Limitar as alterações à apresentação de `MainMenu`, `HomeHeader`, aos estilos isolados em `.zh-home` e à seleção do Layout em `Index` somente quando a vista atual for o menu. Reutilizar as consultas, os serviços e os destinos existentes. Usar o markdown como referência visual, sem instalar outro conjunto de gráficos nem substituir o sistema de estilos do projeto.

Prever espaço inferior para a navegação fixa e a área segura do aparelho. Garantir foco visível, rótulos nos ícones, controles de pelo menos 44px e ausência de rolagem horizontal da página inteira. A rolagem dos nichos deve ficar restrita ao painel dos carrinhos.

## Verificação e entrega
Verificar a Home no navegador em larguras de celular e no computador, nos temas claro e escuro. Exercitar busca, perfil, navegação inferior, atalhos e filtros sem registrar empréstimos ou movimentações reais apenas para testar. Confirmar que o login e as telas de destino continuam com sua apresentação anterior.

Executar as verificações de código e os testes relevantes. Para verificar a Home protegida, usar uma sessão autorizada disponível; se não houver, informar a limitação e não declarar a apresentação autenticada validada.

A entrega desta etapa é somente o menu principal adaptado para avaliação visual na prévia. A migração e o aplicativo de celular ficam fora deste plano.
