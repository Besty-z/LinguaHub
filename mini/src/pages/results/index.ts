import {request} from '../../lib/api';
import {exams,lbl} from '../../lib/labels';
import {Event,initial,enter,work,id,textValue,confirm} from '../../lib/page';
interface Result{result_no:string;exam_track:string;exam_date:string;total_score:number;note:string|null;examLabel?:string}
Page({
 data:{...initial,items:[] as Result[],date:'',score:'',note:''},
 onShow(){if(enter(this))void this.load();},onPullDownRefresh(){void this.load();},
 async fetchItems(){this.setData({items:(await request<Result[]>('/api/exam-results')).map(r=>({...r,examLabel:lbl(r.exam_track)}))});},load(){return work(this,async()=>this.fetchItems(),true);},
 exam(e:Event){this.setData({examIndex:Number(e.detail.value)});},date(e:Event){this.setData({date:textValue(e)});},score(e:Event){this.setData({score:textValue(e)});},note(e:Event){this.setData({note:textValue(e)});},
 save(){return work(this,async()=>{if(!this.data.date||!this.data.score.trim())throw new Error('请填写考试日期和成绩');await request('/api/exam-results','POST',{exam_track:exams[this.data.examIndex],exam_date:this.data.date,total_score:Number(this.data.score),note:this.data.note.trim()||null});this.setData({score:'',note:'',notice:'考试成绩已保存'});await this.fetchItems();});},
 remove(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{if(!await confirm('删除这条成绩','仅删除所选外部成绩记录，不影响软件内测评。'))return;await request(`/api/exam-results/${id(e.currentTarget.dataset.no)}`,'DELETE');await this.fetchItems();});},
});
