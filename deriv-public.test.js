import test from 'node:test';
import assert from 'node:assert/strict';
import {DERIV_PUBLIC_URL,DerivPublicSource,publicRequest,derivSymbol,durationSeconds,supportsFiveMinutes,proposalTerms,normalizedCandles,sessionEnd,studyStake} from './deriv-public.js';
import {readConfig,CONFIG_KEY} from './live-config.js';
const now=Date.parse('2026-12-24T12:00:02Z')/1000;
const contracts=(min='15s')=>['CALL','PUT'].map(contract_type=>({contract_type,expiry_type:'intraday',min_contract_duration:min,max_contract_duration:'1d'}));
const schedule={markets:[{submarkets:[{symbols:[{underlying_symbol:'R_100',times:{open:['00:00:00'],close:['23:59:59']},trading_days:['Mon','Tue','Wed','Thu','Fri','Sat','Sun']}]}]}]};
const proposal=(type='CALL')=>({echo_req:{proposal:1,amount:10,basis:'stake',contract_type:type,currency:'USD',duration:300,duration_unit:'s',underlying_symbol:'R_100'},proposal:{ask_price:10,payout:type==='CALL'?18.89:18.85,spot:338.41,spot_time:now,date_start:now,date_expiry:now+300,contract_details:{barrier:'338.41'},validation_params:{stake:{min:'0.35'}}}});

test('the public client cannot send orders, credentials or mixed financial commands',()=>{
  assert.equal(publicRequest({time:1}).time,1);
  assert.equal(publicRequest(proposal().echo_req).duration,300);
  for(const request of [{buy:'id',price:10},{sell:'id',price:0},{authorize:'secret'},{time:1,auto_resume:1},{time:1,balance:1},{proposal:1,contract_type:'DIGITMATCH',amount:10,basis:'stake',currency:'USD',duration:300,duration_unit:'s',underlying_symbol:'R_100'}])assert.throws(()=>publicRequest(request));
  assert.equal(DERIV_PUBLIC_URL,'wss://api.derivws.com/trading/v1/options/ws/public');
});

test('native products, FX and OTC are never silently interchanged; unsupported durations are blocked',()=>{
  assert.equal(derivSymbol('EUR/USD'),'frxEURUSD');assert.equal(derivSymbol('R_100'),'R_100');assert.throws(()=>derivSymbol('EUR/USD-OTC'));
  assert.equal(supportsFiveMinutes(contracts()),true);assert.equal(supportsFiveMinutes(contracts('15m')),false);assert.equal(supportsFiveMinutes(contracts().slice(0,1)),false);
  assert.equal(durationSeconds('5m'),300);assert.equal(durationSeconds('5t'),null);
});

test('proposal payout is net of stake, belongs to the requested side, asset and 300-second duration',()=>{
  const up=proposalTerms(proposal(),'CALL',10,'R_100'),down=proposalTerms(proposal('PUT'),'PUT',10,'R_100');
  assert.ok(Math.abs(up.payoutNet-.889)<1e-10);assert.ok(Math.abs(down.payoutNet-.885)<1e-10);assert.equal(up.minStake,.35);assert.equal(up.quotedStake,10);
  assert.throws(()=>proposalTerms(proposal(),'PUT',10,'R_100'));assert.throws(()=>proposalTerms(proposal(),'CALL',5,'R_100'));assert.throws(()=>proposalTerms(proposal(),'CALL',10,'R_50'));
  const mismatch=proposal();mismatch.proposal.date_expiry+=1;assert.throws(()=>proposalTerms(mismatch,'CALL',10,'R_100'));
  const barrier=proposal();barrier.proposal.contract_details.barrier='339';assert.throws(()=>proposalTerms(barrier,'CALL',10,'R_100'));
  const missing=proposal();delete missing.proposal.validation_params;assert.throws(()=>proposalTerms(missing,'CALL',10,'R_100'));
});

test('only closed provider candles are used, absent volume stays zero and schedules are provider-derived',()=>{
  const bucket=Math.floor(now/300)*300;
  const candles=normalizedCandles([{epoch:bucket-300,open:10,high:12,low:9,close:11},{epoch:bucket,open:11,high:12,low:10,close:11}],now);
  assert.equal(candles.length,1);assert.equal(candles[0].volume,0);assert.equal(candles[0].time,bucket-300);
  assert.equal(sessionEnd(schedule,'R_100',now),Date.parse('2026-12-24T23:59:59Z')/1000);
  assert.equal(sessionEnd(schedule,'frxEURUSD',now),null);
  const invalid=structuredClone(schedule);invalid.markets[0].submarkets[0].symbols[0].times.close=['00:70:00'];assert.equal(sessionEnd(invalid,'R_100',now),null);
});

test('public study capital is separate from real manual settings and disconnect survives reload',()=>{
  const empty={getItem:()=>null},config=readConfig(empty);
  assert.equal(config.feeds.binary.adapter,'deriv-public');assert.equal(config.feeds.binary.symbol,'R_100');assert.equal(config.options.binaryBankroll,1000);assert.equal(config.options.binaryCurrency,'USD');
  const custom={getItem:key=>key===CONFIG_KEY?JSON.stringify({binaryAdapter:'disabled',binaryURL:''}):JSON.stringify({settings:{binaryBankrollInput:123,binaryCurrencyInput:'BRL'}})};
  assert.equal(readConfig(custom).feeds.binary.url,'');assert.equal(readConfig(custom).options.binaryBankroll,123);
  assert.equal(studyStake({binaryBankroll:1000,binaryRiskPct:1}),10);assert.equal(studyStake({binaryBankroll:100,binaryRiskPct:1,binaryDailyLoss:5,binaryDailyLimit:5}),0);
});

test('the native public transport bootstraps data/proposals read-only and can be stopped',async()=>{
  const messages=[];let source;
  class MockSocket{
    constructor(url){assert.equal(url,DERIV_PUBLIC_URL);this.readyState=1;queueMicrotask(()=>this.onopen?.());}
    send(text){
      const q=JSON.parse(text);messages.push(q);let payload;
      if(q.contracts_for)payload={contracts_for:{available:contracts()}};
      else if(q.active_symbols)payload={active_symbols:[{underlying_symbol:'R_100',underlying_symbol_name:'Volatility 100 Index',exchange_is_open:1,is_trading_suspended:0}]};
      else if(q.trading_times)payload={trading_times:schedule};
      else if(q.ticks_history)payload={candles:Array.from({length:150},(_,i)=>({epoch:Math.floor(now/300)*300-(149-i)*300,open:100,high:110,low:90,close:105}))};
      else if(q.ticks)payload={tick:{epoch:now,quote:105,symbol:'R_100'}};
      else if(q.proposal)payload={proposal:proposal(q.contract_type).proposal};
      else payload={ping:'pong'};
      queueMicrotask(()=>this.onmessage?.({data:JSON.stringify({...payload,req_id:q.req_id,echo_req:q})}));
    }
    close(){this.readyState=3;this.onclose?.();}
  }
  try{
    const result=await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('mock connection timed out')),1000);
      source=new DerivPublicSource({feed:{symbol:'R_100'},options:{binaryBankroll:1000,binaryRiskPct:1,binaryCurrency:'USD'},WebSocketClass:MockSocket,now:()=>now,onUpdate:update=>{if(update.snapshot.contract.proposals.up){clearTimeout(timeout);resolve(update);}}}).start();
    });
    assert.equal(result.marketData.connected,true);assert.equal(result.snapshot.studyOnly,true);assert.equal(result.snapshot.symbol,'R_100');assert.equal(result.snapshot.candles.length,149);assert.equal(result.snapshot.contract.proposals.up.quotedStake,10);
    assert.ok(messages.every(q=>!['buy','sell','authorize','balance','auto_start'].some(key=>key in q)));
  }finally{source?.stop();}
  assert.equal(source.closed,true);assert.equal(source.pending.size,0);
});
