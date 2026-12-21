import {request,mediaUrl,streamPost} from '../../lib/api';
import {lbl,exams,skills,skillLabels} from '../../lib/labels';
import {Event,initial,enter,work,id,textValue,navigate} from '../../lib/page';
import {markdown} from '../../lib/markdown';
import {Question,PracticeResult} from '../../types';
interface Score{score_no:string;total_score:number;max_score:number;dimension_feedback:Record<string,{score:number;evidence:string;suggestion:string}>;strengths:string[];improvements:string[]}
const scores=(rows:Score[])=>rows.map(s=>({...s,dimensions:Object.entries(s.dimension_feedback).map(([key,value])=>({...value,label:lbl(key)}))}));
Page({
 data:{...initial,skills,skillLabels,skillIndex:0,questions:[] as Question[],question:null as Question|null,answer:'',result:null as PracticeResult|null,marked:[] as number[],segments:[] as (Question['segments'][number]&{marked:boolean})[],showTranscript:true,aiHtml:'',generating:false,scoreHistory:[] as ReturnType<typeof scores>},
 player:null as WechatMiniprogram.InnerAudioContext|null,stream:null as ReturnType<typeof streamPost>|null,stopAt:0,flush:0 as number,partial:'',visible:false,
 onLoad(options:Record<string,string>){if(options.skill && skills.includes(options.skill))this.setData({skillIndex:skills.indexOf(options.skill)});if(options.exam&&exams.includes(options.exam))this.setData({examIndex:exams.indexOf(options.exam)});this.pendingNo=options.no||'';},
 pendingNo:'',
 onShow(){this.visible=true;if(enter(this))void this.load();},onPullDownRefresh(){void this.load();},
 onHide(){this.cleanup();},onUnload(){this.cleanup();},
 cleanup(){this.visible=false;this.player?.destroy();this.player=null;this.stream?.cancel();this.stream=null;clearTimeout(this.flush);this.flush=0;this.setData({generating:false});},
 load(){return work(this,async()=>{
   this.player?.stop();const qs=await request<Question[]>(`/api/practice/questions?skill=${skills[this.data.skillIndex]}&exam_track=${exams[this.data.examIndex]}`);
   this.setData({questions:qs});const q=qs.find(q=>q.question_no===this.pendingNo);if(q){this.pendingNo='';await this.openQuestion(q);}else if(this.data.question && !qs.some(q=>q.question_no===this.data.question?.question_no))this.setData({question:null,result:null,answer:'',scoreHistory:[]});
 },true);},
 exam(e:Event){this.setData({examIndex:Number(e.detail.value),question:null});void this.load();},skill(e:Event){this.setData({skillIndex:Number(e.detail.value),question:null});void this.load();},
 select(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{const q=this.data.questions.find((q:Question)=>q.question_no===e.currentTarget.dataset.no);if(q)await this.openQuestion(q);});},
 async openQuestion(q:Question){this.player?.stop();this.setData({question:q,answer:'',result:null,marked:[],segments:[],aiHtml:'',scoreHistory:[]});if(q.skill_type==='listening'){const detail=await request<{marked_positions:number[]}>(`/api/practice/listening/${id(q.question_no)}`);this.setData({marked:detail.marked_positions,segments:q.segments.map(s=>({...s,marked:detail.marked_positions.includes(s.position)}))});}},
 answer(e:Event){this.setData({answer:textValue(e)});}, choose(e:WechatMiniprogram.BaseEvent){this.setData({answer:e.currentTarget.dataset.key});},
 submit(){return work(this,async()=>{const q=this.data.question;if(!q||!this.data.answer.trim())throw new Error('请先填写答案');const result=await request<PracticeResult>(`/api/practice/questions/${id(q.question_no)}/attempts`,'POST',{answer:this.data.answer});this.setData({result,notice:result.message,scoreHistory:[],aiHtml:''});});},
 play(e:WechatMiniprogram.BaseEvent){const q=this.data.question;if(!q?.audio_url){this.setData({error:'当前题目暂无可播放音频'});return;}if(!this.player){const audio=wx.createInnerAudioContext();this.player=audio;audio.onTimeUpdate(()=>{if(this.stopAt && audio.currentTime>=this.stopAt)audio.pause();});audio.onError(()=>this.setData({error:'音频播放失败，请检查网络或合法下载域名'}));audio.onCanplay(()=>{if(this.stopAt)audio.seek(this.startAt);audio.play();});}
   const segment=q.segments.find((s:Question['segments'][number])=>s.position===Number(e.currentTarget.dataset.position));this.stopAt=segment?segment.end_ms/1000:0;this.startAt=segment?segment.start_ms/1000:0;
   const url=mediaUrl(q.audio_url);if(this.player.src!==url)this.player.src=url;else{this.player.seek(this.startAt);this.player.play();}
 },startAt:0,
 stop(){this.player?.pause();},toggleTranscript(){this.setData({showTranscript:!this.data.showTranscript});},
 mark(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{const q=this.data.question as Question|null;if(!q)return;const position=Number(e.currentTarget.dataset.position);const result=await request<{marked_positions:number[]}>(`/api/practice/listening/${id(q.question_no)}/marks`,'POST',{segment_position:position,marked:!this.data.marked.includes(position)});this.setData({marked:result.marked_positions,segments:q.segments.map(s=>({...s,marked:result.marked_positions.includes(s.position)}))});});},
 async generate(){if(this.data.generating||this.data.busy||!this.data.result)return;this.partial='';this.setData({generating:true,error:'',aiHtml:''});const no=this.data.result.attempt_no;
   const stream=streamPost(`/api/practice/attempts/${id(no)}/ai-score`,{},event=>{if(event.type==='delta'){this.partial+=event.content;if(!this.flush)this.flush=setTimeout(()=>{this.flush=0;if(this.visible)this.setData({aiHtml:markdown(this.partial)});},80);}});this.stream=stream;
   try{await stream.done;if(this.visible&&this.stream===stream){const rows=await request<Score[]>(`/api/practice/attempts/${id(no)}/ai-scores`);if(this.visible&&this.stream===stream)this.setData({scoreHistory:scores(rows),aiHtml:'',notice:'AI 评分已保存，仅为练习反馈'});}}catch(error){if(this.visible&&this.stream===stream)this.setData({error:(error as Error).message});}
   finally{if(this.stream===stream){clearTimeout(this.flush);this.flush=0;this.stream=null;if(this.visible)this.setData({generating:false});}}
 },stopGenerate(){this.stream?.cancel();},aiSpeaking(){navigate('/pages/speaking/index');},close(){this.player?.stop();this.setData({question:null});},
});
