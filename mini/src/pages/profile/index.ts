import {request} from '../../lib/api';
import {identity,logout} from '../../lib/session';
import {initial,enter,work,navigate,confirm} from '../../lib/page';
Page({
 data:{...initial,name:'',learnerNo:''},
 onShow(){if(enter(this)){const me=identity();this.setData({name:me?.display_name,learnerNo:me?.learner_no});}},
 retry(){this.setData({error:''});},
 bind(){return work(this,async()=>{
   if(!await confirm('绑定当前微信','绑定到当前学习账号后，可使用微信快捷登录。不会创建新的学习账号。'))return;
   const code=await new Promise<string>((resolve,reject)=>wx.login({success:r=>r.code?resolve(r.code):reject(new Error('微信凭证获取失败')),fail:()=>reject(new Error('微信授权失败'))}));
   const result=await request<{message:string}>('/api/auth/wechat/bind','POST',{code});this.setData({notice:result.message});
 });},
 toggleTheme(){const theme=this.data.theme==='dark'?'light':'dark';wx.setStorageSync('englishlearn:theme',theme);this.setData({theme});},
 open(e:WechatMiniprogram.BaseEvent){navigate(e.currentTarget.dataset.url);},
 privacy(){void wx.showModal({title:'隐私与学习数据',content:'账号与学习记录保存在本项目服务端，仅用于本人学习。AI 对话与确认后的转写文字会保存为学习历史；录音经同意发送至服务端及 DeepSeek 临时识别，不入库。模型评分仅为学习参考，不评价发音、不替代考试成绩。如需删除数据，请联系系统运营者。',showCancel:false});},
 async signout(){if(await confirm('退出登录','退出后需要重新登录，服务端学习记录不会删除。')){logout();wx.reLaunch({url:'/pages/auth/index'});}},
});
