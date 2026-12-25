import {request} from '../../lib/api';
import {lbl} from '../../lib/labels';
import {Event,initial,enter,work,id,textValue} from '../../lib/page';
import {Word} from '../../types';
const examOptions=['全部考试','四级','六级','雅思'];
const examValues=['','CET4','CET6','IELTS'];
const freqOptions=['全部词频','高频','中频','低频'];
const freqValues=['','high','medium','low'];
const examNames:Record<string,string>={CET4:'四级',CET6:'六级',IELTS:'雅思'};
const freqNames:Record<string,string>={high:'高频',medium:'中频',low:'低频'};
Page({
 data:{...initial,q:'',review:false,words:[] as Word[],examOptions,freqOptions,examIndex:0,freqIndex:0},
 onShow(){if(enter(this))void this.load();},onPullDownRefresh(){void this.load();},
 input(e:Event){this.setData({q:textValue(e)});},toggle(){this.setData({review:!this.data.review});void this.load();},
 examChange(e:Event){this.setData({examIndex:Number(e.detail.value)});void this.load();},
 freqChange(e:Event){this.setData({freqIndex:Number(e.detail.value)});void this.load();},
 async fetchWords(){
   let url=this.data.review?'/api/vocabulary/review':`/api/vocabulary/search?q=${id(this.data.q.trim())}`;
   if(!this.data.review){
     const exam=examValues[this.data.examIndex];const freq=freqValues[this.data.freqIndex];
     if(exam)url+=`&exam=${exam}`;
     if(freq)url+=`&frequency=${freq}`;
   }
   const rows=await request<Word[]>(url);
   this.setData({words:rows.map(w=>({...w,statusLabel:w.status?lbl(w.status):'未收藏',posLabel:lbl(w.part_of_speech),examLabel:(w.exam_tracks||[]).map(t=>examNames[t]).filter(Boolean).join(' / '),freqLabel:w.frequency?freqNames[w.frequency]||'':''}))});
 },
 load(){return work(this,async()=>{await this.fetchWords();},true);},
 favorite(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{const no=e.currentTarget.dataset.no;const word=this.data.words.find((w:Word)=>w.vocabulary_no===no);if(!word)return;await request(`/api/vocabulary/${id(no)}/favorite`,word.saved?'DELETE':'POST');await this.fetchWords();});},
 status(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{await request(`/api/vocabulary/review/${id(e.currentTarget.dataset.no)}`,'PATCH',{status:e.currentTarget.dataset.status});await this.fetchWords();});},
});
