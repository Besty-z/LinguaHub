import {request} from '../../lib/api';
import {lbl,exams} from '../../lib/labels';
import {Event,initial,enter,work,id,textValue,confirm,navigate} from '../../lib/page';
interface Plan {planNo:string;exam:string;startLevel:string;targetScore:number;weeks:number;dailyMinutes:number;status:string;examLabel?:string;statusLabel?:string}
interface Activity {id:string;title:string;done:boolean;skill:string}
export function validatePlan(p:{exam:string;startLevel:string;targetScore:number;weeks:number;dailyMinutes:number}):void {
  if(!p.startLevel.trim())throw new Error('请填写英语起点');
  if(!Number.isFinite(p.targetScore)||p.targetScore<=0||p.targetScore>(p.exam==='IELTS'?9:710)||p.targetScore<(p.exam==='IELTS'?0:220)||!Number.isInteger(p.targetScore*(p.exam==='IELTS'?2:1)))throw new Error('目标分数不符合所选考试量尺');
  if(!Number.isInteger(p.weeks)||p.weeks<1||p.weeks>52)throw new Error('备考周期需为 1–52 周');
  if(!Number.isInteger(p.dailyMinutes)||p.dailyMinutes<15||p.dailyMinutes>600)throw new Error('每日学习时间需为 15–600 分钟');
}
Page({
 data:{...initial,plans:[] as Plan[],selected:null as Plan|null,activities:[] as Activity[],editing:false,startLevel:'',targetScore:'550',weeks:'8',dailyMinutes:'30'},
 onShow(){if(enter(this))void this.load();},onPullDownRefresh(){void this.load();},
 load(){return work(this,async()=>{const plans=await request<Plan[]>('/api/plans');this.setData({plans:plans.map(p=>({...p,examLabel:lbl(p.exam),statusLabel:lbl(p.status)}))});},true);},
 field(e:Event){const field=e.currentTarget.dataset.field;if(['startLevel','targetScore','weeks','dailyMinutes'].includes(field))this.setData({[field]:textValue(e)});},
 exam(e:Event){const index=Number(e.detail.value);this.setData({examIndex:index,targetScore:index===2?'6.5':'550'});},
 create(){this.setData({selected:null,activities:[],editing:true,startLevel:'',targetScore:'550',weeks:'8',dailyMinutes:'30',examIndex:1,error:''});},
 select(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{const plan=this.data.plans.find((p:Plan)=>p.planNo===e.currentTarget.dataset.no);if(!plan)return;this.setData({selected:plan,editing:false,activities:await request<Activity[]>(`/api/plans/${id(plan.planNo)}/activities`)});});},
 edit(){const p=this.data.selected;if(p)this.setData({editing:true,examIndex:exams.indexOf(p.exam),startLevel:p.startLevel,targetScore:String(p.targetScore),weeks:String(p.weeks),dailyMinutes:String(p.dailyMinutes)});},
 save(){return work(this,async()=>{
   const payload={exam:exams[this.data.examIndex],startLevel:this.data.startLevel.trim(),targetScore:Number(this.data.targetScore),weeks:Number(this.data.weeks),dailyMinutes:Number(this.data.dailyMinutes)};validatePlan(payload);
   if(this.data.selected && !await confirm('确认修改计划','修改周期、考试方向或学习时长可能重建活动安排。'))return;
   const no=this.data.selected?.planNo;
   const plan=await request<Plan>(no?`/api/plans/${id(no)}`:'/api/plans',no?'PATCH':'POST',payload);
   this.setData({editing:false,selected:{...plan,examLabel:lbl(plan.exam),statusLabel:lbl(plan.status)},notice:'计划已保存',plans:(await request<Plan[]>('/api/plans')).map(p=>({...p,examLabel:lbl(p.exam),statusLabel:lbl(p.status)})),activities:await request<Activity[]>(`/api/plans/${id(plan.planNo)}/activities`)});
 });},
 complete(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{const p=this.data.selected;if(!p)return;await request(`/api/plans/${id(p.planNo)}/activities/${id(e.currentTarget.dataset.no)}`,'PATCH',{status:'completed'});this.setData({activities:await request<Activity[]>(`/api/plans/${id(p.planNo)}/activities`),notice:'活动已完成，今日学习已记录'});});},
 learn(e:WechatMiniprogram.BaseEvent){const skill=String(e.currentTarget.dataset.skill).toLowerCase();const exam=this.data.selected?.exam||exams[this.data.examIndex];navigate(skill==='vocabulary'?'/pages/vocabulary/index':`/pages/practice/index?skill=${id(skill)}&exam=${id(exam)}`);},
 close(){this.setData({selected:null,editing:false,activities:[]});},
});
