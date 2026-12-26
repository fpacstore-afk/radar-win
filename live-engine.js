// Read-only signal presentation. A declared live feed is required; CSVs never enter here.
import {analyze,binaryStudy,sizePosition,POINT_BRL,TICK} from './engine.js';
export const ENTRY_WINDOW_SECONDS=10;
export const MAX_QUOTE_AGE_SECONDS=10;
const num=Number.isFinite;
const tick=value=>num(value)&&Math.abs(value/TICK-Math.round(value/TICK))<1e-8;
const fresh=(time,now,age=MAX_QUOTE_AGE_SECONDS)=>num(time)&&time<=now+2&&now-time<age;
const nonempty=value=>typeof value==='string'&&value.trim().length>0;
const money=value=>Math.round(value*100)/100;
const cents=value=>num(value)&&Math.abs(value*100-Math.round(value*100))<1e-8;

export function endpointURL(value){
  const url=new URL(value);
  if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)))throw Error('Use HTTPS; HTTP só é permitido em loopback para desenvolvimento.');
  if(url.username||url.password||url.search||url.hash)throw Error('O endereço não deve conter senha, token, consulta ou fragmento. Use autenticação no serviço.');
  return url.href;
}

function validateCandles(candles,market,now){
  if(!Array.isArray(candles)||candles.length<75||candles.length>5000)throw Error('Histórico insuficiente ou maior que 5.000 candles.');
  for(let i=0;i<candles.length;i++){
    const c=candles[i],previous=candles[i-1];
    if(!c||!['time','open','high','low','close','volume'].every(key=>num(c[key]))||c.time<=0||c.time%300!==0||c.time+300>now||Math.min(c.open,c.high,c.low,c.close)<=0||c.volume<0||c.high<Math.max(c.open,c.close,c.low)||c.low>Math.min(c.open,c.close,c.high))throw Error('Candle inválido, aberto ou sem alinhamento de 5 minutos.');
    if(previous&&(c.time<=previous.time||(c.time-previous.time<3600&&c.time-previous.time!==300)))throw Error('Candles repetidos, fora de ordem ou com lacuna intradiária.');
    if(market==='win'&&![c.open,c.high,c.low,c.close].every(tick))throw Error('Preço WIN fora do tick de 5 pontos.');
  }
  const last=candles.at(-1);
  if(now-last.time-300>=300)throw Error('Falta o último candle fechado de 5 minutos.');
  if(candles.slice(-12).some((c,i,array)=>i&&c.time-array[i-1].time!==300))throw Error('Histórico recente interrompido; aguarde uma hora contínua de dados.');
}

export function validateSnapshot(snapshot,feed,now,{marketOnly=false}={}){
  if(!num(now))throw Error('Relógio inválido.');
  if(!snapshot||snapshot.schemaVersion!==1||snapshot.mode!=='live'||snapshot.dataKind!=='market')throw Error('Fonte sem identificação de dados reais ao vivo; CSV, replay e demonstração não liberam entradas.');
  if(!nonempty(feed.symbol)||!nonempty(feed.provider))throw Error('Confirme o ativo e o provedor na página de análise.');
  if(snapshot.market!==feed.market||snapshot.symbol!==feed.symbol||snapshot.provider!==feed.provider)throw Error('Ativo, mercado ou provedor diferente do configurado.');
  if(snapshot.intervalSeconds!==300||snapshot.timestampBasis!=='bar-open')throw Error('A fonte deve fornecer candles de 5 minutos pelo horário de abertura.');
  if(!fresh(snapshot.generatedAt,now))throw Error('Fonte atrasada ou relógio incompatível.');
  if(snapshot.tradingStatus!=='open'||!num(snapshot.sessionEndsAt)||snapshot.sessionEndsAt<=now+ENTRY_WINDOW_SECONDS)throw Error('Mercado fechado ou sessão sem janela suficiente para entrada.');
  if(!snapshot.quote||!fresh(snapshot.quote.time,now)||snapshot.quote.time>snapshot.generatedAt+2)throw Error('Cotação desatualizada ou incompatível com o relógio da fonte.');
  validateCandles(snapshot.candles,feed.market,now);
  if(snapshot.candles.at(-1).time+300>snapshot.generatedAt+2)throw Error('A fonte publicou um fechamento posterior ao seu relógio.');
  if(feed.market==='win'){
    if(!/^WIN[GJMQVZ]\d{2}$/.test(snapshot.symbol)||snapshot.venue!=='B3'||snapshot.volumeType!=='quantity')throw Error('Confirme contrato WIN de mês par, B3 e volume em quantidade.');
    const expiry=new Date(snapshot.contractExpiresAt*1000);
    const codes={G:2,J:4,M:6,Q:8,V:10,Z:12};
    if(!num(snapshot.contractExpiresAt)||snapshot.contractExpiresAt<=now||expiry.getUTCFullYear()!==2000+Number(snapshot.symbol.slice(-2))||expiry.getUTCMonth()+1!==codes[snapshot.symbol[3]])throw Error('Contrato vencido ou vencimento incompatível com o ticker.');
    const {bid,ask}=snapshot.quote;
    if(!tick(bid)||!tick(ask)||bid<=0||ask<bid)throw Error('Bid/ask WIN inválidos.');
  }else if(feed.market==='binary'){
    if(!num(snapshot.quote.price)||snapshot.quote.price<=0||snapshot.priceBasis!=='platform')throw Error('A cotação deve ser a mesma usada pela plataforma de binárias.');
    if(marketOnly)return snapshot;
    const c=snapshot.contract;
    if(!c||c.durationSeconds!==300||!['fixed','rolling'].includes(c.expiryMode)||!['refund','loss'].includes(c.tiePolicy)||!fresh(c.payoutTime,now)||!num(c.payoutNet)||c.payoutNet<=0||c.payoutNet>1||!['BRL','USD','EUR'].includes(c.currency)||!cents(c.minStake)||c.minStake<0.01||!cents(c.stakeStep)||c.stakeStep<0.01)throw Error('Contrato binário incompleto: confirme duração de 5 min, payout líquido atual, moeda, mínimo e regra de empate.');
    if(c.expiryMode!==feed.expiryMode)throw Error('O tipo de vencimento difere do configurado na análise.');
    if(c.expiryMode==='fixed'&&(!num(c.expiryTime)||!num(c.entryCutoff)||c.entryCutoff>c.expiryTime||now>=c.entryCutoff||c.expiryTime>snapshot.sessionEndsAt))throw Error('Vencimento ou horário limite de entrada inválido.');
    if(c.expiryMode==='rolling'&&now+300>snapshot.sessionEndsAt)throw Error('A sessão não comporta cinco minutos após a entrada.');
  }else throw Error('Mercado desconhecido.');
  return snapshot;
}

export function evaluateSignal(snapshot,feed,options={},now=Date.now()/1000,connectionError=''){
  const wait=reason=>({status:'wait',reason,market:feed.market,symbol:feed.symbol||'',provider:feed.provider||'',confidence:null,entry:null,stop:null,target:null,contracts:0,validUntil:null});
  if(!feed.url)return wait('Fonte em tempo real não conectada. Configure os dados na página de análise.');
  if(connectionError)return wait(connectionError);
  if(!snapshot)return wait('Aguardando a primeira atualização da fonte.');
  try{
    validateSnapshot(snapshot,feed,now,{marketOnly:feed.market==='binary'});
    const decisionTime=snapshot.candles.at(-1).time+300;
    if(decisionTime%900!==0)return wait('Aguardando o próximo fechamento de 15 minutos.');
    const validUntil=decisionTime+ENTRY_WINDOW_SECONDS;
    if(now<decisionTime||now>=validUntil)return wait('Janela de entrada encerrada. Aguarde um novo fechamento de 15 minutos.');
    if(feed.market==='win'){
      const signal=analyze(snapshot.candles,{...options,now});
      if(signal.status==='wait')return wait(signal.reason);
      const slip=Number(options.slippagePoints??5),maxDrift=Number(options.maxEntryDriftPoints??20);
      if(!num(slip)||slip<0||!tick(slip)||!num(maxDrift)||maxDrift<0||!tick(maxDrift))return wait('Confira derrapagem e distância máxima da entrada.');
      const entry=signal.status==='buy'?snapshot.quote.ask:snapshot.quote.bid;
      if(Math.abs(entry-signal.entry)>maxDrift)return wait('O preço se afastou da referência do fechamento; entrada cancelada.');
      if(signal.status==='buy'&&entry<=signal.metrics.vwap||signal.status==='sell'&&entry>=signal.metrics.vwap)return wait('A cotação atual deixou de confirmar a direção da VWAP.');
      const stopPoints=Math.abs(signal.entry-signal.stop),targetPoints=Math.abs(signal.entry-signal.target);
      const sizing=sizePosition({...options,stopPoints,feePerContract:Number(options.feePerContract??0)+2*slip*POINT_BRL});
      if(!sizing.contracts)return wait(sizing.reason);
      const direction=signal.status==='buy'?1:-1;
      return {...signal,...sizing,market:'win',symbol:feed.symbol,provider:feed.provider,entry,stop:entry-direction*stopPoints,target:entry+direction*targetPoints,stopPoints,targetPoints,
        maxGainBRL:money(targetPoints*POINT_BRL*sizing.contracts),decisionTime,validUntil:Math.min(validUntil,snapshot.quote.time+MAX_QUOTE_AGE_SECONDS),quoteTime:snapshot.quote.time,
        reason:'Cenário condicional pelo bid/ask atual. Confira o preço e as saídas antes da execução manual; custos, gaps e execução podem ampliar a perda.'};
    }
    const signal=binaryStudy(snapshot.candles,{now});
    if(signal.status==='wait')return wait(signal.reason);
    const c=snapshot.contract?.proposals?{...snapshot.contract,...snapshot.contract.proposals[signal.status]}:snapshot.contract;
    validateSnapshot({...snapshot,contract:c},feed,now);
    const bank=Number(options.binaryBankroll),pct=Number(options.binaryRiskPct),loss=Number(options.binaryDailyLoss??0),limit=Number(options.binaryDailyLimit??0);
    if(!num(bank)||bank<=0||!num(pct)||pct<=0||pct>100||!num(loss)||loss<0||!num(limit)||limit<0||options.binaryCurrency!==c.currency)return wait('Confira banca, risco, limites e moeda da conta binária na análise.');
    const risk=Math.max(0,Math.min(bank*pct/100,limit>0?limit-loss:Infinity));
    const stake=money(Math.floor((risk+1e-9)/c.stakeStep)*c.stakeStep);
    if(stake<c.minStake||stake>risk+1e-8)return wait('O valor mínimo da plataforma excede o limite de risco.');
    if(c.quotedStake!==undefined&&(!num(c.quotedStake)||Math.abs(stake-c.quotedStake)>1e-8))return wait('A proposta recebida não corresponde ao valor calculado. Aguarde nova cotação.');
    if(c.expiryMode==='fixed'&&c.expiryTime!==decisionTime+300)return wait('O vencimento fixo não corresponde ao próximo fechamento de 5 minutos.');
    return {...signal,market:'binary',symbol:feed.symbol,provider:feed.provider,entry:snapshot.quote.price,stake,currency:c.currency,payoutNet:c.payoutNet,
      gain:money(stake*c.payoutNet),maxLoss:stake,breakEven:1/(1+c.payoutNet),tiePolicy:c.tiePolicy,expiryMode:c.expiryMode,durationSeconds:300,
      expiryTime:c.expiryMode==='fixed'?c.expiryTime:null,expiryIfEnteredNow:c.expiryMode==='rolling'?now+300:c.expiryTime,
      decisionTime,validUntil:Math.min(validUntil,snapshot.quote.time+MAX_QUOTE_AGE_SECONDS,c.payoutTime+MAX_QUOTE_AGE_SECONDS,c.expiryMode==='fixed'?c.entryCutoff:Infinity),quoteTime:snapshot.quote.time,
      studyOnly:snapshot.studyOnly===true,
      reason:snapshot.studyOnly?'Cenário de estudo com preços e proposta públicos. Não corresponde a uma conta ou execução real; não há probabilidade individual medida.':'Hipótese de direção por cinco minutos, sem probabilidade individual medida. A plataforma determina o preço aceito e o vencimento efetivo.'};
  }catch(error){return wait(error.message);}
}
