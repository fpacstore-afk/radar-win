# Validação da fonte pública Deriv

Revisão de 24/12/2026. Esta validação comprova consultas de dados e bloqueios do software; não mede rentabilidade ou taxa de acerto.

## Consultas reais, somente leitura

Foram consultados o catálogo, horários, contratos, histórico de candles de 300 segundos, ticks e propostas indicativas no canal oficial `wss://api.derivws.com/trading/v1/options/ws/public`. Não foram usadas credenciais, conta, OTP, compra ou venda.

- O catálogo retornou `frxEURUSD` para EUR/USD. CALL/PUT intradiário informou duração mínima de 15 minutos. Uma proposta de 300 segundos foi recusada com `ContractBuyValidationError`. O painel mostrou cotação atual e bloqueou a entrada por incompatibilidade de cinco minutos.
- `R_100` (Volatility 100, índice sintético Deriv) informou suporte a CALL/PUT de 300 segundos e retornou propostas para ambas as direções. O lucro líquido foi calculado a partir de `payout` e `ask_price`; não se fixou um percentual anunciado.
- O Chrome executou o adaptador nativo e mostrou preço público com horário, identificação de estudo sem conta e aviso de que o instrumento não é WIN/B3. Fora do fechamento de 15 minutos, manteve **Aguardar** e os preços de entrada em branco.
- Trocar o instrumento e desconectar na análise atualizou o painel. Após desconexão, a cotação pública desapareceu, a entrada ficou `—` e a razão indicou fonte não conectada.

O teste direto em Python recebeu dados do canal. Uma tentativa independente de conexão nativa Node não concluiu no prazo de 25 segundos; ela não é contada como validação bem-sucedida. O teste real do cliente desta revisão foi feito no navegador. Rede, região, horário e mudanças do provedor podem afetar a disponibilidade futura.

## Verificação automatizada

`node --test`: **27 testes passaram**, incluindo motor histórico e cenários de teste da integração. A sintaxe dos módulos alterados e `git diff --check` passaram. O transporte de teste usa respostas artificiais identificadas no código; elas não são resultados de mercado nem ficam disponíveis como fonte do painel.

Cobertura adicional: lista de requisições apenas de leitura; nenhum token/ordem; distinção FX/sintético/OTC; recusa de duração incompatível; payout líquido por direção e valor exato; candles fechados; horários da fonte; orçamento fictício separado; persistência da desconexão; bootstrap e encerramento do canal.

## Limites que permanecem

Não foi aberta conta Deriv. Não se comprovou elegibilidade do produto para residência brasileira, execução, liquidação em conta ou saque. Não houve sinal seguido prospectivamente até o resultado; não há taxa de acerto real. Preço/proposta públicos não são uma ordem aceita nem promessa de payout disponível após execução manual.

WIN continua sem ponte autorizada. O diagnóstico PowerShell não foi executado em Windows e o NTSL não foi compilado no Profit; conta Sim e comparação candle a candle continuam pendentes. Não foi ativada automação nem enviada ordem real.

## Documentação oficial

- [Portal de desenvolvedores e índice de documentação](https://developers.deriv.com/llms.txt).
- Esquemas oficiais de requisição: [histórico](https://developers.deriv.com/schemas/ticks_history_request.schema.json), [contratos](https://developers.deriv.com/schemas/contracts_for_request.schema.json) e [proposta](https://developers.deriv.com/schemas/proposal_request.schema.json).

O estado da publicação deve ser conferido no PR e nas execuções de Pages; este relatório de validação local não declara uma versão publicada antes do merge.
