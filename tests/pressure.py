"""Use a bounded Chromium quota on a throwaway loopback origin, never fill the disk."""
from harness import *

def pressure(b,s):
 c=context(b,s,sample(['iron-man']))
 p=source(c,s)
 session=c.new_cdp_session(p)
 origin={'origin':s.url[:-len(s.mount)]}
 session.send('Storage.overrideQuotaForOrigin',{**origin,'quotaSize':131072})
 p.evaluate("save(current.state,'copy').then(v=>window.current=v)")
 d=record(p)
 usage=session.send('Storage.getUsageAndQuota',origin)
 # 512 KiB incompressible source text. Verify the browser itself rejects this operation.
 attempt=p.evaluate("""async()=>{
 const a=Array.from({length:8},()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(49152))))).join('');
 const next={...current.state,progress:{thor:{status:'paused',source:a}}};
 try{await save(next);return 'saved'}catch(e){return e.message}
 }""")
 z=record(p)
 stats={'quota':usage['quota'],'quotaOverride':usage['overrideActive'],'usageBefore':usage['usage'],
 'status':attempt,'preserved':z==d,'bytesAttempted':524288,'after':evidence(p)}
 print(stats,file=sys.stderr)
 assert stats['preserved'] and 'Storage full' in attempt and stats['quotaOverride']
 assert json.loads(download(go(c,s)))['favorites']==['iron-man']
 check(c,p)
 return stats

if __name__=='__main__':run(pressure)
