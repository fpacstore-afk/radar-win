import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCSV,sizePosition,aggregate15,analyze,backtest,binaryStudy,binaryBacktest,compareStrategies} from './engine.js';

test('CSV rejects reversed and malformed candles, accepts session gaps',()=>{
  const header='time,open,high,low,close,volume\n';
  const line=(t,o,h,l,c)=>`${t},${o},${h},${l},${c},100\n`;
  assert.equal(parseCSV(header+line(1800000000,100,110,95,105)+line(1800000300,105,111,100,110)).length,2);
  assert.equal(parseCSV(header+line(1800000000,100,110,95,105)+line(1800086400,105,111,100,110)).length,2);
  assert.throws(()=>parseCSV(header+line(1800000000,100,110,95,105)+line(1800000300,105,101,100,110)),/inválido/);
  assert.throws(()=>parseCSV(header+line(1800000300,100,110,95,105)+line(1800000000,105,111,100,110)),/ordem/);
  assert.throws(()=>parseCSV(header+line(1800000000,100,110,95,105)+line(1800000600,105,111,100,110)),/lacunas/);
});

test('risk capped by stop cost, daily loss and margin',()=>{
  assert.deepEqual(sizePosition({bankroll:1000,riskPct:2,stopPoints:50,feePerContract:2,marginPerContract:155}).contracts,1);
  assert.equal(sizePosition({bankroll:1000,riskPct:2,stopPoints:50,feePerContract:2,dailyLoss:15,maxDailyLoss:20}).contracts,0);
  assert.equal(sizePosition({bankroll:200,riskPct:100,stopPoints:5,marginPerContract:155}).contracts,1);
});

test('15-minute bars exclude incomplete groups and stale data suppresses signals',()=>{
  const start=1800000000-Math.floor(1800000000/900)*900;
  const base=1800000000-start;
  const candles=Array.from({length:77},(_,i)=>({time:base+i*300,open:100000+i*10,high:100020+i*10,low:99990+i*10,close:100010+i*10,volume:100}));
  assert.equal(aggregate15(candles).length,25);
  assert.equal(analyze(candles,{bankroll:10000,now:candles.at(-1).time+1800}).status,'wait');
  assert.equal(analyze(candles,{bankroll:10000,now:candles.at(-1).time}).status,'wait');
  const closed=candles.slice(0,75);
  const s=analyze(closed,{bankroll:10000,now:closed.at(-1).time+300,manualStopPoints:50,manualTargetPoints:100});
  assert.equal(s.status,'buy');
  assert.equal(s.entry-s.stop,50);
  assert.equal(s.target-s.entry,100);
  assert.equal(s.confidence,null);
  assert.equal(binaryStudy(candles).confidence,null);
  assert.equal(backtest(candles).winRate,null);
});

test('WIN waits between 15-minute closes, even when the last 5-minute candle is closed',()=>{
  const base=1800000000-Math.floor(1800000000/900)*900;
  const candles=Array.from({length:78},(_,i)=>({time:base+i*300,open:100000+i*10,high:100020+i*10,low:99990+i*10,close:100010+i*10,volume:100}));
  for(const count of [75,76,77,78]){
    const history=candles.slice(0,count);
    const signal=analyze(history,{bankroll:10000,now:history.at(-1).time+300});
    assert.equal(signal.status,count%3===0?'buy':'wait');
    if(count%3!==0)assert.match(signal.reason,/fechamento.*15 minutos/);
  }
});

test('backtest enters at next candle open with adverse slippage and compares reserved segment',()=>{
  const base=1764594000-Math.floor(1764594000/900)*900;
  const candles=Array.from({length:360},(_,i)=>{const v=100000+i*8;return {time:base+i*300,open:v,high:v+25,low:v-15,close:v+10,volume:100};});
  const options={bankroll:10000,manualStopPoints:100,manualTargetPoints:200,slippagePoints:5};
  const bt=backtest(candles,options);
  assert.ok(bt.trades>0);
  const first=bt.records[0];
  const index=candles.findIndex(c=>c.time===first.time);
  assert.equal(first.entry,candles[index+1].open+5);
  assert.equal(compareStrategies(candles,options).ready,true);
  assert.throws(()=>backtest(candles,{...options,slippagePoints:3}),/múltiplo/);
});

test('binary prediction waits for closed candles and payout simulation uses the next candle',()=>{
  const base=1764594000;
  const candles=Array.from({length:360},(_,i)=>{const v=1.1+i*.00008+Math.sin(i/6)*.003;return {time:base+i*300,open:v,high:v+.001,low:v-.001,close:v+(Math.sin((i+1)/6)-Math.sin(i/6))*.003+.00008,volume:100};});
  assert.equal(binaryStudy(candles,{now:candles.at(-1).time}).status,'wait');
  const bt=binaryBacktest(candles,{bankroll:500,riskPct:2,payout:.8});
  assert.ok(bt.trades>0);
  const first=bt.records[0],index=candles.findIndex(c=>c.time===first.time);
  assert.equal(first.entry,candles[index].open);
  assert.equal(first.expiry,candles[index].close);
  assert.equal(first.netBRL,first.won?8:-10);
  assert.throws(()=>binaryBacktest(candles,{payout:1.2}),/payout/);
});

test('reserved backtest window never consumes candles beyond its end',()=>{
  const base=1764594000-Math.floor(1764594000/900)*900;
  const candles=Array.from({length:360},(_,i)=>{const v=100000+i*8;return {time:base+i*300,open:v,high:v+25,low:v-15,close:v+10,volume:100};});
  const options={bankroll:10000,manualStopPoints:100,manualTargetPoints:200,slippagePoints:5};
  assert.equal(backtest(candles,{...options,fromIndex:300,toIndex:310}).trades,0);
  const truncated=backtest(candles.slice(0,340),options);
  const bounded=backtest(candles,{...options,toIndex:340});
  assert.deepEqual(bounded.records,truncated.records);
  assert.throws(()=>backtest(candles,{...options,fromIndex:350,toIndex:300}),/Intervalo/);
});

test('WIN CSV enforces exchange tick while other underlying prices remain valid',()=>{
  const csv='time,open,high,low,close,volume\n1800000000,100000,100005,99995,100005,100\n1800000300,100005,100010,100000,100005,100';
  assert.equal(parseCSV(csv,{market:'WIN'}).length,2);
  assert.throws(()=>parseCSV(csv.replace('100010','100011'),{market:'WIN'}),/tick/);
  assert.equal(parseCSV(csv.replaceAll('100000','1.10000').replaceAll('100005','1.10005').replaceAll('100010','1.10010').replaceAll('99995','1.09995')).length,2);
});

test('binary replay applies the declared tie rule without counting a refund as a win or loss',()=>{
  const base=Date.parse('2026-12-01T12:00:00Z')/1000;
  const candles=Array.from({length:360},(_,i)=>{const v=1.1+i*.00008+Math.sin(i/6)*.003;return {time:base+i*300,open:v,high:v+.001,low:v-.001,close:v+(Math.sin((i+1)/6)-Math.sin(i/6))*.003+.00008,volume:100};});
  const first=binaryBacktest(candles,{bankroll:500,riskPct:2,payout:.87}).records[0];
  const tied=candles.map(c=>c.time===first.time?{...c,close:c.open}:c);
  const refund=binaryBacktest(tied,{bankroll:500,riskPct:2,payout:.87,tiePolicy:'refund'});
  const loss=binaryBacktest(tied,{bankroll:500,riskPct:2,payout:.87,tiePolicy:'loss'});
  assert.equal(refund.records[0].netBRL,0);assert.equal(refund.records[0].draw,true);assert.equal(refund.records[0].won,false);
  assert.equal(loss.records[0].netBRL,-10);assert.equal(loss.records[0].draw,false);
  assert.equal(refund.trades,refund.wins+refund.losses+refund.draws);
  assert.throws(()=>binaryBacktest(tied,{tiePolicy:'guess'}),/empate/);
});
