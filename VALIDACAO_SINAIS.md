# Verificação do painel de sinais

Revisão separando `index.html` e `analise.html`, a partir do main `3dff287`. Esta verificação usa dados sintéticos e não mede assertividade financeira.

## Evidência automatizada

`node --test`: **20 testes aprovados**, incluindo a suíte existente e os casos novos:

- WIN usa ask/bid atual e mantém stop/alvo em ticks; dimensionamento reserva despesas e derrapagem.
- Fonte ausente, CSV, demo, falha de rede ou provedor não confirmado não liberam entradas.
- Fonte/preço/payout vencidos, relógio incompatível, mercado fechado, contrato vencido, tick inválido, lacuna e preço afastado bloqueiam o sinal.
- Janela vencida limpa a entrada, inclusive se o preço continuar sendo atualizado.
- Binárias usam payout, moeda, preço e empate do contrato; distinguem vencimento fixo de duração móvel e bloqueiam mínimos incompatíveis com o risco.
- A moeda/banca binária não reutiliza a banca WIN.
- O replay histórico distingue empate com devolução de uma perda; devolução não é contada como acerto.

As checagens de sintaxe incluem os novos módulos e o Web Worker. Esses testes não compilam NTSL nem homologam fornecedores.

## Navegador Cloud

Servidor de teste na porta 3001, com HTTP 200 em loopback e no endereço não loopback do ambiente. A porta 3000 já tinha um listener sem resposta; ele foi preservado.

- Tela principal apresentou dois cartões, sem gráficos, formulários ou backtests e sem fonte configurada: ambos em **Aguardar**, com preços limpos.
- Área de análise manteve gráficos, parâmetros, diário, estudo histórico e configuração de fontes.
- Formulário recusou endpoint HTTP externo; endereço local inexistente foi salvo apenas como teste e o worker retornou **HTTP 404**, mantendo a entrada bloqueada.
- Salvar/desconectar na análise atualizou o painel já aberto na outra aba; a fonte de teste foi desconectada ao final.
- Configuração de estudo em USD apresentou risco em USD e alterou o rótulo do diário; os campos WIN ficaram separados.
- Importação de 90 candles FX sintéticos foi aceita no laboratório, com dados antigos, zero operações e amostra insuficiente. O painel principal permaneceu sem sinal ao vivo.
- Marcar OTC mudou o ativo para `EUR/USD-OTC` e não reutilizou os candles normais. A seleção foi restaurada após a conferência.
- Não foram observados erros do aplicativo no trecho de console consultado do painel principal; mensagens de extensão foram separadas. Não constitui auditoria completa do navegador.

## Limites da entrega

**Nenhum feed real foi conectado.** O usuário confirmou ter somente o Profit instalado e pediu ajuda para escolher a plataforma binária. A escolha técnica provisória para estudo/demo é Deriv, conforme COMPARACAO_PLATAFORMAS.md; não há recomendação de depósito real. A disponibilidade de dados, o produto, o uso de OTC e a regra de cinco minutos permanecem pendentes de confirmação. O cliente de snapshots está implementado; o adaptador autorizado e a conexão efetiva permanecem pendentes. Metadados de fonte são declarações do adaptador, não prova independente de autenticidade.

Não foram medidos desempenho em mercado, latência real, execução manual, liquidação da plataforma ou validade prospectiva dos sinais. A revisão NTSL anterior continua sem compilação no Profit. Nenhuma automação de negociação ou envio de ordens foi implementado nesta revisão.
