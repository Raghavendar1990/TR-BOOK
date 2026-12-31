from pathlib import Path

p = Path('src/ProfileTools.jsx')
s = p.read_text(encoding='utf-8')

def once(old, new, label):
    global s
    if old not in s:
        if new in s:
            return
        if label == 'basic calculator backspace handler':
            if 'function backspace(' in s:
                return
            clear_start = s.find('function clear(')
            if clear_start >= 0:
                clear_end = s.find('}', clear_start)
                if clear_end >= 0:
                    backspace_code = chr(10) + """  function backspace(){setCalc(old=>{if(fresh)return '0';const next=old.length>1?old.slice(0,-1):'0';return next==='-'?'0':next;});setFresh(false);}"""
                    s = s[:clear_end + 1] + backspace_code + s[clear_end + 1:]
                    return
        if label == 'visible basic calculator delete key' and 'basicCalcLayout' in s:
            return
        raise SystemExit('ProfileTools patch failed: missing ' + label)
    s = s.replace(old, new, 1)

once(
    """import { Calculator, UserRound, Camera, Save, CheckCircle2 } from 'lucide-react';""",
    """import { Calculator, UserRound, Camera, Save, CheckCircle2 } from 'lucide-react';
import { calculateAgeFromDob } from './extras.js';
import { applyBasicOperation } from './calculator.js';""",
    'DOB age helper import'
)
once(
    """const set=(key,value)=>{setDraft(prev=>({...prev,[key]:value}));setSaved(false);};""",
    """const set=(key,value)=>{setDraft(prev=>({...prev,[key]:value}));setSaved(false);}; const age=calculateAgeFromDob(draft.dob);""",
    'derived age state'
)
once(
    """async function save(){await onSave({...draft,photo:draft.photo||''});setSaved(true);}""",
    """async function save(){await onSave({...draft,age,photo:draft.photo||''});setSaved(true);}""",
    'save calculated age'
)
once(
    """<label>{t('పుట్టిన తేదీ','Date of Birth')}</label><input className="extraField" type="date" value={draft.dob||''} onChange={e=>set('dob',e.target.value)}/>""",
    """<label>{t('పుట్టిన తేదీ','Date of Birth')}</label><input className="extraField" type="date" value={draft.dob||''} onChange={e=>set('dob',e.target.value)}/><label>{t('లింగం','Gender')}</label><select className="extraField" value={draft.gender||''} onChange={e=>set('gender',e.target.value)}><option value="">{t('ఎంచుకోండి','Select')}</option><option value="male">{t('పురుషుడు','Male')}</option><option value="female">{t('స్త్రీ','Female')}</option><option value="other">{t('ఇతరులు','Other')}</option><option value="prefer_not_to_say">{t('చెప్పదలచుకోలేదు','Prefer not to say')}</option></select>""",
    'DOB age and gender fields'
)


once(
    "const [emi,setEmi]=useState({p:'100000',r:'12',m:'12'});",
    "const [interest,setInterest]=useState({p:'',r:'',y:'',d:'',periodUnit:'year',rateUnit:'year',n:'4',mode:'simple'}); const [showInterestDays,setShowInterestDays]=useState(false); const [emi,setEmi]=useState({p:'0',r:'0',m:'0'});",
    'simple and compound interest state'
)
import re
recall_pattern = r"const recall\s*=\s*\(item\)\s*=>\s*\{.*?\};"
recall_match = re.search(recall_pattern, s, re.S)
if not recall_match:
    raise SystemExit('ProfileTools patch failed: missing calculation history recall handler')
recall_replacement = "const recall=(item)=>{setTool(item.tool);setHistoryOpen(false);setExpression('');if(item.tool==='calc')setCalc(item.value);if(item.tool==='interest')setInterest(item.value);if(item.tool==='emi')setEmi(item.value);if(item.tool==='gst')setGst(item.value);};"
s = s[:recall_match.start()] + recall_replacement + s[recall_match.end():]

interest_calc_anchor = "const emiAmount=(()=>{"
if interest_calc_anchor not in s:
    raise SystemExit('ProfileTools patch failed: missing EMI calculation anchor')
interest_calc = """const interestResult=(()=>{const p=Math.max(0,Number(interest.p)||0),rate=Math.max(0,Number(interest.r)||0)/100,duration=Math.max(0,Number(interest.y)||0),days=Math.max(0,Math.min(30,Number(interest.d)||0)),months=(interest.periodUnit==='month'?duration:duration*12)+(days/30.4375),years=months/12,annualRate=interest.rateUnit==='month'?rate*12:rate,n=Math.max(1,Math.floor(Number(interest.n)||1));const periods=interest.rateUnit==='month'?months:years;const total=interest.mode==='compound'?p*Math.pow(1+annualRate/n,n*years):p+p*rate*periods;return {principal:p,interest:Math.max(0,total-p),total,months,years,periods,annualRate};})(); """
if "const interestResult=(()=>{" not in s:
    s = s.replace(interest_calc_anchor, interest_calc + interest_calc_anchor, 1)
save_anchor = "function saveEmi(){"
if save_anchor not in s:
    raise SystemExit('ProfileTools patch failed: missing EMI save handler')
save_fn = "function saveInterest(){addHistory({tool:'interest',title:t('వడ్డీ లెక్క','Interest calculation'),detail:'₹'+money(interest.p)+' • '+interest.r+'% • '+interest.y+' • '+(interest.mode==='simple'?t('సాధారణ వడ్డీ','Simple interest'):t('చక్రవడ్డీ','Compound interest')),result:'₹'+money(interestResult.interest),value:{...interest}}); } "
if "function saveInterest(){" not in s:
    s = s.replace(save_anchor, save_fn + save_anchor, 1)

once(
    "const tabs=[['calc',t('Basic','Basic')],['scientific',t('Scientific','Scientific')],['emi','EMI'],['gst','GST']];",
    "const tabs=[['calc',t('Basic','Basic')],['interest',t('వడ్డీ','Interest')],['emi','EMI'],['gst','GST']];",
    'interest calculator tab'
)
once(
    "{tool==='emi'&&<>",
    "{tool==='interest'&&<><div className=\"financeForm\"><div className=\"financeGrid\"><div><label>{t('మూలధనం','Principal')}</label><input className=\"extraField\" type=\"number\" min=\"0\" value={interest.p} onChange={e=>setInterest({...interest,p:e.target.value})}/></div><div><label>{t('వడ్డీ శాతం','Interest rate')}</label><div className=\"financeGrid\"><input className=\"extraField\" type=\"number\" min=\"0\" value={interest.r} onChange={e=>setInterest({...interest,r:e.target.value})}/><select className=\"extraField\" aria-label={t('వడ్డీ కాలం','Interest period')} value={interest.rateUnit||'year'} onChange={e=>setInterest({...interest,rateUnit:e.target.value})}><option value=\"year\">{t('సంవత్సరానికి','Per year')}</option><option value=\"month\">{t('నెలకు','Per month')}</option></select></div></div><div><label>{t('కాలవ్యవధి','Duration')}</label><div className=\"financeGrid\" style={{display:\"flex\",gap:8,alignItems:\"center\",flexWrap:\"nowrap\"}}><input className=\"extraField\" style={{flex:\"1 1 72px\",minWidth:0}} type=\"number\" min=\"0\" step=\"0.01\" value={interest.y} onChange={e=>setInterest({...interest,y:e.target.value})}/><select className=\"extraField\" aria-label={t('కాలవ్యవధి యూనిట్','Duration unit')} value={interest.periodUnit||'year'} onChange={e=>{setInterest({...interest,periodUnit:e.target.value});if(e.target.value!=='month')setShowInterestDays(false);}}><option value=\"year\">{t('సంవత్సరాలు','Years')}</option><option value=\"month\">{t('నెలలు','Months')}</option></select>{interest.periodUnit==='month'&&<><button type=\"button\" className=\"extraSecondary\" style={{flex:'0 0 auto',whiteSpace:'nowrap'}} aria-expanded={showInterestDays} onClick={()=>setShowInterestDays(v=>!v)}>{t('Days','Days')}</button>{showInterestDays&&<input className=\"extraField\" style={{flex:'0 1 82px',minWidth:0}} type=\"number\" min=\"0\" max=\"30\" step=\"1\" aria-label={t('రోజులు','Days')} value={interest.d||'0'} onChange={e=>setInterest({...interest,d:e.target.value})}/>}</>}</div></div><div><label>{t('వడ్డీ విధానం','Interest type')}</label><select className=\"extraField\" value={interest.mode} onChange={e=>setInterest({...interest,mode:e.target.value})}><option value=\"simple\">{t('సాధారణ వడ్డీ','Simple interest')}</option><option value=\"compound\">{t('చక్రవడ్డీ','Compound interest')}</option></select></div>{interest.mode==='compound'&&<div className=\"fullWidth\"><label>{t('సంవత్సరానికి కలపే సార్లు','Compounding frequency per year')}</label><select className=\"extraField\" value={interest.n} onChange={e=>setInterest({...interest,n:e.target.value})}><option value=\"1\">{t('ఏటా','Yearly')}</option><option value=\"2\">{t('అర్ధవార్షికం','Half-yearly')}</option><option value=\"4\">{t('త్రైమాసికం','Quarterly')}</option><option value=\"12\">{t('నెలవారీ','Monthly')}</option></select></div>}</div><div className=\"emiResult\"><span>{t('మూలధనం','Principal')} ₹{money(interestResult.principal)}</span><span>{t('వడ్డీ','Interest')} ₹{money(interestResult.interest)}</span><small>{t('మొత్తం','Total amount')}</small><strong>₹{money(interestResult.total)}</strong><button type=\"button\" className=\"extraPrimary\" onClick={saveInterest}>{t('హిస్టరీలో సేవ్','Save to history')}</button></div></div>{historyButtons()}</>}\n    {tool==='emi'&&<>",
    'simple and compound interest UI'
)

once(
    """const [fresh,setFresh]=useState(false);""",
    """const [fresh,setFresh]=useState(false);
  const [expression,setExpression]=useState('');""",
    'running calculator expression state'
)
once(
    """function operate(op){setStored(num());setOperator(op);setFresh(true);}""",
    """function operate(op){const current=num();const base=stored!==null&&operator&&!fresh?applyBasicOperation(stored,operator,current):current;setExpression(old=>old+calc+op);setStored(base);setOperator(op);setCalc(String(base));setFresh(true);}""",
    'chained calculator operator behavior'
)
once(
    """function equals(){if(stored===null||!operator)return;const b=num(),a=stored;const result=operator==='+'?a+b:operator==='−'?a-b:operator==='×'?a*b:operator==='÷'?(b===0?NaN:a/b):b;const out=Number.isFinite(result)?String(Number(result.toFixed(10))):'Error';if(out!=='Error')addHistory({tool:'calc',title:t('సాధారణ లెక్క','Basic calculation'),detail:`${a} ${operator} ${b}`,result:out,value:out});setCalc(out);setStored(null);setOperator(null);setFresh(true);}""",
    """function equals(){if(stored===null||!operator)return;const b=num(),a=stored;const result=applyBasicOperation(a,operator,b);const out=Number.isFinite(result)?String(Number(result.toFixed(10))):'Error';if(out!=='Error')addHistory({tool:'calc',title:t('సాధారణ లెక్క','Basic calculation'),detail:expression+calc+' =',result:out,value:out});setCalc(out);setStored(null);setOperator(null);setExpression('');setFresh(true);}""",
    'running expression equals behavior'
)
once(
    """function clear(){setCalc('0');setStored(null);setOperator(null);setFresh(false);}""",
    """function clear(){setCalc('0');setStored(null);setOperator(null);setExpression('');setFresh(false);}""",
    'clear expression state'
)
once(
    """<small>{stored!==null?stored+' '+operator:''}</small><strong>{calc}</strong>""",
    """<small>{expression?expression+(fresh?'':calc):(stored!==null?stored+' '+operator:'')}</small><strong>{fresh&&stored!==null?stored:calc}</strong>""",
    'full running expression display'
)

once(
    """function clear(){setCalc('0');setStored(null);setOperator(null);setFresh(false);}""",
    """function clear(){setCalc('0');setStored(null);setOperator(null);setFresh(false);}
  function backspace(){setCalc(old=>{if(fresh)return '0';const next=old.length>1?old.slice(0,-1):'0';return next==='-'?'0':next;});setFresh(false);}""",
    'basic calculator backspace handler'
)
once(
    """{['C','±','%','÷','7','8','9','×','4','5','6','−','1','2','3','+','0','.','=',''].map((key,i)=>key?<button key={i} className={['÷','×','−','+','='].includes(key)?'calcOp':key==='C'?'calcClear':''} onClick={()=>key==='C'?clear():key==='±'?setCalc(String(-num())):key==='%'?setCalc(String(num()/100)):key==='.'?decimal():key==='='?equals():['+','−','×','÷'].includes(key)?operate(key):digit(key)}>{key}</button>:<span key={i}/>)}</div>""",
    """<div className="basicCalcLayout"><div className="basicCalcNumbers">{['AC','%','⌫','÷','7','8','9','×','4','5','6','−','1','2','3','+','00','0','.','='].map((key,i)=><button key={i} className={['÷','×','−','+','='].includes(key)?'calcOp':key==='AC'?'calcClear':key==='⌫'?'calcBackspace':''} onClick={()=>key==='AC'?clear():key==='⌫'?backspace():key==='%'?setCalc(String(num()/100)):key==='÷'||key==='×'||key==='−'||key==='+'?operate(key):key==='='?equals():key==='.'?decimal():digit(key)}>{key}</button>)}</div></div></div>""",
    'visible basic calculator delete key'
)

# Split the original scientific keypad into a left digit pad and right function/operator pad.
import re
scientific_start = s.find("{['sin(")
if scientific_start < 0:
    raise SystemExit('ProfileTools patch failed: missing original scientific keypad')
scientific_end = s.find('</div>', scientific_start)
if scientific_end < 0:
    raise SystemExit('ProfileTools patch failed: incomplete original scientific keypad')
scientific_end += len('</div>')
scientific_layout = """<div className="scientificCalcLayout"><div className="scientificCalcNumbers">{['7','8','9','4','5','6','1','2','3','0','.','(',')'].map(k=><button key={k} onClick={()=>setScientific(v=>v==='0'?k:v+k)}>{k}</button>)}</div><div className="scientificCalcFormulas">{['sin(','cos(','tan(','sqrt(','log(','ln(','π','e','^','÷','×','−','+','C','⌫','='].map(k=><button key={k} className={['=','+','−','×','÷'].includes(k)?'calcOp':k==='C'?'calcClear':k==='⌫'?'calcBackspace':''} onClick={()=>k==='='?scientificResult():k==='C'?setScientific('0'):k==='⌫'?setScientific(v=>v.length<=1?'0':v.slice(0,-1)):setScientific(v=>v==='0'?(k==='π'?'pi':k):v+(k==='π'?'pi':k))}>{k}</button>)}</div></div></div>"""
s = s[:scientific_start] + scientific_layout + s[scientific_end:]




# Reset numeric GST calculator inputs whenever the GST tab is opened.
# Calculation history is stored separately and is intentionally untouched.
if "Reset GST inputs on tab open" not in s:
    import re
    gst_state = re.search(r"const\s+\[gst\s*,\s*setGst\]\s*=\s*useState\(", s)
    if not gst_state:
        raise SystemExit("ProfileTools patch failed: GST state declaration not found")
    if "useEffect" not in s:
        s = "import { useEffect } from 'react';\n" + s
    # Insert after the complete GST useState declaration, not after the first
    # semicolon-like token inside its object initializer.
    history_decl = s.find("const [history", gst_state.end())
    if history_decl < 0:
        raise SystemExit("ProfileTools patch failed: history declaration not found after GST state")
    effect = """
  // Reset only the GST form values when the GST tab is opened; keep saved history intact.
  useEffect(()=>{if(tool==='gst'){setGst(prev=>Object.fromEntries(Object.entries(prev||{}).map(([key,value])=>[key,(typeof value==='number'||(typeof value==='string'&&value.trim()!==''&&Number.isFinite(Number(value))))?'0':value])));}},[tool]);
"""
    s = s[:history_decl] + effect + s[history_decl:]

# Add a month-by-month amortization schedule to the EMI tab without changing the approved page layout.
if "monthly EMI amortization schedule" not in s:
    import re
    emi_pattern = r"(\{tool==='emi'&&<>[\s\S]*?)(\{historyButtons\(\)\})"
    def add_emi_schedule(match):
        block = match.group(1)
        block = re.sub(r'className="emiResult"', 'className="emiResult" style={{background:"#071B49",color:"#FFFFFF",borderColor:"#0B2E6F"}}', block, count=1)
        schedule = """<section aria-label="Monthly EMI details" style={{marginTop:14,padding:14,borderRadius:16,background:"#071B49",color:"#FFFFFF",overflowX:"auto"}}><strong style={{display:"block",marginBottom:10}}>{t('నెలవారీ EMI వివరాలు','Monthly EMI details')}</strong>{(()=>{const principal=Math.max(0,Number(emi.p)||0),months=Math.max(0,Math.min(600,Math.floor(Number(emi.m)||0))),monthlyRate=Math.max(0,Number(emi.r)||0)/1200,payment=Number(emiAmount)||0;let balance=principal;const rows=[];for(let month=1;month<=months&&balance>0.005;month++){const interestPart=balance*monthlyRate;const principalPart=Math.min(balance,Math.max(0,payment-interestPart));const closing=Math.max(0,balance-principalPart);rows.push({month,payment:Math.min(balance+interestPart,payment),principal:principalPart,interest:interestPart,balance:closing});balance=closing;}return <table style={{width:"100%",minWidth:440,borderCollapse:"collapse",fontSize:13,color:"#FFFFFF"}}><thead><tr>{[t('నెల','Month'),t('EMI','EMI'),t('అసలు','Principal'),t('వడ్డీ','Interest'),t('మిగిలిన బాకీ','Balance')].map(h=><th key={h} style={{padding:"8px 6px",textAlign:"right",borderBottom:"1px solid #42618F"}}>{h}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.month} style={{background:row.month%2===0?"#102B5C":"#0B2450"}}>{[row.month,money(row.payment),money(row.principal),money(row.interest),money(row.balance)].map((v,i)=><td key={i} style={{padding:"9px 6px",textAlign:"right",borderBottom:"1px solid #315184",whiteSpace:"nowrap",color:i===0?"#42E8F5":"#F4F8FF",fontWeight:i===0?800:500}}>{i===0?v:'₹'+v}</td>)}</tr>)}</tbody></table>})()}</section>"""
        return block + schedule + match.group(2)
    s, count = re.subn(emi_pattern, add_emi_schedule, s, count=1)
    if count != 1:
        raise SystemExit("Could not safely locate EMI panel for monthly schedule")
    s += "\n// monthly EMI amortization schedule"

# Use a clear action label in the profile edit form.\ns = s.replace('Save Profile', 'Update Details').replace('ప్రొఫైల్ సేవ్ చేయి', 'వివరాలు అప్డేట్ చేయి')\n\n# Add a mail icon beside the Email label in the profile editor.
s = s.replace("import { Calculator, UserRound, Camera, Save, CheckCircle2 } from 'lucide-react';", "import { Calculator, UserRound, Camera, Save, CheckCircle2, Mail } from 'lucide-react';")
s = re.sub(r"(<label[^>]*>)(?:(?!</label>).)*(?:Email|ఇమెయిల్|ఈమెయిల్)(?:(?!</label>).)*(</label>)", lambda m: m.group(1) + '<Mail size={16} style={{display:"inline-block",verticalAlign:"middle",marginRight:6}} />' + m.group(0)[len(m.group(1)): -len(m.group(2))] + m.group(2), s, count=1, flags=re.I)


# Ensure ProfilePanel receives the email authentication callbacks used by its Login/Logout control.
profile_sig = re.search(r'(function\s+ProfilePanel\s*\(\s*\{)([^}]*)(\}\s*\))', s)
if profile_sig:
    props = profile_sig.group(2)
    for prop in ('onChangeEmail', 'onDisconnectEmail'):
        if prop not in props:
            props += ', ' + prop
    s = s[:profile_sig.start(2)] + props + s[profile_sig.end(2):]

# Remove any duplicate Login/Logout buttons rendered below the email row.
# Keep only the first auth button immediately after the email input.
_email_start = s.find('placeholder="name@example.com"')
if _email_start >= 0:
    _next_label = s.find('<label', _email_start + 1)
    if _next_label < 0:
        _next_label = min(len(s), _email_start + 5000)
    _email_region = s[_email_start:_next_label]
    _auth_pattern = r'<button(?=[^>]*(?:profileEmailAuthButton|onClick=\\{\\(\\)=>profile\\.gmailConnected))[^>]*>.*?</button>'
    _auth_matches = list(re.finditer(_auth_pattern, _email_region, flags=re.S))
    if len(_auth_matches) > 1:
        for _match in reversed(_auth_matches[1:]):
            _email_region = _email_region[:_match.start()] + _email_region[_match.end():]
        s = s[:_email_start] + _email_region + s[_next_label:]
    # Also remove legacy standalone Login/Logout action buttons in this email block.
    _legacy = r'<button(?=[^>]*className="(?:secondary|profileEmail[^"]*)")[^>]*>\\s*(?:Login|Logout|లాగిన్|లాగౌట్)\\s*</button>'
    _email_region = s[_email_start:s.find('<label', _email_start + 1) if s.find('<label', _email_start + 1) >= 0 else min(len(s), _email_start + 5000)]
    _email_region = re.sub(_legacy, '', _email_region, flags=re.I)
    _end = s.find('<label', _email_start + 1)
    if _end < 0: _end = min(len(s), _email_start + 5000)
    s = s[:_email_start] + _email_region + s[_end:]

p.write_text(s, encoding='utf-8')



# Centralize calculator formulas to keep visible results and EMI schedule consistent.
finance_import = "import { calculateInterestResult, calculateEmi } from './financeCalculations.js';"
if finance_import not in s:
    anchor = "import { applyBasicOperation } from './calculator.js';"
    if anchor not in s:
        raise SystemExit('Finance formula patch failed: calculator import anchor missing')
    s = s.replace(anchor, anchor + chr(10) + finance_import, 1)

import re
pattern = r"const interestResult=\(\(\)=>\{.*?\}\)\(\); const emiAmount=\(\(\)=>\{.*?\}\)\(\);"
replacement = "const interestResult=calculateInterestResult({principal:interest.p,rate:interest.r,duration:interest.y,durationUnit:interest.periodUnit,rateUnit:interest.rateUnit,days:interest.d,mode:interest.mode,frequency:interest.n}); const emiResult=calculateEmi({principal:emi.p,annualRate:emi.r,months:emi.m}); const emiAmount=emiResult.monthly;"
s, count = re.subn(pattern, replacement, s, count=1, flags=re.S)
if count != 1 and 'const interestResult=calculateInterestResult(' not in s:
    raise SystemExit('Finance formula patch failed: calculation block not found')
s = s.replace('type="number" value={emi.p}', 'type="number" min="0" value={emi.p}')
s = s.replace('type="number" value={emi.r}', 'type="number" min="0" value={emi.r}')
s = s.replace('type="number" value={emi.m}', 'type="number" min="0" step="1" max="600" value={emi.m}')
s = s.replace('₹{money(emiAmount*Math.max(0,Number(emi.m)||0))}', '₹{money(emiResult.totalPayment)}')
s = s.replace('₹{money(emiAmount*Math.max(0,Number(emi.m)||0)-Math.max(0,Number(emi.p)||0))}', '₹{money(emiResult.totalInterest)}')

# Add the Change action after the complete Email input. Match its stable placeholder,
# not the whole JSX tag: the arrow in onChange (=>) contains a '>' character.
# Place one Login/Logout control beside the email field; remove the old Change and Connected controls.
email_placeholder = 'placeholder="name@example.com"/>'
old_badge = ''
old_change = ''
new_action = '<button type="button" className="profileEmailAuthButton" onClick={()=>profile.gmailConnected?onDisconnectEmail?.():onChangeEmail?.()}>{profile.gmailConnected?t("లాగౌట్","Logout"):t("లాగిన్","Login")}</button>'
if email_placeholder not in s:
    raise SystemExit("ProfileTools patch failed: Email input placeholder not found")
# Rebuild the immediate action area idempotently, including prior patch versions.
s = s.replace(email_placeholder + old_badge + old_change, email_placeholder + new_action, 1)
s = s.replace(email_placeholder + old_change, email_placeholder + new_action, 1)
s = s.replace(email_placeholder + old_badge, email_placeholder + new_action, 1)
if "profileEmailAuthButton" not in s:
    s = s.replace(email_placeholder, email_placeholder + new_action, 1)
# Clear the profile email field immediately after Gmail logout.
# The registration/default email must not remain visible in the editor.
import re
_email_input = re.search(r'<input(?=[^>]*type="email")[^>]*>', s, flags=re.S)
if _email_input:
    _tag = _email_input.group(0)
    _value = re.search(r'value=\{[^}]*\}', _tag)
    if _value:
        _new_value = "value={profile.gmailConnected?(profile.gmailAccountEmail||profile.email||''):''}"
        _tag = _tag[:_value.start()] + _new_value + _tag[_value.end():]
        s = s[:_email_input.start()] + _tag + s[_email_input.end():]
# Ensure the connected email itself has a green treatment.
s = s.replace('className="extraField" type="email"', 'className={"extraField"+(profile.gmailConnected?" profileEmailConnectedField":"")} type="email"', 1)
# Keep exactly one authentication action in the profile email area.
# Remove duplicate Login/Logout controls left by earlier patch versions.
import re
_email_actions = re.findall(r'<button\\b(?=[^>]*profileEmailAuthButton)[^>]*>.*?</button>', s, flags=re.S)
if len(_email_actions) > 1:
    _first = _email_actions[0]
    _seen = False
    def _keep_one_email_action(match):
        global _seen
        if not _seen:
            _seen = True
            return match.group(0)
        return ''
    s = re.sub(r'<button\\b(?=[^>]*profileEmailAuthButton)[^>]*>.*?</button>', _keep_one_email_action, s, flags=re.S)

p.write_text(s, encoding='utf-8')
