import {request} from '../../lib/api';
import {initial,enter,work,id,Event,textValue} from '../../lib/page';
import {Dashboard,Run,Scene,Metric} from './types';

export const dateLabel=(value?:string|null):string=>value?value.replace('T',' ').slice(0,16)+'（UTC）':'';
export const metricLabel=(value:number|null):string=>value===null?'暂无样本':`${value}%`;
export const filterScenes=(scenes:Scene[],audience:string,level:string):Scene[]=>scenes.filter(s=>s.audience===audience&&s.level===level);
const metricView=(title:string,m:Metric)=>({...m,title,accuracyLabel:metricLabel(m.accuracy),participationLabel:metricLabel(m.participation),overallLabel:metricLabel(m.overall)});

Page({
  data:{...initial,scenes:[] as Scene[],visibleScenes:[] as Scene[],audience:'adult',level:'starter',
    audiences:[{key:'children',label:'童趣探索'},{key:'campus',label:'校园日常'},{key:'adult',label:'生活职场'}],
    levels:[{key:'starter',label:'轻松入门'},{key:'stretch',label:'进阶表达'}],
    run:null as Run|null,preview:false,answer:'',selected:[] as number[],selectedTokens:[] as {index:number;token:string}[],
    tokens:[] as {index:number;token:string;selected:boolean}[],feedback:null as {correct:boolean;expected:string;run:Run}|null,
    recent:[] as Record<string,unknown>[],metrics:[] as Record<string,unknown>[],reviewWindow:'',denominatorLabel:''},
  onShow(){if(enter(this))void this.load();},
  onPullDownRefresh(){if(this.data.run)void this.resumeNo(this.data.run.run_no);else void this.load();},
  async refresh(){
    const [scenes,dashboard]=await Promise.all([request<Scene[]>('/api/journey/scenes'),request<Dashboard>('/api/journey/dashboard')]);
    this.setData({scenes,visibleScenes:filterScenes(scenes,this.data.audience,this.data.level),
      recent:dashboard.recent.map(r=>({...r,windowLabel:r.opens_at?`${dateLabel(r.opens_at)} — ${dateLabel(r.closes_at)}`:''})),
      metrics:[metricView('独立回忆',dashboard.recall),metricView('情境运用',dashboard.transfer)],denominatorLabel:dashboard.denominator_label});
  },
  load(){return work(this,()=>this.refresh(),true);},
  audience(e:WechatMiniprogram.BaseEvent){const audience=String(e.currentTarget.dataset.key);this.setData({audience,visibleScenes:filterScenes(this.data.scenes,audience,this.data.level)});},
  level(e:WechatMiniprogram.BaseEvent){const level=String(e.currentTarget.dataset.key);this.setData({level,visibleScenes:filterScenes(this.data.scenes,this.data.audience,level)});},
  receive(run:Run){this.setData({run,preview:run.preview.length>0,answer:'',selected:[],selectedTokens:[],feedback:null,
    tokens:(run.question?.tokens||[]).map((token,index)=>({token,index,selected:false})),
    reviewWindow:run.review_opens_at?`${dateLabel(run.review_opens_at)} — ${dateLabel(run.review_closes_at)}`:''});wx.pageScrollTo({scrollTop:0,duration:0});},
  start(e:WechatMiniprogram.BaseEvent){return work(this,async()=>this.receive(await request<Run>('/api/journey/runs','POST',{scene_no:e.currentTarget.dataset.no})));},
  resumeNo(no:string){return work(this,async()=>this.receive(await request<Run>(`/api/journey/runs/${id(no)}`)));},
  resume(e:WechatMiniprogram.BaseEvent){return this.resumeNo(String(e.currentTarget.dataset.no));},
  review(e:WechatMiniprogram.BaseEvent){return work(this,async()=>this.receive(await request<Run>(`/api/journey/runs/${id(String(e.currentTarget.dataset.no))}/review`,'POST')));},
  begin(){this.setData({preview:false});},
  choose(e:WechatMiniprogram.BaseEvent){if(!this.data.busy)this.setData({answer:String(e.currentTarget.dataset.value)});},
  input(e:Event){this.setData({answer:textValue(e)});},
  token(e:WechatMiniprogram.BaseEvent){
    if(this.data.busy)return;
    const index=Number(e.currentTarget.dataset.index),tokens:string[]=this.data.run?.question?.tokens||[];
    if(index<0||index>=tokens.length)return;
    const current:number[]=this.data.selected;
    const selected:number[]=current.includes(index)?current.filter(i=>i!==index):[...current,index];
    this.setData({selected,selectedTokens:selected.map(i=>({index:i,token:tokens[i]})),answer:selected.map(i=>tokens[i]).join(' '),tokens:tokens.map((token,i)=>({token,index:i,selected:selected.includes(i)}))});
  },
  submit(){return work(this,async()=>{
    const run=this.data.run,q=run?.question;
    if(!run||!q||!this.data.answer.trim()||this.data.feedback)return;
    const feedback=await request<{correct:boolean;expected:string;run:Run}>(`/api/journey/runs/${id(run.run_no)}/answers`,'POST',{index:q.index,answer:this.data.answer.trim()});
    this.setData({feedback});
  });},
  next(){if(this.data.feedback)this.receive(this.data.feedback.run);},
  back(){return work(this,async()=>{await this.refresh();this.setData({run:null,feedback:null});});},
  retry(){return this.data.run?this.resumeNo(this.data.run.run_no):this.load();},
});
