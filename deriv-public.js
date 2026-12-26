// Official public data channel only. No authentication, account or order operations.
export const DERIV_PUBLIC_URL='wss://api.derivws.com/trading/v1/options/ws/public';
export const DERIV_PROVIDER='Deriv API pública';
const ALLOWED=new Set(['active_symbols','contracts_for','ticks_history','ticks','trading_times','time','proposal','ping']);
const SYMBOLS={R_100:'Volatility 100 · sintético Deriv',R_50:'Volatility 50 · sintético Deriv',R_25:'Volatility 25 · sintético Deriv',R_10:'Volatility 10 · sintético Deriv',frxEURUSD:'EUR/USD',frxGBPUSD:'GBP/USD',frxUSDJPY:'USD/JPY',frxAUDUSD:'AUD/USD',frxUSDCAD:'USD/CAD'};
export const DERIV_SYMBOLS=Object.freeze({...SYMBOLS});
export function derivSymbol(value){const aliases={'EUR/USD':'frxEURUSD','GBP/USD':'frxGBPUSD','USD/JPY':'frxUSDJPY','AUD/USD':'frxAUDUSD','USD/CAD':'frxUSDCAD'};const key=aliases[value]||value;if(!SYMBOLS[key])throw Error('Ativo não suportado no adaptador Deriv; OTC não é reutilizado.');return key;}
export function durationSeconds(value){const match=/^(\d+)(s|m|h|d)$/.exec(value||'');return match?Number(match[1])*({s:1,m:60,h:3600,d:86400})[match[2]]:null;}
export function supportsFiveMinutes(contracts){return ['CALL','PUT'].every(type=>contracts.some(c=>c.contract_type===type&&c.expiry_type==='intraday'&&durationSeconds(c.min_contract_duration)!==null&&durationSeconds(c.max_contract_duration)!==null&&durationSeconds(c.min_contract_duration)<=300&&durationSeconds(c.max_contract_duration)>=300));}
export function publicRequest(payload){
  const commands=Object.keys(payload).filter(key=>ALLOWED.has(key));
  if(commands.length!==1||['buy','sell','authorize','balance','portfolio','otp','token','contract_update','cancel','auto_start'].some(key=>key in payload))throw Error('Operação fora da lista de leitura pública.');
  const fields={active_symbols:['active_symbols'],contracts_for:['contracts_for'],ticks_history:['ticks_history','end','count','style','granularity'],ticks:['ticks','subscribe'],trading_times:['trading_times'],time:['time'],ping:['ping'],proposal:['proposal','amount','basis','contract_type','currency','duration','duration_unit','underlying_symbol']};
  if(Object.keys(payload).some(key=>!fields[commands[0]].includes(key)))throw Error('Parâmetro fora da lista de leitura pública.');
  if('proposal' in payload&&(payload.proposal!==1||!['CALL','PUT'].includes(payload.contract_type)||payload.duration!==300||payload.duration_unit!=='s'||payload.currency!=='USD'||payload.basis!=='stake'||!Number.isFinite(payload.amount)||payload.amount<=0))throw Error('Proposta pública deve ser CALL/PUT, 300 segundos e valor de estudo em USD.');
  return payload;
}
export function normalizedCandles(rows,now){
  if(!Array.isArray(rows))throw Error('Histórico Deriv ausente.');
  const candles=rows.map(c=>({time:Number(c.epoch),open:Number(c.open),high:Number(c.high),low:Number(c.low),close:Number(c.close),volume:0}));
  if(candles.some(c=>!Object.values(c).every(Number.isFinite)||c.time%300!==0||c.high<Math.max(c.open,c.close,c.low)||c.low>Math.min(c.open,c.close,c.high)))throw Error('Histórico Deriv inválido.');
  const closed=candles.filter(c=>c.time+300<=now);
  if(closed.some((c,i)=>i&&c.time<=closed[i-1].time))throw Error('Histórico Deriv fora de ordem.');
  return closed;
}
export function sessionEnd(tradingTimes,symbol,now){
  const all=tradingTimes?.markets?.flatMap(m=>m.submarkets||[]).flatMap(s=>s.symbols||[])||[];
  const entry=all.find(s=>s.underlying_symbol===symbol);
  if(!entry)return null;
  const date=new Date(now*1000),day=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][date.getUTCDay()];
  if(!entry.trading_days?.includes(day))return null;
  const midnight=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate())/1000;
  const parse=time=>{const m=/^(\d{2}):(\d{2}):(\d{2})$/.exec(time||'');if(!m||Number(m[2])>59||Number(m[3])>59)return null;const value=Number(m[1])*3600+Number(m[2])*60+Number(m[3]);return value<=86400?midnight+value:null;};
  const opens=entry.times?.open||[],closes=entry.times?.close||[];
  for(let i=0;i<opens.length;i++){const start=parse(opens[i]),end=parse(closes[i]);if(start!==null&&end!==null&&now>=start&&now<end)return end;}
  return null;
}
export function proposalTerms(reply,type,amount,symbol){
  const p=reply?.proposal,q=reply?.echo_req;
  if(!p||!q||q.underlying_symbol!==symbol||q.contract_type!==type||q.duration!==300||q.duration_unit!=='s'||q.currency!=='USD'||!Number.isFinite(p.ask_price)||p.ask_price<=0||Math.abs(p.ask_price-amount)>1e-8||!Number.isFinite(p.payout)||p.payout<=p.ask_price||!Number.isFinite(p.spot_time)||p.date_expiry-p.date_start!==300)throw Error('A proposta pública não confirmou o ativo, valor, moeda ou duração solicitados.');
  if(p.contract_details?.barrier!==undefined&&(!Number.isFinite(Number(p.contract_details.barrier))||Math.abs(Number(p.contract_details.barrier)-p.spot)>1e-8))throw Error('A proposta não é de alta/baixa em relação ao preço de entrada.');
  const minimum=Number(p.validation_params?.stake?.min);
  if(!Number.isFinite(minimum)||minimum<=0)throw Error('Valor mínimo não informado pela proposta Deriv.');
  // CALL/PUT are strictly higher/lower. Ties lose; CALLE/PUTE are not requested.
  return {payoutNet:(p.payout-p.ask_price)/p.ask_price,payoutTime:p.spot_time,quotedStake:p.ask_price,minStake:minimum,contractType:type};
}
export function studyStake(options){const bank=Number(options.binaryBankroll),risk=Number(options.binaryRiskPct),loss=Number(options.binaryDailyLoss||0),limit=Number(options.binaryDailyLimit||0);if(![bank,risk,loss,limit].every(Number.isFinite)||bank<=0||risk<=0||risk>100||loss<0||limit<0)return 0;return Math.floor((Math.max(0,Math.min(bank*risk/100,limit>0?limit-loss:Infinity))+1e-9)*100)/100;}

export class DerivPublicSource{
  constructor({feed,options,onUpdate,WebSocketClass=globalThis.WebSocket,now=()=>Date.now()/1000}){this.feed=feed;this.options=options;this.onUpdate=onUpdate;this.WebSocketClass=WebSocketClass;this.now=now;this.id=0;this.closed=false;this.pending=new Map();this.proposals={};this.timers=[];this.delay=1000;this.symbol=derivSymbol(feed.symbol);this.error='Conectando aos dados públicos da Deriv…';}
  start(){this.closed=false;this.connect();return this;}
  stop(){this.closed=true;this.timers.forEach(clearInterval);this.timers=[];clearTimeout(this.reconnect);this.socket?.close();this.rejectPending('Conexão encerrada.');}
  rejectPending(message){for(const task of this.pending.values()){clearTimeout(task.timeout);task.reject(Error(message));}this.pending.clear();}
  request(payload){
    publicRequest(payload);
    return new Promise((resolve,reject)=>{
      if(this.socket?.readyState!==1){reject(Error('Canal público desconectado.'));return;}
      const req_id=++this.id,timeout=setTimeout(()=>{this.pending.delete(req_id);reject(Error('A consulta pública não respondeu no prazo.'));},8000);
      this.pending.set(req_id,{resolve,reject,timeout});this.socket.send(JSON.stringify({...payload,req_id}));
    });
  }
  connect(){
    if(this.closed)return;
    this.socket=new this.WebSocketClass(DERIV_PUBLIC_URL);
    this.socket.onopen=()=>{this.bootstrap().catch(error=>{this.error=error.message;this.publish();if(!this.closed)this.socket.close();});};
    this.socket.onmessage=event=>{
      let data;try{data=JSON.parse(event.data);}catch{this.error='Resposta inválida do canal público.';this.publish();return;}
      const task=this.pending.get(data.req_id);
      if(task){clearTimeout(task.timeout);this.pending.delete(data.req_id);if(data.error)task.reject(Error(data.error.message||'Consulta pública recusada.'));else task.resolve(data);}
      if(data.tick&&!data.error){this.quote=data.tick;this.publish();}
    };
    this.socket.onerror=()=>{this.error='Não foi possível acessar o canal público Deriv. Confira rede e disponibilidade.';this.publish();};
    this.socket.onclose=()=>{
      this.timers.forEach(clearInterval);this.timers=[];this.rejectPending('Canal público desconectado.');this.quote=null;this.proposals={};this.error='Canal público desconectado; aguardando reconexão.';this.publish();
      if(!this.closed){this.reconnect=setTimeout(()=>this.connect(),this.delay);this.delay=Math.min(30000,this.delay*2);}
    };
  }
  async refreshMarket(){
    const day=new Date(this.now()*1000).toISOString().slice(0,10);
    const [active,times]=await Promise.all([this.request({active_symbols:'full'}),this.request({trading_times:day})]);
    this.active=active.active_symbols?.find(s=>s.underlying_symbol===this.symbol);this.schedule=times.trading_times;
  }
  async refreshHistory(){const response=await this.request({ticks_history:this.symbol,end:'latest',count:500,style:'candles',granularity:300});this.rows=response.candles;}
  async refreshQuotes(){
    if(this.quoting||!this.supported)return;
    const amount=studyStake(this.options);
    if(!amount||this.options.binaryCurrency!=='USD'){this.proposals={};this.quoteError='Informe uma banca de estudo e moeda USD na análise.';this.publish();return;}
    this.quoting=true;
    try{
      const replies=await Promise.all(['CALL','PUT'].map(type=>this.request({proposal:1,amount,basis:'stake',contract_type:type,currency:'USD',duration:300,duration_unit:'s',underlying_symbol:this.symbol})));
      this.proposals={up:proposalTerms(replies[0],'CALL',amount,this.symbol),down:proposalTerms(replies[1],'PUT',amount,this.symbol)};this.quoteError='';
    }catch(error){this.proposals={};this.quoteError=error.message;}
    finally{this.quoting=false;this.publish();}
  }
  async bootstrap(){
    const [contracts]=await Promise.all([this.request({contracts_for:this.symbol}),this.refreshMarket(),this.refreshHistory()]);
    this.supported=supportsFiveMinutes(contracts.contracts_for?.available||[]);
    this.error='';
    await this.request({ticks:this.symbol,subscribe:1});
    await this.refreshQuotes();
    if(this.closed)return;
    this.delay=1000;
    const periodic=(fn,ms)=>this.timers.push(setInterval(()=>{if(!this.closed)fn().then(()=>this.publish()).catch(error=>{this.error=error.message;this.publish();});},ms));
    periodic(()=>this.refreshHistory().then(()=>{this.error='';}),5000);
    periodic(()=>this.refreshQuotes(),5000);
    periodic(()=>this.refreshMarket(),60000);
    periodic(()=>this.request({ping:1}),25000);
    this.publish();
  }
  publish(){
    const now=this.now(),quote=this.quote,open=!!this.active?.exchange_is_open&&!this.active?.is_trading_suspended;
    const end=sessionEnd(this.schedule,this.symbol,now);
    let candles=[];try{candles=normalizedCandles(this.rows||[],now);}catch(error){this.error=error.message;}
    const sourceFresh=Number.isFinite(quote?.epoch)&&now-quote.epoch<10&&quote.epoch<=now+2;
    const unsupported=this.supported===false?'A Deriv não oferece CALL/PUT de 5 min neste ativo. Selecione um instrumento compatível na análise.':'';
    const error=this.error||unsupported||this.quoteError||'';
    const snapshot={schemaVersion:1,mode:'live',dataKind:'market',market:'binary',symbol:this.symbol,provider:DERIV_PROVIDER,instrumentType:this.symbol.startsWith('R_')?'provider-synthetic-index':'forex',studyOnly:true,intervalSeconds:300,timestampBasis:'bar-open',generatedAt:now,tradingStatus:open&&end?'open':'closed',sessionEndsAt:end,priceBasis:'platform',quote:quote?{time:quote.epoch,price:quote.quote}:null,candles,
      contract:{durationSeconds:300,expiryMode:'rolling',currency:'USD',stakeStep:.01,tiePolicy:'loss',proposals:this.proposals}};
    this.onUpdate({snapshot,error,marketData:{connected:sourceFresh,provider:DERIV_PROVIDER,symbol:this.symbol,name:this.active?.underlying_symbol_name||SYMBOLS[this.symbol],instrumentType:snapshot.instrumentType,price:sourceFresh?quote.quote:null,quoteTime:sourceFresh?quote.epoch:null,studyOnly:true,supportsFiveMinutes:this.supported===true,payouts:this.proposals}});
  }
}
