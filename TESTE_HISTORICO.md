# Teste histórico com banca inicial de R$ 500

O script `replay.mjs` gera registros auditáveis de entradas e saídas a partir de **dados reais fornecidos**, sem operar dinheiro e sem inventar candles. Ele só consegue produzir uma taxa de acerto depois de receber os arquivos CSV.

## Dados necessários

- WIN: exporte do Profit o WING27 (ou confirme o vencimento) em candles de 5 minutos com `time,open,high,low,close,volume`, horários ISO com fuso ou timestamp Unix, pelo menos 75 candles antes da janela avaliada. Registre fonte, data e contrato. O algoritmo atual pressupõe que `time` é a abertura do candle.
- Binárias: arquivo separado do **ativo efetivo da plataforma**, com os mesmos campos. Informe plataforma, ativo e payout líquido por acerto. O WIN não representa automaticamente o preço cotado por uma plataforma binária.
- Informe risco máximo por operação, custos do WIN e derrapagem. O valor padrão do exemplo é 2% da banca; com R$ 500 e stop de 100 pontos, isso normalmente resulta em **zero contratos**, pois 100 pontos × R$ 0,20 = R$ 20 antes dos custos.

## Reproduzir

```bash
node replay.mjs --win=wing27.csv --bank=500 --risk=5 --stop=100 --target=200 --fee=0 --slippage=5 --margin=155 --strategy=filtered > win-resultados.json
node replay.mjs --binary=ativo-da-plataforma.csv --bank=500 --risk=2 --payout=0.80 --strategy=filtered > binaria-resultados.json
```

Os comandos são exemplos, não recomendações de risco nem estimativas de retorno. O script imprime cada operação e resume quantidade de sinais, acertos, erros, percentual, banca inicial e final. Para binárias, considera empate como perda, vencimento no fechamento do próximo candle de cinco minutos e reinvestimento proporcional de uma porcentagem da banca. O payout do app começa em 87%, mas o exemplo do comando usa 0,80 para ilustrar que o script exige a taxa efetiva da plataforma. Substitua pelo valor real.

A aba binária agora usa sua própria regra de tendência EMA 9/20, RSI, ADX e impulso de 5 minutos. Não transfira um resultado do WIN para um ativo binário.

A regra WIN só considera decisões após o fechamento de um candle de 15 minutos, entrada na abertura do próximo candle, stop/alvo e janela máxima de uma hora. Exige 12 candles contínuos na mesma sessão para cada entrada. O resultado depende da qualidade do CSV, execução, custos e horário. A avaliação do arquivo inteiro é retrospectiva; não é prova de previsão ao vivo. Para o teste prospectivo, congele a estratégia e grave sinais antes dos próximos candles em pregão aberto.
