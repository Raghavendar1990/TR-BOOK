import React, { useMemo, useState } from 'react';
import Cropper from 'react-easy-crop';
import { translate } from './i18n.js';
import { Plus, ArrowUpRight, ArrowDownLeft, Pencil, Trash2, ArrowLeft, FileText, Building2, ReceiptText, Save, X, ImagePlus, MoreVertical } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { calculateInvoiceTotals } from './businessInvoice.js';

const cropImageAtPixels = (src, area) => new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>{const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(area.width));canvas.height=Math.max(1,Math.round(area.height));const ctx=canvas.getContext('2d');if(!ctx){reject(new Error('Canvas unavailable'));return;}ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,area.x,area.y,area.width,area.height,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/png'));};image.onerror=reject;image.src=src;});
const readAsDataUrl = value => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = reject;
  reader.readAsDataURL(value);
});

const blobAsBase64 = value => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1]);
  reader.onerror = reject;
  reader.readAsDataURL(value);
});

export function BusinessPanel({ data = {}, onSave, lang = 'te', verifyPrivacyPin }) {
  const te = lang === 'te';
  const t = (a,b) => translate(lang, b, a);
  const [section,setSection] = useState('accounts');
  const [customerForm,setCustomerForm] = useState(null);
  const [selected,setSelected] = useState(null);
  const [form,setForm] = useState(null);
  const [cropSrc,setCropSrc] = useState('');
  const [cropField,setCropField] = useState('logo');
  const [cropPos,setCropPos] = useState({x:0,y:0});
  const [cropZoom,setCropZoom] = useState(1);
  const [cropPixels,setCropPixels] = useState(null);
  const [txForm,setTxForm] = useState(null);
  const [company,setCompany] = useState(() => ({name:'',gst:'',phone:'',address:'',signature:'',logo:'',...(data.company||{}),officePhones:Array.isArray(data.company?.officePhones)?data.company.officePhones:[]}));
  const [invoice,setInvoice] = useState({
    number:'', date:new Date().toISOString().slice(0,10), customerName:'', customerPhone:'', customerEmail:'',
    customerAddress:'', customerGst:'', supplyType:'intra', gstMode:'with', gstSelection:'with',
    items:[{description:'',quantity:'1',rate:'',gstRate:'18'}]
  });
  const [invoiceStatus,setInvoiceStatus] = useState('');
  const [invoicePreview,setInvoicePreview] = useState(null);
  const [invoiceBusy,setInvoiceBusy] = useState(false);
  const [paymentForm,setPaymentForm] = useState(null);
  const [accountMenuId,setAccountMenuId] = useState(null);
  const [privacyRequest,setPrivacyRequest] = useState(null);
  const [privacyPinInput,setPrivacyPinInput] = useState('');
  const [privacyPinError,setPrivacyPinError] = useState('');
  const accounts = Array.isArray(data.accounts) ? data.accounts : [];
  const customers = Array.isArray(data.customers) ? data.customers : [];
  const money = n => Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
  const formatAddress = value => [value?.plotSurvey,value?.roadNumber,value?.area,value?.city,value?.state,value?.postalCode].filter(item=>String(item||'').trim()).join(', ') || String(value?.address||'').trim();
  const balance = a => (a.transactions||[]).reduce((s,x)=>s+(x.type==='received'?1:-1)*Number(x.amount||0),0);
  const persist = async (next) => await onSave({...data,...next});
  const saveCompany = async e => { e.preventDefault(); await persist({company}); setSection('accounts'); };
  const saveCustomer = async e => {
    e.preventDefault();
    const item={...customerForm,id:customerForm.id||crypto.randomUUID()};
    const next=customerForm.id?customers.map(c=>c.id===item.id?item:c):[item,...customers];
    await persist({customers:next});
    setCustomerForm(null);
  };
  const removeCustomer = async id => {
    if(!confirm(t('ఈ కస్టమర్ వివరాలను తొలగించాలా?','Delete this customer?'))) return;
    await persist({customers:customers.filter(c=>c.id!==id)});
  };
  const selectInvoiceCustomer = id => {
    const customer=customers.find(c=>c.id===id);
    setInvoice(prev=>({...prev,customerId:id,customerName:customer?.name||'',customerPhone:customer?.phone||'',customerEmail:customer?.email||'',customerGst:customer?.gst||'',customerAddress:customer?formatAddress(customer):''}));
  };
  const saveAccount = async e => {
    e.preventDefault();
    const item={...form,id:form.id||crypto.randomUUID(),transactions:form.transactions||[]};
    const next=form.id?accounts.map(a=>a.id===item.id?item:a):[item,...accounts];
    await persist({accounts:next}); setForm(null);
  };
  const saveTx = async e => {
    e.preventDefault(); const item={id:crypto.randomUUID(),type:txForm.type,amount:Number(txForm.amount),note:txForm.note,date:new Date().toISOString()};
    const next=accounts.map(a=>a.id===selected.id?{...a,transactions:[item,...(a.transactions||[])]}:a);
    await persist({accounts:next}); setSelected(next.find(a=>a.id===selected.id)); setTxForm(null);
  };
  const removeAccount = async id => { if(!confirm(t('ఈ వ్యాపార ఖాతాను తొలగించాలా?','Delete this business account?'))) return; await persist({accounts:accounts.filter(a=>a.id!==id)}); setSelected(null); };
  const selectedNow=selected&&accounts.find(a=>a.id===selected.id);
  const requestProtectedAction = (action, account) => { setAccountMenuId(null); setPrivacyPinInput(''); setPrivacyPinError(''); setPrivacyRequest({action,account}); };
  const confirmProtectedAction = async e => { e.preventDefault(); if (!privacyPinInput || typeof verifyPrivacyPin !== 'function') { setPrivacyPinError(t('Privacy PIN సెటప్ చేయండి','Set up a Privacy PIN in Settings first')); return; } const valid = await verifyPrivacyPin(privacyPinInput); if (!valid) { setPrivacyPinError(t('తప్పు Privacy PIN','Incorrect Privacy PIN')); return; } const request = privacyRequest; setPrivacyRequest(null); setPrivacyPinInput(''); setPrivacyPinError(''); if (request.action === 'edit') setForm({...request.account}); if (request.action === 'delete') await removeAccount(request.account.id); };
  const totals=useMemo(()=>accounts.reduce((s,a)=>{for(const x of a.transactions||[])s[x.type==='received'?'received':'given']+=Number(x.amount||0);return s;},{given:0,received:0}),[accounts]);
  const invoiceItems = invoice.items.filter(item => String(item.description||'').trim() && Number(item.quantity)>0);
  const invoiceTotals = useMemo(()=>calculateInvoiceTotals(invoice.gstMode==='without'?invoice.items.map(item=>({...item,gstRate:'0'})):invoice.items,invoice.supplyType),[invoice.items,invoice.supplyType,invoice.gstMode]);

  async function readCompanyImage(event,field) {
    const file=event.target.files?.[0]; event.target.value='';
    if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setInvoiceStatus(t('JPG, PNG లేదా WEBP ఫైల్ మాత్రమే ఎంచుకోండి','Choose a JPG, PNG or WEBP image'));return;}
    if(file.size>2*1024*1024){setInvoiceStatus(t('ఫైల్ 2 MB లోపు ఉండాలి','Image must be 2 MB or smaller'));return;}
    try { const image=await readAsDataUrl(file); setCompany(prev=>({...prev,[field]:image})); setInvoiceStatus(''); }
    catch { setInvoiceStatus(t('చిత్రాన్ని చదవలేకపోయాం','Could not read image')); }
  }

  function updateInvoiceItem(index,field,value) {
    setInvoice(prev=>({...prev,items:prev.items.map((item,i)=>i===index?{...item,[field]:value}:item)}));
  }

  async function generateInvoicePdf() {
    setInvoiceStatus('');
    if(!company.name?.trim()){setInvoiceStatus(t('ముందుగా కంపెనీ పేరు నమోదు చేయండి','Enter company details before creating an invoice'));setSection('company');return;}
    if(!invoice.customerName.trim() || invoiceItems.length===0){setInvoiceStatus(t('కస్టమర్ పేరు మరియు కనీసం ఒక వస్తువు నమోదు చేయండి','Enter a customer name and at least one invoice item'));return;}
    if(invoiceItems.some(item=>!Number.isFinite(Number(item.quantity))||Number(item.quantity)<=0||!Number.isFinite(Number(item.rate))||Number(item.rate)<0||!Number.isFinite(Number(item.gstRate))||Number(item.gstRate)<0||Number(item.gstRate)>100)){
      setInvoiceStatus(t('వస్తువుల Qty, Rate, GST వివరాలు సరిచూడండి','Check each item quantity, rate and GST percentage'));return;
    }
    try {
      const {jsPDF}=await import('jspdf');
      const rows=calculateInvoiceTotals(invoice.gstMode==='without'?invoiceItems.map(item=>({...item,gstRate:'0'})):invoiceItems,invoice.supplyType);
      const doc=new jsPDF({unit:'mm',format:'a4'});
      const pageWidth=doc.internal.pageSize.getWidth();
      let y=16;
      const logo=company.logo||'';
      if(logo){const fmt=logo.startsWith('data:image/png')?'PNG':logo.startsWith('data:image/webp')?'WEBP':'JPEG';doc.addImage(logo,fmt,14,12,24,24);}
      const companyX=logo?44:14;
      doc.setTextColor(18,73,137);doc.setFont('helvetica','bold');doc.setFontSize(18);doc.text(String(company.name),companyX,y);
      doc.setTextColor(25,45,65);doc.setFontSize(9);doc.setFont('helvetica','normal');
      y+=7;
      if(company.gst){doc.text('GSTIN: '+String(company.gst),companyX,y);y+=5;}
      const officePhones=[company.phone,...(Array.isArray(company.officePhones)?company.officePhones:[])].map(value=>String(value||'').trim()).filter(Boolean);
      if(officePhones.length){doc.text('Phone: '+officePhones.join(' / '),companyX,y);y+=5;}
      const companyAddress=formatAddress(company);if(companyAddress){const lines=doc.splitTextToSize(companyAddress,105);doc.text(lines,companyX,y);y+=lines.length*4.5;}
      doc.setFont('helvetica','bold');doc.setFontSize(16);doc.text('TAX INVOICE',pageWidth-14,18,{align:'right'});
      doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text('Invoice No: '+(invoice.number.trim()||('INV-'+Date.now().toString().slice(-8))),pageWidth-14,25,{align:'right'});doc.text('Date: '+invoice.date,pageWidth-14,31,{align:'right'});
      y=Math.max(y,42)+5;doc.setDrawColor(175,190,207);doc.line(14,y,pageWidth-14,y);y+=7;
      doc.setFont('helvetica','bold');doc.text('BILL TO',14,y);y+=5;doc.setFont('helvetica','normal');doc.text(String(invoice.customerName),14,y);y+=5;
      if(invoice.customerPhone){doc.text('Phone: '+String(invoice.customerPhone),14,y);y+=5;}
      if(invoice.customerGst){doc.text('GSTIN: '+String(invoice.customerGst),14,y);y+=5;}
      if(invoice.customerAddress){const lines=doc.splitTextToSize(String(invoice.customerAddress),110);doc.text(lines,14,y);y+=lines.length*4.5;}
      y+=5;
      const cols={no:14,desc:23,qty:111,rate:128,gst:147,tax:166,total:196};
      doc.setFillColor(226,237,248);doc.rect(14,y-5,pageWidth-28,9,'F');doc.setFont('helvetica','bold');doc.setFontSize(8);
      doc.text('#',cols.no,y);doc.text('Description',cols.desc,y);doc.text('Qty',cols.qty,y,{align:'right'});doc.text('Rate',cols.rate,y,{align:'right'});doc.text('GST %',cols.gst,y,{align:'right'});doc.text('Tax',cols.tax,y,{align:'right'});doc.text('Total',cols.total,y,{align:'right'});
      y+=9;doc.setFont('helvetica','normal');
      rows.rows.forEach((row,index)=>{
        if(y>258){doc.addPage();y=20;}
        doc.text(String(index+1),cols.no,y);
        doc.text(doc.splitTextToSize(row.description,78).slice(0,2),cols.desc,y);
        doc.text(money(row.quantity),cols.qty,y,{align:'right'});
        doc.text(money(row.rate),cols.rate,y,{align:'right'});
        doc.text(money(row.gstRate)+'%',cols.gst,y,{align:'right'});
        doc.text(money(row.tax),cols.tax,y,{align:'right'});
        doc.text(money(row.total),cols.total,y,{align:'right'});
        y+=8;doc.setDrawColor(225,231,238);doc.line(14,y-4,pageWidth-14,y-4);
      });
      y+=4;if(y>245){doc.addPage();y=20;}
      const labelX=pageWidth-82,valueX=pageWidth-14;
      doc.setFont('helvetica','normal');doc.setFontSize(9);
      const addTotal=(label,value,bold=false)=>{if(bold)doc.setFont('helvetica','bold');doc.text(label,labelX,y);doc.text('Rs. '+money(value),valueX,y,{align:'right'});y+=6;doc.setFont('helvetica','normal');};
      addTotal('Taxable amount',rows.taxableTotal);
      if(invoice.gstMode!=='without'){if(invoice.supplyType==='inter')addTotal('IGST',rows.igst);
      else {addTotal('CGST',rows.cgst);addTotal('SGST',rows.sgst);}}
      doc.setDrawColor(110,130,150);doc.line(labelX,y-2,pageWidth-14,y-2);y+=4;addTotal('Grand Total',rows.grandTotal,true);
      if(y>255){doc.addPage();y=20;}doc.setFont('helvetica','bold');doc.setFontSize(9);doc.text('For '+String(company.name),pageWidth-14,y+3,{align:'right'});if(company.signature){const fmt=company.signature.startsWith('data:image/png')?'PNG':company.signature.startsWith('data:image/webp')?'WEBP':'JPEG';doc.addImage(company.signature,fmt,pageWidth-58,y+5,38,18);y+=25;}else{y+=9;}doc.setFont('helvetica','normal');doc.text('Authorized Signatory',pageWidth-14,y+2,{align:'right'});
      const safeCompanyName=String(company.name||'Business').replace(/[^a-z0-9-_ ]/gi,'').trim().replace(/\s+/g,'-');
      const fileName=safeCompanyName+'-GST-Invoice-'+(invoice.number.trim()||Date.now().toString().slice(-8))+'.pdf';
      const blob=doc.output('blob');
      const previewUrl=URL.createObjectURL(blob);
      setInvoicePreview({blob,previewUrl,fileName,record:{...invoice,id:crypto.randomUUID(),number:invoice.number.trim()||fileName,items:invoiceItems,totals:rows,grandTotal:rows.grandTotal,paidAmount:0,payments:[],status:'unpaid',createdAt:new Date().toISOString()}});
      setInvoiceStatus('');
    } catch(error) { setInvoiceStatus(error?.message||t('Invoice PDF తయారు చేయలేకపోయాం','Could not generate invoice PDF')); }
  }

  async function saveInvoiceRecord() {
    if(!invoicePreview)return;
    const existing=(data.invoices||[]).some(item=>item.id===invoicePreview.record.id);
    if(!existing) await persist({invoices:[...(data.invoices||[]),invoicePreview.record]});
  }

  async function savePreviewPdf() {
    if(!invoicePreview||invoiceBusy)return;
    setInvoiceBusy(true);
    try {
      if(Capacitor.isNativePlatform()){
        const base64=await blobAsBase64(invoicePreview.blob);
        await Filesystem.writeFile({path:invoicePreview.fileName,data:base64,directory:Directory.Documents,recursive:true});
      } else {
        const link=document.createElement('a');link.href=invoicePreview.previewUrl;link.download=invoicePreview.fileName;link.click();
      }
      await saveInvoiceRecord();
      setInvoiceStatus(t('PDF సేవ్ అయింది','PDF saved successfully'));
    } catch(error) { setInvoiceStatus(error?.message||t('PDF సేవ్ చేయలేకపోయాం','Could not save PDF')); }
    finally { setInvoiceBusy(false); }
  }

  async function sendPreviewToCustomer() {
    if(!invoicePreview||invoiceBusy)return;
    setInvoiceBusy(true);
    try {
      if(Capacitor.isNativePlatform()){
        const base64=await blobAsBase64(invoicePreview.blob);
        const file=await Filesystem.writeFile({path:invoicePreview.fileName,data:base64,directory:Directory.Cache});
        await Share.share({title:'Invoice for '+invoice.customerName,text:'Invoice for '+invoice.customerName+(invoice.customerEmail?'\\nTo: '+invoice.customerEmail:''),files:[file.uri],dialogTitle:'Send invoice to customer'});
      } else if(navigator.share&&typeof File!=='undefined'){
        const file=new File([invoicePreview.blob],invoicePreview.fileName,{type:'application/pdf'});
        if(!navigator.canShare||navigator.canShare({files:[file]})) await navigator.share({title:'Invoice for '+invoice.customerName,text:invoice.customerEmail?'To: '+invoice.customerEmail:'',files:[file]});
        else {const link=document.createElement('a');link.href=invoicePreview.previewUrl;link.download=invoicePreview.fileName;link.click();}
      } else {const link=document.createElement('a');link.href=invoicePreview.previewUrl;link.download=invoicePreview.fileName;link.click();setInvoiceStatus(t('PDF డౌన్‌లోడ్ అయింది. దాన్ని కస్టమర్‌కు పంపండి.','PDF downloaded. Attach it to a message for the customer.'));}
      await saveInvoiceRecord();
    } catch(error) { if(error?.name!=='AbortError')setInvoiceStatus(error?.message||t('పంపలేకపోయాం','Could not share invoice')); }
    finally { setInvoiceBusy(false); }
  }

  const saveInvoicePayment = async e => {
    e.preventDefault();
    const invoices=Array.isArray(data.invoices)?data.invoices:[];
    const target=invoices.find(x=>x.id===paymentForm.invoiceId);
    if(!target)return;
    const total=Number(target.grandTotal??target.totals?.grandTotal??0);
    const due=Math.max(0,total-Number(target.paidAmount||0));
    const amount=Number(paymentForm.amount);
    if(!Number.isFinite(amount)||amount<=0||amount>due){setInvoiceStatus(t('చెల్లింపు మొత్తం మిగిలిన బకాయి కంటే ఎక్కువగా ఉండకూడదు','Payment must not exceed the remaining due'));return;}
    const payments=Array.isArray(target.payments)?target.payments:[];
    const paidAmount=Number(target.paidAmount||0)+amount;
    const payment={id:crypto.randomUUID(),amount,date:paymentForm.date||new Date().toISOString().slice(0,10),sequence:payments.length+1,note:paymentForm.note||''};
    const next=invoices.map(x=>x.id===target.id?{...x,paidAmount,payments:[...payments,payment],status:paidAmount>=total?'paid':'partial'}:x);
    await persist({invoices:next});setPaymentForm(null);setInvoiceStatus(t('చెల్లింపు సేవ్ అయింది','Payment saved'));
  };
  const savedInvoices=Array.isArray(data.invoices)?data.invoices:[];
  const invoiceAmount=x=>Number(x.grandTotal??x.totals?.grandTotal??0);
  const invoicePaid=x=>Number(x.paidAmount||0);
  const invoiceDue=x=>Math.max(0,invoiceAmount(x)-invoicePaid(x));
  const billedDueTotal=savedInvoices.reduce((sum,x)=>sum+invoiceDue(x),0);
  const billsReceivedTotal=savedInvoices.reduce((sum,x)=>sum+invoicePaid(x),0);

  const printInvoice = () => {
    const w=window.open('','_blank'); if(!w)return;
    w.document.write('<html><head><title>Business Invoice</title><style>body{font:14px Arial;padding:32px;color:#172b40}h1{color:#1769e0}table{width:100%;border-collapse:collapse;margin-top:24px}td,th{border:1px solid #ccd8e5;padding:12px;text-align:left}.right{text-align:right}</style></head><body><h1>Business Statement</h1><p>'+String(company.name||'').replace(/[<>]/g,'')+'</p><p>GST: '+String(company.gst||'').replace(/[<>]/g,'')+'</p><p>'+String(company.address||'').replace(/[<>]/g,'')+'</p><p>Business: '+String(selectedNow?.name||'').replace(/[<>]/g,'')+'</p><table><tr><th>Date</th><th>Details</th><th>Type</th><th class="right">Amount</th></tr>'+((selectedNow?.transactions||[]).map(x=>'<tr><td>'+new Date(x.date).toLocaleDateString('en-IN')+'</td><td>'+String(x.note||'').replace(/[<>]/g,'')+'</td><td>'+x.type+'</td><td class="right">₹'+money(x.amount)+'</td></tr>').join(''))+'</table><h3>Balance: ₹'+money(selectedNow?balance(selectedNow):0)+'</h3><script>window.onload=()=>window.print()<\\/script></body></html>'); w.document.close();
  };

  return <div className="settings businessPanel">
    {!selectedNow&&<><div className="extraTabs"><button className={section==='accounts'?'on':''} onClick={()=>{setSection('accounts');setSelected(null)}}>{t('అన్ని వ్యాపారాలు','All Businesses')}</button><button className={section==='customers'?'on':''} onClick={()=>setSection('customers')}>{t('కస్టమర్లు','Customers')}</button><button className={section==='invoice'?'on':''} onClick={()=>setSection('invoice')}><ReceiptText size={15}/>{t('ఇన్వాయిస్ తయారు చేయి','Generate Invoice')}</button></div></>}
    {section==='accounts'&&selectedNow&&<div className="selectedBusinessTop extraPanel"><h2>{selectedNow.name}</h2><div className="accountMenuWrap"><button className="personMenu" type="button" aria-label={t("కంపెనీ ఎంపికలు","Company options")} onClick={()=>setAccountMenuId(accountMenuId===selectedNow.id?null:selectedNow.id)}><MoreVertical size={19}/></button>{accountMenuId===selectedNow.id&&<div className="accountActionMenu"><button type="button" onClick={()=>requestProtectedAction("edit",selectedNow)}><Pencil size={15}/>{t("కంపెనీ వివరాలు సవరించు","Edit Company Details")}</button><button type="button" onClick={()=>requestProtectedAction("delete",selectedNow)}><Trash2 size={15}/>{t("కంపెనీ తొలగించు","Delete Company")}</button></div>}</div></div>}
    {section==='company'&&<form className="extraPanel" onSubmit={saveCompany}><h3>{t('కంపెనీ వివరాలు','Company details')}</h3><label>{t('కంపెనీ పేరు','Company name')}</label><input className="extraField" value={company.name} onChange={e=>setCompany({...company,name:e.target.value})}/><label>GST Number</label><input className="extraField" value={company.gst} onChange={e=>setCompany({...company,gst:e.target.value.toUpperCase()})}/><label>{t('ప్రధాన ఫోన్ నంబర్','Main phone number')}</label><input className="extraField" value={company.phone} onChange={e=>setCompany({...company,phone:e.target.value})}/><label>{t('అదనపు ఆఫీస్ ఫోన్ నంబర్లు (Optional)','Additional office phone numbers (Optional)')}</label>{(company.officePhones||[]).map((phone,index)=><div className="financeGrid" key={index}><input className="extraField" type="tel" value={phone} onChange={e=>setCompany({...company,officePhones:company.officePhones.map((value,i)=>i===index?e.target.value:value)})} placeholder={t('ఆఫీస్ ఫోన్ నంబర్','Office phone number')}/><button type="button" className="extraMini" onClick={()=>setCompany({...company,officePhones:company.officePhones.filter((_,i)=>i!==index)})}>{t('తొలగించు','Remove')}</button></div>)}<button type="button" className="extraMini" onClick={()=>setCompany({...company,officePhones:[...(company.officePhones||[]),'']})}><Plus size={15}/>{t('మరొక ఆఫీస్ నంబర్ జోడించు','Add office number')}</button><div className="financeGrid"><div><label>{t('ప్లాట్ / సర్వే నంబర్','Plot / Survey Number')}</label><input className="extraField" value={company.plotSurvey||''} onChange={e=>setCompany({...company,plotSurvey:e.target.value})}/></div><div><label>{t('రోడ్ నంబర్','Road Number')}</label><input className="extraField" value={company.roadNumber||''} onChange={e=>setCompany({...company,roadNumber:e.target.value})}/></div></div><label>{t('ప్రాంతం','Area')}</label><input className="extraField" value={company.area||''} onChange={e=>setCompany({...company,area:e.target.value})}/><div className="financeGrid"><div><label>{t('నగరం','City')}</label><input className="extraField" value={company.city||''} onChange={e=>setCompany({...company,city:e.target.value})}/></div><div><label>{t('రాష్ట్రం','State')}</label><input className="extraField" value={company.state||''} onChange={e=>setCompany({...company,state:e.target.value})}/></div></div><label>{t('పిన్ కోడ్','Postal Code')}</label><input className="extraField" inputMode="numeric" value={company.postalCode||''} onChange={e=>setCompany({...company,postalCode:e.target.value.replace(/\\D/g,'').slice(0,6)})}/><label>{t('అదనపు చిరునామా వివరాలు (Optional)','Additional address details (Optional)')}</label><textarea className="extraField extraTextarea" value={company.address||''} onChange={e=>setCompany({...company,address:e.target.value})}/><label>{t('కంపెనీ లోగో (Optional)','Company logo (Optional)')}</label><input className="extraField" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>readCompanyImage(e,'logo')}/>{company.logo&&<div className="draftPhotoLine"><img src={company.logo} alt="Company logo" style={{width:64,height:64,objectFit:'contain'}}/><button type="button" className="extraMini" onClick={()=>setCompany({...company,logo:''})}>{t('లోగో తొలగించు','Remove logo')}</button></div>}<label>{t('డిజిటల్ సంతకం (Optional)','Digital signature (Optional)')}</label><input className="extraField" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>readCompanyImage(e,'signature')}/>{company.signature&&<div className="draftPhotoLine"><img src={company.signature} alt="Digital signature" style={{width:120,height:48,objectFit:'contain'}}/><button type="button" className="extraMini" onClick={()=>setCompany({...company,signature:''})}>{t('సంతకం తొలగించు','Remove signature')}</button></div>}<button className="extraPrimary"><Save size={17}/>{t('సేవ్ చేయి','Save details')}</button></form>}
    {section==='customers'&&<div className="extraPanel"><div className="sectionTitle"><h3>{t('కస్టమర్ వివరాలు','Customer details')} <span>{customers.length}</span></h3><button type="button" className="textbtn" onClick={()=>setCustomerForm({name:'',phone:'',gst:'',address:''})}><Plus size={15}/>{t('కస్టమర్ జోడించు','Add customer')}</button></div>{customers.length===0?<div className="empty">{t('ఇంకా కస్టమర్లు లేరు','No customers added yet')}</div>:customers.map(c=><div className="person" key={c.id}><div className="personMain"><div className="avatar">{(c.name||'C').slice(0,1).toUpperCase()}</div><div className="personText"><b>{c.name}</b><small>{c.phone||c.gst||c.address||''}</small></div></div><button className="personMenu" type="button" onClick={()=>setCustomerForm({...c})}><Pencil size={16}/></button><button className="personMenu" type="button" onClick={()=>removeCustomer(c.id)}><Trash2 size={16}/></button></div>)}</div>}
    {section==='invoice'&&<div className="extraPanel"><div className="extraHeading"><div><h3>{t('GST Invoice','GST Invoice')}</h3><p>{t('ప్రతి వస్తువుకు వేర్వేరు GST శాతం','Set a separate GST rate for each item')}</p></div><ReceiptText size={22}/></div>{!invoicePreview&&<><label>{t('Invoice Number (Optional)','Invoice Number (Optional)')}</label><input className="extraField" value={invoice.number} onChange={e=>setInvoice({...invoice,number:e.target.value})} placeholder="INV-2026-0001"/><label>{t('Invoice Date','Invoice Date')}</label><input className="extraField" type="date" value={invoice.date} onChange={e=>setInvoice({...invoice,date:e.target.value})}/><label>{t('సేవ్ చేసిన కస్టమర్','Saved customer')}</label><select className="extraField" value={invoice.customerId||''} onChange={e=>selectInvoiceCustomer(e.target.value)}><option value="">{t('కస్టమర్ ఎంచుకోండి / మాన్యువల్‌గా నమోదు చేయండి','Select customer / Enter manually')}</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name}{c.phone?' · '+c.phone:''}</option>)}</select><label>{t('కస్టమర్ పేరు','Customer name')}</label><input className="extraField" value={invoice.customerName} onChange={e=>setInvoice({...invoice,customerName:e.target.value})}/><label>{t('కస్టమర్ ఫోన్','Customer phone')}</label><input className="extraField" value={invoice.customerPhone} onChange={e=>setInvoice({...invoice,customerPhone:e.target.value})}/><label>{t('కస్టమర్ ఇమెయిల్','Customer email')}</label><input className="extraField" type="email" value={invoice.customerEmail||''} onChange={e=>setInvoice({...invoice,customerEmail:e.target.value})} placeholder="customer@gmail.com"/><label>{t('కస్టమర్ GST Number','Customer GST Number')}</label><input className="extraField" value={invoice.customerGst} onChange={e=>setInvoice({...invoice,customerGst:e.target.value.toUpperCase()})}/><label>{t('కస్టమర్ చిరునామా','Customer address')}</label><textarea className="extraField extraTextarea" value={invoice.customerAddress} onChange={e=>setInvoice({...invoice,customerAddress:e.target.value})}/><label>{t('సప్లై రకం','Supply type')}</label><div className="extraTabs"><button type="button" className={invoice.gstSelection==='with'?'on':''} onClick={()=>setInvoice({...invoice,gstMode:'with',supplyType:'intra',gstSelection:'with'})}>With GST</button><button type="button" className={invoice.gstSelection==='intra'?'on':''} onClick={()=>setInvoice({...invoice,gstMode:'with',supplyType:'intra',gstSelection:'intra'})}>CGST + SGST</button><button type="button" className={invoice.gstSelection==='inter'?'on':''} onClick={()=>setInvoice({...invoice,gstMode:'with',supplyType:'inter',gstSelection:'inter'})}>IGST</button></div><div className="sectionTitle"><h3>{t('వస్తువులు / సేవలు','Items / Services')}</h3><button type="button" className="textbtn" onClick={()=>setInvoice({...invoice,items:[...invoice.items,{description:'',quantity:'1',rate:'',gstRate:'18'}]})}><Plus size={15}/>{t('వస్తువు జోడించు','Add item')}</button></div>{invoice.items.map((item,index)=><div className="extraPanel" key={index}><div className="rowBetween"><b>{t('వస్తువు','Item')} {index+1}</b>{invoice.items.length>1&&<button type="button" className="extraMini" onClick={()=>setInvoice({...invoice,items:invoice.items.filter((_,i)=>i!==index)})}><Trash2 size={15}/>{t('తొలగించు','Remove')}</button>}</div><label>{t('వివరణ','Description')}</label><input className="extraField" value={item.description} onChange={e=>updateInvoiceItem(index,'description',e.target.value)}/><div className="financeGrid"><div><label>Qty</label><input className="extraField" type="number" min="0.01" step="0.01" value={item.quantity} onChange={e=>updateInvoiceItem(index,'quantity',e.target.value)}/></div><div><label>{t('యూనిట్ ధర','Unit rate')}</label><input className="extraField" type="number" min="0" step="0.01" value={item.rate} onChange={e=>updateInvoiceItem(index,'rate',e.target.value)}/></div>{invoice.gstMode!=='without'&&<div><label>GST %</label><input className="extraField" type="number" min="0" max="100" step="0.01" value={item.gstRate} onChange={e=>updateInvoiceItem(index,'gstRate',e.target.value)}/></div>}<div><label>{t('పన్ను మొత్తం','Tax amount')}</label><b>₹{money(invoiceTotals.rows[index]?.tax||0)}</b></div></div></div>)}<div className="financeResult"><div><small>{t('పన్ను ముందు మొత్తం','Taxable amount')}</small><b>₹{money(invoiceTotals.taxableTotal)}</b></div>{invoice.gstMode!=='without'&&(invoice.supplyType==='inter'?<div><small>IGST</small><b>₹{money(invoiceTotals.igst)}</b></div>:<><div><small>CGST</small><b>₹{money(invoiceTotals.cgst)}</b></div><div><small>SGST</small><b>₹{money(invoiceTotals.sgst)}</b></div></>)}<div className="fullWidth"><small>{t('మొత్తం బిల్లు','Grand total')}</small><b>₹{money(invoiceTotals.grandTotal)}</b></div></div></>}{invoicePreview?<div className="invoicePreviewPanel"><div className="rowBetween"><h3>{t('ఇన్వాయిస్ ప్రివ్యూ','Invoice Preview')}</h3><button type="button" className="extraMini" onClick={()=>{URL.revokeObjectURL(invoicePreview.previewUrl);setInvoicePreview(null);setInvoiceStatus('');}}><ArrowLeft size={15}/>{t('మార్చడానికి వెనక్కి','Back to Edit')}</button></div><iframe title="Invoice Preview" src={invoicePreview.previewUrl} style={{width:'100%',height:'min(70vh,760px)',border:'1px solid var(--border,#ccd8e5)',borderRadius:12,background:'#fff'}}/><div className="financeGrid"><button type="button" className="extraPrimary" disabled={invoiceBusy} onClick={savePreviewPdf}><Save size={17}/>{t('PDF సేవ్ చేయి','Save PDF')}</button><button type="button" className="extraPrimary" disabled={invoiceBusy} onClick={sendPreviewToCustomer}><FileText size={17}/>{t('కస్టమర్‌కు పంపు','Send to Customer')}</button></div></div>:<button type="button" className="extraPrimary" onClick={generateInvoicePdf}><FileText size={17}/>{t('ఇన్వాయిస్ ప్రివ్యూ','Preview Invoice')}</button>}<div className="financeResult"><div><small>{t('మీరు బిల్ చేసిన ఇన్వాయిస్‌లు','Your Billed Invoices')}</small><b>₹{money(billedDueTotal)}</b></div><div><small>{t('బిల్స్ Received','Bills Received')}</small><b>₹{money(billsReceivedTotal)}</b></div></div><h3>{t('ఇన్వాయిస్ చెల్లింపు వివరాలు','Invoice payment details')}</h3>{savedInvoices.length===0?<div className="empty">{t('ఇంకా ఇన్వాయిస్‌లు సేవ్ కాలేదు','No saved invoices yet')}</div>:savedInvoices.map(inv=><div className="extraPanel" key={inv.id||inv.number}><div className="rowBetween"><b>{inv.number}</b><b>₹{money(invoiceAmount(inv))}</b></div><small>{inv.customerName} · {inv.status==='paid'?t('Paid','Paid'):inv.status==='partial'?t('Partially Paid','Partially Paid'):t('Unpaid','Unpaid')}</small><div className="financeGrid"><div><small>Received</small><b>₹{money(invoicePaid(inv))}</b></div><div><small>Due</small><b>₹{money(invoiceDue(inv))}</b></div></div>{(inv.payments||[]).map((p,i)=><div className="tx" key={p.id||i}><div className="txdetail"><b>{inv.number} – {p.sequence===1?'1st':p.sequence===2?'2nd':p.sequence===3?'3rd':p.sequence+'th'} Pay</b><small>{p.date}{p.note?' · '+p.note:''}</small></div><b>₹{money(p.amount)}</b></div>)}{invoiceDue(inv)>0&&<button type="button" className="extraMini" onClick={()=>setPaymentForm({invoiceId:inv.id,amount:String(invoiceDue(inv)),date:new Date().toISOString().slice(0,10),note:''})}><Plus size={15}/>{t('చెల్లింపు నమోదు చేయి','Record payment')}</button>}</div>)}{invoiceStatus&&<div className="extraNotice">{invoiceStatus}<button type="button" onClick={()=>setInvoiceStatus('')}><X size={14}/></button></div>}</div>}
    {section==='accounts'&&!selectedNow&&<><div className="heroStats businessTotals"><div><small>{t('మొత్తం ఇచ్చినవి','Total given')}</small><b>₹{money(totals.given)}</b></div><div><small>{t('మొత్తం వచ్చినవి','Total received')}</small><b>₹{money(totals.received)}</b></div></div><div className="sectionTitle"><h2>{t('వ్యాపారాలు','Businesses')} <span>{accounts.length}</span></h2><button className="textbtn" onClick={()=>setForm({name:'',phone:'',gst:'',address:'',officePhones:[],logo:'',signature:'',transactions:[]})}><Plus size={15}/>{t('జోడించు','Add')}</button></div>{accounts.length===0?<div className="empty">{t('ఇంకా వ్యాపార ఖాతాలు లేవు','No business accounts yet')}</div>:accounts.map(a=><div className="person" key={a.id}><button className="personMain" onClick={()=>setSelected(a)}><div className="avatar">{a.logo?<img src={a.logo} alt={(a.name||t('వ్యాపారం','Business'))+' logo'} style={{width:'100%',height:'100%',objectFit:'contain',borderRadius:'inherit'}}/>:(a.name||'B').slice(0,1).toUpperCase()}</div><div className="personText"><b>{a.name}</b><small>{a.city||a.phone||t('వ్యాపార ఖాతా','Business account')}</small></div><div className="personBal"><b>₹{money(Math.abs(balance(a)))}</b><small>{balance(a)>=0?t('మీకు రావాలి','Receivable'):t('మీరు ఇవ్వాలి','Payable')}</small></div></button></div>)}</>}
    {section==='accounts'&&selectedNow&&<><div className="ledgerHead"><button className="back" onClick={()=>setSelected(null)}>‹</button><div className="avatar large">{selectedNow.logo?<img src={selectedNow.logo} alt={(selectedNow.name||t('వ్యాపారం','Business'))+' logo'} style={{width:'100%',height:'100%',objectFit:'contain',borderRadius:'inherit'}}/>:selectedNow.name.slice(0,1).toUpperCase()}</div><p>{selectedNow.gst||selectedNow.phone}</p><div className="ledgerBalance"><small>{t('ప్రస్తుత బ్యాలెన్స్','Current balance')}</small><strong>₹{money(Math.abs(balance(selectedNow)))}</strong><span>{balance(selectedNow)>=0?t('మీకు రావాలి','Receivable'):t('మీరు ఇవ్వాలి','Payable')}</span></div><div className="editPersonLine"><button onClick={printInvoice}><FileText size={15}/>{t('PDF / ప్రింట్','PDF / Print')}</button></div></div><div className="ledgerActions"><button type="button" onClick={()=>setSection('invoice')}><FileText/>{t('ఇన్వాయిస్ తయారు చేయి','Generate Invoice')}</button></div><div className="history">{(selectedNow.transactions||[]).map(x=><div className="tx" key={x.id}><div className={'txicon '+(x.type==='given'?'given':'received')}>{x.type==='given'?<ArrowUpRight/>:<ArrowDownLeft/>}</div><div className="txdetail"><b>{x.note||t('లావాదేవీ','Transaction')}</b><small>{new Date(x.date).toLocaleString('en-IN')}</small></div><b>₹{money(x.amount)}</b></div>)}</div></>}
    {privacyRequest&&<div className="overlay" onClick={()=>setPrivacyRequest(null)}><form className="sheet lockSheet" onClick={e=>e.stopPropagation()} onSubmit={confirmProtectedAction}><div className="sheetHead"><h3>{privacyRequest.action==='edit'?t('Edit చేయడానికి Privacy PIN','Privacy PIN to edit'):t('Delete చేయడానికి Privacy PIN','Privacy PIN to delete')}</h3><button type="button" onClick={()=>setPrivacyRequest(null)}><X/></button></div><p className="lockNote">{t('కొనసాగించడానికి Privacy PIN నమోదు చేయండి','Enter your Privacy PIN to continue')}</p><input className="field" type="password" inputMode="numeric" autoComplete="current-password" value={privacyPinInput} onChange={e=>setPrivacyPinInput(e.target.value.replace(/\D/g,'').slice(0,8))}/>{privacyPinError&&<div className="errorMsg">{privacyPinError}</div>}<button className="primary" type="submit">{t('ధృవీకరించు','Verify')}</button></form></div>}
    {customerForm&&<div className="overlay" onClick={()=>setCustomerForm(null)}><form className="sheet" onClick={e=>e.stopPropagation()} onSubmit={saveCustomer}><div className="sheetHead"><h3>{customerForm.id?t('కస్టమర్ వివరాలు సవరించు','Edit customer details'):t('కొత్త కస్టమర్','Add customer')}</h3><button type="button" onClick={()=>setCustomerForm(null)}>×</button></div><label>{t('కస్టమర్ పేరు','Customer name')}</label><input className="field" required value={customerForm.name} onChange={e=>setCustomerForm({...customerForm,name:e.target.value})}/><label>{t('ఫోన్ నంబర్','Phone number')}</label><input className="field" value={customerForm.phone||''} onChange={e=>setCustomerForm({...customerForm,phone:e.target.value})}/><label>{t('ఇమెయిల్','Email')}</label><input className="field" type="email" value={customerForm.email||''} onChange={e=>setCustomerForm({...customerForm,email:e.target.value})}/><label>GST Number</label><input className="field" value={customerForm.gst||''} onChange={e=>setCustomerForm({...customerForm,gst:e.target.value.toUpperCase()})}/><div className="financeGrid"><div><label>{t('ప్లాట్ / సర్వే నంబర్','Plot / Survey Number')}</label><input className="field" value={customerForm.plotSurvey||''} onChange={e=>setCustomerForm({...customerForm,plotSurvey:e.target.value})}/></div><div><label>{t('రోడ్ నంబర్','Road Number')}</label><input className="field" value={customerForm.roadNumber||''} onChange={e=>setCustomerForm({...customerForm,roadNumber:e.target.value})}/></div></div><label>{t('ప్రాంతం','Area')}</label><input className="field" value={customerForm.area||''} onChange={e=>setCustomerForm({...customerForm,area:e.target.value})}/><div className="financeGrid"><div><label>{t('నగరం','City')}</label><input className="field" value={customerForm.city||''} onChange={e=>setCustomerForm({...customerForm,city:e.target.value})}/></div><div><label>{t('రాష్ట్రం','State')}</label><input className="field" value={customerForm.state||''} onChange={e=>setCustomerForm({...customerForm,state:e.target.value})}/></div></div><label>{t('పిన్ కోడ్','Postal Code')}</label><input className="field" inputMode="numeric" value={customerForm.postalCode||''} onChange={e=>setCustomerForm({...customerForm,postalCode:e.target.value.replace(/\\D/g,'').slice(0,6)})}/><label>{t('అదనపు చిరునామా వివరాలు (Optional)','Additional address details (Optional)')}</label><textarea className="field " value={customerForm.address||''} onChange={e=>setCustomerForm({...customerForm,address:e.target.value})}/><button className="primary" type="submit">{t('సేవ్ చేయి','Save customer')}</button></form></div>}
    {form&&<div className="overlay" onClick={()=>setForm(null)}><form className="sheet" onClick={e=>e.stopPropagation()} onSubmit={saveAccount}><div className="sheetHead"><h3>{form.id?t('వ్యాపార వివరాలు సవరించు','Edit business'):t('కొత్త వ్యాపారం జోడించు','Add new business')}</h3><button type="button" onClick={()=>setForm(null)}>×</button></div><label>{t('కంపెనీ పేరు','Company name')}</label><input className="field" required value={form.name||''} onChange={e=>setForm({...form,name:e.target.value})}/><label>GST Number</label><input className="field" value={form.gst||''} onChange={e=>setForm({...form,gst:e.target.value.toUpperCase()})}/><label>{t('ప్రధాన ఫోన్ నంబర్','Main phone number')}</label><input className="field" type="tel" value={form.phone||''} onChange={e=>setForm({...form,phone:e.target.value})}/><label>{t('అదనపు ఆఫీస్ ఫోన్ నంబర్లు (Optional)','Additional office phone numbers (Optional)')}</label>{(form.officePhones||[]).map((phone,index)=><div className="financeGrid" key={index}><input className="field" type="tel" value={phone} onChange={e=>setForm({...form,officePhones:form.officePhones.map((value,i)=>i===index?e.target.value:value)})} placeholder={t('ఆఫీస్ ఫోన్ నంబర్','Office phone number')}/><button type="button" className="extraMini" onClick={()=>setForm({...form,officePhones:form.officePhones.filter((_,i)=>i!==index)})}>{t('తొలగించు','Remove')}</button></div>)}<button type="button" className="extraMini" onClick={()=>setForm({...form,officePhones:[...(form.officePhones||[]),'']})}><Plus size={15}/>{t('మరొక ఆఫీస్ నంబర్ జోడించు','Add office number')}</button><div className="financeGrid"><div><label>{t('ప్లాట్ / సర్వే నంబర్','Plot / Survey Number')}</label><input className="field" value={form.plotSurvey||''} onChange={e=>setForm({...form,plotSurvey:e.target.value})}/></div><div><label>{t('రోడ్ నంబర్','Road Number')}</label><input className="field" value={form.roadNumber||''} onChange={e=>setForm({...form,roadNumber:e.target.value})}/></div></div><label>{t('ప్రాంతం','Area')}</label><input className="field" value={form.area||''} onChange={e=>setForm({...form,area:e.target.value})}/><div className="financeGrid"><div><label>{t('నగరం','City')}</label><input className="field" value={form.city||''} onChange={e=>setForm({...form,city:e.target.value})}/></div><div><label>{t('రాష్ట్రం','State')}</label><input className="field" value={form.state||''} onChange={e=>setForm({...form,state:e.target.value})}/></div></div><label>{t('పిన్ కోడ్','Postal Code')}</label><input className="field" inputMode="numeric" value={form.postalCode||''} onChange={e=>setForm({...form,postalCode:e.target.value.replace(/\\D/g,'').slice(0,6)})}/><label>{t('అదనపు చిరునామా వివరాలు (Optional)','Additional address details (Optional)')}</label><textarea className="field " value={form.address||''} onChange={e=>setForm({...form,address:e.target.value})}/><label>{t('కంపెనీ లోగో (Optional)','Company logo (Optional)')}</label><input className="field" type="file" accept="image/jpeg,image/png,image/webp" onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;try{setCropField('logo');setCropSrc(await readAsDataUrl(file));setCropPos({x:0,y:0});setCropZoom(1);setCropPixels(null);}catch{setInvoiceStatus(t('చిత్రాన్ని చదవలేకపోయాం','Could not read image'));}}}/>{form.logo&&<div className="draftPhotoLine"><img src={form.logo} alt="Company logo" style={{width:64,height:64,objectFit:'contain'}}/><button type="button" className="extraMini" onClick={()=>setForm({...form,logo:''})}>{t('లోగో తొలగించు','Remove logo')}</button></div>}<label>{t('డిజిటల్ సంతకం (Optional)','Digital signature (Optional)')}</label><input className="field" type="file" accept="image/jpeg,image/png,image/webp" onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;try{setCropField('signature');setCropSrc(await readAsDataUrl(file));setCropPos({x:0,y:0});setCropZoom(1);setCropPixels(null);}catch{setInvoiceStatus(t('చిత్రాన్ని చదవలేకపోయాం','Could not read image'));}}}/>{form.signature&&<div className="draftPhotoLine"><img src={form.signature} alt="Digital signature" style={{width:120,height:48,objectFit:'contain'}}/><button type="button" className="extraMini" onClick={()=>setForm({...form,signature:''})}>{t('సంతకం తొలగించు','Remove signature')}</button></div>}<button className="primary" type="submit"><Save size={17}/>{t('సేవ్ చేయి','Save business')}</button></form></div>}

    {paymentForm&&<div className="overlay" onClick={()=>setPaymentForm(null)}><form className="sheet" onClick={e=>e.stopPropagation()} onSubmit={saveInvoicePayment}><div className="sheetHead"><h3>{t('ఇన్వాయిస్ చెల్లింపు నమోదు','Record invoice payment')}</h3><button type="button" onClick={()=>setPaymentForm(null)}>×</button></div><label>{t('చెల్లింపు మొత్తం','Payment amount')}</label><input className="field amount" type="number" min="0.01" step="0.01" required value={paymentForm.amount} onChange={e=>setPaymentForm({...paymentForm,amount:e.target.value})}/><label>{t('చెల్లింపు తేదీ','Payment date')}</label><input className="field" type="date" value={paymentForm.date} onChange={e=>setPaymentForm({...paymentForm,date:e.target.value})}/><label>{t('గమనిక (Optional)','Note (Optional)')}</label><input className="field" value={paymentForm.note} onChange={e=>setPaymentForm({...paymentForm,note:e.target.value})}/><button className="primary" type="submit">{t('చెల్లింపును సేవ్ చేయి','Save payment')}</button></form></div>}{cropSrc && <div className="overlay" onClick={()=>setCropSrc('')}><div className="sheet cropSheet" onClick={e=>e.stopPropagation()}>
      <div className="sheetHead"><h3>{cropField==='logo'?t('లోగో Crop చేయండి','Crop logo'):t('సంతకం Crop చేయండి','Crop signature')}</h3><button type="button" onClick={()=>setCropSrc('')}>×</button></div>
      <div style={{position:'relative',height:300,width:'100%',background:'#101827',overflow:'hidden',borderRadius:14}}>
        <Cropper image={cropSrc} crop={cropPos} zoom={cropZoom} aspect={cropField==='logo'?1:3} onCropChange={setCropPos} zoomSpeed={0.15} zoomWithScroll={true} onZoomChange={setCropZoom} onCropComplete={(_,pixels)=>setCropPixels(pixels)} objectFit="contain" showGrid />
      </div>
      <label>Zoom</label><input className="field" type="range" min="1" max="4" step="0.05" value={cropZoom} onChange={e=>setCropZoom(Number(e.target.value))}/>
      <div className="sheetActions"><button type="button" onClick={()=>setCropSrc('')}>{t('రద్దు','Cancel')}</button><button type="button" className="primary" disabled={!cropPixels} onClick={async()=>{try{const image=await cropImageAtPixels(cropSrc,cropPixels);setForm(prev=>({...prev,[cropField]:image}));setCropSrc('');setCropPixels(null);}catch{setInvoiceStatus(t('Crop చేయలేకపోయాం','Could not crop image'));}}}>{t('HDలో సేవ్ చేయి','Save HD')}</button></div>
      <small>{t('మూల చిత్రంలోని పిక్సెల్ నాణ్యతతో PNGగా సేవ్ అవుతుంది.','Saved as PNG at the cropped source-pixel resolution.')}</small>
    </div></div>}
    {txForm&&<div className="overlay" onClick={()=>setTxForm(null)}><form className="sheet" onClick={e=>e.stopPropagation()} onSubmit={saveTx}><div className="sheetHead"><h3>{txForm.type==='given'?t('వ్యాపారానికి ఇచ్చినది','Given to business'):t('వ్యాపారం నుంచి వచ్చినది','Received from business')}</h3><button type="button" onClick={()=>setTxForm(null)}>×</button></div><label>{t('మొత్తం','Amount')}</label><input className="field amount" type="number" min="0.01" step="0.01" required value={txForm.amount} onChange={e=>setTxForm({...txForm,amount:e.target.value})}/><label>{t('వివరాలు','Details')}</label><input className="field" value={txForm.note} onChange={e=>setTxForm({...txForm,note:e.target.value})}/><button className="primary" type="submit">{t('సేవ్ చేయి','Save transaction')}</button></form></div>}
  </div>;
}
