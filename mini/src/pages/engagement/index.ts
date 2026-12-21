import {request} from '../../lib/api';
import {Event,initial,enter,work,textValue} from '../../lib/page';
interface Summary{current_streak:number;longest_streak:number;total_days:number;total_minutes:number;points:number;checked_in_today:boolean}
interface Board{entries:{rank:number;learner_no:string;display_name:string;current_streak:number;total_days:number;points:number;is_me:boolean}[];my_rank:number;notice:string}
Page({
 data:{...initial,summary:null as Summary|null,board:null as Board|null,minutes:'30'},
 onShow(){if(enter(this))void this.load();},onPullDownRefresh(){void this.load();},
 async fetchAll(){const [summary,board]=await Promise.all([request<Summary>('/api/engagement'),request<Board>('/api/engagement/leaderboard?limit=20')]);this.setData({summary,board});},
 load(){return work(this,async()=>this.fetchAll(),true);},minutes(e:Event){this.setData({minutes:textValue(e)});},
 checkin(){return work(this,async()=>{const minutes=Number(this.data.minutes);if(!Number.isInteger(minutes)||minutes<1||minutes>600)throw new Error('请输入 1–600 分钟');await request('/api/engagement/check-in','POST',{minutes});await this.fetchAll();this.setData({notice:'今日学习已记录，继续保持！'});});},
});
