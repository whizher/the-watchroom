const loopback = ['localhost','127.0.0.1'];
const params = new URLSearchParams(location.search);
const parentOrigin = params.get('parentOrigin');
const parentURL = new URL(parentOrigin);
if (!loopback.includes(location.hostname) || !loopback.includes(parentURL.hostname) ||
    parentURL.port !== location.port || parentURL.protocol !== location.protocol ||
    parent === window || !window.credentialless) throw Error('Disposable loopback test host required.');
const entry = params.get('role') === 'reference' ? '/sites-reference/' : '/the-watchroom/';
const key = 'mcu-watch-tracker:v1';
const frame = document.createElement('iframe');
frame.credentialless = true;
frame.title = 'Disposable application';
frame.width = '390'; frame.height = '740';
document.body.append(frame);
const doc=()=>frame.contentDocument;
const win=()=>frame.contentWindow;
const el=selector=>doc().querySelector(selector);
const state=()=>JSON.parse(win().localStorage.getItem(key));
async function until(test,label){
  const end=performance.now()+6500;
  while(performance.now()<end) {
    if(test())return;
    await new Promise(resolve=>setTimeout(resolve,15));
  }
  throw Error('Timed out waiting for '+label);
}
async function navigate(href){
  const loaded = new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));
  const target = new URL(href, location.href);
  const current = win().location;
  if (current.origin === target.origin && current.pathname === target.pathname && current.search === target.search) {
    // A fragment change alone fires no load event. Exercise an actual document reload at that bookmark.
    if (current.href !== target.href) win().history.replaceState(null, '', target.href);
    current.reload();
  } else {
    frame.src = target.href;
  }
  await loaded;
  await until(()=>el('#app h1'),'app initialization');
  if(!win().credentialless)throw Error('Application is outside a disposable partition');
}
function click(selector){
  const item=el(selector);
  if(!item||item.disabled)throw Error('Missing or disabled '+selector);
  item.click();
}
function nav(page){click('[data-action="nav"][data-value="'+page+'"]');}
async function restore(blob){
  nav('settings');
  if(!el('#import-tools').open)click('#import-tools summary');
  const input=el('#import-file'),transfer=new (win().DataTransfer)();
  transfer.items.add(new (win().File)([blob],'synthetic-transfer.json',{type:'application/json'}));
  input.files=transfer.files;
  el('#import-method').value='replace';
  click('[data-review="import"]');
  await until(()=>el('#import-tools [data-confirm]'),'replacement review');
  click('#import-tools [data-confirm]');
  await until(()=>!input.isConnected && !el('#app').hasAttribute('aria-busy'),'confirmed import');
}
function exportFile(){
  nav('settings');
  const w=win(), make=w.URL.createObjectURL, activate=w.HTMLAnchorElement.prototype.click;
  let blob,name;
  w.URL.createObjectURL=function(value){blob=value;return make.call(this,value);};
  w.HTMLAnchorElement.prototype.click=function(){name=this.download;};
  try {click('[data-action="export"]');} finally {w.URL.createObjectURL=make;w.HTMLAnchorElement.prototype.click=activate;}
  if(!blob || !name?.endsWith('.json') || name.includes('v013-copy'))throw Error('Expected complete JSON export');
  return blob;
}
async function edit(){
  const id='x-men-origins-wolverine';
  nav('watchlist');click('[data-action="catalog"]');
  const button='[data-action="row-watch"][data-id="'+id+'"]';
  click(button);await until(()=>state().progress[id]?.status==='watched','movie save');
  click('.feedback-line [data-action="undo"]');
  await until(()=>!(id in state().progress),'exact Undo to absent record');
  click(button);await until(()=>state().progress[id]?.status==='watched','second movie save');
  return state();
}
async function navigation(){
  await navigate(entry+'#stats');
  if(el('h1').textContent!=='Stats')throw Error('Deep link failed');
  nav('settings');nav('my-list');
  win().history.back();await until(()=>el('h1').textContent==='Settings','Back');
  win().history.forward();await until(()=>el('h1').textContent==='My List','Forward');
  await navigate(win().location.href);
  if(el('h1').textContent!=='My List'||win().location.pathname!==entry)throw Error('Lost project path on reload');
  return win().location.pathname+win().location.hash;
}
const operations={restore,export:exportFile,state,edit,navigation,reload:async()=>{await navigate(entry);return state();}};
try {
  await navigate(entry);
  if(win().localStorage.getItem(key)!==null)throw Error('Test partition is not empty. Refusing to write.');
  window.addEventListener('message',async event=>{
    if(event.source!==parent || event.origin!==parentOrigin || event.ports.length!==1 || !Object.hasOwn(operations,event.data?.op))return;
    const port=event.ports[0];
    try{port.postMessage({value:await operations[event.data.op](event.data.arg)});}
    catch(error){port.postMessage({error:error.message});}
    finally{port.close();}
  });
  parent.postMessage({kind:'ready',info:{origin:win().location.origin,path:win().location.pathname,
    secure:win().isSecureContext,webLocks:typeof win().navigator.locks?.request==='function',fresh:true,title:el('h1').textContent}},parentOrigin);
}catch(error){parent.postMessage({kind:'ready',error:error.message},parentOrigin);}
