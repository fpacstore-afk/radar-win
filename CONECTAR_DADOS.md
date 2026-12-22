# Como conectar dados reais ao Radar WIN

## Caminho imediato: dados reais por CSV

1. No Profit, selecione o contrato WIN vigente, período de **5 minutos** e exporte os dados históricos pelo menu **Exportar Dados Históricos**. A [Nelogica documenta a exportação](https://ajuda.nelogica.com.br/hc/pt-br/articles/360044287672-Como-exportar-dados-hist%C3%B3ricos-de-ativos-para-o-Excel). Confirme o vencimento, o horário e se o arquivo contém volume de quantidade.
2. Prepare o CSV com cabeçalho `time,open,high,low,close,volume`. Exemplo de formato, com valores **fictícios somente para estrutura**: `2026-12-21T09:00:00-03:00,150000,150100,149950,150050,1200`. Cada linha representa a abertura do candle, em intervalos de cinco minutos; use horários ISO com fuso `-03:00`. A exportação nativa do Profit pode ter colunas diferentes: renomeie e ordene antes de importar. Não misture vencimentos sem ajuste.
3. Clique **Importar CSV**. Confira o nome do arquivo, o último candle e o aviso de atraso. Atualize importando outro arquivo exportado da plataforma. Um arquivo antigo serve para estudo, não para decisão ao vivo.

## Caminho futuro: feed autorizado da Nelogica

A [ProfitDLL](https://ajuda.nelogica.com.br/hc/pt-br/articles/22396517026203-Ecossistema-ProfitDLL-e-primeiros-passos) dá acesso a cotações em tempo real e histórico por uma licença comercial específica; [requer Windows x64 e código de ativação](https://ajuda.nelogica.com.br/hc/pt-br/articles/11166353435035-Introdu%C3%A7%C3%A3o-ao-Produto-DLL-Real-Time). Ter uma conta em corretora ou abrir o Profit **não significa** ter essa API.

1. Pergunte à Nelogica se sua assinatura inclui **ProfitDLL / Data Solution Market Data** para BM&F e WIN, preço, modalidade de uso pessoal e condições de distribuição. Consulte a [área de contratação](https://ajuda.nelogica.com.br/hc/pt-br/articles/51583791325211-Como-obter-acesso-%C3%A0-ProfitDLL).
2. Instale a DLL somente pelo canal oficial em um computador Windows x64. Crie um serviço privado que autentique na DLL, assine o **ticker do vencimento correto** e agregue negócios em candles de cinco minutos com timestamp São Paulo, volume, abertura, máxima, mínima e fechamento.
3. O serviço deve publicar um endpoint autenticado de snapshot e stream, rejeitar relógio desajustado, detectar lacunas e reconectar. Não exponha usuário, senha, licença ou a DLL no código do site ou no GitHub Pages. Este repositório ainda **não contém** o serviço nem o adaptador; o contrato de dados e um ambiente Windows são pré-requisitos.
4. Teste em simulação por vários pregões, com os mesmos candles na fonte e no app, inclusive abertura, leilão, feriados, mudança de vencimento e interrupções. Ative apenas depois de comparar os resultados com a plataforma.

**Alternativa visual:** um widget do TradingView pode mostrar um gráfico de mercado dentro de um site, mas a [TradingView esclarece que seus widgets não fornecem o feed bruto para o motor de análise](https://www.tradingview.com/free-charting-libraries/). Ver um gráfico em tempo real não torna os sinais deste app em tempo real. A B3 distingue distribuição em tempo real e com atraso e estabelece contratos para redistribuição de market data: [perguntas frequentes da B3](https://b3.com.br/pt_br/market-data-e-indices/servicos-de-dados/market-data/distribuidores/perguntas-frequentes/).

## Publicação no GitHub Pages

Crie um repositório separado para este projeto. Envie os arquivos da raiz e, em **Settings → Pages → Build and deployment**, selecione **Deploy from a branch**, ramo `main`, pasta `/ (root)`. O app é estático: dados financeiros digitados ficam no navegador local, não são sincronizados entre aparelhos. Em computador público, não registre a banca pessoal. Nunca envie arquivos CSV privados nem segredos ao repositório.

## O que uma taxa de acerto confiável exige

Separe treinos e testes por data, congele as regras antes do teste, registre cada sinal antes do desfecho, inclua custo, spread, slippage, sequência de perdas, amostra mínima por faixa e intervalos de confiança. A taxa observada de 70% em um histórico não implica 70% no próximo sinal; 99% não deve aparecer sem calibração validada fora da amostra. O simulador atual é apenas um primeiro filtro de qualidade, não um estudo suficiente para operar capital real.
