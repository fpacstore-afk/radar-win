# Radar WIN — painel de sinais e análise

Aplicativo educativo com painel de cenários condicionais e laboratório separado. **Não envia ordens nem promete rentabilidade.** A conexão pública Deriv recebe preços, candles e propostas indicativas de CALL/PUT de 300 segundos, sem conta ou token. A banca desse estudo é fictícia em USD. WIN ainda exige uma fonte autorizada no Windows; ter o Profit instalado não conecta o site.

## Tela principal e análise

`index.html` mostra os cartões de sinais; `analise.html` reúne CSV, gráficos, parâmetros, diário e fontes. Um Web Worker processa os dados enquanto o painel está aberto, mesmo com a análise fechada. Dados desatualizados ou incompatíveis mantêm **Aguardar**, e CSV não libera entradas atuais.

Na análise, escolha **Deriv pública · estudo sem conta** e **Usar dados públicos Deriv**. Novas instalações usam esse estudo por padrão; uma desconexão previamente salva é respeitada. O Volatility 100 é sintético da Deriv, **não é WIN/B3 nem EUR/USD OTC**. No teste real da API, EUR/USD não aceitou cinco minutos (mínimo intradiário informado: 15 min); o painel bloqueia instrumentos incompatíveis, sem trocar a duração silenciosamente. Uma cotação atual não significa que haja cenário técnico de entrada.

Consulte [dados em tempo real](DADOS_TEMPO_REAL.md), [validação da Deriv](VALIDACAO_DERIV.md), [pesquisa operacional](PESQUISA_OPERACOES.md), [comparação de plataformas](COMPARACAO_PLATAFORMAS.md) e [conexão Profit no Windows](CONECTAR_PROFIT_WINDOWS.md). A escolha técnica da Deriv para estudo não homologa depósito, conta real ou oferta ao residente brasileiro.

## Iniciar

Execute `python3 -m http.server 3000` nesta pasta e abra `http://localhost:3000` em um navegador moderno. Módulos JavaScript podem não funcionar ao abrir o arquivo diretamente. Importe um CSV de candles OHLCV reais do WIN, com colunas `time,open,high,low,close,volume` em ordem cronológica e horários explícitos. Consulte o estado de origem e horário do último candle antes de usar qualquer análise. Sem histórico suficiente ou com dados desatualizados, a análise deve indicar **aguardar**. Os dados da banca e diário ficam apenas no armazenamento deste navegador; exporte cópias regularmente. Não registre senhas nem tokens neste app.

Execute `node --test` para validar o motor. O projeto não requer instalação de pacotes para uso local.

Leia também [melhorias, pesquisas e próximos testes](MELHORIAS.md). A regra filtrada (ADX, RSI, confirmação do candle e distância da VWAP) é opcional e experimental; compare com a regra original na parte final do arquivo. O backtest entra na abertura seguinte, inclui derrapagem configurável e descarta entradas sem uma hora contínua na mesma sessão. Isso não demonstra superioridade sem histórico real independente.

## Método e limites

A lógica transparente cruza tendência por médias exponenciais, VWAP e volatilidade ATR, com confirmação apenas em candles de 15 minutos fechados. Um preço de entrada sugerido, stop e alvo são **cenários de estudo**, arredondados ao incremento de 5 pontos. O tamanho máximo de posição vem de `banca × percentual de risco`, dividido por `distância ao stop × R$ 0,20 + custo estimado por contrato`. Resultado de um backtest depende de custos, spread, execução e período. Nunca transforme um índice de acertos observado em “certeza” de uma próxima operação. A taxa histórica exibida pelo protótipo é descritiva do arquivo importado; não constitui validação fora da amostra. Valide cronologicamente antes de interpretar qualquer taxa como probabilidade.

Dados em tempo real exigem licença e um adaptador autorizado: a ProfitDLL da Nelogica é uma biblioteca comercial Windows x64, separada do aplicativo Profit comum. Um site estático no GitHub Pages não executa essa DLL nem guarda credenciais com segurança. Para produção, haverá um serviço Windows autenticado que agrega ticks em candles e envia ao app por um canal privado, com controle de atraso, reconexão, contratos e calendário. O projeto atual não inclui esse serviço nem executa operações reais.

## Etapas para uma versão operável

1. Confirmar corretora, licença de market data, política de distribuição e origem de candles WIN por vencimento.
2. Criar adaptador privado e testes de consistência dos dados, horário de pregão, roll e falhas de conexão.
3. Testar estratégia com histórico independente, separação temporal, taxas reais, slippage, dias distintos e cenários adversos; medir taxa de acerto, retorno líquido, drawdown e calibração por faixa.
4. Fazer semanas de simulação e comparar sinais gravados antes da ocorrência com resultados posteriores; revisar erros e vieses.
5. Manter a integração somente de leitura; este projeto não inclui ativação de automação ou ordens reais.

## Fontes técnicas

- [Especificações WIN, B3](https://b3.com.br/pt_br/produtos-e-servicos/negociacao/renda-variavel/futuro-mini-de-ibovespa.htm): R$ 0,20 por ponto, tick de 5 pontos.
- [Margem mínima day trade, B3](https://www.b3.com.br/main.jsp?doui_processActionId=setLocaleProcessAction&locale=pt_BR&lumA=1&lumII=8AE490CA976A32EA019778F60C0D477F&lumPageId=8AE490CA976A32EA019778F4A91C41A9): R$ 155 no momento da pesquisa, sujeito a alteração; margem não é perda máxima.
- [ProfitDLL, Nelogica](https://ajuda.nelogica.com.br/hc/pt-br/articles/22396517026203-Ecossistema-ProfitDLL-e-primeiros-passos) e [requisitos comerciais](https://ajuda.nelogica.com.br/hc/pt-br/articles/11166353435035-Introdu%C3%A7%C3%A3o-ao-Produto-DLL-Real-Time).
- [Lightweight Charts, TradingView](https://github.com/tradingview/lightweight-charts) para uma possível evolução do gráfico, observando atribuição e licença.
- [backtesting.py](https://github.com/kernc/backtesting.py) para análises futuras em Python, observando sua licença AGPL-3.0.
- [Calibração de probabilidades, scikit-learn](https://scikit-learn.org/stable/modules/calibration.html): frequência histórica não é probabilidade calibrada para operação específica.

## Organização de desenvolvimento

Design e acessibilidade → `index.html`, `styles.css`; interface e fluxos → `app.js`; cálculos e validação → `engine.js`; revisão independente → testes e checklist deste README. Contribuições precisam passar por revisão de fonte dos dados e testes de risco antes de publicar.
