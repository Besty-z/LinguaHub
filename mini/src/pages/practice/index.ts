import {request,mediaUrl,streamPost} from '../../lib/api';
import {lbl,exams,skills,skillLabels} from '../../lib/labels';
import {tokenize,lookupWord} from '../../lib/words';
import {Event,initial,enter,work,id,textValue,navigate} from '../../lib/page';
import {markdown} from '../../lib/markdown';
import {Question,PracticeResult,Word} from '../../types';
interface Score{score_no:string;total_score:number;max_score:number;dimension_feedback:Record<string,{score:number;evidence:string;suggestion:string}>;strengths:string[];improvements:string[]}
const scores=(rows:Score[])=>rows.map(s=>({...s,dimensions:Object.entries(s.dimension_feedback).map(([key,value])=>({...value,label:lbl(key)}))}));
// 与后端 QUESTION_TYPES_BY_SKILL 对齐；口语没有可选题型
const QUESTION_TYPES:Record<string,string[]>={reading:['long_reading','paragraph_matching'],vocabulary:['banked_cloze'],listening:['short_dialogue','long_lecture'],writing:['argumentative','expository','applied_writing','translation']};
const difficulties=['','easy','medium','hard'];
const difficultyLabels=['全部难度','基础','进阶','挑战'];
const typeOptions=(skill:string):string[]=>QUESTION_TYPES[skill]||[];
Page({
 data:{...initial,skills,skillLabels,skillIndex:0,questions:[] as Question[],question:null as Question|null,answer:'',result:null as PracticeResult|null,marked:[] as number[],segments:[] as (Question['segments'][number]&{marked:boolean;tokens:ReturnType<typeof tokenize>})[],showTranscript:true,aiHtml:'',generating:false,scoreHistory:[] as ReturnType<typeof scores>,
   difficulties,difficultyLabels,difficultyIndex:0,typeLabels:['全部题型'] as string[],typeIndex:0,showTranslation:false,passageTokens:[] as ReturnType<typeof tokenize>,
   wordOpen:false,wordLoading:false,wordQuery:'',word:null as Word|null,wordNotice:''},
 player:null as WechatMiniprogram.InnerAudioContext|null,stream:null as ReturnType<typeof streamPost>|null,stopAt:0,flush:0 as number,partial:'',visible:false,
 onLoad(options:Record<string,string>){if(options.skill && skills.includes(options.skill))this.setData({skillIndex:skills.indexOf(options.skill)});if(options.exam&&exams.includes(options.exam))this.setData({examIndex:exams.indexOf(options.exam)});this.pendingNo=options.no||'';this.resetTypes();},
 pendingNo:'',
 onShow(){this.visible=true;if(enter(this))void this.load();},onPullDownRefresh(){void this.load();},
 onHide(){this.cleanup();},onUnload(){this.cleanup();},
 cleanup(){this.visible=false;this.player?.destroy();this.player=null;this.stream?.cancel();this.stream=null;clearTimeout(this.flush);this.flush=0;this.setData({generating:false});},
 resetTypes(){this.setData({typeIndex:0,typeLabels:['全部题型',...typeOptions(skills[this.data.skillIndex]).map(lbl)]});},
 questionsUrl(){const skill=skills[this.data.skillIndex];let url=`/api/practice/questions?skill=${skill}&exam_track=${exams[this.data.examIndex]}`;const difficulty=difficulties[this.data.difficultyIndex];if(difficulty)url+=`&difficulty=${difficulty}`;const type=typeOptions(skill)[this.data.typeIndex-1];if(type)url+=`&question_type=${type}`;return url;},
 load(){return work(this,async()=>{
   this.player?.stop();const qs=await request<Question[]>(this.questionsUrl());
   this.setData({questions:qs});const q=qs.find(q=>q.question_no===this.pendingNo);if(q){this.pendingNo='';await this.openQuestion(q);}else if(this.data.question && !qs.some(q=>q.question_no===this.data.question?.question_no))this.setData({question:null,result:null,answer:'',scoreHistory:[],passageTokens:[]});
 },true);},
 exam(e:Event){this.setData({examIndex:Number(e.detail.value),question:null,passageTokens:[]});void this.load();},
 skill(e:Event){this.setData({skillIndex:Number(e.detail.value),question:null,passageTokens:[]});this.resetTypes();void this.load();},
 difficulty(e:Event){this.setData({difficultyIndex:Number(e.detail.value),question:null,passageTokens:[]});void this.load();},
 type(e:Event){this.setData({typeIndex:Number(e.detail.value),question:null,passageTokens:[]});void this.load();},
 select(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{const q=this.data.questions.find((q:Question)=>q.question_no===e.currentTarget.dataset.no);if(q)await this.openQuestion(q);});},
 async openQuestion(q:Question){this.player?.stop();this.setData({question:q,answer:'',result:null,marked:[],segments:[],aiHtml:'',scoreHistory:[],showTranslation:false,passageTokens:q.passage?tokenize(q.passage):[],wordOpen:false,word:null,wordNotice:'',wordQuery:''});if(q.skill_type==='listening'){const detail=await request<{marked_positions:number[]}>(`/api/practice/listening/${id(q.question_no)}`);this.setData({marked:detail.marked_positions,segments:q.segments.map(s=>({...s,marked:detail.marked_positions.includes(s.position),tokens:tokenize(s.text)}))});}},
 answer(e:Event){this.setData({answer:textValue(e)});}, choose(e:WechatMiniprogram.BaseEvent){this.setData({answer:e.currentTarget.dataset.key});},
 submit(){return work(this,async()=>{const q=this.data.question;if(!q||!this.data.answer.trim())throw new Error('请先填写答案');const result=await request<PracticeResult>(`/api/practice/questions/${id(q.question_no)}/attempts`,'POST',{answer:this.data.answer});this.setData({result,notice:result.message,scoreHistory:[],aiHtml:''});});},
 play(e:WechatMiniprogram.BaseEvent){const q=this.data.question;if(!q?.audio_url){this.setData({error:'当前题目暂无可播放音频'});return;}if(!this.player){const audio=wx.createInnerAudioContext();this.player=audio;audio.onTimeUpdate(()=>{if(this.stopAt && audio.currentTime>=this.stopAt)audio.pause();});audio.onError(()=>this.setData({error:'音频播放失败，请检查网络或合法下载域名'}));audio.onCanplay(()=>{if(this.stopAt)audio.seek(this.startAt);audio.play();});}
   const segment=q.segments.find((s:Question['segments'][number])=>s.position===Number(e.currentTarget.dataset.position));this.stopAt=segment?segment.end_ms/1000:0;this.startAt=segment?segment.start_ms/1000:0;
   const url=mediaUrl(q.audio_url);if(this.player.src!==url)this.player.src=url;else{this.player.seek(this.startAt);this.player.play();}
 },startAt:0,
 stop(){this.player?.pause();},toggleTranscript(){this.setData({showTranscript:!this.data.showTranscript});},
 toggleTranslation(){this.setData({showTranslation:!this.data.showTranslation});},
 word(e:WechatMiniprogram.BaseEvent){const raw=String(e.currentTarget.dataset.word||'');if(raw)return this.lookup(raw);},
 async lookup(raw:string){this.setData({wordOpen:true,wordLoading:true,word:null,wordNotice:'',wordQuery:raw});const query=raw;try{const found=await lookupWord(raw);if(!this.data.wordOpen||this.data.wordQuery!==query)return;this.setData({word:found,wordNotice:found?'':'词库暂无该词的释义，可以先熟悉拼写与读音'});}
   catch{if(this.data.wordOpen&&this.data.wordQuery===query)this.setData({wordNotice:'查询失败，请稍后重试'});}
   finally{if(this.data.wordOpen&&this.data.wordQuery===query)this.setData({wordLoading:false});}},
 closeWord(){this.setData({wordOpen:false,word:null,wordNotice:'',wordLoading:false,wordQuery:''});},
 favoriteWord(){return work(this,async()=>{const word=this.data.word;if(!word)return;const path=`/api/vocabulary/${id(word.vocabulary_no)}/favorite`;await request(path,word.saved?'DELETE':'POST');this.setData({word:{...word,saved:!word.saved},wordNotice:word.saved?'已取消收藏':'已收藏到生词本'});});},
 mark(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{const q=this.data.question as Question|null;if(!q)return;const position=Number(e.currentTarget.dataset.position);const result=await request<{marked_positions:number[]}>(`/api/practice/listening/${id(q.question_no)}/marks`,'POST',{segment_position:position,marked:!this.data.marked.includes(position)});this.setData({marked:result.marked_positions,segments:this.data.segments.map((s:{position:number;marked:boolean})=>({...s,marked:result.marked_positions.includes(s.position)}))});});},
 async generate(){if(this.data.generating||this.data.busy||!this.data.result)return;this.partial='';this.setData({generating:true,error:'',aiHtml:''});const no=this.data.result.attempt_no;
   const stream=streamPost(`/api/practice/attempts/${id(no)}/ai-score`,{},event=>{if(event.type==='delta'){this.partial+=event.content;if(!this.flush)this.flush=setTimeout(()=>{this.flush=0;if(this.visible)this.setData({aiHtml:markdown(this.partial)});},80);}});this.stream=stream;
   try{await stream.done;if(this.visible&&this.stream===stream){const rows=await request<Score[]>(`/api/practice/attempts/${id(no)}/ai-scores`);if(this.visible&&this.stream===stream)this.setData({scoreHistory:scores(rows),aiHtml:'',notice:'AI 评分已保存，仅为练习反馈'});}}catch(error){if(this.visible&&this.stream===stream)this.setData({error:(error as Error).message});}
   finally{if(this.stream===stream){clearTimeout(this.flush);this.flush=0;this.stream=null;if(this.visible)this.setData({generating:false});}}
 },stopGenerate(){this.stream?.cancel();},aiSpeaking(){navigate('/pages/speaking/index');},close(){this.player?.stop();this.closeWord();this.setData({question:null,passageTokens:[]});},
});
