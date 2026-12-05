import React, { useEffect, useMemo, useState } from 'react';
import { ChittiPanel } from './Chitti.jsx';
import { Plus, ArrowLeft, Users, Wallet, CalendarDays, CheckCircle2, Circle, Trash2 } from 'lucide-react';

const KEY = 'tr-accountant-chitti-plan2-v1';
const TYPES = [
  { id: 'auto', te: 'ఆటో చిట్టి', en: 'Auto Chitti', detail: 'క్రమంగా ఆటోమేటిక్ సీరియల్' },
  { id: 'fixed', te: 'ఫిక్స్‌డ్ చిట్టి', en: 'Fixed Chitti', detail: 'స్థిర వాయిదా విధానం' },
  { id: 'manual', te: 'మాన్యువల్ చిట్టి', en: 'Manual Chitti', detail: 'మీరు నిర్ణయించే వాయిదాలు' },
  { id: 'local', te: 'లోకల్ చిట్టి', en: 'Local Chitti', detail: 'స్థానిక చిట్టి నిర్వహణ' }
];
const readPlans = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const money = n => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const today = () => new Date().toISOString().slice(0, 10);

function PlanTwo({ lang }) {
  const te = lang === 'te';
  const [plans, setPlans] = useState(readPlans);
  const [type, setType] = useState('');
  const [selected, setSelected] = useState('');
  const [draft, setDraft] = useState({ name: '', value: '', members: 0, duration: '', startDate: today(), monthly: '', profit: '', interest: '' });
  const [memberName, setMemberName] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(plans)); }, [plans]);
  const current = plans.find(p => p.id === selected);
  const collected = useMemo(() => (current?.members || []).reduce((s,m) => s + (m.payments || []).reduce((a,p) => a + Number(p.amount || 0), 0), 0), [current]);
  const update = next => setPlans(next);
  const create = () => {
    if (!type) return setNotice(te ? 'ముందుగా చిట్టి రకం ఎంచుకోండి' : 'Choose a Chitti type first');
    if (!draft.name.trim() || Number(draft.value) <= 0 || Number(draft.duration) <= 0) return setNotice(te ? 'పేరు, చిట్టి విలువ, నెలలు నమోదు చేయండి' : 'Enter plan name, chit value and duration');
    const plan = { id: crypto.randomUUID(), type, ...draft, members: [], createdAt: new Date().toISOString() };
    update([...plans, plan]); setSelected(plan.id); setType('');
    setDraft({ name: '', value: '', members: 0, duration: '', startDate: today(), monthly: '', profit: '', interest: '' });
  };
  const addMember = () => {
    if (!memberName.trim()) return setNotice(te ? 'సభ్యుడి పేరు నమోదు చేయండి' : 'Enter member name');
    const next = plans.map(p => p.id === selected ? { ...p, members: [...p.members, { id: crypto.randomUUID(), name: memberName.trim(), phone: memberPhone.trim(), taking: false, payments: [] }] } : p);
    update(next); setMemberName(''); setMemberPhone('');
  };
  const toggleTaking = id => update(plans.map(p => {
    if (p.id !== selected) return p;
    if (p.members.some(m => m.taking && m.id !== id)) { setNotice(te ? 'ఒక సైకిల్‌లో ఒక Taking మాత్రమే అనుమతి' : 'Only one Taking is allowed in a cycle'); return p; }
    return { ...p, members: p.members.map(m => ({ ...m, taking: m.id === id ? !m.taking : false })) };
  }));
  const addPayment = id => {
    const amount = window.prompt(te ? 'చెల్లించిన మొత్తం నమోదు చేయండి' : 'Enter amount paid');
    if (amount === null) return;
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 0) return setNotice(te ? 'సరైన మొత్తం నమోదు చేయండి' : 'Enter a valid amount');
    update(plans.map(p => p.id === selected ? { ...p, members: p.members.map(m => m.id === id ? { ...m, payments: [...m.payments, { id: crypto.randomUUID(), amount: value, date: today() }] } : m) } : p));
  };
  const label = id => TYPES.find(x => x.id === id)?.[te ? 'te' : 'en'] || id;
  return <section className="chittiPlanTwo">
    <div className="planTwoHeader"><div><b>{te ? 'Plan 2 · కొత్త చిట్టి డిజైన్' : 'Plan 2 · New Chitti Design'}</b><small>{te ? 'పాత Plan 1 డేటాకు సంబంధం లేని ప్రత్యేక పరీక్షా ప్లాన్' : 'Separate trial plan; Plan 1 data stays untouched'}</small></div><span className="planTwoTag">PLAN 2</span></div>
    {!current && <><div className="planTwoStats"><div><Wallet/><b>{plans.length}</b><small>{te ? 'ప్లాన్లు' : 'Plans'}</small></div><div><Users/><b>{plans.reduce((n,p)=>n+p.members.length,0)}</b><small>{te ? 'సభ్యులు' : 'Members'}</small></div><div><CheckCircle2/><b>₹{money(plans.reduce((n,p)=>n+p.members.reduce((a,m)=>a+m.payments.reduce((x,q)=>x+Number(q.amount||0),0),0),0))}</b><small>{te ? 'వసూలు' : 'Collected'}</small></div></div>
    {plans.map(p=><button className="planTwoCard" key={p.id} onClick={()=>setSelected(p.id)}><span><b>{p.name}</b><small>{label(p.type)} · {p.members.length} {te?'సభ్యులు':'members'} · {p.duration} {te?'నెలలు':'months'}</small></span><strong>₹{money(p.value)}</strong></button>)}
    <button className="planTwoAdd" onClick={()=>setType(type || 'choose')}><Plus size={19}/>{te ? 'కొత్త Plan 2 చిట్టి' : 'New Plan 2 Chitti'}</button>
    {type && <div className="planTwoForm"><div className="planTwoFormHead"><b>{te ? 'చిట్టి రకం ఎంచుకోండి' : 'Choose Chitti type'}</b><button onClick={()=>setType('')}>✕</button></div>
      <div className="planTwoTypes">{TYPES.map(x=><button key={x.id} className={type===x.id?'active':''} onClick={()=>setType(x.id)}><b>{te?x.te:x.en}</b><small>{x.detail}</small></button>)}</div>
      {type!=='choose'&&<><label>{te?'ప్లాన్ పేరు':'Plan name'}</label><input value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} placeholder={te?'పేరు':'Name'}/>
      <label>{te?'చిట్టి మొత్తం':'Chit value'}</label><input type="number" min="1" value={draft.value} onChange={e=>setDraft({...draft,value:e.target.value})}/>
      <label>{te?'సభ్యుల సంఖ్య (డిఫాల్ట్ 0)':'Member count (default 0)'}</label><input type="number" min="0" max="100" value={draft.members} onChange={e=>setDraft({...draft,members:e.target.value})}/>
      <label>{te?'నెలలు / వ్యవధి':'Duration / months'}</label><input type="number" min="1" value={draft.duration} onChange={e=>setDraft({...draft,duration:e.target.value})}/>
      <label>{te?'ప్రారంభ తేదీ':'Start date'}</label><input type="date" value={draft.startDate} onChange={e=>setDraft({...draft,startDate:e.target.value})}/>
      {type==='manual'&&<><label>{te?'మాసిక వాయిదా (మీరు నిర్ణయించండి)':'Monthly amount (your rule)'}</label><input type="number" value={draft.monthly} onChange={e=>setDraft({...draft,monthly:e.target.value})}/><label>{te?'లాభం':'Profit'}</label><input type="number" value={draft.profit} onChange={e=>setDraft({...draft,profit:e.target.value})}/><label>{te?'వడ్డీ':'Interest'}</label><input type="number" value={draft.interest} onChange={e=>setDraft({...draft,interest:e.target.value})}/></>}
      <button className="planTwoAdd" onClick={create}>{te?'ప్లాన్ సృష్టించు':'Create plan'}</button></>}
    </div>}
    </>}
    {current&&<><button className="planTwoBack" onClick={()=>setSelected('')}><ArrowLeft size={17}/>{te?'ప్లాన్లకు తిరిగి':'Back to plans'}</button><div className="planTwoDetail"><h3>{current.name}</h3><b>{label(current.type)} · ₹{money(current.value)}</b><div className="planTwoStats"><div><Users/><b>{current.members.length}</b><small>{te?'సభ్యులు':'Members'}</small></div><div><CalendarDays/><b>{current.duration}</b><small>{te?'నెలలు':'Months'}</small></div><div><Wallet/><b>₹{money(collected)}</b><small>{te?'వసూలు':'Collected'}</small></div></div>
      <div className="planTwoMemberAdd"><input value={memberName} onChange={e=>setMemberName(e.target.value)} placeholder={te?'సభ్యుడి పేరు':'Member name'}/><input value={memberPhone} onChange={e=>setMemberPhone(e.target.value)} placeholder={te?'ఫోన్ నంబర్':'Phone number'}/><button onClick={addMember}><Plus size={16}/>{te?'సభ్యుడిని చేర్చు':'Add member'}</button></div>
      {current.members.map(m=><div className="planTwoMember" key={m.id}><div><b>{m.name}</b><small>{m.phone||'—'} · {te?'చెల్లింపులు':'Payments'}: {m.payments.length} · ₹{money(m.payments.reduce((s,p)=>s+Number(p.amount||0),0))}</small></div><button onClick={()=>toggleTaking(m.id)}>{m.taking?'Taking':'Non-Taking'}</button><button onClick={()=>addPayment(m.id)}>{te?'పేమెంట్':'Payment'}</button></div>)}
      {!current.members.length&&<p className="planTwoEmpty">{te?'ఇంకా సభ్యులు లేరు':'No members yet'}</p>}
    </div></>}
    {notice&&<button className="planTwoNotice" onClick={()=>setNotice('')}>{notice} · ✕</button>}
  </section>;
}

export function ChittiChooser(props) {
  const [version, setVersion] = useState(() => localStorage.getItem('tr-accountant-chitti-version') || '1');
  const choose = value => { setVersion(value); localStorage.setItem('tr-accountant-chitti-version', value); };
  const te = props.lang === 'te';
  return <div className="chittiVersionShell">
    <div className="chittiVersionTabs" role="tablist" aria-label="Chitti plan versions">
      <button className={version==='1'?'active':''} onClick={()=>choose('1')}>{te?'Plan 1 · పాత ప్లాన్':'Plan 1 · Existing'}</button>
      <button className={version==='2'?'active':''} onClick={()=>choose('2')}>{te?'Plan 2 · కొత్త ప్లాన్':'Plan 2 · New'}</button>
    </div>
    {version==='1'?<ChittiPanel {...props}/>:<PlanTwo lang={props.lang}/>}
  </div>;
}
