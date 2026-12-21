import {request,mediaUrl} from '../../lib/api';
import {exams,lbl} from '../../lib/labels';
import {Question} from '../../types';
import {Event,initial,enter,work,id,textValue,confirm} from '../../lib/page';
interface Blueprint{blueprint_no:string;title:string;question_count:number;duration_minutes:number}
interface Form{blueprint:Blueprint;questions:Question[];notice:string;phase:string;form_no:string;latest_attempt:Result|null}
interface Result{test_attempt_no:string;total_score:number;max_total:number;skills:{skill_type:string;score:number;max_score:number;label?:string}[];pending_skills:string[];answers?:{question_no:string;prompt:string;answer:string;answer_key:string|null;is_correct:boolean|null;explanation:string|null}[]}
Page({
 data:{...initial,blueprints:[] as Blueprint[],form:null as Form|null,answers:{} as Record<string,string>,result:null as (Result&{pendingLabel:string})|null},
 audio:null as WechatMiniprogram.InnerAudioContext|null,
 onShow(){if(enter(this))void this.load();},onPullDownRefresh(){void this.load();},onHide(){this.audio?.destroy();this.audio=null;},onUnload(){this.audio?.destroy();this.audio=null;},
 load(){return work(this,async()=>{this.setData({blueprints:await request<Blueprint[]>(`/api/assessment-blueprints?exam_track=${exams[this.data.examIndex]}`)});},true);},
 exam(e:Event){this.setData({examIndex:Number(e.detail.value),form:null,result:null,answers:{}});void this.load();},
 start(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{const {no,phase}=e.currentTarget.dataset;const form=await request<Form>(`/api/assessments/${id(no)}/${id(phase)}`);this.setData({form,answers:{},result:null});});},
 answer(e:Event){const no=e.currentTarget.dataset.no;this.setData({answers:{...this.data.answers,[no]:textValue(e)}});},
 choose(e:WechatMiniprogram.BaseEvent){const {no,key}=e.currentTarget.dataset;this.setData({answers:{...this.data.answers,[no]:key}});},
 submit(){return work(this,async()=>{const form=this.data.form as Form|null;if(!form)return;const missing=form.questions.filter(q=>!this.data.answers[q.question_no]?.trim()).length;if(!await confirm('提交测评',missing?`还有 ${missing} 题未作答，仍然提交？`:'提交后可查看逐题结果，确认提交？'))return;
   const result=await request<Result>(`/api/assessments/${id(form.blueprint.blueprint_no)}/${id(form.phase)}/attempts`,'POST',{answers:form.questions.map(q=>({question_no:q.question_no,answer:this.data.answers[q.question_no]||''}))});
   this.showResult(result);
 });},
 showResult(result:Result){this.audio?.stop();this.setData({result:{...result,skills:result.skills.map(s=>({...s,label:lbl(s.skill_type)})),pendingLabel:result.pending_skills.map(lbl).join('、')}});},
 latest(){return work(this,async()=>{const no=this.data.form?.latest_attempt?.test_attempt_no;if(no)this.showResult(await request<Result>(`/api/assessments/attempts/${id(no)}`));});},
 play(e:WechatMiniprogram.BaseEvent){const q=(this.data.form as Form|null)?.questions.find(q=>q.question_no===e.currentTarget.dataset.no);if(!q?.audio_url)return;if(!this.audio){this.audio=wx.createInnerAudioContext();this.audio.onError(()=>this.setData({error:'测评音频播放失败，请检查网络'}));}this.audio.src=mediaUrl(q.audio_url);this.audio.play();},
 close(){this.audio?.stop();this.setData({form:null,result:null,answers:{}});},
});
