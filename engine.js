// Analysis is deliberately deterministic and educational. No execution or claimed forecast accuracy.
export const POINT_BRL = 0.2;
export const TICK = 5;
const roundTick = n => Math.round(n / TICK) * TICK;
const finite = n => Number.isFinite(n);

export function parseCSV(text, {market} = {}) {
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
    if(market==='WIN' && [c.open,c.high,c.low,c.close].some(price => Math.abs(price/TICK-Math.round(price/TICK))>1e-8)) throw Error(`Preço WIN fora do tick de 5 pontos na linha ${i+2}.`);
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
function rsi(values, length=14) {
  const changes=values.slice(-length-1).map((v,i,a)=>i ? v-a[i-1] : 0).slice(1);
  const gain=changes.reduce((s,v)=>s+Math.max(0,v),0)/length;
  const loss=changes.reduce((s,v)=>s+Math.max(0,-v),0)/length;
  return loss===0 ? 100 : 100-100/(1+gain/loss);
}
function adx(candles,length=14) {
  if(candles.length<length*2+1)return null;
  const tr=[],plus=[],minus=[];
  for(let i=1;i<candles.length;i++){
    const c=candles[i],p=candles[i-1],up=c.high-p.high,down=p.low-c.low;
    tr.push(Math.max(c.high-c.low,Math.abs(c.high-p.close),Math.abs(c.low-p.close)));
    plus.push(up>down&&up>0?up:0);minus.push(down>up&&down>0?down:0);
  }
  const smooth=(arr,i)=>arr.slice(i-length+1,i+1).reduce((a,b)=>a+b,0);
  const dx=[];
  for(let i=length-1;i<tr.length;i++){
    const range=smooth(tr,i),p=range?100*smooth(plus,i)/range:0,m=range?100*smooth(minus,i)/range:0;
    dx.push(p+m?100*Math.abs(p-m)/(p+m):0);
  }
  return dx.slice(-length).reduce((a,b)=>a+b,0)/length;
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
  if(!finite(now)||now-last.time>900||now<last.time+300) return wait('Último candle ainda aberto, dados desatualizados ou relógio incompatível. Aguarde fechamento ou atualize a fonte.');
  if(last.time%900!==600) return wait('Aguardando fechamento do próximo candle de 15 minutos para confirmar o cenário WIN.');
  const bars=aggregate15(candles);
  if(bars.length<(options.strategy==='filtered'?30:20)) return wait('Aguardando candles completos de 15 minutos.');
  const closes=bars.map(c=>c.close),fast=ema(closes,9),slow=ema(closes,20),volatility=atr(bars);
  const session= candles.filter(c=> new Date(c.time*1000).toISOString().slice(0,10)===new Date(last.time*1000).toISOString().slice(0,10));
  const volume=session.reduce((sum,c)=>sum+c.volume,0);
  const vwap=volume>0?session.reduce((sum,c)=>sum+((c.high+c.low+c.close)/3)*c.volume,0)/volume:null;
  const strength=adx(bars),momentum=rsi(closes);
  const metrics={ema9:fast,ema20:slow,vwap,atr15:volatility,adx14:strength,rsi14:momentum,candles15:bars.length};
  if(!vwap) return wait('Volume ausente: VWAP indisponível. Informe volume real no CSV.',metrics);
  if(volatility<10||Math.abs(fast-slow)<TICK) return wait('Tendência ou volatilidade insuficiente; sem sinal.',metrics);
  const status=fast>slow&&last.close>vwap?'buy':fast<slow&&last.close<vwap?'sell':'wait';
  if(status==='wait') return wait('EMA e VWAP não concordam; aguarde.',metrics);
  if(options.strategy==='filtered') {
    const last15=bars.at(-1);
    if(strength<20) return wait('Filtro: ADX abaixo de 20; tendência fraca.',metrics);
    if(status==='buy'&&(momentum<50||momentum>70)||status==='sell'&&(momentum>50||momentum<30)) return wait('Filtro: RSI fora da faixa definida para a direção.',metrics);
    if(status==='buy'&&last15.close<=last15.open||status==='sell'&&last15.close>=last15.open) return wait('Filtro: último candle de 15 min não confirmou a direção.',metrics);
    if(Math.abs(last.close-vwap)>volatility*1.5) return wait('Filtro: preço distante da VWAP; risco de entrada esticada.',metrics);
  }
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
  const slip=Number(options.slippagePoints??5);
  if(!finite(slip)||slip<0||slip%TICK!==0) throw Error('Derrapagem deve ser múltiplo não negativo de 5 pontos.');
  const from=Math.max(74,Number(options.fromIndex??74)),to=Math.min(candles.length,Number(options.toIndex??candles.length));
  if(!Number.isInteger(from)||!Number.isInteger(to)||from>to) throw Error('Intervalo de backtest inválido.');
  let equity=Number(options.bankroll||0),dailyLoss=0,day='';
  for(let i=from;i<to-1;i++){
    const currentDay=new Date(candles[i].time*1000).toISOString().slice(0,10);
    if(currentDay!==day){day=currentDay;dailyLoss=0;}
    // Only decide on a completed 15m candle. Enter at the NEXT 5m open.
    if(candles[i].time%900!==600||candles[i+1].time-candles[i].time!==300)continue;
    const horizon=candles.slice(i+1,Math.min(i+13,to));
    if(horizon.length<12||horizon.some((c,k)=>c.time!==candles[i].time+(k+1)*300||new Date(c.time*1000).toISOString().slice(0,10)!==day))continue;
    const s=analyze(candles.slice(0,i+1),{...options,bankroll:equity,dailyLoss,now:candles[i].time+300});
    if(s.status==='wait')continue;
    const direction=s.status==='buy'?1:-1;
    const entry=candles[i+1].open+direction*slip;
    const stopDistance=Math.abs(s.entry-s.stop),targetDistance=Math.abs(s.entry-s.target);
    const stop=entry-direction*stopDistance,target=entry+direction*targetDistance;
    let exit=null,exitIndex=i+1;
    for(let j=i+1;j<Math.min(i+13,to);j++){
      const c=candles[j];const stopHit=s.status==='buy'?c.low<=stop:c.high>=stop;
      const targetHit=s.status==='buy'?c.high>=target:c.low<=target;
      if(stopHit||targetHit){exit=stopHit?(direction===1?Math.min(stop,c.open):Math.max(stop,c.open)):target;exitIndex=j;break;}
      if(j===Math.min(i+12,to-1)){exit=c.close;exitIndex=j;}
    }
    if(exit===null)continue;
    const points=(exit-entry)*direction-slip;
    const net=points*POINT_BRL*s.contracts-Number(options.feePerContract||0)*s.contracts;
    const netBRL=Math.round(net*100)/100;
    records.push({time:candles[i].time,direction:s.status,entry,exit,contracts:s.contracts,netBRL});
    equity+=netBRL;dailyLoss+=Math.max(0,-netBRL);
    i=exitIndex;
  }
  const wins=records.filter(r=>r.netBRL>0).length,losses=records.length-wins;
  return {trades:records.length,wins,losses,winRate:records.length>=30?wins/records.length:null,netBRL:Math.round(records.reduce((sum,r)=>sum+r.netBRL,0)*100)/100,records};
}

export function compareStrategies(candles,options={}) {
  if(!Array.isArray(candles)||candles.length<240)return {ready:false,reason:'Importe ao menos 240 candles para comparar estratégias em um período reservado.'};
  const split=Math.floor(candles.length*.7);
  const summarize=bt=>({trades:bt.trades,wins:bt.wins,winRate:bt.winRate,netBRL:bt.netBRL});
  const baseline=summarize(backtest(candles,{...options,strategy:'baseline',fromIndex:split}));
  const filtered=summarize(backtest(candles,{...options,strategy:'filtered',fromIndex:split}));
  return {ready:true,splitTime:candles[split].time,baseline,filtered,reason:'Comparação descritiva nos últimos 30% do arquivo. Regras fixas, sem ajuste nesse trecho; não constitui previsão calibrada.'};
}

export function binaryStudy(candles,options={}){
  const wait=reason=>({status:'wait',reason,confidence:null,entryTime:null,expiryTime:null});
  if(!Array.isArray(candles)||candles.length<90)return wait('Importe pelo menos 90 candles de 5 minutos do ativo da plataforma.');
  const last=candles.at(-1),now=Number(options.now??Date.now()/1000);
  if(!finite(now)||now<last.time+300||now-last.time>900)return wait('Aguarde o fechamento do último candle ou atualize os dados.');
  if(last.time%900!==600)return wait('Aguardando fechamento do próximo candle de 15 minutos para confirmar a previsão.');
  const bars=aggregate15(candles);
  if(bars.length<30)return wait('Histórico insuficiente para os indicadores de 15 minutos.');
  const closes=bars.map(x=>x.close),fast=ema(closes,9),slow=ema(closes,20),strength=adx(bars),momentum=rsi(closes);
  const recent=candles.slice(-3),body=last.close-last.open;
  const direction=fast>slow&&body>0&&last.close>recent[0].close&&momentum>=50&&momentum<=70?'up':fast<slow&&body<0&&last.close<recent[0].close&&momentum<=50&&momentum>=30?'down':'wait';
  if(direction==='wait'||strength<18)return wait('Tendência de 15 min e impulso de 5 min não confirmam a mesma direção; aguarde.');
  return {status:direction,reason:`EMA 9/20, RSI ${momentum.toFixed(1)} e ADX ${strength.toFixed(1)} confirmam ${direction==='up'?'alta':'baixa'}. Hipótese para o próximo candle, sujeita a erro.`,confidence:null,entryTime:last.time+300,expiryTime:last.time+600,referencePrice:last.close};
}

export function binaryBacktest(candles,{bankroll=500,riskPct=2,payout=0.8,tiePolicy='loss'}={}){
  const initial=Number(bankroll),pct=Number(riskPct),pay=Number(payout);
  if(!finite(initial)||initial<=0||!finite(pct)||pct<=0||pct>100||!finite(pay)||pay<=0||pay>1)throw Error('Confira banca, risco e payout (entre 0 e 1).');
  if(!['loss','refund'].includes(tiePolicy))throw Error('Confira a regra de empate: perda ou devolução.');
  const records=[];let balance=initial;
  if(!Array.isArray(candles)||candles.length<91)return {trades:0,wins:0,losses:0,draws:0,winRate:null,finalBRL:initial,records};
  for(let i=89;i<candles.length-1;i++){
    const next=candles[i+1];
    if(next.time-candles[i].time!==300)continue;
    const signal=binaryStudy(candles.slice(0,i+1),{now:candles[i].time+300});
    if(signal.status==='wait')continue;
    const stake=Math.round(balance*pct)/100;
    if(stake<=0)break;
    const won=signal.status==='up'?next.close>next.open:next.close<next.open;
    const draw=next.close===next.open&&tiePolicy==='refund';
    const netBRL=Math.round((won?stake*pay:draw?0:-stake)*100)/100;
    balance=Math.round((balance+netBRL)*100)/100;
    records.push({time:next.time,direction:signal.status,referencePrice:signal.referencePrice,entry:next.open,expiry:next.close,stake,won,draw,netBRL});
  }
  const wins=records.filter(r=>r.won).length;
  const draws=records.filter(r=>r.draw).length,losses=records.length-wins-draws;
  return {trades:records.length,wins,losses,draws,winRate:wins+losses>=30?wins/(wins+losses):null,finalBRL:balance,records};
}
