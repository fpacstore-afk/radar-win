# Entradas, saídas e dados — pesquisa para o Radar

Pesquisa em fontes primárias consultadas em 24/12/2026. As regras operacionais abaixo não demonstram vantagem estatística da estratégia EMA/RSI/ADX. Não há taxa de acerto real medida.

## WIN não é o Ibovespa à vista

O mini futuro WIN representa um contrato com vencimento específico. Segundo a B3, cada ponto vale **R$ 0,20 por contrato**, a variação mínima de preço é **5 pontos** (R$ 1 por contrato), o lote padrão é um contrato e os vencimentos são em meses pares. A data de vencimento é a quarta-feira mais próxima do dia 15, ajustada quando não houver sessão. O adaptador precisa informar o vencimento efetivo, inclusive calendário, e não misturar séries de contratos.

- Compra: cenário de ganho se o preço de saída ficar acima da entrada. Venda: cenário de ganho se o preço cair.
- Resultado bruto: `(saída − entrada) × direção × R$ 0,20 × contratos`, com direção +1 na compra e −1 na venda. Custos e derrapagem reduzem o resultado.
- Exemplo meramente aritmético: stop de 100 pontos representa R$ 20 por contrato antes de despesas; alvo de 200 pontos representa R$ 40 brutos. Margem de garantia não é limite de perda.
- Compra usa a referência atual de **ask**, e venda a de **bid**. O fechamento do candle não é uma promessa de preço executável. Stop e alvo acompanham a referência atual de entrada; o painel reserva despesas e derrapagem no dimensionamento.
- Gaps, falta de liquidez e ordens stop-limit sem execução podem fazer a perda superar o valor planejado. O site não envia stop, alvo ou ordem: mostra referências para conferência e execução manual.

Fonte: [especificação oficial do mini futuro de Ibovespa, B3](https://b3.com.br/pt_br/produtos-e-servicos/negociacao/renda-variavel/futuro-mini-de-ibovespa.htm).

## Binárias de cinco minutos

Uma opção binária liquida uma condição definida pelo contrato no vencimento; não é uma posição WIN com alvo em pontos. O preço aceito de entrada, a cotação usada para liquidação, o horário e o payout precisam ser os da **mesma plataforma e do mesmo ativo**. EUR/USD normal e EUR/USD OTC são instrumentos distintos para esta integração. Uma cotação pública de FX não substitui automaticamente a cotação da plataforma.

Existem duas formas diferentes de interpretar cinco minutos:

| Regra | Referência de tempo | Tratamento no painel |
| --- | --- | --- |
| Vencimento fixo | Ex.: encerra às 10:05; entrar às 10:00:08 deixa menos de 5 min | Mostra o horário fixo e o limite de entrada informado pela plataforma; aceita apenas o próximo fechamento de 5 min |
| Duração móvel | 300 segundos depois da execução aceita | Mostra **5 min após execução**, sem inventar um vencimento confirmado antes do clique |

O backtest por OHLC de um candle pressupõe entrada na abertura e saída no fechamento; ele **não valida** preço aceito ou vencimento móvel após um clique real. A regra atual usa confirmação de 15 minutos; “5 minutos” descreve o horizonte da operação, não uma promessa de novo sinal a cada cinco minutos.

### Payout não é assertividade

Aqui, `payoutNet=0.87` significa lucro líquido de 87% do valor aplicado quando há acerto, além da devolução do principal conforme contrato. Com valor aplicado de 10 unidades monetárias, o lucro é 8,70; o retorno total seria 18,70. Em uma perda integral, o resultado é −10.

Se ganhos pagam `valor × payout` e perdas consomem o valor integral, a taxa de equilíbrio entre resultados resolvidos é `1 / (1 + payout)`. Para 87%, é aproximadamente **53,48%**. Esse número é uma conta de equilíbrio, **não** uma taxa de acerto medida nem uma probabilidade do sinal. Não demonstra expectativa positiva da regra.

Empates, reembolsos, valor mínimo, moeda e disponibilidade do payout variam por contrato. A fonte deve informar a regra efetiva. O estudo histórico aceita perda ou devolução integral em empate; se houver reembolso parcial ou outra liquidação, o modelo atual precisa de adaptação antes de comparar resultados. Não se deve usar banca em reais para dimensionar uma conta em dólares sem uma conversão explícita: o painel mantém bancas e moedas separadas.

Fontes primárias: [CFTC/SEC — Binary Options and Fraud](https://www.cftc.gov/LearnAndProtect/AdvisoriesAndArticles/fraudadv_binaryoptions.html) e [boletim conjunto em PDF](https://www.sec.gov/investor/alerts/ia_binary.pdf). As fontes explicam a liquidação, payout fixo e variantes de reembolso; não homologam uma plataforma específica. A Deriv foi escolhida provisoriamente apenas para estudo técnico com dados públicos; a comparação solicitada pelo usuário está em [COMPARACAO_PLATAFORMAS.md](COMPARACAO_PLATAFORMAS.md). A API pública aceitou R_100 por 300 segundos e recusou EUR/USD de cinco minutos no teste desta revisão; não se substitui FX por sintético sem identificação explícita. Veja [VALIDACAO_DERIV.md](VALIDACAO_DERIV.md). Regra de vencimento e uso de OTC dependem do produto escolhido.

## O que torna o sinal atual

Mudar o gráfico de lugar não conecta dados. A tela principal precisa receber continuamente candles **fechados**, bid/ask ou preço atual, relógio, sessão e termos do contrato. Na implementação:

- A análise ocorre em Web Worker enquanto o painel está aberto; a tela `analise.html` pode ficar fechada.
- A confirmação continua no fechamento de 15 min. A janela manual de referência é de **10 segundos**, também limitada pela validade do preço/payout e pelo corte de entrada da plataforma. Isso é uma regra conservadora de interface, ainda sem medição de latência real.
- Snapshot, preço e payout com 10 segundos ou mais de idade são recusados. Relógios adiantados além de dois segundos, último candle ausente, sessão fechada, contrato vencido e fonte incompatível também bloqueiam.
- Após vencer a janela, faltar dados, cair a conexão ou falhar o processamento, a indicação volta a **Aguardar** e os preços de entrada/saída são limpos.
- CSV, replay e demonstração não liberam entradas na tela principal. Permanecem na análise histórica.

## Viabilidade da conexão

A Nelogica documenta a ProfitDLL como produto comercial de dados/roteamento, para **Windows e aplicação 64 bits**, com licença e código de ativação válidos. O Profit instalado não prova que essa licença exista. Este projeto usa apenas a possibilidade de **leitura de dados**; não implementa roteamento de ordens.

Uma solução possível é um adaptador privado no Windows, conectado a uma fonte autorizada, que agregue negócios em candles e forneça snapshots ao navegador. Alternativas RTD/DDE dependem do produto, assinatura e campos disponíveis; o acesso do usuário ainda não foi confirmado. A integração binária depende da API ou exportação oficial da plataforma, sem extrair cotações de widgets nem usar APIs não autorizadas.

Fonte: [Nelogica — Introdução ao Produto DLL Real Time](https://ajuda.nelogica.com.br/hc/pt-br/articles/11166353435035-Introdu%C3%A7%C3%A3o-ao-Produto-DLL-Real-Time). Contrato técnico e limitações atuais em [DADOS_TEMPO_REAL.md](DADOS_TEMPO_REAL.md).

**Estado atual:** existe um cliente de leitura e validação para snapshots, mas não foi conectado um fornecedor real. Nenhuma plataforma, assinatura ou licença foi contratada nesta tarefa. Os testes sintéticos validam o software, não desempenho financeiro nem latência em mercado real.
