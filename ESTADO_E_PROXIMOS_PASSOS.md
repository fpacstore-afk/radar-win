# Radar WIN — estado verificável

Atualizado em 24/12/2026. Revisão de continuação: compilação no Profit pendente; detalhes dos testes em `profit/VALIDACAO.md`. Este documento distingue software publicado, simulação e dados de mercado.

## Revisão do painel de sinais

A nova revisão separa `index.html` (sinais) e `analise.html` (laboratório). Um Web Worker valida snapshots de fornecedores configurados, com janela de entrada e bloqueio por atraso. Há adaptador público Deriv de leitura com cotação atual observada no navegador, sem conta ou ordens. O estudo usa orçamento fictício USD e identifica índices sintéticos separadamente do WIN. EUR/USD recusou cinco minutos no teste; R_100 aceitou propostas de 300 segundos. **WIN continua sem fonte conectada**; falta confirmar acesso de dados no Profit. Os CSVs servem apenas ao laboratório e não geram indicação ao vivo na página principal. A pesquisa está em `PESQUISA_OPERACOES.md`; o contrato de integração, em `DADOS_TEMPO_REAL.md`. Nenhuma taxa de acerto real foi medida.

## Funciona hoje

- Interface estática no GitHub Pages; importação de candles CSV de 5 minutos; cálculo condicional de compra/venda/aguardar para WIN; stop, alvo, limite de banca e comparação retrospectiva.
- Modo binário separado por par cambial, com payout informado pelo usuário, simulação do candle seguinte e bloqueio de sinais quando o arquivo está desatualizado.
- Diário local e exportação manual. O armazenamento do navegador pode ser apagado; exporte backups.

## Ainda não funciona

- Não há feed autorizado ao vivo do WIN nem conexão com Inter/Profit. A fonte pública Deriv não comprova disponibilidade do produto na conta real. Não há ordens automáticas. GitHub Pages sozinho não acessa o Profit aberto no computador.
- Há um protótipo separado em `profit/RadarWIN_Backtest_15m.ntsl` que usa dados internos do Profit sem exportação. A revisão candidata aproxima EMA, ATR e dimensionamento da regra original; ainda não foi compilada na instalação do usuário e **não** mede a assertividade do motor JavaScript atual. A VWAP nativa de 15 min, os horários e os fills continuam diferentes. O usuário fará a compilação no Windows e informará o painel de erros; veja `profit/README.md`.
- Nenhuma taxa de acerto em mercado real foi medida. Um número como 70% ou 99% para o próximo sinal seria inventado sem validação prospectiva suficiente.
- Os dados do gráfico do TradingView não podem ser extraídos do widget para alimentar o motor; cotações B3 grátis têm atraso de 15 minutos.

## Rota de validação mais curta

1. Confirmar o contrato e a fonte no Profit, em conta **Sim**. Exportar uma única série OHLCV de 5 minutos do WING27, com horários e período explícitos, para validar motor e backtest. Isso serve ao teste histórico, não é uma conexão ao vivo.
2. Comparar sinais do motor e do Profit candle a candle, com entrada após fechamento de 15 minutos, custos, derrapagem e stop na mesma barra tratados de forma conservadora. Separar trecho histórico de avaliação e registrar amostra.
3. Rodar replay e depois teste prospectivo em simulador. Registrar todos os sinais, inclusive os de aguardar, antes de saber o desfecho. Publicar número de entradas, acertos, erros, resultado líquido, máxima perda e datas. Não inferir desempenho futuro da amostra.
4. Para WIN ao vivo, avaliar a licença comercial ProfitDLL (Windows 64 bits) ou exportação RTD/DDE no desktop com ponte local; confirmar autorização de uso e custo com a Nelogica. Para FX binário, usar dados do mesmo provedor que define o vencimento e payout.
5. Confirmar contratação e acesso ao Profit pelo próprio Inter. Somente o titular confirma termos, credenciais, Pix, margem e qualquer ordem financeira.

## Critério para dizer “pronto para teste”

- Testes automatizados do motor passam; botões e importação foram testados em navegador; publicação foi observada no endereço final.
- Arquivo real e identificado do WIN foi importado e gerou relatório reproduzível; fonte, horário e contrato estão documentados.
- Uma operação simulada percorreu sinal, tamanho de posição, entrada, stop/alvo e registro de resultado sem usar conta real.

## Referências oficiais

- Nelogica ProfitDLL: https://ajuda.nelogica.com.br/hc/pt-br/articles/11166353435035-Introdu%C3%A7%C3%A3o-ao-Produto-DLL-Real-Time
- Inter Profit: https://ajuda.inter.co/investimentos/como-instalar-a-profit
- TradingView widgets e dados: https://www.tradingview.com/widget-docs/faq/data/

## Evidência desta revisão

27 testes automatizados passam. A interface local recebeu preços públicos Deriv, bloqueou EUR/USD incompatível e limpou preço/entrada após desconexão. Veja [VALIDACAO_DERIV.md](VALIDACAO_DERIV.md). O diagnóstico Windows e a compilação NTSL permanecem pendentes, sem simular aprovação.
