import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Wallet, Plus, TrendingUp, TrendingDown, AlertCircle, X, MoreVertical, Pencil, Trash2, RotateCcw, CreditCard } from 'lucide-react';

const money = value => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const today = () => new Date().toISOString().slice(0, 10);

export function SalaryManagerPanel({ data = {}, onSave, lang = 'en', onToggleLanguage }) {
  const te = lang === 'te';
  const t = (a, b) => te ? a : b;
  const [salary, setSalary] = useState('');
  const [salaryDate, setSalaryDate] = useState(today());
  const [showSalaryForm, setShowSalaryForm] = useState(false);
  const [showIncomeMenu, setShowIncomeMenu] = useState(false);
  const incomeMenuRef = useRef(null);
  useEffect(() => {
    if (!showIncomeMenu) return;
    const closeOnOutside = event => {
      if (incomeMenuRef.current && !incomeMenuRef.current.contains(event.target)) setShowIncomeMenu(false);
    };
    const closeOnEscape = event => { if (event.key === 'Escape') setShowIncomeMenu(false); };
    document.addEventListener('pointerdown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [showIncomeMenu]);
  const [showOtherIncomeForm, setShowOtherIncomeForm] = useState(false);
  const [alertEnabled, setAlertEnabled] = useState(Boolean(data.alertEnabled));
  const [alertLimit, setAlertLimit] = useState(String(data.alertLimit ?? ''));
  const [alertDate, setAlertDate] = useState(data.alertDate || today());
  const [alertTime, setAlertTime] = useState(data.alertTime || '09:00');
  const [expense, setExpense] = useState('');
  const [category, setCategory] = useState('');
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [creditCardBank, setCreditCardBank] = useState('');
  const [showCreditCardBanks, setShowCreditCardBanks] = useState(false);
  const creditCardMenuRef = useRef(null);
  useEffect(() => {
    if (!showCreditCardBanks) return;
    const closeOnOutside = event => {
      if (creditCardMenuRef.current && !creditCardMenuRef.current.contains(event.target)) setShowCreditCardBanks(false);
    };
    const closeOnEscape = event => { if (event.key === 'Escape') setShowCreditCardBanks(false); };
    document.addEventListener('pointerdown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [showCreditCardBanks]);
  const creditCardBanks = ['SBI','HDFC Bank','ICICI Bank','Axis Bank','Kotak Mahindra Bank','IndusInd Bank','Yes Bank','Bank of Baroda','IDFC FIRST Bank','Punjab National Bank','Canara Bank','Federal Bank','AU Small Finance Bank','Other'];
  const [otherExpenseDetails, setOtherExpenseDetails] = useState('');
  const [note, setNote] = useState('');
  const [otherAmount, setOtherAmount] = useState('');
  const [source, setSource] = useState('loan');
  const [sourceName, setSourceName] = useState('');
  const [repayable, setRepayable] = useState(true);
  const [popup, setPopup] = useState(false);
  const [formError, setFormError] = useState('');
  useEffect(() => {
    if (!formError) return;
    const timeout = window.setTimeout(() => setFormError(''), 2000);
    return () => window.clearTimeout(timeout);
  }, [formError]);
  const [menuId, setMenuId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editNote, setEditNote] = useState('');
  const [showRecycle, setShowRecycle] = useState(false);
  const [showHistoryPage, setShowHistoryPage] = useState(false);
  const [historyCategory, setHistoryCategory] = useState('all');
  const recycleBin = Array.isArray(data.recycleBin) ? data.recycleBin : [];
  const entries = Array.isArray(data.entries) ? data.entries : [];
  const balance = useMemo(() => entries.reduce((sum, item) => sum + (item.kind === 'expense' ? -Number(item.amount) : Number(item.amount)), 0), [entries]);
  const income = entries.filter(item => item.kind !== 'expense').reduce((sum, item) => sum + Number(item.amount), 0);
  const expenses = entries.filter(item => item.kind === 'expense').reduce((sum, item) => sum + Number(item.amount), 0);
  const limit = Number(data.alertLimit || 0);
  const categoryOptions = [t('ఆహారం','Food'),t('ప్రయాణం','Travel'),t('ఇంటి అద్దె','Rent'),t('కరెంటు / బిల్లులు','Utilities / Bills'),t('షాపింగ్','Shopping'),t('వైద్యం','Medical'),t('విద్య','Education'),t('ఇంధనం','Fuel'),t('కిరాణా','Groceries'),t('వినోదం','Entertainment'),t('క్రెడిట్ కార్డ్ బిల్లులు','Credit Card Bills'),t('ఇతరాలు','Others'), ...entries.filter(item => item.kind === 'expense').flatMap(item => Array.isArray(item.categories) ? item.categories : String(item.category || '').split(',')).map(value => value.trim()).filter(Boolean)];
  const categorySuggestions = category.trim().length >= 3 ? [...new Set(categoryOptions)].filter(value => value.toLocaleLowerCase().includes(category.trim().toLocaleLowerCase()) && !selectedCategories.includes(value)).slice(0, 6) : [];
  const historyCategories = [...new Set(entries.filter(item => item.kind === 'expense').flatMap(item => Array.isArray(item.categories) ? item.categories : String(item.category || '').split(',').map(value => value.trim())).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const filteredHistory = historyCategory === 'all' ? entries : entries.filter(item => item.kind === 'expense' && (Array.isArray(item.categories) ? item.categories : String(item.category || '').split(',').map(value => value.trim())).includes(historyCategory));

  useEffect(() => {
    if (!data.alertEnabled || entries.length === 0 || limit <= 0) return;
    if (balance > limit) {
      if (data.lowBalanceAlertShown) onSave({ ...data, lowBalanceAlertShown: false });
      return;
    }
    if (balance <= limit && !data.lowBalanceAlertShown) {
      setPopup(true);
      onSave({ ...data, lowBalanceAlertShown: true });
    }
  }, [balance, limit, entries.length, data.alertEnabled, data.lowBalanceAlertShown]);

  function save(nextEntries, extra = {}) {
    onSave({ ...data, ...extra, entries: nextEntries });
  }
  function beginEdit(item) { setEditing(item.id); setEditAmount(String(item.amount)); setEditDate(item.date || today()); setEditCategory(item.category || ''); setEditNote(item.note || ''); setMenuId(null); }
  function saveEdit() {
    const amount = Number(editAmount);
    if (!Number.isFinite(amount) || amount <= 0) return setFormError(t('సరైన మొత్తం నమోదు చేయండి','Enter a valid amount'));
    const next = entries.map(item => item.id === editing ? { ...item, amount, date: editDate, ...(item.kind === 'expense' ? { category: editCategory.trim(), note: editNote.trim() } : { note: editNote.trim() || item.note }) } : item);
    save(next); setEditing(null); setFormError('');
  }
  function deleteEntry(item) {
    if (!window.confirm(t('ఈ లావాదేవీని తొలగించాలా?','Delete this transaction?'))) return;
    save(entries.filter(entry => entry.id !== item.id), { recycleBin: [{ ...item, deletedAt: new Date().toISOString() }, ...recycleBin] });
    setMenuId(null);
  }
  function restoreEntry(item) {
    save([item, ...entries], { recycleBin: recycleBin.filter(entry => entry.id !== item.id) });
  }
  function permanentlyDeleteEntry(item) {
    if (!window.confirm(t('ఈ ఎంట్రీని శాశ్వతంగా తొలగించాలా?','Permanently delete this entry?'))) return;
    onSave({ ...data, recycleBin: recycleBin.filter(entry => entry.id !== item.id) });
  }
  function addSalary() {
    const amount = Number(salary);
    if (!Number.isFinite(amount) || amount <= 0) return setFormError(t('సరైన జీతం నమోదు చేయండి','Enter a valid salary amount'));
    const item = { id: Date.now(), kind: 'salary', amount, date: salaryDate, note: t('నెలవారీ జీతం','Monthly salary') };
    save([item, ...entries], { alertEnabled, alertLimit: Number(alertLimit || 0), alertDate, alertTime, lowBalanceAlertShown: false });
    setSalary('');
    setFormError('');
  }
  function toggleCategory(value) {
    setSelectedCategories(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value]);
  }
  function addCustomCategory() {
    const value = category.trim();
    if (value && !selectedCategories.includes(value)) setSelectedCategories(current => [...current, value]);
    setCategory('');
  }
  function addExpense() {
    const amount = Number(expense);
    if (!Number.isFinite(amount) || amount <= 0 || selectedCategories.length === 0) return setFormError(t('ఖర్చు మొత్తం, కనీసం ఒక కేటగిరీ ఎంచుకోండి','Enter an expense amount and select at least one category'));
    if (selectedCategories.includes(t('క్రెడిట్ కార్డ్ బిల్లులు','Credit Card Bills')) && !creditCardBank) return setFormError(t('బ్యాంక్ పేరు ఎంచుకోండి','Select the bank name'));
    if (selectedCategories.includes(t('ఇతరాలు','Others')) && !otherExpenseDetails.trim()) return setFormError(t('ఇతర ఖర్చు వివరాలు నమోదు చేయండి','Enter details for Other expense'));
    const categoryNames = selectedCategories.map(value => value === t('క్రెడిట్ కార్డ్ బిల్లులు','Credit Card Bills') ? value + ' - ' + creditCardBank : value === t('ఇతరాలు','Others') ? value + ' - ' + otherExpenseDetails.trim() : value);
    save([{ id: Date.now(), kind: 'expense', amount, date: today(), category: categoryNames.join(', '), categories: categoryNames, note: note.trim() }, ...entries]);
    setExpense(''); setNote(''); setSelectedCategories([]); setCategory(''); setCreditCardBank(''); setOtherExpenseDetails(''); setFormError('');
  }
  function addOtherMoney() {
    const amount = Number(otherAmount);
    if (!Number.isFinite(amount) || amount <= 0 || !sourceName.trim()) return setFormError(t('పేరు, సరైన మొత్తం నమోదు చేయండి','Enter a name and valid amount'));
    save([{ id: Date.now(), kind: source === 'loan' ? 'loan' : 'help', amount, date: today(), sourceName: sourceName.trim(), repayable: source === 'loan' ? true : repayable }, ...entries]);
    setOtherAmount(''); setSourceName(''); setFormError('');
  }
  return <section className="extraPanel salaryManager">
    <div className="extraHeading"><div><h2 style={{display:'flex',alignItems:'center',gap:8}}><Wallet size={25} color="#6652d5"/>{t('Personal Salary & Expense Manager','Personal Salary & Expense Manager')}</h2></div><div ref={incomeMenuRef} className="salaryHeaderActions" style={{position:'relative'}}><button type="button" className="extraPrimary" style={{background:"#16a34a",borderColor:"#16a34a",color:"#ffffff"}} onClick={()=>setShowIncomeMenu(v=>!v)}><Plus size={17} color="#16a34a" style={{stroke:'#16a34a'}}/>{t('ADD INCOME','ADD INCOME')}</button>{showIncomeMenu&&<div className="txMenu" style={{position:'absolute',right:0,top:'100%',zIndex:6,background:'white',border:'1px solid #dbe3ef',borderRadius:10,padding:4,width:'max-content',minWidth:0,display:'flex',flexDirection:'column',gap:2,boxShadow:'0 6px 20px #10204022'}}><button type="button" className="textbtn" onClick={()=>{setShowSalaryForm(true);setShowOtherIncomeForm(false);setShowIncomeMenu(false)}}>{t('Add Salary','Add Salary')}</button><button type="button" className="textbtn" onClick={()=>{setShowOtherIncomeForm(true);setShowSalaryForm(false);setShowIncomeMenu(false)}}>{t('Add Others','Add Others')}</button></div>}</div></div>
    <div className="financeResult">
      <div><small>{t('మొత్తం ఆదాయం','Total income')}</small><b>₹{money(income)}</b></div>
      <div><small>{t('మొత్తం ఖర్చులు','Total expenses')}</small><b>₹{money(expenses)}</b></div>
      <div className="fullWidth"><small>{t('అందుబాటులో ఉన్న బ్యాలెన్స్','Available balance')}</small><b>₹{money(balance)}</b></div>
    </div>
    {showSalaryForm&&<div className="salaryForm">
      <label>{t('జీతం మొత్తం','Salary amount')}</label><input className="extraField" type="number" min="1" inputMode="decimal" value={salary} onChange={e=>setSalary(e.target.value)} placeholder="₹ 0"/>
      <label>{t('జీతం వచ్చిన తేదీ','Salary date')}</label><input className="extraField" type="date" value={salaryDate} onChange={e=>setSalaryDate(e.target.value)}/>
      <label className="biometricToggle"><input type="checkbox" checked={alertEnabled} onChange={e=>setAlertEnabled(e.target.checked)}/><span><b>{t('Low Balance Alert (Optional)','Low Balance Alert (Optional)')}</b></span></label>
      {alertEnabled&&<><label>{t('Low Balance Alert Limit','Low Balance Alert Limit')}</label><input className="extraField" type="number" min="0" value={alertLimit} onChange={e=>setAlertLimit(e.target.value)} placeholder={t('ఉదా: 5000','e.g. 5000')}/>
      <label>{t('అలర్ట్ తేదీ','Alert date')}</label><input className="extraField" type="date" value={alertDate} onChange={e=>setAlertDate(e.target.value)}/>
      <label>{t('అలర్ట్ సమయం','Alert time')}</label><input className="extraField" type="time" value={alertTime} onChange={e=>setAlertTime(e.target.value)}/></>}
      <button type="button" className="extraPrimary" onClick={addSalary}>{t('జీతం సేవ్ చేయి','Save salary')}</button>
    </div>}
    {showOtherIncomeForm&&<div className="salaryForm"><div className="sectionTitle"><h3>{t('Add Others','Add Others')}</h3></div><div className="extraTabs"><button type="button" className={source==='loan'?'on':''} onClick={()=>setSource('loan')}>{t('Loan / అప్పు','Loan')}</button><button type="button" className={source==='help'?'on':''} onClick={()=>setSource('help')}>{t('Friend Help','Friend Help')}</button></div><label>{source==='loan'?t('అప్పు ఇచ్చిన వ్యక్తి పేరు','Lender name'):t('సహాయం చేసిన వ్యక్తి పేరు','Friend name')}</label><input className="extraField" value={sourceName} onChange={e=>setSourceName(e.target.value)}/><label>{t('మొత్తం','Amount')}</label><input className="extraField" type="number" min="1" value={otherAmount} onChange={e=>setOtherAmount(e.target.value)}/>{source==='help'&&<label className="biometricToggle"><input type="checkbox" checked={repayable} onChange={e=>setRepayable(e.target.checked)}/><span><b>{t('తిరిగి చెల్లించాలి','Repay this help')}</b></span></label>}<button type="button" className="extraPrimary" onClick={addOtherMoney}><Plus size={17}/>{t('డబ్బు జోడించు','Add money')}</button></div>}
    <div className="sectionTitle"><h3>{t('ఖర్చు జోడించండి','Add expense')}</h3></div>
    <label>{t('ఖర్చు మొత్తం','Expense amount')}</label><input className="extraField" type="number" min="1" value={expense} onChange={e=>setExpense(e.target.value)} placeholder="₹ 0"/>
    <label style={{display:'block',marginTop:8}}>{t('కేటగిరీ','Category')}</label><div style={{display:'flex',alignItems:'center',gap:7,margin:'8px 0 12px'}}><div style={{position:'relative',flex:1,minWidth:0}}><input className="extraField" value={category} onChange={e=>setCategory(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(categorySuggestions.length){const value=categorySuggestions[0];setSelectedCategories(current=>current.includes(value)?current:[...current,value]);setCategory('')}else if(category.trim()){addCustomCategory()}}}} placeholder={t('కేటగిరీ వెతకండి','Search category')} style={{margin:0}}/>{categorySuggestions.length>0&&<div style={{position:'absolute',left:0,right:0,top:'100%',zIndex:8,background:'white',border:'1px solid #dbe3ef',borderRadius:8,boxShadow:'0 6px 18px #10204022',overflow:'hidden'}}>{categorySuggestions.map(value=><button key={value} type="button" onClick={()=>{setSelectedCategories(current=>current.includes(value)?current:[...current,value]);setCategory('')}} style={{display:'block',width:'100%',textAlign:'left',padding:'6px 10px',fontSize:12,lineHeight:1.3,border:0,borderBottom:'1px solid #edf1f7',background:'white',color:'#172033'}}>{value}</button>)}</div>}</div><div ref={creditCardMenuRef} style={{position:'relative',flexShrink:0}}><button type="button" aria-label={creditCardBank||t('క్రెడిట్ కార్డ్ బిల్స్','Credit Card Bills')} title={creditCardBank||t('క్రెడిట్ కార్డ్ బిల్స్','Credit Card Bills')} onClick={()=>setShowCreditCardBanks(true)} style={{width:42,height:42,display:'inline-flex',alignItems:'center',justifyContent:'center',padding:0,borderRadius:9,border:'1px solid #93c5fd',background:selectedCategories.includes(t('క్రెడిట్ కార్డ్ బిల్లులు','Credit Card Bills'))?'#dbeafe':'#eff6ff',color:'#075985'}}><CreditCard size={19}/></button>{showCreditCardBanks&&<div style={{position:'absolute',right:0,top:'calc(100% + 5px)',zIndex:12,minWidth:190,maxHeight:230,overflowY:'auto',background:'#fff',border:'1px solid #bfdbfe',borderRadius:10,boxShadow:'0 8px 22px #10204025',padding:5}}>{creditCardBanks.map(bank=><button key={bank} type="button" onClick={()=>{setCreditCardBank(bank);const bill=t('క్రెడిట్ కార్డ్ బిల్లులు','Credit Card Bills');setSelectedCategories(current=>current.includes(bill)?current:[...current,bill]);setShowCreditCardBanks(false)}} style={{display:'block',width:'100%',textAlign:'left',padding:'9px 10px',border:0,borderRadius:6,background:creditCardBank===bank?'#dbeafe':'#fff',color:'#183b63',fontSize:13}}>{bank}{creditCardBank===bank?' ✓':''}</button>)}</div>}</div></div>{selectedCategories.includes(t('ఇతరాలు','Others'))&&<div style={{margin:'0 0 12px'}}><label>{t('ఇతర ఖర్చు వివరాలు','Other expense details')}</label><input className="extraField" value={otherExpenseDetails} onChange={e=>setOtherExpenseDetails(e.target.value)} placeholder={t('ఏ ఖర్చు చేశారో వివరించండి','Describe what the expense was for')}/></div>}{selectedCategories.length>0&&<div style={{display:'flex',flexWrap:'wrap',gap:5,marginBottom:10}}>{selectedCategories.map(x=><span key={x} style={{display:'inline-flex',alignItems:'center',gap:4,padding:'3px 7px',borderRadius:14,background:'#dbeafe',color:'#1d4ed8',fontSize:11,lineHeight:1.2}}>{x}<button type="button" aria-label={'Remove '+x} onClick={()=>setSelectedCategories(current=>current.filter(item=>item!==x))} style={{border:0,background:'transparent',color:'inherit',padding:0,fontSize:12,lineHeight:1,fontWeight:700}}>×</button></span>)}</div>}
    <label>{t('వివరాలు','Description')}</label><input className="extraField" value={note} onChange={e=>setNote(e.target.value)} placeholder={t('ఐచ్చికం','Optional')}/>
    <button type="button" className="extraPrimary" onClick={addExpense} style={Number(expense)>0&&selectedCategories.length>0&&(!selectedCategories.includes(t('ఇతరాలు','Others'))||otherExpenseDetails.trim())&&(!selectedCategories.includes(t('క్రెడిట్ కార్డ్ బిల్లులు','Credit Card Bills'))||creditCardBank)?{background:'#16a34a',borderColor:'#16a34a',color:'#ffffff'}:{}}><TrendingDown size={17}/>{t('ఖర్చు సేవ్ చేయి','Save expense')}</button>
    {formError&&<div className="errorMsg"><AlertCircle size={16}/>{formError}</div>}
    {!showHistoryPage&&<button type="button" className="extraPrimary" onClick={()=>setShowHistoryPage(true)} style={{marginTop:12}}>{t('హిస్టరీ చూడండి','View history')} ({entries.length})</button>}
    {showHistoryPage&&<>
    <div className="sectionTitle"><h3>{t('లావాదేవీల హిస్టరీ','Transaction history')} <span>{entries.length}</span></h3><button type="button" className="textbtn" onClick={()=>setShowRecycle(v=>!v)}>{t('Recycle Bin','Recycle Bin')} ({recycleBin.length})</button></div>
    <label>{t('కేటగిరీ వారీగా హిస్టరీ చూడండి','Filter history by category')}</label><select className="extraField" value={historyCategory} onChange={e=>setHistoryCategory(e.target.value)} style={{margin:'6px 0 10px'}}><option value="all">{t('అన్ని లావాదేవీలు','All transactions')}</option>{historyCategories.map(value=><option key={value} value={value}>{value}</option>)}</select>
    <div className="history">{filteredHistory.map(item=><div className="tx" key={item.id}><div className="txicon">{item.kind==='expense'?<TrendingDown/>:<TrendingUp/>}</div><div className="txdetail"><b>{item.kind==='salary'?t('జీతం','Salary'):item.kind==='expense'?(item.category||t('ఖర్చు','Expense')):item.kind==='loan'?t('అప్పు: ','Loan: ')+item.sourceName:t('సహాయం: ','Help: ') + item.sourceName}</b><small>{item.date}{item.note?' • '+item.note:''}</small></div><b className={item.kind==='expense'?'due':'credit'}>{item.kind==='expense'?'−':'+'}₹{money(item.amount)}</b><div className="txActions" style={{position:'relative'}}><button type="button" className="iconbtn" aria-label="Transaction options" onClick={()=>setMenuId(menuId===item.id?null:item.id)}><MoreVertical size={19}/></button>{menuId===item.id&&<div className="txMenu" style={{position:'absolute',right:0,top:'100%',zIndex:5,background:'white',border:'1px solid #dbe3ef',borderRadius:10,padding:6,minWidth:120,boxShadow:'0 6px 20px #10204022'}}><button type="button" className="textbtn" onClick={()=>beginEdit(item)}><Pencil size={15}/> {t('Edit','Edit')}</button><button type="button" className="textbtn" style={{color:'#dc2626'}} onClick={()=>deleteEntry(item)}><Trash2 size={15}/> {t('Delete','Delete')}</button></div>}</div></div>)}{!entries.length&&<div className="empty">{t('ఇంకా ఎంట్రీలు లేవు','No entries yet')}</div>}{entries.length>0&&!filteredHistory.length&&<div className="empty">{t('ఈ కేటగిరీలో లావాదేవీలు లేవు','No transactions in this category')}</div>}</div>
      <button type="button" className="extraPrimary" onClick={()=>setShowHistoryPage(false)} style={{marginTop:12}}>{t('వెనక్కి వెళ్ళు','Back to expense')}</button>
    </>}
    {editing!==null&&<div className="overlay" onClick={()=>setEditing(null)}><div className="salaryLowPopup" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()} style={{display:'grid',gap:10,padding:20}}><b>{t('లావాదేవీ మార్చండి','Edit transaction')}</b><label>{t('మొత్తం','Amount')}</label><input className="extraField" type="number" min="1" value={editAmount} onChange={e=>setEditAmount(e.target.value)}/><label>{t('తేదీ','Date')}</label><input className="extraField" type="date" value={editDate} onChange={e=>setEditDate(e.target.value)}/>{entries.find(x=>x.id===editing)?.kind==='expense'&&<><label>{t('కేటగిరీ','Category')}</label><input className="extraField" value={editCategory} onChange={e=>setEditCategory(e.target.value)}/></>}<label>{t('వివరాలు','Description')}</label><input className="extraField" value={editNote} onChange={e=>setEditNote(e.target.value)}/><div style={{display:'flex',gap:8}}><button type="button" className="extraPrimary" onClick={saveEdit}>{t('Save','Save')}</button><button type="button" className="extraMini" onClick={()=>setEditing(null)}>{t('Cancel','Cancel')}</button></div></div></div>}
    {showHistoryPage&&showRecycle&&<div className="history"><div className="sectionTitle"><h3>{t('Recycle Bin','Recycle Bin')}</h3></div>{recycleBin.map(item=><div className="tx" key={item.id}><div className="txdetail"><b>{item.kind==='salary'?t('జీతం','Salary'):item.category||t('ఖర్చు','Expense')}</b><small>{item.date} • ₹{money(item.amount)}</small></div><div style={{display:'flex',gap:5,alignItems:'center'}}><button type="button" className="iconbtn" style={{width:28,height:28,padding:4}} aria-label="Restore" title={t('Restore','Restore')} onClick={()=>restoreEntry(item)}><RotateCcw size={14}/></button><button type="button" className="iconbtn" style={{width:28,height:28,padding:4,color:'#dc2626'}} aria-label="Delete permanently" title={t('Delete permanently','Delete permanently')} onClick={()=>permanentlyDeleteEntry(item)}><Trash2 size={14}/></button></div></div>)}{!recycleBin.length&&<div className="empty">{t('ఖాళీగా ఉంది','Empty')}</div>}</div>}
    {popup&&<div className="overlay" onClick={()=>setPopup(false)}><div role="alertdialog" aria-modal="true" className="salaryLowPopup" onClick={e=>e.stopPropagation()}><div><AlertCircle size={19}/><b>LOW BALANCE</b></div><p>{t('మీ బ్యాలెన్స్ తక్కువగా ఉంది!','Your balance is low!')}</p><small>Available Balance: ₹{money(balance)}</small><button type="button" onClick={()=>setPopup(false)} aria-label="Close"><X size={14}/></button></div></div>}
  </section>;
}
