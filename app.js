import { parseCSV, analyze, binaryStudy, compareStrategies } from './engine.js';

const KEY = 'win-lab-v1';
const $ = id => document.getElementById(id);
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brl = n => Number.isFinite(Number(n)) ? Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}) : '—';
const num = n => n!==null&&n!==undefined&&Number.isFinite(Number(n)) ? Number(n).toLocaleString('pt-BR',{maximumFractionDigits:2}) : '—';
const readNumber = (id, fallback=0) => { const v = Number(String($(id)?.value ?? '').replace(',','.')); return Number.isFinite(v) ? v : fallback; };
const stored = (() => {try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return {}}})();
let candles = [];
let activeMode = 'win';
let journal = Array.isArray(stored.journal) ? stored.journal : [];
let currentAnalysis = null;

function save() {
  const settings = {};
  for (const id of ['accountInput','riskInput','stopInput','targetInput','feeInput','marginInput','dailyLossInput','maxDailyLossInput','strategyInput','slippageInput']) if ($(id)) settings[id] = $(id).value;
  localStorage.setItem(KEY, JSON.stringify({settings,journal}));
}
function notice(message, error=false) { const node=$('statusLabel'); if(node){node.textContent=message;node.dataset.error=error?'true':'false';} }
function options() {return {bankroll:readNumber('accountInput'),riskPct:readNumber('riskInput',1),dailyLoss:readNumber('dailyLossInput'),maxDailyLoss:readNumber('maxDailyLossInput'),feePerContract:readNumber('feeInput'),marginPerContract:readNumber('marginInput',155),manualStopPoints:readNumber('stopInput'),manualTargetPoints:readNumber('targetInput'),strategy:$('strategyInput')?.value||'filtered',slippagePoints:readNumber('slippageInput',5)};}
function setMode(mode) {
 activeMode=mode;
 $('modeWin')?.classList.toggle('active',mode==='win');
 $('modeBinary')?.classList.toggle('active',mode==='binary');
 renderAnalysis();
}
function renderChart() {
 const root=$('chart'); if(!root)return;
 if(!candles.length){root.innerHTML='<div class="chart-empty">Importe candles de 5 minutos para visualizar o gráfico. Nenhuma cotação ao vivo conectada.</div>';return;}
 const data=candles.slice(-80), w=960,h=350,pad=36;
 const lo=Math.min(...data.map(c=>c.low)),hi=Math.max(...data.map(c=>c.high));
 const span=Math.max(hi-lo,10), y=v=>pad+(hi-v)/span*(h-pad*2), step=(w-pad*2)/data.length, cw=Math.max(2,step*.62);
 const grid=Array.from({length:5},(_,i)=>{let v=lo+span*i/4, py=y(v);return `<line x1="${pad}" x2="${w-pad}" y1="${py}" y2="${py}" stroke="#283441"/><text x="${w-pad+4}" y="${py+4}" fill="#8b9aa7" font-size="11">${Math.round(v)}</text>`}).join('');
 const bars=data.map((c,i)=>{let x=pad+i*step+step/2, up=c.close>=c.open, color=up?'#29c79b':'#ee7776',top=Math.min(y(c.open),y(c.close)),height=Math.max(1,Math.abs(y(c.open)-y(c.close)));return `<g><line x1="${x}" x2="${x}" y1="${y(c.high)}" y2="${y(c.low)}" stroke="${color}" stroke-width="2"/><rect x="${x-cw/2}" y="${top}" width="${cw}" height="${height}" fill="${color}"/><title>${new Date(c.time*1000).toLocaleString('pt-BR')} | A ${num(c.open)} M ${num(c.high)} m ${num(c.low)} F ${num(c.close)}</title></g>`}).join('');
 root.innerHTML=`<svg viewBox="0 0 ${w+55} ${h}" role="img" aria-label="Gráfico de candles importados, últimos ${data.length} candles">${grid}${bars}</svg>`;
}
function renderAnalysis() {
 const panel=$('signalPanel'),risk=$('riskPanel'),stats=$('statsPanel');
 if(!candles.length){if(panel)panel.innerHTML='<span class="eyebrow">AGUARDANDO DADOS</span><h2>Nenhum sinal calculado</h2><p>Importe um CSV de candles de 5 minutos. A análise usa apenas candles fechados.</p>';if(risk)risk.innerHTML='<p>Cadastre a banca e importe candles para calcular o limite de risco.</p>';if(stats)stats.innerHTML='<p>O histórico será avaliado após importar os dados.</p>';return;}
 const opt=options();
 try {
 if(activeMode==='binary'){
   const s=binaryStudy(candles,opt);
   if(panel)panel.innerHTML=`<span class="eyebrow">ESTUDO · EXPIRAÇÃO 5 MIN</span><h2>${({up:'Alta',down:'Baixa',wait:'Aguardar'})[s.status]||'Aguardar'}</h2><p>${escapeHTML(s.reason)}</p><small>Probabilidade: indisponível sem calibração independente. Registro simulado; não envia ordens.</small>`;
   if(risk)risk.innerHTML='<p>Opções binárias têm risco de perda integral do valor aplicado. Defina um teto por operação e registre os resultados no diário.</p>';
 } else {
  const s=analyze(candles,opt);currentAnalysis=s;
  const label={buy:'Possível compra',sell:'Possível venda',wait:'Aguardar'}[s.status]||'Aguardar';
  if(panel)panel.innerHTML=`<span class="eyebrow">${opt.strategy==='filtered'?'FILTROS ADX + RSI + CANDLE':'REGRA ORIGINAL'} · WIN</span><h2>${label}</h2><p>${escapeHTML(s.reason)}</p><div class="signal-values"><span>Entrada <strong>${num(s.entry)}</strong></span><span>Stop <strong>${num(s.stop)}</strong></span><span>Alvo <strong>${num(s.target)}</strong></span></div><small>Taxa estimada: indisponível sem validação independente. Não é sinal ao vivo.</small>`;
  if(risk)risk.innerHTML=`<div class="metric"><span>Risco máximo por operação</span><strong>${brl(opt.bankroll*opt.riskPct/100)}</strong></div><div class="metric"><span>Contratos pelo stop e margem</span><strong>${num(s.contracts??0)}</strong></div><div class="metric"><span>Perda estimada no stop</span><strong>${brl(s.riskBRL??0)}</strong></div><small>WIN: R$ 0,20/ponto por contrato. Considere custos, slippage e execução real. Se o mínimo de 1 contrato exceder o limite, aguarde.</small>`;
 }
 const comparison=compareStrategies(candles,opt);
 if(stats)stats.innerHTML=comparison.ready?`<div class="metric"><span>Trecho reservado</span><strong>30% finais</strong></div><div class="metric"><span>Regra original · sinais</span><strong>${num(comparison.baseline.trades)}</strong></div><div class="metric"><span>Regra original · líquido</span><strong>${brl(comparison.baseline.netBRL)}</strong></div><div class="metric"><span>Regra filtrada · sinais</span><strong>${num(comparison.filtered.trades)}</strong></div><div class="metric"><span>Regra filtrada · líquido</span><strong>${brl(comparison.filtered.netBRL)}</strong></div><small>Acertos original: ${comparison.baseline.winRate==null?'amostra insuficiente':num(comparison.baseline.winRate*100)+'%'} · filtrada: ${comparison.filtered.winRate==null?'amostra insuficiente':num(comparison.filtered.winRate*100)+'%'}. Entrada na abertura seguinte, custos e derrapagem. ${escapeHTML(comparison.reason)}</small>`:`<p>${escapeHTML(comparison.reason)}</p>`;
 }catch(e){notice('Falha na análise: '+e.message,true);}
}
function renderJournal(){const root=$('journalList');if(!root)return;root.innerHTML=journal.length?journal.slice().reverse().map(j=>`<div class="journal-row"><span>${escapeHTML(j.date)} · ${escapeHTML(j.type)}</span><strong class="${j.amount>=0?'positive':'negative'}">${brl(j.amount)}</strong><small>${escapeHTML(j.note)}</small></div>`).join(''):'<p>Nenhuma operação registrada.</p>';}
function init(){
 for(const [id,value] of Object.entries(stored.settings||{})) if($(id))$(id).value=value;
 for(const id of ['accountInput','riskInput','stopInput','targetInput','feeInput','marginInput','dailyLossInput','maxDailyLossInput','strategyInput','slippageInput']) $(id)?.addEventListener('input',()=>{save();renderAnalysis();});
 $('csvInput')?.addEventListener('change',async e=>{let file=e.target.files?.[0];if(!file)return;try {const parsed=parseCSV(await file.text());if(parsed.length<20)throw Error('São necessários pelo menos 20 candles completos.');candles=parsed;const last=new Date(parsed.at(-1).time*1000).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});const source=$('sourceLabel');if(source)source.textContent=`CSV: ${file.name} · ${parsed.length} candles`;if($('data-range'))$('data-range').textContent=`${parsed.length} candles · último: ${last}`;if($('last-update'))$('last-update').textContent='Fonte: arquivo local · sem atualização automática';notice(`Arquivo importado: ${parsed.length} candles. Dados locais, sem conexão ao vivo.`);renderChart();renderAnalysis();}catch(err){candles=[];renderChart();renderAnalysis();notice('CSV inválido: '+err.message,true);}});
 $('modeWin')?.addEventListener('click',()=>setMode('win'));
 $('modeBinary')?.addEventListener('click',()=>setMode('binary'));
 $('analyzeBtn')?.addEventListener('click',renderAnalysis);
 $('journalForm')?.addEventListener('submit',e=>{e.preventDefault();const form=e.currentTarget;let amount=Number(String(form.elements.amount?.value||'').replace(',','.'));if(!Number.isFinite(amount)){notice('Informe um resultado válido.',true);return;}journal.push({date:new Date().toLocaleString('pt-BR'),type:activeMode==='win'?'WIN':'Estudo 5 min',amount,note:String(form.elements.note?.value||'').slice(0,200)});save();renderJournal();form.reset();notice('Operação registrada no dispositivo.');});
 $('clearJournal')?.addEventListener('click',()=>{if(confirm('Apagar todos os registros locais do diário?')){journal=[];save();renderJournal();}});
 $('exportJournal')?.addEventListener('click',()=>{
   const csv=['data,tipo,resultado_brl,observacao',...journal.map(j=>[j.date,j.type,j.amount,j.note].map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(','))].join('\r\n');
   const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));link.download='diario-win.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
 });
 renderJournal();renderChart();renderAnalysis();setMode('win');
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
