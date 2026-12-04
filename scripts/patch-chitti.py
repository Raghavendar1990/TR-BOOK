from pathlib import Path
import re
p = Path('src/Chitti.jsx')
s = p.read_text()
def once(old, new, label):
    global s
    if new and new in s:
        return
    if old not in s:
        raise SystemExit('Chitti patch failed: missing ' + label)
    s = s.replace(old, new, 1)
once("import { makeWinnerSchedule, memberBalanceSheet, paymentStatus } from './extras.js';", "import { makeWinnerSchedule, memberBalanceSheet, paymentStatus, localDateISO, validateChittiPayment, resolveChittiMemberDetails } from './extras.js';", 'local date helper')
once("const today = () => new Date().toISOString().slice(0, 10);", "const today = () => localDateISO();", 'device-local today')
once("const displayMonthly=takenSerial&&member?.takerMonthly!=null&&member.takerMonthly!==''?Number(member.takerMonthly):monthly;", "const selectedSerial=Math.max(1,Number(payment.month)||1); const displayMonthly=takenSerial&&selectedSerial>takenSerial&&member?.takerMonthly!=null&&member.takerMonthly!==''?Number(member.takerMonthly):monthly;", 'serial-specific monthly due')
once("const updateChit=async next=>{await onSave(next);};", "const updateChit=async next=>{return await onSave(next);};", 'propagate save result')
once("function updateDraftCount(value){const count=Math.max(1,Math.min(100,Number(value)||1));setDraft(prev=>({...prev,count,duration:prev.durationAuto?count:prev.duration,names:Array.from({length:count},(_,i)=>prev.names[i]||{name:'',phone:'',personId:''})}));}", "function updateDraftCount(value){if(value===''){setDraft(prev=>({...prev,count:'',duration:prev.durationAuto?'':prev.duration}));return;}const count=Math.max(0,Math.min(100,Number(value)||0));setDraft(prev=>({...prev,count,duration:prev.durationAuto?count:prev.duration,names:Array.from({length:count},(_,i)=>prev.names[i]||{name:'',phone:'',personId:''})}));}", 'allow clearing total members while typing')
once("function createChit(){", "async function createChit(){", 'await chitti save')
member_pattern = r"const members=draft\.names\.slice\(0,count\)\.map\(m=>\{.*?\}\);"
member_replacement = "const members=draft.names.slice(0,count).map(m=>{const details=resolveChittiMemberDetails(m,people);return {id:crypto.randomUUID(),name:details.name,phone:details.phone,photo:m.photo||'',personId:details.personId,monthlyOverride:null,takerMonthly:null,discountAmount:'',payments:[]};});"
if not re.search(member_pattern, s, flags=re.S):
    raise SystemExit('Chitti patch failed: member mapping not found')
s = re.sub(member_pattern, member_replacement, s, count=1, flags=re.S)
once("onSave(next);setSelected(next[0].id);", "if(!await updateChit(next)){setNotice(t('చిట్టి సేవ్ కాలేదు','Could not save Chitti'));return;}setSelected(next[0].id);", 'handle failed chitti save')
once("if(members.some(m=>!m.name)){setNotice(t('ప్రతి సభ్యుడి పేరు నమోదు చేయండి లేదా వ్యక్తిని ఎంచుకోండి','Enter or select every member name'));return;}", "if(members.some(m=>!m.name||String(m.phone||'').replace(/\\D/g,'').length<10)){setNotice(t('ప్రతి సభ్యుడి పేరు మరియు సరైన ఫోన్ నంబర్ నమోదు చేయండి','Enter each member name and a valid phone number'));return;}", 'required member phone')
new_add = "  async function addPayment(){if(!chit||!member)return;const serial=Number(payment.month);const due=displayMonthly;const afterTaking=Boolean(takenSerial&&serial>takenSerial);const validation=validateChittiPayment({mode:chit.mode,status:payment.status,amount:payment.amount,monthlyDue:due,afterTaking,takerMonthly:member.takerMonthly});if(validation){const messages={'rule-required':t('చిట్టి తీసుకున్న తర్వాతి వాయిదా నియమం నమోదు చేయాలి','Configure the post-taking installment rule before recording an Auto payment'),'amount':t('చెల్లించిన మొత్తం సరైనది కాదు','Enter a valid non-negative amount'),'pending-amount':t('Pending చెల్లింపుకు మొత్తం 0 ఉండాలి','Pending entries must have zero amount'),'partial-amount':t('Partial చెల్లింపుకు మొత్తం నమోదు చేయండి','Enter an amount for a partial payment'),'partial-not-less':t('Partial మొత్తం వాయిదా కంటే తక్కువగా ఉండాలి','Partial payment must be below the installment due'),'paid-under':t('Paid మొత్తము వాయిదా కంటే తక్కువగా ఉంది','Paid amount is below the installment due'),'rule-amount':t('నియమం తెలియదు. చెల్లించిన మొత్తాన్ని నమోదు చేయండి','Rule is unknown; enter the amount paid')};setNotice(messages[validation]||t('చెల్లింపు వివరాలు సరైనవి కావు','Invalid payment details'));return;}const amount=chit.mode==='auto'?(payment.amount===''?due:Math.min(Math.max(0,Number(payment.amount)||0),due)):payment.status==='pending'?0:payment.status==='paid'?(payment.amount===''&&due!=null?due:Math.max(0,Number(payment.amount)||0)):Math.max(0,Number(payment.amount)||0);const recordStatus=chit.mode==='auto'?paymentStatus(due,amount):payment.status;const record={id:crypto.randomUUID(),monthSerial:serial,amount,date:payment.date,status:recordStatus,note:payment.note.trim()};const next=chitties.map(c=>c.id===chit.id?{...c,members:c.members.map(m=>m.id===member.id?{...m,payments:[...(m.payments||[]),record]}:m)}:c);if(!await updateChit(next)){setNotice(t('చెల్లింపు సేవ్ కాలేదు','Payment could not be saved'));return;}setPayment({...payment,amount:'',note:''});setNotice(t('చెల్లింపు సేవ్ అయింది','Payment saved'));}"
if not re.search(r"^  async function addPayment\(\).*?$", s, re.M): raise SystemExit('Chitti patch failed: addPayment function')
s = re.sub(r"^  async function addPayment\(\).*?$", new_add, s, count=1, flags=re.M)
once("doc.text('Monthly installment: Rs. '+money(sheet.monthly)+' | Total paid: Rs. '+money(sheet.totalPaid),15,y);y+=6;doc.text('Outstanding: '+(sheet.totalOutstanding==null?'Rule required':'Rs. '+money(sheet.totalOutstanding)),15,y);y+=7;", "doc.text('Monthly installment: Rs. '+money(sheet.monthly)+' | Total paid: Rs. '+money(sheet.totalPaid),15,y);y+=6;doc.text('Outstanding: '+(sheet.totalOutstanding==null?'Rule required':'Rs. '+money(sheet.totalOutstanding)),15,y);y+=7;doc.text('Remaining installments: '+sheet.remainingInstallments,15,y);y+=6;if(sheet.takenSerial){doc.text('Old monthly installment: Rs. '+money(sheet.monthly)+' | Old obligation: Rs. '+money(sheet.oldObligation)+' | Remaining before taking: Rs. '+money(sheet.oldRemaining),15,y);y+=6;doc.text('Post-taking revised installment: '+(sheet.takerMonthly==null?'Rule required':'Rs. '+money(sheet.takerMonthly)),15,y);y+=6;doc.text('Post-taking total obligation: '+(sheet.postTakingObligation==null?'Rule required':'Rs. '+money(sheet.postTakingObligation)),15,y);y+=6;doc.text('Post-taking remaining: '+(sheet.postRemaining==null?'Rule required':'Rs. '+money(sheet.postRemaining)),15,y);y+=6;doc.text('Paid before taking: Rs. '+money(sheet.paidBeforeTaking)+' | Paid after taking: Rs. '+money(sheet.paidAfterTaking),15,y);y+=6;}else{doc.text('Non-taker monthly installment: Rs. '+money(sheet.monthly),15,y);y+=6;doc.text('Non-taker total obligation: Rs. '+money(sheet.nonTakerObligation),15,y);y+=6;doc.text('Non-taker remaining balance: Rs. '+money(sheet.nonTakerRemaining),15,y);y+=6;}", 'PDF obligation summary')
once("y+=2;doc.setFont('helvetica','bold');doc.text('Installment history',15,y);y+=7;doc.setFont('helvetica','normal');for(const h of sheet.history){if(y>270){doc.addPage();y=18;}doc.text(h.serial+'. '+h.date+' | Due Rs. '+money(h.monthlyDue)+' | Paid Rs. '+money(h.paid)+' | '+h.status,15,y);y+=6;}", "y+=2;doc.setFont('helvetica','bold');doc.text('Installment due history',15,y);y+=7;doc.setFont('helvetica','normal');for(const h of sheet.history){if(y>270){doc.addPage();y=18;}doc.text(h.serial+'. '+h.date+' | Due '+(h.monthlyDue==null?'Rule required':'Rs. '+money(h.monthlyDue))+' | Paid Rs. '+money(h.paid)+' | '+h.status,15,y);y+=6;};    y+=2;doc.setFont('helvetica','bold');doc.text('Actual payment records',15,y);y+=7;doc.setFont('helvetica','normal');for(const p of (member.payments||[]).slice().sort((a,b)=>a.monthSerial-b.monthSerial||a.date.localeCompare(b.date))){if(y>270){doc.addPage();y=18;}doc.text(p.monthSerial+'. Paid on '+p.date+' | Rs. '+money(p.amount)+' | '+p.status,15,y);y+=6;}", 'PDF actual payment dates')
once("const message='TR BOOK Chitti balance sheet for '+member.name+'. Chit: Rs. '+money(chit.value)+'. Paid: Rs. '+money(sheet.totalPaid)+'. Balance: '+(sheet.totalOutstanding==null?'Auction/discount rule needed':'Rs. '+money(sheet.totalOutstanding))+'. PDF statement attached/shared.';", "const message='TR BOOK Chitti balance sheet for '+member.name+(member.phone?' (WhatsApp target: '+member.phone+')':'')+'. Chit: Rs. '+money(chit.value)+'. Paid: Rs. '+money(sheet.totalPaid)+'. Balance: '+(sheet.totalOutstanding==null?'Auction/discount rule needed':'Rs. '+money(sheet.totalOutstanding))+'. PDF statement attached/shared.';", 'WhatsApp recipient context')
once("else{const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=fileName;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);if(member.phone){const digits=member.phone.replace(/\\D/g,'');const wa='https://wa.me/'+(digits.length===10?'91'+digits:digits)+'?text='+encodeURIComponent(message);window.open(wa,'_blank','noopener,noreferrer');}else if(navigator.share&&navigator.canShare?.({files:[new File([blob],fileName,{type:'application/pdf'})]})){await navigator.share({title:fileName,text:message,files:[new File([blob],fileName,{type:'application/pdf'})]});}}", "else{const shareFile=new File([blob],fileName,{type:'application/pdf'});if(navigator.share&&navigator.canShare?.({files:[shareFile]})){await navigator.share({title:fileName,text:message,files:[shareFile]});}else{const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=fileName;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);if(member.phone){const digits=member.phone.replace(/\\D/g,'');const wa='https://wa.me/'+(digits.length===10?'91'+digits:digits)+'?text='+encodeURIComponent(message);window.open(wa,'_blank','noopener,noreferrer');}}}", 'PDF share chooser')
once("<span>₹{money(h.monthlyDue)}</span><span>₹{money(h.paid)}</span><em className={'status '+h.status}>{h.status}</em>", "<span>{h.monthlyDue==null?t('నియమం అవసరం','Rule required'):'₹'+money(h.monthlyDue)}</span><span>₹{money(h.paid)}</span><em className={'status '+h.status}>{h.status}</em>", 'rule-required member history display')

# Clear, editable member rows: serial, name + overflow edit menu, phone + WhatsApp.
once("import { FileText, Plus, ChevronLeft, ChevronRight, MessageCircle, Wallet, CheckCircle2, AlertCircle, X } from 'lucide-react';",
     "import { FileText, Plus, ChevronLeft, ChevronRight, MessageCircle, Wallet, CheckCircle2, AlertCircle, X, MoreVertical, LockKeyhole, Phone } from 'lucide-react';",
     'member row menu icon')
# Add the draft row overflow-menu state only when it is not already present.
if "const [draftMenu,setDraftMenu]" not in s:
    draft_state = re.search(r"const (\[draft,setDraft\]=useState\(\{[^;]+\}\);)", s)
    if not draft_state:
        raise SystemExit('Chitti patch failed: draft state declaration not found')
    s = s[:draft_state.end()] + " const [draftMenu,setDraftMenu]=useState(-1);" + s[draft_state.end():]
once("function updateDraftMember(index,field,value){setDraft(prev=>({...prev,names:prev.names.map((m,i)=>i===index?{...m,[field]:value}:m)}));}",
     "function updateDraftMember(index,field,value){setDraft(prev=>({...prev,names:prev.names.map((m,i)=>i===index?{...m,[field]:value}:m)}));} function chooseDraftPerson(index,id){const person=people.find(p=>p.id===id);setDraft(prev=>({...prev,names:prev.names.map((m,i)=>i===index?{...m,personId:id,name:person?.name||'',phone:person?.phone||''}:m)}));setDraftMenu(-1);}",
     'existing person chooser')
old = r'''<div className="draftMembers">{draft.names.map((m,i)=><div className="draftMember" key={i}><b>{i+1}</b><select className="extraField" value={m.personId||''} onChange={e=>updateDraftMember(i,'personId',e.target.value)}><option value="">{t('కొత్త సభ్యుడు / పేరు నమోదు','New member / enter name')}</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><input className="extraField" value={m.name||''} onChange={e=>updateDraftMember(i,'name',e.target.value)} placeholder={t('పేరు','Name')}/><input className="extraField" inputMode="tel" value={m.phone||''} onChange={e=>updateDraftMember(i,'phone',e.target.value)} placeholder={t('ఫోన్','Phone')}/></div>)}</div>'''
neu = r'''<div className="draftMembers">{draft.names.map((m,i)=><div className="draftMember" key={i}><b className="draftSerial">{i+1}</b><div className="draftNameLine"><input className="extraField" value={m.name||''} onChange={e=>updateDraftMember(i,'name',e.target.value)} placeholder={t('సభ్యుడి పేరు నమోదు చేయండి','Enter member name')} aria-label={t('సభ్యుడి పేరు','Member name')}/><button type="button" className="draftMore" aria-label={t('పేరు, నంబర్ మార్చండి','Modify name and number')} onClick={()=>setDraftMenu(draftMenu===i?-1:i)}><MoreVertical size={19}/></button></div>{draftMenu===i&&<div className="draftAccountPicker"><label>{t('ఉన్న TR BOOK ఖాతా ఎంచుకోండి','Select existing TR BOOK account')}</label><select className="extraField" value={m.personId||''} onChange={e=>chooseDraftPerson(i,e.target.value)}><option value="">{t('కొత్త సభ్యుడు','New member')}</option>{people.map(p=><option key={p.id} value={p.id}>{p.name} {p.phone?'· '+p.phone:''}</option>)}</select><small>{t('పేరు, ఫోన్ నంబర్ క్రింది ఫీల్డ్స్‌లో మార్చవచ్చు','Edit the name and phone in the fields below')}</small></div>}<div className="draftPhoneLine"><input className="extraField" inputMode="tel" value={m.phone||''} onChange={e=>updateDraftMember(i,'phone',e.target.value)} placeholder={t('ఫోన్ నంబర్','Phone number')} aria-label={t('ఫోన్ నంబర్','Phone number')}/><a className="draftWhatsApp" href={m.phone?'https://wa.me/'+(m.phone.replace(/\D/g,'').length===10?'91'+m.phone.replace(/\D/g,''):m.phone.replace(/\D/g,'')):undefined} target="_blank" rel="noreferrer" aria-label="WhatsApp" onClick={e=>{if(!m.phone||m.phone.replace(/\D/g,'').length<10){e.preventDefault();setNotice(t('ముందుగా సరైన ఫోన్ నంబర్ నమోదు చేయండి','Enter a valid phone number first'));}}}><MessageCircle size={19}/></a></div></div>)}</div>'''
once(old,neu,'member entry row layout')

once('<button className="extraMini" onClick={()=>setCreate(false)}><X size={18}/></button>', '<button className="extraMini" onClick={()=>setCreate(false)} aria-label="Back to Chitti list"><ChevronLeft size={18}/></button>', 'full-screen Chitti create back action')


# Open each member as a dedicated profile page; keep the member list as its own view.
once("const t=(te,en)=>labels(te,en,lang); const [type,setType]=useState('local'); const [create,setCreate]=useState(false); const [selected,setSelected]=useState(''); const [memberId,setMemberId]=useState('');",
     "const t=(te,en)=>labels(te,en,lang); const [type,setType]=useState('local'); const [create,setCreate]=useState(false); const [selected,setSelected]=useState(''); const [memberId,setMemberId]=useState(''); const [memberPage,setMemberPage]=useState(false);",
     'dedicated member profile state')
once("setType('local');setSelected('');setMemberId('')", "setType('local');setSelected('');setMemberId('');setMemberPage(false)", 'reset profile on local tab')
once("setType('fixed');setSelected('');setMemberId('')", "setType('fixed');setSelected('');setMemberId('');setMemberPage(false)", 'reset profile on fixed tab')
once("onClick={()=>{setSelected(c.id);setMemberId(c.members[0]?.id||'')}}", "onClick={()=>{setSelected(c.id);setMemberId('');setMemberPage(false)}}", 'open member list when selecting a chit')
once("onClick={()=>{setSelected('');setMemberId('')}}", "onClick={()=>{setSelected('');setMemberId('');setMemberPage(false)}}", 'reset member page on chit list back')
once("setSelected(next[0].id);setMemberId(next[0].members[0]?.id||'');setCreate(false);",
     "setSelected(next[0].id);setMemberId('');setMemberPage(false);setCreate(false);",
     'show member list after creating a chit')
old_member_selector = r"""<label>{t('సభ్యుడి బ్యాలెన్స్ షీట్','Member balance sheet')}</label><select className="extraField" value={memberId} onChange={e=>setMemberId(e.target.value)}><option value="">{t('సభ్యుడిని ఎంచుకోండి','Select member')}</option>{chit.members.map(m=><option key={m.id} value={m.id}>{m.name} {m.phone?'· '+m.phone:''}</option>)}</select>"""
new_member_selector = r"""{!memberPage?<div className="chittiMemberList"><div className="memberListHeading"><b>{t('చిట్టీ సభ్యులు','Chitti members')}</b><small>{t('పేరు నొక్కితే పూర్తి వివరాలు తెరుచుకుంటాయి','Tap a name to open the full profile')}</small></div><div className="chittiMemberColumns"><span>{t('సభ్యుడు / ఫోన్','Person / phone')}</span><span>{t('చెల్లింపు వివరాలు','Payment details')}</span><span>{t('వాయిదా 1','Installment 1')}</span><span>{t('వాయిదా 2','Installment 2')}</span><span>{t('మొత్తం','Total')}</span></div>{chit.members.map((m,i)=>{const ms=memberBalanceSheet(chit,m.id);const digits=String(m.phone||'').replace(/\D/g,'');const taken=Boolean(ms?.takenSerial);const manualRow=chit.manualPlan?.[Math.max(0,(ms?.takenSerial||1)-1)]||chit.manualPlan?.[0];const regular=chit.mode==='manual'?Number(chit.manualPlan?.[0]?.regularAmount||0):Number(ms?.monthly||0);const after=chit.mode==='manual'?Number(manualRow?.afterTakingAmount||0):Number(ms?.takerMonthly||0);const total=regular+after;const pending=chit.mode==='manual'?Math.max(0,(chit.manualPlan||[]).reduce((sum,row,index)=>sum+Number(row.regularAmount||0)+(taken&&index+1>ms.takenSerial?Number(row.afterTakingAmount)||0:0),0)-Number(ms?.totalPaid||0)):ms?.totalOutstanding;return <div className="chittiMemberRow chittiMemberRowDetailed" key={m.id}><div className="chittiMemberIdentity"><b className="chittiSerial">{i+1}</b><div className="chittiMemberInfo"><div className="chittiNameActions"><button type="button" className="chittiMemberName" onClick={()=>{setMemberId(m.id);setMemberPage(true);setPayment({...payment,month:'1',amount:'',date:today(),status:'paid',note:''});}}>{m.name}</button>{digits.length>=10&&<div className="chittiQuickActions"><a className="chittiCallBtn" href={'tel:'+m.phone} aria-label="Call"><Phone size={16}/></a><a className="chittiMemberWA" href={'https://wa.me/'+(digits.length===10?'91'+digits:digits)} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle size={17}/></a></div>}</div><div className="chittiPhoneLine"><small>{m.phone||t('ఫోన్ నంబర్ లేదు','No phone number')}</small><span className="chittiDueLine">{t('డ్యూ బ్యాలెన్స్','Due balance')}: <b>{pending==null?t('నియమం అవసరం','Rule required'):'₹'+money(pending)}</b></span></div></div></div><div className="chittiAmountCell">₹{money(regular)}</div>{taken?<><div className="chittiAmountCell">₹{money(after)}</div><div className="chittiAmountCell chittiAmountTotal">₹{money(total)}</div></>:<div className="chittiLockedPair"><LockKeyhole size={16}/><b>Not Taken</b></div>}</div>})}</div>:member&&sheet&&<><button className="extraBack" onClick={()=>setMemberPage(false)}><ChevronLeft size={17}/>{t('సభ్యుల జాబితాకు తిరిగి','Back to member list')}</button><div className="memberSheet">"""
once(old_member_selector,new_member_selector,'member list and separate profile route')
once(r"""<div className="memberContact"><div><b>{member.name}</b>""",
     r"""<div className="memberProfileHeading"><b>{t('సభ్యుడి వివరాలు','Member Profile')}</b><small>{t('ప్రస్తుత సీరియల్','Current serial')} {chit.members.findIndex(m=>m.id===member.id)+1}{member.originalMemberSerial&&member.originalMemberSerial!==1?' · '+t('పాత సీరియల్','Previous serial')+' '+member.originalMemberSerial:''} · {chit.type==='local'?t('Local Chitti','Local Chitti'):t('Fixed Chitti','Fixed Chitti')} · {chit.mode==='auto'?'Auto':'Manual'}</small></div><div className="memberContact"><div><b>{member.name}</b>""",
     'member profile heading and serial')
once(r"""<div className="memberStatLine"><span>{t('మాసిక వాయిదా','Monthly installment')}</span><b>₹{money(sheet.monthly)}</b></div>""",
     r"""<div className="memberStatLine"><span>{t('చిట్టి విలువ','Chit value')}</span><b>₹{money(chit.value)}</b></div><div className="memberStatLine"><span>{t('మాసిక వాయిదా','Monthly installment')}</span><b>₹{money(sheet.monthly)}</b></div>""",
     'member profile chit value')
once(r"""<b>{t('చిట్టి తీసుకున్న సభ్యుడు','Chit taker')}</b><div className="memberStatLine"><span>{t('పాత బాకీ (తీసుకున్న నెల వరకు)','Old obligation up to taken month')}</span><b>₹{money(sheet.oldRemaining)}</b></div>""",
     r"""<b>{t('చిట్టి తీసుకున్న సభ్యుడు','Chit taker')}</b><div className="memberStatLine"><span>{t('తీసుకున్న serial','Taker serial')}</span><b>{sheet.takenSerial}</b></div><div className="memberStatLine"><span>{t('పాత నెలవారీ వాయిదా','Old monthly installment')}</span><b>₹{money(sheet.monthly)}</b></div><div className="memberStatLine"><span>{t('పాత మొత్తం బాధ్యత','Old total obligation')}</span><b>₹{money(sheet.oldObligation)}</b></div><div className="memberStatLine"><span>{t('పాత బాకీ (తీసుకున్న నెల వరకు)','Old obligation remaining up to taking')}</span><b>₹{money(sheet.oldRemaining)}</b></div>""",
     'taker old obligation detail')
once(r"""<div className="memberStatLine"><span>{t('తీసుకున్న తర్వాత కొత్త వాయిదా','Revised post-taking installment')}</span><b>{sheet.takerMonthly==null?t('Rule required','Rule required'):'₹'+money(sheet.takerMonthly)}</b></div><div className="memberStatLine"><span>{t('తర్వాత మిగిలిన బాకీ','Post-taking balance')}</span>""",
     r"""<div className="memberStatLine"><span>{t('తీసుకున్న తర్వాత కొత్త వాయిదా','Revised post-taking installment')}</span><b>{sheet.takerMonthly==null?t('Rule required','Rule required'):'₹'+money(sheet.takerMonthly)}</b></div><div className="memberStatLine"><span>{t('తీసుకున్న తర్వాత మొత్తం బాధ్యత','Post-taking total obligation')}</span><b>{sheet.postTakingObligation==null?t('Rule required','Rule required'):'₹'+money(sheet.postTakingObligation)}</b></div><div className="memberStatLine"><span>{t('తర్వాత మిగిలిన బాకీ','Post-taking balance')}</span>""",
     'taker revised obligation detail')
once(r"""<div className="memberStatLine"><span>{t('మొత్తం బాకీ','Total balance')}</span><b>₹{money(sheet.nonTakerRemaining)}</b></div>""",
     r"""<div className="memberStatLine"><span>{t('సాధారణ మొత్తం బాధ్యత','Non-taker total obligation')}</span><b>₹{money(sheet.nonTakerObligation)}</b></div><div className="memberStatLine"><span>{t('మొత్తం బాకీ','Total balance')}</span><b>₹{money(sheet.nonTakerRemaining)}</b></div>""",
     'non-taker obligation detail')
once(r"""<button className="extraPrimary sharePdf" onClick={shareStatement}><FileText size={17}/>{t('PDF Balance Sheet / WhatsApp Share','PDF Balance Sheet / WhatsApp Share')}</button></div>}""",
     r"""<button className="extraPrimary sharePdf" onClick={shareStatement}><FileText size={17}/>{t('PDF Balance Sheet / WhatsApp Share','PDF Balance Sheet / WhatsApp Share')}</button></div></>}""",
     'close dedicated member profile view')
once(r"""    <div className="winnerSchedule"><b>{t('నెలవారీ serial / taker','Month serial / taker schedule')}</b>""",
     r"""    {!memberPage&&<div className="winnerSchedule"><b>{t('నెలవారీ serial / taker','Month serial / taker schedule')}</b>""",
     'hide chit schedule while member profile is open')
once(r"""aria-label="Taking date"/></div>)}</div></>}""",
     r"""aria-label="Taking date"/></div>)}</div>}</>}""",
     'close member-list-only schedule')


# Keep the profile wrapper singular and group the non-taker summary as one JSX branch.
once('{member&&sheet&&<div className="memberSheet">', '', 'remove duplicate member profile wrapper')
once(r""":<div className="memberStatLine"><span>{t('సాధారణ మొత్తం బాధ్యత','Non-taker total obligation')}</span><b>₹{money(sheet.nonTakerObligation)}</b></div><div className="memberStatLine"><span>{t('మొత్తం బాకీ','Total balance')}</span><b>₹{money(sheet.nonTakerRemaining)}</b></div>}""",
     r""":<><div className="memberStatLine"><span>{t('సాధారణ మొత్తం బాధ్యత','Non-taker total obligation')}</span><b>₹{money(sheet.nonTakerObligation)}</b></div><div className="memberStatLine"><span>{t('మొత్తం బాకీ','Total balance')}</span><b>₹{money(sheet.nonTakerRemaining)}</b></div></>}""",
     'group non-taker obligation rows')


once(r"""<div className="memberStatLine"><span>{t('చిట్టి విలువ','Chit value')}</span><b>₹{money(chit.value)}</b></div><div className="memberStatLine"><span>{t('మాసిక వాయిదా','Monthly installment')}</span><b>₹{money(sheet.monthly)}</b></div><div className="memberStatLine"><span>{t('మొత్తం చిట్టి','Total chit')}</span><b>₹{money(chit.value)}</b></div>""",
     r"""<div className="memberStatLine"><span>{t('చిట్టి విలువ','Chit value')}</span><b>₹{money(chit.value)}</b></div><div className="memberStatLine"><span>{t('తీసుకున్న స్థితి','Taking status')}</span><b>{sheet.takenSerial?t('తీసుకున్నారు','Taken'):t('ఇంకా తీసుకోలేదు','Not taken')}</b></div><div className="memberTakingActions">{!member.takingUsed&&<button type="button" className="extraPrimary" onClick={()=>setMemberTaking(true)} disabled={Boolean(sheet.takenSerial)}>{t('Taking','Taking')}</button>}<button type="button" className="extraSecondary" onClick={()=>setMemberTaking(false)} disabled={!sheet.takenSerial}>{t('Non Taking','Non Taking')}</button></div><div className="memberStatLine"><span>{t('మాసిక వాయిదా','Monthly installment')}</span><b>₹{money(sheet.monthly)}</b></div><div className="memberStatLine"><span>{t('మిగిలిన వాయిదాలు','Remaining installments')}</span><b>{sheet.remainingInstallments}</b></div>""",
     'profile taking status and remaining installments')
once(r"""<div className="memberStatLine"><span>{t('పాత బాకీ (తీసుకున్న నెల వరకు)','Old obligation remaining up to taking')}</span><b>₹{money(sheet.oldRemaining)}</b></div>""",
     r"""<div className="memberStatLine"><span>{t('పాత బాకీ (తీసుకున్న నెల వరకు)','Old obligation remaining up to taking')}</span><b>₹{money(sheet.oldRemaining)}</b></div><div className="memberStatLine"><span>{t('తీసుకునే ముందు చెల్లించినది','Paid before taking')}</span><b>₹{money(sheet.paidBeforeTaking)}</b></div><div className="memberStatLine"><span>{t('తీసుకున్న తర్వాత చెల్లించినది','Paid after taking')}</span><b>₹{money(sheet.paidAfterTaking)}</b></div>""",
     'profile payments split around taking')


once("function updateMember(field,value){const next=chitties.map(c=>c.id===chit.id?{...c,members:c.members.map(m=>m.id===member.id?{...m,[field]:value}:m)}:c);updateChit(next);}",
     "async function updateMember(field,value){const next=chitties.map(c=>c.id===chit.id?{...c,members:c.members.map(m=>m.id===member.id?{...m,[field]:value}:m)}:c);if(!await updateChit(next)){setNotice(t('సభ్యుడి వివరాలు సేవ్ కాలేదు','Could not save member details'));return false;}return true;}",
     'check member save result')
# Preserve the pre-taking monthly amount as a snapshot so later edits cannot rewrite history.
once("function updateSchedule(serial,field,value){const next=chitties.map(c=>c.id===chit.id?{...c,schedule:c.schedule.map(row=>row.serial===serial?{...row,[field]:value}:row)}:c);updateChit(next);}",
     "async function updateSchedule(serial,field,value){const currentRow=chit?.schedule.find(row=>row.serial===serial);const targetId=field==='memberId'?value:currentRow?.memberId;const target=chit?.members.find(m=>m.id===targetId);const base=Number(chit?.value||0)/Math.max(1,Number(chit?.duration||1));const snapshot=target?Math.max(0,Number(target.monthlyOverride??base)||0):null;const next=chitties.map(c=>{if(c.id!==chit.id)return c;let members=c.members;if(field==='takenDate'&&value&&target){const originalMemberSerial=target.originalMemberSerial??currentRow?.serial??members.findIndex(m=>m.id===targetId)+1;members=members.map(m=>m.id===targetId?{...m,originalMemberSerial:m.originalMemberSerial??originalMemberSerial,takenMemberSerial:1}:m);const taker=members.find(m=>m.id===targetId);members=[taker,...members.filter(m=>m.id!==targetId)];}return {...c,members,schedule:c.schedule.map(row=>{if(row.serial!==serial)return row;if(field==='takenDate')return {...row,takenDate:value,oldMonthly:value?(row.oldMonthly??snapshot):null};if(field==='memberId')return {...row,memberId:value,oldMonthly:row.takenDate?snapshot:row.oldMonthly};return {...row,[field]:value};})};});if(!await updateChit(next)){setNotice(t('Serial వివరాలు సేవ్ కాలేదు','Could not save schedule details'));return false;}return true;} async function setMemberTaking(taking){if(!member||!chit)return;const existing=(chit.schedule||[]).find(row=>row.memberId===member.id&&row.takenDate);if(taking&&member.takingUsed){setNotice(t('ఈ సభ్యుడు ఈ సైకిల్‌లో ఇప్పటికే ఒకసారి Taking పొందారు','This member has already used their one Taking in this cycle'));return;}if(taking&&existing){setNotice(t('ఈ సభ్యుడు ఇప్పటికే చిట్టి తీసుకున్నారు','This member is already marked as taken'));return;}if(!taking&&!existing){setNotice(t('ఈ సభ్యుడు ఇంకా చిట్టి తీసుకోలేదు','This member is already marked as not taken'));return;}const target=taking?((chit.schedule||[]).find(row=>row.memberId===member.id&&!row.takenDate)||(chit.schedule||[]).find(row=>!row.memberId&&!row.takenDate)):existing;if(!target){setNotice(t('ఈ సభ్యుడికి ఖాళీ serial schedule లేదు','No available serial schedule for this member'));return;}const snapshot=Math.max(0,Number(member.monthlyOverride??(Number(chit.value||0)/Math.max(1,Number(chit.duration||1))))||0);const next=chitties.map(c=>{if(c.id!==chit.id)return c;let members=c.members;if(taking){const originalMemberSerial=member.originalMemberSerial??target.serial??members.findIndex(m=>m.id===member.id)+1;members=members.map(m=>m.id===member.id?{...m,takingUsed:true,originalMemberSerial:m.originalMemberSerial??originalMemberSerial,takenMemberSerial:1}:m);const taker=members.find(m=>m.id===member.id);members=[taker,...members.filter(m=>m.id!==member.id)];}return {...c,members,schedule:c.schedule.map(row=>row.serial!==target.serial?row:(taking?{...row,memberId:member.id,takenDate:today(),oldMonthly:row.oldMonthly??snapshot}:{...row,takenDate:'',oldMonthly:null}))};});if(!await updateChit(next)){setNotice(t('Taking స్థితి సేవ్ కాలేదు','Could not save taking status'));return;}setNotice(taking?t('చిట్టి తీసుకున్నట్లు నమోదు అయింది','Member marked as Taken'):t('చిట్టి తీసుకోలేదని నమోదు అయింది','Member marked as Non Taking'));}",
     'snapshot original monthly installment when a member takes the chit')
once("doc.text('Old monthly installment: Rs. '+money(sheet.monthly)",
     "doc.text('Old monthly installment: Rs. '+money(sheet.oldMonthly)",
     'PDF original monthly installment snapshot')
once(r"""<span>{t('పాత నెలవారీ వాయిదా','Old monthly installment')}</span><b>₹{money(sheet.monthly)}</b>""",
     r"""<span>{t('పాత నెలవారీ వాయిదా','Old monthly installment')}</span><b>₹{money(sheet.oldMonthly)}</b>""",
     'profile original monthly installment snapshot')

# Optional Chitti member photos: resize before saving, then persist as member.photo.
photo_patch = r'''
once("function updateDraftMember(index,field,value){", "async function setDraftPhoto(index,file,apply){if(!file)return;if(!file.type.startsWith('image/')){setNotice(t('ఫోటో ఫైల్ ఎంచుకోండి','Choose an image file'));return;}if(file.size>8*1024*1024){setNotice(t('ఫోటో 8MB లోపు ఉండాలి','Photo must be under 8MB'));return;}try{const bitmap=await createImageBitmap(file);const scale=Math.min(1,640/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.78));if(!blob)throw new Error('Photo conversion failed');const photo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});apply(photo);}catch(error){setNotice(t('ఫోటో జోడించలేకపోయాం','Could not add photo'));}} function updateDraftMember(index,field,value){", 'member photo resize helper')
once("<b className=\"chittiSerial\">{i+1}</b><div className=\"chittiMemberInfo\">", "<b className=\"chittiSerial\">{i+1}</b>{m.photo?<img className=\"chittiMemberAvatar\" src={m.photo} alt={m.name}/>:<span className=\"chittiMemberAvatar chittiAvatarEmpty\">{(m.name||'?').slice(0,1).toUpperCase()}</span>}<div className=\"chittiMemberInfo\">", 'member list avatar')
once("<div className=\"memberContact\"><div><b>{member.name}</b>", "<div className=\"memberContact\"><div className=\"memberPhotoEdit\">{member.photo?<img src={member.photo} alt={member.name}/>:<span>{(member.name||'?').slice(0,1).toUpperCase()}</span>}<label className=\"extraMini\">{t('ఫోటో జోడించు / మార్చు','Add / change photo')}<input type=\"file\" accept=\"image/*\" onChange={e=>{const f=e.target.files?.[0];if(f)setDraftPhoto(-1,f,photo=>updateMember('photo',photo));e.target.value='';}}/></label>{member.photo&&<button type=\"button\" className=\"extraMini\" onClick={()=>updateMember('photo','')}>{t('తొలగించు','Remove')}</button>}</div><div><b>{member.name}</b>", 'member profile photo controls')
once("<div className=\"draftPhoneLine\"><input className=\"extraField\" inputMode=\"tel\"", "<div className=\"draftPhotoLine\">{m.photo?<img src={m.photo} alt={m.name||'Member'} className=\"draftPhotoPreview\"/>:<span className=\"draftPhotoEmpty\">{t('ఫోటో లేదు','No photo')}</span>}<label className=\"draftPhotoButton\">{t('ఫోటో జోడించు (Optional)','Add photo (Optional)')}<input type=\"file\" accept=\"image/*\" onChange={e=>{const f=e.target.files?.[0];if(f)setDraftPhoto(i,f,photo=>updateDraftMember(i,'photo',photo));e.target.value='';}}/></label>{m.photo&&<button type=\"button\" className=\"draftPhotoRemove\" onClick={()=>updateDraftMember(i,'photo','')}>{t('తొలగించు','Remove')}</button>}</div><div className=\"draftPhoneLine\"><input className=\"extraField\" inputMode=\"tel\"", 'member create photo picker')
'''
if "memberPhotoEdit" in s or "draftPhotoLine" in s: raise SystemExit('photo patch already applied')
exec(photo_patch)


# Chitti creation is a full-screen page, not a bottom-sheet modal.
once('className="extraModalOverlay"', 'className="chittiCreateOverlay"', 'full-screen Chitti creation overlay')
once('className="extraModal"', 'className="chittiCreatePage"', 'full-screen Chitti creation page')

s = s.replace("TR BOOK", "TR ACCOUNTANT").replace("TR-BOOK-", "TR-ACCOUNTANT-")


# Add visible modify/delete actions for each Chitti and member.
# Normalize new-Chitti defaults and add action-menu state against the actual source declaration.
draft_state = re.search(r"const \[draft,setDraft\]=useState\(\{[^;]+\}\);", s)
if not draft_state:
    raise SystemExit('Chitti patch failed: draft state declaration not found')
state = draft_state.group(0)
state = re.sub(r"count:(?:'[^']*'|\\d+)", "count:0", state)
state = re.sub(r"duration:(?:'[^']*'|\\d+)", "duration:0", state)
# draftMenu is already added by the member-row patch above; do not declare it twice.
if "const [chitMenu,setChitMenu]" not in state:
    state += " const [chitMenu,setChitMenu]=useState('');"
if "const [memberMenu,setMemberMenu]" not in state:
    state += " const [memberMenu,setMemberMenu]=useState('');"
s = s[:draft_state.start()] + state + s[draft_state.end():]
once("async function updateMember(field,value){const next=chitties.map(c=>c.id===chit.id?{...c,members:c.members.map(m=>m.id===member.id?{...m,[field]:value}:m)}:c);if(!await updateChit(next)){setNotice(t('సభ్యుడి వివరాలు సేవ్ కాలేదు','Could not save member details'));return false;}return true;}",
     "async function updateMember(field,value){const next=chitties.map(c=>c.id===chit.id?{...c,members:c.members.map(m=>m.id===member.id?{...m,[field]:value}:m)}:c);if(!await updateChit(next)){setNotice(t('సభ్యుడి వివరాలు సేవ్ కాలేదు','Could not save member details'));return false;}return true;} async function modifyChit(c){const value=window.prompt(t('చిట్టీ మొత్తం మార్చండి','Modify chit value'),String(c.value));if(value===null)return;const duration=window.prompt(t('నెలల సంఖ్య మార్చండి','Modify duration in months'),String(c.duration));if(duration===null)return;const startDate=window.prompt(t('ప్రారంభ తేదీ (YYYY-MM-DD)','Start date (YYYY-MM-DD)'),c.startDate||today());if(startDate===null)return;const v=Number(value),d=Number(duration);if(!Number.isFinite(v)||v<=0||!Number.isInteger(d)||d<1||d<c.count||!/^\\d{4}-\\d{2}-\\d{2}$/.test(startDate)){setNotice(t('చిట్టీ వివరాలు సరైనవి కావు','Invalid chit details'));return;}const next=chitties.map(item=>item.id===c.id?{...item,value:v,duration:d,startDate,schedule:makeWinnerSchedule(item.members.map(m=>m.id),d,startDate).map((row,i)=>({...row,...(item.schedule?.[i]||{})}))}:item);if(await updateChit(next))setNotice(t('చిట్టీ వివరాలు మార్చబడ్డాయి','Chitti updated'));else setNotice(t('చిట్టీ మార్చలేకపోయాం','Could not update Chitti'));setChitMenu('');} async function deleteChit(c){if(!window.confirm(t('ఈ చిట్టీని పూర్తిగా తొలగించాలా? చెల్లింపు వివరాలు కూడా తొలగుతాయి.','Delete this Chitti? Its payment records will also be deleted.')))return;const next=chitties.filter(item=>item.id!==c.id);if(await updateChit(next)){if(selected===c.id){setSelected('');setMemberId('');setMemberPage(false);}setNotice(t('చిట్టీ తొలగించబడింది','Chitti deleted'));}else setNotice(t('చిట్టీ తొలగించలేకపోయాం','Could not delete Chitti'));setChitMenu('');} async function modifyMember(m){const name=window.prompt(t('సభ్యుడి పేరు మార్చండి','Modify member name'),m.name||'');if(name===null)return;const phone=window.prompt(t('ఫోన్ నంబర్ మార్చండి','Modify phone number'),m.phone||'');if(phone===null)return;if(!name.trim()||String(phone).replace(/\\D/g,'').length<10){setNotice(t('సరైన పేరు, ఫోన్ నంబర్ నమోదు చేయండి','Enter a valid name and phone number'));return;}const next=chitties.map(c=>c.id===chit.id?{...c,members:c.members.map(item=>item.id===m.id?{...item,name:name.trim(),phone:phone.trim()}:item)}:c);if(await updateChit(next))setNotice(t('సభ్యుడి వివరాలు మార్చబడ్డాయి','Member updated'));else setNotice(t('సభ్యుడి వివరాలు మార్చలేకపోయాం','Could not update member'));setMemberMenu('');} async function deleteMember(m){if(!window.confirm(t(m.name+' సభ్యుడిని తొలగించాలా? చెల్లింపు చరిత్ర కూడా తొలగుతుంది.','Delete '+m.name+'? Their payment history will also be deleted.')))return;const next=chitties.map(c=>c.id===chit.id?{...c,members:c.members.filter(item=>item.id!==m.id),schedule:c.schedule.map(row=>row.memberId===m.id?{...row,memberId:''}:row)}:c);if(await updateChit(next)){if(memberId===m.id){setMemberId('');setMemberPage(false);}setNotice(t('సభ్యుడు తొలగించబడ్డారు','Member deleted'));}else setNotice(t('సభ్యుడిని తొలగించలేకపోయాం','Could not delete member'));setMemberMenu('');}",
     'Chitti and member edit/delete handlers')
once("{filtered.map(c=><button className=\"chitCard\" key={c.id} onClick={()=>{setSelected(c.id);setMemberId('');setMemberPage(false)}}><span><b>₹{money(c.value)}</b><small>{c.count} {t('సభ్యులు','members')} · {c.duration} {t('నెలలు','months')} · {c.mode==='auto'?'Auto':'Manual'}</small></span><ChevronRight/></button>)}",
     "{filtered.map(c=><div className=\"chitCardActions\" key={c.id}><button className=\"chitCard\" onClick={()=>{setSelected(c.id);setMemberId('');setMemberPage(false)}}><span><b>₹{money(c.value)}</b><small>{c.count} {t('సభ్యులు','members')} · {c.duration} {t('నెలలు','months')} · {c.mode==='auto'?'Auto':'Manual'}</small></span><ChevronRight/></button><button type=\"button\" className=\"chittiActionMenuButton\" aria-label=\"Chitti actions\" onClick={()=>setChitMenu(chitMenu===c.id?'':c.id)}><MoreVertical size={20}/></button>{chitMenu===c.id&&<div className=\"chittiActionMenu\"><button onClick={()=>modifyChit(c)}>{t('మార్చు','Modify')}</button><button className=\"dangerAction\" onClick={()=>deleteChit(c)}>{t('తొలగించు','Delete')}</button></div>}</div>)}",
     'Chitti list action menu')
once("<div className=\"chittiLockedPair\"><LockKeyhole size={16}/><b>Not Taken</b></div>}</div>})}</div>",
     "<div className=\"chittiLockedPair\"><LockKeyhole size={16}/><b>Not Taken</b></div>}<button type=\"button\" className=\"chittiActionMenuButton memberActionButton\" aria-label=\"Member actions\" onClick={()=>setMemberMenu(memberMenu===m.id?'':m.id)}><MoreVertical size={19}/></button>{memberMenu===m.id&&<div className=\"chittiActionMenu memberActionMenu\"><button onClick={()=>modifyMember(m)}>{t('Modify','Modify')}</button><button className=\"dangerAction\" onClick={()=>deleteMember(m)}>{t('Delete','Delete')}</button></div>}</div>})}</div>",
     'Member list action menu')


# Chitti name: persist it and show it in the create form.
if "name:'',value:''" not in s and "name:'',value:" not in s:
    s = s.replace("useState({value:'',count:'',startDate:today(),duration:'',durationAuto:true,mode:'auto',type:'local',names:[]})",
                  "useState({name:'',value:'',count:'',startDate:today(),duration:'',durationAuto:true,mode:'auto',type:'local',names:[]})", 1)
if "draft.name" not in s:
    form_input = re.search(r"(<input[^>]*value=\{draft\.value\}[^>]*/?>)", s)
    if not form_input:
        raise SystemExit('Chitti patch failed: value input for adding Chitti name not found')
    name_input = '<input className="extraField" value={draft.name||\'\'} onChange={e=>setDraft(prev=>({...prev,name:e.target.value}))} placeholder={t(\'చిట్టీ పేరు\',\'Chitti name\')} aria-label={t(\'చిట్టీ పేరు\',\'Chitti name\')}/>'
    s = s[:form_input.start()] + name_input + s[form_input.start():]
    create_start = s.find("async function createChit()")
    if create_start < 0:
        raise SystemExit('Chitti patch failed: create function not found for name validation')
    object_match = re.search(r"(const next=\[\{id:crypto\.randomUUID\(\),)", s[create_start:])
    if not object_match:
        raise SystemExit('Chitti patch failed: new Chitti object not found for name persistence')
    pos = create_start + object_match.end()
    s = s[:pos] + "name:draft.name.trim()," + s[pos:]
    s = s.replace("function createChit(){", "function createChit(){", 1)


# Manual Chitti: user-authored month-by-month plan. No automatic installment/profit/interest calculation.
if "manualPlan:[]" not in s:
    s = s.replace("duration:'',durationAuto:true,mode:'auto'", "duration:'',durationAuto:true,manualPlan:[],mode:'auto'", 1)
if "function updateDraftDuration(value)" not in s:
    anchor = "function updateDraftCount(value){"
    if anchor not in s:
        raise SystemExit('Chitti patch failed: duration handler insertion point missing')
    fn = "function updateDraftDuration(value){if(value===''){setDraft(prev=>({...prev,duration:'',manualPlan:[]}));return;}const duration=Math.max(0,Math.min(120,Number(value)||0));setDraft(prev=>({...prev,duration,manualPlan:Array.from({length:duration},(_,i)=>prev.manualPlan?.[i]||{date:'',payable:'',profit:'',interest:'',total:''})}));}"
    s = s.replace(anchor, fn+anchor, 1)
# Bind the duration field to the manual-plan row count.
duration_input = re.search(r"<input([^>]*value=\{draft\.duration\}[^>]*)onChange=\{e=>setDraft\(prev=>\(\{\.\.\.prev,duration:[^}]+\}\)\)\}([^>]*)/>", s)
if duration_input and "updateDraftDuration(e.target.value)" not in duration_input.group(0):
    s = s[:duration_input.start()] + duration_input.group(0).replace("onChange={e=>setDraft(prev=>({...prev,duration:e.target.value}))}", "onChange={e=>updateDraftDuration(e.target.value)}") + s[duration_input.end():]
elif "value={draft.duration}" not in s:
    raise SystemExit('Chitti patch failed: duration input not found')
# Render editable plan rows in Manual mode, immediately before member rows.
if "manualChittiPlan" not in s:
    anchor = '<div className="draftMembers">'
    if anchor not in s:
        raise SystemExit('Chitti patch failed: member rows anchor for manual plan not found')
    block = r'''<div className="draftMembers">{draft.mode==='manual'&&<section className="manualChittiPlan"><h3>{t('మాన్యువల్ నెలవారీ ప్లాన్','Manual monthly plan')}</h3><p>{t('ప్రతి నెల మొత్తాలను మీరే నమోదు చేయండి. యాప్ లెక్కలు మార్చదు.','Enter each month yourself. The app will not calculate or change these amounts.')}</p><div className="manualPlanHeader"><span>{t('నెల / తేదీ','Month / date')}</span><span>{t('కట్టవలసినది','Payable')}</span><span>{t('Profit','Profit')}</span><span>{t('Interest','Interest')}</span><span>{t('మొత్తం','Total')}</span></div>{(draft.manualPlan||[]).map((row,i)=><div className="manualPlanRow" key={i}><b>{i+1}</b><input className="extraField" type="date" value={row.date||''} onChange={e=>setDraft(prev=>({...prev,manualPlan:prev.manualPlan.map((x,j)=>j===i?{...x,date:e.target.value}:x)}))} aria-label={'Month '+(i+1)+' date'}/><input className="extraField" inputMode="decimal" placeholder={t('కట్టవలసినది','Payable')} value={row.payable??''} onChange={e=>setDraft(prev=>({...prev,manualPlan:prev.manualPlan.map((x,j)=>j===i?{...x,payable:e.target.value}:x)}))}/><input className="extraField" inputMode="decimal" placeholder="Profit" value={row.profit??''} onChange={e=>setDraft(prev=>({...prev,manualPlan:prev.manualPlan.map((x,j)=>j===i?{...x,profit:e.target.value}:x)}))}/><input className="extraField" inputMode="decimal" placeholder="Interest" value={row.interest??''} onChange={e=>setDraft(prev=>({...prev,manualPlan:prev.manualPlan.map((x,j)=>j===i?{...x,interest:e.target.value}:x)}))}/><input className="extraField" inputMode="decimal" placeholder={t('మొత్తం','Total')} value={row.total??''} onChange={e=>setDraft(prev=>({...prev,manualPlan:prev.manualPlan.map((x,j)=>j===i?{...x,total:e.target.value}:x)}))}/></div>)}</section>}'''
    s = s.replace(anchor, block, 1)
# Persist the exact manual plan with each Chitti.
if "manualPlan:draft.mode==='manual'" not in s:
    create_start = s.find("async function createChit()")
    object_match = re.search(r"(const next=\[\{id:crypto\.randomUUID\(\),)", s[create_start:])
    if create_start < 0 or not object_match:
        raise SystemExit('Chitti patch failed: create object for manual plan persistence not found')
    pos = create_start + object_match.end()
    s = s[:pos] + "manualPlan:draft.mode==='manual'?(draft.manualPlan||[]).map(row=>({...row})):[]," + s[pos:]
# Manual member statements use the explicitly entered month amount; do not apply auto rules.
if "manualPlan?.[selectedSerial-1]" not in s:
    old = "const selectedSerial=Math.max(1,Number(payment.month)||1); const displayMonthly=takenSerial&&selectedSerial>takenSerial&&member?.takerMonthly!=null&&member.takerMonthly!==''?Number(member.takerMonthly):monthly;"
    new = "const selectedSerial=Math.max(1,Number(payment.month)||1); const manualDue=chit?.mode==='manual'?Number(chit.manualPlan?.[selectedSerial-1]?.payable??NaN):NaN; const displayMonthly=chit?.mode==='manual'?(Number.isFinite(manualDue)?manualDue:null):(takenSerial&&selectedSerial>takenSerial&&member?.takerMonthly!=null&&member.takerMonthly!==''?Number(member.takerMonthly):monthly);"
    if old in s: s=s.replace(old,new,1)
# Add styling for compact horizontally scrollable month plan rows.


# Start every new Chitti with no members prefilled. The user enters the
# member count first; updateDraftCount then creates only blank member rows.
def replace_required(old, new, label):
    global s
    if old in s:
        s = s.replace(old, new)
    elif new not in s:
        raise SystemExit('Chitti empty-member default patch failed: ' + label)

replace_required(
    "useState({value:'',count:2,startDate:today(),duration:2,durationAuto:true,mode:'auto',type:'local',names:[]})",
    "useState({value:'',count:0,startDate:today(),duration:0,durationAuto:true,mode:'auto',type:'local',names:[]})",
    'initial draft defaults'
)
replace_required(
    "setDraft({value:'',count:2,startDate:today(),duration:2,durationAuto:true,mode:'auto',type:'local',names:[]})",
    "setDraft({value:'',count:0,startDate:today(),duration:0,durationAuto:true,mode:'auto',type:'local',names:[]})",
    'post-create draft reset'
)
replace_required(
    "setDraft({value:'',count:2,startDate:today(),duration:2,durationAuto:true,mode:'auto',type,names:Array.from({length:2},()=>({name:'',phone:'',personId:''}))})",
    "setDraft({value:'',count:0,startDate:today(),duration:0,durationAuto:true,mode:'auto',type,names:[]})",
    'New Chitti open handler'
)


# Manual Chitti installment grid: one row per duration, three side-by-side
# amount fields. Manual mode does not ask for member names in this creation step.
s = s.replace(
    "manualPlan:Array.from({length:duration},(_,i)=>prev.manualPlan?.[i]||{date:'',payable:'',profit:'',interest:'',total:''})",
    "manualPlan:Array.from({length:duration},(_,i)=>prev.manualPlan?.[i]||{regularAmount:'',afterTakingAmount:'',total:''})"
)
manual_start = s.find('<section className="manualChittiPlan">')
manual_end = s.find('</section>}', manual_start)
if manual_start < 0 or manual_end < 0:
    raise SystemExit('Chitti manual installment grid patch failed: plan section not found')
manual_end += len('</section>}')
manual_grid = r'''<section className="manualChittiPlan"><h3>{t('మాన్యువల్ నెలవారీ ప్లాన్','Manual monthly plan')}</h3><p>{t('ప్రతి వాయిదాకు రెండు మొత్తాలు నమోదు చేయండి. మొత్తం ఆటోమేటిక్‌గా కలుస్తుంది.','Enter both amounts for each installment. Total is added automatically.')}</p><div className="manualPlanHeader"><span>{t('సాధారణ వాయిదా','Regular amount')}</span><span>{t('ఎత్తుకున్న తర్వాత','Increase after taking')}</span><span>{t('మొత్తం','Total')}</span></div>{(draft.manualPlan||[]).map((row,i)=>{const total=(row.regularAmount===''||row.regularAmount==null)&&(row.afterTakingAmount===''||row.afterTakingAmount==null)?'':((Number(row.regularAmount)||0)+(Number(row.afterTakingAmount)||0));return <div className="manualPlanRow" key={i}><b>{i+1}</b><input className="extraField" inputMode="decimal" placeholder={t('సాధారణ మొత్తం','Regular amount')} value={row.regularAmount??''} onChange={e=>setDraft(prev=>({...prev,manualPlan:prev.manualPlan.map((x,j)=>j===i?{...x,regularAmount:e.target.value}:x)}))}/><input className="extraField" inputMode="decimal" placeholder={t('ఎత్తుకున్న తర్వాత','After taking amount')} value={row.afterTakingAmount??''} onChange={e=>setDraft(prev=>({...prev,manualPlan:prev.manualPlan.map((x,j)=>j===i?{...x,afterTakingAmount:e.target.value}:x)}))}/><input className="extraField manualPlanTotal" inputMode="decimal" readOnly value={total} placeholder={t('మొత్తం','Total')} aria-label={'Installment '+(i+1)+' total'}/></div>})}</section>}'''
# Align the three manual-plan headers with their actual input columns.
# The row number occupies the first grid column, so the header needs an empty
# leading cell too. Use short placeholders so they remain readable on phones.
manual_grid = manual_grid.replace(
    '<div className="manualPlanHeader"><span>{t(\'సాధారణ వాయిదా\',\'Regular amount\')}</span>',
    '<div className="manualPlanHeader"><span aria-hidden="true"></span><span>{t(\'సాధారణ వాయిదా\',\'Regular\')}</span>'
)
manual_grid = manual_grid.replace(
    "t('ఎత్తుకున్న తర్వాత','After taking')",
    "t('తీసుకున్న తర్వాత పెరిగిన అమౌంట్','Increase after taking')"
)
manual_grid = manual_grid.replace(
    "placeholder={t('సాధారణ మొత్తం','Regular amount')}",
    "placeholder={t('సాధారణం','Regular')} aria-label={t('సాధారణ వాయిదా మొత్తం','Regular installment amount')}"
)
manual_grid = manual_grid.replace(
    "placeholder={t('ఎత్తుకున్న తర్వాత','After taking amount')}",
    "placeholder={t('పెరిగినది','Increase')} aria-label={t('తీసుకున్న తర్వాత పెరిగిన మొత్తం','Increase after taking')}"
)
manual_grid = manual_grid.replace(
    "placeholder={t('మొత్తం','Total')}",
    "placeholder={t('మొత్తం','Total')}"
)
s = s[:manual_start] + manual_grid + s[manual_end:]
# In Manual mode the installment grid replaces the name/phone entry rows.
s = s.replace("{draft.names.map((m,i)=><div className=\"draftMember\"",
              "{draft.mode!=='manual'&&draft.names.map((m,i)=><div className=\"draftMember\"")
# A manual Chitti can be created without member-name fields; serial slots remain blank
# and can be identified later in the member management view.
s = s.replace(
    "if(members.some(m=>!m.name||String(m.phone||'').replace(/\\D/g,'').length<10)){setNotice(t('ప్రతి సభ్యుడి పేరు మరియు సరైన ఫోన్ నంబర్ నమోదు చేయండి','Enter each member name and a valid phone number'));return;}",
    "if(draft.mode==='auto'&&members.some(m=>!m.name||String(m.phone||'').replace(/\\D/g,'').length<10)){setNotice(t('ప్రతి సభ్యుడి పేరు మరియు సరైన ఫోన్ నంబర్ నమోదు చేయండి','Enter each member name and a valid phone number'));return;}"
)
# For a taker, use the post-taking value for later serials; otherwise regular value.
s = s.replace(
    "const manualDue=chit?.mode==='manual'?Number(chit.manualPlan?.[selectedSerial-1]?.payable??NaN):NaN; const displayMonthly=chit?.mode==='manual'?(Number.isFinite(manualDue)?manualDue:null):(takenSerial&&selectedSerial>takenSerial&&member?.takerMonthly!=null&&member.takerMonthly!==''?Number(member.takerMonthly):monthly);",
    "const manualRow=chit?.manualPlan?.[selectedSerial-1]; const manualBase=Number(manualRow?.regularAmount||0); const manualIncrease=Number(manualRow?.afterTakingAmount||0); const manualDue=chit?.mode==='manual'?(manualRow?.regularAmount===''||manualRow?.regularAmount==null?NaN:manualBase+(takenSerial&&selectedSerial>takenSerial?manualIncrease:0)):NaN; const displayMonthly=chit?.mode==='manual'?(Number.isFinite(manualDue)?manualDue:null):(takenSerial&&selectedSerial>takenSerial&&member?.takerMonthly!=null&&member.takerMonthly!==''?Number(member.takerMonthly):monthly);"
)
# Keep the monthly row count and values aligned when the duration changes.
s = s.replace(
    "||{date:'',payable:'',profit:'',interest:'',total:''}",
    "||{regularAmount:'',afterTakingAmount:'',total:''}"
)


# Keep all three monthly amount inputs visible side-by-side on phones.
css_path = Path('src/style.css')
css = css_path.read_text()
if '/* TR BOOK Manual Chitti installment grid */' not in css:
    css += """
\n/* TR BOOK Manual Chitti installment grid */
.manualChittiPlan{margin:18px 0;padding:14px;border-radius:16px;background:var(--surface-soft,#f4f8ff);overflow-x:auto}
.manualChittiPlan h3{margin:0 0 8px}
.manualChittiPlan p{margin:0 0 14px;font-size:13px;line-height:1.45}
.manualPlanHeader,.manualPlanRow{display:grid;grid-template-columns:28px repeat(3,minmax(0,1fr));gap:7px;align-items:center}
.manualPlanHeader{margin:0 0 8px;font-size:11px;font-weight:700;line-height:1.25;text-align:center}
.manualPlanRow{margin:0 0 8px}
.manualPlanRow>b{font-size:13px;text-align:center}
.manualPlanRow .extraField{width:100%;min-width:0;max-width:100%;box-sizing:border-box;padding:10px 6px;font-size:13px;text-align:center}
.manualPlanRow .manualPlanTotal{font-weight:700;background:var(--surface,#fff)}
@media(max-width:380px){.manualChittiPlan{padding:10px}.manualPlanHeader,.manualPlanRow{gap:4px;grid-template-columns:22px repeat(3,minmax(0,1fr))}.manualPlanHeader{font-size:10px}.manualPlanRow .extraField{padding:9px 3px;font-size:12px}}
"""
    css_path.write_text(css)


# When duration follows the member count, create one blank manual amount row
# per installment immediately (not only after the duration field is edited).
const_old = "function updateDraftCount(value){if(value===''){setDraft(prev=>({...prev,count:'',duration:prev.durationAuto?'':prev.duration}));return;}const count=Math.max(0,Math.min(100,Number(value)||0));setDraft(prev=>({...prev,count,duration:prev.durationAuto?count:prev.duration,names:Array.from({length:count},(_,i)=>prev.names[i]||{name:'',phone:'',personId:''})}));}"
const_new = "function updateDraftCount(value){if(value===''){setDraft(prev=>({...prev,count:'',duration:prev.durationAuto?'':prev.duration,manualPlan:prev.durationAuto?[]:prev.manualPlan}));return;}const count=Math.max(0,Math.min(100,Number(value)||0));setDraft(prev=>({...prev,count,duration:prev.durationAuto?count:prev.duration,manualPlan:prev.durationAuto?Array.from({length:count},(_,i)=>prev.manualPlan?.[i]||{regularAmount:'',afterTakingAmount:'',total:''}):prev.manualPlan,names:Array.from({length:count},(_,i)=>prev.names[i]||{name:'',phone:'',personId:''})}));}"
s = s.replace(const_old, const_new)

css += "\n/* TR BOOK Chitti member ledger rows */\n.chittiMemberColumns{display:grid;grid-template-columns:minmax(135px,1.35fr) minmax(118px,1fr) repeat(3,minmax(66px,.62fr));gap:7px;align-items:center;padding:8px 10px;font-size:11px;font-weight:750;color:var(--muted,#718096);text-align:center}\n.chittiMemberColumns span:first-child,.chittiMemberColumns span:nth-child(2){text-align:left}\n.chittiMemberRowDetailed{display:grid;grid-template-columns:minmax(135px,1.35fr) minmax(118px,1fr) repeat(3,minmax(66px,.62fr));gap:7px;align-items:center;padding:10px;border:1px solid var(--border,#dbe4ef);border-radius:13px;margin:7px 0;background:var(--surface,#fff)}\n.chittiMemberIdentity{display:flex;align-items:center;gap:8px;min-width:0}\n.chittiMemberIdentity .chittiSerial{flex:0 0 22px}\n.chittiMemberInfo{min-width:0}\n.chittiMemberName{max-width:100%;overflow-wrap:anywhere;text-align:left}\n.chittiPhoneLine{display:flex;align-items:center;gap:7px;min-width:0}\n.chittiPhoneLine small{overflow-wrap:anywhere;font-size:11px}\n.chittiPaidPending{display:flex;flex-direction:column;gap:5px;font-size:11px;line-height:1.35}\n.chittiPaidPending span{display:flex;justify-content:space-between;gap:4px}\n.chittiAmountCell{padding:9px 4px;border:1px solid var(--border,#dbe4ef);border-radius:9px;text-align:center;font-size:12px;font-weight:700;min-width:0;overflow-wrap:anywhere;background:var(--surface-soft,#f4f8ff)}\n.chittiAmountTotal{background:var(--accent-soft,#e9f8ff)}\n.chittiLockedPair{grid-column:span 2;display:flex;align-items:center;justify-content:center;gap:7px;min-height:38px;border:1px solid var(--border,#dbe4ef);border-radius:9px;background:var(--surface-soft,#f4f8ff);color:var(--muted,#718096);font-size:12px;font-weight:750}\n@media(max-width:560px){.chittiMemberColumns{display:none}.chittiMemberRowDetailed{grid-template-columns:minmax(120px,1.2fr) minmax(105px,1fr) repeat(3,minmax(54px,.58fr));gap:5px;padding:8px 6px}.chittiMemberIdentity{gap:5px}.chittiMemberIdentity .chittiSerial{flex-basis:18px}.chittiMemberName{font-size:13px}.chittiPaidPending{font-size:10px}.chittiAmountCell{padding:8px 2px;font-size:11px}.chittiLockedPair{font-size:11px;gap:4px}}\n"
css_path.write_text(css)


# Ensure Chitti name exists in draft state, form, and persisted record.
if "name:'',value:''" not in s:
    s = s.replace("useState({value:'',count:0", "useState({name:'',value:'',count:0", 1)
if "name:draft.name.trim()" not in s:
    s = s.replace("const next=[{id:crypto.randomUUID(),manualPlan:", "const next=[{id:crypto.randomUUID(),name:(draft.name||'').trim(),manualPlan:", 1)
if "value={draft.name||''}" not in s:
    form_pos = s.rfind('<div className="financeGrid">')
    if form_pos < 0:
        raise SystemExit('Chitti name input insertion point missing')
    name_field = '<div><label>{t(\'చిట్టీ పేరు\',\'Chitti name\')}</label><input className="extraField" value={draft.name||\'\'} onChange={e=>setDraft(prev=>({...prev,name:e.target.value}))} placeholder={t(\'చిట్టీ పేరు నమోదు చేయండి\',\'Enter Chitti name\')}/></div>'
    s = s[:form_pos] + name_field + s[form_pos:]
s = s.replace("setDraft({value:'',count:0,startDate:today()", "setDraft({name:'',value:'',count:0,startDate:today()")
# Replace the statement generator with a centered-logo, named, bordered monthly statement.
pdf = r'''  async function shareStatement(){
    if(!chit||!member||!sheet)return;
    const {jsPDF}=await import('jspdf');
    const doc=new jsPDF({unit:'mm',format:'a4'});
    const pageW=doc.internal.pageSize.getWidth(), left=14, right=pageW-14, tableW=right-left;
    const drawWatermark=()=>{
      doc.setTextColor(239,242,247);doc.setFont('helvetica','bold');doc.setFontSize(34);
      doc.text('TR ACCOUNTANT',pageW/2,155,{align:'center',angle:45});
      doc.setTextColor(25,35,50);
    };
    drawWatermark();
    let y=14;
    try{
      const base=(import.meta.env.BASE_URL||'/');
      const response=await fetch(base+'tr-accountant-icon.jpg');
      if(response.ok){
        const blob=await response.blob();
        const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});
        doc.addImage(data,'JPEG',(pageW-24)/2,y,24,24);
        y+=27;
      }
    }catch(_error){}
    doc.setFont('helvetica','bold');doc.setFontSize(15);doc.setTextColor(25,99,210);
    const chitTitle=String(chit.name||'CHITTI').trim().toUpperCase();
    doc.text(chitTitle,pageW/2,y,{align:'center',maxWidth:tableW});y+=5;
    doc.setDrawColor(45,65,90);doc.setLineWidth(0.45);doc.line(left,y,right,y);y+=7;
    doc.setFontSize(10);doc.setTextColor(25,35,50);doc.setFont('helvetica','bold');
    doc.text(member.name,left,y);y+=5;
    doc.setFont('helvetica','normal');doc.setFontSize(9);
    if(member.phone){doc.text('Phone: '+member.phone,left,y);y+=5;}
    doc.text((chit.type==='local'?'Local Chitti':'Fixed Chitti')+' | '+(chit.mode==='auto'?'Auto':'Manual')+' | Chit value: Rs. '+money(chit.value),left,y);y+=5;
    doc.text('Members: '+chit.count+' | Duration: '+chit.duration+' months | Paid: Rs. '+money(sheet.totalPaid)+' | Balance: '+(sheet.totalOutstanding==null?'Rule required':'Rs. '+money(sheet.totalOutstanding)),left,y);y+=8;
    const cols=[left,left+16,left+51,left+83,left+111,left+143,right];
    const cell=(x,yy,w,h,txt,opts={})=>{
      doc.setDrawColor(105,120,140);doc.setLineWidth(0.25);doc.rect(x,yy,w,h);
      doc.setFont('helvetica',opts.bold?'bold':'normal');doc.setFontSize(opts.size||8);doc.setTextColor(25,35,50);
      doc.text(String(txt??''),x+w/2,yy+h/2+1.1,{align:'center',maxWidth:w-2});
    };
    const drawTableHeader=()=>{
      const h1=6,h2=7;
      cell(cols[0],y,cols[1]-cols[0],h1,'MONTHS',{bold:true,size:7});
      for(let i=1;i<6;i++)cell(cols[i],y,cols[i+1]-cols[i],h1,'',{bold:true});
      y+=h1;
      const heads=['Sr No','Date','Due (Rs.)','Paid (Rs.)','Status',''];
      for(let i=0;i<6;i++)cell(cols[i],y,cols[i+1]-cols[i],h2,heads[i],{bold:true,size:7});
      y+=h2;
    };
    doc.setFont('helvetica','bold');doc.setFontSize(10);doc.text('MONTH-WISE STATEMENT',left,y);y+=4;
    drawTableHeader();
    const rows=sheet.history||[];
    for(const h of rows){
      if(y>270){doc.addPage();drawWatermark();y=18;drawTableHeader();}
      const values=[h.serial,h.date,h.monthlyDue==null?'—':money(h.monthlyDue),money(h.paid),h.status,''];
      for(let i=0;i<6;i++)cell(cols[i],y,cols[i+1]-cols[i],7,values[i],{size:7});
      y+=7;
    }
    if(y>255){doc.addPage();drawWatermark();y=18;}
    y+=6;doc.setFont('helvetica','bold');doc.setFontSize(10);doc.text('PAYMENT RECORDS',left,y);y+=5;
    const payCols=[left,left+18,left+54,left+91,left+126,right];
    const payHeads=['Sr No','Paid Date','Amount (Rs.)','Status','Note'];
    for(let i=0;i<5;i++)cell(payCols[i],y,payCols[i+1]-payCols[i],7,payHeads[i],{bold:true,size:7});
    y+=7;
    for(const p of (member.payments||[]).slice().sort((a,b)=>a.monthSerial-b.monthSerial||String(a.date).localeCompare(String(b.date)))){
      if(y>270){doc.addPage();drawWatermark();y=18;for(let i=0;i<5;i++)cell(payCols[i],y,payCols[i+1]-payCols[i],7,payHeads[i],{bold:true,size:7});y+=7;}
      const vals=[p.monthSerial,p.date,money(p.amount),p.status,p.note||''];
      for(let i=0;i<5;i++)cell(payCols[i],y,payCols[i+1]-payCols[i],7,vals[i],{size:7});
      y+=7;
    }
    const fileName='TR-ACCOUNTANT-'+String(chit.name||'CHITTI').replace(/[^a-z0-9-_]/gi,'_')+'-'+member.name.replace(/[^a-z0-9-_]/gi,'_')+'.pdf';
    const blob=doc.output('blob');
    const message='TR ACCOUNTANT Chitti statement for '+(chit.name||'Chitti')+' - '+member.name+'. Paid: Rs. '+money(sheet.totalPaid)+'. Balance: '+(sheet.totalOutstanding==null?'Rule required':'Rs. '+money(sheet.totalOutstanding))+'.';
    if(Capacitor.isNativePlatform()){
      const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(blob);});
      const file=await Filesystem.writeFile({path:fileName,data,directory:Directory.Cache});
      await Share.share({title:fileName,text:message,files:[file.uri],dialogTitle:'Share Chitti PDF'});
    }else{
      const shareFile=new File([blob],fileName,{type:'application/pdf'});
      if(navigator.share&&navigator.canShare?.({files:[shareFile]}))await navigator.share({title:fileName,text:message,files:[shareFile]});
      else{const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=fileName;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
    }
  }
'''
import re
pattern=r"  async function shareStatement\(\)\{.*?\n  \}\n  const filtered="
s2,n=re.subn(pattern,lambda m:pdf+"\n  const filtered=",s,count=1,flags=re.S)
if n!=1:
    raise SystemExit('Chitti PDF function replacement did not match')
s=s2


# Fixed Chitti: make the month-wise taker selector reliably editable on touch screens.
old_schedule_select = """<select className="extraField" value={row.memberId} onChange={e=>updateSchedule(row.serial,'memberId',e.target.value)}>{chit.members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select>"""
new_schedule_select = """<select className="extraField winnerMemberSelect" value={row.memberId||''} onChange={e=>{const selectedMemberId=e.currentTarget.value;updateSchedule(row.serial,'memberId',selectedMemberId);}} aria-label={t('ఈ నెల సభ్యుడిని ఎంచుకోండి','Select member for this month')}><option value="">{t('సభ్యుడిని ఎంచుకోండి','Select member')}</option>{chit.members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select>"""
if old_schedule_select in s:
    s=s.replace(old_schedule_select,new_schedule_select,1)
elif new_schedule_select not in s:
    raise SystemExit('Fixed Chitti member selector markup not found')
# Responsive layout: prevent the serial/date columns squeezing the select on narrow phones.
if '/* Fixed Chitti touch-friendly taker schedule */' not in css:
    css += """
\n/* Fixed Chitti touch-friendly taker schedule */
.winnerSchedule{margin:10px 0 4px;padding:9px;overflow:visible}
.winnerRow{grid-template-columns:34px minmax(0,1fr) minmax(0,1fr);gap:6px;padding:7px 0;min-width:0}
.winnerRow>div{min-width:0}
.winnerRow input,.winnerRow select{display:block;width:100%;min-width:0;max-width:100%;height:42px;box-sizing:border-box;padding:0 5px;font-size:12px;touch-action:manipulation;pointer-events:auto;position:relative;z-index:1}
.winnerRow .winnerMemberSelect{appearance:auto;-webkit-appearance:menulist;background-color:#fff;color:#243b53}
@media(max-width:380px){.winnerSchedule{padding:7px}.winnerRow{grid-template-columns:30px minmax(0,1fr) minmax(0,1fr);gap:5px}.winnerRow input,.winnerRow select{height:40px;font-size:11px;padding:0 3px}}
"""

# Mobile layout fix for Local Chitti member cards.
if '/* Chitti compact mobile member cards */' not in css:
    css += """
\n/* Chitti compact mobile member cards */
@media(max-width:700px){
  .chittiMemberColumns{display:none}
  .chittiMemberRowDetailed{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:9px 10px;padding:12px}
  .chittiMemberIdentity{grid-column:1 / -1;min-width:0;gap:10px}
  .chittiMemberInfo{flex:1 1 auto;min-width:0}
  .chittiMemberName{display:block;width:100%;max-width:100%;white-space:normal;overflow-wrap:break-word;word-break:normal;line-height:1.35}
  .chittiPhoneLine{flex-wrap:wrap;min-width:0}
  .chittiPhoneLine small{overflow-wrap:anywhere;word-break:normal}
  .chittiPaidPending{grid-column:1 / -1;display:grid;grid-template-columns:1fr 1fr;gap:6px 10px}
  .chittiPaidPending span{display:flex;flex-wrap:wrap;justify-content:flex-start;gap:4px}
  .chittiAmountCell{min-width:0;overflow-wrap:normal;word-break:normal}
  .chittiLockedPair{grid-column:1 / -1}
}
@media(max-width:360px){.chittiMemberRowDetailed{padding:9px;gap:7px}.chittiPaidPending{grid-template-columns:1fr}}
"""

# Chitti member card: exact requested order — name + call/WhatsApp, then phone + due balance.
if '/* Chitti name contact due layout */' not in css:
    css += """
\n/* Chitti name contact due layout */
.chittiNameActions{display:flex;align-items:center;gap:8px;min-width:0;width:100%}
.chittiNameActions .chittiMemberName{flex:1 1 auto;min-width:0;text-align:left;white-space:normal;overflow-wrap:break-word;word-break:normal}
.chittiQuickActions{display:flex;align-items:center;gap:7px;flex:0 0 auto}
.chittiCallBtn,.chittiMemberWA{width:34px;height:34px;display:inline-flex;align-items:center;justify-content:center;border-radius:9px;background:#e8f6ff;color:#087bb8;text-decoration:none;flex:0 0 34px}
.chittiPhoneLine{display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-width:0;margin-top:5px}
.chittiPhoneLine small{font-size:12px;line-height:1.35;overflow-wrap:anywhere}
.chittiDueLine{font-size:12px;line-height:1.35;color:var(--text,#263445);font-weight:600}
@media(max-width:700px){.chittiMemberIdentity{grid-column:1 / -1}.chittiMemberInfo{width:100%}.chittiNameActions{gap:6px}.chittiQuickActions{gap:5px}.chittiCallBtn,.chittiMemberWA{width:32px;height:32px;flex-basis:32px}}
"""


# Show Chitti timing as month/year, never raw YYYY-MM-DD dates.
once(r"""<small>{t('ప్రారంభం','Start')}: {chit.startDate}</small>""",
     r"""<small>{t('ప్రారంభం','Start')}: {monthLabel(chit.startDate)}</small>""",
     'chitti start month display')
once(r"""<div><strong>{row.serial}</strong><small>{row.expectedDate}</small></div>""",
     r"""<div><strong>{row.serial}</strong><small>{monthLabel(row.expectedDate)}</small></div>""",
     'winner schedule month display')
once(r"""<input type="date" value={row.takenDate||''} onChange={e=>updateSchedule(row.serial,'takenDate',e.target.value)} aria-label="Taking date"/>""",
     r"""<input type="month" value={(row.takenDate||'').slice(0,7)} onChange={e=>updateSchedule(row.serial,'takenDate',e.target.value?e.target.value+'-01':'')} aria-label={t('తీసుకున్న నెల','Taking month')}/>""",
     'taking month selector')

p.write_text(s)
