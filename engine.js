// Analysis is deliberately deterministic and educational. No execution or claimed forecast accuracy.
export const POINT_BRL = 0.2;
export const TICK = 5;
const roundTick = n => Math.round(n / TICK) * TICK;
const finite = n => Number.isFinite(n);

export function parseCSV(text) {
  const rows = String(text).trim().split(/\r?\n/).filter(Boolean);
  if (rows.length < 2) throw Error('CSV sem candles. Inclua cabeçalho e dados.');
  const sep = rows[0].includes(';') ? ';' : ',';
  const headers = rows.shift().split(sep).map(x => x.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  const names = {time:['time','timestamp','data','datetime','date'],open:['open','abertura'],high:['high','maxima','max'],low:['low','minima','min'],close:['close','fechamento'],volume:['volume','vol']};
  const indexes = Object.fromEntries(Object.entries(names).map(([key, aliases]) => [key, headers.findIndex(h => aliases.includes(h))]));
  if (['time','open','high','low','close'].some(key => indexes[key] < 0)) throw Error('Cabeçalho esperado: time,open,high,low,close,volume.');
  let previousTime = 0;
  const candles = rows.map((row, i) => {
    const cells = row.split(sep).map(x => x.trim().replace(/^"|"$/g,''));
    const raw = cells[indexes.time];
    let time = /^\d+$/.test(raw) ? Number(raw) : Date.parse(raw) / 1000;
    if (time > 1e12) time /= 1000;
    const value = key => Number((cells[indexes[key]] || '').replace(',', '.'));
    const c = {time,open:value('open'),high:value('high'),low:value('low'),close:value('close'),volume:indexes.volume < 0 ? 0 : value('volume')};
    if (!Object.values(c).every(finite) || c.time <= 0 || c.volume < 0 || c.high < Math.max(c.open,c.close,c.low) || c.low > Math.min(c.open,c.close,c.high)) throw Error(`Candle inválido na linha ${i+2}.`);
    if (i && c.time <= previousTime) throw Error(`Horários fora de ordem ou repetidos na linha ${i+2}.`);
    previousTime = c.time;
    return c;
  });
  if (candles.some((c,i) => i && c.time-candles[i-1].time !== 300 && c.time-candles[i-1].time < 3600)) throw Error('Use candles de 5 minutos; lacunas intradiárias ou outro intervalo detectados.');
  return candles;
}

export function sizePosition({bankroll=0,riskPct=1,stopPoints=0,feePerContract=0,maxContracts=100,dailyLoss=0,maxDailyLoss=0,marginPerContract=155}={}) {
  const nums=[bankroll,riskPct,stopPoints,feePerContract,maxContracts,dailyLoss,maxDailyLoss,marginPerContract].map(Number);
  if (nums.some(n=>!finite(n)) || bankroll<=0 || riskPct<=0 || riskPct>100 || stopPoints<=0 || feePerContract<0 || maxContracts<1 || dailyLoss<0 || maxDailyLoss<0 || marginPerContract<=0) return {contracts:0,riskBRL:0,reason:'Confira banca, risco, stop, custos e limites.'};
  const available = Math.max(0,Math.min(bankroll*riskPct/100, maxDailyLoss>0? maxDailyLoss-dailyLoss : Infinity));
  const perContract = stopPoints*POINT_BRL+Number(feePerContract);
  const contracts = Math.max(0,Math.min(Math.floor(maxContracts),Math.floor(available/perContract),Math.floor(bankroll/marginPerContract)));
  return {contracts,riskBRL:Math.round(contracts*perContract*100)/100,reason:contracts?'Risco calculado pelo stop, incluindo custos.':'Banca ou limite diário insuficiente para 1 contrato.'};
}

function ema(values, length) {
  let result=values[0]; const alpha=2/(length+1);
  for(let i=1;i<values.length;i++) result=alpha*values[i]+(1-alpha)*result;
  return result;
}
function atr(candles,length=14) {
  const ranges=candles.slice(-length).map((c,i,arr)=>{
    const prev=candles[candles.length-arr.length+i-1]?.close ?? c.open;
    return Math.max(c.high-c.low,Math.abs(c.high-prev),Math.abs(c.low-prev));
  });
  return ranges.reduce((a,b)=>a+b,0)/ranges.length;
}
export function aggregate15(candles) {
  const groups=new Map();
  for(const c of candles){const bucket=Math.floor(c.time/900)*900; const g=groups.get(bucket); if(!g) groups.set(bucket,{time:bucket,open:c.open,high:c.high,low:c.low,close:c.close,volume:c.volume,count:1}); else {g.high=Math.max(g.high,c.high);g.low=Math.min(g.low,c.low);g.close=c.close;g.volume+=c.volume;g.count++;}}
  return [...groups.values()].filter(g=>g.count===3 && candles.some(c=>c.time===g.time+600)).map(({count,...rest})=>rest);
}
export function analyze(candles,options={}) {
  const wait=(reason,metrics={})=>({status:'wait',reason,entry:null,stop:null,target:null,contracts:0,riskBRL:0,confidence:null,metrics});
  if(!Array.isArray(candles)||candles.length<75) return wait('Aguardando pelo menos 75 candles válidos de 5 minutos.');
  const now=Number(options.now??Date.now()/1000),last=candles.at(-1);
  if(!finite(now)||now-last.time>900||now<last.time) return wait('Dados desatualizados ou relógio incompatível. Atualize a fonte antes de analisar.');
  const bars=aggregate15(candles);
  if(bars.length<20) return wait('Aguardando 20 candles completos de 15 minutos.');
  const closes=bars.map(c=>c.close),fast=ema(closes,9),slow=ema(closes,20),volatility=atr(bars);
  const session= candles.filter(c=> new Date(c.time*1000).toISOString().slice(0,10)===new Date(last.time*1000).toISOString().slice(0,10));
  const volume=session.reduce((sum,c)=>sum+c.volume,0);
  const vwap=volume>0?session.reduce((sum,c)=>sum+((c.high+c.low+c.close)/3)*c.volume,0)/volume:null;
  const metrics={ema9:fast,ema20:slow,vwap,atr15:volatility,candles15:bars.length};
  if(!vwap) return wait('Volume ausente: VWAP indisponível. Informe volume real no CSV.',metrics);
  if(volatility<10||Math.abs(fast-slow)<TICK) return wait('Tendência ou volatilidade insuficiente; sem sinal.',metrics);
  const status=fast>slow&&last.close>vwap?'buy':fast<slow&&last.close<vwap?'sell':'wait';
  if(status==='wait') return wait('EMA e VWAP não concordam; aguarde.',metrics);
  const requested=Number(options.manualStopPoints);
  const entry=roundTick(last.close),stopPoints=finite(requested)&&requested>0?Math.max(TICK,roundTick(requested)):Math.max(20,roundTick(volatility*.65));
  const requestedTarget=Number(options.manualTargetPoints);
  const targetPoints=finite(requestedTarget)&&requestedTarget>0?Math.max(TICK,roundTick(requestedTarget)):roundTick(stopPoints*1.5);
  const stop=entry+(status==='buy'?-stopPoints:stopPoints),target=entry+(status==='buy'?targetPoints:-targetPoints);
  const sizing=sizePosition({...options,stopPoints});
  if(!sizing.contracts) return wait(sizing.reason,metrics);
  return {status,reason:`EMA 9 ${status==='buy'?'acima':'abaixo'} da EMA 20 e preço ${status==='buy'?'acima':'abaixo'} da VWAP. Entrada apenas como cenário de estudo.`,entry,stop,target:roundTick(target),contracts:sizing.contracts,riskBRL:sizing.riskBRL,confidence:null,metrics};
}

export function backtest(candles, options={}) {
  const records=[];
  if(!Array.isArray(candles)||candles.length<80) return {trades:0,wins:0,losses:0,winRate:null,netBRL:0,records};
  // Decisions at completed bars; outcome checked only on future candles, with pessimistic same-bar fills.
  for(let i=74;i<candles.length-1;i+=3){
    const s=analyze(candles.slice(0,i+1),{...options,now:candles[i].time});
    if(s.status==='wait')continue;
    let exit=null;
    for(let j=i+1;j<Math.min(i+13,candles.length);j++){
      const c=candles[j];const stopHit=s.status==='buy'?c.low<=s.stop:c.high>=s.stop;
      const targetHit=s.status==='buy'?c.high>=s.target:c.low<=s.target;
      if(stopHit||targetHit){exit=stopHit?s.stop:s.target;break;}
      if(j===Math.min(i+12,candles.length-1)) exit=c.close;
    }
    if(exit===null)continue;
    const points=(exit-s.entry)*(s.status==='buy'?1:-1);
    const net=points*POINT_BRL*s.contracts-Number(options.feePerContract||0)*s.contracts;
    records.push({time:candles[i].time,direction:s.status,entry:s.entry,exit,netBRL:Math.round(net*100)/100});
    i+=12;
  }
  const wins=records.filter(r=>r.netBRL>0).length,losses=records.length-wins;
  return {trades:records.length,wins,losses,winRate:records.length>=30?wins/records.length:null,netBRL:Math.round(records.reduce((sum,r)=>sum+r.netBRL,0)*100)/100,records};
}

export function binaryStudy(candles){
  if(!Array.isArray(candles)||candles.length<75) return {status:'wait',reason:'Importe pelo menos 75 candles de 5 minutos.',confidence:null};
  const signal=analyze(candles,{bankroll:1000000,riskPct:1,now:candles.at(-1).time});
  return {status:signal.status==='buy'?'up':signal.status==='sell'?'down':'wait',reason:signal.status==='wait'?signal.reason:'Cenário hipotético para observar o próximo candle de 5 minutos; sem promessa de resultado.',confidence:null};
}
