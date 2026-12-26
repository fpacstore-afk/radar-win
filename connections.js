import {CONFIG_KEY,readConfig} from './live-config.js';
import {endpointURL} from './live-engine.js';
import {DERIV_SYMBOLS} from './deriv-public.js';
const $=id=>document.getElementById(id);
const fields={winURL:'winFeedURL',winSymbol:'winFeedSymbol',winProvider:'winFeedProvider',binaryURL:'binaryFeedURL',binaryProvider:'binaryFeedProvider',expiryMode:'binaryExpiryMode'};
function stored(){try{return JSON.parse(localStorage.getItem(CONFIG_KEY))||{}}catch{return {}}}
function mode(){const selected=$('binarySourceMode').value;$('derivFields').hidden=selected!=='deriv-public';$('binaryCustomFields').hidden=selected!=='snapshot';}
function fill(){
  const config=stored(),current=readConfig(localStorage);
  for(const [key,id] of Object.entries(fields))$(id).value=config[key]||'';
  $('binaryOTC').checked=!!config.binaryOTC;
  $('binarySourceMode').value=current.feeds.binary.adapter;
  $('derivSymbol').value=config.derivSymbol||'R_100';
  $('derivStudyBankroll').value=config.derivStudyBankroll??1000;
  $('derivStudyRiskPct').value=config.derivStudyRiskPct??1;mode();
}
function save(){
  try{
    const config=Object.fromEntries(Object.entries(fields).map(([key,id])=>[key,$(id).value.trim()]));
    config.winSymbol=config.winSymbol.toUpperCase();config.binaryOTC=$('binaryOTC').checked;
    config.binaryAdapter=$('binarySourceMode').value;config.derivSymbol=$('derivSymbol').value;
    config.derivStudyBankroll=Number($('derivStudyBankroll').value);config.derivStudyRiskPct=Number($('derivStudyRiskPct').value);
    if(!['deriv-public','snapshot','disabled'].includes(config.binaryAdapter))throw Error('Selecione a fonte binária.');
    if(config.binaryAdapter==='deriv-public'&&(!DERIV_SYMBOLS[config.derivSymbol]||!Number.isFinite(config.derivStudyBankroll)||config.derivStudyBankroll<0||!Number.isFinite(config.derivStudyRiskPct)||config.derivStudyRiskPct<=0||config.derivStudyRiskPct>100))throw Error('Confira instrumento, banca fictícia e risco do estudo.');
    for(const key of ['winURL','binaryURL'])if(config[key])config[key]=endpointURL(config[key]);
    if(config.winURL&&(!/^WIN[GJMQVZ]\d{2}$/.test(config.winSymbol)||!config.winProvider))throw Error('Informe contrato WIN de mês par e nome exato do provedor.');
    if(config.binaryAdapter==='snapshot'&&config.binaryURL&&(!config.binaryProvider||!['fixed','rolling'].includes(config.expiryMode)))throw Error('Confirme a plataforma e o tipo de vencimento binário.');
    localStorage.setItem(CONFIG_KEY,JSON.stringify(config));
    $('feedStatus').textContent='Configuração salva. O painel vai conferir preços e disponibilidade. Estudo Deriv não é conta real nem envia ordens.';
  }catch(error){$('feedStatus').textContent='Configuração recusada: '+error.message;}
}
function init(){
  fill();$('binarySourceMode').addEventListener('change',mode);
  $('feedForm').addEventListener('submit',event=>{event.preventDefault();save();});
  $('activateDeriv').addEventListener('click',()=>{$('binarySourceMode').value='deriv-public';mode();save();});
  $('disconnectFeeds').addEventListener('click',()=>{
    try{const config=stored();config.winURL='';config.binaryURL='';config.binaryAdapter='disabled';localStorage.setItem(CONFIG_KEY,JSON.stringify(config));fill();$('feedStatus').textContent='Fontes desconectadas. Entradas e consultas públicas serão bloqueadas no painel.';}
    catch{$('feedStatus').textContent='Não foi possível salvar a desconexão. Feche o painel para interromper as consultas.';}
  });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
