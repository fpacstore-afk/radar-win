# Integração de dados em tempo real — somente leitura

A página principal é o painel de sinais. `analise.html` contém gráficos, estudo histórico, gestão e configuração. O cálculo do painel roda em `signal-worker.js`, sem depender de manter a página de análise aberta. O Web Worker não é um serviço de servidor: ele para quando o painel é fechado e não garante execução em navegador suspenso.

## O que existe e o que falta

Existe um cliente GET de snapshots e um adaptador público nativo Deriv, com validação e vencimento dos cenários. **Não existe ponte ProfitDLL/RTD/DDE conectada.** A parte WIN depende de acesso/licença e validação no Windows; veja [o guia](CONECTAR_PROFIT_WINDOWS.md).

### Fonte pública Deriv

`deriv-public.js` usa apenas o canal oficial `wss://api.derivws.com/trading/v1/options/ws/public`, sem autenticação ou conta. A lista de requisições permitidas contém somente catálogo, contratos, histórico, ticks, horários, ping e propostas indicativas; não contém compra, venda ou autorização. Candles vêm do histórico de 300 segundos; volume não é disponibilizado e fica zero, sem uso de VWAP nessa regra binária.

O adaptador consulta a disponibilidade CALL/PUT de 300 segundos, o calendário e as propostas por direção, com payout líquido calculado de `(retorno total − valor) / valor`. A proposta deve corresponder ao símbolo, valor e duração. O cenário usa o payout da direção escolhida, menos de dez segundos de idade e o mesmo valor fictício de estudo. Não consulta saldo nem execução. CALL/PUT estritos perdem no empate; o adaptador não solicita CALLE/PUTE.

O orçamento fictício USD é separado da banca manual e não faz conversão cambial. R_100 e os demais índices sintéticos do catálogo são identificados como instrumentos Deriv, sem equivalência ao WIN. EUR/USD recusou cinco minutos no teste real e permanece bloqueado para entrada se a API continuar com essa condição. As condições podem mudar; são conferidas na conexão. Um preço público atual pode aparecer mesmo sem entrada válida. Veja [evidências e limites](VALIDACAO_DERIV.md).

Reconexão tem espera progressiva até 30 segundos; falha de fonte bloqueia cenários. Histórico e propostas são atualizados aproximadamente a cada cinco segundos; catálogo/calendário, a cada minuto. Desconectar na análise fecha o canal e limpa as entradas. O navegador precisa continuar ativo; este não é monitoramento permanente no servidor.

O serviço de dados deve ser privado, respeitar a licença e autorizar a origem exata do site via CORS. HTTPS é obrigatório fora de loopback. Um site HTTPS pode bloquear HTTP local por mixed content ou exigir permissão de rede local; não desative a segurança do navegador. Para produção, use serviço HTTPS autorizado ou aplicação na mesma origem de um proxy autenticado.

Nunca coloque credenciais de corretora/DLL na página, no repositório ou na URL. O cliente usa `credentials: same-origin`; autenticação entre origens por token/cookie não foi implementada. Uma sessão autenticada no mesmo domínio, proxy privado ou acesso por VPN/rede autorizada precisa ser preparado fora do site estático. A página de análise não é uma área protegida por login: “discreta” significa separar a interface, não esconder segredos.

## Fluxo de snapshots personalizados

1. Na análise, informe provedor, contrato WIN e URLs de snapshots; confirme ativo normal/OTC e regra de vencimento binário. Preencha a banca/moeda binária separadamente. Salvar a configuração não verifica a fonte.
2. O painel consulta cada URL em GET, sem corpo, a cada cerca de dois segundos após a consulta anterior terminar; timeout de cinco segundos, resposta máxima de 2 MB, até 5.000 candles por fonte, sem seguir redirecionamentos.
3. O worker confere as respostas e reavalia a validade a cada segundo. Uma fonte com falha não impede a avaliação da outra. Configuração alterada cancela consultas anteriores e invalida os sinais anteriores.
4. Somente dados declarados `mode: live` e `dataKind: market` do provedor/ativo configurado são candidatos. **A declaração é confiada ao adaptador; não é prova independente de origem, licença ou integridade.** O transporte, autenticação e aquisição precisam ser validados no serviço real.
5. O painel nunca aceita o CSV como feed. Dados fictícios, replay e demo devem ser declarados como tais e serão bloqueados. Fixtures de teste não devem ser servidas como `market` numa implantação real.

## Envelope de snapshot v1

Os tempos são **segundos Unix UTC**, os preços e volumes são números JSON, `time` é a abertura e todos os candles enviados já precisam estar fechados. A fonte não deve preencher buracos com preços inventados.

Campos comuns obrigatórios:

| Campo | Valor / significado |
| --- | --- |
| `schemaVersion` | `1` |
| `mode`, `dataKind` | `live`, `market`; nunca usar para demo ou replay |
| `market` | `win` ou `binary` |
| `provider`, `symbol` | Identidade exata configurada na análise |
| `intervalSeconds`, `timestampBasis` | `300`, `bar-open` |
| `generatedAt` | Momento real de geração do snapshot |
| `tradingStatus`, `sessionEndsAt` | `open` e encerramento efetivo da sessão, incluindo calendário |
| `quote.time` | Momento real do último preço, não apenas de envio HTTP |
| `candles` | Array ordenado de `{time,open,high,low,close,volume}`; 75 a 5.000 candles; binárias/regra filtrada exigem ao menos 90 para seus indicadores |

Cada candle precisa estar alinhado a 300 segundos. Duplicações, OHLC inválido, candle aberto e lacunas intradiárias menores que uma hora são recusados. A hora recente precisa ser contínua. Em uma interrupção longa, o adaptador deve informar `tradingStatus` apropriado e só retomar quando houver contexto suficiente; candles antigos não viram atuais pela alteração do timestamp.

### Campos WIN

- `venue: B3`, `volumeType: quantity`, `symbol` com vencimento de mês par (ex.: `WINZ26`, apenas como formato; confirme contrato atual).
- `contractExpiresAt`: instante efetivo de vencimento; mês/ano precisam coincidir com o ticker e o contrato precisa estar vigente.
- `quote: {time,bid,ask}` com preços positivos, em ticks de 5 pontos, ask ≥ bid.
- O histórico deve usar volume em quantidade compatível com a VWAP, sem misturar volume financeiro.

### Campos binários

- `symbol` distingue, por exemplo, `EUR/USD` de `EUR/USD-OTC`. A fonte precisa corresponder à cotação que a plataforma usa para aceitar e liquidar o contrato.
- `priceBasis: platform`; `quote: {time,price}`.
- `contract`: `durationSeconds: 300`, `expiryMode: fixed` ou `rolling`, `payoutNet` entre 0 e 1 (lucro líquido, não retorno total), `payoutTime`, `currency` (`BRL`, `USD` ou `EUR`), `minStake`, `stakeStep` (múltiplos a partir de zero, ao menos 0,01) e `tiePolicy` (`refund` ou `loss`).
- O adaptador Deriv fornece `contract.proposals.up/down` com `payoutNet`, `payoutTime`, `quotedStake` e `minStake`. O motor combina os termos comuns com os da direção escolhida e recusa valor de estudo diferente da proposta. Snapshots simples continuam aceitando os campos diretamente em `contract`.
- No vencimento fixo: também `expiryTime` e `entryCutoff`. Para esta regra, o vencimento precisa ser o próximo fechamento de cinco minutos após a decisão. O corte da plataforma pode reduzir a janela do painel.
- Em duração móvel: a tela mostra cinco minutos após execução; não registra um vencimento real antes de a plataforma aceitar uma entrada. O backtest OHLC não valida essa execução.

## Controles de entrada

O cenário técnico é confirmado em fechamento de 15 minutos, com janela máxima de 10 segundos. Snapshot, preço e payout precisam ter menos de 10 segundos de idade e não mais de dois segundos de adiantamento em relação ao relógio do navegador. O navegador e o serviço precisam estar sincronizados.

No WIN, a referência vem do ask para compra e bid para venda; desvio maior que 20 pontos do fechamento cancela o cenário. O stop/target são deslocados para essa referência. O dimensionamento reserva custo e duas vezes a derrapagem configurada; fica limitado a um contrato no painel nesta versão. A reserva não garante execução ou perda máxima real. A comparação histórica da análise continua com seu próprio modelo de fills documentado.

Nas binárias, o valor é arredondado para baixo no passo permitido, limitado pelo risco e eventual saldo do limite diário. Payout, moeda, mínimo e empate vêm da fonte; o payout manual da análise serve apenas ao estudo histórico. A moeda deve coincidir com a banca configurada. Não há conversão cambial automática.

O painel mostra sinal condicional, referência e prazo; não consulta posições ou saldo real, não acompanha uma operação já aberta e não envia ordens, stop, alvo ou encerramento. Não existe probabilidade calibrada ou comprovação de vantagem da regra.

## Verificação real pendente

Validar provedor e licença; autenticação/CORS; mesmo preço e ativo da plataforma; calendário, leilões, quedas, contrato vencido, OTC, relógios e correções de candles; latência ponta a ponta; janela manual; payout e liquidação reais. Registrar sinais antes do resultado em conta Sim e só depois medir desempenho com amostra identificada. Nenhum desses itens é comprovado por fixtures sintéticas.
