import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join, extname} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json'};
export const projectPath = '/the-watchroom/';

export function makePreview({qa=false, referenceDir=join(root,'dist')}={}) {
  return createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/' || path === projectPath.slice(0,-1)) {
      res.writeHead(302,{Location:projectPath}).end();
      return;
    }
    const mounts = [[projectPath,join(root,'dist')]];
    if (qa) mounts.push(['/qa/',join(root,'tests')],['/sites-reference/',referenceDir]);
    const mount = mounts.find(([prefix]) => path.startsWith(prefix));
    const name = mount && (path.slice(mount[0].length) || 'index.html');
    if (!name || !types[extname(name)] || !name.split('/').every(part => /^[a-z0-9][a-z0-9.-]*$/i.test(part))) {
      res.writeHead(404).end();
      return;
    }
    try {
      const body = await readFile(join(mount[1],name));
      res.writeHead(200,{'Content-Type':types[extname(name)],'Cache-Control':'no-store'}).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const qa = process.argv.includes('--qa');
  const server = makePreview({qa});
  const port = Number(process.env.PORT || 8765);
  server.on('error',error => {console.error(error.message);process.exitCode=1;});
  server.listen(port,'127.0.0.1',() => {
    const origin='http://127.0.0.1:'+server.address().port;
    console.log('Watchlist: '+origin+projectPath);
    if (qa) console.log('Isolated browser tests: '+origin+'/qa/portability-browser.html');
  });
}
