import {request} from '../../lib/api';
import {exams,skills,skillLabels,lbl} from '../../lib/labels';
import {Event,initial,enter,work,id,textValue,query,navigate} from '../../lib/page';
import {Resource} from '../../types';
const map=(r:Resource)=>({...r,examLabel:r.exam_tracks.map(lbl).join(' · '),skillLabel:r.skill_types.map(lbl).join(' · '),permissionLabel:lbl(r.permission_status),formatLabel:lbl(r.format)});
Page({
 data:{...initial,q:'',level:'',skillIndex:0,skillLabels:['全部技能'].concat(skillLabels),resources:[] as ReturnType<typeof map>[],selected:null as ReturnType<typeof map>|null},
 onShow(){if(enter(this))void this.load();},onPullDownRefresh(){void this.load();},
 input(e:Event){this.setData({q:textValue(e)});},level(e:Event){this.setData({level:textValue(e)});},
 exam(e:Event){this.setData({examIndex:Number(e.detail.value),selected:null});void this.load();},skill(e:Event){this.setData({skillIndex:Number(e.detail.value),selected:null});void this.load();},
 load(){return work(this,async()=>{this.setData({resources:(await request<Resource[]>('/api/resources?'+query({exam_track:exams[this.data.examIndex],skill:this.data.skillIndex?skills[this.data.skillIndex-1]:'',q:this.data.q.trim(),level:this.data.level.trim()}))).map(map)});},true);},
 select(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{this.setData({selected:map(await request<Resource>(`/api/resources/${id(e.currentTarget.dataset.no)}`))});});},
 close(){this.setData({selected:null});},
 source(){const url=this.data.selected?.source_url;if(url && /^https?:\/\//.test(url))wx.setClipboardData({data:url,success:()=>this.setData({notice:'来源链接已复制，请在浏览器中查看。资料的使用仍受原站授权限制。'})});},
 question(e:WechatMiniprogram.BaseEvent){const q=(this.data.selected as Resource|null)?.questions?.find(q=>q.question_no===e.currentTarget.dataset.no);if(q)navigate(`/pages/practice/index?skill=${id(q.skill_type)}&no=${id(q.question_no)}&exam=${id(q.exam_track)}`);},
});
