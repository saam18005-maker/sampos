import { useEffect, useMemo, useRef, useState } from "react";
import { LayoutDashboard, Users, ClipboardList, Store, ShoppingCart, Receipt, Package, Wallet, ChartNoAxesCombined, CalendarCheck, ShieldCheck, Bell, Search, Plus, LogOut, Menu, X, Sun, Moon, Trash2, Printer, Download, TrendingUp, Banknote, Boxes, CircleAlert } from "lucide-react";
import { Area, AreaChart, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

type Row = { id:number; [key:string]: any };
type AccessRole = "admin"|"salesman"|"orderBooker"|"pendingBills";
type ReportPeriod = "This Month"|"Today"|"Yesterday"|"Last 7 Days"|"This Week"|"Last Week"|"Last Month"|"This Year"|"Custom";
const accessPins:Record<AccessRole,string>={admin:"1111",salesman:"2222",orderBooker:"3333",pendingBills:"4444"};
const sections = [
  ["Dashboard", LayoutDashboard], ["Salesmen", Users], ["Order Bookers", ClipboardList], ["Customers / Shops", Store],
  ["Sales & Orders", ShoppingCart], ["Old Bills & Payments", Receipt], ["Pending Bills", Receipt], ["Pending Approval Requests", ClipboardList], ["Products & Inventory", Package],
  ["Expenses", Wallet], ["Analytics & Reports", ChartNoAxesCombined], ["Daily Closing", CalendarCheck], ["Users & Permissions", ShieldCheck]
] as const;
const salesmanSections = [["Shop Orders", ShoppingCart], ["Sales & Orders", ShoppingCart], ["Customers / Shops", Store]] as const;
const orderBookerSections = [["Shop Orders", ShoppingCart], ["Customers / Shops", Store]] as const;
const pendingBillsSections = [["Pending Bills", Receipt], ["Old Bills & Payments", Receipt]] as const;
const seed: Record<string, Row[]> = {
  Salesmen:[{id:1,name:"Ali Raza",phone:"03001234567",area:"Jhelum City",target:500000},{id:2,name:"Usman Ahmed",phone:"03009876543",area:"Dina",target:400000}],
  "Order Bookers":[{id:1,name:"Hamza Khan",phone:"03001112223",area:"Jhelum City"},{id:2,name:"Bilal Ahmad",phone:"03004445556",area:"Sarai Alamgir"}],
  "Customers / Shops":[{id:1,name:"Ahmed Store",shop:"Ahmed General Store",phone:"03005556677",area:"Jhelum City",opening:12000},{id:2,name:"Madina Store",shop:"Madina Karyana",phone:"03006667788",area:"Dina",opening:0}],
  "Products & Inventory":[{id:1,name:"Lays Masala 50g",sku:"LY-M50",category:"Masala",price:120,cost:95,stock:240},{id:2,name:"Lays Classic 50g",sku:"LY-C50",category:"Classic",price:120,cost:94,stock:180},{id:3,name:"Lays French Cheese 30g",sku:"LY-FC30",category:"French Cheese",price:70,cost:55,stock:90}],
  "Sales & Orders":[{id:1,bill:"INV-0001",customer:"Ahmed Store",date:new Date().toISOString().slice(0,10),total:12000,paid:5000,status:"Partially Paid"},{id:2,bill:"INV-0002",customer:"Madina Store",date:new Date().toISOString().slice(0,10),total:8500,paid:8500,status:"Paid"}],
  "Old Bills & Payments":[{id:1,bill:"INV-0001",customer:"Ahmed Store",date:new Date().toISOString().slice(0,10),total:12000,paid:5000,due:"2026-12-05"}],
  "Pending Approval Requests":[],
  Expenses:[{id:1,title:"Fuel",category:"Transport",amount:2500,date:new Date().toISOString().slice(0,10),method:"Cash"}],
  "Daily Closing":[]
};
const money = (n:number) => "Rs. " + (n||0).toLocaleString("en-PK");
const normalizeShopName=(value:unknown)=>String(value??"").trim().toLocaleLowerCase();
type StoredPicture={key:string;blob:Blob;name:string;type:string;updatedAt:string};
const pictureDatabaseName="lays-erp-pictures";
function openPictureDatabase():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  if(typeof indexedDB==="undefined"){reject(new Error("Picture storage is not available in this browser"));return}
  const request=indexedDB.open(pictureDatabaseName,1);
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains("pictures"))request.result.createObjectStore("pictures",{keyPath:"key"})};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error||new Error("Unable to open picture storage"));
  request.onblocked=()=>reject(new Error("Picture storage is blocked by another page"));
 });
}
async function getStoredPicture(key:string):Promise<StoredPicture|null>{
 const database=await openPictureDatabase();
 return new Promise((resolve,reject)=>{
  const transaction=database.transaction("pictures","readonly");
  const request=transaction.objectStore("pictures").get(key);
  let result:StoredPicture|null=null;
  request.onsuccess=()=>{result=request.result||null};
  transaction.oncomplete=()=>{database.close();resolve(result)};
  transaction.onerror=()=>{database.close();reject(transaction.error||new Error("Unable to read the picture"))};
  transaction.onabort=()=>{database.close();reject(transaction.error||new Error("Picture read was interrupted"))};
 });
}
async function saveStoredPicture(picture:StoredPicture):Promise<void>{
 const database=await openPictureDatabase();
 return new Promise((resolve,reject)=>{
  const transaction=database.transaction("pictures","readwrite");
  transaction.objectStore("pictures").put(picture);
  transaction.oncomplete=()=>{database.close();resolve()};
  transaction.onerror=()=>{database.close();reject(transaction.error||new Error("Unable to save the picture"))};
  transaction.onabort=()=>{database.close();reject(transaction.error||new Error("Picture upload was interrupted"))};
 });
}
function getRecordPictureKey(namespace:string,row:Row){return row.bill?`bill:${row.bill}`:`${namespace}:${row.id}`}
function ProductArtwork({kind}:{kind:"chips"|"bread"|"croissant"}){
 if(kind==="chips")return <svg className="product-art product-art-chips" viewBox="0 0 160 130" aria-hidden="true">
  <path d="M45 10 Q80 16 115 10 L123 112 Q80 124 37 112Z" fill="#d7192d"/>
  <path d="M45 10 Q80 16 115 10 L117 25 Q80 32 43 25Z" fill="#ffcc32"/>
  <path d="M38 105 Q80 116 122 105 L123 112 Q80 125 37 112Z" fill="#ffcc32"/>
  <ellipse cx="80" cy="65" rx="32" ry="25" fill="#fffdf5"/>
  <text x="80" y="69" textAnchor="middle" fill="#d7192d" fontSize="18" fontWeight="800" fontFamily="Arial, sans-serif">Lay&apos;s</text>
  <path d="M70 88q10-9 20 0-5 9-10 10-6-2-10-10Z" fill="#ffcf4a"/>
  <path d="M79 88q4-6 7 0" fill="none" stroke="#f2a900" strokeWidth="2"/>
 </svg>;
 if(kind==="bread")return <svg className="product-art product-art-bread" viewBox="0 0 160 130" aria-hidden="true">
  <path d="M30 66Q30 34 57 31q9-22 28-8 22-13 30 10 18 7 15 34l-7 39H38Z" fill="#e9a23b"/>
  <path d="M39 67q-1-24 19-28 11-17 25-3 19-12 26 9 14 5 12 23l-5 29H43Z" fill="#f8cc79"/>
  <path d="M59 49q6-10 14-7M83 42q8-8 15 0M102 53q8-5 13 3" fill="none" stroke="#d88a2c" strokeWidth="5" strokeLinecap="round"/>
  <path d="M36 94h91l-4 12H40Z" fill="#d98f39" opacity=".8"/>
 </svg>;
 return <svg className="product-art product-art-croissant" viewBox="0 0 160 130" aria-hidden="true">
  <path d="M24 89Q34 43 66 40q13-20 29 1 32-1 41 48-17-10-30-2-13 8-24 0-15-8-28 1-15 10-30 1Z" fill="#d9862f"/>
  <path d="M35 83q7-29 28-34 12-15 22 1 23-5 35 33-14-6-23 0-13 9-23 1-14-10-25-1-7 5-14 0Z" fill="#f2b756"/>
  <path d="M63 53q-5 11-2 23M86 50q-5 12 0 28M108 57q-2 10 5 20" fill="none" stroke="#d88a2c" strokeWidth="4" strokeLinecap="round"/>
 </svg>;
}
function getReportBounds(period:ReportPeriod){
 const today=new Date(`${new Date().toISOString().slice(0,10)}T00:00:00Z`);
 const start=new Date(today),end=new Date(today);
 if(period==="Yesterday"){start.setUTCDate(start.getUTCDate()-1);end.setTime(start.getTime())}
 if(period==="Last 7 Days")start.setUTCDate(start.getUTCDate()-6);
 if(period==="This Week")start.setUTCDate(start.getUTCDate()-((start.getUTCDay()+6)%7));
 if(period==="Last Week"){
   const daysSinceMonday=(start.getUTCDay()+6)%7;
   start.setUTCDate(start.getUTCDate()-daysSinceMonday-7);
   end.setUTCDate(end.getUTCDate()-daysSinceMonday-1);
 }
 if(period==="This Month")start.setUTCDate(1);
 if(period==="Last Month"){
   start.setTime(Date.UTC(today.getUTCFullYear(),today.getUTCMonth()-1,1));
   end.setTime(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),0));
 }
 if(period==="This Year")start.setTime(Date.UTC(today.getUTCFullYear(),0,1));
 return {start:start.toISOString().slice(0,10),end:end.toISOString().slice(0,10)};
}
function App(){
 const [active,setActive]=useState("Dashboard"), [collapsed,setCollapsed]=useState(()=>window.matchMedia("(max-width: 620px)").matches), [dark,setDark]=useState(false), [search,setSearch]=useState(""), [modal,setModal]=useState(false), [toast,setToast]=useState("");
 const [access,setAccess]=useState<AccessRole|null>(null), [pendingAccess,setPendingAccess]=useState<AccessRole|null>(null), [pin,setPin]=useState(""), [loginError,setLoginError]=useState("");
 const [paymentBill,setPaymentBill]=useState<Row|null>(null), [paymentAmount,setPaymentAmount]=useState("");
 const [historyShop,setHistoryShop]=useState<{name:string;aliases:string[]}|null>(null);
 const [salesRange,setSalesRange]=useState(7);
 const [reportPeriod,setReportPeriod]=useState<ReportPeriod>("This Month");
 const [reportStart,setReportStart]=useState(()=>getReportBounds("This Month").start);
 const [reportEnd,setReportEnd]=useState(()=>getReportBounds("This Month").end);
 const [appliedReportRange,setAppliedReportRange]=useState(()=>getReportBounds("This Month"));
 const [data,setData]=useState<Record<string,Row[]>>(()=>{try{return JSON.parse(localStorage.getItem("lays-erp-data")||"null")||seed}catch{return seed}});
 const [form,setForm]=useState<Record<string,string>>({});
 useEffect(()=>{localStorage.setItem("lays-erp-data",JSON.stringify(data))},[data]);
 const sales=data["Sales & Orders"]||[], customers=data["Customers / Shops"]||[], products=data["Products & Inventory"]||[], expenses=data.Expenses||[];
 const shopHistory=useMemo(()=>{
   if(!historyShop)return null;
   const matches=(value:unknown)=>historyShop.aliases.includes(normalizeShopName(value));
   const orders=(data["Shop Orders"]||[]).filter(row=>matches(row.shop)).slice().sort((a,b)=>String(a.date||"").localeCompare(String(b.date||"")));
   const invoicesByKey=new Map<string,Row>();
   for(const [source,rows] of [["Sales & Orders",sales],["Old Bills & Payments",data["Old Bills & Payments"]||[]]] as [string,Row[]][]){
     for(const row of rows){
       if(!matches(row.customer))continue;
       const key=row.bill?`bill:${normalizeShopName(row.bill)}`:`${source}:${row.id}`;
       const previous=invoicesByKey.get(key);
       if(!previous){invoicesByKey.set(key,{...row,payments:Array.isArray(row.payments)?row.payments:[]});continue}
       const payments=new Map<string,Row>();
       for(const payment of [...(Array.isArray(previous.payments)?previous.payments:[]),...(Array.isArray(row.payments)?row.payments:[])]){
         payments.set(String(payment.id??`${payment.date}|${payment.amount}|${payment.type}`),payment);
       }
       const preferred=Number(row.paid||0)>Number(previous.paid||0)?row:previous;
       invoicesByKey.set(key,{...previous,...row,...preferred,paid:Math.max(Number(previous.paid||0),Number(row.paid||0)),payments:[...payments.values()]});
     }
   }
   const invoices=[...invoicesByKey.values()].sort((a,b)=>String(a.date||"").localeCompare(String(b.date||"")));
   const payments=invoices.flatMap(invoice=>(Array.isArray(invoice.payments)?invoice.payments:[]).map(payment=>({...payment,bill:invoice.bill||"—",customer:invoice.customer}))).sort((a,b)=>String(a.date||"").localeCompare(String(b.date||"")));
   const requests=(data["Pending Approval Requests"]||[]).filter(row=>matches(row.customer)).slice().sort((a,b)=>String(a.requestedAt||"").localeCompare(String(b.requestedAt||"")));
   return {orders,invoices,payments,requests,totalBilled:invoices.reduce((sum,row)=>sum+Number(row.total||0),0),totalPaid:invoices.reduce((sum,row)=>sum+Number(row.paid||0),0),pending:invoices.reduce((sum,row)=>sum+Math.max(0,Number(row.total||0)-Number(row.paid||0)),0)};
 },[data,historyShop,sales]);
 const oldBillsOutstanding=(data["Old Bills & Payments"]||[]).reduce((sum,r)=>sum+Math.max(0,Number(r.total)-Number(r.paid)),0);
 const outstanding=sales.reduce((sum,r)=>sum+Math.max(0,Number(r.total)-Number(r.paid)),0)+oldBillsOutstanding;
 const todaySales=sales.filter(r=>r.date===new Date().toISOString().slice(0,10)).reduce((s,r)=>s+Number(r.total),0);
 const todayInvoiceCount=sales.filter(r=>r.date===new Date().toISOString().slice(0,10)).length;
 const totalReceived=sales.reduce((s,r)=>s+Number(r.paid),0);
 const chartData=useMemo(()=>{
   const days=Array.from({length:salesRange},(_,index)=>{
     const date=new Date();
     date.setDate(date.getDate()-(salesRange-index-1));
     const key=date.toISOString().slice(0,10);
     return {key,date};
   });
   return days.map(({key,date})=>{
     const daySales=sales.filter(row=>row.date===key);
     return {day:salesRange===7?date.toLocaleDateString("en",{weekday:"short"}):date.toLocaleDateString("en",{month:"short",day:"numeric"}),sales:daySales.reduce((sum,row)=>sum+Number(row.total),0),orders:daySales.length};
   });
 },[sales,salesRange]);
 const periodSales=chartData.reduce((sum,day)=>sum+day.sales,0);
 const periodOrders=chartData.reduce((sum,day)=>sum+day.orders,0);
 const reportSales=useMemo(()=>sales.filter(row=>row.date>=appliedReportRange.start&&row.date<=appliedReportRange.end),[sales,appliedReportRange]);
 const reportExpenses=expenses.filter(row=>row.date>=appliedReportRange.start&&row.date<=appliedReportRange.end);
 const reportChartData=useMemo(()=>{
   const start=new Date(`${appliedReportRange.start}T00:00:00Z`);
   const end=new Date(`${appliedReportRange.end}T00:00:00Z`);
   const monthly=end.getTime()-start.getTime()>45*24*60*60*1000;
   const buckets:{key:string;label:string}[]=[];
   const cursor=monthly?new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth(),1)):new Date(start);
   while(cursor<=end){
     const key=monthly?cursor.toISOString().slice(0,7):cursor.toISOString().slice(0,10);
     const label=monthly?cursor.toLocaleDateString("en",{month:"short",year:"2-digit",timeZone:"UTC"}):cursor.toLocaleDateString("en",{month:"short",day:"numeric",timeZone:"UTC"});
     buckets.push({key,label});
     if(monthly)cursor.setUTCMonth(cursor.getUTCMonth()+1);else cursor.setUTCDate(cursor.getUTCDate()+1);
   }
   return buckets.map(bucket=>{
     const bucketSales=reportSales.filter(row=>monthly?row.date.startsWith(bucket.key):row.date===bucket.key);
     return {day:bucket.label,sales:bucketSales.reduce((sum,row)=>sum+Number(row.total),0),received:bucketSales.reduce((sum,row)=>sum+Number(row.paid),0)};
   });
 },[reportSales,appliedReportRange]);
 const reportTotalSales=reportSales.reduce((sum,row)=>sum+Number(row.total),0);
 const reportTotalReceived=reportSales.reduce((sum,row)=>sum+Number(row.paid),0);
 const reportOutstanding=reportSales.reduce((sum,row)=>sum+Math.max(0,Number(row.total)-Number(row.paid)),0);
 const reportTotalExpenses=reportExpenses.reduce((sum,row)=>sum+Number(row.amount),0);
 const navigation=access==="salesman"?salesmanSections:access==="orderBooker"?orderBookerSections:access==="pendingBills"?pendingBillsSections:sections;
 const filtered=useMemo(()=> {
   const rows=active==="Pending Bills"?(data["Old Bills & Payments"]||[]).filter(r=>Number(r.paid)<Number(r.total)):(data[active]||[]);
   return rows.filter(r=>Object.values(r).join(" ").toLowerCase().includes(search.toLowerCase()));
 },[data,active,search]);
 function notify(msg:string){setToast(msg);setTimeout(()=>setToast(""),2500)}
 function openShopHistory(value:string){
   const key=normalizeShopName(value);
   const customer=customers.find(row=>normalizeShopName(row.name)===key||normalizeShopName(row.shop)===key);
   const aliases=[value,customer?.name,customer?.shop].map(normalizeShopName).filter(Boolean);
   setHistoryShop({name:String(customer?.name||customer?.shop||value),aliases:[...new Set(aliases)]});
 }
 function signIn(){
   if(!pendingAccess)return;
   if(pin!==accessPins[pendingAccess]){setLoginError("Incorrect PIN. Please try again.");setPin("");return}
   setAccess(pendingAccess);setActive(pendingAccess==="admin"?"Dashboard":pendingAccess==="pendingBills"?"Pending Bills":"Shop Orders");setPendingAccess(null);setPin("");setLoginError("");
 }
 function changeReportPeriod(period:ReportPeriod){
   setReportPeriod(period);
   if(period!=="Custom"){const bounds=getReportBounds(period);setReportStart(bounds.start);setReportEnd(bounds.end)}
 }
 function applyReportFilters(){
   if(!reportStart||!reportEnd){notify("Choose both a start and end date");return}
   if(reportStart>reportEnd){notify("Start date must be on or before end date");return}
   setAppliedReportRange({start:reportStart,end:reportEnd});
   notify("Sales report updated");
 }
 function save(){
   const rows=data[active]||[]; const id=Math.max(0,...rows.map(r=>Number(r.id)||0))+1;
   if(active==="Shop Orders"){
     const quantity=Number(form.quantity);
     if(!form.shop||!form.product||!Number.isFinite(quantity)||quantity<1){notify("Select a shop and product, then enter a valid quantity");return}
     const row:Row={id,orderNo:`ORD-${String(Date.now()).slice(-6)}`,shop:form.shop,product:form.product,quantity,date:form.date||new Date().toISOString().slice(0,10),booker:form.booker||"",status:"Pending"};
     setData(p=>({...p,[active]:[row,...(p[active]||[])]}));
     setForm({});setModal(false);notify("Shop order saved");return;
   }
   if(active==="Sales & Orders"){
     const total=Number(form.total||0),paid=Number(form.paid||0);
     if(access==="salesman"&&paid>=total){notify("Salesmen cannot create a cleared bill; Admin approval is required");return}
     const bill=`INV-${String(Date.now()).slice(-7)}`;
     const row={id,bill,customer:form.customer||"Walk-in Customer",date:form.date||new Date().toISOString().slice(0,10),total,paid,status:paid>=total?"Paid":paid>0?"Partially Paid":"Unpaid"};
     setData(p=>({...p,[active]:[row,...(p[active]||[])],["Old Bills & Payments"]:paid<total?[{...row,due:form.due||""},...(p["Old Bills & Payments"]||[])]:p["Old Bills & Payments"]||[]})); 
   } else {
     const row:Row={id,...form};
     if(active==="Products & Inventory"){row.price=Number(form.price||0);row.cost=Number(form.cost||0);row.stock=Number(form.stock||0)}
     if(active==="Expenses")row.amount=Number(form.amount||0);
     setData(p=>({...p,[active]:[row,...(p[active]||[])]}));
   }
   setForm({});setModal(false);notify("Record saved successfully");
 }
 function remove(id:number){if(access!=="admin"){notify("Only Admin can remove records");return}if(!confirm("Remove this record? Financial records should be reversed rather than permanently deleted in a live system."))return;setData(p=>({...p,[active]:(p[active]||[]).filter(r=>r.id!==id)}));notify("Record removed from this demo")}
 function recordPayment(r:Row,amount:number,kind:"CLEAR"|"CREDIT"){
   const total=Number(r.total),currentPaid=Number(r.paid)||0,remaining=Math.max(0,total-currentPaid);
   if(!Number.isFinite(amount)||amount<=0){notify("Enter a payment amount greater than zero");return}
   if(amount>remaining){notify("Payment cannot exceed the remaining balance");return}
   if(access!=="admin"&&amount>=remaining){notify("Only Admin can clear a bill. Request Admin approval instead.");return}
   const paid=Math.min(total,currentPaid+amount),cleared=paid>=total;
   const payment={id:`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,amount,date:new Date().toISOString().slice(0,10),type:kind};
   const updateRows=(rows:Row[])=>rows.map(row=>{
     const matches=r.bill?row.bill===r.bill:row.id===r.id;
     if(!matches)return row;
     return {...row,paid,status:cleared?"CLEARED":"PARTIAL / CREDIT",payments:[...(Array.isArray(row.payments)?row.payments:[]),payment]};
   });
   setData(previous=>({
     ...previous,
     ["Old Bills & Payments"]:updateRows(previous["Old Bills & Payments"]||[]),
     ["Sales & Orders"]:updateRows(previous["Sales & Orders"]||[]),
     ["Pending Approval Requests"]:cleared?(previous["Pending Approval Requests"]||[]).map(request=>request.bill===r.bill&&request.status==="Pending"?{...request,status:"Approved",reviewedAt:new Date().toISOString(),reviewedBy:"Admin"}:request):previous["Pending Approval Requests"]||[]
   }));
   setPaymentBill(null);setPaymentAmount("");
   notify(cleared?"Bill cleared and moved to Bills Record List":"Partial payment recorded; balance updated");
 }
 function requestBillClearance(r:Row){
   if(access!=="salesman"){notify("Only salesmen can request bill clearance");return}
   const requests=data["Pending Approval Requests"]||[];
   if(requests.some(request=>request.bill===r.bill&&request.status==="Pending")){notify("An approval request is already pending for this bill");return}
   const id=Math.max(0,...requests.map(request=>Number(request.id)||0))+1;
   const request:Row={id,bill:r.bill,customer:r.customer||"Walk-in Customer",requestedBy:"Salesman",requestedAt:new Date().toISOString(),amount:Math.max(0,Number(r.total)-Number(r.paid)),status:"Pending"};
   setData(previous=>({...previous,["Pending Approval Requests"]:[request,...(previous["Pending Approval Requests"]||[])]}));
   notify("Bill clearance request sent to Admin");
 }
 function reviewClearanceRequest(request:Row,approve:boolean){
   if(access!=="admin"){notify("Only Admin can review clearance requests");return}
   const oldBills=data["Old Bills & Payments"]||[],salesRows=data["Sales & Orders"]||[];
   const bill=oldBills.find(row=>row.bill===request.bill)||salesRows.find(row=>row.bill===request.bill);
   if(approve&&!bill){notify("Cannot approve: the associated bill was not found");return}
   const now=new Date().toISOString();
   const due=bill?Math.max(0,Number(bill.total)-Number(bill.paid)):0;
   const payment=approve&&due>0?{id:`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,amount:due,date:now.slice(0,10),type:"ADMIN APPROVED CLEARANCE"}:null;
   const clearRecord=(row:Row)=>({...row,paid:Number(row.total),status:"CLEARED",payments:payment?[...(Array.isArray(row.payments)?row.payments:[]),payment]:row.payments||[]});
   const updatedRequest={...request,status:approve?"Approved":"Rejected",reviewedAt:now,reviewedBy:"Admin"};
   setData(previous=>{
     let updatedOldBills:Row[]=(previous["Old Bills & Payments"]||[]).map((row:Row)=>row.bill===request.bill&&approve?clearRecord(row):row);
     const updatedSales:Row[]=(previous["Sales & Orders"]||[]).map((row:Row)=>row.bill===request.bill&&approve?clearRecord(row):row);
     if(approve&&!updatedOldBills.some(row=>row.bill===request.bill)&&bill)updatedOldBills=[clearRecord(bill),...updatedOldBills];
     return {...previous,["Old Bills & Payments"]:updatedOldBills,["Sales & Orders"]:updatedSales,["Pending Approval Requests"]:(previous["Pending Approval Requests"]||[]).map(row=>row.id===request.id?updatedRequest:row)};
   });
   notify(approve?"Clearance approved; bill marked CLEARED":"Clearance request rejected");
 }
 function clearBill(r:Row){
   if(access!=="admin"){if(access==="salesman")requestBillClearance(r);else notify("Only Admin can clear a bill");return}
   recordPayment(r,Math.max(0,Number(r.total)-Number(r.paid)),"CLEAR");
 }
 function openPartialPayment(r:Row){setPaymentBill(r);setPaymentAmount("")}
 function billStatusCell(r:Row,includeCredit=true){
   const remaining=Math.max(0,Number(r.total)-Number(r.paid));
   const status=remaining===0?"CLEARED":Number(r.paid)>0?"PARTIAL / CREDIT":"PENDING";
   const tone=status==="CLEARED"?"cleared":status==="PARTIAL / CREDIT"?"partial":"pending";
   const hasPendingRequest=(data["Pending Approval Requests"]||[]).some(request=>request.bill===r.bill&&request.status==="Pending");
   return <div className={"bill-status-actions"+(remaining===0?" is-cleared":"")}><span className={"status-pill "+tone}>{status}</span>{remaining>0&&<>{access==="admin"?<button className="bill-action bill-clear" onClick={()=>clearBill(r)}>CLEAR</button>:access==="salesman"?<button className="bill-action bill-request" disabled={hasPendingRequest} onClick={()=>requestBillClearance(r)}>{hasPendingRequest?"REQUEST PENDING":"REQUEST CLEARANCE"}</button>:null}{includeCredit&&<button className="bill-action bill-credit" onClick={()=>openPartialPayment(r)}>CREDIT / PARTIAL</button>}</>}</div>;
 }
 function printSection(){window.print()}
 async function downloadPdf(){
   const element=document.getElementById("print-content");
   if(!element)return;
   notify("Preparing PDF...");
   try{
     const canvas=await html2canvas(element,{scale:2,useCORS:true,backgroundColor:"#ffffff",windowWidth:element.scrollWidth});
     const image=canvas.toDataURL("image/png");
     const pdf=new jsPDF("p","mm","a4");
     const pageWidth=pdf.internal.pageSize.getWidth();
     const pageHeight=pdf.internal.pageSize.getHeight();
     const imageWidth=pageWidth;
     const imageHeight=canvas.height*imageWidth/canvas.width;
     let position=0;
     pdf.addImage(image,"PNG",0,position,imageWidth,imageHeight);
     while(position+pageHeight<imageHeight){
       position-=pageHeight;
       pdf.addPage();
       pdf.addImage(image,"PNG",0,position,imageWidth,imageHeight);
     }
     pdf.save(`${active.toLowerCase().replace(/[^a-z0-9]+/g,"-")}.pdf`);
     notify("PDF downloaded");
   }catch(error){
     console.error(error);
     notify("Unable to download PDF");
   }
 }
 const fields:Record<string,string[]>={"Salesmen":["name","phone","area","target"],"Order Bookers":["name","phone","area"],"Customers / Shops":["name","shop","phone","area","opening"],"Shop Orders":["shop","product","quantity","date","booker"],"Products & Inventory":["name","sku","category","price","cost","stock"],"Sales & Orders":["customer","date","total","paid","due"],"Expenses":["title","category","amount","date","method"],"Daily Closing":["date","openingCash","cashSales","creditSales","collections","expenses","actualCash"],"Users & Permissions":["name","username","role"]};
 const titles:Record<string,string>={name:"Full Name",phone:"Phone Number",area:"Assigned Area",target:"Monthly Target",shop:"Shop Name",opening:"Opening Balance",sku:"Product SKU",category:"Category",price:"Selling Price",cost:"Purchase Price",stock:"Stock Quantity",customer:"Customer / Shop",product:"Product / Item",quantity:"Quantity",booker:"Order Booker",date:"Date",total:"Bill Total",paid:"Amount Paid",due:"Due Date",title:"Expense Title",amount:"Amount",method:"Payment Method",openingCash:"Opening Cash",cashSales:"Cash Sales",creditSales:"Credit Sales",collections:"Previous Bill Collections",expenses:"Total Expenses",actualCash:"Actual Closing Cash",username:"Username",role:"Role"};
 const columns:Record<string,string[]>={"Salesmen":["name","phone","area","target"],"Order Bookers":["name","phone","area"],"Customers / Shops":["name","shop","phone","area","opening"],"Shop Orders":["orderNo","date","shop","product","quantity","booker","status"],"Products & Inventory":["name","sku","category","price","cost","stock"],"Sales & Orders":["bill","customer","date","total","paid","status"],"Old Bills & Payments":["bill","customer","date","total","paid","remaining","payments","due","status"],"Pending Bills":["bill","customer","date","total","paid","remaining","payments","due","status"],"Pending Approval Requests":["bill","customer","requestedBy","requestedAt","amount","status"],"Expenses":["title","category","amount","date","method"],"Daily Closing":["date","openingCash","cashSales","creditSales","collections","expenses","actualCash"],"Users & Permissions":["name","username","role"]};
 const navIcon=sections.find(s=>s[0]===active)?.[1]||LayoutDashboard;
 const sectionTitle=(name:string)=>name==="Old Bills & Payments"?"Bills Record List":name;
 const recordAction=(row:Row)=>{
  if(active==="Pending Approval Requests"){
   if(row.status==="Pending")return <div className="approval-actions"><button className="approval-button approve" onClick={()=>reviewClearanceRequest(row,true)}>Approve</button><button className="approval-button reject" onClick={()=>reviewClearanceRequest(row,false)}>Reject</button></div>;
   return <span className={"status-pill "+(row.status==="Approved"?"cleared":"overdue")}>Reviewed: {row.status}</span>;
  }
  return access==="admin"?<button className="delete" onClick={()=>remove(row.id)} title="Remove demo record"><Trash2 size={15}/></button>:null;
 };
 if(!access)return <div className="access-screen">
  <BrandingRibbon/>
  <section className="access-showcase" aria-label="Featured shop products">
   <div className="showcase-kicker"><span/> SHOP FAVORITES</div>
   <h2>Everyday treats,<br/>ready for every shop.</h2>
   <p className="showcase-description">Popular snacks and bakery picks, brought together for your neighborhood stores.</p>
   <div className="product-showcase">
    <article className="showcase-product showcase-product-chips"><div className="product-picture"><ProductArtwork kind="chips"/></div><span className="product-category">CRISPS</span><b>Lay&apos;s chips</b></article>
    <article className="showcase-product showcase-product-bread"><div className="product-picture"><ProductArtwork kind="bread"/></div><span className="product-category">BAKERY</span><b>Fresh bread</b></article>
    <article className="showcase-product showcase-product-croissant"><div className="product-picture"><ProductArtwork kind="croissant"/></div><span className="product-category">BAKERY</span><b>Golden pastries</b></article>
   </div>
   <div className="showcase-caption"><Store size={15}/> Stock the shelves your customers love</div>
  </section>
  <div className="access-card"><div className="access-brand"><div className="brand-mark">L</div><div><b>LAYS DISTRIBUTION</b><small>MANAGEMENT ERP</small></div></div>{!pendingAccess?<><div className="eyebrow">WELCOME</div><h1>Choose your access</h1><p className="access-description">Select a workspace to continue.</p><div className="access-options"><button className="access-option" onClick={()=>{setPendingAccess("admin");setLoginError("")}}><span className="access-option-icon"><ShieldCheck size={21}/></span><span><b>Admin</b><small>Full access to all sections</small></span><span className="access-arrow">→</span></button><button className="access-option" onClick={()=>{setPendingAccess("salesman");setLoginError("")}}><span className="access-option-icon"><ShoppingCart size={21}/></span><span><b>Salesman</b><small>Shop orders, sales, and customers</small></span><span className="access-arrow">→</span></button><button className="access-option" onClick={()=>{setPendingAccess("orderBooker");setLoginError("")}}><span className="access-option-icon"><ClipboardList size={21}/></span><span><b>Order Bookers</b><small>Shop orders and customer list</small></span><span className="access-arrow">→</span></button><button className="access-option" onClick={()=>{setPendingAccess("pendingBills");setLoginError("")}}><span className="access-option-icon"><Receipt size={21}/></span><span><b>Pending Bills</b><small>Outstanding balances and payments</small></span><span className="access-arrow">→</span></button></div></>:<><button className="access-back" onClick={()=>{setPendingAccess(null);setPin("");setLoginError("")}}>← Choose a different role</button><div className="eyebrow">{pendingAccess==="orderBooker"?"ORDER BOOKERS":pendingAccess==="pendingBills"?"PENDING BILLS":pendingAccess.toUpperCase()}</div><h1>Enter your PIN</h1><p className="access-description">Enter the 4-digit PIN for this access.</p><form className="pin-form" onSubmit={event=>{event.preventDefault();signIn()}}><label htmlFor="access-pin">4-digit PIN</label><input id="access-pin" aria-label="4-digit PIN" className="access-pin" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" autoFocus required value={pin} onChange={event=>{setPin(event.target.value.replace(/\D/g,"").slice(0,4));setLoginError("")}} placeholder="••••"/>{loginError&&<p className="access-error" role="alert">{loginError}</p>}<button className="primary access-continue" type="submit">Continue</button></form></>}<div className="access-notice"><CircleAlert size={15}/> Demo PIN check only. Client-side PINs are not secure authentication.</div></div>
 </div>;
 return <div className={dark?"app dark":"app"}>
  <aside className={collapsed?"sidebar collapsed":"sidebar"}>
   <div className="brand"><div className="brand-mark">L</div>{!collapsed&&<div><b>LAYS DISTRIBUTION</b><small>MANAGEMENT ERP</small></div>}<button className="icon-btn mobile-menu" onClick={()=>setCollapsed(!collapsed)}><X size={18}/></button></div>
   <div className="nav-label">{!collapsed&&"WORKSPACE"}</div>
   {navigation.map(([label,Icon])=><div className="nav-group" key={label}><button onClick={()=>{setActive(label);setSearch("")}} className={"nav-item "+(active===label?"selected":"")} title={sectionTitle(label)}><Icon size={18}/>{!collapsed&&<span>{sectionTitle(label)}</span>}</button>{access==="admin"&&label==="Order Bookers"&&!collapsed&&<button onClick={()=>{setActive("Shop Orders");setSearch("")}} className={"nav-subitem "+(active==="Shop Orders"?"selected":"")} title="Shop Orders"><ShoppingCart size={16}/><span>Shop Orders</span></button>}</div>)}
   <div className="sidebar-bottom">{!collapsed&&<div className="status"><span className="dot"/> Demo data saved locally</div>}<button className="nav-item" onClick={()=>setDark(!dark)}>{dark?<Sun size={18}/>:<Moon size={18}/>} {!collapsed&&<span>{dark?"Light Mode":"Dark Mode"}</span>}</button></div>
  </aside>
  {!collapsed&&<button className="sidebar-backdrop" onClick={()=>setCollapsed(true)} aria-label="Close navigation"/>}
  <main className="main">
   <header className="topbar"><button className="icon-btn" onClick={()=>setCollapsed(!collapsed)}><Menu/></button><div className="crumb">Workspace <span>/</span> <b>{sectionTitle(active)}</b></div><div className="top-actions"><span className="role-pill">{access==="admin"?"ADMIN ACCESS":access==="salesman"?"SALESMAN ACCESS":access==="orderBooker"?"ORDER BOOKER ACCESS":"PENDING BILLS ACCESS"}</span><button className="icon-btn" onClick={()=>notify("You are all caught up")} title="Notifications"><Bell size={18}/></button><button className="icon-btn signout-btn" onClick={()=>{setAccess(null);setActive("Dashboard");setModal(false)}} title="Switch access"><LogOut size={18}/></button><div className="avatar">{access==="admin"?"AD":access==="salesman"?"SM":access==="orderBooker"?"OB":"PB"}</div></div></header>
   <div className="content">
    {active==="Dashboard"&&<BrandingRibbon/>}
    <div className="page-heading"><div><div className="eyebrow">DISTRIBUTION OPERATIONS</div><h1>{sectionTitle(active)}</h1><p>{active==="Dashboard"?"Your business performance at a glance.":active==="Old Bills & Payments"?"Review cleared bills and complete payment history.":active==="Pending Approval Requests"?"Review salesman requests to clear pending bills.":"Manage your Lays distribution business from one place."}</p></div><div className="page-actions"><button className="secondary" onClick={printSection}><Printer size={16}/> Print</button><button className="secondary" onClick={downloadPdf}><Download size={16}/> Download PDF</button>{active!=="Dashboard"&&active!=="Analytics & Reports"&&active!=="Old Bills & Payments"&&active!=="Pending Bills"&&active!=="Pending Approval Requests"&&<button className="primary" onClick={()=>{setForm(active==="Shop Orders"?{date:new Date().toISOString().slice(0,10)}:{});setModal(true)}}><Plus size={17}/> Add New</button>}</div></div>
    <div id="print-content">
    {active==="Dashboard"?<>
      <div className="stats-grid dashboard-stats">
       <Stat icon={Banknote} label="Sales Today" value={money(todaySales)} trend={`${todayInvoiceCount} invoices today`}/>
       <Stat icon={TrendingUp} label="Total Sales" value={money(sales.reduce((s,r)=>s+Number(r.total),0))} trend={`${sales.length} recorded invoices`}/>
       <Stat icon={CircleAlert} label="Outstanding" value={money(outstanding)} trend="Pending customer balances" warn/>
       <Stat icon={Wallet} label="Amount Received" value={money(totalReceived)} trend="Payments against invoices"/>
       <Stat icon={Store} label="Total Shops" value={String(customers.length)} trend="Registered customers"/>
       <Stat icon={Boxes} label="Products" value={String(products.length)} trend={`${products.filter(r=>Number(r.stock)<100).length} low-stock items`}/>
      </div>
      <div className="dashboard-grid">
       <section className="panel chart-panel sales-overview">
        <div className="sales-chart-header">
         <div><div className="eyebrow">REVENUE PERFORMANCE</div><h2>Sales Overview</h2><p>Invoice totals for the selected period</p></div>
         <div className="range-switch" aria-label="Sales chart date range">
          <button className={salesRange===7?"active":""} onClick={()=>setSalesRange(7)}>7 days</button>
          <button className={salesRange===30?"active":""} onClick={()=>setSalesRange(30)}>30 days</button>
         </div>
        </div>
        <div className="sales-chart-summary"><strong>{money(periodSales)}</strong><span>in {salesRange} days</span><span className="sales-chart-orders">{periodOrders} invoices</span></div>
        <div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{top:8,right:12,left:2,bottom:0}}><defs><linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#df1e2d" stopOpacity={0.24}/><stop offset="95%" stopColor="#df1e2d" stopOpacity={0.01}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)"/><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fill:"var(--muted)",fontSize:11}} tickMargin={10}/><YAxis axisLine={false} tickLine={false} tick={{fill:"var(--muted)",fontSize:10}} tickFormatter={(value:number)=>value>=1000?`${Math.round(value/1000)}k`:String(value)} width={42}/><Tooltip formatter={(value:any)=>money(Number(value))} labelStyle={{fontWeight:700}} contentStyle={{background:"var(--surface)",border:"1px solid var(--line)",borderRadius:10,boxShadow:"0 8px 24px #17203312"}}/><Area type="monotone" dataKey="sales" name="Sales" stroke="#df1e2d" strokeWidth={3} fill="url(#salesFill)" activeDot={{r:5,strokeWidth:0}}/></AreaChart></ResponsiveContainer></div>
       </section>
       <section className="panel business-summary"><div className="panel-head"><div><div className="eyebrow">AT A GLANCE</div><h2>Business Summary</h2></div><span className="summary-mark"><ChartNoAxesCombined size={18}/></span></div><div className="summary-list"><Summary label="Salesmen" value={data.Salesmen?.length||0}/><Summary label="Order bookers" value={data["Order Bookers"]?.length||0}/><Summary label="Invoices in period" value={periodOrders}/><Summary label="Pending bills" value={(data["Old Bills & Payments"]||[]).filter(r=>Number(r.paid)<Number(r.total)).length}/><Summary label="Low stock products" value={products.filter(r=>Number(r.stock)<100).length} danger/></div></section>
      </div>
      <section className="panel table-panel dashboard-recent"><div className="panel-head"><div><h3>Recent Sales</h3><p>Latest recorded invoices</p></div><button className="text-btn" onClick={()=>setActive("Sales & Orders")}>View all →</button></div><DataTable rows={sales.slice(0,5)} cols={["bill","customer","date","total","paid","status"]} pictureNamespace="Sales & Orders" billStatus={billStatusCell} onShopHistory={openShopHistory}/></section>
    </>:active==="Analytics & Reports"?<>
      <div className="filterbar report-filters">
       <div className="report-filter-title"><div className="eyebrow">REPORT FILTERS</div><b>Sales period</b></div>
       <label>Period<select value={reportPeriod} onChange={event=>changeReportPeriod(event.target.value as ReportPeriod)}><option>This Month</option><option>Today</option><option>Yesterday</option><option>Last 7 Days</option><option>This Week</option><option>Last Week</option><option>Last Month</option><option>This Year</option><option>Custom</option></select></label>
       <label>Start date<input type="date" value={reportStart} max={reportEnd} onChange={event=>{setReportPeriod("Custom");setReportStart(event.target.value)}}/></label>
       <label>End date<input type="date" value={reportEnd} min={reportStart} onChange={event=>{setReportPeriod("Custom");setReportEnd(event.target.value)}}/></label>
       <button className="primary report-apply" onClick={applyReportFilters}><CalendarCheck size={16}/> Apply filters</button>
      </div>
      <div className="report-range-label">Showing {appliedReportRange.start} to {appliedReportRange.end}</div>
      <div className="stats-grid analytics-stats">
       <Stat icon={Banknote} label="Total Sales" value={money(reportTotalSales)} trend={`${reportSales.length} invoices in period`}/>
       <Stat icon={Wallet} label="Amount Received" value={money(reportTotalReceived)} trend="Payments against invoices"/>
       <Stat icon={CircleAlert} label="Pending Amount" value={money(reportOutstanding)} trend="Unpaid invoice balances" warn/>
       <Stat icon={TrendingUp} label="Total Expenses" value={money(reportTotalExpenses)} trend="Recorded expenses in period"/>
      </div>
      <section className="panel analytics-performance">
       <div className="analytics-chart-heading"><div><div className="eyebrow">REVENUE ANALYSIS</div><h2>Sales Performance</h2><p>Sales value compared with payments received</p></div><div className="analytics-legend"><span><i className="legend-sales"/>Sales</span><span><i className="legend-received"/>Received</span></div></div>
       {reportSales.length?<div className="chart analytics-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={reportChartData} margin={{top:12,right:14,left:4,bottom:0}}><defs><linearGradient id="reportSalesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d7192d" stopOpacity={0.2}/><stop offset="95%" stopColor="#d7192d" stopOpacity={0.01}/></linearGradient><linearGradient id="reportReceivedFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#18a879" stopOpacity={0.17}/><stop offset="95%" stopColor="#18a879" stopOpacity={0.01}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)"/><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fill:"var(--muted)",fontSize:11}} tickMargin={10}/><YAxis axisLine={false} tickLine={false} tick={{fill:"var(--muted)",fontSize:10}} tickFormatter={(value:number)=>value>=1000?`${Math.round(value/1000)}k`:String(value)} width={44}/><Tooltip formatter={(value:any)=>money(Number(value))} labelStyle={{fontWeight:700}} contentStyle={{background:"var(--surface)",border:"1px solid var(--line)",borderRadius:10,boxShadow:"0 8px 24px #17203312"}}/><Area type="monotone" dataKey="sales" name="Sales" stroke="#d7192d" strokeWidth={2.5} fill="url(#reportSalesFill)" activeDot={{r:5,strokeWidth:0}}/><Area type="monotone" dataKey="received" name="Received" stroke="#18a879" strokeWidth={2.5} fill="url(#reportReceivedFill)" activeDot={{r:5,strokeWidth:0}}/></AreaChart></ResponsiveContainer></div>:<div className="report-empty"><ChartNoAxesCombined size={27}/><b>No sales for this date range</b><span>Choose another period or adjust the custom dates.</span></div>}
      </section>
      <section className="panel table-panel report-invoices"><div className="panel-head"><div><h3>Recent Invoices</h3><p>{reportSales.length} invoices in the selected period</p></div><button className="text-btn" onClick={()=>setActive("Sales & Orders")}>View all →</button></div><DataTable rows={reportSales.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,8)} cols={["bill","customer","date","total","paid","status"]} pictureNamespace="Sales & Orders" billStatus={billStatusCell} onShopHistory={openShopHistory}/></section>
      <p className="notice">Net profit is not shown because product costs are not yet reliably linked to each invoice. Figures are based on locally stored demo records.</p>
     </>
    :<section className="panel table-panel"><div className="panel-head"><div><h3>{active==="Old Bills & Payments"?"Bills Record List":active==="Pending Approval Requests"?"Clearance Requests":`${active} Records`}</h3><p>{active==="Old Bills & Payments"?"All invoices and their payment history":active==="Pending Approval Requests"?"Salesman bill clearance requests and Admin decisions":`${filtered.length} records found · Changes save in this browser`}</p></div><div className="table-tools"><div className="search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search records..."/></div>{(active==="Old Bills & Payments"||active==="Pending Bills")&&<button className="secondary" onClick={()=>notify("Outstanding total: "+money(oldBillsOutstanding))}>Outstanding total</button>}</div></div>{active==="Old Bills & Payments"||active==="Pending Bills"?<DataTable rows={filtered.map((r:Row)=>{const remaining=Math.max(0,Number(r.total)-Number(r.paid));return {...r,remaining,status:remaining===0?"CLEARED":Number(r.paid)>0?"PARTIAL / CREDIT":"PENDING"}})} cols={columns[active]} pictureNamespace={active==="Pending Bills"?"Pending Bills":"Bills Record List"} billStatus={active==="Pending Bills"?(r:Row)=>billStatusCell(r,false):billStatusCell} pendingAmountAction={active==="Pending Bills"?openPartialPayment:undefined} onShopHistory={openShopHistory}/>:<DataTable rows={filtered} cols={columns[active]||["name","role"]} pictureNamespace={active} billStatus={active==="Sales & Orders"?billStatusCell:undefined} action={recordAction} onShopHistory={openShopHistory}/>}</section>}
    </div>
    <footer>© 2026 Lays Distribution ERP <span>React frontend demo · Local browser storage</span></footer>
   </div>
  </main>
  {modal&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(false)}}><div className="modal"><div className="modal-head"><div><h2>Add {active.replace(" / "," ")}</h2><p>{active==="Shop Orders"?"Choose a shop and the product they are ordering.":"Enter the record details below."}</p></div><button className="icon-btn" onClick={()=>setModal(false)}><X/></button></div><div className="form-grid">{(fields[active]||["name"]).map(f=><label key={f}>{titles[f]||f}{active==="Shop Orders"&&["shop","product","booker"].includes(f)?<select value={form[f]||""} onChange={e=>setForm(p=>({...p,[f]:e.target.value}))}><option value="">{f==="booker"?"Select an order booker":"Select "+(titles[f]||f).toLowerCase()}</option>{f==="shop"&&customers.map(customer=><option key={customer.id} value={customer.shop||customer.name}>{customer.shop||customer.name}</option>)}{f==="product"&&products.map(product=><option key={product.id} value={product.name}>{product.name}{product.sku?` (${product.sku})`:""}</option>)}{f==="booker"&&(data["Order Bookers"]||[]).map(booker=><option key={booker.id} value={booker.name}>{booker.name}</option>)}</select>:<input type={f==="date"?"date":["quantity","target","opening","price","cost","stock","total","paid","amount","openingCash","cashSales","creditSales","collections","expenses","actualCash"].includes(f)?"number":"text"} min={f==="quantity"?"1":["target","opening","price","cost","stock","total","paid","amount","openingCash","cashSales","creditSales","collections","expenses","actualCash"].includes(f)?"0":undefined} step={f==="quantity"?"1":["target","opening","price","cost","stock","total","paid","amount","openingCash","cashSales","creditSales","collections","expenses","actualCash"].includes(f)?"any":undefined} value={form[f]||""} onChange={e=>setForm(p=>({...p,[f]:e.target.value}))} placeholder={`Enter ${titles[f]||f}`}/>}</label>)}</div>{active==="Shop Orders"&&(!customers.length||!products.length)&&<p className="form-hint">{!customers.length&&"Add shops under Customers / Shops. "}{!products.length&&"Add products under Products & Inventory."}</p>}<div className="modal-actions"><button className="secondary" onClick={()=>setModal(false)}>Cancel</button><button className="primary" onClick={save}>Save Record</button></div></div></div>}
  {paymentBill&&<div className="overlay" onMouseDown={event=>{if(event.target===event.currentTarget){setPaymentBill(null);setPaymentAmount("")}}}><div className="modal payment-modal" role="dialog" aria-modal="true" aria-labelledby="payment-title"><div className="modal-head"><div><div className="eyebrow">CREDIT / PARTIAL PAYMENT</div><h2 id="payment-title">Record a payment</h2><p>{paymentBill.bill} · {paymentBill.customer}</p></div><button className="icon-btn" aria-label="Close payment dialog" onClick={()=>{setPaymentBill(null);setPaymentAmount("")}}><X/></button></div><div className="payment-balance"><div><span>Bill total</span><b>{money(Number(paymentBill.total))}</b></div><div><span>Already paid</span><b>{money(Number(paymentBill.paid))}</b></div><div className="payment-balance-due"><span>Remaining balance</span><b>{money(Math.max(0,Number(paymentBill.total)-Number(paymentBill.paid)))}</b></div></div><form className="payment-form" onSubmit={event=>{event.preventDefault();recordPayment(paymentBill,Number(paymentAmount),"CREDIT")}}><label>Payment amount (Rs.)<input type="number" min="0.01" max={Math.max(0,Number(paymentBill.total)-Number(paymentBill.paid))} step="0.01" value={paymentAmount} onChange={event=>setPaymentAmount(event.target.value)} placeholder="Enter amount" required autoFocus/></label><p>The balance will update automatically. The bill stays pending until it is fully paid.</p><div className="modal-actions"><button type="button" className="secondary" onClick={()=>{setPaymentBill(null);setPaymentAmount("")}}>Cancel</button><button type="submit" className="primary">Record partial payment</button></div></form></div></div>}
  {historyShop&&shopHistory&&<div className="overlay" onMouseDown={event=>{if(event.target===event.currentTarget)setHistoryShop(null)}}><section className="modal shop-history-modal" role="dialog" aria-modal="true" aria-labelledby="shop-history-title">
   <div className="modal-head"><div><div className="eyebrow">CUSTOMER ACCOUNT</div><h2 id="shop-history-title">{historyShop.name} · History</h2><p>Orders, bills, payments, balances, and clearance activity</p></div><button className="icon-btn" aria-label="Close shopkeeper history" onClick={()=>setHistoryShop(null)}><X/></button></div>
   <div className="shop-history-summary">
    <div><span>Shop orders</span><b>{shopHistory.orders.length}</b></div>
    <div><span>Bills</span><b>{shopHistory.invoices.length}</b></div>
    <div><span>Total billed</span><b>{money(shopHistory.totalBilled)}</b></div>
    <div><span>Total paid</span><b>{money(shopHistory.totalPaid)}</b></div>
    <div className="shop-history-pending"><span>Pending amount</span><b>{money(shopHistory.pending)}</b></div>
   </div>
   <section className="shop-history-section"><h3>Order history</h3>{shopHistory.orders.length?<div className="table-wrap"><table><thead><tr><th>Date</th><th>Order</th><th>Product</th><th>Quantity</th><th>Order booker</th><th>Status</th></tr></thead><tbody>{shopHistory.orders.map(order=><tr key={order.id}><td>{order.date||"—"}</td><td>{order.orderNo||`Order ${order.id}`}</td><td>{order.product||"—"}</td><td>{order.quantity??"—"}</td><td>{order.booker||"—"}</td><td>{order.status||"Pending"}</td></tr>)}</tbody></table></div>:<p className="shop-history-empty">No shop orders recorded.</p>}</section>
   <section className="shop-history-section"><h3>Bills and balances</h3>{shopHistory.invoices.length?<div className="table-wrap"><table><thead><tr><th>Bill</th><th>Date</th><th>Total</th><th>Paid</th><th>Pending</th><th>Status</th></tr></thead><tbody>{shopHistory.invoices.map(invoice=>{const balance=Math.max(0,Number(invoice.total||0)-Number(invoice.paid||0));const status=balance===0?"CLEARED":Number(invoice.paid)>0?"PARTIAL / CREDIT":"PENDING";return <tr key={invoice.bill||invoice.id}><td>{invoice.bill||`Bill ${invoice.id}`}</td><td>{invoice.date||"—"}</td><td>{money(Number(invoice.total||0))}</td><td>{money(Number(invoice.paid||0))}</td><td>{money(balance)}</td><td><span className={"status-pill "+(balance===0?"cleared":Number(invoice.paid)>0?"partial":"pending")}>{status}</span></td></tr>})}</tbody></table></div>:<p className="shop-history-empty">No bills recorded.</p>}</section>
   <section className="shop-history-section"><h3>Payment transactions</h3>{shopHistory.payments.length?<div className="table-wrap"><table><thead><tr><th>Date</th><th>Bill</th><th>Amount</th><th>Type</th></tr></thead><tbody>{shopHistory.payments.map((payment:Row,index:number)=><tr key={payment.id||`${payment.bill}-${payment.date}-${index}`}><td>{payment.date||"—"}</td><td>{payment.bill}</td><td>{money(Number(payment.amount||0))}</td><td>{payment.type||"Payment"}</td></tr>)}</tbody></table></div>:<p className="shop-history-empty">No itemized payment transactions recorded. Paid totals remain visible in the bill history.</p>}</section>
   <section className="shop-history-section"><h3>Clearance requests</h3>{shopHistory.requests.length?<div className="table-wrap"><table><thead><tr><th>Requested</th><th>Bill</th><th>Amount</th><th>Requested by</th><th>Status</th></tr></thead><tbody>{shopHistory.requests.map(request=><tr key={request.id}><td>{request.requestedAt?new Date(request.requestedAt).toLocaleString():"—"}</td><td>{request.bill||"—"}</td><td>{money(Number(request.amount||0))}</td><td>{request.requestedBy||"—"}</td><td><span className={"status-pill "+(request.status==="Approved"?"cleared":request.status==="Rejected"?"overdue":"pending")}>{request.status||"Pending"}</span></td></tr>)}</tbody></table></div>:<p className="shop-history-empty">No clearance requests recorded.</p>}</section>
   <div className="modal-actions"><button className="secondary" onClick={()=>setHistoryShop(null)}>Close History</button></div>
  </section></div>}
  {toast&&<div className="toast">{toast}</div>}
 </div>
}
function Stat({icon:Icon,label,value,trend,warn=false}:any){return <div className="stat-card"><div className="stat-top"><span>{label}</span><div className={"stat-icon "+(warn?"warning":"")}><Icon size={18}/></div></div><strong>{value}</strong><small>{trend||"Live business metric"}</small></div>}
function BrandingRibbon(){return <div className="branding-ribbon"><span className="branding-ribbon-name">SAMZ TECHNOLOGIES</span><span className="branding-ribbon-divider" aria-hidden="true"/><span className="branding-ribbon-nation">NATION</span></div>}
function Summary({label,value,danger}:any){return <div className="summary-row"><span>{label}</span><b className={danger&&value>0?"red":""}>{value}</b></div>}
function DataTable({rows,cols,action,pictureNamespace,billStatus,pendingAmountAction,onShopHistory}:any){
 if(!rows.length)return <div className="empty"><Package size={28}/><b>No records found</b><span>Add a record or change your search.</span></div>;
 return <div className="table-wrap"><table><thead><tr>{cols.map((c:string)=><th key={c}>{c==="payments"?"Payment history":c==="remaining"&&pendingAmountAction?"Pending amount":c.replace(/([A-Z])/g," $1")}</th>)}{(action||pictureNamespace)&&<th>Action</th>}</tr></thead><tbody>{rows.map((r:Row)=><tr key={r.id}>{cols.map((c:string)=>{
  if(c==="status"){
   if(billStatus)return <td key={c}>{billStatus(r)}</td>;
   const status=r[c]==="Paid"?"CLEARED":r[c]==="Partially Paid"?"PARTIAL / CREDIT":r[c]==="Unpaid"?"PENDING":r[c]||"PENDING";
   const tone=status==="CLEARED"||status==="Approved"?"cleared":status==="PARTIAL / CREDIT"?"partial":status==="Overdue"||status==="Rejected"?"overdue":"pending";
   return <td key={c}><span className={"status-pill "+tone}>{status}</span></td>;
  }
  if(c==="payments"){
   const history=Array.isArray(r.payments)?r.payments:[];
   const label=Number(r.paid)>0?`Prior recorded: ${money(Number(r.paid))}`:"No payments recorded";
   return <td key={c}><div className="payment-history-list">{history.length?history.map((payment:Row)=><div className="payment-history-record" key={`${r.bill||r.id}:${payment.id}`}><span>{payment.date} · {money(Number(payment.amount))} · {payment.type}</span><RecordPictureActions pictureKey={`payment:${r.bill||r.id}:${payment.id}`} recordLabel={`payment for ${r.bill||r.customer||"bill"}`}/></div>):<span className="payment-history">{label}</span>}</div></td>;
  }
  if(c==="remaining"&&pendingAmountAction)return <td key={c}><button className="pending-amount-button" onClick={()=>pendingAmountAction(r)} title="Record a payment against this pending amount"><b>{money(Number(r[c]||0))}</b><span>Record payment</span></button></td>;
  if(c==="requestedAt")return <td key={c}>{r[c]?new Date(r[c]).toLocaleString():"—"}</td>;
  const isShopNameField=onShopHistory&&((pictureNamespace==="Customers / Shops"&&c==="name")||c==="customer"||(pictureNamespace==="Shop Orders"&&c==="shop"));
  if(isShopNameField&&r[c])return <td key={c}><div className="shop-name-cell"><button className="shop-history-button" onClick={()=>onShopHistory(String(r[c]))}>History</button><span>{r[c]}</span></div></td>;
  return <td key={c}>{["total","paid","remaining","price","cost","amount","target","opening"].includes(c)?money(Number(r[c]||0)):r[c]??"—"}</td>;
 })}{(action||pictureNamespace)&&<td><div className="table-actions">{pictureNamespace&&<RecordPictureActions pictureKey={getRecordPictureKey(pictureNamespace,r)} recordLabel={String(r.bill||r.name||r.shop||r.customer||r.title||`${pictureNamespace} ${r.id}`)}/>}{action&&action(r)}</div></td>}</tr>)}</tbody></table></div>;
}
function RecordPictureActions({pictureKey,recordLabel}:{pictureKey:string;recordLabel:string}){
 const [hasPicture,setHasPicture]=useState(false),[preview,setPreview]=useState<{url:string;name:string}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const inputRef=useRef<HTMLInputElement>(null);
 useEffect(()=>{
  let mounted=true;
  getStoredPicture(pictureKey).then(picture=>{if(mounted)setHasPicture(Boolean(picture))}).catch(error=>{console.error(error);if(mounted)setError("Unable to load picture storage")});
  return ()=>{mounted=false};
 },[pictureKey]);
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview.url)},[preview]);
 async function uploadPicture(file:File|null){
  if(!file)return;
  setError("");
  if(!file.type.startsWith("image/")){setError("Choose an image file");return}
  if(file.size>20*1024*1024){setError("Image must be 20 MB or smaller");return}
  setBusy(true);
  try{
   await saveStoredPicture({key:pictureKey,blob:file,name:file.name,type:file.type,updatedAt:new Date().toISOString()});
   setHasPicture(true);
  }catch(error){
   console.error(error);
   setError(error instanceof Error?error.message:"Unable to upload picture");
  }finally{
   setBusy(false);
   if(inputRef.current)inputRef.current.value="";
  }
 }
 async function viewPicture(){
  setError("");
  try{
   const picture=await getStoredPicture(pictureKey);
   if(!picture){setHasPicture(false);setError("No picture uploaded yet");return}
   setPreview({url:URL.createObjectURL(picture.blob),name:picture.name});
  }catch(error){
   console.error(error);
   setError(error instanceof Error?error.message:"Unable to view picture");
  }
 }
 return <div className="picture-actions">
  <input ref={inputRef} className="picture-file-input" type="file" accept="image/*" aria-label={`Choose picture for ${recordLabel}`} onChange={event=>void uploadPicture(event.target.files?.[0]||null)}/>
  <button className="picture-button upload-picture" disabled={busy} onClick={()=>inputRef.current?.click()}>{busy?"Saving...":"Upload Picture"}</button>
  <button className="picture-button view-picture" disabled={!hasPicture||busy} onClick={()=>void viewPicture()}>View Picture</button>
  {error&&<span className="picture-error" role="alert">{error}</span>}
  {preview&&<div className="overlay" onMouseDown={event=>{if(event.target===event.currentTarget)setPreview(null)}}><div className="modal picture-preview-modal" role="dialog" aria-modal="true" aria-labelledby={`picture-title-${pictureKey}`}><div className="modal-head"><div><div className="eyebrow">UPLOADED IMAGE</div><h2 id={`picture-title-${pictureKey}`}>View Picture</h2><p>{recordLabel} · {preview.name}</p></div><button className="icon-btn" aria-label="Close picture preview" onClick={()=>setPreview(null)}><X/></button></div><img className="picture-preview-image" src={preview.url} alt={`${recordLabel} uploaded picture`}/><div className="modal-actions"><button className="secondary" onClick={()=>setPreview(null)}>Close</button></div></div></div>}
 </div>;
}
export default App;
