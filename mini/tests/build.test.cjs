const {test}=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
// Uses a separate subprocess; restore development build even if an assertion fails.
test('production guard and artifacts exclude test credentials',()=>{
 const script=path.join(root,'scripts/build.mjs');
 assert.throws(()=>execFileSync(process.execPath,[script,'--production'],{env:{...process.env,MINI_API_BASE:'http://localhost:8000',MINI_APP_ID:'touristappid'},stdio:'pipe'}));
 try{
  execFileSync(process.execPath,[script,'--production'],{env:{...process.env,MINI_API_BASE:'https://api.example.test',MINI_APP_ID:'wx0123456789abcdef'},stdio:'pipe'});
  const project=JSON.parse(fs.readFileSync(path.join(root,'dist/project.config.json')));assert.equal(project.appid,'wx0123456789abcdef');assert.equal(project.miniprogramRoot,'./');assert.equal(project.setting.urlCheck,true);
  const privateProjectPath=path.join(root,'dist/project.private.config.json');
  if(fs.existsSync(privateProjectPath))assert.equal(JSON.parse(fs.readFileSync(privateProjectPath)).setting.urlCheck,true);
  function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)]);}
  for(const f of files(path.join(root,'dist')))assert.ok(!/mini-demo-1234|mini@demo\.local/.test(fs.readFileSync(f,'utf8')),f);
  assert.match(fs.readFileSync(path.join(root,'dist/config.js'),'utf8'),/"development":false/);
 }finally{execFileSync(process.execPath,[script],{env:{...process.env,MINI_API_BASE:'http://127.0.0.1:8000',MINI_APP_ID:''},stdio:'pipe'});}
 const configured=JSON.parse(fs.readFileSync(path.join(root,'dist/project.config.json')));
 assert.equal(configured.setting.urlCheck,false);
 const privateProjectPath=path.join(root,'dist/project.private.config.json');
 if(fs.existsSync(privateProjectPath))assert.equal(JSON.parse(fs.readFileSync(privateProjectPath)).setting.urlCheck,false);
 const localPath=path.join(root,'project.local.config.json');
 if(fs.existsSync(localPath))assert.equal(configured.appid,JSON.parse(fs.readFileSync(localPath,'utf8')).appid);
});
