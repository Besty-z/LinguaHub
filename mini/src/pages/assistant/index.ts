import {request,streamPost} from '../../lib/api';
import {markdown} from '../../lib/markdown';
import {Event,initial,enter,textValue} from '../../lib/page';
interface Turn{key:string;role:'learner'|'assistant';label:string;text?:string;html?:string}
interface HistoryItem{session_no:string;display_title:string;preview:string;match_excerpt?:string;started_at:string;turn_count:number;timeLabel?:string}
const suggestions=['帮我翻译：我正在准备六级考试','虚拟语气怎么用？','用英语聊聊我的周末'];
function clean(source:string){return source.replace(/^```(?:markdown|md)?\s*|\s*```$/gi,'').trim();}
function formatTime(value:string):string{return value?value.replace('T',' ').slice(0,16):'';}
Page({
  data:{...initial,turns:[] as Turn[],input:'',generating:false,streamHtml:'',sessionNo:'',suggestions,
    history:false,viewing:false,q:'',loadingHistory:false,searches:[] as HistoryItem[]},
  stream:null as ReturnType<typeof streamPost>|null,
  onShow(){this.visible=true;if(!enter(this))return;},
  onHide(){this.stream?.cancel();this.stream=null;},
  onUnload(){this.stream?.cancel();this.stream=null;},
  pick(e:WechatMiniprogram.BaseEvent){if(this.data.viewing)return;this.setData({input:(e.currentTarget.dataset.text as string)||''});},
  input(e:Event){this.setData({input:textValue(e)});},
  searchInput(e:Event){this.setData({q:textValue(e)});},
  reset(){this.stream?.cancel();this.stream=null;this.setData({turns:[],input:'',streamHtml:'',generating:false,sessionNo:'',error:'',notice:'',history:false,viewing:false,q:''});},
  toggleHistory(){if(this.data.generating)return;const history=!this.data.history;this.setData({history,error:''});if(history)void this.loadHistory();},
  back(){this.setData({history:false});},
  loadHistory(){return this.loadHistoryWith(this.data.q);},
  async loadHistoryWith(q:string){
    this.setData({loadingHistory:true,error:''});
    try{const query=q.trim()?`&q=${encodeURIComponent(q.trim())}`:'';const rows=await request<HistoryItem[]>(`/api/speaking/sessions?limit=30${query}`);this.setData({searches:rows.map(row=>({...row,timeLabel:formatTime(row.started_at)}))});}
    catch(error){this.setData({error:error instanceof Error?error.message:'加载聊天记录失败'});}
    finally{this.setData({loadingHistory:false});wx.stopPullDownRefresh();}
  },
  async openSession(e:WechatMiniprogram.BaseEvent){
    const no=String(e.currentTarget.dataset.no||'');if(!no||this.data.generating)return;
    this.setData({error:'',notice:''});
    try{
      const session=await request<{session_no:string;turns:{turn_no:string;speaker:string;content:string}[]}>(`/api/speaking/sessions/${encodeURIComponent(no)}`);
      const turns:Turn[]=(session.turns||[]).map(turn=>({key:turn.turn_no,role:turn.speaker==='learner'?'learner':'assistant',label:turn.speaker==='learner'?'我':'AI 助手',text:turn.speaker==='learner'?turn.content:undefined,html:turn.speaker==='learner'?undefined:markdown(clean(turn.content))}));
      this.setData({turns,history:false,viewing:true,sessionNo:no,input:''});
    }catch(error){this.setData({error:error instanceof Error?error.message:'打开聊天记录失败'});}
  },
  async send(){
    const content=this.data.input.trim();
    if(!content||this.data.generating||this.data.viewing)return;
    this.setData({generating:true,error:'',input:'',streamHtml:'',turns:[...this.data.turns,{key:'u'+Date.now(),role:'learner',label:'我',text:content}]});
    let partial='';
    let flushed=0;
    let sessionNo=this.data.sessionNo;
    try{
      if(!sessionNo){
        const session=await request<{session_no:string}>('/api/speaking/sessions','POST',{scenario_code:'free',topic:null,exam_track:null,difficulty:'intermediate'});
        sessionNo=session.session_no;
        this.setData({sessionNo});
      }
      const stream=streamPost(`/api/speaking/sessions/${sessionNo}/turns`,{content,input_source:'text',response_mode:'agent',regenerate:false},event=>{
        if(event.type==='delta'){partial+=event.content;const now=Date.now();if(now-flushed>80){flushed=now;this.setData({streamHtml:markdown(clean(partial))});}}
      });
      this.stream=stream;
      await stream.done;
      this.setData({generating:false,streamHtml:'',turns:[...this.data.turns,{key:'a'+Date.now(),role:'assistant',label:'AI 助手',html:markdown(clean(partial))}]});
    }catch(err){
      this.setData({generating:false,streamHtml:'',error:err instanceof Error?err.message:'发送失败，请稍后重试'});
    }
  },
});
