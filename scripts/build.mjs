import {copyFile, mkdir, readFile, readdir, rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const manifest = JSON.parse(await readFile(join(root, 'release-manifest.json'), 'utf8'));
const modules = await readdir(join(root, 'src'), {withFileTypes:true});
const readers=['v013','v021'];
if (modules.some(entry => entry.isDirectory()? !readers.includes(entry.name) :
    !entry.isFile() || !/^[a-z0-9-]+\.js$/.test(entry.name))) {
  throw Error('Unexpected source entry. Review the public file list.');
}
const files = ['index.html', 'styles.css', ...modules.filter(m=>m.isFile()).map(entry=>'src/'+entry.name),
  'src/v013/model.js','src/v013/catalog.js','src/v021/catalog.js','src/v021/model.js','src/v021/library-catalog.js'].sort();
if (JSON.stringify(files) !== JSON.stringify(Object.keys(manifest.sha256).sort())) {
  throw Error('Application files and the release manifest differ.');
}
for (const name of files) {
  const digest = createHash('sha256').update(await readFile(join(root, name))).digest('hex');
  if (digest !== manifest.sha256[name]) throw Error('Release digest mismatch for ' + name);
}
const entry=createHash('sha256').update(await readFile(join(root,'src/app.js'))).digest('base64');
if(!(await readFile(join(root,'index.html'),'utf8')).includes('integrity="sha256-'+entry+'"'))throw Error('Stale entry integrity.');
// dist is generated from the reviewed files above. Clear obsolete artifacts from earlier builds.
await rm(dist, {recursive:true, force:true});
for (const name of files) {
  const output = join(dist, name);
  await mkdir(dirname(output), {recursive:true});
  await copyFile(join(root, name), output);
}
console.log('Built ' + files.length + ' verified public files in dist/.');
