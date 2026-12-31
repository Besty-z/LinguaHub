import {request} from '../../lib/api';
import {initial,enter,work} from '../../lib/page';

interface CalendarPayload{month:string;first_weekday:number;days_in_month:number;today:string;days:{date:string;minutes:number;points:number}[]}
interface CalendarCell{key:string;label:string;date:string;checked:boolean;isToday:boolean}
const pad=(value:number):string=>(value<10?'0':'')+value;
const monthKey=(year:number,month:number):string=>`${year}-${pad(month)}`;
/** 把接口返回的一个月数据铺成周日开头的 7 列日历格子。 */
const buildCells=(payload:CalendarPayload):CalendarCell[]=>{
  const checked=new Set((payload.days||[]).map(day=>day.date));
  const [year,month]=(payload.month||'').split('-').map(Number);
  const cells:CalendarCell[]=[];
  for(let index=0;index<payload.first_weekday;index+=1)cells.push({key:`blank-${index}`,label:'',date:'',checked:false,isToday:false});
  for(let day=1;day<=payload.days_in_month;day+=1){
    const date=`${year}-${pad(month)}-${pad(day)}`;
    cells.push({key:date,label:String(day),date,checked:checked.has(date),isToday:date===payload.today});
  }
  return cells;
};
Page({
  data:{...initial,calMonth:'',calMonthLabel:'',calCells:[] as CalendarCell[],calCheckedCount:0,calMinutes:0,weekLabels:['日','一','二','三','四','五','六']},
  onLoad(){const now=new Date();void this.loadCalendar(monthKey(now.getFullYear(),now.getMonth()+1));},
  onShow(){enter(this);},
  onPullDownRefresh(){const month=this.data.calMonth;void (month?this.loadCalendar(month):Promise.resolve()).then(()=>wx.stopPullDownRefresh());},
  retry(){const month=this.data.calMonth;void this.loadCalendar(month);},
  prev(){return this.shift(-1);},
  next(){return this.shift(1);},
  shift(delta:number){const parts=(this.data.calMonth||'').split('-').map(Number);if(parts.length<2||!parts[0])return;const base=new Date(parts[0],parts[1]-1+delta,1);return this.loadCalendar(monthKey(base.getFullYear(),base.getMonth()+1));},
  loadCalendar(month:string){return work(this,async()=>{const payload=await request<CalendarPayload>(`/api/engagement/calendar?month=${month}`);const [year,mon]=payload.month.split('-').map(Number);const days=payload.days||[];this.setData({calMonth:payload.month,calMonthLabel:`${year} 年 ${mon} 月`,calCells:buildCells(payload),calCheckedCount:days.length,calMinutes:days.reduce((sum,day)=>sum+(day.minutes||0),0)});});},
});
