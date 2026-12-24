export const CONFIG_KEY='radar-live-config-v1';
export const SETTINGS_KEY='win-lab-v1';
export function readConfig(storage){
  const read=key=>{try{return JSON.parse(storage.getItem(key))||{}}catch{return {}}};
  const config=read(CONFIG_KEY),settings=read(SETTINGS_KEY).settings||{};
  const number=(key,fallback)=>settings[key]===undefined?fallback:Number(settings[key]);
  return {feeds:{win:{market:'win',url:config.winURL||'',symbol:config.winSymbol||'',provider:config.winProvider||''},
    binary:{market:'binary',url:config.binaryURL||'',symbol:(settings.binaryAssetInput||'EUR/USD')+(config.binaryOTC?'-OTC':''),provider:config.binaryProvider||'',expiryMode:config.expiryMode||''}},
    options:{bankroll:number('accountInput',1000),riskPct:number('riskInput',1),dailyLoss:number('dailyLossInput',0),maxDailyLoss:number('maxDailyLossInput',50),feePerContract:number('feeInput',0),marginPerContract:number('marginInput',155),manualStopPoints:number('stopInput',100),manualTargetPoints:number('targetInput',200),strategy:settings.strategyInput||'filtered',slippagePoints:number('slippageInput',5),maxContracts:1,maxEntryDriftPoints:20,
      binaryBankroll:number('binaryBankrollInput',0),binaryRiskPct:number('binaryRiskPctInput',1),binaryDailyLoss:number('binaryDailyLossInput',0),binaryDailyLimit:number('binaryDailyLimitInput',0),binaryCurrency:settings.binaryCurrencyInput||'BRL'}};
}
