import { request } from '../../lib/api';
import { Identity, saveIdentity, token } from '../../lib/session';
import { config } from '../../config';
import { demoAccounts } from '../../demo';
import { Event, initial, textValue, work, theme } from '../../lib/page';
Page({
  data:{...initial,mode:'login',email:'',password:'',displayName:'',resetToken:'',showPassword:false,development:config.development,demoAccounts},
  onShow(){theme(this);if(token())wx.switchTab({url:'/pages/home/index'});},
  email(e:Event){this.setData({email:textValue(e)});}, password(e:Event){this.setData({password:textValue(e)});},
  displayName(e:Event){this.setData({displayName:textValue(e)});}, resetToken(e:Event){this.setData({resetToken:textValue(e)});},
  togglePassword(){this.setData({showPassword:!this.data.showPassword});},
  mode(e:WechatMiniprogram.BaseEvent){this.setData({mode:e.currentTarget.dataset.mode,error:'',notice:''});},
  fill(){const account=demoAccounts[0];if(config.development && account)this.setData({email:account.email,password:account.password});},
  retry(){this.setData({error:'',notice:'请检查输入后再次提交'});},
  submit(){return work(this,async()=>{
    const {mode,email,password,displayName,resetToken}=this.data;
    if(mode==='reset'){
      if(resetToken){
        const result=await request<{message:string}>('/api/auth/password-reset/confirm','POST',{token:resetToken,new_password:password});
        this.setData({notice:result.message,mode:'login',password:'',resetToken:''});
      }else{
        const result=await request<{message:string}>('/api/auth/password-reset/request','POST',{email:email.trim()});
        this.setData({notice:result.message});
      }
      return;
    }
    if(!email.trim() || !password)throw new Error('请填写邮箱和密码');
    const result=await request<Identity>(`/api/auth/${mode==='register'?'register':'login'}`,'POST',{
      email:email.trim(),password,...(mode==='register'?{display_name:displayName.trim()}:{}),
    });
    saveIdentity(result);this.setData({password:''});wx.reLaunch({url:'/pages/home/index'});
  });},
  wechat(){return work(this,async()=>{
    const code=await new Promise<string>((resolve,reject)=>wx.login({success:r=>r.code?resolve(r.code):reject(new Error('未取得微信凭证，请重试')),fail:()=>reject(new Error('微信授权失败，请使用邮箱登录'))}));
    const result=await request<Identity>('/api/auth/wechat/login','POST',{code});saveIdentity(result);wx.reLaunch({url:'/pages/home/index'});
  });},
});
