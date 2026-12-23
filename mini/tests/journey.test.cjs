const {test}=require('node:test');
const assert=require('node:assert/strict');
let page,requests=[];
global.Page=p=>{page=p;};
global.wx={getStorageSync:()=>'',stopPullDownRefresh(){},pageScrollTo(){},request:o=>{requests.push(o);return {};}};
const {filterScenes,metricLabel,dateLabel}=require('../dist/pages/journey/index');
const instance=()=>{const p={...page,data:JSON.parse(JSON.stringify(page.data)),setData(values){Object.assign(this.data,values);}};return p;};
test('主题难度过滤、零样本与UTC窗口明确',()=>{
 const scenes=[{audience:'adult',level:'starter'},{audience:'children',level:'stretch'}];
 assert.equal(filterScenes(scenes,'adult','starter').length,1);
 assert.equal(filterScenes(scenes,'campus','starter').length,0);
 assert.equal(metricLabel(null),'暂无样本');assert.equal(metricLabel(0),'0%');
 assert.match(dateLabel('2026-12-22T12:00:00Z'),/UTC/);
});
test('组句重复词块按索引管理、可撤销、进度恢复清空旧输入',()=>{
 const p=instance();p.receive({preview:[],question:{tokens:['a','a','book']}});
 const tap=i=>p.token({currentTarget:{dataset:{index:i}}});
 tap(0);tap(1);tap(2);assert.equal(p.data.answer,'a a book');
 tap(1);assert.equal(p.data.answer,'a book');assert.equal(p.data.tokens[0].selected,true);
 p.data.busy=true;tap(0);assert.equal(p.data.answer,'a book');
 p.receive({preview:[],question:{phase:'recall'}});assert.equal(p.data.answer,'');assert.deepEqual(p.data.tokens,[]);
});
test('提交锁防双击、网络失败保留输入、成功显式反馈后推进',async()=>{
 const p=instance();p.receive({run_no:'JRN-2026-0001',preview:[],question:{index:0,phase:'recall'}});p.data.answer='coffee';
 requests=[];const first=p.submit();const duplicate=p.submit();assert.equal(requests.length,1);
 requests[0].fail();await Promise.all([first,duplicate]);assert.equal(p.data.answer,'coffee');assert.equal(p.data.busy,false);assert.match(p.data.error,/无法连接/);
 const second=p.submit();const next={run_no:'JRN-2026-0001',preview:[],question:{index:1,phase:'recall'}};
 requests[1].success({statusCode:200,data:{correct:true,expected:'coffee',run:next}});await second;
 assert.equal(p.data.run.question.index,0);assert.equal(p.data.feedback.correct,true);
 p.next();assert.equal(p.data.run.question.index,1);assert.equal(p.data.answer,'');assert.equal(p.data.feedback,null);
});
test('AI旅伴可切换并按阶段给出安全提示',()=>{
 const p=instance();assert.equal(p.data.companions.length,3);
 p.companion({currentTarget:{dataset:{index:1}}});assert.equal(p.data.activeCompanion.name,'知知');
 p.receive({preview:[{key:'coffee'}],question:{phase:'match'}});p.coachTap();assert.match(p.data.coachMessage,/先读懂意思和例句/);
 p.setData({preview:false,run:{question:{phase:'recall'}},feedback:null});p.coachTap();assert.match(p.data.coachMessage,/独立想一想/);
});
