import {request} from '../../lib/api';
import {lbl} from '../../lib/labels';
import {Question} from '../../types';
import {Event,initial,enter,work,id,textValue} from '../../lib/page';
interface Mistake{mistake_no:string;status:string;wrong_count:number;question:Question&{answer_key:string;explanation:string};statusLabel?:string}
Page({
 data:{...initial,items:[] as Mistake[],selected:null as Mistake|null,answer:'',result:''},
 onShow(){if(enter(this))void this.load();},onPullDownRefresh(){void this.load();},
 async fetchItems(){this.setData({items:(await request<Mistake[]>('/api/mistakes')).map(m=>({...m,statusLabel:lbl(m.status)}))});},
 load(){return work(this,async()=>this.fetchItems(),true);},
 select(e:WechatMiniprogram.BaseEvent){this.setData({selected:this.data.items.find((m:Mistake)=>m.mistake_no===e.currentTarget.dataset.no)||null,answer:'',result:''});},
 answer(e:Event){this.setData({answer:textValue(e)});},choose(e:WechatMiniprogram.BaseEvent){this.setData({answer:e.currentTarget.dataset.key});},
 retryAnswer(){return work(this,async()=>{const m=this.data.selected;if(!m||!this.data.answer.trim())throw new Error('请先作答');const result=await request<{message:string;answer_key:string;explanation:string}>(`/api/mistakes/${id(m.mistake_no)}/retry`,'POST',{answer:this.data.answer});this.setData({result:[result.message,'参考答案：'+result.answer_key,result.explanation].join('\n')});await this.fetchItems();});},
 status(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{await request(`/api/mistakes/${id(e.currentTarget.dataset.no)}`,'PATCH',{status:e.currentTarget.dataset.status});await this.fetchItems();this.setData({selected:null,notice:'错题状态已更新'});});},
 close(){this.setData({selected:null});},
});
