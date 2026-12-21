import {request} from '../../lib/api';
import {lbl} from '../../lib/labels';
import {Event,initial,enter,work,id,textValue} from '../../lib/page';
import {Word} from '../../types';
Page({
 data:{...initial,q:'',review:false,words:[] as Word[]},
 onShow(){if(enter(this))void this.load();},onPullDownRefresh(){void this.load();},
 input(e:Event){this.setData({q:textValue(e)});},toggle(){this.setData({review:!this.data.review});void this.load();},
 async fetchWords(){const rows=await request<Word[]>(this.data.review?'/api/vocabulary/review':`/api/vocabulary/search?q=${id(this.data.q.trim())}`);this.setData({words:rows.map(w=>({...w,statusLabel:w.status?lbl(w.status):'未收藏',posLabel:lbl(w.part_of_speech)}))});},
 load(){return work(this,async()=>{await this.fetchWords();},true);},
 favorite(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{const no=e.currentTarget.dataset.no;const word=this.data.words.find((w:Word)=>w.vocabulary_no===no);if(!word)return;await request(`/api/vocabulary/${id(no)}/favorite`,word.saved?'DELETE':'POST');await this.fetchWords();});},
 status(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{await request(`/api/vocabulary/review/${id(e.currentTarget.dataset.no)}`,'PATCH',{status:e.currentTarget.dataset.status});await this.fetchWords();});},
});
