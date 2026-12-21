import { config } from '../config';
import { token } from './session';
import { ApiError, message, unauthorized } from './api';
export function pcmToWav(pcm:ArrayBuffer, sampleRate=16000):ArrayBuffer {
  if(!pcm.byteLength || pcm.byteLength%2)throw new Error('录音数据无效，请重新录制');
  if(pcm.byteLength>120*sampleRate*2)throw new Error('录音最长 120 秒');
  const result=new ArrayBuffer(44+pcm.byteLength), view=new DataView(result);
  function word(at:number,value:string){for(let i=0;i<value.length;i++)view.setUint8(at+i,value.charCodeAt(i));}
  word(0,'RIFF');view.setUint32(4,36+pcm.byteLength,true);word(8,'WAVE');word(12,'fmt ');
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
  view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);
  word(36,'data');view.setUint32(40,pcm.byteLength,true);new Uint8Array(result,44).set(new Uint8Array(pcm));return result;
}
export function removeFile(path:string):void {if(path)wx.getFileSystemManager().unlink({filePath:path,fail(){/* already removed */}});}
export function readFile(path:string):Promise<ArrayBuffer>{return new Promise((resolve,reject)=>wx.getFileSystemManager().readFile({filePath:path,success:r=>typeof r.data==='string'?reject(new Error('录音读取失败')):resolve(r.data),fail:()=>reject(new Error('录音读取失败，请重试'))}));}
export function transcribe(data:ArrayBuffer):Promise<string>{
  return new Promise((resolve,reject)=>wx.request({url:config.apiBase+'/api/speaking/transcribe',method:'POST',data,
    header:{Authorization:`Bearer ${token()}`,'Content-Type':'audio/wav'},timeout:120000,
    success:r=>{if(r.statusCode===200)resolve((r.data as {text:string}).text);else{unauthorized(r.statusCode);reject(new ApiError(message(r.data),r.statusCode));}},
    fail:()=>reject(new Error('语音转写失败，请重试或使用文字输入')),
  }));
}
export class SpeechPlayer {
  private audio:WechatMiniprogram.InnerAudioContext|null=null;
  private file='';
  private generation=0;
  private task:WechatMiniprogram.RequestTask|null=null;
  stop():void {this.generation++;this.task?.abort();this.task=null;this.audio?.destroy();this.audio=null;removeFile(this.file);this.file='';}
  async play(text:string):Promise<void>{
    this.stop();const generation=this.generation;
    const data=await new Promise<ArrayBuffer>((resolve,reject)=>{
      this.task=wx.request({url:config.apiBase+'/api/speaking/tts',method:'POST',data:{text},responseType:'arraybuffer',timeout:120000,
        header:{Authorization:`Bearer ${token()}`,'Content-Type':'application/json'},
        success:r=>{if(r.statusCode===200)resolve(r.data as ArrayBuffer);else{unauthorized(r.statusCode);reject(new Error('朗读暂不可用，文字对话不受影响'));}},fail:()=>reject(new Error('朗读未完成，可继续阅读文字'))});
    });
    if(generation!==this.generation)return;
    const file=`${wx.env.USER_DATA_PATH}/el-tts-${Date.now()}.mp3`;
    this.file=file;
    await new Promise<void>((resolve,reject)=>wx.getFileSystemManager().writeFile({filePath:file,data,success:()=>resolve(),fail:()=>reject(new Error('无法缓存临时朗读音频'))}));
    if(generation!==this.generation){removeFile(file);return;}
    const audio=wx.createInnerAudioContext();this.audio=audio;audio.src=file;
    audio.onEnded(()=>this.stop());audio.onError(()=>this.stop());audio.play();
  }
}
