import {request,streamPost} from '../../lib/api';
import {markdown} from '../../lib/markdown';
import {Event,initial,enter,textValue} from '../../lib/page';
interface Turn{key:string;role:'learner'|'assistant';label:string;text?:string;html?:string}
const suggestions=['帮我翻译：我正在准备六级考试','虚拟语气怎么用？','用英语聊聊我的周末'];
function clean(source:string){return source.replace(/^```(?:markdown|md)?\s*|\s*```$/gi,'').trim();}
Page({
  data:{...initial,turns:[] as Turn[],input:'',generating:false,streamHtml:'',sessionNo:'',suggestions},
  stream:null as ReturnType<typeof streamPost>|null,
  onShow(){this.visible=true;if(!enter(this))return;},
  onHide(){this.stream?.cancel();this.stream=null;},
  onUnload(){this.stream?.cancel();this.stream=null;},
  pick(e:WechatMiniprogram.BaseEvent){this.setData({input:(e.currentTarget.dataset.text as string)||''});},
  input(e:Event){this.setData({input:textValue(e)});},
  reset(){this.stream?.cancel();this.stream=null;this.setData({turns:[],input:'',streamHtml:'',generating:false,sessionNo:'',error:'',notice:''});},
  async send(){
    const content=this.data.input.trim();
    if(!content||this.data.generating)return;
    this.setData({generating:true,error:'',input:'',streamHtml:'',turns:this.data.turns.concat([{key:'u'+Date.now(),role:'learner',label:'我',text:content}])});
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
      this.setData({generating:false,streamHtml:'',turns:this.data.turns.concat([{key:'a'+Date.now(),role:'assistant',label:'AI 助手',html:markdown(clean(partial))}])});
    }catch(err){
      this.setData({generating:false,streamHtml:'',error:err instanceof Error?err.message:'发送失败，请稍后重试'});
    }
  },
});
