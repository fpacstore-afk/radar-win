# Próximas melhorias do Radar WIN

## Implementado nesta revisão

1. **Execução histórica mais realista:** decisão após candle de 15 minutos fechado, entrada na abertura seguinte, derrapagem adversa na entrada e na saída, taxas por contrato e preenchimento conservador do stop quando alvo e stop são tocados no mesmo candle. Abertura além do stop considera preço pior. A referência é o cuidado com `fees` e `slippage` documentado pelo [VectorBT](https://github.com/polakowo/vectorbt/blob/master/docs/docs/getting-started/features.md) e os modelos de comissão do [backtesting.py](https://github.com/kernc/backtesting.py). Reimplementamos poucos cálculos em JavaScript; não copiamos o código desses projetos.
2. **Filtro opcional de contexto:** ADX(14) acima de 20, RSI(14) em faixa direcional, confirmação do corpo do candle de 15 minutos e distância máxima de 1,5 ATR da VWAP. Inspirado no catálogo de indicadores do [Pandas TA](https://github.com/epsilon-ent-sol/twopirllc-pandas-ta). Os limiares são hipóteses de pesquisa, **sem evidência de que melhoram a assertividade no WIN**.
3. **Comparação lado a lado:** regra original e regra filtrada nos 30% finais do arquivo, com contagem de sinais, acertos quando há pelo menos 30 negócios e resultado líquido. Separação por tempo segue o princípio de evitar treino no futuro descrito no [TimeSeriesSplit](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html). O protótipo não otimiza parâmetros e esse recorte ainda não substitui validação em vários pregões independentes.
4. **Candles fechados:** se o último candle de cinco minutos ainda não terminou, a análise aguarda. Dados com mais de 15 minutos também bloqueiam o sinal.

## Prioridades seguintes

| Prioridade | O que fazer | Como verificar melhoria real |
| --- | --- | --- |
| 1 | Obter histórico licenciado do WIN por vencimento, vários meses e diferentes regimes, incluindo custos da sua corretora | Conferir preços, fusos, volumes, roll e lacunas contra Profit; separar dias inteiros para teste |
| 2 | Simular execução com spread, fila, liquidez, leilões, gaps e saída obrigatória no fim do pregão | Comparar operações simuladas com ordens em conta demo, incluindo erros de entrada |
| 3 | Medir retorno médio por operação, fator de lucro, drawdown, pior sequência, acerto por horário e número de sinais | Comparar original e filtrado nos mesmos dias sem escolher apenas o melhor recorte |
| 4 | Testar mais de um período fora da amostra com janela móvel e intervalo de segurança entre treino e teste | Publicar tabela por mês e intervalos de confiança, inclusive meses negativos |
| 5 | Calibrar eventual probabilidade somente após volume suficiente de previsões registradas antes dos resultados | Medir Brier score e calibração por faixa; retirar porcentagens não calibradas |
| 6 | Integrar feed autorizado e monitor de atraso, sessão e contrato ativo | Conferir cada candle fechado e suspender sinais em divergência ou desconexão |
| 7 | Alertas e interface didática por etapas com explicação de cada condição que aprovou ou vetou a entrada | Testes com iniciantes, acessibilidade e registro de decisões sem envio automático de ordens |
| 8 | Estudo de binárias com histórico e payout específico da plataforma, separado do WIN | Calcular ponto de equilíbrio incluindo payout e analisar autorização da intermediária antes de qualquer conexão |

**Critério para adotar um filtro:** melhorar resultado líquido e risco em períodos novos, com amostra suficiente e custos realistas. Aumentar a taxa de acerto isoladamente pode piorar o resultado se reduzir ganhos ou aumentar perdas. Nenhum repositório público ou indicador garante taxa de acerto futura.
