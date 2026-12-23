// Candle-by-candle reference only: no orders, fills, performance or data feed.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { analyze, aggregate15, parseCSV } from '../engine.js';

export function reference(candles, options={}) {
  const records=[];
  for(let i=74;i<candles.length;i++) {
    if(candles[i].time%900!==600)continue;
    const history=candles.slice(0,i+1);
    const signal=analyze(history,{...options,strategy:'baseline',now:candles[i].time+300});
    const date=new Date(candles[i].time*1000).toISOString().slice(0,10);
    const bars=aggregate15(history).filter(c=>new Date(c.time*1000).toISOString().slice(0,10)===date);
    const volume=bars.reduce((sum,c)=>sum+c.volume,0);
    const vwap15=volume?bars.reduce((sum,c)=>sum+(c.high+c.low+c.close)/3*c.volume,0)/volume:null;
    records.push({barOpenTime:new Date((candles[i].time-600)*1000).toISOString(),
      decisionTime:new Date((candles[i].time+300)*1000).toISOString(),
      ...signal,vwapNative15Approx:vwap15});
  }
  return records;
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const args={};
    for(const arg of process.argv.slice(2)) {
      const match=/^--([^=]+)=(.+)$/.exec(arg);
      if(!match)throw Error('Use argumentos --nome=valor.');
      args[match[1]]=match[2];
    }
    if(!args.input)throw Error('Informe --input=arquivo-real-5m.csv.');
    const fields={bank:['bankroll',1000],risk:['riskPct',1],stop:['manualStopPoints',100],target:['manualTargetPoints',200],fee:['feePerContract',0],margin:['marginPerContract',155],maxContracts:['maxContracts',1],dailyLoss:['dailyLoss',0],dailyLimit:['maxDailyLoss',50]};
    for(const key of Object.keys(args))if(key!=='input'&&!fields[key])throw Error(`Argumento desconhecido: ${key}.`);
    const options={};
    for(const [key,[name,fallback]] of Object.entries(fields)) {
      const number=Number(args[key]??fallback);
      if(!Number.isFinite(number)||number<0)throw Error(`Valor inválido: ${key}.`);
      options[name]=number;
    }
    if(options.bankroll<=0||options.riskPct<=0||options.riskPct>100||options.marginPerContract<=0||options.maxContracts<1||!Number.isInteger(options.maxContracts))throw Error('Confira banca, risco, margem e máximo de contratos.');
    const candles=parseCSV(fs.readFileSync(args.input,'utf8'),{market:'WIN'});
    if(candles.length<75)throw Error('São necessários pelo menos 75 candles de 5 minutos.');
    console.log(JSON.stringify({source:args.input,strategy:'baseline',options,
      purpose:'Referência de sinais; sem fills ou taxa de acerto. Banca e perdas fixas. VWAP15 é aproximação com data UTC.',
      records:reference(candles,options)},null,2));
  }catch(error){console.error(error.message);process.exitCode=1;}
}
