import test from 'node:test';
import assert from 'node:assert/strict';
import { reference } from './reference.mjs';

const base=Date.parse('2026-12-01T12:00:00Z')/1000;
const candles=Array.from({length:81},(_,i)=>({time:base+i*300,open:100000+i*10,high:100020+i*10,low:99990+i*10,close:100010+i*10,volume:100}));

test('reference preserves blocked sizing and gives indicator values at each 15m close',()=>{
  const records=reference(candles,{bankroll:500,riskPct:1,manualStopPoints:100,maxContracts:1});
  assert.equal(records.length,3);
  assert.ok(records.every(r=>r.status==='wait'&&r.contracts===0&&r.confidence===null));
  assert.equal(records[0].barOpenTime,'2026-12-01T18:00:00.000Z');
  assert.equal(records[0].decisionTime,'2026-12-01T18:15:00.000Z');
  assert.equal(records[0].metrics.candles15,25);
  // Linear 15m closes: EMA has a closed-form value with a first-close seed.
  const expected=(alpha)=>100030+30*(24-(1-alpha)*(1-(1-alpha)**24)/alpha);
  assert.ok(Math.abs(records[0].metrics.ema9-expected(2/10))<1e-8);
  assert.ok(Math.abs(records[0].metrics.ema20-expected(2/21))<1e-8);
  assert.equal(records[0].metrics.atr15,50);
  assert.ok(Number.isFinite(records[0].vwapNative15Approx));
  assert.notEqual(records[0].metrics.vwap,records[0].vwapNative15Approx);
});

test('reference can show eligible study scenarios without inventing trade results',()=>{
  const records=reference(candles,{bankroll:10000,riskPct:1,manualStopPoints:100,manualTargetPoints:200,maxContracts:1});
  assert.ok(records.every(r=>r.status==='buy'&&r.contracts===1&&r.entry-r.stop===100&&r.target-r.entry===200));
  assert.equal('winRate' in records[0],false);
  assert.equal('netBRL' in records[0],false);
});
