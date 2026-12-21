import {request} from '../../lib/api';
import {exams,lbl} from '../../lib/labels';
import {Event,initial,enter,work,navigate} from '../../lib/page';
interface Progress{notice:string;pre:{total_score:number;max_total:number}|null;post:{total_score:number;max_total:number}|null;delta:{comparable:boolean;total_delta?:number;skills?:Record<string,{pre:number;post:number;delta:number}>};pending_skills:string[]}
Page({
 data:{...initial,progress:null as Progress|null,rows:[] as {label:string;pre:number;post:number;delta:number}[],pendingLabel:''},
 onShow(){if(enter(this))void this.load();},onPullDownRefresh(){void this.load();},
 load(){return work(this,async()=>{const progress=await request<Progress>(`/api/progress?exam_track=${exams[this.data.examIndex]}`);this.setData({progress,rows:Object.entries(progress.delta.skills||{}).map(([key,value])=>({label:lbl(key),...value})),pendingLabel:progress.pending_skills.map(lbl).join('、')});},true);},
 exam(e:Event){this.setData({examIndex:Number(e.detail.value)});void this.load();},assessment(){navigate('/pages/assessment/index');},
});
