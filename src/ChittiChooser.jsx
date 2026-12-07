import React, { useEffect, useMemo, useState } from 'react';
import { Plus, ArrowLeft, Users, Wallet, CalendarDays, CheckCircle2, Trash2 } from 'lucide-react';
import { jsPDF } from 'jspdf';
import * as pdfjsLib from 'pdfjs-dist';
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

async function compressPdfToLimit(file, limit) {
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  const attempts = [{ scale: 1.35, quality: 0.72 }, { scale: 1.15, quality: 0.65 }, { scale: 0.95, quality: 0.58 }, { scale: 0.8, quality: 0.5 }, { scale: 0.68, quality: 0.44 }];
  try {
    for (const attempt of attempts) {
      let output = null;
      for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
        const page = await pdf.getPage(pageNo);
        const viewport = page.getViewport({ scale: attempt.scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext('2d', { alpha: false });
        context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: context, viewport }).promise;
        const image = canvas.toDataURL('image/jpeg', attempt.quality);
        const [x1, y1, x2, y2] = page.view; const width = x2 - x1; const height = y2 - y1;
        if (!output) output = new jsPDF({ unit: 'pt', format: [width, height], compress: true });
        else output.addPage([width, height]);
        output.addImage(image, 'JPEG', 0, 0, width, height, undefined, 'FAST');
        canvas.width = 1; canvas.height = 1;
      }
      const blob = output.output('blob');
      if (blob.size <= limit) return new File([blob], file.name, { type: 'application/pdf' });
    }
    return null;
  } finally { await pdf.destroy(); }
}


const KEY = 'tr-accountant-chitti-plan2-v1';
const TYPES = [
  { id: 'auto', te: 'ఆటో చిట్టి', en: 'Auto Chitti', detail: 'క్రమంగా ఆటోమేటిక్ సీరియల్' },
  { id: 'fixed', te: 'ఫిక్స్‌డ్ చిట్టి', en: 'Fixed Chitti', detail: 'స్థిర వాయిదా విధానం' },
  { id: 'manual', te: 'మాన్యువల్ చిట్టి', en: 'Manual Chitti', detail: 'మీరు నిర్ణయించే వాయిదాలు' },
  { id: 'local', te: 'లోకల్ చిట్టి', en: 'Local Chitti', detail: 'స్థానిక చిట్టి నిర్వహణ' }
];
const readPlans = () => { try { const extras = JSON.parse(localStorage.getItem('trbook-extra-data') || '{}'); if (Array.isArray(extras.chittiPlan2)) return extras.chittiPlan2; const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } } };
const money = n => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const pTypeManual = type => type === 'manual';
const isMemberListFull = plan => { const limit = Number(plan?.memberCount ?? plan?.memberSlots?.length ?? 0); return limit > 0 && (plan?.members?.length || 0) >= limit; };
const today = () => new Date().toISOString().slice(0, 10);

function PlanTwo({ lang, initialPlans, onSavePlans }) {
  const te = lang === 'te';
  const [plans, setPlans] = useState(() => (Array.isArray(initialPlans) ? initialPlans : readPlans()).map(p => ({ ...p, status: p.status || 'running' })));
  const [type, setType] = useState('choose');
  const [activeTab, setActiveTab] = useState('new');
  const [selected, setSelected] = useState('');
  const [draft, setDraft] = useState({ name: '', value: '', members: 0, duration: '', startDate: today(), monthly: '', manualRegularAmount: '', localMode: 'manual', beforeTakingAmount: '', afterTakingAmount: '', profit: '', interest: '', autoCommission: '5000', autoPayoutIncrementPercent: '1', autoMonthlyInterest: '1000' });
  const [memberName, setMemberName] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [contactBusy, setContactBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [editingMember, setEditingMember] = useState('');
  const [candidateDetailsFor, setCandidateDetailsFor] = useState('');
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editTaking, setEditTaking] = useState('non-taking');
  const [paymentFor, setPaymentFor] = useState('');
  const [paymentMode, setPaymentMode] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentAttachment, setPaymentAttachment] = useState(null);
  const [historyFor, setHistoryFor] = useState('');
  const [editingPlan, setEditingPlan] = useState('');
  const [editPlanDraft, setEditPlanDraft] = useState({});
  const [confirmDeletePlan, setConfirmDeletePlan] = useState('');
  const [confirmPermanentDeleteId, setConfirmPermanentDeleteId] = useState('');
  const [importFromCompletedId, setImportFromCompletedId] = useState('');
  const [showImportMembers, setShowImportMembers] = useState(false);
  const [importedMembers, setImportedMembers] = useState([]);
  const [selectedImportedMemberIds, setSelectedImportedMemberIds] = useState([]);
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(plans)); onSavePlans?.(plans); }, [plans]);
  const current = plans.find(p => p.id === selected);
  const autoMonthlyAmount = Number(draft.value) > 0 && Number(draft.members) > 0 ? Number(draft.value) / Number(draft.members) : 0;
  const autoPlanMonthlyAmount = Number(current?.value || 0) / Math.max(1, Number(current?.memberCount || current?.members?.length || 1));
  const startPlanEdit = plan => {
    setEditingPlan(plan.id);
    setEditPlanDraft({ name: plan.name || '', value: plan.value || '', duration: plan.duration || '', startDate: plan.startDate || today(), monthly: plan.monthly || '', profit: plan.profit || '', interest: plan.interest || '' });
    setConfirmDeletePlan('');
  };
  const savePlanEdit = id => {
    if (!editPlanDraft.name?.trim() || Number(editPlanDraft.value) <= 0 || Number(editPlanDraft.duration) <= 0) return setNotice(te ? 'పేరు, చిట్టి మొత్తం, నెలలు సరిగా నమోదు చేయండి' : 'Enter a valid plan name, chit value and duration');
    update(plans.map(p => p.id === id ? { ...p, ...editPlanDraft, name: editPlanDraft.name.trim() } : p));
    setEditingPlan('');
  };
  const deletePlan = id => {
    update(plans.filter(p => p.id !== id));
    if (selected === id) setSelected('');
    setEditingPlan(''); setConfirmDeletePlan('');
  };
  const collected = useMemo(() => (current?.members || []).reduce((s,m) => s + (m.payments || []).reduce((a,p) => a + Number(p.amount || 0), 0), 0), [current]);
  const update = next => setPlans(next);
  const create = () => {
    if (!type) return setNotice(te ? 'ముందుగా చిట్టి రకం ఎంచుకోండి' : 'Choose a Chitti type first');
    if (!draft.name.trim() || Number(draft.value) <= 0 || Number(draft.duration) <= 0) return setNotice(te ? 'పేరు, చిట్టి విలువ, నెలలు నమోదు చేయండి' : 'Enter plan name, chit value and duration');
    const requestedMemberCount = Math.max(0, Math.min(100, Number.parseInt(draft.members, 10) || 0));
    const startingMembers = importedMembers.filter(m => selectedImportedMemberIds.includes(m.sourceId)).map((m, index) => ({ id: crypto.randomUUID(), slotNo: index + 1, name: m.name || '', phone: m.phone || '', taking: false, takingUsed: false, payments: [] }));
    const finalMemberCount = Math.max(requestedMemberCount, startingMembers.length);
    const plan = { id: crypto.randomUUID(), type, ...draft, monthly: type === 'auto' ? (Number(draft.value) / Math.max(1, Number(draft.members) || 1)) : draft.monthly, manualRegularAmount: Number(draft.manualRegularAmount || draft.monthly || 0), localMode: draft.localMode || 'manual', profit: Number(draft.profit || 0), interest: Number(draft.interest || 0), autoCommission: Number(draft.autoCommission || 0), autoPayoutIncrementPercent: Number(draft.autoPayoutIncrementPercent || 0), autoMonthlyInterest: Number(draft.autoMonthlyInterest || 0), status: 'new', memberCount: finalMemberCount, memberSlots: Array.from({ length: finalMemberCount }, (_, index) => ({ slotNo: index + 1 })), members: startingMembers, createdAt: new Date().toISOString() };
    update([...plans, plan]); setSelected(plan.id); setType('');
    setDraft({ name: '', value: '', members: 0, duration: '', startDate: today(), monthly: '', manualRegularAmount: '', localMode: 'manual', beforeTakingAmount: '', afterTakingAmount: '', profit: '', interest: '', autoCommission: '5000', autoPayoutIncrementPercent: '1', autoMonthlyInterest: '1000' });
    setImportedMembers([]);
    setSelectedImportedMemberIds([]);
    setImportFromCompletedId('');
  };
  const importMemberContact = async () => {
    setContactBusy(true);
    try {
      let contact;
      if (window.Capacitor?.isNativePlatform?.()) {
        const { Contacts } = await import('@skektec/capacitor-contacts');
        contact = await Contacts.pickContact();
      } else if (typeof navigator.contacts?.select === 'function') {
        const selected = await navigator.contacts.select(['name', 'tel'], { multiple: false });
        if (selected?.length) {
          setMemberName(selected[0].name?.[0] || memberName);
          setMemberPhone(selected[0].tel?.[0] || '');
        }
        return;
      } else {
        setNotice(te ? 'ఈ బ్రౌజర్‌లో Contacts Import అందుబాటులో లేదు. Android APKలో ప్రయత్నించండి.' : 'Contact import is not supported in this browser. Try the Android app.');
        return;
      }
      const phone = (contact?.phoneNumbers || contact?.phones || []).find(x => x?.value)?.value || '';
      const name = contact?.displayName || [contact?.name?.givenName, contact?.name?.middleName, contact?.name?.familyName].filter(Boolean).join(' ');
      if (!phone) {
        setNotice(te ? 'ఎంచుకున్న కాంటాక్ట్‌లో ఫోన్ నంబర్ లేదు' : 'The selected contact has no phone number');
        return;
      }
      if (name) setMemberName(name);
      setMemberPhone(phone);
    } catch (error) {
      const message = String(error?.message || error || '');
      if (!message.includes('0006') && !/cancel/i.test(message)) setNotice(te ? 'కాంటాక్ట్ తీసుకోలేకపోయాం. Contacts అనుమతి ఇవ్వండి.' : 'Could not import contact. Please allow Contacts permission.');
    } finally {
      setContactBusy(false);
    }
  };
  const addMember = () => {
    const memberLimit = Number(current?.memberCount ?? current?.memberSlots?.length ?? 0);
    if (isMemberListFull(current)) return setNotice(te ? `నిర్ణయించిన ${memberLimit} మంది సభ్యులు ఇప్పటికే చేర్చబడ్డారు` : `The planned ${memberLimit} member slots are already filled`);
    if (!memberName.trim()) return setNotice(te ? 'సభ్యుడి పేరు నమోదు చేయండి' : 'Enter member name');
    const next = plans.map(p => { if (p.id !== selected) return p; const members = p.members || []; const slots = Array.isArray(p.memberSlots) ? p.memberSlots : Array.from({ length: Number(p.memberCount || 0) }, (_, index) => ({ slotNo: index + 1 })); const occupied = new Set(members.map(m => Number(m.slotNo)).filter(Boolean)); const slotNo = slots.find(slot => !occupied.has(Number(slot.slotNo)))?.slotNo || members.length + 1; return { ...p, memberSlots: slots, members: [...members, { id: crypto.randomUUID(), slotNo, name: memberName.trim(), phone: memberPhone.trim(), taking: false, payments: [] }] }; });
    update(next); setMemberName(''); setMemberPhone('');
  };
  const toggleTaking = id => update(plans.map(p => {
    if (p.id !== selected) return p;
    const target = p.members.find(m => m.id === id);
    if (target && !target.taking && target.takingUsed) { setNotice(te ? 'ఈ సభ్యుడు ఈ సైకిల్‌లో ఇప్పటికే చిట్టి తీసుకున్నారు' : 'This member has already taken the chit in this cycle'); return p; }
    if (p.members.some(m => m.taking && m.id !== id)) { setNotice(te ? 'ఒక సైకిల్‌లో ఒక Taking మాత్రమే అనుమతి' : 'Only one Taking is allowed in a cycle'); return p; }
    return { ...p, members: p.members.map(m => m.id === id ? { ...m, taking: !m.taking, takingUsed: m.taking ? m.takingUsed : true, takingDate: m.taking ? (m.takingDate || '') : (m.takingDate || today()) } : m) };
  }));
  const openMemberEdit = member => {
    setEditingMember(member.id); setEditName(member.name || ''); setEditPhone(member.phone || ''); setEditTaking(member.taking ? 'taking' : member.takingUsed ? 'taken' : 'non-taking');
  };
  const saveMemberEdit = id => {
    if (!editName.trim()) return setNotice(te ? 'సభ్యుడి పేరు నమోదు చేయండి' : 'Enter member name');
    const plan = plans.find(p => p.id === selected);
    if (!plan) return setNotice(te ? 'చిట్టి కనబడలేదు' : 'Chitti plan not found');
    const targetMember = plan.members.find(m => m.id === id);
    if (!targetMember) return setNotice(te ? 'సభ్యుడు కనబడలేదు' : 'Member not found');
    if (targetMember.takingUsed && editTaking === 'taking' && !targetMember.taking) {
      return setNotice(te ? 'ఈ సభ్యుడు ఈ చిట్టి సైకిల్‌లో ఇప్పటికే Taking ఉపయోగించారు' : 'This member has already used their Taking in this Chitti cycle');
    }
    if (editTaking === 'taking' && plan.members.some(m => m.id !== id && m.taking)) {
      return setNotice(te ? 'ఇప్పటికే మరొక సభ్యుడు Taking లో ఉన్నారు' : 'Another member is already marked Taking');
    }
    const nextPlans = plans.map(p => p.id !== selected ? p : {
      ...p,
      members: p.members.map(m => {
        if (m.id !== id) return m;
        const taking = editTaking === 'taking';
        const takingUsed = Boolean(m.takingUsed || editTaking === 'taken' || taking);
        return { ...m, name: editName.trim(), phone: editPhone.trim(), taking, takingUsed, takingDate: taking ? (m.takingDate || today()) : (m.takingDate || '') };
      })
    });
    update(nextPlans);
    setEditingMember('');
    setNotice(te ? 'సభ్యుడి వివరాలు సేవ్ అయ్యాయి' : 'Member details saved');
  };
  const openPayment = id => {
    setPaymentFor(paymentFor === id ? '' : id); setPaymentMode(''); setPaymentAmount(''); setPaymentAttachment(null);
  };
  const savePayment = id => {
    const value = Number(paymentAmount);
    if (!paymentMode) return setNotice(te ? 'పేమెంట్ మోడ్ ఎంచుకోండి' : 'Choose a payment mode');
    if (paymentAmount.trim() === '' || !Number.isFinite(value) || value <= 0) return setNotice(te ? 'సరైన మొత్తం నమోదు చేయండి' : 'Enter a valid amount');
    update(plans.map(p => p.id === selected ? { ...p, members: p.members.map(m => m.id === id ? { ...m, payments: [...(m.payments || []), { id: crypto.randomUUID(), amount: value, mode: paymentMode, date: today(), attachment: paymentAttachment || null }] } : m) } : p));
    setPaymentFor(''); setPaymentMode(''); setPaymentAmount(''); setPaymentAttachment(null);
  };
  const deletePayment = (memberId, paymentId, fallbackIndex) => {
    const confirmed = window.confirm(te ? 'ఈ పేమెంట్ హిస్టరీ ఎంట్రీని తొలగించాలా?' : 'Delete this payment history entry?');
    if (!confirmed) return;
    update(plans.map(p => p.id !== selected ? p : {
      ...p,
      members: p.members.map(m => {
        if (m.id !== memberId) return m;
        const payments = [...(m.payments || [])];
        const index = paymentId ? payments.findIndex(item => item.id === paymentId) : fallbackIndex;
        if (index < 0 || index >= payments.length) return m;
        payments.splice(index, 1);
        return { ...m, payments };
      })
    }));
  };
  const moveScheduleMember = (memberId, direction) => {
    if (current?.type !== 'manual') return;
    const ids = current.members.map(m => m.id);
    const order = [...(current.scheduleOrder || ids)].filter(id => ids.includes(id));
    ids.forEach(id => { if (!order.includes(id)) order.push(id); });
    const index = order.indexOf(memberId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    update(plans.map(p => p.id === selected ? { ...p, scheduleOrder: order } : p));
  };
  const serialSchedule = current ? (() => {
    const ids = current.members.map(m => m.id);
    const order = [...(current.scheduleOrder || ids)].filter(id => ids.includes(id));
    ids.forEach(id => { if (!order.includes(id)) order.push(id); });
    const byId = new Map(current.members.map(m => [m.id, m]));
    const start = new Date((current.startDate || today()) + 'T12:00:00');
    return order.map((id, index) => {
      const date = new Date(start);
      const day = date.getDate();
      date.setDate(1);
      date.setMonth(date.getMonth() + index);
      const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
      date.setDate(Math.min(day, lastDay));
      return { member: byId.get(id), serial: index + 1, date: date.toISOString().slice(0, 10) };
    }).filter(x => x.member);
  })() : [];
  const autoSchedule = current?.type === 'auto' ? serialSchedule.map(slot => {
    const chitValue = Number(current.value || 0);
    const commission = Number(current.autoCommission ?? 5000);
    const incrementPercent = Number(current.autoPayoutIncrementPercent ?? 1);
    const monthlyInterest = Number(current.autoMonthlyInterest ?? 1000);
    const grossAmount = chitValue + (chitValue * incrementPercent / 100 * (slot.serial - 1));
    const remainingMonths = Math.max(0, Number(current.duration || current.memberCount || 0) - slot.serial);
    return { ...slot, grossAmount, commission, netAmount: Math.max(0, grossAmount - commission), monthlyPrincipal: autoPlanMonthlyAmount, monthlyInterest, monthlyAfterTaking: autoPlanMonthlyAmount + monthlyInterest, remainingMonths };
  }) : [];
  const localToday = new Date();
  const currentMonthKey = `${localToday.getFullYear()}-${String(localToday.getMonth()+1).padStart(2,'0')}`;
  const dueDate = new Date(localToday.getFullYear(), localToday.getMonth(), 5);
  const dueDayReached = localToday >= dueDate;
  const planStart = current ? new Date((current.startDate || today()) + 'T00:00:00') : localToday;
  const planMonthIndex = (localToday.getFullYear()-planStart.getFullYear())*12 + localToday.getMonth()-planStart.getMonth();
  const autoMemberDue = member => {
    if (!current || current.type !== 'auto' || planMonthIndex < 0 || planMonthIndex >= Number(current.duration || current.memberCount || 0)) return { amount:0, paid:0, pending:0, active:false };
    const principal = Number(current.monthly || autoPlanMonthlyAmount || 0);
    const takenMonth = member.takingDate ? member.takingDate.slice(0,7) : '';
    const interestApplies = Boolean(member.takingUsed && takenMonth && takenMonth < currentMonthKey);
    const amount = principal + (interestApplies ? Number(current.autoMonthlyInterest ?? 1000) : 0);
    const paid = (member.payments || []).filter(p => String(p.date || '').slice(0,7) === currentMonthKey).reduce((sum,p)=>sum+Number(p.amount||0),0);
    return { amount, paid, pending:Math.max(0,amount-paid), active:true };
  };
  const label = id => TYPES.find(x => x.id === id)?.[te ? 'te' : 'en'] || id;
  const visiblePlans = plans.filter(p => (p.status || 'running') === activeTab);
  const setPlanStatus = (id, status) => update(plans.map(p => p.id === id ? { ...p, status, ...(status === 'completed' ? { completedAt: new Date().toISOString() } : {}) } : p));
  const undoCompletedPlan = id => {
    update(plans.map(p => p.id === id ? { ...p, status: 'running' } : p));
    setActiveTab('running');
    setNotice(te ? 'చిట్టి మళ్లీ Running లోకి మార్చబడింది' : 'Chitti moved back to Running');
  };
  const createPlanFromCompleted = plan => {
    const copy = {
      ...plan,
      id: crypto.randomUUID(),
      name: (plan.name || (te ? 'చిట్టి' : 'Chitti')) + (te ? ' - కొత్తది' : ' - New'),
      status: 'new',
      members: [],
      memberSlots: Array.from({ length: Number(plan.memberCount || 0) }, (_, index) => ({ slotNo: index + 1 })),
      createdAt: new Date().toISOString(),
      completedAt: undefined
    };
    update([...plans, copy]);
    setActiveTab('new');
    setSelected(copy.id);
    setEditingPlan('');
    setNotice(te ? 'కొత్త చిట్టి ప్లాన్ సృష్టించబడింది' : 'New Chitti plan created');
  };
  return <section className="chittiPlanTwo">
    <div className="chittiStatusTabs" style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:8,marginBottom:16}}>
      {['new','running','completed'].map((key,index)=>{
        const palette=[
          {active:'#218653',soft:'#E5F7EB',border:'#9BD5B0',text:'#176B40'},
          {active:'#EF8B22',soft:'#FFF3E0',border:'#FFCC80',text:'#A95708'},
          {active:'#6B7280',soft:'#F1F3F5',border:'#C7CDD4',text:'#4B5563'}
        ][index];
        return <button key={key} type="button" aria-pressed={activeTab===key} onClick={()=>{setActiveTab(key);setSelected('');setType(key==='new'?'choose':'')}} style={{minHeight:36,padding:'5px 3px',borderRadius:9,border:'1px solid '+(activeTab===key?palette.active:palette.border),background:activeTab===key?palette.active:palette.soft,color:activeTab===key?'#FFFFFF':palette.text,fontWeight:800,fontSize:'clamp(10px,2.8vw,12px)',lineHeight:1.2,boxShadow:activeTab===key?'0 2px 6px '+palette.border:'none',opacity:1}}>{te?['కొత్త చిట్టి సృష్టించు','నడుస్తున్న చిట్టీలు','పూర్తయిన చిట్టీలు'][index]:['Create New Chitti',"Running Chitti's","Completed Chitti's"][index]}</button>;
      })}
    </div>
    {!current && <><div className="planTwoStats"><div><Wallet/><b>{visiblePlans.length}</b><small>{te ? 'చిట్టీలు' : 'Plans'}</small></div><div><Users/><b>{visiblePlans.reduce((n,p)=>n+(p.members||[]).length,0)}</b><small>{te ? 'సభ్యులు' : 'Members'}</small></div><div><CheckCircle2/><b>₹{money(visiblePlans.reduce((n,p)=>n+(p.members||[]).reduce((a,m)=>a+(m.payments||[]).reduce((x,q)=>x+Number(q.amount||0),0),0),0))}</b><small>{te ? 'వసూలు' : 'Collected'}</small></div></div>
    {visiblePlans.length===0&&<div style={{textAlign:'center',padding:'22px 12px',color:'#718096',fontWeight:600}}>{activeTab==='new'?(te?'కొత్త చిట్టి ప్లాన్ సృష్టించండి':'Create a new Chitti plan'):activeTab==='running'?(te?'రన్నింగ్ చిట్టీలు లేవు':'No running Chitti plans'):(te?'పూర్తైన చిట్టీలు లేవు':"No Completed Chitti's")}</div>}
    {visiblePlans.map(p=><div className={'planTwoCard '+(p.status==='completed'?'planTwoCompletedCard':'')} key={p.id}>{p.status==='completed'?<><div className="planTwoCompletedInfo"><b>{p.name}</b><small>{label(p.type)} · {(p.members||[]).length}/{Number(p.memberCount ?? (p.members||[]).length)} {te?'సభ్యులు':'Members'} · {p.completedAt?new Date(p.completedAt).toLocaleDateString(te?'te-IN':'en-IN'):(p.endDate||p.startDate||'—')}</small></div><div className="planTwoCompletedActions"><button type="button" className="planTwoCardUndo" onClick={()=>undoCompletedPlan(p.id)}>↶ Undo</button><button type="button" className="planTwoPermanentDelete" onClick={()=>setConfirmPermanentDeleteId(p.id)}>{te?'Permanent Delete':'Permanent Delete'}</button></div></>:<button type="button" className="planTwoCardOpen" onClick={()=>setSelected(p.id)}><span><b>{p.name}</b><small>{label(p.type)} · {(p.members||[]).length}/{Number(p.memberCount ?? (p.members||[]).length)} {te?'సభ్యులు':'members'} · {p.duration} {te?'నెలలు':'months'}</small></span><strong>₹{money(p.value)}</strong></button>}{confirmPermanentDeleteId===p.id&&<div className="planTwoPermanentConfirm"><b>{te?'ఈ పూర్తయిన చిట్టీ మరియు దాని సభ్యులు, చెల్లింపుల వివరాలు శాశ్వతంగా తొలగిపోతాయి. కొనసాగించాలా?':'Permanently delete this completed Chitti, its members and payment history? This cannot be undone.'}</b><div><button type="button" onClick={()=>{deletePlan(p.id);setConfirmPermanentDeleteId('');setSelected('');}}>{te?'అవును, శాశ్వతంగా తొలగించు':'Yes, permanently delete'}</button><button type="button" onClick={()=>setConfirmPermanentDeleteId('')}>{te?'రద్దు':'Cancel'}</button></div></div>}</div>)}
    {editingPlan && <div className="planTwoForm"><div className="planTwoFormHead"><b>{te?'చిట్టి వివరాలు మార్చండి':'Edit Chitti details'}</b><button onClick={()=>{setEditingPlan('');setConfirmDeletePlan('')}}>✕</button></div>
      <label>{te?'చిట్టి పేరు':'Chitti name'}</label><input value={editPlanDraft.name||''} onChange={e=>setEditPlanDraft({...editPlanDraft,name:e.target.value})}/>
      <label>{te?'చిట్టి మొత్తం':'Chit value'}</label><input type="number" min="1" value={editPlanDraft.value||''} onChange={e=>setEditPlanDraft({...editPlanDraft,value:e.target.value})}/>
      <label>{te?'నెలలు / వ్యవధి':'Duration / months'}</label><input type="number" min="1" value={editPlanDraft.duration||''} onChange={e=>setEditPlanDraft({...editPlanDraft,duration:e.target.value})}/>
      <label>{te?'ప్రారంభ తేదీ':'Start date'}</label><input type="date" value={editPlanDraft.startDate||''} onChange={e=>setEditPlanDraft({...editPlanDraft,startDate:e.target.value})}/>
      {pTypeManual(plans.find(p=>p.id===editingPlan)?.type)&&<><label>{te?'మాసిక వాయిదా':'Monthly amount'}</label><input type="number" value={editPlanDraft.monthly||''} onChange={e=>setEditPlanDraft({...editPlanDraft,monthly:e.target.value})}/><label>{te?'లాభం':'Profit'}</label><input type="number" value={editPlanDraft.profit||''} onChange={e=>setEditPlanDraft({...editPlanDraft,profit:e.target.value})}/><label>{te?'వడ్డీ':'Interest'}</label><input type="number" value={editPlanDraft.interest||''} onChange={e=>setEditPlanDraft({...editPlanDraft,interest:e.target.value})}/></>}
      <button className="planTwoAdd" onClick={()=>savePlanEdit(editingPlan)}>{te?'వివరాలు సేవ్ చేయి':'Save details'}</button>
      {confirmDeletePlan===editingPlan ? <div className="planTwoDeleteConfirm"><b>{te?'ఈ చిట్టిని పూర్తిగా తొలగించాలా?':'Delete this Chitti and its saved details?'}</b><div className="planTwoEditActions"><button onClick={()=>deletePlan(editingPlan)}>{te?'అవును, Delete':'Yes, delete'}</button><button onClick={()=>setConfirmDeletePlan('')}>{te?'వద్దు':'Cancel'}</button></div></div> : <button className="planTwoDeleteButton" onClick={()=>setConfirmDeletePlan(editingPlan)}>{te?'చిట్టిని Delete చేయి':'Delete Chitti'}</button>}
    </div>}
    {activeTab==='new'&&!type&&<button className="planTwoAdd" onClick={()=>setType('choose')}><Plus size={19}/>{te ? 'కొత్త చిట్టి' : 'New Chitti'}</button>}
    {type && <div role="dialog" aria-modal="true" className="planTwoModalOverlay" style={{position:'fixed',inset:0,zIndex:10000,background:'rgba(5,18,38,.58)',display:'flex',alignItems:'center',justifyContent:'center',padding:14,boxSizing:'border-box'}}><div className="planTwoForm" style={{width:'100%',maxWidth:560,maxHeight:'88dvh',overflowY:'auto',margin:0,boxSizing:'border-box',background:'#fff',borderRadius:18,boxShadow:'0 18px 50px rgba(0,0,0,.28)'}}><div className="planTwoFormHead"><b>{type==='choose'?(te ? 'చిట్టి రకం ఎంచుకోండి' : 'Choose Chitti type'):(te?'ప్లాన్ వివరాలు':'Plan details')}</b><button type="button" onClick={()=>setType('')}>✕</button></div>
      {type==='choose'&&<div className="planTwoTypes">{TYPES.map(x=><button key={x.id} className={type===x.id?'active':''} onClick={()=>setType(x.id)}><b>{te?x.te:x.en}</b><small>{x.detail}</small></button>)}</div>}
      {type!=='choose'&&<><label>{te?'ప్లాన్ పేరు':'Plan name'}</label><input value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} placeholder={te?'పేరు':'Name'}/>
      <label>{te?'చిట్టి మొత్తం':'Chit value'}</label><input type="number" min="1" value={draft.value} onChange={e=>setDraft({...draft,value:e.target.value})}/>
      {type==='auto'&&<div style={{marginTop:9,padding:'10px 12px',border:'1px solid #c9dff1',borderRadius:10,background:'#eef7ff',display:'grid',gap:9}}><div><div style={{fontSize:13,fontWeight:700,color:'#35617f'}}>{te?'ప్రతి సభ్యుడి నెలవారీ అసలు కిస్తీ':'Monthly principal per member'}</div><div style={{fontSize:20,fontWeight:800,color:'#176eb9'}}>₹{money(autoMonthlyAmount)}</div><small style={{color:'#64748b'}}>{te?'చిట్టి మొత్తం ÷ సభ్యుల సంఖ్య':'Chit value ÷ member count'}</small></div><div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:9}}><div><label>{te?'ఒక్కసారి కమిషన్ / వ్యక్తి':'One-time commission / member'}</label><input type="number" min="0" value={draft.autoCommission} onChange={e=>setDraft(prev=>({...prev,autoCommission:e.target.value}))} style={{width:'100%',boxSizing:'border-box'}}/></div><div><label>{te?'ప్రతి నెల పెరుగుదల (%)':'Monthly payout increase (%)'}</label><input type="number" min="0" step="0.1" value={draft.autoPayoutIncrementPercent} onChange={e=>setDraft(prev=>({...prev,autoPayoutIncrementPercent:e.target.value}))} style={{width:'100%',boxSizing:'border-box'}}/></div><div><label>{te?'తీసుకున్న తర్వాత నెలవారీ వడ్డీ':'Monthly interest after taking'}</label><input type="number" min="0" value={draft.autoMonthlyInterest} onChange={e=>setDraft(prev=>({...prev,autoMonthlyInterest:e.target.value}))} style={{width:'100%',boxSizing:'border-box'}}/></div><div><label>{te?'తీసుకున్న తర్వాత నెలవారీ కిస్తీ':'Monthly due after taking'}</label><div style={{padding:'10px 8px',border:'1px solid #c9dff1',borderRadius:8,fontWeight:800,color:'#176eb9'}}>₹{money(autoMonthlyAmount+Number(draft.autoMonthlyInterest||0))}</div></div></div><small style={{color:'#64748b'}}>{te?'పంపిణీ మొత్తం ప్రతి నెల చిట్టి విలువపై నిర్ణయించిన శాతంతో పెరుగుతుంది. కమిషన్ ఒక్కసారి మాత్రమే తీసివేయబడుతుంది.':'Payout increases monthly by the selected percentage of the chit value. Commission is deducted once.'}</small></div>}
      {type!=='auto'&&<><div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr)',gap:10,alignItems:'start',marginTop:10}}><div style={{minWidth:0}}><label>{te?'ఎత్తకముందు నెలవారీ కిస్తీ':'Monthly payment before taking'}</label><input type="number" min="0" value={draft.beforeTakingAmount} onChange={e=>setDraft(prev=>({...prev,beforeTakingAmount:e.target.value}))} placeholder="₹" style={{width:'100%',boxSizing:'border-box'}}/></div><div style={{minWidth:0}}><label>{te?'ఎత్తుకున్న తర్వాత నెలవారీ కిస్తీ':'Monthly payment after taking'}</label><input type="number" min="0" value={draft.afterTakingAmount} onChange={e=>setDraft(prev=>({...prev,afterTakingAmount:e.target.value}))} placeholder="₹" style={{width:'100%',boxSizing:'border-box'}}/></div></div><small style={{display:'block',marginTop:5,color:'#64748b'}}>{te?'ఎత్తుకున్న తర్వాతి నెల నుంచి చిట్టి చివరి నెల వరకు రెండో మొత్తం వర్తిస్తుంది':'The after-taking amount applies from the month after taking through the final month.'}</small></>}
      <div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr)',gap:10,alignItems:'end',marginTop:10}}><div style={{minWidth:0}}><label>{te?'సభ్యుల సంఖ్య':'Member count'}</label><input type="number" min="0" max="100" value={draft.members} onChange={e=>{const members=e.target.value;setDraft(prev=>({...prev,members,duration:members}));}} style={{width:'100%',boxSizing:'border-box'}}/></div><div style={{minWidth:0}}><label>{te?'నెలలు / వ్యవధి':'Duration / months'}</label><input type="number" min="1" value={draft.duration} onChange={e=>setDraft(prev=>({...prev,duration:e.target.value}))} style={{width:'100%',boxSizing:'border-box'}}/></div></div>
      <div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1.2fr)',gap:10,alignItems:'end',marginTop:10}}><div style={{minWidth:0}}><label>{te?'ప్రారంభ తేదీ':'Start date'}</label><input type="date" value={draft.startDate} onChange={e=>setDraft({...draft,startDate:e.target.value})} style={{width:'100%',boxSizing:'border-box',padding:'10px 8px',fontSize:14}}/></div><button type="button" onClick={()=>setShowImportMembers(v=>!v)} style={{minWidth:0,width:'100%',height:44,marginBottom:0}}>{te?'సభ్యులను దిగుమతి చేయి':'Import Members'}</button></div>
      {showImportMembers&&<div className="planTwoImportPanel"><label>{te?"Closed Chitti's నుంచి సభ్యుల జాబితా దిగుమతి చేయండి":"Import Members List from Closed Chitti's"}</label><select value={importFromCompletedId} onChange={e=>{const id=e.target.value;setImportFromCompletedId(id);const source=plans.find(p=>p.id===id&&p.status==='completed');const people=(source?.members||[]).map((m,index)=>({sourceId:String(m.id||index),name:m.name||'',phone:m.phone||''}));setImportedMembers(people);setSelectedImportedMemberIds([]);}}><option value="">{te?"Closed Chitti ఎంచుకోండి":"Select a Closed Chitti"}</option>{plans.filter(p=>p.status==='completed').map(p=><option key={p.id} value={p.id}>{p.name} · {(p.members||[]).length} {te?'సభ్యులు':'members'}</option>)}</select>{importFromCompletedId&&<><label className="planTwoImportAll"><input type="checkbox" checked={importedMembers.length>0&&selectedImportedMemberIds.length===importedMembers.length} onChange={e=>setSelectedImportedMemberIds(e.target.checked?importedMembers.map(m=>m.sourceId):[])}/><b>{te?'అందరినీ ఒకేసారి ఎంచుకోండి':'Select all members'}</b></label><div className="planTwoImportPeople">{importedMembers.map((m,index)=><label className="planTwoImportPerson" key={m.sourceId}><input type="checkbox" checked={selectedImportedMemberIds.includes(m.sourceId)} onChange={e=>setSelectedImportedMemberIds(prev=>e.target.checked?[...prev,m.sourceId]:prev.filter(id=>id!==m.sourceId))}/><span><b>{m.name||((te?'సభ్యుడు ':'Member ')+(index+1))}</b><small>{m.phone||'—'}</small></span></label>)}</div><div className="planTwoImportSummary">{te?selectedImportedMemberIds.length+' మంది ఎంపికయ్యారు':selectedImportedMemberIds.length+' members selected'}</div></>}</div>}
      {type==='manual'&&<div style={{display:'grid',gap:8,padding:10,border:'1px solid #cfe0ef',borderRadius:10,background:'#f5faff'}}><label>{te?'మొదటి సభ్యుడి Regular Amount':'First member Regular Amount'}</label><input type="number" min="0" value={draft.manualRegularAmount} onChange={e=>setDraft(prev=>({...prev,manualRegularAmount:e.target.value,monthly:e.target.value}))} placeholder="₹"/><small>{te?'ఈ మొత్తం మిగతా సభ్యులందరికీ ఆటోమేటిక్‌గా వర్తిస్తుంది':'This amount automatically applies to all remaining members'}</small><div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}><div><label>{te?'లాభం':'Profit'}</label><input type="number" min="0" value={draft.profit} onChange={e=>setDraft({...draft,profit:e.target.value})}/></div><div><label>{te?'వడ్డీ':'Interest'}</label><input type="number" min="0" value={draft.interest} onChange={e=>setDraft({...draft,interest:e.target.value})}/></div></div></div>}
      {type==='local'&&<div style={{display:'grid',gap:7,padding:10,border:'1px solid #cfe0ef',borderRadius:10,background:'#f5faff'}}><label>{te?'Local Chitti విధానం':'Local Chitti mode'}</label><select value={draft.localMode} onChange={e=>setDraft({...draft,localMode:e.target.value})}><option value="manual">{te?'Manual':'Manual'}</option><option value="auto">{te?'Auto':'Auto'}</option></select><label>{te?'నెలవారీ మొత్తం':'Monthly amount'}</label><input type="number" min="0" value={draft.monthly} onChange={e=>setDraft({...draft,monthly:e.target.value})}/></div>}
      <div style={{display:'flex',gap:9,marginTop:14}}><button type="button" onClick={()=>setType('choose')} style={{flex:1}}>{te?'వెనక్కి':'Back'}</button><button className="planTwoAdd" onClick={create} style={{flex:2}}>{te?'ప్లాన్ సృష్టించు':'Create plan'}</button></div></>}
    </div></div>}
    </>}
    {current&&<><button className="planTwoBack" onClick={()=>setSelected('')}><ArrowLeft size={17}/>{te?'ప్లాన్లకు తిరిగి':'Back to plans'}</button><div className="planTwoDetail"><div className="planTwoDetailTitle"><h3>{current.name}</h3><button type="button" className="planTwoDetailEdit" onClick={()=>editingPlan===current.id?setEditingPlan(''):startPlanEdit(current)}>{editingPlan===current.id?(te?'మూసివేయి':'Close'):(te?'✎ ఎడిట్':'✎ Edit')}</button></div>
      {editingPlan===current.id&&<div className="planTwoForm planTwoInlineEdit"><div className="planTwoFormHead"><b>{te?'చిట్టి వివరాలు మార్చండి':'Edit Chitti details'}</b></div>
        <label>{te?'చిట్టి పేరు':'Chitti name'}</label><input value={editPlanDraft.name||''} onChange={e=>setEditPlanDraft({...editPlanDraft,name:e.target.value})}/>
        <label>{te?'చిట్టి మొత్తం':'Chit value'}</label><input type="number" min="1" value={editPlanDraft.value||''} onChange={e=>setEditPlanDraft({...editPlanDraft,value:e.target.value})}/>
        <label>{te?'నెలలు / వ్యవధి':'Duration / months'}</label><input type="number" min="1" value={editPlanDraft.duration||''} onChange={e=>setEditPlanDraft({...editPlanDraft,duration:e.target.value})}/>
        <label>{te?'ప్రారంభ తేదీ':'Start date'}</label><input type="date" value={editPlanDraft.startDate||''} onChange={e=>setEditPlanDraft({...editPlanDraft,startDate:e.target.value})}/>
        {pTypeManual(current.type)&&<><label>{te?'మాసిక వాయిదా':'Monthly amount'}</label><input type="number" value={editPlanDraft.monthly||''} onChange={e=>setEditPlanDraft({...editPlanDraft,monthly:e.target.value})}/><label>{te?'లాభం':'Profit'}</label><input type="number" value={editPlanDraft.profit||''} onChange={e=>setEditPlanDraft({...editPlanDraft,profit:e.target.value})}/><label>{te?'వడ్డీ':'Interest'}</label><input type="number" value={editPlanDraft.interest||''} onChange={e=>setEditPlanDraft({...editPlanDraft,interest:e.target.value})}/></>}
        <button className="planTwoAdd" onClick={()=>savePlanEdit(current.id)}>{te?'వివరాలు సేవ్ చేయి':'Save details'}</button>
        {confirmDeletePlan===current.id?<div className="planTwoDeleteConfirm"><b>{te?'ఈ చిట్టిని పూర్తిగా తొలగించాలా?':'Delete this Chitti and its saved details?'}</b><div className="planTwoEditActions"><button onClick={()=>deletePlan(current.id)}>{te?'అవును, Delete':'Yes, delete'}</button><button onClick={()=>setConfirmDeletePlan('')}>{te?'వద్దు':'Cancel'}</button></div></div>:<button className="planTwoDeleteButton" onClick={()=>setConfirmDeletePlan(current.id)}>{te?'చిట్టిని Delete చేయి':'Delete Chitti'}</button>}
      </div>}
      <b>{label(current.type)} · ₹{money(current.value)}</b>
      {current.status==='new'&&<button type="button" className="planTwoAdd" onClick={()=>setPlanStatus(current.id,'running')}>{te?'చిట్టి ప్రారంభించు':'Start Chitti'}</button>}
      {current.status==='running'&&<button type="button" className="planTwoAdd" onClick={()=>setPlanStatus(current.id,'completed')} style={{background:'#218653'}}>{te?'చిట్టి పూర్తయింది':'Mark Completed'}</button>}
      {current.status==='completed'&&<div className="planTwoClosedActions"><div className="planTwoClosedLabel">{te?'మూసివేసిన చిట్టి':'Closed Chitti'}</div><button type="button" className="planTwoCreateFromClosed" onClick={()=>createPlanFromCompleted(current)}><Plus size={15}/>{te?'కొత్త ప్లాన్ సృష్టించు':'Create New Plan'}</button></div>}
      <div className="planTwoStats"><div><Users/><b>{current.members.length}/{Number(current.memberCount ?? current.members.length)}</b><small>{te?'చేర్చిన / నిర్ణయించిన సభ్యులు':'Added / planned members'}</small></div><div><CalendarDays/><b>{current.duration}</b><small>{te?'నెలలు':'Months'}</small></div><div><Wallet/><b>₹{money(collected)}</b><small>{te?'వసూలు':'Collected'}</small></div></div>
      {Number(current.memberCount || 0)>0&&<div className="planTwoSlots" aria-label={te?'సభ్యుల స్లాట్లు':'Member slots'}><b>{te?'సభ్యుల స్లాట్లు':'Member slots'}</b><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))',gap:6,marginTop:7}}>{Array.from({length:Number(current.memberCount)},(_,index)=>{const slotNo=index+1;const member=(current.members||[]).find(m=>Number(m.slotNo||0)===slotNo)||current.members?.[index];return <div key={slotNo} style={{padding:'7px 9px',border:'1px solid #d6e6f5',borderRadius:8,fontSize:12}}><b>{te?'స్లాట్':'Slot'} {slotNo}</b><small style={{display:'block',color:'#71869b'}}>{member?.name||(te?'ఖాళీ':'Empty')}</small></div>})}</div></div>}
      {activeTab==='new'&&current.status==='new'&&(isMemberListFull(current)?<button type="button" className="planTwoMembersFull" disabled>✓ {te?'సభ్యుల లిస్ట్ ఫుల్':'Member list full'}</button>:<div className="planTwoMemberAdd"><input value={memberName} onChange={e=>setMemberName(e.target.value)} placeholder={te?'సభ్యుడి పేరు':'Member name'}/><div className="planTwoPhoneField"><input type="tel" value={memberPhone} onChange={e=>setMemberPhone(e.target.value)} placeholder={te?'ఫోన్ నంబర్':'Phone number'}/><button type="button" onClick={importMemberContact} disabled={contactBusy} title={te?'కాంటాక్ట్స్ నుండి ఎంచుకోండి':'Import from contacts'}><Users size={16}/>{contactBusy?(te?'తీసుకుంటోంది…':'Loading…'):'Contacts'}</button></div><button onClick={addMember}><Plus size={16}/>{te?'సభ్యుడిని చేర్చు':'Add member'}</button></div>)}
      {current.members.map(m=><div className="planTwoMemberWrap" key={m.id}>
        <div className="planTwoMember"><div className="planTwoMemberIdentity">
          {editingMember===m.id ? <><input aria-label="Member name" value={editName} onChange={e=>setEditName(e.target.value)} placeholder={te?'సభ్యుడి పేరు':'Member name'}/><input aria-label="Phone number" type="tel" value={editPhone} onChange={e=>setEditPhone(e.target.value)} placeholder={te?'ఫోన్ నంబర్':'Phone number'}/><label className="planTwoEditStatusLabel">{te?'సభ్యుడి స్థితి':'Member status'}</label><div style={{display:'flex',alignItems:'center',gap:7,flexWrap:'nowrap',width:'100%'}}><select value={editTaking} onChange={e=>setEditTaking(e.target.value)} style={{width:130,maxWidth:'38%',minWidth:0,flex:'0 1 130px',height:38,boxSizing:'border-box'}}><option value="non-taking">{te?'Non-Taking':'Non-Taking'}</option><option value="taking">{te?'Taking':'Taking'}</option><option value="taken">{te?'Taken':'Taken'}</option></select><div className="planTwoEditActions" style={{display:'flex',flex:'1 1 auto',gap:7,margin:0,minWidth:0}}><button type="button" onClick={()=>saveMemberEdit(m.id)} style={{flex:1,minWidth:0,padding:'8px 10px',height:38}}>{te?'సేవ్':'Save'}</button><button type="button" onClick={()=>setEditingMember('')} style={{flex:1,minWidth:0,padding:'8px 10px',height:38}}>{te?'రద్దు':'Cancel'}</button></div></div></> :
          <><div className="planTwoMemberTitleRow"><button className="planTwoMemberName" onClick={()=>setCandidateDetailsFor(candidateDetailsFor===m.id?'':m.id)} title={te?'సభ్యుడి వివరాలు చూడండి':'View candidate details'}>{m.name}</button><div className="planTwoMemberActions"><a className="planTwoCall" href={m.phone ? `tel:${m.phone}` : undefined} onClick={e=>{if(!m.phone){e.preventDefault();setNotice(te?'ముందుగా ఫోన్ నంబర్ నమోదు చేయండి':'Add a phone number first');}}} aria-label="Call" title="Call"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8 10a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2Z"/></svg></a><a className="planTwoMemberWhatsApp" href={m.phone ? `https://wa.me/${String(m.phone).replace(/[^0-9]/g,'')}?text=${encodeURIComponent((te?'నమస్తే ':'Hello ')+m.name)}` : undefined} onClick={e=>{if(!m.phone){e.preventDefault();setNotice(te?'ముందుగా ఫోన్ నంబర్ నమోదు చేయండి':'Add a phone number first');}}} target="_blank" rel="noreferrer" aria-label="WhatsApp" title="WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a8.4 8.4 0 0 1-12.4 7.4L3 20l1.2-4.4A8.4 8.4 0 1 1 20 11.5Z"/><path d="M8.8 8.2c.2-.5.4-.5.7-.5h.5c.2 0 .3.1.4.4l.7 1.6c.1.2.1.4-.1.6l-.5.6c-.2.2-.2.4 0 .6.5.9 1.2 1.6 2.1 2.1.2.1.4.1.6-.1l.7-.8c.2-.2.4-.2.6-.1l1.5.7c.3.1.4.2.4.4 0 .3-.2 1.2-.7 1.6-.5.4-1.1.6-1.8.5-1-.1-2.3-.7-3.5-1.8-1.4-1.3-2.2-2.8-2.4-3.8-.2-.9.1-1.6.8-2Z"/></svg></a></div></div><div className="planTwoPaymentSummary">{te?'చెల్లింపుల వివరాలు':'Payment details'}: {(m.payments||[]).length} · ₹{money((m.payments||[]).reduce((s,p)=>s+Number(p.amount||0),0))}</div></>}
        </div>{candidateDetailsFor===m.id&&<div className="planTwoCandidatePopup"><div className="planTwoCandidatePopupHead"><b>{te?'Candidate వివరాలు':'Candidate details'}</b><button type="button" className="planTwoCandidateClose" onClick={()=>setCandidateDetailsFor('')} aria-label="Close">✕</button></div><div><b>{te?'పేరు':'Name'}:</b> {m.name}</div><div><b>{te?'ఫోన్ నంబర్':'Phone'}:</b> {m.phone||'—'}</div><div><b>{te?'స్థితి':'Status'}:</b> {m.taking?'Taking':m.takingUsed?'Taken':'Non-Taking'}</div><button type="button" className="planTwoCandidateEdit" onClick={()=>{openMemberEdit(m);setCandidateDetailsFor('')}}>{te?'✎ Edit':'✎ Edit'}</button></div>}<div className="planTwoMemberControls"><button className={m.taking?'status-taking':m.takingUsed?'status-taken':'status-nontaking'} disabled={Boolean(m.takingUsed&&!m.taking)} onClick={()=>toggleTaking(m.id)}>{m.taking?'Taking':m.takingUsed?'Taken':'Non-Taking'}</button><button className="action-payment" onClick={()=>openPayment(m.id)}>{te?'పేమెంట్':'Payment'}</button><button className="action-history" onClick={()=>setHistoryFor(historyFor===m.id?'':m.id)}>{te?'హిస్టరీ':'History'} ({(m.payments||[]).length})</button></div></div>
        {historyFor===m.id&&<div className="planTwoPaymentHistory"><b>{te?'పేమెంట్ హిస్టరీ':'Payment history'} · {m.name}</b>{(m.payments||[]).length ? <>{(m.payments||[]).slice().reverse().map((p,i)=><div className="planTwoPaymentHistoryRow" key={p.id||i} style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) auto auto 28px',alignItems:'center',columnGap:7,rowGap:4}}><span style={{minWidth:0}}>{p.date||'—'}{p.attachment&&<a href={p.attachment.dataUrl} download={p.attachment.name} style={{display:'block',color:'#176eb9',fontSize:11,fontWeight:700}}>{te?'📎 డాక్యుమెంట్':'📎 Document'}</a>}</span><b style={{whiteSpace:'nowrap'}}>₹{money(p.amount)}</b><span style={{whiteSpace:'nowrap',marginRight:2}}>{String(p.mode||'—').toUpperCase()}</span><button type="button" onClick={()=>deletePayment(m.id,p.id,(m.payments||[]).length-1-i)} aria-label={te?'పేమెంట్ తొలగించు':'Delete payment'} title={te?'పేమెంట్ తొలగించు':'Delete payment'} style={{display:'inline-flex',alignItems:'center',justifyContent:'center',width:28,height:28,minWidth:28,padding:0,border:'1px solid #f2b8b8',borderRadius:7,background:'#fff0f0',color:'#c62828'}}><Trash2 size={14}/></button></div>)}<div className="planTwoPaymentHistoryTotal" style={{whiteSpace:'nowrap',textAlign:'right',fontSize:16,display:'block'}}>{te?'మొత్తం చెల్లింపు':'Total paid'}: ₹{money((m.payments||[]).reduce((s,p)=>s+Number(p.amount||0),0))}</div></> : <small>{te?'ఇంకా చెల్లింపులు లేవు':'No payments recorded yet'}</small>}</div>}
        {paymentFor===m.id&&<div className="planTwoPaymentEditor"><b>{te?'పేమెంట్ వివరాలు':'Payment details'}</b><div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr)',gap:8,alignItems:'end'}}><input style={{minWidth:0,width:'100%',boxSizing:'border-box'}} type="number" min="0.01" step="0.01" inputMode="decimal" value={paymentAmount} onChange={e=>setPaymentAmount(e.target.value)} placeholder={te?'చెల్లించిన మొత్తం':'Amount paid'}/><div style={{minWidth:0,display:'grid',gap:6}}><label className="planTwoPaymentTypeLabel" style={{margin:0}}>{te?'చెల్లింపు రకం':'Pay type'}</label><select className="planTwoPaymentTypeSelect" style={{width:'100%',minWidth:0,boxSizing:'border-box'}} value={paymentMode} onChange={e=>setPaymentMode(e.target.value)}><option value="">{te?'రకం ఎంచుకోండి':'Select type'}</option><option value="upi">UPI</option><option value="cash">{te?'క్యాష్':'Cash'}</option><option value="others">{te?'ఇతరాలు':'Others'}</option></select></div></div><label className="planTwoPaymentAttach planTwoPaymentAttachIcon" title={paymentAttachment ? paymentAttachment.name : (te?'డాక్యుమెంట్ జత చేయి':'Attach document')} aria-label={te?'డాక్యుమెంట్ జత చేయి':'Attach document'}><span aria-hidden="true">📎</span><input type="file" hidden accept="image/jpeg,image/png,image/webp,application/pdf" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;const limit=700*1024;try{let savedFile=file;if(file.size>limit&&file.type==='application/pdf'){setNotice(te?'PDF కంప్రెస్ చేస్తున్నాం…':'Compressing PDF…');const compressed=await compressPdfToLimit(file,limit);if(!compressed){setNotice(te?'ఈ PDF ను 700 KB లోపు కుదించలేకపోయాం. చిన్న PDF ఎంచుకోండి':'Could not compress this PDF below 700 KB. Please choose a smaller PDF.');e.target.value='';return;}savedFile=compressed;}if(file.size>limit&&file.type.startsWith('image/')){const bitmap=await createImageBitmap(file);const canvas=document.createElement('canvas');let scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));let blob=null;for(let attempt=0;attempt<12;attempt++){canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);const quality=Math.max(.35,.86-attempt*.045);blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));if(blob&&blob.size<=limit)break;scale*=.86;}bitmap.close();if(!blob||blob.size>limit)throw new Error('compress');savedFile=new File([blob],file.name.replace(/\\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'});}if(savedFile.size>limit){setNotice(te?'ఈ PDF 700 KB లోపు కుదించలేకపోయాం. చిన్న ఫైల్ ఎంచుకోండి':'This PDF could not be reduced to 700 KB. Please choose a smaller file.');e.target.value='';return;}const reader=new FileReader();reader.onload=()=>setPaymentAttachment({name:savedFile.name,type:savedFile.type,dataUrl:String(reader.result),size:savedFile.size});reader.onerror=()=>setNotice(te?'ఫైల్ చదవలేకపోయాం':'Could not read attachment');reader.readAsDataURL(savedFile);}catch(err){setNotice(te?'ఫైల్ కంప్రెస్ చేయలేకపోయాం':'Could not compress this file');e.target.value='';}}}/></label><div className="planTwoEditActions"><button type="button" onClick={()=>savePayment(m.id)}>{te?'Save':'Save'}</button><button type="button" onClick={()=>{setPaymentFor('');setPaymentAttachment(null);}}>{te?'Cancel':'Cancel'}</button></div></div>}
      </div>)}
      {current.type==='manual'&&current.members.length>0&&<div className="planTwoSchedule" style={{display:'grid',gap:8,padding:12,border:'1px solid #d6e6f5',borderRadius:12,background:'#f7fbff'}}><b style={{color:'#176eb9'}}>{te?'Manual Chitti సభ్యుల నెలవారీ లెక్కలు':'Manual Chitti member-wise monthly amounts'}</b><label>{te?'మొదటి సభ్యుడి Regular Amount':'Regular Amount (first member)'}</label><input type="number" min="0" value={current.manualRegularAmount ?? current.monthly ?? ''} onChange={e=>update(plans.map(p=>p.id===selected?{...p,manualRegularAmount:Number(e.target.value),monthly:Number(e.target.value)}:p))}/><small>{te?'ఈ Regular Amount అన్ని సభ్యులకు ఒకేలా వర్తిస్తుంది. After Taking Increase మాత్రమే వ్యక్తిగతంగా మారుతుంది.':'The same Regular Amount applies to every member. Only After Taking Increase is set individually.'}</small><div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr) minmax(0,1fr)',gap:6,fontSize:11,fontWeight:800,color:'#50657b'}}><span>{te?'సభ్యుడు':'Member'}</span><span>{te?'Increase':'Increase'}</span><span>{te?'Total':'Total'}</span></div>{current.members.map(m=>{const regular=Number(current.manualRegularAmount ?? current.monthly ?? 0);const taken=Boolean(m.takingUsed||m.taking);const increase=Number(m.afterTakingIncrease||0);return <div key={m.id} style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr) minmax(0,1fr)',gap:6,alignItems:'center',padding:'6px 0',borderTop:'1px solid #e2ebf4'}}><b style={{fontSize:12,overflowWrap:'anywhere'}}>{m.name}</b>{taken?<><input aria-label={'After Taking Increase '+m.name} type="number" min="0" value={m.afterTakingIncrease??''} onChange={e=>update(plans.map(p=>p.id!==selected?p:{...p,members:p.members.map(x=>x.id===m.id?{...x,afterTakingIncrease:Number(e.target.value)}:x)}))} style={{width:'100%',minWidth:0,boxSizing:'border-box',padding:'8px 5px',border:'1px solid #d4e0ec',borderRadius:8}}/><b style={{fontSize:12,color:'#176eb9'}}>₹{money(regular+increase)}</b></>:<><span style={{fontSize:11,color:'#8492a2',padding:'8px 4px',border:'1px solid #e2e8f0',borderRadius:7,textAlign:'center'}}>Not Taken</span><span style={{fontSize:11,color:'#8492a2',padding:'8px 4px',border:'1px solid #e2e8f0',borderRadius:7,textAlign:'center'}}>Not Taken</span></>}</div>})}</div>}
      {current.type==='local'&&<div className="planTwoSchedule" style={{display:'grid',gap:6,padding:12,border:'1px solid #d6e6f5',borderRadius:12,background:'#f7fbff'}}><b>{te?'Local Chitti · ':'Local Chitti · '}{current.localMode==='auto'?'Auto':'Manual'}</b><small>{te?'స్థానిక చిట్టి సభ్యుల చెల్లింపులు మరియు బ్యాలెన్స్ ఇక్కడ నిర్వహించండి':'Manage local member payments and balances here'}</small><b>{te?'నెలవారీ మొత్తం':'Monthly amount'}: ₹{money(current.monthly)}</b></div>}
      {current.members.length>0&&<div className="planTwoSchedule" style={{display:'grid',gap:8,padding:12,border:'1px solid #d6e6f5',borderRadius:12,background:'#f7fbff'}}>
        <b style={{color:'#176eb9'}}>{te?'సీరియల్ Taking షెడ్యూల్':'Serial Taking Schedule'}</b>
        <small style={{color:'#627b94'}}>{current.type==='manual'?(te?'Manual ప్లాన్‌లో పై/క్రింది బటన్లతో క్రమం మార్చవచ్చు':'Manual plan: use arrows to change the order'):(te?'Auto క్రమం సభ్యులు చేర్చిన క్రమంలో ఉంటుంది':'Auto sequence follows member order')}</small>
        {serialSchedule.map((slot,index)=><div key={slot.member.id} style={{display:'grid',gridTemplateColumns:'30px minmax(0,1fr) auto auto',alignItems:'center',gap:7,padding:'7px 0',borderBottom:'1px solid #e2ebf4'}}>
          <b style={{color:'#176eb9'}}>{slot.serial}</b>
          <span style={{minWidth:0,overflowWrap:'anywhere'}}><b>{slot.member.name}</b><small style={{display:'block',color:'#71869b'}}>{slot.date}</small></span>
          {current.type==='manual'&&<button type="button" disabled={index===0} onClick={()=>moveScheduleMember(slot.member.id,-1)} aria-label="Move up" style={{border:'1px solid #d7e5f4',borderRadius:8,padding:'5px 9px',background:'#eff7ff',color:'#176eb9'}}>↑</button>}
          {current.type==='manual'&&<button type="button" disabled={index===serialSchedule.length-1} onClick={()=>moveScheduleMember(slot.member.id,1)} aria-label="Move down" style={{border:'1px solid #d7e5f4',borderRadius:8,padding:'5px 9px',background:'#eff7ff',color:'#176eb9'}}>↓</button>}
        </div>)}
      </div>}
      {current.type==='auto'&&autoSchedule.length>0&&<div className="planTwoSchedule" style={{display:'grid',gap:8,padding:12,border:'1px solid #d6e6f5',borderRadius:12,background:'#f7fbff'}}><b style={{color:'#176eb9'}}>{te?'Auto Chitti వ్యక్తివారీ చెల్లింపు ప్లాన్':'Auto Chitti member-wise payout plan'}</b><small style={{color:'#627b94'}}>{te?'కమిషన్ ఒక్కసారి తీసివేత. తీసుకున్న తర్వాత మిగిలిన నెలల్లో అసలు కిస్తీ + స్థిర వడ్డీ చెల్లించాలి.':'One-time commission is deducted from payout. After taking, pay principal installment plus fixed monthly interest for the remaining months.'}</small><div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:8}}>{autoSchedule.map(slot=><div key={slot.member.id} style={{padding:9,border:'1px solid #d6e6f5',borderRadius:9,background:'#fff',display:'grid',gap:4}}><b>{slot.serial}. {slot.member.name}</b><small>{te?'వచ్చే మొత్తం':'Gross payout'}: ₹{money(slot.grossAmount)}</small><small>{te?'కమిషన్':'Commission'}: ₹{money(slot.commission)}</small><b style={{color:'#176eb9'}}>{te?'చేతికి వచ్చేది':'Net payout'}: ₹{money(slot.netAmount)}</b><small>{te?'తర్వాతి నెలల అసలు':'Monthly principal'}: ₹{money(slot.monthlyPrincipal)}</small><small>{te?'స్థిర వడ్డీ / నెల':'Fixed interest / month'}: ₹{money(slot.monthlyInterest)}</small><b>{te?'నెలవారీ మొత్తం':'Monthly due'}: ₹{money(slot.monthlyAfterTaking)}</b><small>{te?'మిగిలిన నెలలు':'Remaining months'}: {slot.remainingMonths}</small></div>)}</div></div>}
      {!current.members.length&&<p className="planTwoEmpty">{te?'ఇంకా సభ్యులు లేరు':'No members yet'}</p>}
    </div></>}
    {notice&&<button className="planTwoNotice" onClick={()=>setNotice('')}>{notice} · ✕</button>}
  </section>;
}

export function ChittiChooser(props) {
  const [version] = useState('2');
  const te = props.lang === 'te';
  return <div className="chittiVersionShell"><style>{`.chittiVersionShell{display:grid;gap:14px;padding:0 12px 24px}.chittiVersionTabs{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:5px;background:#eaf2ff;border:1px solid #d4e4f7;border-radius:15px}.chittiVersionTabs button{border:0;border-radius:11px;padding:13px 8px;background:transparent;color:#63758b;font-weight:800;font-size:14px}.chittiVersionTabs button.active{background:#fff;color:#1875d1;box-shadow:0 2px 9px #1d5c9818}.planTwoCard{grid-template-columns:minmax(0,1fr) auto!important}.planTwoCompletedCard{display:grid;grid-template-columns:minmax(0,1fr);gap:7px;padding:10px 12px}.planTwoCompletedInfo{display:grid;gap:3px;min-width:0}.planTwoCompletedInfo>b{font-size:15px;color:#176eb9}.planTwoCompletedInfo>small{font-size:11px;line-height:1.35;color:#718096}.planTwoCompletedActions{display:flex;justify-content:flex-start;gap:7px;align-items:center}.planTwoCompletedActions button{min-height:28px;padding:4px 9px;font-size:10px;border-radius:7px}.planTwoCompletedActions{display:grid;gap:5px;align-content:center}.planTwoPermanentDelete{border:1px solid #e2a3a8;border-radius:8px;padding:7px 9px;background:#d9434e;color:#fff;font-size:11px;font-weight:850;white-space:nowrap}.planTwoPermanentConfirm{grid-column:1/-1;display:grid;gap:9px;padding:10px;border:1px solid #e2a3a8;border-radius:10px;background:#fff3f3;color:#8f2631;font-size:12px}.planTwoPermanentConfirm>div{display:flex;gap:8px}.planTwoPermanentConfirm button{border:0;border-radius:8px;padding:8px 10px;background:#d9434e;color:#fff;font-weight:800;font-size:12px}.planTwoPermanentConfirm button+button{background:#e8edf2;color:#425466}.planTwoCardUndo{align-self:center;border:0;border-radius:8px;padding:8px 11px;background:#EF8B22;color:#fff;font-size:12px;font-weight:850;white-space:nowrap}.planTwoImportPanel{display:grid;gap:8px;padding:11px;border:1px solid #cfe0ef;border-radius:11px;background:#f5faff}.planTwoImportAll,.planTwoImportPerson{display:flex;align-items:center;gap:9px;padding:8px 9px;border:1px solid #d9e6f1;border-radius:9px;background:#fff}.planTwoImportAll input,.planTwoImportPerson input{width:18px;height:18px;accent-color:#218653;flex:0 0 auto}.planTwoImportPeople{display:grid;gap:6px;max-height:220px;overflow:auto}.planTwoImportPerson span{display:grid;gap:2px}.planTwoImportPerson small{color:#718096;font-size:11px}.planTwoImportPanel{width:100%;min-width:0;box-sizing:border-box}.planTwoImportAll,.planTwoImportPerson{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:center!important;justify-content:flex-start!important;gap:9px!important;width:100%!important;min-width:0!important;box-sizing:border-box!important;padding:9px 10px!important;text-align:left!important;overflow:hidden}.planTwoImportPanel input[type=checkbox]{appearance:auto!important;-webkit-appearance:checkbox!important;display:block!important;flex:0 0 16px!important;width:16px!important;min-width:16px!important;max-width:16px!important;height:16px!important;min-height:16px!important;margin:0!important;padding:0!important;box-sizing:border-box!important;accent-color:#218653;justify-self:auto!important}.planTwoImportPerson span{display:flex!important;flex:1 1 auto!important;flex-direction:column!important;gap:2px!important;width:auto!important;min-width:0!important;max-width:100%!important;overflow:hidden!important;overflow-wrap:anywhere!important}.planTwoImportPerson b{display:block!important;font-size:13px!important;line-height:1.35!important;color:#31516d!important;white-space:normal!important;overflow-wrap:anywhere!important}.planTwoImportPerson small{display:block!important;font-size:11px!important;line-height:1.35!important;overflow-wrap:anywhere!important;white-space:normal!important}.planTwoImportAll b{display:block!important;flex:1 1 auto!important;min-width:0!important;font-size:13px!important;line-height:1.35!important;overflow-wrap:anywhere!important;white-space:normal!important}.planTwoImportPeople{width:100%;min-width:0;box-sizing:border-box;max-height:240px;overflow-y:auto;overflow-x:hidden}.planTwoImportSummary{padding:8px 10px;border-radius:8px;background:#e5f7eb;color:#176b40;font-size:12px;font-weight:750}.planTwoForm select{width:100%;box-sizing:border-box;min-height:42px;padding:10px;border:1px solid #d4e0ec;border-radius:10px;background:#fff;color:#20334a;font:inherit}.planTwoCreateFromClosed{display:flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:8px 10px;border:0;border-radius:9px;background:#218653;color:#fff;font-size:13px;font-weight:800}.chittiPlanTwo{display:grid;gap:12px;padding:17px;border:1px solid #d5e2f0;border-radius:20px;background:linear-gradient(145deg,#fff,#f3f8ff);color:#20334a}.planTwoHeader,.planTwoFormHead{display:flex;justify-content:space-between;align-items:center;gap:10px}.planTwoHeader b{display:block;color:#1875d1;font-size:18px}.planTwoHeader small,.planTwoCard small{display:block;color:#77899d;margin-top:5px}.planTwoTag{padding:7px 10px;border-radius:10px;background:#e3f3ff;color:#0879c9;font-weight:900;font-size:12px}.planTwoStats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.planTwoStats>div{display:grid;justify-items:center;gap:4px;padding:12px 5px;background:#edf5ff;border:1px solid #d9e8f8;border-radius:13px;text-align:center}.planTwoStats svg{width:18px;height:18px;color:#1680d8}.planTwoStats b{font-size:15px;color:#1e5f9e;overflow-wrap:anywhere}.planTwoStats small{font-size:11px;color:#74869a}.planTwoCard{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;padding:8px 10px;border:1px solid #dbe7f3;border-radius:13px;background:#fff;color:#20334a;width:100%;box-sizing:border-box}.planTwoCardOpen{display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left;padding:6px;border:0;background:transparent;color:#20334a;min-width:0}.planTwoPlanEdit{border:1px solid #d7e5f4;border-radius:9px;padding:9px 11px;background:#eff7ff;color:#176eb9;font-size:17px;font-weight:800}.planTwoDeleteButton{border:1px solid #e7bfc4;border-radius:11px;padding:12px;background:#fff4f4;color:#b42332;font-weight:800}.planTwoDeleteConfirm{display:grid;gap:10px;padding:12px;border:1px solid #e7bfc4;border-radius:11px;background:#fff8f8;color:#8f2631}.planTwoAdd,.planTwoMemberAdd button{display:flex;justify-content:center;align-items:center;gap:8px;border:0;border-radius:12px;padding:14px;background:#1879df;color:#fff;font-weight:800;font-size:15px}.planTwoForm,.planTwoDetail{display:grid;gap:10px;padding:14px;border:1px solid #d7e5f4;border-radius:15px;background:#fff}.planTwoTypes{display:grid;grid-template-columns:1fr 1fr;gap:8px}.planTwoTypes button{display:grid;gap:6px;text-align:left;padding:12px;border:1px solid #dce7f2;border-radius:12px;background:#f8fbff;color:#20334a}.planTwoTypes button.active{border:2px solid #2082df;background:#edf7ff}.planTwoTypes small{font-size:11px;color:#7b8da0}.planTwoForm label{font-size:13px;font-weight:700;color:#50657b}.planTwoForm input,.planTwoMemberAdd input{width:100%;min-width:0;box-sizing:border-box;border:1px solid #d4e0ec;border-radius:10px;padding:12px;background:#fff;color:#20334a;font:inherit}.planTwoBack{display:flex;align-items:center;gap:7px;border:0;background:transparent;color:#1875d1;font-weight:750;padding:6px 0}.chittiVersionShell .planTwoCandidateClose{display:inline-flex!important;align-items:center!important;justify-content:center!important;width:24px!important;height:24px!important;min-width:24px!important;min-height:24px!important;padding:0!important;border:1px solid #f2b8b8!important;border-radius:6px!important;background:#fff1f1!important;color:#d93030!important;font-size:14px!important;font-weight:800!important;line-height:1!important;box-shadow:none!important;flex:0 0 24px!important}
.chittiVersionShell .planTwoMemberControls .status-nontaking{background:#eef1f5!important;border-color:#d6dce5!important;color:#586779!important}.chittiVersionShell .planTwoMemberControls .status-taking{background:#fff4dc!important;border-color:#f2d18a!important;color:#986000!important}.chittiVersionShell .planTwoMemberControls .status-taken{background:#e5f7eb!important;border-color:#a9dfb9!important;color:#18743a!important}.chittiVersionShell .planTwoMemberControls .action-payment{background:#e5f1ff!important;border-color:#b8d5fa!important;color:#1769bd!important}.chittiVersionShell .planTwoMemberControls .action-history{background:#f2eaff!important;border-color:#d9c2f5!important;color:#7136a8!important}.chittiVersionShell .planTwoMemberWhatsApp{background:#e7f8ed!important;border-color:#b5e3c2!important;color:#16803b!important}.planTwoDetailTitle{display:flex;align-items:center;justify-content:space-between;gap:8px}.planTwoDetailEdit{flex:0 0 auto;border:1px solid #d7e5f4;border-radius:8px;padding:6px 9px;background:#eff7ff;color:#176eb9;font-size:12px;font-weight:750}.planTwoInlineEdit{padding:10px!important}.planTwoDetail h3{margin:0;color:#1875d1}.planTwoMemberAdd{display:grid;grid-template-columns:1fr;gap:8px}.planTwoPhoneField{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center}.planTwoPhoneField button{display:flex;align-items:center;gap:5px;border:1px solid #d7e5f4;border-radius:10px;padding:11px 9px;background:#eff7ff;color:#176eb9;font-size:12px;font-weight:750}.planTwoMemberAdd button{grid-column:1/-1;padding:11px}.planTwoMemberWrap{border-top:1px solid #e5edf5;padding:10px 0}.planTwoMember{display:grid;grid-template-columns:minmax(0,1fr);align-items:start;gap:8px}.planTwoMemberControls{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap}.planTwoMemberIdentity{width:100%;min-width:0}.planTwoMemberTitleRow{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;width:100%}.planTwoMemberName{flex:1 1 auto;min-width:0;overflow-wrap:anywhere;word-break:normal}.planTwoMemberActions{flex:0 0 auto}.planTwoMemberIdentity{display:grid;gap:5px;min-width:0}.planTwoMemberTitleRow{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0}.planTwoMemberName{min-width:0;border:0;background:transparent;padding:3px 0;color:#1e5f9e;font-size:20px;font-weight:850;line-height:1.4;overflow-wrap:anywhere;text-align:left;cursor:pointer}.planTwoMemberActions{display:flex;align-items:center;gap:5px;flex-shrink:0}.planTwoMemberActions .planTwoCall,.planTwoMemberWhatsApp{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;box-sizing:border-box;border:1px solid #d7e5f4;border-radius:8px;padding:6px;background:#eff7ff;color:#176eb9;text-decoration:none;flex:0 0 32px}.planTwoMemberActions svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.planTwoMemberWhatsApp{background:#eaf5ff}.planTwoCall{background:#eff7ff}.planTwoPaymentSummary{font-size:12px;font-weight:750;color:#42617d;margin-top:3px}.planTwoPaymentLine{padding-left:8px}.planTwoEditStatusLabel{font-size:12px;font-weight:700;color:#50657b}.planTwoMember small{font-size:11px;color:#75879a;overflow-wrap:anywhere}.planTwoMember button,.planTwoEditActions button{border:1px solid #d7e5f4;border-radius:9px;padding:8px;background:#eff7ff;color:#176eb9;font-size:11px;font-weight:750}.planTwoEditActions{display:flex;gap:7px}.planTwoPaymentHistory{display:grid;gap:8px;margin-top:8px;padding:12px;border:1px solid #d6e6f5;border-radius:12px;background:#f7fbff;color:#34516e}.planTwoPaymentHistoryRow{display:grid;grid-template-columns:1fr auto auto;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid #e2ebf4;font-size:12px}.planTwoPaymentHistoryTotal{font-weight:850;text-align:right;padding-top:5px}.planTwoPaymentEditor{display:grid;gap:9px;margin-top:9px;padding:12px;border:1px solid #d6e6f5;border-radius:12px;background:#f7fbff}.planTwoPaymentAttach{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;padding:10px 12px;border:1px dashed #1976D2;border-radius:9px;background:#eef7ff;color:#176eb9;font-size:13px;font-weight:750;cursor:pointer}.planTwoPaymentAttachIcon{width:38px;height:38px;min-width:38px;justify-content:center;padding:0;border-style:solid;border-radius:9px;font-size:19px}.planTwoPaymentAttachIcon span{line-height:1}.planTwoEditActions{display:flex;gap:8px}.planTwoEditActions button{flex:1;min-width:0;min-height:38px}.planTwoPaymentModes{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}.planTwoPaymentModes button{padding:10px;border:1px solid #d7e5f4;border-radius:9px;background:#fff;color:#176eb9;font-weight:750}.planTwoPaymentModes button.active{background:#1879df;color:#fff;border-color:#1879df}.planTwoPaymentEditor input,.planTwoMemberIdentity input{width:100%;box-sizing:border-box;padding:10px;border:1px solid #d4e0ec;border-radius:9px;background:#fff;color:#20334a;font:inherit}.planTwoEmpty{text-align:center;color:#8090a2;padding:16px}.planTwoNotice{border:1px solid #cbdff2;border-radius:10px;background:#eff7ff;color:#1a6bb2;padding:10px}@media(max-width:380px){.planTwoMember{grid-template-columns:minmax(0,1fr);gap:8px}.planTwoMemberTitleRow{flex-wrap:nowrap}.planTwoMemberName{font-size:20px}.planTwoMemberActions .planTwoCall,.planTwoMemberWhatsApp{width:30px;height:30px;flex-basis:30px;padding:5px}.planTwoMemberControls{justify-content:flex-start}.planTwoMemberAdd{grid-template-columns:1fr}}
.chittiVersionShell .planTwoAdd,
.chittiVersionShell .planTwoMemberAdd button{padding:10px 12px!important;min-height:40px!important;font-size:14px!important;line-height:1.2!important}
.chittiVersionShell .planTwoMemberControls{gap:5px!important}.chittiVersionShell .planTwoMemberControls button{padding:4px 8px!important;min-height:28px!important;font-size:11px!important;line-height:1.15!important;border-radius:7px!important}.chittiVersionShell .planTwoMembersFull{display:flex!important;align-items:center!important;justify-content:center!important;width:100%!important;min-height:34px!important;padding:7px 10px!important;border:1px solid #a9dfb9!important;border-radius:9px!important;background:#e5f7eb!important;color:#18743a!important;font-size:12px!important;font-weight:800!important;line-height:1.2!important;box-shadow:none!important;cursor:default!important;opacity:1!important}
.chittiVersionShell .planTwoPhoneField button,
.chittiVersionShell .planTwoCandidateEdit,
.chittiVersionShell .planTwoEditActions button{padding:7px 9px!important;min-height:32px!important;font-size:12px!important;line-height:1.2!important}
.chittiVersionShell .planTwoMemberName{
  display:inline-flex!important;align-items:center!important;justify-content:flex-start!important;
  width:auto!important;min-height:0!important;padding:2px 0!important;
  border:0!important;border-radius:0!important;background:transparent!important;
  box-shadow:none!important;color:#1e5f9e!important;font-size:16px!important;
  font-weight:700!important;line-height:1.25!important;text-align:left!important;
}
.chittiVersionShell .planTwoMemberActions .planTwoCall,
.chittiVersionShell .planTwoMemberActions .planTwoMemberWhatsApp{width:30px!important;height:30px!important;flex-basis:30px!important;padding:5px!important}
/* Solid feature colours: full button backgrounds, not pastel fills */
.chittiVersionShell .chittiVersionTabs button{color:#fff!important;opacity:1!important}
.chittiVersionShell .chittiVersionTabs button:nth-child(1){background:#218653!important;border-color:#218653!important}
.chittiVersionShell .chittiVersionTabs button:nth-child(2){background:#EF8B22!important;border-color:#EF8B22!important}
.chittiVersionShell .chittiVersionTabs button:nth-child(3){background:#6B7280!important;border-color:#6B7280!important}.chittiPlanTwo .chittiStatusTabs button{transition:background .15s ease,color .15s ease,box-shadow .15s ease;opacity:1!important}.chittiPlanTwo .planTwoClosedActions{display:grid;gap:9px;margin:8px 0;padding:11px;border:1px solid #d5dde5;border-radius:11px;background:#f3f4f6}.chittiPlanTwo .planTwoClosedLabel{font-size:13px;font-weight:800;color:#606975}.chittiPlanTwo .planTwoClosedButtons{display:grid;grid-template-columns:1fr 1.5fr;gap:8px}.chittiPlanTwo .planTwoClosedButtons button{display:flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:8px 10px;border:0;border-radius:9px;background:#6B7280;color:#fff;font-size:13px;font-weight:800}.chittiPlanTwo .planTwoClosedButtons button:last-child{background:#218653;color:#fff}
.chittiVersionShell .planTwoMemberControls .status-nontaking{background:#687586!important;border-color:#687586!important;color:#fff!important}
.chittiVersionShell .planTwoMemberControls .status-taking{background:#D98212!important;border-color:#D98212!important;color:#fff!important}
.chittiVersionShell .planTwoMemberControls .status-taken{background:#218653!important;border-color:#218653!important;color:#fff!important}
.chittiVersionShell .planTwoMemberControls .action-payment{background:#1976D2!important;border-color:#1976D2!important;color:#fff!important}
.chittiVersionShell .planTwoMemberControls .action-history{background:#8056B8!important;border-color:#8056B8!important;color:#fff!important}
.chittiVersionShell .planTwoCall,.chittiVersionShell .planTwoPhoneField button,.chittiVersionShell .planTwoCandidateEdit,.chittiVersionShell .planTwoDetailEdit{background:#1976D2!important;border-color:#1976D2!important;color:#fff!important}
.chittiVersionShell .planTwoMemberWhatsApp{background:#218653!important;border-color:#218653!important;color:#fff!important}
.chittiVersionShell .planTwoMembersFull{background:#218653!important;border-color:#218653!important;color:#fff!important}
.chittiVersionShell .planTwoEditActions button:first-child{background:#1976D2!important;border-color:#1976D2!important;color:#fff!important}
.chittiVersionShell .planTwoEditActions button:last-child{background:#6B7280!important;border-color:#6B7280!important;color:#fff!important}
.chittiVersionShell .planTwoPaymentModes button{background:#1976D2!important;border-color:#1976D2!important;color:#fff!important}
.chittiVersionShell .planTwoPaymentModes button.active{background:#125CA8!important;border-color:#125CA8!important;color:#fff!important}.chittiVersionShell .planTwoPaymentTypeLabel{font-size:12px;font-weight:750;color:#42617d}.chittiVersionShell .planTwoPaymentTypeSelect{width:100%;min-height:44px;box-sizing:border-box;padding:10px 12px;border:1px solid #1976D2;border-radius:9px;background:#fff;color:#20334a;font:inherit;font-size:14px;position:relative;z-index:2;pointer-events:auto;touch-action:manipulation}
.chittiVersionShell .planTwoDeleteButton,.chittiVersionShell .planTwoDeleteConfirm .planTwoEditActions button:first-child{background:#C62828!important;border-color:#C62828!important;color:#fff!important}
.chittiVersionShell .planTwoDeleteConfirm .planTwoEditActions button:last-child{background:#6B7280!important;border-color:#6B7280!important;color:#fff!important}

`}</style>
    <PlanTwo lang={props.lang} initialPlans={props.plan2Plans} onSavePlans={props.onSavePlan2}/>
  </div>;
}
