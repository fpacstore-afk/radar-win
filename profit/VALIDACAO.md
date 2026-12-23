# Registro de validação — 23/12/2026

Base recuperada: `c7f492b` (`main`). Esta revisão prepara a compilação pelo usuário no Windows; o ambiente Cloud disponível é Linux e não contém Profit. **Não houve compilação NTSL nem backtest executado no Profit nesta sessão.** Nenhum dado real de mercado foi fornecido, nenhuma taxa de acerto foi medida, nenhuma automação foi ativada e nenhuma ordem financeira foi enviada.

## Verificações locais

- `node --test`: 10 testes passaram (7 existentes e 3 novos). Cobrem o bloqueio WIN entre fechamentos de 15 min, referências de EMA/ATR com resultado matemático conhecido, dimensionamento bloqueado com banca de R$500 e geração de cenários sem estatísticas de desempenho.
- `node --check app.js` e `git diff --check`: passaram.
- `profit/reference.mjs` foi executado com fixture sintética identificada: 76 referências de fechamento, todas bloqueadas pelo limite de risco informado. Isso verifica o exportador, não desempenho real nem execução NTSL.
- Revisão das funções NTSL confrontada com o manual oficial (`QuantityVol`, `Floor`, `PositionQty` e ordens de saída); **não equivale a compilação**.

## Interface publicada

Endereço observado: https://fpacstore-afk.github.io/radar-win/ (navegação também para `#operacao`). HTML e recurso NTSL retornaram HTTP 200. Fluxos executados em Chrome Cloud na publicação existente da base recuperada:

- Estado inicial sem dados e sem taxa de acerto.
- Recusa de CSV com preço WIN fora do tick de 5 pontos.
- Importação de 300 candles **sintéticos**, rotulados como teste funcional; gráfico renderizado, datas exibidas e aviso de dados atrasados. Análise permaneceu em **Aguardar**, zero contratos e amostra insuficiente.
- Mudança para binárias não reutilizou os candles WIN; importação com declaração WING27 foi recusada porque o ativo selecionado era EUR/USD. Retorno ao WIN preservou seu histórico.
- Registro local de teste de R$0 com observação sintética, exportação CSV e conferência do conteúdo. O registro foi removido ao final; o diário ficou vazio.
- A captura de console consultada exibiu mensagens da extensão do navegador; não foram observados erros atribuídos ao aplicativo nos fluxos exercitados. Não foi uma auditoria completa de console/rede.

## Revisão local da interface

Servidor temporário na porta 3000, respondendo HTTP 200 em loopback e no endereço não loopback do ambiente. Em Chrome, uma fixture sintética recente com 76 candles confirmou **Aguardar — fechamento do próximo candle de 15 minutos**, corrigindo o cenário em que a interface liberava análise entre esses fechamentos.

A troca WIN → EUR/USD → WIN confirmou que a mensagem de status acompanha o mercado ativo. O painel local informa explicitamente que o NTSL é candidato ainda não compilado. As alterações desta revisão ainda não foram publicadas no GitHub Pages; a publicação testada e o candidato local são estados distintos.

## Pendências para o Profit Sim

- [ ] Receber versão do Profit e painel completo da compilação do arquivo revisado.
- [ ] Confirmar contrato, período, fuso, volume em quantidade e barra de 15 min fechada.
- [ ] Conferir EMA, ATR, aproximação da VWAP e quantidade contra `reference.mjs`, incluindo períodos de aguardar.
- [ ] Validar primeira barra com posição, persistência de stop/alvo e quantidade integral nas saídas.
- [ ] Conferir fechamento/abertura seguinte, stop/alvo na mesma barra, gaps, slippage e custos no relatório do Profit.
- [ ] Confirmar que não houve posição atravessando a sessão.
- [ ] Medir resultados somente com histórico real identificado; manter as diferenças de VWAP e execução separadas.

O procedimento e as diferenças remanescentes estão em `README.md` desta pasta. O usuário se dispôs a compilar no próprio Windows e informar os erros; esse retorno é o próximo bloqueio concreto.
