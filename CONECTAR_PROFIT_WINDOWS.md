# Concluir a conexão WIN no Windows

O site estático e o Cloud Linux não têm acesso ao Profit instalado no computador do usuário. A conexão WIN não foi validada nesta tarefa e não deve ser anunciada como pronta.

## Verificar a exportação disponível

A documentação da Nelogica orienta abrir **Arquivo → Exportar em Tempo Real (RTD/DDE)**. A ferramenta permite selecionar ativos e atributos; a disponibilidade efetiva precisa ser conferida na instalação e assinatura do usuário.

A sintaxe oficial de RTD usa `RTDTrading.RTDServer`. Os atributos documentados incluem `OCP` (oferta de compra), `OVD` (oferta de venda), `ULT` (último), `DAT` e `HOR`. Ativos BMF usam sufixo `F_0`. Isso não prova que um leitor esteja recebendo os dados corretamente. A Nelogica informa também que os indicadores exportados por RTD/DDE são diários; não devem ser usados como se fossem EMA/ATR de 15 minutos.

Um histórico CSV serve para iniciar/verificar os candles de 5 min, mas não cria sozinho um feed atual. Não se deve inventar volume, copiar último preço para bid/ask ou reconstruir negócios não recebidos. Um coletor RTD que apenas amostra o último negócio pode perder extremos/volume; ele não homologa OHLCV completo. Por isso esta revisão não publica uma ponte RTD improvisada como indicador equivalente ao motor.

## Diagnóstico local opcional

O arquivo [tools/Diagnostico-Profit.ps1](tools/Diagnostico-Profit.ps1) prepara um relatório apenas de disponibilidade no Windows: arquitetura, registro do componente RTD e presença de processos Profit/Excel. Não lê contas, senhas, documentos, cotações ou ordens, não se conecta à rede e não altera configuração de segurança.

No Windows, depois de revisar o arquivo:

```powershell
powershell -NoProfile -File .\tools\Diagnostico-Profit.ps1
```

Se uma política impedir a execução, mantenha a proteção e peça avaliação do administrador/suporte. O script não usa bypass nem precisa de administrador para coletar essas informações. Ele não foi executado em uma instalação Windows nesta tarefa; seu resultado não substitui conferência de licença ou conta Sim.

## O que falta para a ponte

Confirmar fonte/licença; receber candles reais fechados com volume em quantidade, bid/ask e timestamps; autenticar e proteger a ponte; comparar com o Profit em conta Sim; validar latência e interrupções; compilar o candidato NTSL e conferir stops/fills. O contrato de snapshot permanece em [DADOS_TEMPO_REAL.md](DADOS_TEMPO_REAL.md).

Fontes oficiais consultadas:

- [Configurar RTD/DDE no Profit](https://ajuda.nelogica.com.br/hc/pt-br/articles/360044293432-Como-configurar-RTD-DDE-no-Profit).
- [Significados e sintaxe RTD](https://ajuda.nelogica.com.br/hc/pt-br/articles/7834206674075-Significados-e-sintaxe-do-RTD).
- [Introdução à ProfitDLL](https://ajuda.nelogica.com.br/hc/pt-br/articles/11166353435035-Introdu%C3%A7%C3%A3o-ao-Produto-DLL-Real-Time).

Nenhuma compra de licença, abertura de conta, automação de negociação ou envio de ordem foi feito.
