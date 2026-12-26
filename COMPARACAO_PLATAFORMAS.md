# Plataformas binárias — escolha para o projeto

Consulta em 24/12/2026. Hipótese de residência: **Brasil**, pelo contexto B3/Inter/Profit; o usuário deve corrigir se residir em outro país. Não foram abertas contas, aceitos termos, enviados documentos ou feitos depósitos.

## Decisão

**Escolha técnica provisória: Deriv, exclusivamente para estudar uma integração em demonstração. Não recomendo depósito real neste momento.** Entre os candidatos examinados, a documentação oficial de API e a identificação pública das entidades tornam a Deriv mais adequada ao próximo estudo técnico do Radar. Isso não é um ranking de segurança financeira e não demonstra que uma conta/produto esteja autorizado ou adequado para residentes brasileiros.

Antes de recomendar conta real, faltam a entidade jurídica contratante para a residência do usuário, o produto exato de opções de cinco minutos, disponibilidade e condições locais, termos de liquidação e saque e verificação regulatória correspondente. Uma licença de outra empresa do mesmo grupo ou de outra jurisdição não deve ser atribuída automaticamente à conta que será aberta.

## Comparação documental

| Candidata | O que foi confirmado | Limite para esta escolha |
| --- | --- | --- |
| Nadex / estrutura hoje denominada OG Exchange, Inc. d/b/a Crypto.com no cadastro CFTC | O cadastro oficial da CFTC mantém a designação de DCM e relata a mudança de nome em 23/12/2026. O site Nadex declara supervisão CFTC e oferta de contratos de eventos. | O próprio site diz que a informação não se dirige a residentes fora dos EUA. Elegibilidade de um brasileiro, contrato de cinco minutos e adequação da oferta não foram comprovados. Não escolho para abertura com base apenas na licença dos EUA. |
| Deriv | A página regulatória identifica subsidiárias, registros e licenças por jurisdição. O portal oficial possui documentação de API para preços e opções. | Entidade da conta brasileira e cobertura do produto não foram confirmadas. Informações da empresa sobre suas licenças não substituem conferência no regulador. Escolha apenas para estudo técnico/demo, sem depósito ou execução automática. |
| IQ Option | A página de licenças e salvaguardas informa participação na Financial Commission e verificação de execução por VMT. | A descrição consultada não comprova autorização CVM para a oferta ao brasileiro. A Financial Commission é apresentada como organização independente de resolução de disputas; não equivale, por si, a uma licença governamental nem a garantia irrestrita de depósitos. Não selecionada. |
| Quotex | O site consultado identifica ON SPOT GROUP LLC, em St. Kitts and Nevis, e publica acordo de serviço e regras de operações/saques. | Identificação societária e regras internas não comprovam licença de intermediação ou autorização da oferta ao brasileiro. Não foi comprovada autorização pertinente nesta pesquisa; não selecionada para depósito. |

Não uso payout anunciado, bônus, depoimentos no próprio site, afiliados ou avaliações como prova de solvência, qualidade de preço ou garantia de saque. A consulta não foi uma auditoria financeira nem um teste de retiradas. Ausência de confirmação nesta pesquisa não é afirmação de que uma empresa comete fraude ou de que inexiste qualquer licença estrangeira.

## Autorização e identidade

A página oficial de alertas da CVM orienta a consultar os participantes registrados e verificar se os contatos correspondem à entidade efetiva. A página de ofertas irregulares distingue deliberações e atos que determinam suspensão de atuações não autorizadas. Não basta a plataforma dizer que é “regulada”; devem coincidir empresa, domínio, produto, jurisdição e cliente atendido.

Não foi obtida uma confirmação positiva no cadastro CVM para a oferta de binárias de cinco minutos das candidatas ao usuário brasileiro. A busca no portal retornou resultados insuficientes e uma rota de consulta ficou em manutenção; por isso não apresento uma checagem cadastral exaustiva nem invento alertas específicos contra as marcas. Também não afirmo que uma pessoa física brasileira esteja universalmente proibida de manter conta no exterior: captação/oferta ao público brasileiro e acesso individual no exterior são questões distintas que exigem análise do caso.

## Condições do protótipo

- Foi implementado um adaptador oficial público de leitura, sem conta/token, e observada cotação atual no Chrome. Não abre conta nem envia ordens. O estudo de USD usa banca fictícia, independente da conta manual.
- No teste público de 24/12/2026, EUR/USD recusou CALL/PUT de 300 segundos, e o catálogo informou mínimo intradiário de 15 minutos. R_100 aceitou propostas de 300 segundos. Portanto a escolha técnica não entrega FX de cinco minutos; oferece estudo do instrumento sintético explicitamente identificado. Disponibilidade pública não comprova elegibilidade da conta/residência, execução nem saque. Veja [VALIDACAO_DERIV.md](VALIDACAO_DERIV.md).
- Duração de 300 segundos após execução e vencimento fixo de cinco minutos são tratados de forma distinta. Um contrato de evento negociado em bolsa também pode ter preço de aquisição/taxas distintos do payout percentual do modelo atual.
- Índices sintéticos de um fornecedor não são o mini índice WIN/B3. Normal e OTC não compartilham automaticamente a mesma série de preços.
- Não usar APIs de terceiros que imitem sessão de usuário, extrair cotações de widgets ou transmitir credenciais ao site estático. Não executar ordens na integração de dados.

## Fontes primárias consultadas

1. [CVM — Alertas](https://www.gov.br/cvm/pt-br/assuntos/protecao/alertas).
2. [CVM — Ofertas / atuações irregulares](https://www.gov.br/cvm/pt-br/assuntos/protecao/alertas/ofertas-atuacoes-irregulares).
3. [CFTC — Cadastro de organizações de negociação, página 2](https://www.cftc.gov/IndustryOversight/IndustryFilings/TradingOrganizations?page=1), com a entrada de OG Exchange, Inc. d/b/a Crypto.com e histórico Nadex.
4. [Nadex — Legal](https://www.nadex.com/legal/), inclusive termos e aviso de jurisdição.
5. [Deriv — Informações regulatórias](https://deriv.com/regulatory) e [termos](https://deriv.com/terms-and-conditions).
6. [Deriv — Portal oficial de desenvolvedores](https://developers.deriv.com/).
7. [IQ Option — Licenças e salvaguardas](https://iqoption.com/en/regulation).
8. [Quotex — site e documentos legais](https://quotex.com/en). O acesso inicial a `qxbroker.com/en/` redirecionou para esse endereço.

O produto financeiro, a autorização e os termos podem mudar. A data e os limites da verificação devem acompanhar qualquer recomendação futura de conta real.
