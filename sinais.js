import {readConfig,CONFIG_KEY,SETTINGS_KEY} from './live-config.js';
const $=id=>document.getElementById(id);
const set=(id,value)=>$(id).textContent=value;
const number=(value,digits=2)=>Number.isFinite(value)?value.toLocaleString('pt-BR',{maximumFractionDigits:digits}):'—';
const cash=(value,currency='BRL')=>Number.isFinite(value)?value.toLocaleString('pt-BR',{style:'currency',currency}):'—';
const clock=value=>new Date(value*1000).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo'});
let generation=0,lastSignals={},lastMessage=0,worker,marketData={};
function render(key,signal,now){
  const expired=signal?.validUntil&&now>=signal.validUntil;
  const active=signal&&signal.status!=='wait'&&!expired;
  const state=active?signal.status:'wait';
  $(key+'Card').dataset.state=state;
  set(key+'Direction',({buy:'COMPRA',sell:'VENDA',up:'ALTA · CALL',down:'BAIXA · PUT',wait:'AGUARDAR'})[state]);
  set(key+'Title',key==='binary'&&marketData.binary?.name?marketData.binary.name:signal?.symbol||(key==='win'?'WIN':'Ativo da plataforma'));
  set(key+'Source',active?`${signal.provider} · preço ${clock(signal.quoteTime)}`:'Sem entrada válida');
  set(key+'Reason',expired?'Janela de entrada encerrada. Aguarde uma nova leitura.':signal?.reason||'Conferindo a conexão com a fonte.');
  set(key+'Validity',active?`${signal.studyOnly?'Estudo até':'Janela até'} ${clock(signal.validUntil)} · ${Math.max(0,Math.ceil(signal.validUntil-now))} s restantes`:'Nenhuma entrada liberada');
  set(key+'Entry',active?number(signal.entry,key==='win'?0:6):'—');
  if(key==='win'){
    for(const [id,value] of Object.entries({winStop:number(signal?.stop,0),winTarget:number(signal?.target,0),winContracts:number(signal?.contracts,0),winRisk:cash(signal?.riskBRL),winDistances:`${number(signal?.stopPoints)} / ${number(signal?.targetPoints)} pts`,winGain:cash(signal?.maxGainBRL)}))set(id,active?value:'—');
  }else{
    const currency=signal?.currency||'BRL';
    const fields={binaryEntryWindow:active?`Até ${clock(signal.validUntil)}`:'—',binaryExpiry:signal?.expiryMode==='fixed'?clock(signal.expiryTime):'5 min após execução',binaryStake:cash(signal?.stake,currency),binaryPayout:number(signal?.payoutNet*100)+'%',binaryGain:cash(signal?.gain,currency),binaryLoss:cash(signal?.maxLoss,currency),binaryBreakEven:number(signal?.breakEven*100)+'%',binaryTie:signal?.tiePolicy==='refund'?'Devolução do valor':'Perda do valor'};
    for(const [id,value] of Object.entries(fields))set(id,active?value:'—');
  }
}
function tick(){
  const now=Date.now()/1000;
  if(navigator.onLine===false){lastSignals={};marketData={};set('runtimeStatus','Navegador sem conexão. Entradas bloqueadas.');}
  set('clock',clock(now));
  if(lastMessage&&now-lastMessage>3){lastSignals={};set('runtimeStatus','Processamento sem atualização. Entradas bloqueadas; recarregue o painel.');}
  const data=marketData.binary;
  const fresh=data?.connected&&Number.isFinite(data.quoteTime)&&now-data.quoteTime<10&&data.quoteTime<=now+2;
  set('binaryMarketData',fresh?`Preço público: ${number(data.price,6)} · ${clock(data.quoteTime)} · estudo sem conta${data.instrumentType==='provider-synthetic-index'?' · índice sintético Deriv, não WIN/B3':''}`:'Sem cotação pública atual. Nenhum preço de entrada é inventado.');
  for(const key of ['win','binary'])render(key,lastSignals[key],now);
  if(fresh&&!lastSignals.binary?.validUntil)set('binarySource',data.provider+' · preço atual');
}
function configure(){
  generation++;lastSignals={};marketData={};lastMessage=0;tick();
  const config=readConfig(localStorage);
  set('runtimeStatus',Object.values(config.feeds).some(feed=>feed.url)?'Conferindo os dados das fontes. Sinais são condicionais e expiram; não enviamos ordens.':'Nenhuma fonte em tempo real conectada. Abra Análise e fontes para configurar a integração; CSVs não liberam entradas neste painel.');
  worker?.postMessage({type:'configure',generation,config});
}
try{
  worker=new Worker(new URL('./signal-worker.js?v=20261224-2',import.meta.url),{type:'module'});
  worker.onmessage=event=>{
    if(event.data?.type!=='signals'||event.data.generation!==generation)return;
    lastSignals=event.data.signals;marketData=event.data.marketData||{};lastMessage=Date.now()/1000;
    set('lastEvaluation',`Última conferência: ${clock(event.data.now)}`);
    if(marketData.binary?.studyOnly)set('runtimeStatus','Deriv: dados públicos para estudo, sem conta ou execução. WIN depende da sua fonte autorizada. Nenhuma taxa de acerto real foi medida.');
    tick();
  };
  worker.onerror=()=>{lastSignals={};marketData={};lastMessage=0;set('runtimeStatus','Falha no processamento. Entradas bloqueadas; recarregue o painel.');tick();};
  configure();
}catch{set('runtimeStatus','O navegador não iniciou o processamento. Entradas bloqueadas.');}
addEventListener('storage',event=>{if([CONFIG_KEY,SETTINGS_KEY,null].includes(event.key))configure();});
addEventListener('visibilitychange',()=>{if(!document.hidden){lastSignals={};tick();configure();}});
setInterval(tick,1000);
