# Radar WIN — painel de sinais e análise

Aplicativo educativo local para estudar candles do mini índice WIN em 5 minutos, confirmar contexto em 15 minutos, dimensionar posição pela perda máxima e registrar operações. **Não envia ordens, não dispõe de cotações em tempo real por padrão e não promete rentabilidade.** A aba de binárias calcula uma previsão condicional de alta ou baixa para o próximo candle de cinco minutos a partir de um dos cinco pares selecionados (EUR/USD, USD/JPY, GBP/USD, USD/CAD e AUD/USD), com registro de vencimento e backtest de payout. Ela exige CSV próprio para cada par selecionado; o payout começa em 87% e pode ser editado para refletir a cotação real da plataforma. O app não recebe cotações em tempo real nem envia entradas à corretora.

## Tela principal e análise

`index.html` contém apenas os cartões de sinais WIN e binárias. `analise.html` reúne gráficos, CSV, parâmetros, diário e fontes. A análise dos snapshots é feita em segundo plano por Web Worker; não depende de manter a página de análise aberta. Sem fornecedor real conectado, o painel mostra **Aguardar**. CSV não libera entradas ao vivo. Leia a [pesquisa de regras operacionais](PESQUISA_OPERACOES.md) e o [contrato de dados em tempo real](DADOS_TEMPO_REAL.md) e a [comparação documental de plataformas](COMPARACAO_PLATAFORMAS.md). Há um cliente de leitura preparado, mas nenhum adaptador ProfitDLL ou provedor binário foi conectado nesta revisão.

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
5. Avaliar integração de ordens apenas após controles de risco no servidor, confirmação humana e homologação na conta de simulação.

## Fontes técnicas

- [Especificações WIN, B3](https://b3.com.br/pt_br/produtos-e-servicos/negociacao/renda-variavel/futuro-mini-de-ibovespa.htm): R$ 0,20 por ponto, tick de 5 pontos.
- [Margem mínima day trade, B3](https://www.b3.com.br/main.jsp?doui_processActionId=setLocaleProcessAction&locale=pt_BR&lumA=1&lumII=8AE490CA976A32EA019778F60C0D477F&lumPageId=8AE490CA976A32EA019778F4A91C41A9): R$ 155 no momento da pesquisa, sujeito a alteração; margem não é perda máxima.
- [ProfitDLL, Nelogica](https://ajuda.nelogica.com.br/hc/pt-br/articles/22396517026203-Ecossistema-ProfitDLL-e-primeiros-passos) e [requisitos comerciais](https://ajuda.nelogica.com.br/hc/pt-br/articles/11166353435035-Introdu%C3%A7%C3%A3o-ao-Produto-DLL-Real-Time).
- [Lightweight Charts, TradingView](https://github.com/tradingview/lightweight-charts) para uma possível evolução do gráfico, observando atribuição e licença.
- [backtesting.py](https://github.com/kernc/backtesting.py) para análises futuras em Python, observando sua licença AGPL-3.0.
- [Calibração de probabilidades, scikit-learn](https://scikit-learn.org/stable/modules/calibration.html): frequência histórica não é probabilidade calibrada para operação específica.

## Organização de desenvolvimento

Design e acessibilidade → `index.html`, `styles.css`; interface e fluxos → `app.js`; cálculos e validação → `engine.js`; revisão independente → testes e checklist deste README. Contribuições precisam passar por revisão de fonte dos dados e testes de risco antes de publicar.
