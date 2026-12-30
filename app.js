const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const STORE = "obatku-v1";
const defaultState = { user: null, medicines: [], history: [] };
let state = loadState();
let pendingTake = null;
let photoFile = null;

function loadState(){ try { return {...defaultState, ...JSON.parse(localStorage.getItem(STORE)||"{}")}; } catch { return {...defaultState}; } }
function saveState(){ localStorage.setItem(STORE, JSON.stringify(state)); }
function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2); }
function todayKey(date=new Date()){ return date.toISOString().slice(0,10); }
function localDateKey(date=new Date()){ return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`; }
function toMinutes(t){ const [h,m]=t.split(":").map(Number); return h*60+m; }
function formatTime(t){ return new Date(t).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"}); }
function formatDate(t){ return new Date(t).toLocaleDateString("id-ID",{weekday:"short",day:"numeric",month:"short"}); }
function escapeHtml(v=""){ return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c])); }

function init(){
  $("#demo-google").addEventListener("click", demoLogin);
  $("#logout").addEventListener("click", logout);
  $$(".nav-item").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
  $("#open-add").addEventListener("click",()=>$("#add-dialog").showModal());
  $("#close-add").addEventListener("click",()=>$("#add-dialog").close());
  $("#close-take").addEventListener("click",()=>$("#take-dialog").close());
  $("#medicine-photo").addEventListener("change", photoChanged);
  $("#run-ocr").addEventListener("click", runOcr);
  $("#medicine-form").addEventListener("submit", saveMedicine);
  $("#take-form").addEventListener("submit", confirmTaken);
  $("#times-per-day").addEventListener("change", autoSchedule);
  $("#times-per-day").addEventListener("input",()=>adjustScheduleRows());
  adjustScheduleRows();
  initGoogle();
  if(state.user) showApp(); else showLogin();
  setInterval(renderDashboard,30000);
}

function initGoogle(){
  const id = window.GOOGLE_CLIENT_ID || "";
  const ready = id && !id.includes("YOUR_GOOGLE");
  if(!ready){
    $("#google-note").textContent="Client ID Google belum diisi. Tombol demo aktif untuk menguji workflow.";
    return;
  }
  const wait=()=>{ if(!window.google?.accounts?.id){ setTimeout(wait,300); return; }
    google.accounts.id.initialize({client_id:id,callback:googleCredential});
    google.accounts.id.renderButton($("#google-button"),{theme:"outline",size:"large",shape:"pill",width:300});
    $("#demo-google").classList.add("hidden");
  }; wait();
}
function googleCredential(resp){
  try{
    const payload=JSON.parse(atob(resp.credential.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));
    state.user={name:payload.name||"Pengguna Google",email:payload.email||"",picture:payload.picture||""};
    saveState(); showApp();
  }catch{ alert("Login Google gagal dibaca."); }
}
function demoLogin(){ state.user={name:"Pengguna Demo",email:"demo@gmail.com",picture:""}; saveState(); showApp(); }
function logout(){ state.user=null; saveState(); showLogin(); }
function showLogin(){ $("#login-screen").classList.remove("hidden"); $("#main-screen").classList.add("hidden"); }
function showApp(){ $("#login-screen").classList.add("hidden"); $("#main-screen").classList.remove("hidden"); $("#user-name").textContent=state.user.name; $("#user-email").textContent=state.user.email; $("#avatar").src=state.user.picture||"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' rx='20' fill='%23dff3ec'/%3E%3Ctext x='20' y='26' text-anchor='middle' font-size='22' fill='%23147d64'%3E+%3C/text%3E%3C/svg%3E"; renderAll(); }

function setView(name){
  $$(".view").forEach(v=>v.classList.add("hidden"));
  $("#"+name+"-view").classList.remove("hidden");
  $$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
  $("#page-title").textContent={dashboard:"Beranda",medicines:"Obat Saya",history:"Riwayat",adherence:"Ketaatan"}[name];
  if(name==="dashboard") renderDashboard(); if(name==="medicines") renderMedicines(); if(name==="history") renderHistory(); if(name==="adherence") renderAdherence();
}
function renderAll(){ renderDashboard(); renderMedicines(); renderHistory(); renderAdherence(); }
function todayLabel(){ $("#today-label").textContent=new Date().toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"}); }

function scheduleEntries(med,date=new Date()){
  const key=localDateKey(date);
  return med.times.map((time,i)=>({med,time,note:med.scheduleNotes?.[i]||"",key,scheduled:new Date(`${key}T${time}:00`)}));
}
function takenFor(med,time,key){ return state.history.find(h=>h.medId===med.id&&h.scheduleTime===time&&h.scheduleDate===key); }
function getDueEntries(){
  const now=new Date(), key=localDateKey(now);
  const entries=[];
  state.medicines.forEach(m=>scheduleEntries(m,now).forEach(e=>{
    if(!takenFor(m,e.time,key) && now>=e.scheduled) entries.push({...e,med:m});
  }));
  return entries.sort((a,b)=>a.scheduled-b.scheduled);
}
function getNextEntries(){
  const now=new Date(), key=localDateKey(now);
  const entries=[];
  state.medicines.forEach(m=>scheduleEntries(m,now).forEach(e=>{
    if(!takenFor(m,e.time,key) && now<e.scheduled) entries.push({...e,med:m});
  }));
  return entries.sort((a,b)=>a.scheduled-b.scheduled);
}
function renderDashboard(){
  todayLabel();
  const due=getDueEntries(), next=getNextEntries();
  $("#due-count").textContent=due.length+" obat";
  $("#due-list").innerHTML=due.length?due.map(d=>`
    <div class="due-card"><span class="status-pill late">Jatuh tempo ${d.time}</span><h3>${escapeHtml(d.med.name)}</h3><p>${d.med.dose} tablet • ${escapeHtml(d.note||d.med.note||"Tanpa keterangan")}</p><div class="card-actions"><button class="button primary" onclick="openTake('${d.med.id}','${d.time}','${d.key}')">Sudah diminum</button></div></div>`).join(""):`<div class="empty">Tidak ada obat yang jatuh tempo sekarang.</div>`;
  $("#next-list").innerHTML=next.length?next.slice(0,6).map(n=>`<div class="medicine-card"><span class="status-pill on-time">${n.time}</span><h3>${escapeHtml(n.med.name)}</h3><p>${n.med.dose} tablet • ${escapeHtml(n.note||n.med.note||"Tanpa keterangan")}</p></div>`).join(""):`<div class="empty">Tidak ada jadwal berikutnya hari ini.</div>`;
  const today=state.history.filter(h=>h.scheduleDate===localDateKey());
  const on=today.filter(h=>h.status==="on-time").length;
  $("#today-score").textContent=today.length?Math.round(on/today.length*100)+"%":"0%";
  $("#hero-title").textContent=due.length?"Saatnya minum obat.":"Semua sudah aman.";
  $("#hero-copy").textContent=due.length?`${due.length} jadwal belum diminum dan sudah jatuh tempo.`:"Tidak ada obat yang jatuh tempo sekarang.";
}
function renderMedicines(){
  $("#medicine-list").innerHTML=state.medicines.length?state.medicines.map(m=>`<div class="medicine-card"><span class="status-pill on-time">${m.timesPerDay}x sehari</span><h3>${escapeHtml(m.name)}</h3><p>${m.dose} tablet per minum</p><p>Jam: ${m.times.map((t,i)=>`${t}${m.scheduleNotes?.[i]?` (${escapeHtml(m.scheduleNotes[i])})`:""}`).join(", ")}</p><p>${escapeHtml(m.note||"Tanpa catatan umum")}</p><div class="card-actions"><button class="button secondary" onclick="deleteMedicine('${m.id}')">Hapus</button></div></div>`).join(""):`<div class="empty">Belum ada obat. Tambahkan obat pertama kamu.</div>`;
}
function renderHistory(){
  const rows=[...state.history].sort((a,b)=>new Date(b.takenAt)-new Date(a.takenAt));
  $("#history-total").textContent=rows.length;
  $("#history-on-time").textContent=rows.length?Math.round(rows.filter(h=>h.status==="on-time").length/rows.length*100)+"%":"0%";
  $("#history-list").innerHTML=rows.length?rows.map(h=>`<div class="history-row"><div><strong>${escapeHtml(h.medName)}</strong><br><small>${formatDate(h.takenAt)} • diminum ${formatTime(h.takenAt)} • jadwal ${h.scheduleTime}</small></div><span class="status-pill ${h.status}">${statusLabel(h.status)}</span></div>`).join(""):`<div class="empty">Riwayat masih kosong.</div>`;
}
function renderAdherence(){
  const rows=[...state.history];
  const week=rows.filter(h=>new Date(h.takenAt)>=new Date(Date.now()-7*86400000));
  const pct=(s)=>week.length?Math.round(week.filter(h=>h.status===s).length/week.length*100)+"%":"0%";
  $("#week-score").textContent=week.length?Math.round(week.filter(h=>h.status==="on-time").length/week.length*100)+"%":"0%";
  $("#on-time-score").textContent=pct("on-time"); $("#late-score").textContent=pct("late");
}
function statusLabel(s){ return { "on-time":"Tepat waktu",late:"Terlambat",early:"Lebih awal",missed:"Terlewat"}[s]||s; }

function openTake(id,time,key){ pendingTake={id,time,key}; const med=state.medicines.find(m=>m.id===id); $("#take-title").textContent="Sudah diminum?"; $("#take-copy").textContent=`${med.name} • ${med.dose} tablet • jadwal ${time}`; const now=new Date(); now.setMinutes(now.getMinutes()-now.getTimezoneOffset()); $("#taken-time").value=now.toISOString().slice(0,16); $("#take-dialog").showModal(); }
function confirmTaken(e){
  e.preventDefault(); if(!pendingTake) return;
  const med=state.medicines.find(m=>m.id===pendingTake.id); const actual=new Date($("#taken-time").value); const scheduled=new Date(`${pendingTake.key}T${pendingTake.time}:00`);
  const diff=(actual-scheduled)/60000; const status=diff>30?"late":diff<-30?"early":"on-time";
  state.history.push({id:uid(),medId:med.id,medName:med.name,dose:med.dose,scheduleDate:pendingTake.key,scheduleTime:pendingTake.time,takenAt:actual.toISOString(),status});
  saveState(); pendingTake=null; $("#take-dialog").close(); renderAll();
}
function deleteMedicine(id){ if(confirm("Hapus obat ini? Riwayat tetap tersimpan.")){ state.medicines=state.medicines.filter(m=>m.id!==id); saveState(); renderAll(); } }

function photoChanged(e){ photoFile=e.target.files?.[0]; if(!photoFile)return; $("#photo-preview").src=URL.createObjectURL(photoFile); $("#photo-preview").classList.remove("hidden"); $("#run-ocr").classList.remove("hidden"); $("#ocr-status").textContent="Foto siap dibaca."; }
async function runOcr(){
  if(!photoFile)return;
  $("#ocr-status").textContent="Membaca foto...";
  const fd=new FormData(); fd.append("image",photoFile);
  try{
    const r=await fetch("/api/ocr",{method:"POST",body:fd}); const d=await r.json();
    if(r.ok){ $("#medicine-name").value=guessName(d.text); $("#ocr-status").textContent=`OCR ${d.engine}: nama diduga "${$("#medicine-name").value}". Koreksi bila perlu.`; return; }
    throw new Error(d.error||"PaddleOCR tidak tersedia");
  }catch{
    if(!window.Tesseract){ $("#ocr-status").textContent="OCR backend tidak tersedia dan Tesseract.js belum dimuat."; return; }
    try{
      const worker=await Tesseract.createWorker("eng"); const {data}=await worker.recognize(photoFile); await worker.terminate();
      $("#medicine-name").value=guessName(data.text); $("#ocr-status").textContent=`OCR browser: nama diduga "${$("#medicine-name").value}". Koreksi bila perlu.`;
    }catch(err){ $("#ocr-status").textContent="OCR gagal. Ketik nama obat manual."; }
  }
}
function guessName(text){
  const lines=text.split(/\n/).map(x=>x.trim()).filter(x=>x.length>=3);
  const bad=/\b(strip|kaplet|tablet|tablets|capsule|capsules|kapsul|box|blister|sachet|film|coated|expired|batch|lot|no|reg|bpom|indonesia|mg|ml|oral|use|store|manufactured|dose|dosis|each|contains|content)\b/i;
  const scored=lines.map(line=>{
    const clean=line.replace(/[^A-Za-z0-9 .-]/g," ").replace(/\s+/g," ").trim();
    if(!clean||bad.test(clean)||/^\d/.test(clean)||!/[A-Za-z]{3}/.test(clean)) return null;
    let score=0;
    if(clean.length>=4&&clean.length<=35) score+=4;
    if(clean===clean.toUpperCase()) score+=6;
    if(clean.split(/\s+/).length<=3) score+=3;
    if(/^[A-Za-z][A-Za-z .-]+$/.test(clean)) score+=4;
    if(/\b(doxycycline|paracetamol|amoxicillin|cefadroxil|ibuprofen|cetirizine|omeprazole|metformin|azithromycin)\b/i.test(clean)) score+=20;
    if(/\d/.test(clean)) score-=6;
    if(clean.length<5) score-=3;
    return {clean,score};
  }).filter(Boolean).sort((a,b)=>b.score-a.score);
  return scored[0]?.clean.slice(0,60)||"";
}
function adjustScheduleRows(){
  const count=Math.min(8,Math.max(1,Number($("#times-per-day").value)||1));
  const defaults=["08:00","12:00","16:00","20:00","22:00","06:00","10:00","14:00"];
  const container=$("#schedule-rows");
  const existing=[...container.querySelectorAll(".schedule-row")].map(row=>({time:row.querySelector(".schedule-time").value,note:row.querySelector(".schedule-note").value}));
  container.innerHTML="";
  for(let i=0;i<count;i++){
    const row=document.createElement("div"); row.className="schedule-row";
    row.innerHTML=`<label>Jam minum ${i+1}<input class="schedule-time" type="time" required value="${existing[i]?.time||defaults[i]}"></label><label>Keterangan ${i+1}<input class="schedule-note" placeholder="Sebelum makan" value="${escapeHtml(existing[i]?.note||"")}"></label>`;
    container.appendChild(row);
  }
}
function autoSchedule(){ adjustScheduleRows(); }
function validateSchedule(){ const rows=[...$("#schedule-rows").querySelectorAll(".schedule-row")]; const valid=rows.every(row=>row.querySelector(".schedule-time").checkValidity()); rows.forEach(row=>row.querySelector(".schedule-time").setCustomValidity(valid?"":"Gunakan format jam HH:MM.")); return valid; }
function saveMedicine(e){
  e.preventDefault(); if(!validateSchedule()) return;
  const rows=[...$("#schedule-rows").querySelectorAll(".schedule-row")];
  const pairs=rows.map(row=>({time:row.querySelector(".schedule-time").value,note:row.querySelector(".schedule-note").value.trim()})).sort((a,b)=>a.time.localeCompare(b.time));
  const times=pairs.map(pair=>pair.time);
  const scheduleNotes=pairs.map(pair=>pair.note);
  state.medicines.push({id:uid(),name:$("#medicine-name").value.trim(),timesPerDay:Number($("#times-per-day").value),dose:Number($("#dose-per-intake").value),times,scheduleNotes,note:$("#medicine-note").value.trim(),createdAt:new Date().toISOString()});
  saveState(); $("#medicine-form").reset(); $("#times-per-day").value=2; $("#dose-per-intake").value=1; $("#photo-preview").classList.add("hidden"); $("#run-ocr").classList.add("hidden"); photoFile=null; $("#add-dialog").close(); renderAll();
}

init();
