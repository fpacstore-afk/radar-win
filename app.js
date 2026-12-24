import { parseCSV, analyze, binaryStudy, binaryBacktest, compareStrategies } from './engine.js?v=20261224-1';

const KEY = 'win-lab-v1';
const $ = id => document.getElementById(id);
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brl = (n,currency='BRL') => Number.isFinite(Number(n)) ? Number(n).toLocaleString('pt-BR',{style:'currency',currency}) : '—';
const num = n => n!==null&&n!==undefined&&Number.isFinite(Number(n)) ? Number(n).toLocaleString('pt-BR',{maximumFractionDigits:2}) : '—';
const readNumber = (id, fallback=0) => { const v = Number(String($(id)?.value ?? '').replace(',','.')); return Number.isFinite(v) ? v : fallback; };
const stored = (() => {try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return {}}})();
const feeds = {win:[],binary:{}};
const sources = {win:'',binary:{}};
const assetKey=()=>($('binaryAssetInput')?.value||'EUR/USD')+($('binaryOTC')?.checked?'-OTC':'');
const getCandles=()=>activeMode==='win'?feeds.win:(feeds.binary[assetKey()]||[]);
const getSource=()=>activeMode==='win'?sources.win:sources.binary[assetKey()];
let activeMode = 'win';
let journal = Array.isArray(stored.journal) ? stored.journal : [];
let currentAnalysis = null;

function save() {
  const settings = {};
  for (const id of ['accountInput','riskInput','stopInput','targetInput','feeInput','marginInput','dailyLossInput','maxDailyLossInput','strategyInput','slippageInput','binaryAssetInput','payoutInput','binaryBankrollInput','binaryRiskPctInput','binaryCurrencyInput','binaryDailyLossInput','binaryDailyLimitInput','binaryTieInput']) if ($(id)) settings[id] = $(id).value;
  localStorage.setItem(KEY, JSON.stringify({settings,journal}));
}
function notice(message, error=false) { const node=$('statusLabel'); if(node){node.textContent=message;node.dataset.error=error?'true':'false';} }
function freshness(candles){if(!candles.length)return 'Sem dados';const age=Date.now()/1000-candles.at(-1).time;return age<0?'Horário futuro — verifique o fuso':age>900?'Dados atrasados — apenas estudo histórico':'Arquivo recente — sem atualização automática';}
function options() {const result={bankroll:readNumber('accountInput'),riskPct:readNumber('riskInput',1),dailyLoss:readNumber('dailyLossInput'),maxDailyLoss:readNumber('maxDailyLossInput'),feePerContract:readNumber('feeInput'),marginPerContract:readNumber('marginInput',155),manualStopPoints:readNumber('stopInput'),manualTargetPoints:readNumber('targetInput'),strategy:$('strategyInput')?.value||'filtered',slippagePoints:readNumber('slippageInput',5)};return activeMode==='binary'?{...result,bankroll:readNumber('binaryBankrollInput'),riskPct:readNumber('binaryRiskPctInput',1),dailyLoss:readNumber('binaryDailyLossInput'),maxDailyLoss:readNumber('binaryDailyLimitInput')}:result;}
function setMode(mode) {
 activeMode=mode;
 $('modeWin')?.classList.toggle('active',mode==='win');
 $('modeBinary')?.classList.toggle('active',mode==='binary');
 $('modeWin')?.setAttribute('aria-selected',String(mode==='win'));
 $('modeBinary')?.setAttribute('aria-selected',String(mode==='binary'));
 if($('binaryFields'))$('binaryFields').hidden=mode!=='binary';
 if($('gestao'))$('gestao').hidden=mode!=='win';
 if($('winStrategyFields'))$('winStrategyFields').hidden=mode!=='win';
 const riskTarget=mode==='win'?$('gestao'):$('binaryFields');
 if(riskTarget&&$('riskPanel'))riskTarget.append($('riskPanel'));
 if($('journalCurrencyLabel'))$('journalCurrencyLabel').textContent=`Resultado em ${mode==='win'?'BRL':$('binaryCurrencyInput')?.value||'BRL'} (+ ganho / − perda)`;
 if($('chart-title'))$('chart-title').textContent=mode==='win'?'WIN · Candles de 5 minutos':`${assetKey()} · Candles de 5 minutos`;
 if($('sourceLabel'))$('sourceLabel').textContent=getSource()||'● Aguardando dados';
 if($('data-range'))$('data-range').textContent=getCandles().length?`${getCandles().length} candles · último: ${new Date(getCandles().at(-1).time*1000).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}`:'Nenhum candle carregado';
 if($('last-update'))$('last-update').textContent=freshness(getCandles());
 notice(getCandles().length?`${getCandles().length} candles carregados. ${freshness(getCandles())}.`:`Nenhum arquivo carregado para ${mode==='win'?'WIN':assetKey()}.`);
 renderChart();
 renderAnalysis();
}
function renderChart() {
 const root=$('chart'); if(!root)return;
 const candles=getCandles();
 if(!candles.length){root.innerHTML='<div class="chart-empty">Importe candles de 5 minutos para visualizar o gráfico. Nenhuma cotação ao vivo conectada.</div>';return;}
 const data=candles.slice(-80), w=960,h=350,pad=36;
 const lo=Math.min(...data.map(c=>c.low)),hi=Math.max(...data.map(c=>c.high));
 const span=Math.max(hi-lo,activeMode==='win'?5:0.00001), y=v=>pad+(hi-v)/span*(h-pad*2), step=(w-pad*2)/data.length, cw=Math.max(2,step*.62);
 const grid=Array.from({length:5},(_,i)=>{let v=lo+span*i/4, py=y(v);return `<line x1="${pad}" x2="${w-pad}" y1="${py}" y2="${py}" stroke="#283441"/><text x="${w-pad+4}" y="${py+4}" fill="#8b9aa7" font-size="11">${activeMode==='win'?Math.round(v):v.toFixed(5)}</text>`}).join('');
 const bars=data.map((c,i)=>{let x=pad+i*step+step/2, up=c.close>=c.open, color=up?'#29c79b':'#ee7776',top=Math.min(y(c.open),y(c.close)),height=Math.max(1,Math.abs(y(c.open)-y(c.close)));return `<g><line x1="${x}" x2="${x}" y1="${y(c.high)}" y2="${y(c.low)}" stroke="${color}" stroke-width="2"/><rect x="${x-cw/2}" y="${top}" width="${cw}" height="${height}" fill="${color}"/><title>${new Date(c.time*1000).toLocaleString('pt-BR')} | A ${num(c.open)} M ${num(c.high)} m ${num(c.low)} F ${num(c.close)}</title></g>`}).join('');
 root.innerHTML=`<svg viewBox="0 0 ${w+55} ${h}" role="img" aria-label="Gráfico de candles importados, últimos ${data.length} candles">${grid}${bars}</svg>`;
}
function renderAnalysis() {
 const panel=$('signalPanel'),risk=$('riskPanel'),stats=$('statsPanel');
 const candles=getCandles();
 if(!candles.length){if(panel)panel.innerHTML='<span class="eyebrow">AGUARDANDO DADOS</span><h2>Nenhum sinal calculado</h2><p>Importe um CSV de candles de 5 minutos. A análise usa apenas candles fechados.</p>';if(risk)risk.innerHTML='<p>Cadastre a banca e importe candles para calcular o limite de risco.</p>';if(stats)stats.innerHTML='<p>O histórico será avaliado após importar os dados.</p>';return;}
 const opt=options();
 try {
 if(activeMode==='binary'){
   const s=binaryStudy(candles,opt);
   const payout=readNumber('payoutInput',87)/100,asset=assetKey(),currency=$('binaryCurrencyInput')?.value||'BRL';
   if(panel)panel.innerHTML=`<span class="eyebrow">PREVISÃO CONDICIONAL · ${escapeHTML(asset)}</span><h2>${({up:'Possível alta',down:'Possível baixa',wait:'Aguardar'})[s.status]||'Aguardar'}</h2><p>${escapeHTML(s.reason)}</p><div class="signal-values"><span>Entrada a partir de <strong>${s.entryTime?new Date(s.entryTime*1000).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—'}</strong></span><span>Vencimento <strong>${s.expiryTime?new Date(s.expiryTime*1000).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—'}</strong></span></div><small>Hipótese para o próximo candle de 5 minutos. Sem feed ao vivo, um CSV antigo não gera sinal de entrada atual. Probabilidade individual indisponível.</small>`;
   if(risk)risk.innerHTML=`<div class="metric"><span>Valor máximo por entrada (${num(opt.riskPct)}%)</span><strong>${brl(opt.bankroll*opt.riskPct/100,currency)}</strong></div><div class="metric"><span>Payout histórico informado</span><strong>${num(payout*100)}%</strong></div><div class="metric"><span>Acerto mínimo para equilíbrio</span><strong>${payout>0&&payout<=1?num(100/(1+payout))+'%':'Payout inválido'}</strong></div><small>Em uma perda, o valor aplicado pode ser perdido integralmente. Confira o payout e o ativo na plataforma.</small>`;
 } else {
  const s=analyze(candles,opt);currentAnalysis=s;
  const label={buy:'Possível compra',sell:'Possível venda',wait:'Aguardar'}[s.status]||'Aguardar';
  if(panel)panel.innerHTML=`<span class="eyebrow">${opt.strategy==='filtered'?'FILTROS ADX + RSI + CANDLE':'REGRA ORIGINAL'} · WIN</span><h2>${label}</h2><p>${escapeHTML(s.reason)}</p><div class="signal-values"><span>Entrada <strong>${num(s.entry)}</strong></span><span>Stop <strong>${num(s.stop)}</strong></span><span>Alvo <strong>${num(s.target)}</strong></span></div><small>Taxa estimada: indisponível sem validação independente. Não é sinal ao vivo.</small>`;
  if(risk)risk.innerHTML=`<div class="metric"><span>Risco máximo por operação</span><strong>${brl(opt.bankroll*opt.riskPct/100)}</strong></div><div class="metric"><span>Contratos pelo stop e margem</span><strong>${num(s.contracts??0)}</strong></div><div class="metric"><span>Perda estimada no stop</span><strong>${brl(s.riskBRL??0)}</strong></div><small>WIN: R$ 0,20/ponto por contrato. Considere custos, slippage e execução real. Se o mínimo de 1 contrato exceder o limite, aguarde.</small>`;
 }
 if(activeMode==='binary'){
   if(stats){try{const bt=binaryBacktest(candles,{bankroll:opt.bankroll,riskPct:opt.riskPct,payout:readNumber('payoutInput')/100,tiePolicy:$('binaryTieInput')?.value||'loss'});stats.innerHTML=`<div class="metric"><span>Entradas históricas</span><strong>${num(bt.trades)}</strong></div><div class="metric"><span>Acertos / erros / devoluções</span><strong>${num(bt.wins)} / ${num(bt.losses)} / ${num(bt.draws)}</strong></div><div class="metric"><span>Banca simulada</span><strong>${brl(bt.finalBRL,$('binaryCurrencyInput')?.value||'BRL')}</strong></div><small>Acerto histórico: ${bt.winRate==null?'amostra insuficiente':num(bt.winRate*100)+'%'}. Empate conforme a regra informada; devoluções ficam fora da taxa de acerto. Estudo pela abertura e fechamento de um candle, não pelo clique real. Resultado passado não é probabilidade do próximo sinal.</small>`;}catch(e){stats.textContent=e.message;}}
 }else{
   const comparison=compareStrategies(candles,opt);
   if(stats)stats.innerHTML=comparison.ready?`<div class="metric"><span>Trecho reservado</span><strong>30% finais</strong></div><div class="metric"><span>Regra original · sinais</span><strong>${num(comparison.baseline.trades)}</strong></div><div class="metric"><span>Regra original · líquido</span><strong>${brl(comparison.baseline.netBRL)}</strong></div><div class="metric"><span>Regra filtrada · sinais</span><strong>${num(comparison.filtered.trades)}</strong></div><div class="metric"><span>Regra filtrada · líquido</span><strong>${brl(comparison.filtered.netBRL)}</strong></div><small>Acertos original: ${comparison.baseline.winRate==null?'amostra insuficiente':num(comparison.baseline.winRate*100)+'%'} · filtrada: ${comparison.filtered.winRate==null?'amostra insuficiente':num(comparison.filtered.winRate*100)+'%'}. Entrada na abertura seguinte, custos e derrapagem. ${escapeHTML(comparison.reason)}</small>`:`<p>${escapeHTML(comparison.reason)}</p>`;
 }
 }catch(e){notice('Falha na análise: '+e.message,true);}
}
function renderJournal(){const root=$('journalList');if(!root)return;root.innerHTML=journal.length?journal.slice().reverse().map(j=>`<div class="journal-row"><span>${escapeHTML(j.date)} · ${escapeHTML(j.type)}</span><strong class="${j.amount>=0?'positive':'negative'}">${brl(j.amount,j.currency||'BRL')}</strong><small>${escapeHTML(j.note)}</small></div>`).join(''):'<p>Nenhuma operação registrada.</p>';}
function init(){
 for(const [id,value] of Object.entries(stored.settings||{})) if($(id))$(id).value=value;
 for(const id of ['accountInput','riskInput','stopInput','targetInput','feeInput','marginInput','dailyLossInput','maxDailyLossInput','strategyInput','slippageInput','payoutInput','binaryBankrollInput','binaryRiskPctInput','binaryCurrencyInput','binaryDailyLossInput','binaryDailyLimitInput','binaryTieInput']) $(id)?.addEventListener('input',()=>{save();renderAnalysis();});
 $('binaryCurrencyInput')?.addEventListener('change',()=>{if(activeMode==='binary')setMode('binary');});
 $('binaryOTC')?.addEventListener('change',()=>{if(activeMode==='binary')setMode('binary');});
 $('binaryAssetInput')?.addEventListener('change',()=>{save();setMode('binary');});
 $('csvInput')?.addEventListener('change',async event=>{
   const file=event.target.files?.[0];if(!file)return;
   const mode=activeMode,selectedAsset=assetKey();
   try{
     const asset=$('importAssetInput')?.value.trim().toUpperCase()||'',origin=$('importSourceInput')?.value.trim()||'';
     if(!origin)throw Error('Informe a origem do CSV antes de importar.');
     if(mode==='win'&&!/^WIN[GJMQVZ]\d{2}$/.test(asset))throw Error('Informe o contrato WIN de mês par e vencimento, por exemplo WINZ26.');
     if(mode==='binary'&&asset!==selectedAsset.toUpperCase())throw Error(`O ativo declarado deve ser ${selectedAsset}.`);
     if(file.size>8_000_000)throw Error('Arquivo maior que 8 MB. Divida o histórico em partes.');
     const parsed=parseCSV(await file.text(),mode==='win'?{market:'WIN'}:{});
     if(parsed.length<20)throw Error('São necessários pelo menos 20 candles completos.');
     const source=`${asset} · ${origin} · CSV ${file.name}`;
     if(mode==='win'){feeds.win=parsed;sources.win=source;}else{feeds.binary[selectedAsset]=parsed;sources.binary[selectedAsset]=source;}
     setMode(activeMode);notice(`Importados ${parsed.length} candles de ${asset}. Estudo histórico; o CSV não libera entradas no painel principal.`);
   }catch(error){notice('Importação recusada: '+error.message,true);}
   event.target.value='';
 });
 $('modeWin')?.addEventListener('click',()=>setMode('win'));
 $('modeBinary')?.addEventListener('click',()=>setMode('binary'));
 $('analyzeBtn')?.addEventListener('click',renderAnalysis);
 $('journalForm')?.addEventListener('submit',e=>{e.preventDefault();const form=e.currentTarget;let amount=Number(String(form.elements.amount?.value||'').replace(',','.'));if(!Number.isFinite(amount)){notice('Informe um resultado válido.',true);return;}journal.push({date:new Date().toLocaleString('pt-BR'),type:activeMode==='win'?'WIN':assetKey(),amount,currency:activeMode==='win'?'BRL':$('binaryCurrencyInput')?.value||'BRL',note:String(form.elements.note?.value||'').slice(0,200)});save();renderJournal();form.reset();notice('Operação registrada no dispositivo.');});
 $('clearJournal')?.addEventListener('click',()=>{if(confirm('Apagar todos os registros locais do diário?')){journal=[];save();renderJournal();}});
 $('exportJournal')?.addEventListener('click',()=>{
   const csv=['data,tipo,resultado,moeda,observacao',...journal.map(j=>[j.date,j.type,j.amount,j.currency||'BRL',j.note].map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(','))].join('\r\n');
   const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));link.download='diario-win.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
 });
 renderJournal();renderChart();renderAnalysis();setMode('win');
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
