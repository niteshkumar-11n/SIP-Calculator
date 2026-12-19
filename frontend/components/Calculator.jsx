'use client';
import { useEffect, useMemo, useState } from 'react';
import { TrendingUp, Calculator as CalcIcon, ChevronRight, History, RotateCcw, BookmarkPlus, Download, Trash2, Info, ShieldCheck, SlidersHorizontal, CalendarDays, Wallet, CircleHelp } from 'lucide-react';
import { DEFAULTS, LIMITS, validateSip, calculateSip, formatINR, compactINR } from '../../shared/sip.js';
const API = (process.env.NEXT_PUBLIC_API_BASE_URL || '').replace(/\/$/, '');
const HISTORY_KEY='kuberzo.sip.history.v1';
const SESSION_KEY='kuberzo.sip.session.v1';
const fields=[
  {key:'amount', label:'Monthly investment amount', prefix:'₹', minText:'₹100', maxText:'₹10,00,000'},
  {key:'rate', label:'Expected annual return', suffix:'%', minText:'0%', maxText:'30%'},
  {key:'years', label:'Investment period', suffix:'Yr', minText:'1 year', maxText:'40 years'}
];
const asStrings = input => Object.fromEntries(Object.entries(input).map(([key,value])=>[key,String(value)]));
function token(){
  let value=localStorage.getItem(SESSION_KEY);
  if(!value){value=crypto.randomUUID()+crypto.randomUUID();localStorage.setItem(SESSION_KEY,value);}
  return value;
}
async function request(path, init={}){
  const res=await fetch(API+path,{...init,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token(),...(init.headers||{})}});
  if(!res.ok) throw new Error('History service unavailable ('+res.status+').');
  return res.status===204?null:res.json();
}
function localRead(){
  try{
    const parsed=JSON.parse(localStorage.getItem(HISTORY_KEY)||'[]');
    if(!Array.isArray(parsed))return [];
    return parsed.filter(x=>x && typeof x.id==='string' && !Object.keys(validateSip(x.input)).length).map(x=>({...x,result:calculateSip(x.input)})).slice(0,30);
  }catch{return [];}
}
function Field({field, value, onChange, error}){
  const {key,label,prefix,suffix,minText,maxText}=field;
  const {min,max,step}=LIMITS[key];
  const n=Number(value);
  const sliderVal=value.trim()!==''&&Number.isFinite(n)?Math.max(min,Math.min(max,n)):min;
  const percentage=(sliderVal-min)/(max-min)*100;
  return <div className="field">
    <div className="field-top"><label htmlFor={key}>{label}</label><div className={'input-wrap '+(error?'invalid':'')}>
      {prefix&&<span aria-hidden="true">{prefix}</span>}<input id={key} type="number" inputMode={key==='rate'?'decimal':'numeric'} min={min} max={max} step={key==='rate'?'any':1} value={value} onChange={e=>onChange(key,e.target.value)} aria-invalid={!!error} aria-describedby={error?key+'-error':undefined}/>{suffix&&<span aria-hidden="true">{suffix}</span>}
    </div></div>
    <input className="range" type="range" aria-label={label+' slider'} min={min} max={max} step={step} value={sliderVal} onChange={e=>onChange(key,e.target.value)} style={{'--pct':percentage+'%'}}/>
    <div className="limits"><span>{minText}</span><span>{maxText}</span></div>
    {error&&<p className="error" role="alert" id={key+'-error'}>{error}</p>}
  </div>;
}
function GrowthChart({input,result}){
  const points=useMemo(()=>{
    if(!result)return [];
    const years=Array.from({length:Math.min(input.years,6)},(_,i)=>Math.ceil((i+1)*input.years/Math.min(input.years,6)));
    return years.map(year=>({year,...calculateSip({...input,years:year})}));
  },[input,result]);
  return <section className="card chart-card"><div className="chart-top"><div><h2 className="section-heading">Investment growth</h2><p className="small mt-1">How your SIP could grow over time</p></div><div className="chart-key"><span><i style={{background:'#2663eb'}}/>Invested</span><span><i style={{background:'#24ad88'}}/>Returns</span></div></div>
  {result?<div className="chart-area" role="img" aria-label={'Estimated growth by year: '+points.map(p=>p.year+' years '+formatINR(p.total)).join(', ')}>
    {points.map(p=><div className="chart-column" key={p.year} title={formatINR(p.total)+' after '+p.year+' years'}><div className="bar-value">{compactINR(p.total)}</div><div className="bar-outer"><div className="bar-stack" style={{height:(p.total/result.total*100)+'%'}}><div style={{background:'#24ad88',flex:p.returns}}/><div style={{background:'#2663eb',flex:p.invested}}/></div></div><span className="bar-label">Yr {p.year}</span></div>)}
  </div>:<p className="small mt-6">Enter valid values to view your growth projection.</p>}
  </section>;
}
export default function Calculator(){
  const [raw,setRaw]=useState(()=>asStrings(DEFAULTS));
  const [history,setHistory]=useState([]);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [historyError,setHistoryError]=useState('');
  const input=useMemo(()=>Object.fromEntries(Object.entries(raw).map(([key,val])=>[key,val.trim()===''?NaN:Number(val)])),[raw]);
  const errors=validateSip(input);
  const result=Object.keys(errors).length?null:calculateSip(input);
  const investedPct=result?result.invested/result.total*100:0;
  useEffect(()=>{
    if(!API){setHistory(localRead());return}
    request('/history').then(setHistory).catch(e=>setHistoryError(e.message));
  },[]);
  const change=(key,value)=>{setRaw(old=>({...old,[key]:value}));setMessage('');};
  function reset(){setRaw(asStrings(DEFAULTS));setMessage('Calculator reset to default values.');}
  async function save(){
    if(!result||busy)return;
    if(history.some(x=>Object.keys(input).every(k=>x.input[k]===input[k]))){setMessage('This scenario is already saved.');return}
    setBusy(true);setMessage('');setHistoryError('');
    try{
      if(API){const item=await request('/history',{method:'POST',body:JSON.stringify(input)});setHistory(old=>[item,...old].slice(0,30));}
      else{const item={id:crypto.randomUUID(),input,result,createdAt:new Date().toISOString()};const next=[item,...history].slice(0,30);localStorage.setItem(HISTORY_KEY,JSON.stringify(next));setHistory(next);}
      setMessage('Scenario saved to your history.');
    }catch(e){setHistoryError(e.message||'Unable to save scenario.');}
    finally{setBusy(false);}
  }
  async function remove(id){
    if(busy)return;
    setBusy(true);setHistoryError('');
    try{
      const next=history.filter(x=>x.id!==id);
      if(API)await request('/history/'+encodeURIComponent(id),{method:'DELETE'});
      else localStorage.setItem(HISTORY_KEY,JSON.stringify(next));
      setHistory(next);setMessage('Scenario removed.');
    }catch(e){setHistoryError(e.message||'Unable to remove scenario.');}finally{setBusy(false);}
  }
  function restore(item){setRaw(asStrings(item.input));setMessage('Saved scenario loaded.');document.getElementById('calculator').scrollIntoView({behavior:'smooth'});}
  function exportCSV(){
    if(!history.length)return;
    const lines=['Monthly Investment (INR),Expected Annual Return (%),Investment Period (Years),Total Investment (INR),Estimated Returns (INR),Total Estimated Value (INR)'];
    history.forEach(x=>lines.push([x.input.amount,x.input.rate,x.input.years,x.result.invested,x.result.returns,x.result.total].join(',')));
    const url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='sip-scenarios.csv';a.click();URL.revokeObjectURL(url);
  }
  return <>
    <header className="nav"><div className="shell nav-inner">
      <a className="brand" href="#top" aria-label="Kuberzo SIP planner home"><span className="brand-icon"><TrendingUp size={24} strokeWidth={2.5}/></span>Kuberzo<span className="hidden sm:inline text-xs font-normal tracking-normal text-blue-200 border-l border-white/25 pl-3">Tools</span></a>
      <nav className="nav-links" aria-label="Main navigation"><a className="active" href="#calculator">SIP Calculator</a><a href="#how-it-works">How it works</a><a href="#faq">FAQs</a><a href="https://kuberzo.com/tools" target="_blank" rel="noreferrer">All tools</a></nav>
      <a className="nav-action" href="#history"><History size={16}/> Saved plans</a>
    </div></header>
    <div className="hero" id="top"><div className="shell"><div className="breadcrumb"><a href="https://kuberzo.com/" target="_blank" rel="noreferrer">Home</a><ChevronRight size={14}/><a href="https://kuberzo.com/tools" target="_blank" rel="noreferrer">Investment tools</a><ChevronRight size={14}/><span className="text-white">SIP calculator</span></div><div className="hero-content"><div><h1>Plan your SIP. <span className="text-[#81b8ff]">Build your future.</span></h1><p>Estimate the potential growth of your monthly investments. Explore different scenarios and find a plan that fits your goals.</p></div><div className="hero-note"><ShieldCheck size={19}/> No sign-up required</div></div></div></div>
    <main className="shell main">
      <section id="calculator" className="card calculator-grid">
        <div className="panel"><div className="flex gap-3 items-center"><div className="bg-blue-50 text-blue-600 rounded-xl p-3"><CalcIcon size={22}/></div><div><h2 className="section-heading">SIP calculator</h2><p className="small mt-1">Adjust your investment details</p></div></div>
          {fields.map(field=><Field key={field.key} field={field} value={raw[field.key]} onChange={change} error={errors[field.key]}/>)}
          <div className="actions"><button type="button" className="primary flex-1 sm:flex-none" onClick={save} disabled={!result||busy}><BookmarkPlus size={17}/>{busy?'Please wait…':'Save scenario'}</button><button type="button" className="secondary" onClick={reset}><RotateCcw size={16}/>Reset</button></div>
          <div className="status" role="status">{message}</div>{historyError&&<p className="error" role="alert">{historyError}</p>}
        </div>
        <div className="panel right-panel" aria-live="polite"><div className="result-head"><div><h2 className="section-heading">Your projected wealth</h2><p className="small mt-1">Based on your investment assumptions</p></div><TrendingUp className="text-blue-600" size={23}/></div>
          <div className="total-block"><div className="result-title">Total estimated value</div><div className="total" data-testid="total-value">{result?formatINR(result.total):'—'}</div><div className="result-sub">{result?'At the end of '+input.years+' '+(input.years===1?'year':'years'):'Enter valid values to calculate'}</div></div>
          <div className="split-view"><div className="donut" style={{'--pct':investedPct+'%',...(result?{}:{background:'#e2e8f0'})}} role="img" aria-label={result?'Invested principal '+investedPct.toFixed(1)+' percent of estimated total':'No valid estimate'}><div className="donut-center"><strong>{result?Math.round(100-investedPct)+'%':'—'}</strong><span className="text-xs text-slate-500">Growth share</span></div></div>
          <div className="legend"><div className="legend-row"><span className="dot" style={{background:'#2663eb'}}/><div><div className="legend-label">Total investment</div><div className="legend-value" data-testid="invested">{result?formatINR(result.invested):'—'}</div></div></div><div className="legend-row"><span className="dot" style={{background:'#24ad88'}}/><div><div className="legend-label">Estimated returns</div><div className="legend-value text-[#15946e]" data-testid="returns">{result?formatINR(result.returns):'—'}</div></div></div></div></div>
          <div className="notice"><Info size={17}/><span>These are illustrative estimates, not guaranteed returns. Actual mutual fund returns may vary with market conditions.</span></div>
        </div>
      </section>
      <div className="below-grid"><GrowthChart input={input} result={result}/><section id="history" className="card history-card"><div className="history-head"><div><h2 className="section-heading">Saved scenarios</h2><p className="small mt-1">{API?'Private guest history synced to database':'Stored on this browser'}</p></div><button type="button" className="icon-button" disabled={!history.length} onClick={exportCSV} aria-label="Download history CSV" title="Download history CSV"><Download size={18}/></button></div>
        <div className="history-body">{history.length===0?<div className="empty-history"><div className="empty-icon"><History size={22}/></div><strong className="text-slate-700">No saved scenarios yet</strong><p className="mt-1">Save your current SIP to compare plans later.</p></div>:history.map(item=><div className="history-row" key={item.id}><button type="button" className="history-load" onClick={()=>restore(item)}><strong>{formatINR(item.result.total)}</strong><span>{formatINR(item.input.amount)}/mo · {item.input.rate}% · {item.input.years} yr</span></button><button type="button" disabled={busy} className="icon-button" aria-label={'Delete saved scenario '+formatINR(item.result.total)} onClick={()=>remove(item.id)}><Trash2 size={15}/></button></div>)}</div>
      </section></div>
      <div className="learn"><section className="card learn-card" id="how-it-works"><h2 className="section-heading">How your SIP is calculated</h2><div className="step"><div className="step-icon"><Wallet size={19}/></div><div><strong>Set your monthly contribution</strong><p>Choose the amount you plan to invest regularly.</p></div></div><div className="step"><div className="step-icon"><SlidersHorizontal size={19}/></div><div><strong>Choose your assumed return</strong><p>Returns are compounded monthly using your annual rate divided by 12.</p></div></div><div className="step"><div className="step-icon"><CalendarDays size={19}/></div><div><strong>Choose the investment horizon</strong><p>The estimate assumes contributions at the beginning of every month, with no taxes or fees.</p></div></div></section>
        <section className="card learn-card faq" id="faq"><div className="flex items-center gap-2"><CircleHelp size={20} className="text-blue-600"/><h2 className="section-heading">Common questions</h2></div><details><summary>What is an SIP?</summary><p>A Systematic Investment Plan enables you to invest a fixed amount at regular intervals into a mutual fund.</p></details><details><summary>Are the estimated returns guaranteed?</summary><p>No. This calculator uses a constant hypothetical return. Actual mutual fund performance fluctuates and may be negative.</p></details><details><summary>Can I compare different investment plans?</summary><p>Yes. Change the inputs and save each scenario. Select a saved plan to load it again, or download your history as a CSV file.</p></details></section></div>
    </main>
    <footer className="footer"><div className="shell footer-inner"><div><div className="footer-title">Kuberzo SIP calculator</div><div className="mt-1">Independent internship assignment demo • Not an official Kuberzo product.</div></div><a href="https://kuberzo.com/" target="_blank" rel="noreferrer">Visit Kuberzo</a><span>Mutual fund investments are subject to market risks.</span></div></footer>
  </>;
}
