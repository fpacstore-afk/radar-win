// Historical replay only. Run with verified 5-minute OHLCV CSVs; never claims live monitoring.
import fs from 'node:fs';
import {parseCSV,backtest,analyze} from './engine.js';
const args=Object.fromEntries(process.argv.slice(2).filter(x=>x.startsWith('--')).map(x=>{const i=x.indexOf('=');return [x.slice(2,i),x.slice(i+1)]}));
const bank=Number(args.bank??500),risk=Number(args.risk??2),payout=Number(args.payout),strategy=args.strategy||'filtered';
if(!Number.isFinite(bank)||bank<=0||!Number.isFinite(risk)||risk<=0||risk>100)throw Error('Informe --bank e --risk válidos.');
const summary=(records,initial)=>({signals:records.length,wins:records.filter(x=>x.netBRL>0).length,losses:records.filter(x=>x.netBRL<=0).length,winRatePct:records.length?+(100*records.filter(x=>x.netBRL>0).length/records.length).toFixed(2):null,initialBRL:initial,finalBRL:+(initial+records.reduce((a,b)=>a+b.netBRL,0)).toFixed(2),records});
if(args.win){
 const candles=parseCSV(fs.readFileSync(args.win,'utf8'));
 const test=backtest(candles,{bankroll:bank,riskPct:risk,strategy,manualStopPoints:Number(args.stop??100),manualTargetPoints:Number(args.target??200),feePerContract:Number(args.fee??0),slippagePoints:Number(args.slippage??5),marginPerContract:Number(args.margin??155),maxDailyLoss:Number(args.dailyLimit??0)});
 console.log(JSON.stringify({market:'WIN',source:args.win,first:new Date(candles[0].time*1000).toISOString(),last:new Date(candles.at(-1).time*1000).toISOString(),assumptions:{riskPct:risk,feePerContract:Number(args.fee??0),slippagePoints:Number(args.slippage??5),strategy},...summary(test.records,bank)},null,2));
}
if(args.binary){
 if(!Number.isFinite(payout)||payout<=0||payout>1)throw Error('Informe --payout=0.80, por exemplo.');
 const candles=parseCSV(fs.readFileSync(args.binary,'utf8'));
 let balance=bank;const records=[];
 for(let i=74;i<candles.length-1;i++){
  if(candles[i].time%900!==600||candles[i+1].time-candles[i].time!==300)continue;
  const signal=analyze(candles.slice(0,i+1),{bankroll:1000000,riskPct:1,strategy,now:candles[i].time+300,manualStopPoints:100,marginPerContract:155});
  if(signal.status==='wait')continue;
  const stake=+(balance*risk/100).toFixed(2);if(stake<=0)break;
  const next=candles[i+1],wins=signal.status==='buy'?next.close>next.open:next.close<next.open;
  const netBRL=+(wins?stake*payout:-stake).toFixed(2);balance=+(balance+netBRL).toFixed(2);
  records.push({decision:new Date(candles[i].time*1000).toISOString(),direction:signal.status,entry:next.open,expiryClose:next.close,stake,netBRL});
 }
 console.log(JSON.stringify({market:'BINARIA_SIMULADA',source:args.binary,first:new Date(candles[0].time*1000).toISOString(),last:new Date(candles.at(-1).time*1000).toISOString(),assumptions:{riskPct:risk,payout,strategy,tie:'perda',expiry:'próximo candle 5m',underlying:'o ativo do CSV fornecido'},...summary(records,bank)},null,2));
}
if(!args.win&&!args.binary)throw Error('Use --win=arquivo.csv e/ou --binary=arquivo.csv; --bank=500 --risk=2 --payout=0.8.');
