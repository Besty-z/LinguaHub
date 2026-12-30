import {request} from '../../lib/api';
import {lbl,exams} from '../../lib/labels';
import {Event,initial,enter,work,id,textValue,confirm,prompt,navigate} from '../../lib/page';
import {pcmToWav,readFile,removeFile,transcribe} from '../../lib/audio';
interface Plan {planNo:string;exam:string;startLevel:string;targetScore:number;weeks:number;dailyMinutes:number;status:string;examLabel?:string;statusLabel?:string}
interface Activity {id:string;title:string;done:boolean;status?:string;skill:string;scheduledDate?:string|null;skillLabel?:string;statusLabel?:string;focus?:string;detail?:string;minutes?:number;completion?:string;reason?:string;skipReason?:string|null;achieved?:boolean;questionNo?:string|null}
interface DayGroup {key:string;label:string;items:Activity[]}
const activitySkills=['listening','speaking','reading','writing','vocabulary'];
const activityLabels=['精听','口语','阅读','写作','词汇'];
const activityLabel=(skill:string)=>activityLabels[activitySkills.indexOf(skill.toLowerCase())]||'学习';
export const activityStatus=(item:Pick<Activity,'status'|'done'|'achieved'>):string=>{
  if(item.status==='skipped')return '已跳过';
  if(item.done)return item.achieved===false?'已完成·未达标':'已达标';
  if(item.status==='in_progress')return '进行中';
  return '待完成';
};
export function validatePlan(p:{exam:string;startLevel:string;targetScore:number;weeks:number;dailyMinutes:number}):void {
  if(!p.startLevel.trim())throw new Error('请填写英语起点');
  if(!Number.isFinite(p.targetScore)||p.targetScore<=0||p.targetScore>(p.exam==='IELTS'?9:710)||p.targetScore<(p.exam==='IELTS'?0:220)||!Number.isInteger(p.targetScore*(p.exam==='IELTS'?2:1)))throw new Error('目标分数不符合所选考试量尺');
  if(!Number.isInteger(p.weeks)||p.weeks<1||p.weeks>52)throw new Error('备考周期需为 1–52 周');
  if(!Number.isInteger(p.dailyMinutes)||p.dailyMinutes<15||p.dailyMinutes>600)throw new Error('每日学习时间需为 15–600 分钟');
}
const decorate=(items:Activity[])=>items.map(item=>Object.assign({},item,{skillLabel:activityLabel(item.skill),statusLabel:activityStatus(item)}));
const dayLabel=(iso:string):string=>{
  const now=new Date();const day=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const target=new Date(`${iso}T00:00:00`);const diff=Math.round((target.getTime()-day.getTime())/86400000);
  if(diff===0)return '今天';if(diff===1)return '明天';if(diff===-1)return '昨天';
  return `${target.getMonth()+1} 月 ${target.getDate()} 日`;
};
const groupDays=(items:Activity[]):DayGroup[]=>{
  const map=new Map<string,Activity[]>();
  items.forEach(item=>{const key=item.scheduledDate||'';const list=map.get(key)||[];list.push(item);map.set(key,list);});
  const keys=Array.from(map.keys()).filter(key=>key).sort();
  if(map.has(''))keys.push('');
  return keys.map(key=>({key:key||'unscheduled',label:key?dayLabel(key):'未排期',items:map.get(key)||[]}));
};
Page({
 data:Object.assign({},initial,{plans:[] as Plan[],selected:null as Plan|null,activities:[] as Activity[],days:[] as DayGroup[],editing:false,startLevel:'',targetScore:'550',weeks:'8',dailyMinutes:'30',activityLabels,title:'',skillIndex:2,activityDate:'',composing:false,editingActivity:null as Activity|null,recording:false,transcribing:false}),
 visible:false,recordIntent:false,recorder:null as WechatMiniprogram.RecorderManager|null,
 onShow(){this.visible=true;if(enter(this))void this.load();},onHide(){this.stopRecord();},onPullDownRefresh(){void this.load();},
 load(){return work(this,async()=>{const plans=await request<Plan[]>('/api/plans');this.setData({plans:plans.map(p=>Object.assign({},p,{examLabel:lbl(p.exam),statusLabel:lbl(p.status)}))});},true);},
 field(e:Event){const field=e.currentTarget.dataset.field;if(['startLevel','targetScore','weeks','dailyMinutes'].includes(field))this.setData({[field]:textValue(e)});},
 exam(e:Event){const index=Number(e.detail.value);this.setData({examIndex:index,targetScore:index===2?'6.5':'550'});},
 create(){this.setData({selected:null,activities:[],editing:true,startLevel:'',targetScore:'550',weeks:'8',dailyMinutes:'30',examIndex:1,error:''});},
 select(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{const plan=this.data.plans.find((p:Plan)=>p.planNo===e.currentTarget.dataset.no);if(!plan)return;const items=await request<Activity[]>(`/api/plans/${id(plan.planNo)}/activities`);this.setData({selected:plan,editing:false,composing:false,editingActivity:null});this.apply(items);});},
 edit(){const p=this.data.selected;if(p)this.setData({editing:true,examIndex:exams.indexOf(p.exam),startLevel:p.startLevel,targetScore:String(p.targetScore),weeks:String(p.weeks),dailyMinutes:String(p.dailyMinutes)});},
 save(){return work(this,async()=>{
   const payload={exam:exams[this.data.examIndex],startLevel:this.data.startLevel.trim(),targetScore:Number(this.data.targetScore),weeks:Number(this.data.weeks),dailyMinutes:Number(this.data.dailyMinutes)};validatePlan(payload);
   if(this.data.selected && !await confirm('确认修改计划','修改周期、考试方向或学习时长可能重建活动安排。'))return;
   const no=this.data.selected?.planNo;
   const plan=await request<Plan>(no?`/api/plans/${id(no)}`:'/api/plans',no?'PATCH':'POST',payload);
   const items=await request<Activity[]>(`/api/plans/${id(plan.planNo)}/activities`);
   this.setData({editing:false,selected:Object.assign({},plan,{examLabel:lbl(plan.exam),statusLabel:lbl(plan.status)}),notice:'计划已保存',plans:(await request<Plan[]>('/api/plans')).map(p=>Object.assign({},p,{examLabel:lbl(p.exam),statusLabel:lbl(p.status)}))});
   this.apply(items);
 });},
 apply(items:Activity[]){const activities=decorate(items);this.setData({activities,days:groupDays(activities)});},
 refreshActivities(planNo:string){return request<Activity[]>(`/api/plans/${id(planNo)}/activities`).then(items=>this.apply(items));},
 compose(){this.setData({composing:true,editingActivity:null,title:'',skillIndex:2,activityDate:'',error:''});},
 editActivity(e:WechatMiniprogram.BaseEvent){const item=this.data.activities.find((a:Activity)=>a.id===e.currentTarget.dataset.no);if(!item)return;const skillIndex=activitySkills.indexOf(item.skill.toLowerCase());this.setData({composing:true,editingActivity:item,title:item.title,skillIndex:skillIndex<0?2:skillIndex,activityDate:item.scheduledDate||'',error:''});},
 cancelCompose(){this.stopRecord();this.setData({composing:false,editingActivity:null,title:'',activityDate:''});},
 activityTitle(e:Event){this.setData({title:textValue(e)});},
 activitySkill(e:Event){this.setData({skillIndex:Number(e.detail.value)});},
 activityDate(e:Event){this.setData({activityDate:String(e.detail.value)});},
 clearDate(){this.setData({activityDate:''});},
 saveActivity(){return work(this,async()=>{
   const planNo=this.data.selected?.planNo;const title=this.data.title.trim();
   if(!planNo)return;if(!title)throw new Error('请填写学习内容，或点「语音输入」说出内容');
   const skill=activitySkills[this.data.skillIndex].toUpperCase();
   const date=this.data.activityDate||undefined;
   if(this.data.editingActivity){await request(`/api/plans/${id(planNo)}/activities/${id(this.data.editingActivity.id)}`,'PATCH',{title,skill,scheduledDate:date});}
   else{await request(`/api/plans/${id(planNo)}/activities`,'POST',{title,skill,scheduledDate:date,sortOrder:this.data.activities.length});}
   this.setData({composing:false,editingActivity:null,title:'',activityDate:'',notice:this.data.editingActivity?'学习内容已更新':'学习内容已添加'});
   await this.refreshActivities(planNo);
 });},
 deleteActivity(e:WechatMiniprogram.BaseEvent){const planNo=this.data.selected?.planNo;const item=this.data.activities.find((a:Activity)=>a.id===e.currentTarget.dataset.no);if(!planNo||!item)return;return work(this,async()=>{if(!await confirm('删除这条学习内容',`确认删除「${item.title}」？其他安排和学习记录不受影响。`))return;await request(`/api/plans/${id(planNo)}/activities/${id(item.id)}`,'DELETE');this.setData({notice:'已删除这条学习内容'});await this.refreshActivities(planNo);});},
 async recordTitle(){
   if(this.data.recording){this.recordIntent=false;this.recorder?.stop();return;}
   if(this.data.transcribing||this.data.busy)return;
   try{await new Promise<void>((resolve,reject)=>wx.authorize({scope:'scope.record',success:()=>resolve(),fail:()=>reject(new Error('未获麦克风权限，请在微信设置中开启或改用文字输入'))}));}
   catch(error){this.setData({error:(error as Error).message});return;}
   if(!this.recorder){
     const recorder=wx.getRecorderManager();this.recorder=recorder;
     recorder.onStart(()=>{this.setData({recording:this.recordIntent});if(!this.recordIntent)recorder.stop();});
     recorder.onError(()=>{this.recordIntent=false;this.setData({recording:false,error:'录音失败或未获麦克风权限，请改用文字输入'});});
     recorder.onStop(async result=>{
       if(!this.recordIntent){removeFile(result.tempFilePath);return;}
       this.recordIntent=false;this.setData({recording:false,transcribing:true,error:''});
       try{const pcm=await readFile(result.tempFilePath);const text=await transcribe(pcmToWav(pcm));this.setData({title:text.slice(0,120),notice:'语音已转写，请核对文字后保存'});}
       catch(error){this.setData({error:(error as Error).message});}
       finally{removeFile(result.tempFilePath);this.setData({transcribing:false});}
     });
   }
   this.recordIntent=true;
   this.recorder.start({format:'PCM',sampleRate:16000,numberOfChannels:1,duration:60000});
 },
 stopRecord(){this.recordIntent=false;if(this.data.recording)this.recorder?.stop();this.setData({recording:false});},
 complete(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{const p=this.data.selected;if(!p)return;await request(`/api/plans/${id(p.planNo)}/activities/${id(e.currentTarget.dataset.no)}`,'PATCH',{status:'completed'});this.setData({notice:'活动已完成，今日学习已记录'});await this.refreshActivities(p.planNo);});},
 async skip(e:WechatMiniprogram.BaseEvent){
   const planNo=this.data.selected?.planNo;const no=String(e.currentTarget.dataset.no||'');if(!planNo||!no)return;
   const reason=await prompt('跳过这条学习内容','写一句原因，方便以后回看','今天时间不够');
   if(reason===null)return;
   return work(this,async()=>{await request(`/api/plans/${id(planNo)}/activities/${id(no)}`,'PATCH',{status:'skipped',reason:reason.trim()||'未填写原因'});this.setData({notice:'已跳过，不影响其他安排'});await this.refreshActivities(planNo);});
 },
 postpone(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{const planNo=this.data.selected?.planNo;const no=String(e.currentTarget.dataset.no||'');if(!planNo||!no)return;const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);const iso=`${tomorrow.getFullYear()}-${String(tomorrow.getMonth()+1).padStart(2,'0')}-${String(tomorrow.getDate()).padStart(2,'0')}`;await request(`/api/plans/${id(planNo)}/activities/${id(no)}`,'PATCH',{scheduledDate:iso});this.setData({notice:`已顺延到明天（${iso}）`});await this.refreshActivities(planNo);});},
 async trim(){
   const planNo=this.data.selected?.planNo;if(!planNo)return;
   const minutes=await prompt('今天只有几分钟？','输入今天可用的分钟数，其余顺延','10');
   if(minutes===null)return;
   const value=Number(minutes.trim()||'10');
   return work(this,async()=>{if(!Number.isInteger(value)||value<5||value>600)throw new Error('请输入 5–600 分钟');const summary=await request<{kept:number;postponed:number;skipped:number}>(`/api/plans/${id(planNo)}/trim-today`,'POST',{minutes:value});this.setData({notice:`已保留 ${summary.kept} 项，顺延 ${summary.postponed} 项${summary.skipped?`，跳过 ${summary.skipped} 项`:''}`});await this.refreshActivities(planNo);});
 },
 learn(e:WechatMiniprogram.BaseEvent){const skill=String(e.currentTarget.dataset.skill).toLowerCase();const exam=this.data.selected?.exam||exams[this.data.examIndex];const question=e.currentTarget.dataset.question?String(e.currentTarget.dataset.question):'';navigate(skill==='vocabulary'?'/pages/vocabulary/index':skill==='speaking'?'/pages/speaking/index':`/pages/practice/index?skill=${id(skill)}&exam=${id(exam)}${question?`&no=${id(question)}`:''}`);},
 close(){this.stopRecord();this.setData({selected:null,editing:false,composing:false,editingActivity:null,activities:[]});},
 deletePlan(){return work(this,async()=>{const plan=this.data.selected;if(!plan)return;if(!await confirm('删除学习计划','计划及其排期会一并删除，学习记录保留。'))return;await request(`/api/plans/${id(plan.planNo)}`,'DELETE');const plans=await request<Plan[]>('/api/plans');this.setData({selected:null,editing:false,composing:false,editingActivity:null,activities:[],days:[],plans:plans.map(p=>Object.assign({},p,{examLabel:lbl(p.exam),statusLabel:lbl(p.status)})),notice:'学习计划已删除'});});},
});
