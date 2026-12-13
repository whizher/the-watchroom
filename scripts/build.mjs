import {readFile,rm,mkdir,writeFile} from 'node:fs/promises';
import {packageFor} from './pack.mjs';
const root=new URL('../',import.meta.url);
const main=await packageFor('expanded'),safe=await packageFor('recovery');
const manifest={
 status:'Isolated history • unpublished development candidate',
 baseline:{githubCommit:'2a76959ae862c367dbb0583438910d8902508356',candidate:'129adb398fde20725cfcd4e26ca5c474eac5fd15',sitesVersion:7,sitesCommit:'b4662c831401ff93231f6fc41685cf047712e3f6'},
 build:main.build,sha256:main.sha256,fallback:{build:safe.build,sha256:safe.sha256},modules:main.sources
};
const file=new URL('release-manifest.json',root);
const expected=JSON.stringify(manifest,null,2)+'\n';
if(process.argv.includes('--record'))await writeFile(file,expected);
if(expected!==await readFile(file,'utf8'))throw Error('Unreviewed package. Compare the new files before updating the manifest.');
for(const [dir,pack] of [['dist',main],['fallback',safe]]){
 const d=new URL(dir+'/',root);
 await rm(d,{recursive:true,force:true});await mkdir(d);
 for(const [path,body] of Object.entries(pack.files))await writeFile(new URL(path,d),body);
 console.log(dir,pack.build);
}
