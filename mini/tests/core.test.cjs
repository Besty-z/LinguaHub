const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const storage=new Map();
let requests=[],jumps=[],switches=[];
global.wx={getStorageSync:k=>storage.get(k),setStorageSync:(k,v)=>storage.set(k,v),removeStorageSync:k=>storage.delete(k),
 reLaunch:o=>jumps.push(o.url),switchTab:o=>{switches.push(o.url);jumps.push(o.url);},navigateTo:o=>jumps.push(o.url),stopPullDownRefresh(){},
 request:o=>{requests.push(o);return {onHeadersReceived(f){this.headers=f;},onChunkReceived(f){this.chunk=f;},abort(){this.aborted=true;}};}};
let page;
global.Page=p=>{page=p;};
const {Utf8Decoder,SseParser}=require('../dist/lib/stream');
const {markdown,stripFence}=require('../dist/lib/markdown');
const {pcmToWav}=require('../dist/lib/audio');
const api=require('../dist/lib/api');
const session=require('../dist/lib/session');
const {work,navigate}=require('../dist/lib/page');
const buffer=s=>{const b=Buffer.from(s);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);};
test('UTF8 every byte boundary retains Chinese and emoji',()=>{
 const input=Buffer.from('中文🙂 café');
 for(let i=0;i<=input.length;i++){const d=new Utf8Decoder();const ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);assert.equal(d.decode(ab(input.subarray(0,i)))+d.decode(ab(input.subarray(i)),true),'中文🙂 café');}
});
test('UTF8 invalid and truncated input is replaced safely',()=>{
 assert.equal(new Utf8Decoder().decode(Uint8Array.from([0xed,0xa0,0x80]).buffer,true),'���');
 assert.equal(new Utf8Decoder().decode(Uint8Array.from([0xe4]).buffer,true),'�');
});
test('SSE split frames, CRLF, complete and ignored trailing events',()=>{
 const events=[];const p=new SseParser(e=>events.push(e));
 for(const char of ': ping\r\n\r\ndata: {"type":"delta","content":"你好"}\r\n\r\ndata: {"type":"complete"}\n\n')p.feed(char);
 p.feed('data: {"type":"delta","content":"late"}\n\n',true);
 assert.deepEqual(events,[{type:'delta',content:'你好'},{type:'complete'}]);
});
test('SSE rejects truncation, oversized, malformed and upstream errors',()=>{
 assert.throws(()=>new SseParser(()=>{}).feed('',true),/生成中断/);
 assert.throws(()=>new SseParser(()=>{}).feed('x'.repeat(1048577)),/响应过大/);
 assert.throws(()=>new SseParser(()=>{}).feed('data: nope\n\n'),/格式异常/);
 assert.throws(()=>new SseParser(()=>{}).feed('data: {"type":"delta","content":1}\n\n'),/内容无效/);
 assert.throws(()=>new SseParser(()=>{}).feed('data: {"type":"error","message":"暂不可用"}\n\n'),/暂不可用/);
});
test('Markdown removes fences and escapes provider HTML',()=>{
 assert.equal(stripFence('```markdown\n# 好\n```'),'# 好');
 const html=markdown('```markdown\n# 标题\n- **重点** <script>alert(1)</script>\n```');
 assert.match(html,/<h1>标题<\/h1>/);assert.match(html,/<strong>重点<\/strong>/);assert.ok(!html.includes('<script>'));assert.match(html,/&lt;script&gt;/);
});
test('PCM WAV valid mono16k header, bounds and exact bytes',()=>{
 const wav=pcmToWav(Uint8Array.from([1,2,3,4]).buffer),v=new DataView(wav);
 assert.equal(wav.byteLength,48);assert.equal(v.getUint32(24,true),16000);assert.equal(v.getUint16(22,true),1);assert.equal(v.getUint32(40,true),4);
 assert.deepEqual([...new Uint8Array(wav).slice(44)],[1,2,3,4]);
 for(const n of [0,3,3840002])assert.throws(()=>pcmToWav(new ArrayBuffer(n)));
});
test('request uses POST alias and bearer; sanitized validation',async()=>{
 requests=[];session.saveIdentity({access_token:'test-token'});
 const pending=api.request('/api/plans/PLN-2026-0001','PATCH',{status:'Paused'});
 assert.equal(requests[0].method,'POST');assert.equal(requests[0].header.Authorization,'Bearer test-token');
 requests[0].success({statusCode:200,data:{ok:true}});assert.deepEqual(await pending,{ok:true});
 const bad=api.request('/invalid');requests.at(-1).success({statusCode:422,data:{detail:[{input:'secret'}]}});
 await assert.rejects(bad,/输入信息不合法/);
});
test('401 clears identity and relaunches only existing session',async()=>{
 jumps=[];session.saveIdentity({access_token:'bad'});
 const pending=api.request('/api/me');requests.at(-1).success({statusCode:401,data:{detail:'登录已失效'}});await assert.rejects(pending,/登录已失效/);
 assert.equal(session.token(),'');assert.deepEqual(jumps,['/pages/auth/index']);
 jumps=[];const login=api.request('/api/auth/login','POST',{});requests.at(-1).success({statusCode:401,data:{detail:'邮箱或密码错误'}});await assert.rejects(login);assert.deepEqual(jumps,[]);
});
function streamHarness(){
 let task;wx.request=o=>{requests.push(o);task={onHeadersReceived(f){this.headers=f;},onChunkReceived(f){this.chunk=f;},abort(){this.aborted=true;}};return task;};
 const events=[];const stream=api.streamPost('/stream',{},e=>events.push(e));return {stream,events,task,options:requests.at(-1)};
}
test('chunked stream success and complete lifecycle',async()=>{
 const h=streamHarness();h.task.headers({statusCode:200});h.task.chunk({data:buffer('data: {"type":"delta","content":"你好"}\n\n')});
 h.task.chunk({data:buffer('data: {"type":"complete","result":{}}\n\n')});h.options.success({statusCode:200,data:new ArrayBuffer(0)});
 await h.stream.done;assert.equal(h.events[0].content,'你好');assert.equal(h.events.length,2);
});
test('chunked HTTP failure retains Chinese error detail',async()=>{
 const h=streamHarness();h.task.headers({statusCode:503});h.task.chunk({data:buffer('{"detail":"模型暂不可用"}')});h.options.success({statusCode:503,data:new ArrayBuffer(0)});
 await assert.rejects(h.stream.done,/模型暂不可用/);
});
test('cancel aborts and refuses late callbacks',async()=>{
 const h=streamHarness();h.stream.cancel();await assert.rejects(h.stream.done,/已停止/);assert.ok(h.task.aborted);
 h.task.chunk({data:buffer('data: {"type":"complete"}\n\n')});assert.deepEqual(h.events,[]);
});
test('truncated stream rejects, not false success',async()=>{
 const h=streamHarness();h.options.success({statusCode:200,data:buffer('data: {"type":"delta","content":"partial"}\n\n')});await assert.rejects(h.stream.done,/生成中断/);
});
test('work keeps detailed notice, recovers errors and blocks double submission',async()=>{
 const p={data:{busy:false,loading:false},setData(d){Object.assign(this.data,d);}};
 let release;const first=work(p,()=>new Promise(r=>{release=r;}));let called=false;await work(p,async()=>{called=true;});assert.equal(called,false);release();await first;
 await work(p,async()=>{p.setData({notice:'详细成功'});});assert.equal(p.data.notice,'详细成功');assert.equal(p.data.busy,false);
 await work(p,async()=>{throw new Error('服务暂不可用');});assert.equal(p.data.error,'服务暂不可用');assert.equal(p.data.busy,false);
});
test('线下附件按扩展名区分图片与 PDF，并限定白名单',()=>{
 const {attachmentKind,ATTACHMENT_EXTENSIONS}=require('../dist/lib/attachment');
 assert.equal(attachmentKind('/media/mistakes/abc.pdf'),'pdf');
 assert.equal(attachmentKind('http://127.0.0.1:8000/media/resources/a.PDF?x=1'),'pdf');
 assert.equal(attachmentKind('/media/mistakes/abc.png'),'image');
 assert.equal(attachmentKind('/media/mistakes/abc.webp'),'image');
 for(const name of ['错题.jpg','scan.JPEG','note.png','pic.webp','整理.pdf'])assert.ok(ATTACHMENT_EXTENSIONS.test(name),name);
 for(const name of ['notes.txt','report.docx','archive.zip','a.pdf.exe'])assert.ok(!ATTACHMENT_EXTENSIONS.test(name),name);
});
test('native navigation routes tab pages and ordinary pages correctly',()=>{
 jumps=[];switches=[];navigate('/pages/home/index');navigate('/pages/practice/index?skill=reading');assert.deepEqual(jumps,['/pages/home/index','/pages/practice/index?skill=reading']);
 switches=[];jumps=[];navigate('/pages/assistant/index');assert.deepEqual(switches,['/pages/assistant/index']);assert.deepEqual(jumps,['/pages/assistant/index']);
 const app=JSON.parse(fs.readFileSync(path.join(root,'dist/app.json')));
 const tabs=app.tabBar.list.map(item=>item.pagePath);
 assert.deepEqual(tabs,['pages/home/index','pages/plans/index','pages/assistant/index','pages/vocabulary/index','pages/profile/index']);
 assert.ok(tabs.length<=5);
});
test('all registered pages have real handlers, assets and native-only tags',()=>{
 const app=JSON.parse(fs.readFileSync(path.join(root,'dist/app.json')));assert.ok(app.pages.length>=13);
 for(const route of app.pages){
  delete require.cache[require.resolve('../dist/'+route+'.js')];require('../dist/'+route+'.js');
  assert.ok(page.data,route);JSON.parse(fs.readFileSync(path.join(root,'dist',route+'.json')));
  const wxml=fs.readFileSync(path.join(root,'dist',route+'.wxml'),'utf8');
  for(const match of wxml.matchAll(/bind(?::)?[a-z]+="([A-Za-z]+)"/g))assert.equal(typeof page[match[1]],'function',route+':'+match[1]);
  assert.ok(!/<(?:br|div|span|iframe|web-view)\b/.test(wxml),route+' has HTML or web-view');
 }
});
test('点词查义分词保留标点并可还原常见词形',()=>{
 const {tokenize,wordCandidates}=require('../dist/lib/words');
 const tokens=tokenize("Hello, world! It's finished.");
 assert.deepEqual(tokens.filter(t=>t.word).map(t=>t.text),['Hello','world',"It's",'finished']);
 assert.equal(tokens.map(t=>t.text).join(''),"Hello, world! It's finished.");
 assert.ok(wordCandidates('studies').includes('study'));
 assert.ok(wordCandidates('running').includes('run'));
 assert.ok(wordCandidates('walked').includes('walk'));
 assert.ok(wordCandidates("teacher's").includes('teacher'));
 assert.deepEqual(wordCandidates('a'),['a']);
});
test('计划任务状态文案区分达标、未达标与跳过',()=>{
 const {activityStatus}=require('../dist/pages/plans/index');
 assert.equal(activityStatus({done:true,achieved:true,status:'completed'}),'已达标');
 assert.equal(activityStatus({done:true,achieved:false,status:'completed'}),'已完成·未达标');
 assert.equal(activityStatus({done:false,status:'pending'}),'待完成');
 assert.equal(activityStatus({done:false,status:'in_progress'}),'进行中');
 assert.equal(activityStatus({done:false,status:'skipped'}),'已跳过');
});

test('plan validation enforces examination scale and scheduling bounds',()=>{
 const {validatePlan}=require('../dist/pages/plans/index');
 const valid={exam:'IELTS',startLevel:'初级',targetScore:6.5,weeks:8,dailyMinutes:30};validatePlan(valid);
 for(const patch of [{targetScore:9.5},{targetScore:6.1},{weeks:0},{dailyMinutes:14},{startLevel:' '}])assert.throws(()=>validatePlan({...valid,...patch}));
 validatePlan({...valid,exam:'CET6',targetScore:550});
});

test('microphone permission follows disclosure and denied permission never starts recorder',async()=>{
 const originals={showModal:wx.showModal,authorize:wx.authorize,getRecorderManager:wx.getRecorderManager};
 let starts=0,authorizations=0;
 wx.showModal=o=>o.success({confirm:true});
 wx.getRecorderManager=()=>({onStart(){},onError(){},onStop(){},start(){starts++;},stop(){}});
 delete require.cache[require.resolve('../dist/pages/speaking/index')];require('../dist/pages/speaking/index');
 const speaking=page;speaking.setData=patch=>Object.assign(speaking.data,patch);speaking.visible=true;speaking.data={...speaking.data,session:{session_no:'SPK-2026-0001'},recording:false,generating:false,busy:false,transcribing:false};
 wx.authorize=o=>{authorizations++;o.success({});};await speaking.record();assert.equal(authorizations,1);assert.equal(starts,1);
 speaking.cleanup();speaking.visible=true;speaking.recorder=null;starts=0;
 wx.authorize=o=>{authorizations++;o.fail({errMsg:'auth deny'});};await speaking.record();assert.equal(authorizations,2);assert.equal(starts,0);assert.match(speaking.data.error,/未获麦克风权限/);
 wx.showModal=originals.showModal;wx.authorize=originals.authorize;wx.getRecorderManager=originals.getRecorderManager;
});
