// SIRA — isi dua nilai berikut dari Supabase: Project Settings > API
const SUPABASE_URL = "https://hdleqmtivzrztempmqnd.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_6h7awz3BZoZkEXjMDHXUZg_Doby5Z9p";
const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_ANON_KEY.startsWith("ISI_");
const $ = id => document.getElementById(id);
let db=null, session=null, profile=null, classes=[], queue=[], current=null, channel=null;
if(!configured){$("configWarning").classList.remove("hidden");}
else { db=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY); init(); }

function show(id){["registerView","loginView","staffView","adminView"].forEach(x=>$(x).classList.add("hidden"));$(id).classList.remove("hidden");}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function init(){
  await loadschool_classes();
  const {data}=await db.auth.getSession(); if(data.session) await enter(data.session);
}
async function loadschool_classes(){
  const {data,error}=await db
    .from("school_classes")
    .select("*")
    .order("sort_order");

  if(error){
    alert("ERROR SUPABASE: "+error.message);
    $("classId").innerHTML='<option value="">Gagal memuat kelas</option>';
    return;
  }

  school_classes=data||[];
alert("Data kelas diterima: "+school_classes.length);
  $("classId").innerHTML=
    '<option value="">Pilih kelas</option>'+
    school_classes.map(c=>
      `<option value="${c.id}">${esc(c.level)} · ${esc(c.class_name)}</option>`
    ).join("");
}
$("registerForm").addEventListener("submit",async e=>{
 e.preventDefault(); if(!db)return;
 $("registerBtn").disabled=true;
 const classId=$("classId").value;
 const {data,error}=await db.rpc("register_queue",{p_student_name:$("studentName").value.trim(),p_parent_name:$("parentName").value.trim(),p_class_id:classId});
 $("registerBtn").disabled=false;
 if(error){alert("Pendaftaran belum berhasil: "+error.message);return;}
 const result = Array.isArray(data) ? data[0] : data;
$("ticketNumber").textContent=result.queue_number;
$("ticketClass").textContent=result.class_label;
$("ticket").classList.remove("hidden");
$("registerForm").classList.add("hidden");
});
$("loginForm").addEventListener("submit",async e=>{
 e.preventDefault();$("loginError").textContent="";
 const {data,error}=await db.auth.signInWithPassword({email:$("email").value,password:$("password").value});
 if(error){$("loginError").textContent="Login gagal. Periksa akun dan password.";return;} await enter(data.session);
});
async function enter(s){
 session=s;
 const {data,error}=await db.from("staff_profiles").select("*,school_classes(*)").eq("user_id",s.user.id).single();
 if(error||!data){
  console.error("ERROR PROFIL:",error);
  $("loginError").textContent=error ? error.message : "Data profil tidak ditemukan.";
  await db.auth.signOut();
  return;
}
profile=data;

 $("loginView").classList.add("hidden");$("registerView").classList.add("hidden");
 if(profile.role==="admin"){
  show("adminView");
  makeQr();
  await refreshAdmin();
  await loadTeacherClasses();
  await refreshTeachers();
  subscribe();
}
 else {show("staffView");$("staffTitle").textContent="Petugas · "+profile.school_classes.level+" "+profile.school_classes.class_name;$("staffSubtitle").textContent="Anda hanya dapat mengelola antrian kelas ini.";await refreshStaff();subscribe();}
}
function subscribe(){
 if(channel)db.removeChannel(channel);
 channel=db.channel("sira-live").on("postgres_changes",{event:"*",schema:"public",table:"queue_entries"},()=>{if(profile?.role==="admin")refreshAdmin();else refreshStaff();}).subscribe();
}
async function refreshStaff(){
 const {data,error}=await db.from("queue_entries").select("*,school_classes(level,class_name)").eq("class_id",profile.class_id).order("created_at");
 if(error)return;queue=data||[];
 const waiting=queue.filter(x=>x.status==="waiting");$("waitingCount").textContent=waiting.length;
 current=queue.filter(x=>x.status==="called").slice(-1)[0]||null;
 $("currentNumber").textContent=current?.queue_number||"—";
 $("currentStudent").textContent=current?current.student_name:"Belum ada nomor dipanggil";
 $("queueRows").innerHTML=queue.map(x=>`<tr><td><b>${esc(x.queue_number)}</b></td><td>${esc(x.student_name)}</td><td>${esc(x.parent_name)}</td><td>${esc(x.status)}</td></tr>`).join("");
}
async function updateStatus(id,status){
 const {error}=await db.from("queue_entries").update({status}).eq("id",id);if(error)alert(error.message);await refreshStaff();
}
$("nextBtn").onclick=async()=>{
 const next=queue.find(x=>x.status==="waiting");if(!next){alert("Belum ada antrian yang menunggu di kelas ini.");return;}
 if(current)await updateStatus(current.id,"served");
 await updateStatus(next.id,"called");current=next; speak(next.queue_number);
};
$("repeatBtn").onclick=()=>{if(current)speak(current.queue_number);};
$("doneBtn").onclick=()=>{if(current)updateStatus(current.id,"served");};
$("skipBtn").onclick=()=>{if(current)updateStatus(current.id,"skipped");};
function speak(number){if(!("speechSynthesis" in window)){alert("Browser ini tidak mendukung suara.");return;}speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(number.split("").join(" "));u.lang="id-ID";u.rate=.85;speechSynthesis.speak(u);}
async function refreshAdmin(){
 const {data,error}=await db.from("queue_entries").select("*,school_classes(level,class_name)").order("created_at");
 if(error){alert(error.message);return;}queue=data||[];
 $("totalCount").textContent=queue.length;$("servedCount").textContent=queue.filter(x=>x.status==="served").length;$("pendingCount").textContent=queue.filter(x=>x.status==="waiting").length;
 $("adminRows").innerHTML=queue.map(x=>`<tr><td><b>${esc(x.queue_number)}</b></td><td>${esc(x.student_name)}</td><td>${esc(x.parent_name)}</td><td>${esc(x.school_classes?.level)} ${esc(x.school_classes?.class_name)}</td><td>${esc(x.status)}</td><td>${new Date(x.created_at).toLocaleString("id-ID")}</td></tr>`).join("");
}
function makeQr(){if(!$("qrcode").children.length)new QRCode($("qrcode"),{text:location.href.split("#")[0],width:190,height:190});}
$("downloadCsv").onclick=()=>{
 const rows=[["Nomor Antrian","Nama Siswa","Nama Orang Tua/Wali","Jenjang","Kelas","Status","Waktu"]];
 queue.forEach(x=>rows.push([x.queue_number,x.student_name,x.parent_name,x.school_classes?.level,x.school_classes?.class_name,x.status,x.created_at]));
 const csv="\uFEFF"+rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(";")).join("\r\n");
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="data-antrian-rapor.csv";a.click();URL.revokeObjectURL(a.href);
};
$("refreshAdmin").onclick=refreshAdmin;
async function logout(){if(channel)db.removeChannel(channel);await db.auth.signOut();profile=null;show("registerView");$("loginView").classList.remove("hidden");}
$("logoutBtn").onclick=logout;$("adminLogout").onclick=logout;
// ===== KELOLA AKUN WALI KELAS =====

async function manageTeacherAccounts(action, extra = {}) {
  const { data: result, error } = await db.functions.invoke(
    "manage-teacher-accounts",
    {
      body: { action, ...extra }
    }
  );

  if (error) {
  let detail = error.message || "Gagal menghubungi server.";
  try {
    const responseBody = await error.context?.json();
    if (responseBody?.error) {
  detail = responseBody.error + " | " + JSON.stringify(responseBody.detail);
}
  } catch {}
  throw new Error(detail);
}

  if (result?.error) {
    throw new Error(result.error);
  }

  return result;
}

async function loadTeacherClasses() {
  const { data, error } = await db
    .from("school_classes")
    .select("*")
    .order("sort_order");

  if (error) {
    alert("Gagal memuat kelas: " + error.message);
    return;
  }

  $("teacherClassId").innerHTML =
    '<option value="">Pilih kelas</option>' +
    data.map(c =>
      `<option value="${c.id}">${esc(c.level)} · ${esc(c.class_name)}</option>`
    ).join("");
}

async function refreshTeachers() {
  try {
    const result = await manageTeacherAccounts("list");

    $("teacherRows").innerHTML = (result.teachers || []).map(t => `
      <tr>
        <td>${esc(t.email)}</td>
        <td>${esc(t.school_classes?.level)} ${esc(t.school_classes?.class_name)}</td>
        <td>${t.active ? "Aktif" : "Nonaktif"}</td>
        <td>
          <button type="button" class="secondary"
            onclick="changeTeacherPassword('${t.user_id}')">
            Ganti Password
          </button>
          <button type="button" class="secondary"
            onclick="toggleTeacher('${t.user_id}', ${!t.active})">
            ${t.active ? "Nonaktifkan" : "Aktifkan"}
          </button>
        </td>
      </tr>
    `).join("") || '<tr><td colspan="4">Belum ada akun wali kelas.</td></tr>';

  } catch (error) {
    alert("Gagal memuat akun wali kelas: " + error.message);
  }
}

$("teacherForm").addEventListener("submit", async e => {
  e.preventDefault();

  const button = $("createTeacherBtn");
  button.disabled = true;

  try {
    await manageTeacherAccounts("create", {
      email: $("teacherEmail").value.trim(),
      password: $("teacherPassword").value,
      class_id: $("teacherClassId").value
    });

    alert("Akun wali kelas berhasil dibuat.");
    $("teacherForm").reset();
    await refreshTeachers();

  } catch (error) {
    alert("Gagal membuat akun: " + error.message);
  }

  button.disabled = false;
});

async function changeTeacherPassword(userId) {
  const password = prompt("Masukkan password baru (minimal 8 karakter):");

  if (!password) return;

  if (password.length < 8) {
    alert("Password minimal 8 karakter.");
    return;
  }

  try {
    await manageTeacherAccounts("set_password", {
      user_id: userId,
      password
    });

    alert("Password berhasil diganti.");

  } catch (error) {
    alert("Gagal mengganti password: " + error.message);
  }
}

async function toggleTeacher(userId, active) {
  const pertanyaan = active
    ? "Aktifkan kembali akun wali kelas ini?"
    : "Nonaktifkan akun wali kelas ini?";

  if (!confirm(pertanyaan)) return;

  try {
    await manageTeacherAccounts("set_active", {
      user_id: userId,
      active
    });

    alert("Status akun berhasil diubah.");
    await refreshTeachers();

  } catch (error) {
    alert("Gagal mengubah status: " + error.message);
  }
}

$("refreshTeachers").onclick = refreshTeachers;
// Tombol untuk membuka layar monitor sesuai kelas
$("openMonitorBtn").onclick = () => {
  window.open(
    location.origin + location.pathname +
    "?monitor=" + encodeURIComponent(profile.class_id),
    "_blank"
  );
};
