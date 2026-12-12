const result = document.querySelector('#result');
const log = document.querySelector('#log');
const check = (ok, message) => {if (!ok) throw Error(message);};
const canonical = value => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort().map(key=>[key, canonical(value[key])])) : value;
const equal = (a,b,label) => check(JSON.stringify(canonical(a)) === JSON.stringify(canonical(b)),label);
const line = text => {log.textContent += text+'\n';};
const key = 'mcu-watch-tracker:v1';
function peer(origin, role) {
  const frame = document.createElement('iframe');
  if (!('credentialless' in frame)) throw Error('This test requires disposable Chromium frames.');
  frame.credentialless = true;
  frame.title = role + ' test host';
  frame.width = '410'; frame.height = '220';
  const endpoint = new URL('./transfer-peer.html',location.href);
  endpoint.hostname = new URL(origin).hostname;
  endpoint.searchParams.set('role',role);
  endpoint.searchParams.set('parentOrigin',location.origin);
  const ready = new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{window.removeEventListener('message',listen);reject(Error(role+' test host did not load at '+origin));},15000);
    function listen(event){
      if(event.origin!==origin || event.source!==frame.contentWindow || event.data?.kind!=='ready')return;
      clearTimeout(timer);window.removeEventListener('message',listen);
      if(event.data.error)reject(Error(event.data.error));else resolve(event.data.info);
    }
    window.addEventListener('message',listen);
  });
  frame.src=endpoint;document.body.append(frame);
  // A separate message port returns only the result of this one command.
  function call(op,arg) {
    return new Promise((resolve,reject)=>{
      const channel = new MessageChannel();
      const timer = setTimeout(()=>{channel.port1.close();reject(Error(role+' timed out during '+op));},10000);
      channel.port1.onmessage = event=>{
        clearTimeout(timer);channel.port1.close();
        if(event.data.error)reject(Error(event.data.error));else resolve(event.data.value);
      };
      frame.contentWindow.postMessage({op,arg},origin,[channel.port2]);
    });
  }
  return {ready,call};
}
async function run(){
  check(['localhost','127.0.0.1'].includes(location.hostname),'Use the local QA preview.');
  const other=new URL(location.origin);
  other.hostname=other.hostname==='localhost'?'127.0.0.1':'localhost';
  const pages=peer(location.origin,'pages'), reference=peer(other.origin,'reference');
  const hosts=await Promise.all([pages.ready,reference.ready]);
  check(hosts[0].origin!==hosts[1].origin,'Separate origins required');
  for(const h of hosts) {
    check(h.secure && h.webLocks && h.fresh && h.title==='Watchlist','Initial state, secure context or Web Locks mismatch');
    line(h.origin+h.path+' · secure context, Web Locks, fresh Watchlist');
  }
  const activity={
    schemaVersion:1,initialized:true,
    progress:{'one-shot-the-consultant':{status:'watched',source:'Tier A fixture'},thor:{status:'paused',source:'synthetic legacy record'},
      'i-am-groot:s2:e5':{status:'watched',updatedAt:'2020-05-06T07:08:09.123Z'},
      'x-men-97:s2:e10':{status:'not-started',source:'synthetic compatibility slot'},
      'loki:s1:e4':{status:'watching',updatedAt:'2018-02-03T04:05:06Z'}},
    favorites:['i-am-groot','one-shot-item-47','thor','x-men-97'],settings:{theme:'light',spoilers:false,preferredRoute:'defenders',onboardingDismissed:true}
  };
  await reference.call('restore',new Blob([JSON.stringify(activity)],{type:'application/json'}));
  equal(await reference.call('state'),activity,'Reference state and fixture differ');
  check(await pages.call('state')===null,'Origin unexpectedly shared the source history');
  const outgoing=await reference.call('export');
  check(outgoing.type==='application/json' && outgoing.size>0,'Missing JSON download payload');
  await pages.call('restore',outgoing);
  equal(await pages.call('reload'),activity,'Complete backup differs after import and reload');
  line('PASS Sites-reference → Pages path · exact timestamps, missing timestamp, legacy sources, ordered favorites, preferences and archived ID');
  const changed=await pages.call('edit');
  check(changed.progress['x-men-origins-wolverine']?.status==='watched','Optional film was not saved');
  equal(await reference.call('state'),activity,'A change crossed origins without a backup');
  const reverse=await pages.call('export');
  await reference.call('restore',reverse);
  equal(await reference.call('reload'),changed,'Return transfer differs after reload');
  equal(await pages.call('state'),changed,'Transfer modified the sending history');
  line('PASS Pages path → Sites-reference · new record and timestamp preserved, source untouched, Unknown restored by Undo');
  const nav=await pages.call('navigation');
  line('PASS '+nav+' · fragment links, Back, Forward and deep-link reload');
  line('PASS storage key '+key+' · separate browser stores, schema 1');
}
run().then(()=>{result.textContent='PASS';}).catch(error=>{result.textContent='FAIL';line(error.message);});
