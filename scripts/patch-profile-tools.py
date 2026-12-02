from pathlib import Path

p = Path('src/ProfileTools.jsx')
s = p.read_text(encoding='utf-8')

def once(old, new, label):
    global s
    if old not in s:
        print('PATCH_DIAGNOSTIC missing=' + label)
        for needle in ('tool===\'calc\'', 'tool===\'interest\'', 'tool===\'emi\'', 'financeForm', 'calcCard', 'return <section'):
            pos=s.find(needle)
            if pos >= 0: print('PATCH_DIAGNOSTIC ' + needle + ': ' + repr(s[max(0,pos-500):pos+1800]))
        raise SystemExit('ProfileTools patch failed: missing ' + label)
    s = s.replace(old, new, 1)

once(
    "import { simpleInterest, compoundInterest, emiAmount, makeWinnerSchedule, memberBalanceSheet, paymentStatus } from './extras.js';",
    "import { simpleInterest, compoundInterest, emiAmount, makeWinnerSchedule, memberBalanceSheet, paymentStatus, calculateAgeFromDob } from './extras.js';",
    'DOB age helper import'
)
once(
    "const set=(key,value)=>{setDraft(prev=>({...prev,[key]:value}));setSaved(false);};",
    "const set=(key,value)=>{setDraft(prev=>({...prev,[key]:value}));setSaved(false);}; const age=calculateAgeFromDob(draft.dob);",
    'derived age state'
)
once(
    "async function save(){await onSave({...draft,photo:draft.photo||''});setSaved(true);}",
    "async function save(){await onSave({...draft,age,photo:draft.photo||''});setSaved(true);}",
    'save calculated age'
)
once(
    "<label>{t('పుట్టిన తేదీ','Date of Birth')}</label><input className=\"extraField\" type=\"date\" value={draft.dob||''} onChange={e=>set('dob',e.target.value)}/>",
    "<label>{t('పుట్టిన తేదీ','Date of Birth')}</label><input className=\"extraField\" type=\"date\" value={draft.dob||''} onChange={e=>set('dob',e.target.value)}/><label>{t('వయస్సు (DOB ఆధారంగా)','Age (calculated from DOB)')}</label><input className=\"extraField\" type=\"text\" value={age===''?'':age+' '+t('సంవత్సరాలు','years')} readOnly aria-readonly=\"true\"/><label>{t('లింగం','Gender')}</label><select className=\"extraField\" value={draft.gender||''} onChange={e=>set('gender',e.target.value)}><option value=\"\">{t('ఎంచుకోండి','Select')}</option><option value=\"male\">{t('పురుషుడు','Male')}</option><option value=\"female\">{t('స్త్రీ','Female')}</option><option value=\"other\">{t('ఇతరులు','Other')}</option><option value=\"prefer_not_to_say\">{t('చెప్పదలచుకోలేదు','Prefer not to say')}</option></select>",
    'DOB age and gender fields'
)


once(
    "import React, { useState } from 'react';",
    "import React, { useEffect, useRef, useState } from 'react';",
    'calculator history hooks'
)
once(
    "const [interest,setInterest]=useState({p:'10000',r:'12',y:'1',n:'1'}); const [emi,setEmi]=useState({p:'100000',r:'12',m:'12'}); const [tool,setTool]=useState('calc'); const num=()=>Number(calc);",
    """const [interest,setInterest]=useState({p:'10000',r:'12',y:'1',n:'1'}); const [emi,setEmi]=useState({p:'100000',r:'12',m:'12'}); const [tool,setTool]=useState('calc');
  const [calcHistory,setCalcHistory]=useState(()=>{try{return JSON.parse(localStorage.getItem('tr-accountant-calculator-history')||'[]');}catch{return [];}});
  const [historyOpen,setHistoryOpen]=useState(false); const interestHistorySnapshot=useRef(JSON.stringify(interest)); const emiHistorySnapshot=useRef(JSON.stringify(emi)); const num=()=>Number(calc);
  function saveCalcHistory(entry){setCalcHistory(prev=>{const next=[{id:Date.now(),...entry},...prev].slice(0,100);try{localStorage.setItem('tr-accountant-calculator-history',JSON.stringify(next));}catch{}return next;});}
  function clearCalcHistory(){const next=calcHistory.filter(item=>item.tool!==tool);setCalcHistory(next);try{localStorage.setItem('tr-accountant-calculator-history',JSON.stringify(next));}catch{}}
  function historyControls(){const entries=calcHistory.filter(item=>item.tool===tool);return <div className="sectionTitle"><h3>{t('హిస్టరీ','History')} <span>{entries.length}</span></h3><div className="historyActions"><button className="extraSecondary" type="button" onClick={()=>setHistoryOpen(v=>!v)}>{t('హిస్టరీ','History')}</button><button className="extraSecondary" type="button" disabled={!entries.length} onClick={clearCalcHistory}>{t('క్లియర్','Clear')}</button></div>{historyOpen&&<div className="history fullWidth">{entries.map(item=><div className="tx" key={item.id}><div className="txdetail"><b>{item.title}</b><small>{item.detail}</small></div><b>{item.result}</b></div>)}{!entries.length&&<div className="empty">{t('హిస్టరీ లేదు','No history yet')}</div>}</div>}</div>}
  useEffect(()=>{const snapshot=JSON.stringify(interest);if(snapshot===interestHistorySnapshot.current)return;interestHistorySnapshot.current=snapshot;saveCalcHistory({tool:'interest',title:t('వడ్డీ లెక్క','Interest calculation'),detail:'P ₹'+money(interest.p)+' • '+interest.r+'% • '+interest.y+' '+t('సంవత్సరాలు','years'),result:'SI ₹'+money(simpleInterest(interest.p,interest.r,interest.y).interest)+' | CI ₹'+money(compoundInterest(interest.p,interest.r,interest.y,interest.n).interest)});},[interest.p,interest.r,interest.y,interest.n]);
  useEffect(()=>{const snapshot=JSON.stringify(emi);if(snapshot===emiHistorySnapshot.current)return;emiHistorySnapshot.current=snapshot;saveCalcHistory({tool:'emi',title:t('EMI లెక్క','EMI calculation'),detail:'P ₹'+money(emi.p)+' • '+emi.r+'% • '+emi.m+' '+t('నెలలు','months'),result:'₹'+money(emiAmount(emi.p,emi.r,emi.m))});},[emi.p,emi.r,emi.m]);""",
    'calculator history state and persistence'
)
once(
    "function equals(){if(stored===null||!operator)return;const b=num();const a=stored;const result=operator==='+'?a+b:operator==='−'?a-b:operator==='×'?a*b:operator==='÷'?(b===0?NaN:a/b):b;setCalc(Number.isFinite(result)?String(Number(result.toFixed(10))):'Error');setStored(null);setOperator(null);setFresh(true);}",
    "function equals(){if(stored===null||!operator)return;const b=num();const a=stored;const result=operator==='+'?a+b:operator==='−'?a-b:operator==='×'?a*b:operator==='÷'?(b===0?NaN:a/b):b;const output=Number.isFinite(result)?String(Number(result.toFixed(10))):'Error';if(output!=='Error')saveCalcHistory({tool:'calc',title:t('క్యాల్కులేటర్ లెక్క','Calculator calculation'),detail:a+' '+operator+' '+b,result:output});setCalc(output);setStored(null);setOperator(null);setFresh(true);}",
    'record calculator result'
)
once(
    "{tool==='calc'&&<div className=\"calcCard\">",
    "{tool==='calc'&&<>{historyControls()}<div className=\"calcCard\">",
    'calculator history control'
)
once(
    "</div></div>}\n    {tool==='interest'&&<div className=\"financeForm\">",
    "</div></div></>}{tool==='interest'&&<>{historyControls()}<div className=\"financeForm\">",
    'calculator history wrapper'
)
once(
    "</div></div>}\n    {tool==='emi'&&<div className=\"financeForm\">",
    "</div></div></>}{tool==='emi'&&<>{historyControls()}<div className=\"financeForm\">",
    'interest history wrapper'
)
once(
    "</div></div>}\n  </section>;",
    "</div></div></>}\n  </section>;",
    'emi history wrapper'
)

p.write_text(s, encoding='utf-8')
