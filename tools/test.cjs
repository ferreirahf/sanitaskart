const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname,'..');
const cwd = path.join(root,'dist');
function run(args){
  const res = spawnSync(process.execPath,args,{cwd,stdio:'inherit'});
  if(res.status !== 0) throw res.error || Error('Failed '+args.join(' '));
}
for(const file of fs.readdirSync(cwd).filter(f=>f.endsWith('.js'))) run(['--check',file]);
const tests=fs.readdirSync(path.join(root,'tests')).filter(f=>f.endsWith('.cjs')).sort();
if(!tests.length)throw Error("Missing test files");
for(const name of tests) {
  console.log('\nRunning',name);
  run([path.join(root,'tests',name)]);
}
console.log('\nPassed all '+tests.length+' suites.');
