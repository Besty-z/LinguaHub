import {request,streamPost} from '../../lib/api';
import {lbl,exams} from '../../lib/labels';
import {markdown} from '../../lib/markdown';
import {Event,initial,enter,work,id,textValue,confirm} from '../../lib/page';
import {pcmToWav,readFile,removeFile,transcribe,SpeechPlayer} from '../../lib/audio';
interface Turn{turn_no:string;speaker:string;content:string;html?:string;label?:string}
interface Feedback{feedback_no:string;feedback_type:string;content:string;html?:string;label?:string}
interface Session{session_no:string;scenario_code:string;scenario_label?:string;difficulty:string;status:string;topic:string|null;turns?:Turn[];feedback?:Feedback[];label?:string;statusLabel?:string}
interface Score{total:number;max_total:number;sample_notice:string;strengths:string[];improvements:string[];task_completion:{score:number;evidence:string};vocabulary:{score:number;evidence:string};grammar:{score:number;evidence:string};coherence:{score:number;evidence:string}}
function feedbackHtml(f:Feedback):string{
 if(f.feedback_type!=='formative_score')return markdown(f.content);
 try{const s=JSON.parse(f.content) as Score;return markdown(`### 文字形成性评分 ${s.total} / ${s.max_total}\n${s.sample_notice}\n`+(['task_completion','vocabulary','grammar','coherence'] as const).map(k=>`### ${lbl(k)} ${s[k].score} / 5\n${s[k].evidence}`).join('\n')+'\n### 表达亮点\n'+s.strengths.map(x=>'- '+x).join('\n')+'\n### 改进建议\n'+s.improvements.map(x=>'- '+x).join('\n'));}catch{return markdown('该评分暂无法展示，请稍后重试');}
}
const scenarios=['daily','campus','travel','interview','cet_topic','ielts_topic','free'];
const difficulties=['beginner','intermediate','advanced'];
const responseModes=['concise','learning'];
let recorderOwner: object|null=null;
Page({
 data:{...initial,scenarioLabels:scenarios.map(lbl),scenarioIndex:0,difficultyLabels:difficulties.map(lbl),difficultyIndex:1,topic:'',input:'',sessions:[] as Session[],session:null as Session|null,turns:[] as Turn[],feedback:[] as Feedback[],history:false,generating:false,streamHtml:'',streamLabel:'',recording:false,transcribing:false,asr:false,tts:true,
   modeLabels:responseModes.map(lbl),modeIndex:1,chineseHelp:true},
 visible:false,disposed:false,recordIntent:false,recordGeneration:0,stream:null as ReturnType<typeof streamPost>|null,recorder:null as WechatMiniprogram.RecorderManager|null,speech:null as SpeechPlayer|null,partial:'',flush:0 as number,
 onLoad(options:Record<string,string>){this.setData({history:options.history==='1'});this.speech=new SpeechPlayer();},
 onShow(){this.visible=true;if(enter(this))void this.load();},onPullDownRefresh(){void this.load();},
 onHide(){this.cleanup();},onUnload(){this.disposed=true;this.cleanup();},
 cleanup(){this.visible=false;this.recordIntent=false;this.recordGeneration++;if(recorderOwner===this)this.recorder?.stop();this.speech?.stop();this.stream?.cancel();this.stream=null;clearTimeout(this.flush);this.flush=0;this.setData({generating:false,recording:false,transcribing:false});},
 async fetchHistory(){const rows=await request<Session[]>('/api/speaking/sessions');this.setData({sessions:rows.map(s=>({...s,label:lbl(s.scenario_code),statusLabel:lbl(s.status)}))});},
 load(){return work(this,async()=>{await this.fetchHistory();if(this.data.session)await this.fetchSession(this.data.session.session_no);},true);},
 async fetchSession(no:string){const s=await request<Session>(`/api/speaking/sessions/${id(no)}`);this.setData({session:{...s,label:lbl(s.scenario_code),statusLabel:lbl(s.status)},turns:(s.turns||[]).map(t=>({...t,html:markdown(t.content),label:lbl(t.speaker)})),feedback:(s.feedback||[]).map(f=>({...f,html:feedbackHtml(f),label:lbl(f.feedback_type)}))});},
 scenario(e:Event){this.setData({scenarioIndex:Number(e.detail.value)});},difficulty(e:Event){this.setData({difficultyIndex:Number(e.detail.value)});},exam(e:Event){this.setData({examIndex:Number(e.detail.value)});},topic(e:Event){this.setData({topic:textValue(e)});},input(e:Event){this.setData({input:textValue(e),asr:false});},
 mode(e:Event){this.setData({modeIndex:Number(e.detail.value)});},
 toggleChinese(){this.setData({chineseHelp:!this.data.chineseHelp});},
 toggleHistory(){this.setData({history:!this.data.history});},
 select(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{this.speech?.stop();await this.fetchSession(e.currentTarget.dataset.no);this.setData({history:false,input:'',streamHtml:'',asr:false});});},
 start(){return work(this,async()=>{const s=await request<Session>('/api/speaking/sessions','POST',{scenario_code:scenarios[this.data.scenarioIndex],topic:this.data.topic.trim()||null,exam_track:exams[this.data.examIndex],difficulty:difficulties[this.data.difficultyIndex]});await this.fetchSession(s.session_no);await this.fetchHistory();this.setData({input:'',streamHtml:'',history:false,asr:false});});},
 send(){if(!this.data.input.trim()){this.setData({error:'请先输入或录制英文表达'});return;}return this.generate('turns',{content:this.data.input.trim(),input_source:this.data.asr?'confirmed_asr_transcript':'text',response_mode:responseModes[this.data.modeIndex],chinese_help:this.data.chineseHelp});},
 async summary(){if(await confirm('结束并生成总结','总结成功后会结束当前练习，之后仍可查看历史和生成文字评分。'))await this.generate('summary',{});},
 score(){return this.generate('score',{});},
 async generate(kind:string,payload:unknown){
   const session=this.data.session;if(!session||this.data.generating||this.data.busy||this.data.loading||this.data.recording||this.data.transcribing)return;
   this.speech?.stop();this.partial='';this.setData({generating:true,error:'',notice:'',streamHtml:'',streamLabel:kind==='score'?'正在生成文字形成性评分':kind==='summary'?'正在整理练习总结':'口语助手正在回应'});
   const stream=streamPost(`/api/speaking/sessions/${id(session.session_no)}/${kind}`,payload,event=>{
     if(event.type==='delta'){this.partial+=event.content;if(!this.flush)this.flush=setTimeout(()=>{this.flush=0;if(this.visible)this.setData({streamHtml:markdown(this.partial)});},80);}
   });this.stream=stream;
   try{await stream.done;if(!this.visible||this.stream!==stream)return;await this.fetchSession(session.session_no);await this.fetchHistory();if(!this.visible||this.stream!==stream)return;this.setData({streamHtml:'',...(kind==='turns'?{input:'',asr:false}:{})});
     if(kind==='turns'&&this.data.tts){const last=this.data.turns.filter((t:Turn)=>t.speaker==='assistant').slice(-1)[0];if(last)void this.speech?.play(last.content).catch(()=>{if(this.visible)this.setData({notice:'朗读暂不可用，文字对话不受影响'});});}
   }catch(error){if(this.visible&&this.stream===stream)this.setData({error:(error as Error).message,notice:'输入仍保留；可刷新历史核对已保存内容后重试'});}
   finally{if(this.stream===stream){clearTimeout(this.flush);this.flush=0;this.stream=null;if(this.visible)this.setData({generating:false});}}
 },
 stopGenerate(){this.stream?.cancel();},toggleTts(){const enabled=!this.data.tts;this.setData({tts:enabled});if(!enabled)this.speech?.stop();},stopAudio(){this.speech?.stop();},
 speak(e:WechatMiniprogram.BaseEvent){const turn=this.data.turns.find((t:Turn)=>t.turn_no===e.currentTarget.dataset.no);if(turn)void this.speech?.play(turn.content).catch((e:Error)=>{if(this.visible)this.setData({notice:e.message});});},
 async record(){
   if(this.data.recording){this.recorder?.stop();return;}
   if(this.data.generating||this.data.busy||this.data.transcribing||!this.data.session)return;
   if(!await confirm('录音与第三方处理告知','你主动开始后，录音将临时发送至本项目服务端和 DeepSeek 进行语音识别，不入库，最长 120 秒。识别后仅填入输入框，由你确认发送。是否同意并开始？'))return;
   if(!this.visible)return;
   try{await new Promise<void>((resolve,reject)=>wx.authorize({scope:'scope.record',success:()=>resolve(),fail:()=>reject(new Error('未获麦克风权限，请在微信设置中开启或改用文字输入'))}));}
   catch(error){this.setData({error:(error as Error).message});return;}
   if(!this.visible)return;
   this.speech?.stop();
   if(!this.recorder){
     const recorder=wx.getRecorderManager();this.recorder=recorder;
     recorder.onStart(()=>{if(recorderOwner!==this)return;if(this.visible&&this.recordIntent)this.setData({recording:true});else recorder.stop();});
     recorder.onError(()=>{if(recorderOwner!==this)return;this.recordIntent=false;if(this.visible)this.setData({recording:false,error:'录音失败或未获麦克风权限，请使用文字输入或在微信设置中检查权限'});});
     recorder.onStop(async result=>{
       if(recorderOwner!==this)return;
       const generation=this.recordGeneration;
       const path=result.tempFilePath;
       if(!this.visible||!this.recordIntent){removeFile(path);return;}
       this.recordIntent=false;this.setData({recording:false,transcribing:true,error:''});
       try{const pcm=await readFile(path);if(!this.visible||generation!==this.recordGeneration)return;const text=await transcribe(pcmToWav(pcm));if(this.visible&&generation===this.recordGeneration)this.setData({input:text,asr:true,notice:'转写已填入输入框，请核对后点击发送；尚未加入对话。'});}
       catch(error){if(this.visible&&generation===this.recordGeneration)this.setData({error:(error as Error).message});}
       finally{removeFile(path);if(this.visible&&generation===this.recordGeneration)this.setData({transcribing:false});}
     });
   }
   recorderOwner=this;this.recordGeneration++;this.recordIntent=true;this.recorder.start({format:'PCM',sampleRate:16000,numberOfChannels:1,duration:120000});
 },
 async close(){if(this.data.generating)return;if(this.data.session?.status==='in_progress'&&!await confirm('返回练习设置','当前会话会保留在历史，可稍后继续。'))return;this.speech?.stop();this.setData({session:null,turns:[],feedback:[],streamHtml:'',input:''});},
});
