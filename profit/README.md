# Candidato NTSL para backtest no Profit

`RadarWIN_Backtest_15m.ntsl` é um **candidato ainda não compilado no Profit**. A revisão local e os testes JavaScript não demonstram compatibilidade com o compilador, fills corretos ou desempenho de mercado. Esta sessão Cloud é Linux, sem Profit; o usuário fará a compilação no Windows e informará o painel de erros. Não habilitar **Automação** nem usar conta real.

## Compilação em conta Sim

1. Confirme a conta **Sim**, o contrato WIN e o vencimento. Crie uma **estratégia de execução** no Editor de Estratégias; copie o arquivo inteiro e clique **Compilar**. Informe a versão do Profit e o texto completo do painel **Compilação**, com linhas e colunas. Compilar não exige ativar automação.
2. Só depois de compilar sem erros, abra o gráfico do contrato confirmado em **15 minutos**. Configure o backtest para avaliar no **fechamento do candle**; registre como a versão instalada executa ordens a mercado (fechamento ou abertura seguinte). O JS entra na abertura seguinte de 5 min.
3. Registre período, quantidade de barras carregadas, tipo de volume, parâmetros, custos, derrapagem, modelo de execução e quantidade máxima. Não aumente banca ou risco apenas para forçar negócios. Confirme no painel de execução se a quantidade definida no código não foi limitada pela plataforma.
4. Confira primeiro um trecho curto: médias, VWAP, ATR, sinal, quantidade, preço e horário de entrada; depois a **primeira barra com posição**, stop, alvo e encerramento. Confira compra, venda, zero contratos, gap, stop e alvo na mesma barra e virada de sessão. Preserve o relatório; nenhuma posição deve atravessar a sessão.
5. Compare com `engine.js` usando **EMA + VWAP (original)**, mesmo contrato, início do histórico e parâmetros. O site começa na regra **filtrada**; ela não foi portada. Exporte candles de **5 minutos** para comparar os cálculos; o backtest NTSL pode ser executado sem CSV.

Com banca de R$500, risco de 1% e stop de 100 pontos, o teto é R$5 enquanto um contrato arrisca R$20 antes de custos: **zero contratos** é o resultado esperado. Os padrões Banca=1000 e RiscoPct=1 também bloqueiam um contrato com stop de 100. Separe sinais de operações permitidas. Nenhuma taxa de acerto real foi medida.

## Ajustes desta revisão

- EMA 9/20 com semente no primeiro fechamento carregado, igual à fórmula do JS; mínimo de 25 barras de 15 min (75 candles de 5 min completos).
- ATR14 por média **simples** de true ranges e bloqueio de ATR abaixo de 10. `StopPontos=0` usa 0,65 × ATR, mínimo de 20 pontos; `AlvoPontos=0` usa 1,5 × stop. Padrões manuais de 100/200 pontos iguais aos da interface.
- Arredondamento de distâncias não negativas por `Floor(x + 0.5)`, compatível com `Math.round` do JS inclusive no meio tick; não depende do desempate de `Round` da plataforma.
- VWAP acumulada usando a barra anterior para evitar somar novamente em reavaliações. `QuantityVol(False, False)` substitui `Volume`, que representa volume **financeiro** no Profit; o CSV precisa conter volume em quantidade correspondente.
- Custo por contrato e saldo de limite diário entram no dimensionamento, com `Floor` para quantidade inteira. `Banca`, `PerdaHoje` e `LimiteDiario` são **manuais**; não consultam nem acompanham saldo ou perdas da conta.
- Distâncias de stop/alvo são escolhidas quando a entrada é solicitada; saídas especificam a quantidade da posição. O ramo de proteção foi separado do ramo de entrada, para ser avaliado quando o Profit já reconhecer a posição.
- Stop-limit com offset explícito (padrão 5 pontos). Isso permite alguma tolerância, sem garantir fill nem limitar a perda real ao valor planejado.

## Diferenças que permanecem

| Tema | `engine.js` | Candidato NTSL |
| --- | --- | --- |
| Base | Candles de 5 min agregados em trios completos | Gráfico nativo de 15 min; conferir lacunas e barras parciais |
| VWAP | Soma do preço típico de cada barra de 5 min × quantidade | Preço típico de 15 min × quantidade; **não é matematicamente igual** |
| Sessão | Data UTC dos timestamps | `Date` do gráfico; conferir fuso e sessão |
| Horários | Sem janela horária explícita; horizonte contínuo de 12 barras de 5 min na mesma data | `Inicio/FimEntradas` filtram a abertura da barra; saída por horário, sem limite de uma hora por operação |
| Fills | Abertura seguinte, resolução em 5 min; stop prevalece se stop e alvo tocam juntos | Modelo do Profit em 15 min; prioridade intrabar e gap precisam ser conferidos |
| Custos e derrapagem | Backtest deduz custo e derrapagem por lado | `CustoContrato` só dimensiona; configurar despesas e slippage no Profit |
| Banca e perdas | Backtest atualiza banca e soma perdas fechadas no dia | Valores manuais fixos; não recompõe banca/perdas durante o backtest |
| Atualidade | Bloqueio de dados antigos e candle aberto | Histórico do Profit; candidato não é monitor ao vivo |
| Filtros | Regra original ou ADX/RSI/candle/distância da VWAP | Somente regra original |

**Não há paridade entre os resultados dos dois backtests.** EMA e ATR só são comparáveis se os candles, início e agregação forem idênticos. O histórico mínimo não corrige uma semente diferente causada por carregar outro período.

## Conferência de sinais JavaScript

Com o CSV real preparado conforme `CONECTAR_DADOS.md`, gere uma referência por fechamento de 15 min (não é simulação de fills):

```bash
node profit/reference.mjs --input=wing27-5m.csv --bank=500 --risk=1 --stop=100 --target=200 --fee=0 --margin=155 --maxContracts=1 --dailyLoss=0 --dailyLimit=50 > referencia-js.json
```

O JSON inclui o status e motivo, EMA, ATR, VWAP de 5 min e a aproximação VWAP de 15 min usada pelo NTSL. Ele preserva também os períodos de aguardar. A banca e perdas são constantes nessa referência; nenhuma ordem é enviada. A hora de decisão é o fechamento dos 15 min; `barOpenTime` é a abertura da barra do gráfico Profit. Para simular as operações JS use `replay.mjs`.

## Riscos ainda a validar no Profit

`HasPosition` pode reconhecer o fill apenas em outra avaliação: **a proteção da primeira barra continua pendente de teste**. Verifique a persistência das distâncias de stop/alvo e se as saídas cobrem toda a posição. Não considere o ramo independente uma garantia de stop imediato.

`ClosePosition` é solicitada a partir da barra cuja abertura é `SaidaHorario` (17h por padrão). O pedido depende de haver execução e liquidez; não garante zeragem antes do encerramento. Stops são stop-limit e podem ficar sem execução em gaps. O offset não equivale à derrapagem por lado do JS.

Referências oficiais consultadas: [documentação NTSL](https://ajuda.nelogica.com.br/hc/pt-br/articles/360046443212-Documenta%C3%A7%C3%A3o-NTSL-Compilado-de-fun%C3%A7%C3%B5es-e-instru%C3%A7%C3%B5es-de-usabilidade) e [Manual NTSL](https://downloadserver-cdn.nelogica.com.br/content/profit/manual_ntsl/ManualNTSL.pdf), incluindo `QuantityVol`, `Floor`, `PositionQty` e funções de saída. A disponibilidade na versão instalada precisa ser confirmada pelo compilador.
