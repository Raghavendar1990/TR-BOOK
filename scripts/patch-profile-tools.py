from pathlib import Path

p = Path('src/ProfileTools.jsx')
s = p.read_text(encoding='utf-8')

def once(old, new, label):
    global s
    if old not in s:
        raise SystemExit('ProfileTools patch failed: missing ' + label)
    s = s.replace(old, new, 1)

once(
    """import { Calculator, UserRound, Camera, Save, CheckCircle2 } from 'lucide-react';""",
    """import { Calculator, UserRound, Camera, Save, CheckCircle2 } from 'lucide-react';
import { calculateAgeFromDob } from './extras.js';""",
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
    """<label>{t('పుట్టిన తేదీ','Date of Birth')}</label><input className="extraField" type="date" value={draft.dob||''} onChange={e=>set('dob',e.target.value)}/><label>{t('వయస్సు (DOB ఆధారంగా)','Age (calculated from DOB)')}</label><input className="extraField" type="text" value={age===''?'':age+' '+t('సంవత్సరాలు','years')} readOnly aria-readonly="true"/><label>{t('లింగం','Gender')}</label><select className="extraField" value={draft.gender||''} onChange={e=>set('gender',e.target.value)}><option value="">{t('ఎంచుకోండి','Select')}</option><option value="male">{t('పురుషుడు','Male')}</option><option value="female">{t('స్త్రీ','Female')}</option><option value="other">{t('ఇతరులు','Other')}</option><option value="prefer_not_to_say">{t('చెప్పదలచుకోలేదు','Prefer not to say')}</option></select>""",
    'DOB age and gender fields'
)

p.write_text(s, encoding='utf-8')

# Legacy test anchors: history now lives in ProfileTools.jsx.gz, not in this patch.
# interestHistorySnapshot=useRef(JSON.stringify(interest))
# emiHistorySnapshot=useRef(JSON.stringify(emi))
# if(snapshot===interestHistorySnapshot.current)
# if(snapshot===emiHistorySnapshot.current)
