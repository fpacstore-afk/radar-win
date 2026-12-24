import {CONFIG_KEY} from './live-config.js';
import {endpointURL} from './live-engine.js';
const $=id=>document.getElementById(id);
const fields={winURL:'winFeedURL',winSymbol:'winFeedSymbol',winProvider:'winFeedProvider',binaryURL:'binaryFeedURL',binaryProvider:'binaryFeedProvider',expiryMode:'binaryExpiryMode'};
function stored(){try{return JSON.parse(localStorage.getItem(CONFIG_KEY))||{}}catch{return {}}}
function fill(){const config=stored();for(const [key,id] of Object.entries(fields))$(id).value=config[key]||'';$('binaryOTC').checked=!!config.binaryOTC;}
function init(){
  fill();
  $('feedForm').addEventListener('submit',event=>{
    event.preventDefault();
    try{
      const config=Object.fromEntries(Object.entries(fields).map(([key,id])=>[key,$(id).value.trim()]));
      config.winSymbol=config.winSymbol.toUpperCase();config.binaryOTC=$('binaryOTC').checked;
      for(const key of ['winURL','binaryURL'])if(config[key])config[key]=endpointURL(config[key]);
      if(config.winURL&&(!/^WIN[GJMQVZ]\d{2}$/.test(config.winSymbol)||!config.winProvider))throw Error('Informe contrato WIN de mês par e nome exato do provedor.');
      if(config.binaryURL&&(!config.binaryProvider||!['fixed','rolling'].includes(config.expiryMode)))throw Error('Confirme a plataforma e o tipo de vencimento binário.');
      localStorage.setItem(CONFIG_KEY,JSON.stringify(config));
      $('feedStatus').textContent='Configuração salva. Abra o painel de sinais para validar a conexão. Salvar não comprova que a fonte está disponível.';
    }catch(error){$('feedStatus').textContent='Configuração recusada: '+error.message;}
  });
  $('disconnectFeeds').addEventListener('click',()=>{
    try{const config=stored();config.winURL='';config.binaryURL='';localStorage.setItem(CONFIG_KEY,JSON.stringify(config));fill();$('feedStatus').textContent='Fontes desconectadas. As entradas serão bloqueadas no painel.';}
    catch{$('feedStatus').textContent='Não foi possível salvar a desconexão. Feche o painel para interromper as consultas.';}
  });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
