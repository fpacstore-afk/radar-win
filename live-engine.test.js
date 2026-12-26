import test from 'node:test';
import assert from 'node:assert/strict';
import {binaryStudy} from './engine.js';
import {evaluateSignal,validateSnapshot,endpointURL} from './live-engine.js';
import {readConfig} from './live-config.js';
const base=Date.parse('2026-12-01T12:00:00Z')/1000;
const options={bankroll:10000,riskPct:1,manualStopPoints:100,manualTargetPoints:200,marginPerContract:155,feePerContract:2,slippagePoints:5,maxContracts:1,strategy:'baseline',binaryBankroll:500,binaryRiskPct:2,binaryCurrency:'BRL'};
function winFixture(){
  const candles=Array.from({length:75},(_,i)=>({time:base+i*300,open:100000+i*10,high:100020+i*10,low:99990+i*10,close:100010+i*10,volume:100}));
  const now=candles.at(-1).time+301;
  return {now,feed:{market:'win',url:'https://feed.example/win',symbol:'WINZ26',provider:'TESTE SINTETICO'},snapshot:{schemaVersion:1,mode:'live',dataKind:'market',market:'win',symbol:'WINZ26',provider:'TESTE SINTETICO',venue:'B3',volumeType:'quantity',intervalSeconds:300,timestampBasis:'bar-open',generatedAt:now,tradingStatus:'open',sessionEndsAt:now+3600,contractExpiresAt:Date.parse('2026-12-16T20:00:00Z')/1000,quote:{time:now,bid:candles.at(-1).close,ask:candles.at(-1).close+5},candles}};
}
function binaryFixture(){
  const all=Array.from({length:360},(_,i)=>{const v=1.1+i*.00008+Math.sin(i/6)*.003;return {time:base+i*300,open:v,high:v+.001,low:v-.001,close:v+(Math.sin((i+1)/6)-Math.sin(i/6))*.003+.00008,volume:100};});
  let candles;
  for(let i=89;i<all.length;i++)if(binaryStudy(all.slice(0,i+1),{now:all[i].time+301}).status!=='wait'){candles=all.slice(0,i+1);break;}
  assert.ok(candles,'fixture must include a confirmed direction');
  const now=candles.at(-1).time+301;
  return {now,feed:{market:'binary',url:'https://feed.example/binary',symbol:'EUR/USD',provider:'TESTE SINTETICO',expiryMode:'fixed'},snapshot:{schemaVersion:1,mode:'live',dataKind:'market',market:'binary',symbol:'EUR/USD',provider:'TESTE SINTETICO',intervalSeconds:300,timestampBasis:'bar-open',generatedAt:now,tradingStatus:'open',sessionEndsAt:now+3600,priceBasis:'platform',quote:{time:now,price:candles.at(-1).close},candles,contract:{durationSeconds:300,expiryMode:'fixed',expiryTime:now-1+300,entryCutoff:now+8,payoutNet:.87,payoutTime:now,currency:'BRL',minStake:2,stakeStep:.01,tiePolicy:'refund'}}};
}
const evaluate=f=>evaluateSignal(f.snapshot,f.feed,options,f.now);

test('live WIN uses bid/ask, ticks and cost/slippage reserves rather than the old candle price',()=>{
  const f=winFixture(),signal=evaluate(f);
  assert.equal(signal.status,'buy');assert.equal(signal.entry,f.snapshot.quote.ask);
  assert.equal(signal.stop,signal.entry-100);assert.equal(signal.target,signal.entry+200);
  assert.equal(signal.contracts,1);assert.equal(signal.riskBRL,24);
  assert.equal(signal.confidence,null);assert.equal(signal.validUntil,f.now+9);
  f.snapshot.candles=f.snapshot.candles.map(c=>({...c,open:200000-c.open,high:200000-c.low,low:200000-c.high,close:200000-c.close}));
  f.snapshot.quote.bid=f.snapshot.candles.at(-1).close-5;f.snapshot.quote.ask=f.snapshot.quote.bid+5;
  const sell=evaluate(f);assert.equal(sell.status,'sell');assert.equal(sell.entry,f.snapshot.quote.bid);assert.equal(sell.stop,sell.entry+100);
});

test('missing feed, CSV, demo, failed network and unconfirmed providers cannot release live signals',()=>{
  for(const mutate of [f=>f.feed.url='',f=>f.snapshot=null,f=>f.snapshot.mode='csv',f=>f.snapshot.mode='demo',f=>f.snapshot.dataKind='synthetic',f=>f.feed.provider='',f=>f.snapshot.provider='OTHER']){
    const f=winFixture();mutate(f);assert.equal(evaluate(f).status,'wait');
  }
  const f=winFixture();assert.equal(evaluateSignal(f.snapshot,f.feed,options,f.now,'Sem conexão').status,'wait');
});

test('timestamps, session, roll, missing candles, invalid ticks and price drift fail closed',()=>{
  for(const mutate of [f=>f.snapshot.generatedAt=f.now-10,f=>f.snapshot.generatedAt=f.now+3,f=>f.snapshot.quote.time=f.now-10,f=>f.snapshot.tradingStatus='closed',f=>f.snapshot.sessionEndsAt=f.now+5,f=>f.snapshot.contractExpiresAt=f.now-1,f=>f.snapshot.volumeType='financial',f=>f.snapshot.symbol='WING27',f=>f.snapshot.quote.bid+=1,f=>f.snapshot.quote.ask=f.snapshot.quote.bid-5,f=>f.snapshot.quote.ask+=100,f=>f.snapshot.candles.at(-1).time+=300,f=>f.snapshot.candles.splice(-3,1)]){
    const f=winFixture();mutate(f);assert.equal(evaluate(f).status,'wait',String(mutate));
  }
  const f=winFixture();f.now+=10;f.snapshot.generatedAt=f.now;f.snapshot.quote.time=f.now;
  assert.match(evaluate(f).reason,/Janela/);assert.equal(evaluate(f).entry,null);
  const intrabar=winFixture();intrabar.now+=300;intrabar.snapshot.generatedAt=intrabar.now;intrabar.snapshot.quote.time=intrabar.now;const last=intrabar.snapshot.candles.at(-1);intrabar.snapshot.candles.push({...last,time:last.time+300});
  assert.match(evaluate(intrabar).reason,/15 minutos/);
});

test('WIN live sizing is blocked by bankroll, daily loss and slippage reserve',()=>{
  const f=winFixture();
  assert.equal(evaluateSignal(f.snapshot,f.feed,{...options,bankroll:500,riskPct:1},f.now).status,'wait');
  assert.equal(evaluateSignal(f.snapshot,f.feed,{...options,maxDailyLoss:24,dailyLoss:1},f.now).status,'wait');
  assert.equal(evaluateSignal(f.snapshot,f.feed,{...options,bankroll:2300},f.now).status,'wait');
});

test('binary fixed expiry reports the actual platform payout, currency, reference and tie rule',()=>{
  const f=binaryFixture(),signal=evaluate(f);
  assert.ok(['up','down'].includes(signal.status));assert.equal(signal.entry,f.snapshot.quote.price);
  assert.equal(signal.stake,10);assert.equal(signal.gain,8.7);assert.equal(signal.maxLoss,10);
  assert.equal(signal.payoutNet,.87);assert.equal(signal.expiryTime,f.snapshot.contract.expiryTime);
  assert.equal(signal.tiePolicy,'refund');assert.equal(signal.currency,'BRL');assert.equal(signal.confidence,null);
  assert.ok(Math.abs(signal.breakEven-1/1.87)<1e-10);
});

test('binary rejects stale payout, different platform/OTC/currency, mismatched expiry and unaffordable minimum',()=>{
  for(const mutate of [f=>f.snapshot.contract.payoutTime=f.now-10,f=>f.snapshot.contract.payoutNet=87,f=>f.snapshot.contract.payoutNet=0,f=>f.snapshot.symbol='EUR/USD-OTC',f=>f.snapshot.provider='other platform',f=>f.snapshot.priceBasis='public-fx',f=>f.snapshot.contract.durationSeconds=60,f=>f.snapshot.contract.expiryTime+=60,f=>f.snapshot.contract.entryCutoff=f.now,f=>f.snapshot.contract.currency='USD',f=>f.snapshot.contract.minStake=11,f=>f.snapshot.contract.stakeStep=.015,f=>f.snapshot.contract.minStake=.005,f=>f.snapshot.contract.tiePolicy='unknown']){
    const f=binaryFixture();mutate(f);assert.equal(evaluate(f).status,'wait',String(mutate));
  }
});

test('binary rolling duration is not presented as a fixed candle expiry',()=>{
  const f=binaryFixture();f.feed.expiryMode='rolling';f.snapshot.contract.expiryMode='rolling';delete f.snapshot.contract.expiryTime;delete f.snapshot.contract.entryCutoff;
  const signal=evaluate(f);assert.notEqual(signal.status,'wait');assert.equal(signal.expiryTime,null);assert.equal(signal.expiryIfEnteredNow,f.now+300);assert.equal(signal.durationSeconds,300);
});

test('feed endpoints reject credentials, tokens and mixed-content hosts',()=>{
  assert.equal(endpointURL('https://feed.example/snapshot'),'https://feed.example/snapshot');
  assert.equal(endpointURL('http://localhost:3000/snapshot'),'http://localhost:3000/snapshot');
  for(const url of ['http://feed.example/data','https://user:password@feed.example','https://feed.example/?token=private','https://feed.example/#private','file:///data'])assert.throws(()=>endpointURL(url));
});

test('configuration keeps live binary bankroll/currency separate from WIN and contains no implicit live URL',()=>{
  const storage={getItem:key=>key==='win-lab-v1'?JSON.stringify({settings:{accountInput:'1000',binaryBankrollInput:'200',binaryCurrencyInput:'USD',binaryAssetInput:'EUR/USD'}}):JSON.stringify({binaryOTC:true})};
  const config=readConfig(storage);assert.equal(config.options.bankroll,1000);assert.equal(config.options.binaryBankroll,200);assert.equal(config.options.binaryCurrency,'USD');assert.equal(config.feeds.binary.symbol,'EUR/USD-OTC');assert.equal(config.feeds.binary.url,'');
  assert.throws(()=>validateSnapshot({},config.feeds.binary,0));
});

test('directional proposals must match the chosen signal, exact stake and fresh quote',()=>{
  const f=binaryFixture();f.feed.expiryMode='rolling';f.snapshot.studyOnly=true;
  const direction=binaryStudy(f.snapshot.candles,{now:f.now}).status;
  f.snapshot.contract={durationSeconds:300,expiryMode:'rolling',currency:'BRL',stakeStep:.01,tiePolicy:'loss',proposals:{up:{payoutNet:.81,payoutTime:f.now,minStake:2,quotedStake:10},down:{payoutNet:.89,payoutTime:f.now,minStake:2,quotedStake:10}}};
  const signal=evaluate(f);assert.equal(signal.status,direction);assert.equal(signal.payoutNet,direction==='up'?.81:.89);assert.equal(signal.studyOnly,true);
  f.snapshot.contract.proposals[direction].quotedStake=5;assert.match(evaluate(f).reason,/valor calculado/);
  f.snapshot.contract.proposals[direction].quotedStake=10;f.snapshot.contract.proposals[direction].payoutTime=f.now-10;assert.equal(evaluate(f).status,'wait');
});
