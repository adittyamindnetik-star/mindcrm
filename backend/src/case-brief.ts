import {NotFoundException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,parse,uuid} from './db';

// Deterministic hearing brief generator (see CASE_BRIEF.md).
//
// This is the honest answer to "AI brief" features: NO model, NO invented
// facts, NO legal analysis. buildCaseBrief() is a pure function that
// rearranges chamber records (board view, case row, diary, orders,
// checklist, document register, audit activity, billing rollup) into a
// hearing-ready markdown brief in English or Bangla. The issues section
// is an explicit placeholder for the advocate to complete. Every brief
// is labelled: generated from chamber records, verify before court.
//
// Permissions mirror legal.ts/chamber.ts: legal:read to generate,
// legal:fees additionally gates every fee figure. Without legal:fees the
// fee section is a redaction note, billing is never queried, fee columns
// are not selected, and fee-related audit actions are filtered out.
// Routes are NOT registered here; see CASE_BRIEF.md for the snippet.

export type BriefLang='en'|'bn';

export interface BriefBoard{
  case_id:string;court_system?:string|null;case_type:string;case_no:string;
  case_year:number|string;party_a?:string|null;party_b?:string|null;
  appear_for?:string|null;district?:string|null;court_name?:string|null;
  status?:string|null;next_date?:unknown;next_purpose?:string|null;
  next_action?:string|null;next_action_due?:unknown;
  client_id?:string|null;client_name?:string|null;handler_name?:string|null;
  file_no?:string|null;file_place?:string|null;file_status?:string|null;
  currency?:string|null;fee_agreed?:unknown;fee_received?:unknown;
  fee_due?:unknown;docs_missing?:number|null;docs_total?:number|null;
  next_order_expiry?:unknown;
}
export interface BriefCaseDetail{
  section_law?:string|null;filing_date?:unknown;
  opposite_advocate?:string|null;instructing_advocate?:string|null;
  notes?:string|null;disposed_on?:unknown;dispose_reason?:string|null;
}
export interface BriefDiaryEntry{
  entry_date?:unknown;entry_time?:string|null;source?:string|null;
  purpose?:string|null;court_name?:string|null;notes?:string|null;
  completed?:boolean|null;
}
export interface BriefOrder{
  order_type?:string|null;granted_on?:unknown;expires_on?:unknown;
  runs_till_next_date?:boolean|null;status?:string|null;notes?:string|null;
}
export interface BriefChecklistItem{
  label?:string|null;required?:boolean|null;status?:string|null;
  notes?:string|null;sort_order?:number|null;
}
export interface BriefDocument{
  title?:string|null;doc_type?:string|null;doc_date?:unknown;
  paper_location?:string|null;is_private?:boolean|null;
}
export interface BriefActivity{
  action?:string|null;entity_type?:string|null;created_at?:unknown;
  actor_name?:string|null;
}
export interface BriefBilling{
  quoted_total?:unknown;invoiced_total?:unknown;paid_total?:unknown;
  outstanding_total?:unknown;quotation_count?:number|null;
  invoice_count?:number|null;
}
export interface CaseBriefData{
  board:BriefBoard;detail?:BriefCaseDetail|null;
  diary?:BriefDiaryEntry[];orders?:BriefOrder[];
  checklist?:BriefChecklistItem[];documents?:BriefDocument[];
  activity?:BriefActivity[];billing?:BriefBilling|null;
  fees_visible?:boolean;chamber_name?:string|null;
  today?:unknown;generated_on?:unknown;
}
export interface CaseBriefOptions{
  lang?:BriefLang;today?:unknown;generated_on?:unknown;
}
export interface BriefSection{
  key:string;title:string;items:string[];markdown:string;
}

// ------------------------------------------------------------ pure helpers
// Everything below until caseBrief() is pure and deterministic: no clock,
// no randomness, no I/O. "today" is passed in, so the same records always
// produce byte-identical markdown (tests extract these via vm, house style).

export function escapeMarkdown(value:any){
  // User data (party names, notes, labels) must never break out of the
  // brief's structure or inject HTML/links when the markdown is rendered.
  let text=String(value===null||value===undefined?'':value)
    .replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim();
  text=text.replace(/\\/g,'\\\\')
    .replace(/([`*_[\]<>#|~])/g,'\\$1');
  if(/^[+\-=]/.test(text))text='\\'+text;
  return text;
}

export function briefIsoDate(value:any){
  // pg returns date columns as JS Date at local midnight; normalize to
  // YYYY-MM-DD (same approach as isoDate in legal-logic.ts). Strings that
  // already start with an ISO date keep that date part.
  if(value===null||value===undefined||value==='')return null;
  if(value instanceof Date||typeof value.getFullYear==='function'){
    if(Number.isNaN(value.getTime()))return null;
    const pad=(n:number)=>String(n).padStart(2,'0');
    return value.getFullYear()+'-'+pad(value.getMonth()+1)+'-'+pad(value.getDate());
  }
  const text=String(value).trim();
  const match=/^(\d{4}-\d{2}-\d{2})/.exec(text);
  return match?match[1]:null;
}

export function briefDateTime(value:any){
  if(value===null||value===undefined||value==='')return null;
  if(value instanceof Date||typeof value.toISOString==='function'
    &&typeof value.getFullYear==='function'){
    if(Number.isNaN(value.getTime()))return null;
    return value.toISOString().slice(0,16).replace('T',' ');
  }
  const text=String(value).trim();
  const match=/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(text);
  if(match)return match[1]+' '+match[2];
  return briefIsoDate(text);
}

export function briefDaysBetween(from:any,to:any){
  const a=briefIsoDate(from),b=briefIsoDate(to);
  if(!a||!b)return null;
  const left=Math.round((Date.parse(b+'T00:00:00Z')
    -Date.parse(a+'T00:00:00Z'))/86400000);
  return Number.isNaN(left)?null:left;
}

export function briefMoney(value:any,currency:any){
  // Decimal strings at the edge (DB numeric); never float arithmetic.
  if(value===null||value===undefined||value==='')return null;
  const text=String(value).trim();
  const match=/^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  const amount=match
    ?match[1]+match[2]+'.'+(match[3]||'0').padEnd(2,'0')
    :text;
  const cur=currency?String(currency).trim():'';
  return cur?cur+' '+amount:amount;
}

export function briefStrings(lang:any){
  if(lang==='bn')return {
    title:'শুনানির ব্রিফ',
    disclaimer:'চেম্বারের নথি থেকে নিয়মভিত্তিকভাবে তৈরি — এটি এআই-তৈরি আইনি '
      +'বিশ্লেষণ নয়। আদালতে যাওয়ার আগে মামলার ফাইলের সঙ্গে প্রতিটি তথ্য যাচাই করুন।',
    generated:'তৈরি',chamber:'চেম্বার',nextHearing:'পরবর্তী শুনানি',
    notRecorded:'নথিভুক্ত নেই',noneRecorded:'কোনো নথি নেই',
    identity:'মামলার পরিচয়',
    clientHandler:'মক্কেল ও দায়িত্বপ্রাপ্ত ব্যক্তি',
    facts:'ঘটনা (শুধুমাত্র চেম্বারের নথি থেকে)',
    history:'মামলার কার্যক্রমের ইতিহাস',
    orders:'কার্যকর আদেশসমূহ',
    issues:'শুনানির বিষয়সমূহ — আইনজীবী পূরণ করবেন',
    documents:'কাগজপত্র: প্রস্তুত / অনুপস্থিত',
    fees:'ফি-এর অবস্থা',nextSteps:'পরবর্তী পদক্ষেপ',
    activity:'সাম্প্রতিক কার্যক্রম',
    court:'আদালত',courtSystem:'আদালতের ধরন',district:'জেলা',
    parties:'পক্ষসমূহ',appearFor:'যার পক্ষে হাজির',status:'অবস্থা',
    filingDate:'দায়েরের তারিখ',sectionLaw:'ধারা / আইন',
    client:'মক্কেল',handler:'দায়িত্বপ্রাপ্ত',file:'ফাইল',
    filePlace:'ফাইলের অবস্থান',fileStatus:'ফাইলের অবস্থা',
    oppositeAdvocate:'বিপক্ষের আইনজীবী',
    instructingAdvocate:'নির্দেশদাতা আইনজীবী',
    chamberNotes:'চেম্বারের নোট',disposed:'নিষ্পত্তি',
    factsNote:'চেম্বারের নথির বাইরে কোনো ঘটনা এখানে বলা হয়নি। '
      +'যা নথিভুক্ত নেই, তা অনুমান করা হয়নি।',
    historyNote:'ডায়েরি থেকে সাম্প্রতিক নথি ও আসন্ন তারিখ দেখানো হচ্ছে।',
    total:'মোট',
    upcoming:'আসন্ন',completed:'সম্পন্ন',todayLabel:'আজ',past:'অতীত',
    granted:'প্রদত্ত',expires:'মেয়াদ শেষ',
    runsTillNext:'পরবর্তী তারিখ পর্যন্ত কার্যকর',
    expired:'মেয়াদ শেষ হয়ে গেছে',expiresToday:'আজই মেয়াদ শেষ',
    daysLeft:'দিন বাকি',
    issuesNote:'এই অংশটি আইনজীবীর জন্য ফাঁকা রাখা হয়েছে — সিস্টেম কোনো '
      +'আইনি বিষয়, যুক্তি বা পরামর্শ তৈরি করে না।',
    issue1:'এই শুনানির বিষয় / চাওয়া প্রতিকার লিখুন',
    issue2:'বিপক্ষের সম্ভাব্য যুক্তি ও তার জবাব লিখুন',
    issue3:'নির্ভর করা আইন / নজির (সাইটেশন যাচাই করে) লিখুন',
    issue4:'আদালত জিজ্ঞেস করতে পারেন এমন প্রশ্নের উত্তর প্রস্তুত রাখুন',
    confirmPurpose:'নথিভুক্ত উদ্দেশ্য নিশ্চিত করুন',
    docsSummary:'চেকলিস্ট',ready:'প্রস্তুত',missing:'অনুপস্থিত',
    notApplicable:'প্রযোজ্য নয়',required:'আবশ্যক',optional:'ঐচ্ছিক',
    register:'কাগজপত্রের রেজিস্টার',privateDoc:'ব্যক্তিগত',
    paperLocation:'কাগজের অবস্থান',
    feeAgreed:'সম্মত ফি',feeReceived:'প্রাপ্ত ফি',feeDue:'বকেয়া ফি',
    quoted:'উদ্ধৃতি (কোটেশন)',invoiced:'ইনভয়েসকৃত',paid:'পরিশোধিত',
    outstanding:'অপরিশোধিত',quotations:'কোটেশন সংখ্যা',
    invoices:'ইনভয়েস সংখ্যা',
    feesRedacted:'ফি-এর তথ্য দেখানো হয়নি — এর জন্য legal:fees অনুমতি প্রয়োজন।',
    nextAction:'পরবর্তী করণীয়',due:'শেষ তারিখ',overdue:'মেয়াদ পেরিয়েছে',
    hearingOn:'শুনানি',collectDoc:'সংগ্রহ করুন',
    orderExpiring:'আদেশের মেয়াদ শেষ হচ্ছে',
    assignHandler:'দায়িত্বপ্রাপ্ত ব্যক্তি নির্ধারণ করুন',
    setNextDate:'পরবর্তী শুনানির তারিখ নির্ধারণ করুন',
    locateFile:'ফাইলটি খুঁজে বের করুন',followFee:'বকেয়া ফি অনুসরণ করুন',
    noNextSteps:'নথি অনুযায়ী কোনো বকেয়া পদক্ষেপ নেই।',
    disposedNoSteps:'মামলাটি নিষ্পত্তি হিসেবে নথিভুক্ত; শুনানির পদক্ষেপ নেই।',
    by:'দ্বারা',
  };
  return {
    title:'Hearing brief',
    disclaimer:'Generated deterministically from chamber records — not '
      +'AI-generated legal analysis. Verify every fact against the case '
      +'file before court.',
    generated:'Generated',chamber:'Chamber',nextHearing:'Next hearing',
    notRecorded:'Not recorded',noneRecorded:'None recorded',
    identity:'Case identity',
    clientHandler:'Client & handler',
    facts:'Facts (from chamber records only)',
    history:'Procedural history',
    orders:'Orders in force',
    issues:'Issues for hearing — advocate to complete',
    documents:'Documents ready / missing',
    fees:'Fee status',nextSteps:'Next steps',
    activity:'Recent activity',
    court:'Court',courtSystem:'Court system',district:'District',
    parties:'Parties',appearFor:'Appearing for',status:'Status',
    filingDate:'Filing date',sectionLaw:'Section / law',
    client:'Client',handler:'Handler',file:'File',
    filePlace:'File location',fileStatus:'File status',
    oppositeAdvocate:'Opposite advocate',
    instructingAdvocate:'Instructing advocate',
    chamberNotes:'Chamber notes',disposed:'Disposed',
    factsNote:'No facts beyond chamber records are stated here. '
      +'Anything not recorded has not been assumed.',
    historyNote:'Showing recent diary entries and upcoming dates.',
    total:'total',
    upcoming:'upcoming',completed:'completed',todayLabel:'today',past:'past',
    granted:'granted',expires:'expires',
    runsTillNext:'runs till next date',
    expired:'expired',expiresToday:'expires today',
    daysLeft:'day(s) left',
    issuesNote:'This section is a placeholder for the advocate — the '
      +'system does not generate legal issues, arguments or advice.',
    issue1:'State the issue(s) / relief sought at this hearing',
    issue2:'Note the opponent\'s likely argument and the reply',
    issue3:'List law / authority relied on (verify citations)',
    issue4:'Prepare answers to questions the court may ask',
    confirmPurpose:'Confirm the recorded purpose',
    docsSummary:'Checklist',ready:'Ready',missing:'Missing',
    notApplicable:'Not applicable',required:'required',optional:'optional',
    register:'Document register',privateDoc:'private',
    paperLocation:'paper location',
    feeAgreed:'Fee agreed',feeReceived:'Fee received',feeDue:'Fee due',
    quoted:'Quoted',invoiced:'Invoiced',paid:'Paid',
    outstanding:'Outstanding',quotations:'Quotations',invoices:'Invoices',
    feesRedacted:'Fee figures are not shown — they require the '
      +'legal:fees permission.',
    nextAction:'Next action',due:'due',overdue:'overdue',
    hearingOn:'Hearing',collectDoc:'Collect',
    orderExpiring:'Order expiring',
    assignHandler:'Assign a handler',
    setNextDate:'Set the next hearing date',
    locateFile:'Locate the paper file',followFee:'Follow up fee due',
    noNextSteps:'No outstanding steps in the records.',
    disposedNoSteps:'Case is recorded as disposed; no hearing steps.',
    by:'by',
  };
}

// ------------------------------------------------------------- pure brief
export function buildCaseBrief(data:CaseBriefData,opts?:CaseBriefOptions){
  const options=opts||{};
  const board=data&&data.board;
  if(!board)throw new Error('Case board record required');
  const lang=options.lang==='bn'?'bn':'en';
  const t=briefStrings(lang);
  const detail=data.detail||{};
  const diary=Array.isArray(data.diary)?data.diary.slice():[];
  const orders=Array.isArray(data.orders)?data.orders.slice():[];
  const checklist=Array.isArray(data.checklist)?data.checklist.slice():[];
  const documents=Array.isArray(data.documents)?data.documents.slice():[];
  const activity=Array.isArray(data.activity)?data.activity.slice():[];
  const feesVisible=data.fees_visible===true;
  const today=briefIsoDate(options.today||data.today);
  const generatedOn=briefIsoDate(options.generated_on||data.generated_on
    ||today);
  const caseRef=String(board.case_type)+' '+String(board.case_no)+'/'
    +String(board.case_year);
  const esc=escapeMarkdown;
  const present=(value:any)=>value!==null&&value!==undefined
    &&String(value).trim()!=='';
  const val=(value:any)=>present(value)?esc(value):t.notRecorded;
  const dateVal=(value:any)=>briefIsoDate(value)||t.notRecorded;
  const line=(label:string,value:string)=>'- **'+label+':** '+value;
  const sections=[] as BriefSection[];
  const addSection=(key:string,title:string,items:string[])=>{
    const body=items.length?items:['- '+t.noneRecorded];
    sections.push({key,title,items:body,
      markdown:'## '+title+'\n\n'+body.join('\n')});
  };
  const expiryNote=(expiresOn:any)=>{
    const left=today?briefDaysBetween(today,expiresOn):null;
    if(left===null)return '';
    if(left<0)return ' ('+t.expired+')';
    if(left===0)return ' ('+t.expiresToday+')';
    return ' ('+left+' '+t.daysLeft+')';
  };

  // Header + case identity.
  const identity=[];
  if(generatedOn)identity.push(line(t.generated,generatedOn));
  if(present(data.chamber_name))
    identity.push(line(t.chamber,esc(data.chamber_name)));
  identity.push(line(t.parties,val(board.party_a)
    +(present(board.party_b)?' vs '+esc(board.party_b):'')));
  identity.push(line(t.court,val(board.court_name)
    +(present(board.district)?', '+esc(board.district):'')));
  if(present(board.court_system))
    identity.push(line(t.courtSystem,esc(board.court_system)));
  if(present(board.appear_for))
    identity.push(line(t.appearFor,esc(board.appear_for)));
  identity.push(line(t.status,val(board.status)));
  identity.push(line(t.nextHearing,board.next_date
    ?dateVal(board.next_date)+(present(board.next_purpose)
      ?' — '+esc(board.next_purpose):'')
    :t.notRecorded));
  addSection('header',t.identity,identity);

  // Client & handler (incl. physical file, for handover).
  const clientHandler=[
    line(t.client,val(board.client_name)),
    line(t.handler,val(board.handler_name)),
  ];
  if(present(board.file_no))
    clientHandler.push(line(t.file,esc(board.file_no)));
  if(present(board.file_place))
    clientHandler.push(line(t.filePlace,esc(board.file_place)));
  if(present(board.file_status))
    clientHandler.push(line(t.fileStatus,esc(board.file_status)));
  addSection('client_handler',t.clientHandler,clientHandler);

  // Facts: recorded fields only. Missing fields are omitted or marked
  // not recorded — never filled in.
  const facts=[];
  if(present(detail.section_law))
    facts.push(line(t.sectionLaw,esc(detail.section_law)));
  if(detail.filing_date)
    facts.push(line(t.filingDate,dateVal(detail.filing_date)));
  if(present(detail.opposite_advocate))
    facts.push(line(t.oppositeAdvocate,esc(detail.opposite_advocate)));
  if(present(detail.instructing_advocate))
    facts.push(line(t.instructingAdvocate,esc(detail.instructing_advocate)));
  if(board.status==='disposed'||detail.disposed_on)
    facts.push(line(t.disposed,dateVal(detail.disposed_on)
      +(present(detail.dispose_reason)
        ?' — '+esc(detail.dispose_reason):'')));
  if(present(detail.notes))
    facts.push(line(t.chamberNotes,esc(detail.notes)));
  facts.push('- _'+t.factsNote+'_');
  addSection('facts',t.facts,facts);

  // Procedural history from the diary, oldest first.
  diary.sort((a:any,b:any)=>String(briefIsoDate(a.entry_date)||'')
    .localeCompare(String(briefIsoDate(b.entry_date)||''))
    ||String(a.entry_time||'').localeCompare(String(b.entry_time||'')));
  const history=['- _'+t.historyNote+'_'];
  if(!diary.length)history.push('- '+t.noneRecorded);
  for(const entry of diary){
    const entryDate=briefIsoDate(entry.entry_date);
    const when=entryDate?entryDate+(present(entry.entry_time)
      ?' '+esc(String(entry.entry_time).slice(0,5)):''):t.notRecorded;
    const left=today&&entryDate?briefDaysBetween(today,entryDate):null;
    const mark=entry.completed?t.completed
      :left===null?'':left>0?t.upcoming:left===0?t.todayLabel:t.past;
    history.push('- '+when+' — '+val(entry.purpose)
      +(present(entry.court_name)?' ('+esc(entry.court_name)+')':'')
      +(mark?' ['+mark+']':'')
      +(present(entry.notes)?' — '+esc(entry.notes):''));
  }
  addSection('history',t.history,history);

  // Orders in force (active only), soonest expiry first.
  const activeOrders=orders.filter((o:any)=>!o.status||o.status==='active');
  activeOrders.sort((a:any,b:any)=>String(briefIsoDate(a.expires_on)||'9999')
    .localeCompare(String(briefIsoDate(b.expires_on)||'9999')));
  const orderItems=[];
  for(const order of activeOrders){
    orderItems.push('- **'+val(order.order_type)+'** — '
      +t.granted+' '+dateVal(order.granted_on)+', '
      +t.expires+' '+dateVal(order.expires_on)
      +expiryNote(order.expires_on)
      +(order.runs_till_next_date?' ('+t.runsTillNext+')':'')
      +(present(order.notes)?' — '+esc(order.notes):''));
  }
  addSection('orders',t.orders,orderItems);

  // Issues: placeholder prompts only, by design.
  const issues=['- _'+t.issuesNote+'_',
    '- [ ] '+t.issue1,'- [ ] '+t.issue2,
    '- [ ] '+t.issue3,'- [ ] '+t.issue4];
  if(present(board.next_purpose))
    issues.push('- [ ] '+t.confirmPurpose+': '+esc(board.next_purpose));
  addSection('issues',t.issues,issues);

  // Documents ready / missing (checklist) + register.
  const missing=checklist.filter((i:any)=>i.status==='missing');
  const ready=checklist.filter((i:any)=>i.status==='received');
  const notApplicable=checklist.filter((i:any)=>i.status==='na');
  const missingRequired=missing.filter((i:any)=>i.required!==false);
  const docItems=[line(t.docsSummary,
    ready.length+' '+t.ready.toLowerCase()+', '
    +missingRequired.length+' '+t.missing.toLowerCase()+' ('
    +t.required+'), '+checklist.length+' '+t.total+')')];
  const docLine=(item:any)=>'  - '+val(item.label)
    +' ('+(item.required===false?t.optional:t.required)+')'
    +(present(item.notes)?' — '+esc(item.notes):'');
  if(missing.length){
    docItems.push('- **'+t.missing+':**');
    for(const item of missing)docItems.push(docLine(item));
  }
  if(ready.length){
    docItems.push('- **'+t.ready+':**');
    for(const item of ready)docItems.push(docLine(item));
  }
  if(notApplicable.length){
    docItems.push('- **'+t.notApplicable+':**');
    for(const item of notApplicable)docItems.push(docLine(item));
  }
  if(documents.length){
    docItems.push('- **'+t.register+':**');
    for(const doc of documents){
      docItems.push('  - '+val(doc.title)
        +(present(doc.doc_type)?' ('+esc(doc.doc_type)+')':'')
        +(doc.doc_date?' — '+dateVal(doc.doc_date):'')
        +(present(doc.paper_location)
          ?' — '+t.paperLocation+': '+esc(doc.paper_location):'')
        +(doc.is_private?' ['+t.privateDoc+']':''));
    }
  }
  addSection('documents',t.documents,docItems);

  // Fee status: gated. When not visible, no fee figure from the input
  // may reach the output, even if the caller passed one.
  const feeItems=[];
  let feeSummary=null;
  if(feesVisible){
    const currency=board.currency||'BDT';
    if(board.fee_agreed!==null&&board.fee_agreed!==undefined)
      feeItems.push(line(t.feeAgreed,
        esc(briefMoney(board.fee_agreed,currency))));
    if(board.fee_received!==null&&board.fee_received!==undefined)
      feeItems.push(line(t.feeReceived,
        esc(briefMoney(board.fee_received,currency))));
    if(board.fee_due!==null&&board.fee_due!==undefined)
      feeItems.push(line(t.feeDue,esc(briefMoney(board.fee_due,currency))));
    const billing=data.billing;
    if(billing){
      if(billing.quoted_total!==null&&billing.quoted_total!==undefined)
        feeItems.push(line(t.quoted,
          esc(briefMoney(billing.quoted_total,currency))));
      if(billing.invoiced_total!==null&&billing.invoiced_total!==undefined)
        feeItems.push(line(t.invoiced,
          esc(briefMoney(billing.invoiced_total,currency))));
      if(billing.paid_total!==null&&billing.paid_total!==undefined)
        feeItems.push(line(t.paid,
          esc(briefMoney(billing.paid_total,currency))));
      if(billing.outstanding_total!==null
        &&billing.outstanding_total!==undefined)
        feeItems.push(line(t.outstanding,
          esc(briefMoney(billing.outstanding_total,currency))));
      if(billing.quotation_count!==null
        &&billing.quotation_count!==undefined)
        feeItems.push(line(t.quotations,String(billing.quotation_count)));
      if(billing.invoice_count!==null&&billing.invoice_count!==undefined)
        feeItems.push(line(t.invoices,String(billing.invoice_count)));
    }
    feeSummary={
      currency:String(currency),
      fee_agreed:briefMoney(board.fee_agreed,null),
      fee_received:briefMoney(board.fee_received,null),
      fee_due:briefMoney(board.fee_due,null),
      billing:billing?{
        quoted_total:briefMoney(billing.quoted_total,null),
        invoiced_total:briefMoney(billing.invoiced_total,null),
        paid_total:briefMoney(billing.paid_total,null),
        outstanding_total:briefMoney(billing.outstanding_total,null),
        quotation_count:billing.quotation_count??null,
        invoice_count:billing.invoice_count??null,
      }:null,
    };
  }else{
    feeItems.push('- _'+t.feesRedacted+'_');
  }
  addSection('fees',t.fees,feeItems);

  // Next steps: derived only from recorded signals, urgency order.
  const steps=[];
  if(board.status==='disposed'){
    steps.push('- '+t.disposedNoSteps);
  }else{
    if(present(board.next_action)){
      const due=briefIsoDate(board.next_action_due);
      const left=today&&due?briefDaysBetween(today,due):null;
      steps.push('- **'+t.nextAction+':** '+esc(board.next_action)
        +(due?' ('+t.due+' '+due
          +(left!==null&&left<0?', '+t.overdue:'')+')':''));
    }
    if(board.next_date){
      const left=today?briefDaysBetween(today,board.next_date):null;
      steps.push('- **'+t.hearingOn+':** '+dateVal(board.next_date)
        +(present(board.next_purpose)
          ?' — '+esc(board.next_purpose):'')
        +(left!==null&&left<0?' ('+t.overdue+')':''));
    }else{
      steps.push('- '+t.setNextDate);
    }
    for(const order of activeOrders){
      const left=today?briefDaysBetween(today,order.expires_on):null;
      if(left!==null&&left<=14)
        steps.push('- **'+t.orderExpiring+':** '+val(order.order_type)
          +' — '+t.expires+' '+dateVal(order.expires_on)
          +expiryNote(order.expires_on));
    }
    for(const item of missingRequired)
      steps.push('- '+t.collectDoc+': '+val(item.label));
    if(!present(board.handler_name))
      steps.push('- '+t.assignHandler);
    if(board.file_status==='missing')
      steps.push('- '+t.locateFile
        +(present(board.file_no)?' ('+esc(board.file_no)+')':''));
    if(feesVisible&&board.fee_due!==null&&board.fee_due!==undefined
      &&String(board.fee_due)!=='0'&&String(board.fee_due)!=='0.00')
      steps.push('- '+t.followFee+': '
        +esc(briefMoney(board.fee_due,board.currency||'BDT')));
    if(!steps.length)steps.push('- '+t.noNextSteps);
  }
  addSection('next_steps',t.nextSteps,steps);

  // Recent activity: action/actor/date only. after_data is never dumped
  // (it can contain fee amounts and notes); fee-related actions are
  // hidden entirely when fees are not visible.
  const feeAction=/^legal\.(retainer|payment|invoice|quotation)\./;
  const visibleActivity=activity.filter((a:any)=>feesVisible
    ||!feeAction.test(String(a.action||'')));
  visibleActivity.sort((a:any,b:any)=>String(briefDateTime(b.created_at)||'')
    .localeCompare(String(briefDateTime(a.created_at)||'')));
  const activityItems=[];
  for(const item of visibleActivity){
    activityItems.push('- '+(briefDateTime(item.created_at)
      ||t.notRecorded)+' — '+val(item.action)
      +(present(item.entity_type)?' ('+esc(item.entity_type)+')':'')
      +(present(item.actor_name)
        ?' '+t.by+' '+esc(item.actor_name):''));
  }
  addSection('activity',t.activity,activityItems);

  const markdown='# '+t.title+' — '+esc(caseRef)+'\n\n'
    +'> '+t.disclaimer+'\n\n'
    +sections.map((s:any)=>s.markdown).join('\n\n')+'\n';
  return {
    case_id:board.case_id,case_ref:caseRef,lang,
    generated_on:generatedOn,today,
    status:board.status||null,
    next_date:briefIsoDate(board.next_date),
    next_purpose:board.next_purpose||null,
    client_name:board.client_name||null,
    handler_name:board.handler_name||null,
    fees_visible:feesVisible,fee_summary:feeSummary,
    counts:{
      diary_entries:diary.length,orders_active:activeOrders.length,
      docs_missing_required:missingRequired.length,
      docs_ready:ready.length,documents_registered:documents.length,
      activity_shown:visibleActivity.length,
    },
    disclaimer:t.disclaimer,
    sections,markdown,
  };
}

// ------------------------------------------------------------ DB entrypoint
async function canFees(c:Context){
  try{await allow(c,'legal:fees');return true;}catch{return false;}
}
const briefQuery=z.object({
  lang:z.enum(['en','bn']).default('en'),
});

// GET legal/cases/:id/brief?lang=en|bn (register in main.ts; see
// CASE_BRIEF.md). Read-only: generates nothing persistent, audits nothing.
export async function caseBrief(c:Context,caseId:string,
  query:Record<string,unknown>={}){
  await allow(c,'legal:read');
  const id=parse(uuid,caseId);
  const {lang}=parse(briefQuery,query||{});
  const fees=await canFees(c);
  const tenant=(await c.db.query(`SELECT (now() AT TIME ZONE timezone)::date::text today,
      legal_name chamber_name FROM mindcrm.tenants WHERE id=$1`,
    [c.tenant])).rows[0];
  const today=tenant.today as string;
  // Fee columns are selected only for legal:fees callers, so a fee-blind
  // brief never even holds the figures in memory.
  const feeCols=fees?',fee_agreed,fee_received,fee_due':'';
  const board=(await c.db.query(`SELECT case_id,court_system,case_type,
      case_no,case_year,party_a,party_b,appear_for,district,court_name,
      status,next_date,next_purpose,next_action,next_action_due,client_id,
      client_name,handler_name,file_no,file_place,file_status,currency,
      docs_missing,docs_total,next_order_expiry${feeCols}
    FROM mindcrm.legal_case_board WHERE tenant_id=$1 AND case_id=$2`,
    [c.tenant,id])).rows[0];
  if(!board)throw new NotFoundException('Case not found');
  const detail=(await c.db.query(`SELECT section_law,filing_date,
      opposite_advocate,instructing_advocate,notes,disposed_on,dispose_reason
    FROM mindcrm.legal_cases WHERE tenant_id=$1 AND id=$2`,
    [c.tenant,id])).rows[0]||null;
  // Recent diary (last 20 before today) + upcoming (next 10).
  const diary=(await c.db.query(`
    (SELECT entry_date,entry_time::text entry_time,source,purpose,
        court_name,notes,completed
      FROM mindcrm.legal_diary_entries
      WHERE tenant_id=$1 AND case_id=$2 AND entry_date<$3::date
      ORDER BY entry_date DESC,entry_time DESC NULLS LAST LIMIT 20)
    UNION ALL
    (SELECT entry_date,entry_time::text entry_time,source,purpose,
        court_name,notes,completed
      FROM mindcrm.legal_diary_entries
      WHERE tenant_id=$1 AND case_id=$2 AND entry_date>=$3::date
      ORDER BY entry_date ASC,entry_time ASC NULLS LAST LIMIT 10)`,
    [c.tenant,id,today])).rows;
  const orders=(await c.db.query(`SELECT order_type,granted_on,expires_on,
      runs_till_next_date,status,notes
    FROM mindcrm.legal_orders
    WHERE tenant_id=$1 AND case_id=$2 AND status='active'
    ORDER BY expires_on,created_at LIMIT 50`,[c.tenant,id])).rows;
  const checklist=(await c.db.query(`SELECT label,required,status,notes,
      sort_order FROM mindcrm.legal_document_checklist
    WHERE tenant_id=$1 AND case_id=$2
    ORDER BY sort_order,label LIMIT 200`,[c.tenant,id])).rows;
  const documents=(await c.db.query(`SELECT title,doc_type,doc_date,
      paper_location,is_private FROM mindcrm.legal_documents
    WHERE tenant_id=$1 AND case_id=$2
    ORDER BY doc_date NULLS LAST,created_at LIMIT 100`,
    [c.tenant,id])).rows;
  // Recent activity for this case. after_data is deliberately NOT
  // selected (fee amounts/notes live there); fee-related actions are
  // excluded for fee-blind callers (pure layer filters again).
  const feeFilter=fees?'':`AND a.action NOT LIKE 'legal.retainer.%'
      AND a.action NOT LIKE 'legal.payment.%'
      AND a.action NOT LIKE 'legal.invoice.%'
      AND a.action NOT LIKE 'legal.quotation.%'`;
  const activity=(await c.db.query(`SELECT a.action,a.entity_type,
      to_char(a.created_at AT TIME ZONE t.timezone,'YYYY-MM-DD HH24:MI')
        created_at,m.display_name actor_name
    FROM mindcrm.audit_events a
    JOIN mindcrm.tenants t ON t.id=a.tenant_id
    LEFT JOIN mindcrm.members m ON (m.tenant_id,m.id)=(a.tenant_id,a.actor_id)
    WHERE a.tenant_id=$1
      AND (a.entity_id=$2 OR a.after_data->>'case_id'=$2::text)
      ${feeFilter}
    ORDER BY a.created_at DESC LIMIT 15`,[c.tenant,id])).rows;
  // Billing summary from the 035 rollup view (legal_case_documents +
  // documents + invoice_balances) — legal:fees only, never queried else.
  const billing=fees?(await c.db.query(`SELECT quoted_total,invoiced_total,
      paid_total,outstanding_total,quotation_count,invoice_count
    FROM mindcrm.legal_case_billing WHERE tenant_id=$1 AND case_id=$2`,
    [c.tenant,id])).rows[0]||null:null;
  return buildCaseBrief({
    board,detail,diary,orders,checklist,documents,activity,billing,
    fees_visible:fees,chamber_name:tenant.chamber_name,
    today,generated_on:today,
  },{lang,today,generated_on:today});
}
