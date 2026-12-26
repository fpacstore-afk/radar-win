import {DERIV_PUBLIC_URL,DERIV_PROVIDER} from './deriv-public.js';
export const CONFIG_KEY='radar-live-config-v1';
export const SETTINGS_KEY='win-lab-v1';
export function readConfig(storage){
  const read=key=>{try{return JSON.parse(storage.getItem(key))||{}}catch{return {}}};
  const config=read(CONFIG_KEY),settings=read(SETTINGS_KEY).settings||{};
  const existing=Object.keys(config).length>0;
  const adapter=config.binaryAdapter||(config.binaryURL?'snapshot':existing?'disabled':'deriv-public');
  const native=adapter==='deriv-public';
  const number=(key,fallback)=>settings[key]===undefined?fallback:Number(settings[key]);
  const binary=native?{market:'binary',adapter,url:DERIV_PUBLIC_URL,symbol:config.derivSymbol||'R_100',provider:DERIV_PROVIDER,expiryMode:'rolling',studyOnly:true}:
    {market:'binary',adapter,url:adapter==='snapshot'?config.binaryURL||'':'',symbol:(settings.binaryAssetInput||'EUR/USD')+(config.binaryOTC?'-OTC':''),provider:config.binaryProvider||'',expiryMode:config.expiryMode||''};
  return {feeds:{win:{market:'win',url:config.winURL||'',symbol:config.winSymbol||'',provider:config.winProvider||''},binary},
    options:{bankroll:number('accountInput',1000),riskPct:number('riskInput',1),dailyLoss:number('dailyLossInput',0),maxDailyLoss:number('maxDailyLossInput',50),feePerContract:number('feeInput',0),marginPerContract:number('marginInput',155),manualStopPoints:number('stopInput',100),manualTargetPoints:number('targetInput',200),strategy:settings.strategyInput||'filtered',slippagePoints:number('slippageInput',5),maxContracts:1,maxEntryDriftPoints:20,
      binaryBankroll:native?Number(config.derivStudyBankroll??1000):number('binaryBankrollInput',0),binaryRiskPct:native?Number(config.derivStudyRiskPct??1):number('binaryRiskPctInput',1),binaryDailyLoss:native?0:number('binaryDailyLossInput',0),binaryDailyLimit:native?0:number('binaryDailyLimitInput',0),binaryCurrency:native?'USD':settings.binaryCurrencyInput||'BRL'}};
}
