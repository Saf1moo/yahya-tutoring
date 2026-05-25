import { useState, useCallback, useEffect } from "react";
import { supabase } from "./supabase";

const INTERNAL_EMAIL = "user@yahya-tutoring.internal";
const BLUE  = "#3B82F6";
const GREEN = "#22C55E";
const ORANGE= "#F97316";
const RED   = "#EF4444";
const PURP  = "#A855F7";
const WEEK  = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const ALL_DAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const AVATAR_COLORS = ["#3B82F6","#8B5CF6","#EC4899","#F97316","#14B8A6","#F59E0B","#22C55E","#EF4444"];

function fmt$(n) { return "$"+((+n)||0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,","); }
function today() { return new Date().toISOString().slice(0,10); }
function fmtTime(t) {
  if (!t) return "";
  const [h,m] = t.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  return `${h%12||12}:${String(m).padStart(2,"0")} ${ampm}`;
}

function getSchedules(e) {
  if (e?.schedules && Array.isArray(e.schedules)) return e.schedules;
  if (e?.scheduleDay) return [{ day: e.scheduleDay, time: e.scheduleTime||"" }];
  return [];
}
function fmtSchedules(e) {
  const sc = getSchedules(e);
  if (!sc.length) return "No schedule";
  return sc.map(s => s.day ? (s.time ? `${s.day} ${fmtTime(s.time)}` : s.day) : "").filter(Boolean).join(", ") || "No schedule";
}
function matchesToday(e, todayName, todayStr) {
  if (e.rescheduled_to?.date === todayStr) return true;
  if (e.rescheduled_to?.date > todayStr) return false;
  return getSchedules(e).some(s => s.day?.toLowerCase() === todayName.toLowerCase());
}

function Avatar({ name, idx, sz = 32 }) {
  const col = AVATAR_COLORS[idx % AVATAR_COLORS.length];
  const initials = name.trim().split(/\s+/).map(w=>w[0]?.toUpperCase()||"").slice(0,2).join("");
  return <div style={{ width:sz,height:sz,borderRadius:"50%",background:col+"22",border:`1.5px solid ${col}44`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:sz*0.35,fontWeight:700,color:col,flexShrink:0,fontFamily:"system-ui,sans-serif" }}>{initials}</div>;
}
function EmptyState({ icon, title, sub }) {
  return <div style={{ padding:"40px 24px",textAlign:"center" }}><div style={{ fontSize:28,marginBottom:10 }}>{icon}</div><div style={{ fontSize:14,fontWeight:500,color:"var(--fg2)",marginBottom:4 }}>{title}</div>{sub&&<div style={{ fontSize:12,color:"var(--fg2)" }}>{sub}</div>}</div>;
}
function StatCard({ label, value, color, sub }) {
  return (
    <div style={{ background:"var(--surf)",border:"0.5px solid var(--bord)",borderRadius:10,padding:"14px 16px",borderLeft:color?`3px solid ${color}`:"none" }}>
      <div style={{ fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:6 }}>{label}</div>
      <div style={{ fontSize:20,fontWeight:700,color:color||"var(--fg)",fontVariantNumeric:"tabular-nums" }}>{value}</div>
      {sub&&<div style={{ fontSize:11,color:"var(--fg2)",marginTop:3 }}>{sub}</div>}
    </div>
  );
}

const S = {
  wrap: { display:"flex",minHeight:"100vh",background:"var(--bg)",color:"var(--fg)",fontFamily:"'Inter',system-ui,sans-serif" },
  sidebar: { width:220,flexShrink:0,background:"var(--surf)",borderRight:"0.5px solid var(--bord)",display:"flex",flexDirection:"column",height:"100vh",position:"sticky",top:0,overflow:"hidden" },
  sidebarMob: { position:"fixed",top:0,left:0,height:"100vh",width:220,background:"var(--surf)",borderRight:"0.5px solid var(--bord)",display:"flex",flexDirection:"column",zIndex:200,transition:"transform 0.2s" },
  overlay: { position:"fixed",inset:0,background:"rgba(0,0,0,0.7)",zIndex:300,display:"flex",alignItems:"center",justifyContent:"center",padding:16 },
  main: { flex:1,minWidth:0,overflowY:"auto" },
  content: { padding:"28px 28px",maxWidth:900,margin:"0 auto" },
  contentMob: { padding:"20px 16px" },
  logo: { padding:"20px 16px 12px",fontSize:16,fontWeight:800,letterSpacing:"-0.03em",color:"var(--fg)" },
  navBtn: { display:"flex",alignItems:"center",gap:10,padding:"8px 14px",margin:"1px 8px",borderRadius:8,border:"none",background:"transparent",color:"var(--fg2)",fontSize:13,fontWeight:500,cursor:"pointer",textAlign:"left",width:"calc(100% - 16px)",fontFamily:"inherit",transition:"background 0.1s" },
  navIcon: { fontSize:14,width:18,textAlign:"center",flexShrink:0 },
  card: { background:"var(--surf)",border:"0.5px solid var(--bord)",borderRadius:12,padding:16,marginBottom:0 },
  input: { width:"100%",background:"var(--bg)",border:"0.5px solid var(--bord)",borderRadius:7,padding:"9px 12px",color:"var(--fg)",fontSize:13,fontFamily:"inherit",outline:"none" },
  select: { width:"100%",background:"var(--bg)",border:"0.5px solid var(--bord)",borderRadius:7,padding:"9px 12px",color:"var(--fg)",fontSize:13,fontFamily:"inherit",outline:"none",cursor:"pointer" },
  primaryBtn: { width:"100%",background:BLUE,color:"#fff",border:"none",borderRadius:8,padding:"10px 16px",fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit",display:"flex",alignItems:"center",justifyContent:"center",gap:6 },
  linkBtn: { background:"none",border:"none",color:BLUE,fontSize:12,cursor:"pointer",fontFamily:"inherit",padding:"2px 4px",fontWeight:500 },
  modalBox: { background:"var(--surf)",border:"0.5px solid var(--bord)",borderRadius:14,padding:24,width:"100%",maxWidth:460,maxHeight:"90vh",overflowY:"auto" },
  modalTitle: { fontSize:16,fontWeight:700,marginBottom:16,letterSpacing:"-0.02em" },
  formRow: { display:"flex",flexDirection:"column",gap:5 },
  formLabel: { fontSize:11,fontWeight:600,color:"var(--fg2)",textTransform:"uppercase",letterSpacing:"0.06em" },
  deleteBtn: { background:"none",border:"0.5px solid rgba(248,113,113,0.3)",color:"#f87171",borderRadius:7,padding:"8px 14px",fontSize:12,cursor:"pointer",fontFamily:"inherit",fontWeight:500 },
  pageTitle: { fontSize:22,fontWeight:800,letterSpacing:"-0.03em",color:"var(--fg)" },
  topBar: { display:"flex",alignItems:"center",gap:12,padding:"12px 16px",borderBottom:"0.5px solid var(--bord)",background:"var(--surf)" },
  setupWrap: { minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:"#0d0d0f",padding:24 },
  setupCard: { background:"#0a0a0c",border:"0.5px solid #1a1a1e",borderRadius:16,padding:32,width:"100%",maxWidth:380,display:"flex",flexDirection:"column",gap:12 },
  setupTitle: { fontSize:22,fontWeight:800,letterSpacing:"-0.03em",textAlign:"center",color:"#e8e8e8" },
  setupSub: { fontSize:13,color:"#555",textAlign:"center",lineHeight:1.6 },
};

export default function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [pinInput, setPinInput] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [isNewUser, setIsNewUser] = useState(false);
  const [authError, setAuthError] = useState("");

  const [view, setView] = useState("dashboard");
  const [groupId, setGroupId] = useState(null);
  const [oneOneId, setOneOneId] = useState(null);
  const [students, setStudents] = useState([]);
  const [groups, setGroups] = useState([]);
  const [members, setMembers] = useState([]);
  const [oneOnes, setOneOnes] = useState([]);
  const [payments, setPayments] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState(null);
  const [draft, setDraft] = useState(null);
  const [editId, setEditId] = useState(null);
  const [memberGroupId, setMemberGroupId] = useState(null);
  const [payTarget, setPayTarget] = useState(null);
  const [reschedTarget, setReschedTarget] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [classTarget, setClassTarget] = useState(null);
  const [err, setErr] = useState("");
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    document.documentElement.style.setProperty("--bg","#0d0d0f");
    document.documentElement.style.setProperty("--surf","#0a0a0c");
    document.documentElement.style.setProperty("--bord","#1a1a1e");
    document.documentElement.style.setProperty("--fg","#e8e8e8");
    document.documentElement.style.setProperty("--fg2","#555");
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    let done = false;
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      done = true; setSession(s); setAuthLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (!done) return;
      setAuthLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  const uid = () => session?.user?.id;

  const loadData = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      const id = session.user.id;
      const [{ data: s }, { data: g }, { data: m }, { data: o }, { data: p }, { data: ss }] = await Promise.all([
        supabase.from("business_students").select("*").eq("user_id",id).order("name"),
        supabase.from("business_groups").select("*").eq("user_id",id).order("name"),
        supabase.from("business_group_members").select("*").eq("user_id",id),
        supabase.from("business_oneone").select("*").eq("user_id",id).order("student_name"),
        supabase.from("business_payments").select("*").eq("user_id",id).order("created_at",{ascending:false}),
        supabase.from("business_sessions").select("*").eq("user_id",id).order("date",{ascending:false}),
      ]);
      setStudents(s||[]); setGroups(g||[]); setMembers(m||[]);
      setOneOnes(o||[]); setPayments(p||[]); setSessions(ss||[]);
    } finally { setLoading(false); }
  }, [session]);

  useEffect(() => { if (session) loadData(); }, [session, loadData]);

  // ── Auth ──────────────────────────────────────────────────────────────────
  const handlePinLogin = async () => {
    const pin = pinInput.trim();
    if (pin.length < 4) { setAuthError("PIN must be at least 4 digits"); return; }
    setAuthError("");
    const { error } = await supabase.auth.signInWithPassword({ email: INTERNAL_EMAIL, password: pin });
    if (!error) return;
    if (error.message.toLowerCase().includes("invalid login credentials")) {
      if (!isNewUser) { setIsNewUser(true); setPinConfirm(""); return; }
      if (pinConfirm !== pin) { setAuthError("PINs don't match"); setPinConfirm(""); return; }
      const { error: signUpErr } = await supabase.auth.signUp({ email: INTERNAL_EMAIL, password: pin });
      if (signUpErr) { setAuthError(signUpErr.message); return; }
      await supabase.auth.signInWithPassword({ email: INTERNAL_EMAIL, password: pin });
    } else { setAuthError("Incorrect PIN"); }
  };

  const handleLock = async () => {
    await supabase.auth.signOut();
    setSession(null); setPinInput(""); setPinConfirm(""); setAuthError(""); setIsNewUser(false);
  };

  // ── Navigation ────────────────────────────────────────────────────────────
  function goTo(v, opts = {}) {
    if (opts.groupId !== undefined) setGroupId(opts.groupId);
    if (opts.oneOneId !== undefined) setOneOneId(opts.oneOneId);
    setView(v);
    if (isMobile) setSidebarOpen(false);
  }

  // ── Modals ────────────────────────────────────────────────────────────────
  function openModal(type, d, id = null) { setDraft(d); setEditId(id); setErr(""); setModal(type); }
  function closeModal() { setModal(null); setDraft(null); setEditId(null); setErr(""); }

  // ── CRUD ──────────────────────────────────────────────────────────────────
  async function saveStudent() {
    if (!draft?.name?.trim()) { setErr("Name required"); return; }
    if (!draft?.school?.trim()) { setErr("School required"); return; }
    const row = { user_id: uid(), name: draft.name.trim(), school: draft.school.trim(), enrolled_classes: draft.enrolled_classes||"" };
    if (editId) await supabase.from("business_students").update(row).eq("id", editId);
    else await supabase.from("business_students").insert(row);
    closeModal(); loadData();
  }
  async function deleteStudent(id) {
    await supabase.from("business_students").delete().eq("id", id);
    loadData();
  }

  async function saveGroup() {
    if (!draft?.name?.trim()) { setErr("Name required"); return; }
    const row = { user_id: uid(), name: draft.name.trim(), schedules: (draft.schedules||[]).filter(s=>s.day), status: draft.status||"active", rescheduled_to: draft.rescheduled_to||null };
    if (editId) await supabase.from("business_groups").update(row).eq("id", editId);
    else await supabase.from("business_groups").insert(row);
    closeModal(); loadData();
  }
  async function deleteGroup(id) {
    await supabase.from("business_group_members").delete().eq("group_id", id);
    await supabase.from("business_groups").delete().eq("id", id);
    loadData();
  }

  async function saveMember() {
    if (!draft?.student_name?.trim()) { setErr("Name required"); return; }
    if (!draft?.rate && draft?.rate !== 0) { setErr("Rate required"); return; }
    const row = { user_id: uid(), group_id: memberGroupId, student_name: draft.student_name.trim(), rate: +draft.rate||0, classes_attended: +draft.classes_attended||0, total_paid: +draft.total_paid||0 };
    if (editId) await supabase.from("business_group_members").update(row).eq("id", editId);
    else await supabase.from("business_group_members").insert(row);
    closeModal(); loadData();
  }
  async function deleteMember(id) {
    await supabase.from("business_group_members").delete().eq("id", id);
    loadData();
  }

  async function saveOneOne() {
    if (!draft?.student_name?.trim()) { setErr("Name required"); return; }
    if (!draft?.subject?.trim()) { setErr("Subject required"); return; }
    const row = { user_id: uid(), student_name: draft.student_name.trim(), subject: draft.subject.trim(), rate: +draft.rate||0, schedules: (draft.schedules||[]).filter(s=>s.day), status: draft.status||"active", classes_attended: +draft.classes_attended||0, total_paid: +draft.total_paid||0, rescheduled_to: draft.rescheduled_to||null };
    if (editId) await supabase.from("business_oneone").update(row).eq("id", editId);
    else await supabase.from("business_oneone").insert(row);
    closeModal(); loadData();
  }
  async function deleteOneOne(id) {
    await supabase.from("business_payments").delete().eq("target_id", id);
    await supabase.from("business_sessions").delete().eq("target_id", id);
    await supabase.from("business_oneone").delete().eq("id", id);
    loadData();
  }

  function addClass(type, id, name) {
    setClassTarget({ type, id, name });
    openModal("addclass", { date: today(), note: "" });
  }
  async function saveClass() {
    const t = classTarget;
    if (!t || !draft?.date) { setErr("Date required"); return; }
    setErr("");
    await supabase.from("business_sessions").insert({ user_id: uid(), target_type: t.type, target_id: t.id, date: draft.date, note: draft.note||"" });
    if (t.type === "group") {
      const gm = members.filter(m => m.group_id === t.id);
      if (gm.length) await Promise.all(gm.map(m => supabase.from("business_group_members").update({ classes_attended: m.classes_attended+1 }).eq("id", m.id)));
    } else {
      const oo = oneOnes.find(o => o.id === t.id);
      if (oo) await supabase.from("business_oneone").update({ classes_attended: oo.classes_attended+1 }).eq("id", t.id);
    }
    setModal(null); setDraft(null); setClassTarget(null); setErr("");
    loadData();
  }

  async function savePayment() {
    const t = payTarget;
    if (!t) return;
    const amount = t.isCustom ? (+draft?.custom_amount||0) : t.rate;
    if (!amount || amount <= 0) { setErr("Amount must be > 0"); return; }
    if (!draft?.date) { setErr("Date required"); return; }
    setErr("");
    await supabase.from("business_payments").insert({ user_id: uid(), target_id: t.targetId, target_type: t.targetType, group_id: t.groupId||null, student_name: t.studentName, amount, date: draft.date, is_custom: t.isCustom, note: draft.note||"" });
    if (t.targetType === "groupMember") {
      const m = members.find(x => x.id === t.targetId);
      if (m) await supabase.from("business_group_members").update({ total_paid: m.total_paid+amount }).eq("id", t.targetId);
    } else {
      const oo = oneOnes.find(x => x.id === t.targetId);
      if (oo) await supabase.from("business_oneone").update({ total_paid: oo.total_paid+amount }).eq("id", t.targetId);
    }
    setModal(null); setDraft(null); setPayTarget(null); setErr("");
    loadData();
  }

  async function saveReschedule() {
    const t = reschedTarget;
    if (!t || !draft?.date) { setErr("Date required"); return; }
    if (draft.date < today()) { setErr("Date must be today or future"); return; }
    const table = t.targetType === "group" ? "business_groups" : "business_oneone";
    await supabase.from(table).update({ rescheduled_to: { date: draft.date, time: draft.time||"" } }).eq("id", t.targetId);
    closeModal(); loadData();
  }
  async function clearReschedule(type, id) {
    const table = type === "group" ? "business_groups" : "business_oneone";
    await supabase.from(table).update({ rescheduled_to: null }).eq("id", id);
    loadData();
  }

  function exportCSV() {
    const rows = [["Type","Name","Subject","Rate","Classes","Paid","Overdue","Status"]];
    for (const g of groups) {
      const gm = members.filter(m => m.group_id === g.id);
      for (const m of gm) {
        const owed = m.classes_attended*m.rate;
        const overdue = Math.max(0,owed-m.total_paid);
        rows.push(["Group Member",m.student_name,g.name,m.rate,m.classes_attended,m.total_paid,overdue,g.status]);
      }
    }
    for (const o of oneOnes) {
      const overdue = Math.max(0,o.classes_attended*o.rate-o.total_paid);
      rows.push(["1-on-1",o.student_name,o.subject,o.rate,o.classes_attended,o.total_paid,overdue,o.status]);
    }
    const csv = rows.map(r => r.map(c => `"${c}"`).join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
    a.download = `yahya-tutoring-${today()}.csv`; a.click();
  }

  // ── Render helpers ────────────────────────────────────────────────────────
  const Btn = ({ children, style, ...p }) => (
    <button style={{ border:"0.5px solid var(--bord)",background:"rgba(255,255,255,0.04)",color:"var(--fg)",borderRadius:7,padding:"7px 12px",fontSize:12,fontWeight:500,cursor:"pointer",display:"inline-flex",alignItems:"center",gap:5,fontFamily:"inherit",transition:"background 0.1s",...style }} {...p}>{children}</button>
  );
  const PrimBtn = ({ children, style, ...p }) => (
    <button style={{ background:BLUE,color:"#fff",border:"none",borderRadius:7,padding:"7px 12px",fontSize:12,fontWeight:600,cursor:"pointer",display:"inline-flex",alignItems:"center",gap:5,fontFamily:"inherit",...style }} {...p}>{children}</button>
  );

  // ── Auth screens ──────────────────────────────────────────────────────────
  if (authLoading) return (
    <div style={S.setupWrap}>
      <div style={{ color:"#555",fontSize:14 }}>Loading…</div>
    </div>
  );

  if (!session) return (
    <div style={S.setupWrap}>
      <div style={S.setupCard}>
        <div style={{ fontSize:32,textAlign:"center" }}>💼</div>
        <h1 style={S.setupTitle}>Yahya Tutoring</h1>
        <p style={S.setupSub}>{isNewUser ? "No account found. Choose a 4–8 digit PIN to create one." : "Enter your PIN to access your class data."}</p>
        <input style={{ ...S.input,textAlign:"center",fontSize:22,letterSpacing:"0.3em" }} type="password" inputMode="numeric" maxLength={8} placeholder="• • • •" value={pinInput} onChange={e => { setPinInput(e.target.value.replace(/\D/g,"")); setAuthError(""); }} onKeyDown={e => { if (e.key==="Enter" && !isNewUser) handlePinLogin(); }} autoFocus />
        {isNewUser && <input style={{ ...S.input,textAlign:"center",fontSize:22,letterSpacing:"0.3em" }} type="password" inputMode="numeric" maxLength={8} placeholder="Confirm PIN" value={pinConfirm} onChange={e => { setPinConfirm(e.target.value.replace(/\D/g,"")); setAuthError(""); }} onKeyDown={e => { if (e.key==="Enter") handlePinLogin(); }} />}
        {authError && <div style={{ fontSize:12,color:"#f87171",textAlign:"center" }}>{authError}</div>}
        <button style={{ ...S.primaryBtn }} onClick={handlePinLogin}>{isNewUser ? "Create account" : "Unlock"}</button>
        {isNewUser && <button style={{ ...S.primaryBtn,background:"transparent",color:"var(--fg2)",border:"none" }} onClick={() => { setIsNewUser(false); setAuthError(""); setPinConfirm(""); }}>← Back</button>}
      </div>
    </div>
  );

  // ── Main app ──────────────────────────────────────────────────────────────
  const todayStr = today();
  const todayName = ALL_DAYS[new Date().getDay()];
  const todayGroups = groups.filter(g => matchesToday(g, todayName, todayStr));
  const todayOneOnes = oneOnes.filter(o => matchesToday(o, todayName, todayStr));
  const totalOwed = members.reduce((t,m) => t+Math.max(0,m.classes_attended*m.rate-m.total_paid),0)
    + oneOnes.reduce((t,o) => t+Math.max(0,o.classes_attended*o.rate-o.total_paid),0);
  const totalEarned = members.reduce((t,m) => t+m.total_paid,0) + oneOnes.reduce((t,o) => t+o.total_paid,0);

  const NAV = [
    { id:"dashboard", icon:"◉", label:"Dashboard" },
    { id:"groups",    icon:"👥", label:"Group Classes" },
    { id:"oneone",    icon:"👤", label:"One-on-One" },
    { id:"schedule",  icon:"📅", label:"Schedule" },
    { id:"students",  icon:"✎",  label:"Students" },
    { id:"records",   icon:"★",  label:"Records" },
  ];

  const sidebarContent = (
    <>
      <div style={S.logo}>💼 Yahya Tutoring</div>
      <nav style={{ flex:1,overflowY:"auto",paddingBottom:8 }}>
        {NAV.map(n => {
          const active = view === n.id || (n.id==="groups" && view==="group-detail") || (n.id==="oneone" && view==="oneone-detail");
          return <button key={n.id} style={{ ...S.navBtn, background:active?BLUE+"18":"transparent", color:active?"var(--fg)":"var(--fg2)", fontWeight:active?600:500 }} onClick={() => goTo(n.id)}>
            <span style={{ ...S.navIcon, color:active?BLUE:"var(--fg2)" }}>{n.icon}</span>
            <span>{n.label}</span>
            {active && <div style={{ width:3,height:16,background:BLUE,borderRadius:2,marginLeft:"auto" }} />}
          </button>;
        })}
      </nav>
      <div style={{ padding:"8px 8px 16px",borderTop:"0.5px solid var(--bord)" }}>
        <button style={{ ...S.navBtn, color:"var(--fg2)" }} onClick={handleLock}>
          <span style={S.navIcon}>🔒</span><span>Lock</span>
        </button>
      </div>
    </>
  );

  return (
    <div style={S.wrap}>
      {/* Sidebar — desktop */}
      {!isMobile && <aside style={S.sidebar}>{sidebarContent}</aside>}

      {/* Sidebar — mobile overlay */}
      {isMobile && sidebarOpen && <div style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",zIndex:199 }} onClick={() => setSidebarOpen(false)} />}
      {isMobile && <aside style={{ ...S.sidebarMob, transform: sidebarOpen?"translateX(0)":"translateX(-100%)" }}>{sidebarContent}</aside>}

      <main style={S.main}>
        {/* Mobile top bar */}
        {isMobile && (
          <div style={S.topBar}>
            <button style={{ background:"none",border:"none",color:"var(--fg)",fontSize:20,cursor:"pointer",padding:2 }} onClick={() => setSidebarOpen(v=>!v)}>☰</button>
            <span style={{ fontWeight:700,fontSize:15 }}>Yahya Tutoring</span>
          </div>
        )}

        <div style={isMobile ? S.contentMob : S.content}>
          {loading && <div style={{ color:"var(--fg2)",fontSize:13,marginBottom:16 }}>Loading…</div>}

          {/* ── DASHBOARD ── */}
          {view === "dashboard" && (<>
            <div style={{ display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:20,flexWrap:"wrap",gap:10 }}>
              <div>
                <h2 style={{ ...S.pageTitle,marginBottom:2 }}>Dashboard</h2>
                <div style={{ fontSize:12,color:"var(--fg2)" }}>Today is {todayName}</div>
              </div>
              <div style={{ display:"flex",gap:6,flexWrap:"wrap" }}>
                <Btn onClick={() => openModal("student",{name:"",school:"",enrolled_classes:""})}>+ Student</Btn>
                <Btn onClick={() => openModal("group",{name:"",schedules:[{day:"",time:""}],status:"active"})}>+ Group</Btn>
                <PrimBtn onClick={() => openModal("oneone",{student_name:"",subject:"",rate:"",schedules:[{day:"",time:""}],status:"active",classes_attended:0,total_paid:0})}>+ 1-on-1</PrimBtn>
              </div>
            </div>
            <div style={{ display:"grid",gridTemplateColumns:isMobile?"1fr 1fr":"repeat(4,1fr)",gap:10,marginBottom:18 }}>
              <StatCard label="Today's Classes" value={todayGroups.length+todayOneOnes.length} sub={todayName} />
              <StatCard label="Outstanding" value={fmt$(totalOwed)} color={totalOwed>0?ORANGE:GREEN} sub="Unpaid balance" />
              <StatCard label="Collected" value={fmt$(totalEarned)} color={GREEN} sub="All time" />
              <StatCard label="Students" value={students.length} color={BLUE} sub="Total roster" />
            </div>

            {todayGroups.length===0 && todayOneOnes.length===0 ? (
              <div style={{ ...S.card,textAlign:"center",padding:"48px 24px",marginBottom:16 }}>
                <div style={{ fontSize:28,marginBottom:10 }}>📅</div>
                <div style={{ fontSize:14,fontWeight:500,color:"var(--fg2)" }}>No classes today ({todayName})</div>
              </div>
            ) : (
              <>
                <div style={{ fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:10 }}>Today · {todayGroups.length+todayOneOnes.length} class{todayGroups.length+todayOneOnes.length!==1?"es":""}</div>
                <div style={{ display:"grid",gridTemplateColumns:isMobile?"1fr":"repeat(auto-fill,minmax(280px,1fr))",gap:12,marginBottom:20 }}>
                  {todayGroups.map(g => {
                    const gm = members.filter(m => m.group_id===g.id);
                    const overdue = gm.reduce((t,m) => t+Math.max(0,m.classes_attended*m.rate-m.total_paid),0);
                    return (
                      <div key={g.id} style={{ ...S.card,cursor:"pointer",borderLeft:`3px solid ${BLUE}` }} onClick={() => goTo("group-detail",{groupId:g.id})}>
                        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8 }}>
                          <div><div style={{ fontSize:14,fontWeight:600 }}>{g.name}</div><div style={{ fontSize:11,color:"var(--fg2)",marginTop:2 }}>{g.rescheduled_to?.date===todayStr?`Rescheduled · ${fmtTime(g.rescheduled_to.time)}`:fmtSchedules(g)}</div></div>
                          <span style={{ fontSize:11,fontWeight:600,color:overdue>0?ORANGE:GREEN,background:(overdue>0?ORANGE:GREEN)+"18",padding:"2px 8px",borderRadius:5,flexShrink:0 }}>{overdue>0?`${fmt$(overdue)} due`:"Paid"}</span>
                        </div>
                        <div style={{ fontSize:11,color:"var(--fg2)",marginBottom:10 }}>{gm.length} student{gm.length!==1?"s":""}</div>
                        <div style={{ display:"flex",gap:6,borderTop:"0.5px solid var(--bord)",paddingTop:10 }}>
                          <Btn style={{ flex:1,justifyContent:"center" }} onClick={e => { e.stopPropagation(); addClass("group",g.id,g.name); }}>+ Class</Btn>
                          <Btn style={{ flex:1,justifyContent:"center" }} onClick={e => { e.stopPropagation(); setReschedTarget({targetType:"group",targetId:g.id,name:g.name}); openModal("reschedule",{date:g.rescheduled_to?.date||"",time:g.rescheduled_to?.time||""}); }}>Reschedule</Btn>
                          <PrimBtn style={{ flex:1,justifyContent:"center" }} onClick={e => { e.stopPropagation(); goTo("group-detail",{groupId:g.id}); }}>View →</PrimBtn>
                        </div>
                      </div>
                    );
                  })}
                  {todayOneOnes.map(o => {
                    const overdue = Math.max(0,o.classes_attended*o.rate-o.total_paid);
                    return (
                      <div key={o.id} style={{ ...S.card,cursor:"pointer",borderLeft:`3px solid ${PURP}` }} onClick={() => goTo("oneone-detail",{oneOneId:o.id})}>
                        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8 }}>
                          <div><div style={{ fontSize:14,fontWeight:600 }}>{o.student_name}</div><div style={{ fontSize:11,color:"var(--fg2)",marginTop:2 }}>{o.subject} · {fmtSchedules(o)}</div></div>
                          <span style={{ fontSize:11,fontWeight:600,color:overdue>0?ORANGE:GREEN,background:(overdue>0?ORANGE:GREEN)+"18",padding:"2px 8px",borderRadius:5,flexShrink:0 }}>{overdue>0?`${fmt$(overdue)} due`:"Paid"}</span>
                        </div>
                        <div style={{ fontSize:11,color:"var(--fg2)",marginBottom:10 }}>{fmt$(o.rate)}/class</div>
                        <div style={{ display:"flex",gap:6,borderTop:"0.5px solid var(--bord)",paddingTop:10 }}>
                          <Btn style={{ flex:1,justifyContent:"center" }} onClick={e => { e.stopPropagation(); addClass("oneone",o.id,o.student_name); }}>+ Class</Btn>
                          <Btn style={{ flex:1,justifyContent:"center" }} onClick={e => { e.stopPropagation(); setReschedTarget({targetType:"oneone",targetId:o.id,name:o.student_name}); openModal("reschedule",{date:o.rescheduled_to?.date||"",time:o.rescheduled_to?.time||""}); }}>Reschedule</Btn>
                          <PrimBtn style={{ flex:1,justifyContent:"center" }} onClick={e => { e.stopPropagation(); goTo("oneone-detail",{oneOneId:o.id}); }}>View →</PrimBtn>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8 }}>
              <div style={{ fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase",letterSpacing:"0.08em" }}>Students</div>
              <button style={S.linkBtn} onClick={() => goTo("students")}>All →</button>
            </div>
            {students.length === 0 ? (
              <div style={S.card}><EmptyState icon="👤" title="No students yet" sub="Add your first student above." /></div>
            ) : (
              <div style={{ ...S.card,padding:0,overflow:"hidden" }}>
                <table style={{ width:"100%",borderCollapse:"collapse",fontSize:13 }}>
                  <thead><tr style={{ borderBottom:"0.5px solid var(--bord)" }}>
                    {["Name","School","Total Due",""].map(h => <th key={h} style={{ textAlign:"left",padding:"9px 14px",fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase",letterSpacing:"0.07em" }}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {students.slice(0,5).map((s,i) => {
                      const sm = members.filter(m => m.student_name===s.name);
                      const so = oneOnes.filter(o => o.student_name===s.name);
                      const due = sm.reduce((t,m) => t+Math.max(0,m.classes_attended*m.rate-m.total_paid),0)+so.reduce((t,o) => t+Math.max(0,o.classes_attended*o.rate-o.total_paid),0);
                      return <tr key={s.id} style={{ borderBottom:"0.5px solid var(--bord)" }}>
                        <td style={{ padding:"10px 14px" }}><div style={{ display:"flex",alignItems:"center",gap:8 }}><Avatar name={s.name} idx={i} sz={26} /><span style={{ fontWeight:500 }}>{s.name}</span></div></td>
                        <td style={{ padding:"10px 14px",color:"var(--fg2)",fontSize:12 }}>{s.school||"—"}</td>
                        <td style={{ padding:"10px 14px",fontWeight:600,color:due>0?RED:GREEN,fontVariantNumeric:"tabular-nums" }}>{fmt$(due)}</td>
                        <td style={{ padding:"10px 14px",textAlign:"right" }}><button style={S.linkBtn} onClick={() => openModal("student",{name:s.name,school:s.school||"",enrolled_classes:s.enrolled_classes||""},s.id)}>Edit</button></td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>)}

          {/* ── STUDENTS ── */}
          {view === "students" && (<>
            <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20 }}>
              <h2 style={S.pageTitle}>Students</h2>
              <PrimBtn onClick={() => openModal("student",{name:"",school:"",enrolled_classes:""})}>+ Add Student</PrimBtn>
            </div>
            {students.length===0 ? <div style={S.card}><EmptyState icon="👤" title="No students yet" sub="Add your first student." /></div> : (
              <div style={{ ...S.card,padding:0,overflow:"auto" }}>
                <table style={{ width:"100%",borderCollapse:"collapse",fontSize:13,minWidth:500 }}>
                  <thead><tr style={{ borderBottom:"0.5px solid var(--bord)",background:"rgba(255,255,255,0.02)" }}>
                    {["Name","School","Classes","Group Due","1-on-1 Due","Total Due",""].map(h => <th key={h} style={{ textAlign:"left",padding:"9px 14px",fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase",letterSpacing:"0.06em" }}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {students.map((s,i) => {
                      const sm = members.filter(m => m.student_name===s.name);
                      const so = oneOnes.filter(o => o.student_name===s.name);
                      const gDue = sm.reduce((t,m) => t+Math.max(0,m.classes_attended*m.rate-m.total_paid),0);
                      const oDue = so.reduce((t,o) => t+Math.max(0,o.classes_attended*o.rate-o.total_paid),0);
                      return <tr key={s.id} style={{ borderBottom:"0.5px solid var(--bord)" }}>
                        <td style={{ padding:"10px 14px" }}><div style={{ display:"flex",alignItems:"center",gap:8 }}><Avatar name={s.name} idx={i} sz={26} /><span style={{ fontWeight:500 }}>{s.name}</span></div></td>
                        <td style={{ padding:"10px 14px",color:"var(--fg2)" }}>{s.school||"—"}</td>
                        <td style={{ padding:"10px 14px",color:"var(--fg2)",fontSize:12 }}>{s.enrolled_classes||"—"}</td>
                        <td style={{ padding:"10px 14px",fontVariantNumeric:"tabular-nums",color:gDue>0?RED:GREEN }}>{fmt$(gDue)}</td>
                        <td style={{ padding:"10px 14px",fontVariantNumeric:"tabular-nums",color:oDue>0?RED:GREEN }}>{fmt$(oDue)}</td>
                        <td style={{ padding:"10px 14px",fontWeight:700,fontVariantNumeric:"tabular-nums",color:(gDue+oDue)>0?RED:GREEN }}>{fmt$(gDue+oDue)}</td>
                        <td style={{ padding:"10px 14px",textAlign:"right" }}>
                          <div style={{ display:"flex",gap:4,justifyContent:"flex-end" }}>
                            <button style={S.linkBtn} onClick={() => openModal("student",{name:s.name,school:s.school||"",enrolled_classes:s.enrolled_classes||""},s.id)}>Edit</button>
                            <button style={{ ...S.linkBtn,color:"#f87171" }} onClick={() => { setConfirm({title:`Delete ${s.name}?`,msg:"Permanently removes student record.",onConfirm:()=>deleteStudent(s.id)}); setModal("confirm"); }}>Del</button>
                          </div>
                        </td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>)}

          {/* ── GROUPS ── */}
          {view === "groups" && (<>
            <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20 }}>
              <h2 style={S.pageTitle}>Group Classes</h2>
              <PrimBtn onClick={() => openModal("group",{name:"",schedules:[{day:"",time:""}],status:"active"})}>+ Create Group</PrimBtn>
            </div>
            {groups.length===0 ? <div style={S.card}><EmptyState icon="👥" title="No groups yet" sub="Create your first group class." /></div> : (
              <div style={{ display:"grid",gridTemplateColumns:isMobile?"1fr":"repeat(auto-fill,minmax(260px,1fr))",gap:12 }}>
                {groups.map(g => {
                  const gm = members.filter(m => m.group_id===g.id);
                  const collected = gm.reduce((t,m) => t+m.total_paid,0);
                  const overdue = gm.reduce((t,m) => t+Math.max(0,m.classes_attended*m.rate-m.total_paid),0);
                  return (
                    <div key={g.id} style={{ ...S.card,cursor:"pointer",opacity:g.status==="inactive"?0.65:1 }} onClick={() => goTo("group-detail",{groupId:g.id})}>
                      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10 }}>
                        <div>
                          <div style={{ fontSize:14,fontWeight:600,marginBottom:3 }}>{g.name}</div>
                          <div style={{ fontSize:11,color:"var(--fg2)" }}>{fmtSchedules(g)}</div>
                        </div>
                        <span style={{ fontSize:10,fontWeight:600,padding:"1px 6px",borderRadius:4,background:g.status==="inactive"?"rgba(255,255,255,0.06)":GREEN+"18",color:g.status==="inactive"?"var(--fg2)":GREEN,flexShrink:0 }}>{g.status==="inactive"?"Inactive":"Active"}</span>
                      </div>
                      <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,marginTop:10,paddingTop:10,borderTop:"0.5px solid var(--bord)" }}>
                        <div style={{ textAlign:"center" }}><div style={{ fontSize:10,color:"var(--fg2)" }}>Students</div><div style={{ fontWeight:700 }}>{gm.length}</div></div>
                        <div style={{ textAlign:"center" }}><div style={{ fontSize:10,color:"var(--fg2)" }}>Collected</div><div style={{ fontWeight:700,color:GREEN,fontSize:12 }}>{fmt$(collected)}</div></div>
                        <div style={{ textAlign:"center" }}><div style={{ fontSize:10,color:"var(--fg2)" }}>Overdue</div><div style={{ fontWeight:700,color:overdue>0?RED:GREEN,fontSize:12 }}>{fmt$(overdue)}</div></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>)}

          {/* ── GROUP DETAIL ── */}
          {view === "group-detail" && (() => {
            const g = groups.find(x => x.id===groupId);
            if (!g) return <div style={{ color:"var(--fg2)",fontSize:13 }}>Group not found.</div>;
            const gm = members.filter(m => m.group_id===g.id);
            const totalOwedG = gm.reduce((t,m) => t+m.classes_attended*m.rate,0);
            const totalPaidG = gm.reduce((t,m) => t+m.total_paid,0);
            const totalOverdueG = gm.reduce((t,m) => t+Math.max(0,m.classes_attended*m.rate-m.total_paid),0);
            const groupSessions = sessions.filter(s => s.target_type==="group" && s.target_id===g.id);
            return (<>
              <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20,flexWrap:"wrap",gap:10 }}>
                <div>
                  <button style={S.linkBtn} onClick={() => goTo("groups")}>← Groups</button>
                  <h2 style={{ ...S.pageTitle,marginTop:4 }}>{g.name}</h2>
                  <div style={{ fontSize:12,color:"var(--fg2)" }}>{fmtSchedules(g)}{g.status==="inactive"?" · Inactive":""}</div>
                </div>
                <div style={{ display:"flex",gap:6,flexWrap:"wrap",justifyContent:"flex-end" }}>
                  <Btn onClick={() => openModal("group",{name:g.name,schedules:getSchedules(g),status:g.status},g.id)}>Edit</Btn>
                  <Btn onClick={() => { setReschedTarget({targetType:"group",targetId:g.id,name:g.name}); openModal("reschedule",{date:g.rescheduled_to?.date||"",time:g.rescheduled_to?.time||""}); }}>Reschedule</Btn>
                  <Btn onClick={() => { setMemberGroupId(g.id); openModal("member",{student_name:"",rate:"",classes_attended:0,total_paid:0}); }}>+ Member</Btn>
                  <Btn style={{ color:"#f87171",borderColor:"rgba(248,113,113,0.3)" }} onClick={() => { setConfirm({title:`Delete "${g.name}"?`,msg:"Removes group and all members.",onConfirm:()=>{deleteGroup(g.id);goTo("groups");}}); setModal("confirm"); }}>Delete</Btn>
                  <PrimBtn onClick={() => addClass("group",g.id,g.name)}>+ Class</PrimBtn>
                </div>
              </div>
              <div style={{ display:"grid",gridTemplateColumns:isMobile?"1fr 1fr":"repeat(4,1fr)",gap:10,marginBottom:16 }}>
                <StatCard label="Members" value={gm.length} />
                <StatCard label="Total Owed" value={fmt$(totalOwedG)} />
                <StatCard label="Collected" value={fmt$(totalPaidG)} color={GREEN} />
                <StatCard label="Overdue" value={fmt$(totalOverdueG)} color={totalOverdueG>0?RED:GREEN} />
              </div>
              {gm.length===0 ? <div style={S.card}><EmptyState icon="👤" title="No members yet" sub='Click "+ Member" to add students.' /></div> : (
                <div style={{ ...S.card,padding:0,overflow:"auto" }}>
                  <table style={{ width:"100%",borderCollapse:"collapse",fontSize:13,minWidth:560 }}>
                    <thead><tr style={{ borderBottom:"0.5px solid var(--bord)",background:"rgba(255,255,255,0.02)" }}>
                      {["Student","Rate","Classes","Owed","Paid","Overdue",""].map(h => <th key={h} style={{ textAlign:"left",padding:"9px 14px",fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase",letterSpacing:"0.06em" }}>{h}</th>)}
                    </tr></thead>
                    <tbody>
                      {gm.map((m,i) => {
                        const owed = m.classes_attended*m.rate;
                        const overdue = Math.max(0,owed-m.total_paid);
                        return <tr key={m.id} style={{ borderBottom:"0.5px solid var(--bord)" }}>
                          <td style={{ padding:"10px 14px" }}><div style={{ display:"flex",alignItems:"center",gap:8 }}><Avatar name={m.student_name} idx={i} sz={26} /><span style={{ fontWeight:500 }}>{m.student_name}</span></div></td>
                          <td style={{ padding:"10px 14px",fontVariantNumeric:"tabular-nums" }}>{fmt$(m.rate)}</td>
                          <td style={{ padding:"10px 14px",fontWeight:600 }}>{m.classes_attended}</td>
                          <td style={{ padding:"10px 14px",fontVariantNumeric:"tabular-nums" }}>{fmt$(owed)}</td>
                          <td style={{ padding:"10px 14px",color:GREEN,fontVariantNumeric:"tabular-nums" }}>{fmt$(m.total_paid)}</td>
                          <td style={{ padding:"10px 14px",fontWeight:700,color:overdue>0?RED:GREEN,fontVariantNumeric:"tabular-nums" }}>{fmt$(overdue)}</td>
                          <td style={{ padding:"10px 14px",textAlign:"right" }}>
                            <div style={{ display:"flex",gap:4,justifyContent:"flex-end" }}>
                              <PrimBtn style={{ padding:"5px 10px",fontSize:11 }} onClick={() => { setPayTarget({targetId:m.id,targetType:"groupMember",groupId:g.id,studentName:m.student_name,rate:m.rate,isCustom:false}); openModal("payment",{date:todayStr,note:""}); }}>Pay</PrimBtn>
                              <Btn style={{ padding:"5px 10px",fontSize:11 }} onClick={() => { setPayTarget({targetId:m.id,targetType:"groupMember",groupId:g.id,studentName:m.student_name,rate:m.rate,isCustom:true}); openModal("payment",{date:todayStr,note:"",custom_amount:""}); }}>Custom</Btn>
                              <button style={S.linkBtn} onClick={() => { setMemberGroupId(g.id); openModal("member",{student_name:m.student_name,rate:m.rate,classes_attended:m.classes_attended,total_paid:m.total_paid},m.id); }}>Edit</button>
                              <button style={{ ...S.linkBtn,color:"#f87171" }} onClick={() => { setConfirm({title:`Remove ${m.student_name}?`,msg:"Removes member. Payment records remain.",onConfirm:()=>deleteMember(m.id)}); setModal("confirm"); }}>Del</button>
                            </div>
                          </td>
                        </tr>;
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {groupSessions.length > 0 && (
                <div style={{ ...S.card,padding:0,overflow:"auto",marginTop:16 }}>
                  <div style={{ padding:"10px 14px",borderBottom:"0.5px solid var(--bord)",fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase",letterSpacing:"0.06em" }}>Session History ({groupSessions.length})</div>
                  <table style={{ width:"100%",borderCollapse:"collapse",fontSize:13 }}>
                    <thead><tr style={{ borderBottom:"0.5px solid var(--bord)" }}>
                      {["Date","Note"].map(h => <th key={h} style={{ textAlign:"left",padding:"8px 14px",fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase" }}>{h}</th>)}
                    </tr></thead>
                    <tbody>
                      {groupSessions.map(s => <tr key={s.id} style={{ borderBottom:"0.5px solid var(--bord)" }}>
                        <td style={{ padding:"9px 14px",color:"var(--fg2)",whiteSpace:"nowrap" }}>{s.date}</td>
                        <td style={{ padding:"9px 14px" }}>{s.note||"—"}</td>
                      </tr>)}
                    </tbody>
                  </table>
                </div>
              )}
            </>);
          })()}

          {/* ── ONE-ON-ONE LIST ── */}
          {view === "oneone" && (<>
            <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20 }}>
              <h2 style={S.pageTitle}>One-on-One</h2>
              <PrimBtn onClick={() => openModal("oneone",{student_name:"",subject:"",rate:"",schedules:[{day:"",time:""}],status:"active",classes_attended:0,total_paid:0})}>+ Create 1-on-1</PrimBtn>
            </div>
            {oneOnes.length===0 ? <div style={S.card}><EmptyState icon="👤" title="No one-on-one classes yet" sub="Create your first individual class." /></div> : (
              <div style={{ display:"grid",gridTemplateColumns:isMobile?"1fr":"repeat(auto-fill,minmax(260px,1fr))",gap:12 }}>
                {oneOnes.map((o,i) => {
                  const owed = o.classes_attended*o.rate;
                  const overdue = Math.max(0,owed-o.total_paid);
                  return (
                    <div key={o.id} style={{ ...S.card,cursor:"pointer",opacity:o.status==="inactive"?0.65:1 }} onClick={() => goTo("oneone-detail",{oneOneId:o.id})}>
                      <div style={{ display:"flex",justifyContent:"space-between",marginBottom:10 }}>
                        <div style={{ display:"flex",alignItems:"center",gap:10 }}>
                          <Avatar name={o.student_name} idx={i} sz={34} />
                          <div>
                            <div style={{ fontSize:14,fontWeight:600,marginBottom:2 }}>{o.student_name}</div>
                            <div style={{ fontSize:11,color:"var(--fg2)" }}>{o.subject}</div>
                          </div>
                        </div>
                        <span style={{ fontSize:11,fontWeight:600,color:overdue>0?ORANGE:GREEN,background:(overdue>0?ORANGE:GREEN)+"18",padding:"2px 8px",borderRadius:5,flexShrink:0,alignSelf:"flex-start" }}>{overdue>0?`${fmt$(overdue)} due`:"Paid up"}</span>
                      </div>
                      <div style={{ fontSize:11,color:"var(--fg2)",marginBottom:8 }}>{fmtSchedules(o)}</div>
                      <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,paddingTop:10,borderTop:"0.5px solid var(--bord)" }}>
                        <div style={{ textAlign:"center" }}><div style={{ fontSize:10,color:"var(--fg2)" }}>Rate</div><div style={{ fontWeight:700,fontSize:12 }}>{fmt$(o.rate)}</div></div>
                        <div style={{ textAlign:"center" }}><div style={{ fontSize:10,color:"var(--fg2)" }}>Classes</div><div style={{ fontWeight:700 }}>{o.classes_attended}</div></div>
                        <div style={{ textAlign:"center" }}><div style={{ fontSize:10,color:"var(--fg2)" }}>Paid</div><div style={{ fontWeight:700,color:GREEN,fontSize:12 }}>{fmt$(o.total_paid)}</div></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>)}

          {/* ── ONE-ON-ONE DETAIL ── */}
          {view === "oneone-detail" && (() => {
            const o = oneOnes.find(x => x.id===oneOneId);
            if (!o) return <div style={{ color:"var(--fg2)",fontSize:13 }}>Class not found.</div>;
            const owed = o.classes_attended*o.rate;
            const overdue = Math.max(0,owed-o.total_paid);
            const pmts = payments.filter(p => p.target_id===o.id).sort((a,b) => (b.date||"").localeCompare(a.date||""));
            const ooSessions = sessions.filter(s => s.target_type==="oneone" && s.target_id===o.id);
            return (<>
              <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20,flexWrap:"wrap",gap:10 }}>
                <div>
                  <button style={S.linkBtn} onClick={() => goTo("oneone")}>← One-on-One</button>
                  <h2 style={{ ...S.pageTitle,marginTop:4 }}>{o.student_name}</h2>
                  <div style={{ fontSize:12,color:"var(--fg2)" }}>{o.subject} · {fmtSchedules(o)}{o.status==="inactive"?" · Inactive":""}</div>
                </div>
                <div style={{ display:"flex",gap:6,flexWrap:"wrap",justifyContent:"flex-end" }}>
                  <Btn onClick={() => openModal("oneone",{student_name:o.student_name,subject:o.subject,rate:o.rate,schedules:getSchedules(o),status:o.status,classes_attended:o.classes_attended,total_paid:o.total_paid},o.id)}>Edit</Btn>
                  <Btn onClick={() => { setReschedTarget({targetType:"oneone",targetId:o.id,name:o.student_name}); openModal("reschedule",{date:o.rescheduled_to?.date||"",time:o.rescheduled_to?.time||""}); }}>Reschedule</Btn>
                  <Btn onClick={() => { setPayTarget({targetId:o.id,targetType:"oneOnOne",groupId:null,studentName:o.student_name,rate:o.rate,isCustom:false}); openModal("payment",{date:todayStr,note:""}); }}>Add Payment</Btn>
                  <Btn onClick={() => { setPayTarget({targetId:o.id,targetType:"oneOnOne",groupId:null,studentName:o.student_name,rate:o.rate,isCustom:true}); openModal("payment",{date:todayStr,note:"",custom_amount:""}); }}>Custom</Btn>
                  <Btn style={{ color:"#f87171",borderColor:"rgba(248,113,113,0.3)" }} onClick={() => { setConfirm({title:`Delete ${o.student_name}?`,msg:"Removes class and payments.",onConfirm:()=>{deleteOneOne(o.id);goTo("oneone");}}); setModal("confirm"); }}>Delete</Btn>
                  <PrimBtn onClick={() => addClass("oneone",o.id,o.student_name)}>+ Class</PrimBtn>
                </div>
              </div>
              <div style={{ display:"grid",gridTemplateColumns:isMobile?"1fr 1fr":"repeat(4,1fr)",gap:10,marginBottom:16 }}>
                <StatCard label="Rate" value={fmt$(o.rate)+"/class"} />
                <StatCard label="Classes" value={o.classes_attended} />
                <StatCard label="Paid" value={`${fmt$(o.total_paid)} / ${fmt$(owed)}`} color={GREEN} />
                <StatCard label="Overdue" value={fmt$(overdue)} color={overdue>0?RED:GREEN} />
              </div>
              {pmts.length===0 ? (
                <div style={S.card}><EmptyState icon="🧾" title="No payments recorded" sub="Use the buttons above to log a payment." /></div>
              ) : (
                <div style={{ ...S.card,padding:0,overflow:"auto" }}>
                  <div style={{ padding:"10px 14px",borderBottom:"0.5px solid var(--bord)",fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase",letterSpacing:"0.06em" }}>Payment History</div>
                  <table style={{ width:"100%",borderCollapse:"collapse",fontSize:13 }}>
                    <thead><tr style={{ borderBottom:"0.5px solid var(--bord)" }}>
                      {["Date","Amount","Type","Note"].map(h => <th key={h} style={{ textAlign:"left",padding:"8px 14px",fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase" }}>{h}</th>)}
                    </tr></thead>
                    <tbody>
                      {pmts.map(p => <tr key={p.id} style={{ borderBottom:"0.5px solid var(--bord)" }}>
                        <td style={{ padding:"9px 14px",color:"var(--fg2)" }}>{p.date||"—"}</td>
                        <td style={{ padding:"9px 14px",fontWeight:600,color:GREEN,fontVariantNumeric:"tabular-nums" }}>{fmt$(p.amount)}</td>
                        <td style={{ padding:"9px 14px" }}><span style={{ fontSize:10,fontWeight:600,padding:"1px 6px",borderRadius:4,background:p.is_custom?BLUE+"18":GREEN+"18",color:p.is_custom?BLUE:GREEN }}>{p.is_custom?"Custom":"Standard"}</span></td>
                        <td style={{ padding:"9px 14px",color:"var(--fg2)" }}>{p.note||"—"}</td>
                      </tr>)}
                    </tbody>
                  </table>
                </div>
              )}
              {ooSessions.length > 0 && (
                <div style={{ ...S.card,padding:0,overflow:"auto",marginTop:16 }}>
                  <div style={{ padding:"10px 14px",borderBottom:"0.5px solid var(--bord)",fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase",letterSpacing:"0.06em" }}>Session History ({ooSessions.length})</div>
                  <table style={{ width:"100%",borderCollapse:"collapse",fontSize:13 }}>
                    <thead><tr style={{ borderBottom:"0.5px solid var(--bord)" }}>
                      {["Date","Note"].map(h => <th key={h} style={{ textAlign:"left",padding:"8px 14px",fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase" }}>{h}</th>)}
                    </tr></thead>
                    <tbody>
                      {ooSessions.map(s => <tr key={s.id} style={{ borderBottom:"0.5px solid var(--bord)" }}>
                        <td style={{ padding:"9px 14px",color:"var(--fg2)",whiteSpace:"nowrap" }}>{s.date}</td>
                        <td style={{ padding:"9px 14px" }}>{s.note||"—"}</td>
                      </tr>)}
                    </tbody>
                  </table>
                </div>
              )}
            </>);
          })()}

          {/* ── SCHEDULE ── */}
          {view === "schedule" && (<>
            <h2 style={{ ...S.pageTitle,marginBottom:20 }}>Schedule</h2>
            {WEEK.map(day => {
              const dayLow = day.toLowerCase();
              const isToday = dayLow === todayName.toLowerCase();
              const dayGroups = groups.filter(g => getSchedules(g).some(s => s.day?.toLowerCase()===dayLow) && !(g.rescheduled_to?.date >= todayStr));
              const dayOOs = oneOnes.filter(o => getSchedules(o).some(s => s.day?.toLowerCase()===dayLow) && !(o.rescheduled_to?.date >= todayStr));
              const reschedG = groups.filter(g => g.rescheduled_to?.date >= todayStr && new Date(g.rescheduled_to.date+"T12:00").toLocaleDateString("en-US",{weekday:"long"})===day);
              const reschedO = oneOnes.filter(o => o.rescheduled_to?.date >= todayStr && new Date(o.rescheduled_to.date+"T12:00").toLocaleDateString("en-US",{weekday:"long"})===day);
              const items = [
                ...dayGroups.map(g => ({ ...g,_type:"group",_time:(getSchedules(g).find(s=>s.day?.toLowerCase()===dayLow)||{}).time||"" })),
                ...dayOOs.map(o => ({ ...o,_type:"oneone",_time:(getSchedules(o).find(s=>s.day?.toLowerCase()===dayLow)||{}).time||"" })),
                ...reschedG.map(g => ({ ...g,_type:"group",_time:g.rescheduled_to.time||"",_rescheduled:true })),
                ...reschedO.map(o => ({ ...o,_type:"oneone",_time:o.rescheduled_to.time||"",_rescheduled:true })),
              ].sort((a,b) => (a._time||"99:99").localeCompare(b._time||"99:99"));
              return (
                <div key={day} style={{ ...S.card,padding:0,marginBottom:12,border:isToday?`1px solid ${BLUE}`:"0.5px solid var(--bord)" }}>
                  <div style={{ padding:"10px 14px",borderBottom:"0.5px solid var(--bord)",display:"flex",alignItems:"center",gap:8,background:isToday?BLUE+"10":"transparent" }}>
                    <span style={{ fontSize:13,fontWeight:700,color:isToday?"#93C5FD":"var(--fg)" }}>{day}</span>
                    {isToday && <span style={{ fontSize:10,fontWeight:700,color:BLUE,background:BLUE+"18",padding:"1px 7px",borderRadius:4 }}>Today</span>}
                    <span style={{ marginLeft:"auto",fontSize:11,color:"var(--fg2)" }}>{items.length} class{items.length!==1?"es":""}</span>
                  </div>
                  {items.length===0 ? <div style={{ padding:"12px 16px",fontSize:12,color:"var(--fg2)" }}>No classes scheduled</div> : items.map((item,idx) => (
                    <div key={item.id+idx} style={{ display:"flex",alignItems:"center",gap:12,padding:"10px 14px",borderTop:idx>0?"0.5px solid var(--bord)":"none",cursor:"pointer" }}
                      onClick={() => item._type==="group" ? goTo("group-detail",{groupId:item.id}) : goTo("oneone-detail",{oneOneId:item.id})}>
                      <div style={{ width:30,height:30,borderRadius:8,background:item._type==="group"?BLUE+"18":PURP+"18",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,flexShrink:0 }}>{item._type==="group"?"👥":"👤"}</div>
                      <div style={{ flex:1,minWidth:0 }}>
                        <div style={{ fontSize:13,fontWeight:500,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{item._type==="group"?item.name:item.student_name}</div>
                        <div style={{ fontSize:11,color:"var(--fg2)" }}>{item._type==="group"?`Group · ${members.filter(m=>m.group_id===item.id).length} students`:item.subject}</div>
                      </div>
                      <div style={{ flexShrink:0,textAlign:"right" }}>
                        {item._time && <div style={{ fontSize:12,fontWeight:600,color:item._rescheduled?ORANGE:"var(--fg2)" }}>{fmtTime(item._time)}</div>}
                        {item._rescheduled && <div style={{ fontSize:10,color:ORANGE }}>Rescheduled</div>}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </>)}

          {/* ── RECORDS ── */}
          {view === "records" && (<>
            <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20 }}>
              <h2 style={S.pageTitle}>All Records</h2>
              <Btn onClick={exportCSV}>⬇ Export CSV</Btn>
            </div>
            <div style={{ display:"grid",gridTemplateColumns:isMobile?"1fr 1fr":"repeat(4,1fr)",gap:10,marginBottom:20 }}>
              <StatCard label="Students" value={students.length} />
              <StatCard label="Group Classes" value={groups.length} />
              <StatCard label="Total Collected" value={fmt$(totalEarned)} color={GREEN} />
              <StatCard label="Total Overdue" value={fmt$(totalOwed)} color={totalOwed>0?RED:GREEN} />
            </div>

            {/* Monthly chart */}
            {(() => {
              const now = new Date();
              const months = Array.from({length:6},(_,i) => {
                const d = new Date(now.getFullYear(),now.getMonth()-(5-i),1);
                const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
                return { key, label:d.toLocaleDateString("en-US",{month:"short"}), isThis:i===5,
                  total:payments.filter(p=>(p.date||"").startsWith(key)).reduce((s,p)=>s+p.amount,0) };
              });
              const maxVal = Math.max(...months.map(m=>m.total),1);
              return (
                <div style={{ ...S.card,marginBottom:20 }}>
                  <div style={{ fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:14 }}>Monthly Earnings</div>
                  <div style={{ display:"flex",alignItems:"flex-end",gap:8,height:120 }}>
                    {months.map(m => {
                      const pct = Math.max(2,(m.total/maxVal)*100);
                      return (
                        <div key={m.key} style={{ flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"flex-end",height:"100%",gap:4 }}>
                          {m.total>0 && <div style={{ fontSize:10,color:"var(--fg2)",whiteSpace:"nowrap" }}>{fmt$(m.total)}</div>}
                          <div style={{ width:"100%",height:`${pct}%`,background:m.isThis?BLUE:BLUE+"55",borderRadius:"4px 4px 0 0",minHeight:3 }} />
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ display:"flex",gap:8,marginTop:6 }}>
                    {months.map(m => <div key={m.key} style={{ flex:1,textAlign:"center",fontSize:11,color:m.isThis?"var(--fg)":"var(--fg2)",fontWeight:m.isThis?600:400 }}>{m.label}</div>)}
                  </div>
                </div>
              );
            })()}

            <div style={{ fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:10 }}>Group Classes</div>
            <div style={{ ...S.card,padding:0,overflow:"auto",marginBottom:20 }}>
              {groups.length===0 ? <EmptyState icon="👥" title="No groups" sub="" /> : (
                <table style={{ width:"100%",borderCollapse:"collapse",fontSize:13,minWidth:500 }}>
                  <thead><tr style={{ borderBottom:"0.5px solid var(--bord)",background:"rgba(255,255,255,0.02)" }}>
                    {["Name","Status","Members","Collected","Overdue",""].map(h => <th key={h} style={{ textAlign:"left",padding:"9px 14px",fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase",letterSpacing:"0.06em" }}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {groups.map(g => {
                      const gm = members.filter(m => m.group_id===g.id);
                      const collected = gm.reduce((t,m)=>t+m.total_paid,0);
                      const overdue = gm.reduce((t,m)=>t+Math.max(0,m.classes_attended*m.rate-m.total_paid),0);
                      return <tr key={g.id} style={{ borderBottom:"0.5px solid var(--bord)" }}>
                        <td style={{ padding:"10px 14px",fontWeight:500 }}>{g.name}</td>
                        <td style={{ padding:"10px 14px" }}><span style={{ fontSize:10,fontWeight:600,padding:"1px 6px",borderRadius:4,background:g.status==="inactive"?"rgba(255,255,255,0.06)":GREEN+"18",color:g.status==="inactive"?"var(--fg2)":GREEN }}>{g.status==="inactive"?"Inactive":"Active"}</span></td>
                        <td style={{ padding:"10px 14px" }}>{gm.length}</td>
                        <td style={{ padding:"10px 14px",color:GREEN,fontVariantNumeric:"tabular-nums" }}>{fmt$(collected)}</td>
                        <td style={{ padding:"10px 14px",fontWeight:600,color:overdue>0?RED:GREEN,fontVariantNumeric:"tabular-nums" }}>{fmt$(overdue)}</td>
                        <td style={{ padding:"10px 14px",textAlign:"right" }}><button style={S.linkBtn} onClick={()=>goTo("group-detail",{groupId:g.id})}>View →</button></td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              )}
            </div>

            <div style={{ fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:10 }}>One-on-One</div>
            <div style={{ ...S.card,padding:0,overflow:"auto" }}>
              {oneOnes.length===0 ? <EmptyState icon="👤" title="No one-on-one classes" sub="" /> : (
                <table style={{ width:"100%",borderCollapse:"collapse",fontSize:13,minWidth:600 }}>
                  <thead><tr style={{ borderBottom:"0.5px solid var(--bord)",background:"rgba(255,255,255,0.02)" }}>
                    {["Student","Subject","Rate","Classes","Paid","Overdue","Status",""].map(h => <th key={h} style={{ textAlign:"left",padding:"9px 14px",fontSize:10,fontWeight:700,color:"var(--fg2)",textTransform:"uppercase",letterSpacing:"0.06em" }}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {oneOnes.map(o => {
                      const overdue = Math.max(0,o.classes_attended*o.rate-o.total_paid);
                      return <tr key={o.id} style={{ borderBottom:"0.5px solid var(--bord)" }}>
                        <td style={{ padding:"10px 14px",fontWeight:500 }}>{o.student_name}</td>
                        <td style={{ padding:"10px 14px",color:"var(--fg2)" }}>{o.subject}</td>
                        <td style={{ padding:"10px 14px",fontVariantNumeric:"tabular-nums" }}>{fmt$(o.rate)}</td>
                        <td style={{ padding:"10px 14px" }}>{o.classes_attended}</td>
                        <td style={{ padding:"10px 14px",color:GREEN,fontVariantNumeric:"tabular-nums" }}>{fmt$(o.total_paid)}</td>
                        <td style={{ padding:"10px 14px",fontWeight:600,color:overdue>0?RED:GREEN,fontVariantNumeric:"tabular-nums" }}>{fmt$(overdue)}</td>
                        <td style={{ padding:"10px 14px" }}><span style={{ fontSize:10,fontWeight:600,padding:"1px 6px",borderRadius:4,background:o.status==="inactive"?"rgba(255,255,255,0.06)":BLUE+"18",color:o.status==="inactive"?"var(--fg2)":BLUE }}>{o.status==="inactive"?"Inactive":"Active"}</span></td>
                        <td style={{ padding:"10px 14px",textAlign:"right" }}><button style={S.linkBtn} onClick={()=>goTo("oneone-detail",{oneOneId:o.id})}>View →</button></td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </>)}

          {/* ══ MODALS ══ */}

          {modal === "student" && (
            <div style={S.overlay} onClick={closeModal}>
              <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
                <div style={S.modalTitle}>{editId?"Edit Student":"Add Student"}</div>
                {[["name","Full Name *","e.g. Ahmad Ali"],["school","School *","e.g. King Fahad School"],["enrolled_classes","Classes Enrolled In","e.g. Math, Physics"]].map(([f,l,p]) => (
                  <div key={f} style={{ ...S.formRow,marginBottom:12 }}>
                    <label style={S.formLabel}>{l}</label>
                    <input style={S.input} value={draft?.[f]||""} placeholder={p} onChange={e=>setDraft(d=>({...d,[f]:e.target.value}))} autoFocus={f==="name"} />
                  </div>
                ))}
                {err && <div style={{ color:"#f87171",fontSize:12,marginBottom:10 }}>{err}</div>}
                <div style={{ display:"flex",gap:8 }}>
                  <button style={S.primaryBtn} onClick={saveStudent}>{editId?"Save":"Add Student"}</button>
                  {editId && <button style={{ ...S.deleteBtn,flex:"0 0 auto" }} onClick={() => { setConfirm({title:`Delete ${draft?.name}?`,msg:"Permanently removes student.",onConfirm:()=>{deleteStudent(editId);closeModal();}}); setModal("confirm"); }}>Delete</button>}
                  <button style={{ ...S.primaryBtn,background:"rgba(255,255,255,0.06)",color:"var(--fg2)" }} onClick={closeModal}>Cancel</button>
                </div>
              </div>
            </div>
          )}

          {modal === "group" && (
            <div style={S.overlay} onClick={closeModal}>
              <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
                <div style={S.modalTitle}>{editId?"Edit Group":"Create Group"}</div>
                <div style={{ ...S.formRow,marginBottom:12 }}>
                  <label style={S.formLabel}>Group Name *</label>
                  <input style={S.input} value={draft?.name||""} placeholder="e.g. Sirius English U34" onChange={e=>setDraft(d=>({...d,name:e.target.value}))} autoFocus />
                </div>
                <div style={{ ...S.formRow,marginBottom:12 }}>
                  <label style={S.formLabel}>Status</label>
                  <select style={S.select} value={draft?.status||"active"} onChange={e=>setDraft(d=>({...d,status:e.target.value}))}>
                    <option value="active">Active</option><option value="inactive">Inactive</option>
                  </select>
                </div>
                <div style={{ marginBottom:12 }}>
                  <div style={{ ...S.formLabel,marginBottom:8 }}>Schedule</div>
                  {(draft?.schedules||[]).map((s,i) => (
                    <div key={i} style={{ display:"flex",gap:6,marginBottom:6,alignItems:"center" }}>
                      <select style={{ ...S.select,flex:2 }} value={s.day||""} onChange={e=>setDraft(d=>({...d,schedules:d.schedules.map((x,j)=>j===i?{...x,day:e.target.value}:x)}))}>
                        <option value="">Day</option>{WEEK.map(d=><option key={d} value={d}>{d}</option>)}
                      </select>
                      <input type="time" style={{ ...S.input,flex:1 }} value={s.time||""} onChange={e=>setDraft(d=>({...d,schedules:d.schedules.map((x,j)=>j===i?{...x,time:e.target.value}:x)}))} />
                      <button style={{ ...S.linkBtn,color:"#f87171",flexShrink:0 }} onClick={()=>setDraft(d=>({...d,schedules:d.schedules.filter((_,j)=>j!==i)}))}>✕</button>
                    </div>
                  ))}
                  <button style={S.linkBtn} onClick={()=>setDraft(d=>({...d,schedules:[...(d.schedules||[]),{day:"",time:""}]}))}>+ Add slot</button>
                </div>
                {err && <div style={{ color:"#f87171",fontSize:12,marginBottom:10 }}>{err}</div>}
                <div style={{ display:"flex",gap:8 }}>
                  <button style={S.primaryBtn} onClick={saveGroup}>{editId?"Save":"Create"}</button>
                  <button style={{ ...S.primaryBtn,background:"rgba(255,255,255,0.06)",color:"var(--fg2)" }} onClick={closeModal}>Cancel</button>
                </div>
              </div>
            </div>
          )}

          {modal === "member" && (
            <div style={S.overlay} onClick={closeModal}>
              <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
                <div style={S.modalTitle}>{editId?"Edit Member":"Add Member"}</div>
                <div style={{ ...S.formRow,marginBottom:12 }}>
                  <label style={S.formLabel}>Student Name *</label>
                  <input style={S.input} list="student-list" value={draft?.student_name||""} placeholder="Student name" onChange={e=>setDraft(d=>({...d,student_name:e.target.value}))} autoFocus />
                  <datalist id="student-list">{students.map(s=><option key={s.id} value={s.name}/>)}</datalist>
                </div>
                {[["rate","Rate per Class *","e.g. 50"],["classes_attended","Classes Attended","0"],["total_paid","Total Paid","0"]].map(([f,l,p]) => (
                  <div key={f} style={{ ...S.formRow,marginBottom:12 }}>
                    <label style={S.formLabel}>{l}</label>
                    <input type="number" style={S.input} value={draft?.[f]||""} placeholder={p} onChange={e=>setDraft(d=>({...d,[f]:e.target.value}))} />
                  </div>
                ))}
                {err && <div style={{ color:"#f87171",fontSize:12,marginBottom:10 }}>{err}</div>}
                <div style={{ display:"flex",gap:8 }}>
                  <button style={S.primaryBtn} onClick={saveMember}>{editId?"Save":"Add"}</button>
                  <button style={{ ...S.primaryBtn,background:"rgba(255,255,255,0.06)",color:"var(--fg2)" }} onClick={closeModal}>Cancel</button>
                </div>
              </div>
            </div>
          )}

          {modal === "oneone" && (
            <div style={S.overlay} onClick={closeModal}>
              <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
                <div style={S.modalTitle}>{editId?"Edit 1-on-1":"Create 1-on-1"}</div>
                <div style={{ ...S.formRow,marginBottom:12 }}>
                  <label style={S.formLabel}>Student Name *</label>
                  <input style={S.input} list="student-list2" value={draft?.student_name||""} placeholder="Student name" onChange={e=>setDraft(d=>({...d,student_name:e.target.value}))} autoFocus />
                  <datalist id="student-list2">{students.map(s=><option key={s.id} value={s.name}/>)}</datalist>
                </div>
                <div style={{ ...S.formRow,marginBottom:12 }}>
                  <label style={S.formLabel}>Subject *</label>
                  <input style={S.input} value={draft?.subject||""} placeholder="e.g. Arabic, Quran" onChange={e=>setDraft(d=>({...d,subject:e.target.value}))} />
                </div>
                <div style={{ ...S.formRow,marginBottom:12 }}>
                  <label style={S.formLabel}>Rate per Class</label>
                  <input type="number" style={S.input} value={draft?.rate||""} placeholder="0" onChange={e=>setDraft(d=>({...d,rate:e.target.value}))} />
                </div>
                <div style={{ ...S.formRow,marginBottom:12 }}>
                  <label style={S.formLabel}>Status</label>
                  <select style={S.select} value={draft?.status||"active"} onChange={e=>setDraft(d=>({...d,status:e.target.value}))}>
                    <option value="active">Active</option><option value="inactive">Inactive</option>
                  </select>
                </div>
                <div style={{ marginBottom:12 }}>
                  <div style={{ ...S.formLabel,marginBottom:8 }}>Schedule</div>
                  {(draft?.schedules||[]).map((s,i) => (
                    <div key={i} style={{ display:"flex",gap:6,marginBottom:6,alignItems:"center" }}>
                      <select style={{ ...S.select,flex:2 }} value={s.day||""} onChange={e=>setDraft(d=>({...d,schedules:d.schedules.map((x,j)=>j===i?{...x,day:e.target.value}:x)}))}>
                        <option value="">Day</option>{WEEK.map(d=><option key={d} value={d}>{d}</option>)}
                      </select>
                      <input type="time" style={{ ...S.input,flex:1 }} value={s.time||""} onChange={e=>setDraft(d=>({...d,schedules:d.schedules.map((x,j)=>j===i?{...x,time:e.target.value}:x)}))} />
                      <button style={{ ...S.linkBtn,color:"#f87171",flexShrink:0 }} onClick={()=>setDraft(d=>({...d,schedules:d.schedules.filter((_,j)=>j!==i)}))}>✕</button>
                    </div>
                  ))}
                  <button style={S.linkBtn} onClick={()=>setDraft(d=>({...d,schedules:[...(d.schedules||[]),{day:"",time:""}]}))}>+ Add slot</button>
                </div>
                {[["classes_attended","Classes Attended","0"],["total_paid","Total Paid","0"]].map(([f,l,p]) => (
                  <div key={f} style={{ ...S.formRow,marginBottom:12 }}>
                    <label style={S.formLabel}>{l}</label>
                    <input type="number" style={S.input} value={draft?.[f]||""} placeholder={p} onChange={e=>setDraft(d=>({...d,[f]:e.target.value}))} />
                  </div>
                ))}
                {err && <div style={{ color:"#f87171",fontSize:12,marginBottom:10 }}>{err}</div>}
                <div style={{ display:"flex",gap:8 }}>
                  <button style={S.primaryBtn} onClick={saveOneOne}>{editId?"Save":"Create"}</button>
                  <button style={{ ...S.primaryBtn,background:"rgba(255,255,255,0.06)",color:"var(--fg2)" }} onClick={closeModal}>Cancel</button>
                </div>
              </div>
            </div>
          )}

          {modal === "payment" && payTarget && (
            <div style={S.overlay} onClick={closeModal}>
              <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
                <div style={S.modalTitle}>Record Payment — {payTarget.studentName}</div>
                {!payTarget.isCustom ? (
                  <div style={{ background:GREEN+"10",border:`0.5px solid ${GREEN}33`,borderRadius:8,padding:"12px 14px",marginBottom:12,fontSize:13 }}>
                    Standard rate: <strong>{fmt$(payTarget.rate)}</strong>
                  </div>
                ) : (
                  <div style={{ ...S.formRow,marginBottom:12 }}>
                    <label style={S.formLabel}>Custom Amount *</label>
                    <input type="number" style={S.input} value={draft?.custom_amount||""} placeholder="0.00" onChange={e=>setDraft(d=>({...d,custom_amount:e.target.value}))} autoFocus />
                  </div>
                )}
                <div style={{ ...S.formRow,marginBottom:12 }}>
                  <label style={S.formLabel}>Date *</label>
                  <input type="date" style={S.input} value={draft?.date||""} onChange={e=>setDraft(d=>({...d,date:e.target.value}))} />
                </div>
                <div style={{ ...S.formRow,marginBottom:16 }}>
                  <label style={S.formLabel}>Note (optional)</label>
                  <input style={S.input} placeholder="e.g. Cash, May instalment…" value={draft?.note||""} onChange={e=>setDraft(d=>({...d,note:e.target.value}))} />
                </div>
                {err && <div style={{ color:"#f87171",fontSize:12,marginBottom:10 }}>{err}</div>}
                <div style={{ display:"flex",gap:8 }}>
                  <button style={S.primaryBtn} onClick={savePayment}>Save Payment</button>
                  <button style={{ ...S.primaryBtn,background:"rgba(255,255,255,0.06)",color:"var(--fg2)" }} onClick={closeModal}>Cancel</button>
                </div>
              </div>
            </div>
          )}

          {modal === "reschedule" && reschedTarget && (
            <div style={S.overlay} onClick={closeModal}>
              <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
                <div style={S.modalTitle}>Reschedule — {reschedTarget.name}</div>
                <div style={{ ...S.formRow,marginBottom:12 }}>
                  <label style={S.formLabel}>New Date *</label>
                  <input type="date" style={S.input} min={todayStr} value={draft?.date||""} onChange={e=>setDraft(d=>({...d,date:e.target.value}))} autoFocus />
                </div>
                <div style={{ ...S.formRow,marginBottom:16 }}>
                  <label style={S.formLabel}>Time (optional)</label>
                  <input type="time" style={S.input} value={draft?.time||""} onChange={e=>setDraft(d=>({...d,time:e.target.value}))} />
                </div>
                {err && <div style={{ color:"#f87171",fontSize:12,marginBottom:10 }}>{err}</div>}
                <div style={{ display:"flex",gap:8 }}>
                  <button style={S.primaryBtn} onClick={saveReschedule}>Confirm</button>
                  {reschedTarget && (groups.find(g=>g.id===reschedTarget.targetId)?.rescheduled_to || oneOnes.find(o=>o.id===reschedTarget.targetId)?.rescheduled_to) && (
                    <button style={S.deleteBtn} onClick={()=>{clearReschedule(reschedTarget.targetType,reschedTarget.targetId);closeModal();}}>Clear</button>
                  )}
                  <button style={{ ...S.primaryBtn,background:"rgba(255,255,255,0.06)",color:"var(--fg2)" }} onClick={closeModal}>Cancel</button>
                </div>
              </div>
            </div>
          )}

          {modal === "addclass" && classTarget && (
            <div style={S.overlay} onClick={closeModal}>
              <div style={{ ...S.modalBox,maxWidth:380 }} onClick={e=>e.stopPropagation()}>
                <div style={S.modalTitle}>Add Class — {classTarget.name}</div>
                {classTarget.type==="group" && (
                  <div style={{ fontSize:12,color:"var(--fg2)",marginBottom:14 }}>
                    Increments attendance for all {members.filter(m=>m.group_id===classTarget.id).length} members.
                  </div>
                )}
                <div style={{ ...S.formRow,marginBottom:12 }}>
                  <label style={S.formLabel}>Date *</label>
                  <input type="date" style={S.input} value={draft?.date||""} onChange={e=>setDraft(d=>({...d,date:e.target.value}))} />
                </div>
                <div style={{ ...S.formRow,marginBottom:16 }}>
                  <label style={S.formLabel}>Note (optional)</label>
                  <input style={S.input} placeholder="e.g. Covered chapter 3…" value={draft?.note||""} onChange={e=>setDraft(d=>({...d,note:e.target.value}))} />
                </div>
                {err && <div style={{ color:"#f87171",fontSize:12,marginBottom:10 }}>{err}</div>}
                <div style={{ display:"flex",gap:8 }}>
                  <button style={S.primaryBtn} onClick={saveClass}>Save Class</button>
                  <button style={{ ...S.primaryBtn,background:"rgba(255,255,255,0.06)",color:"var(--fg2)" }} onClick={closeModal}>Cancel</button>
                </div>
              </div>
            </div>
          )}

          {modal === "confirm" && confirm && (
            <div style={S.overlay} onClick={()=>{setModal(null);setConfirm(null);}}>
              <div style={{ ...S.modalBox,maxWidth:340,textAlign:"center" }} onClick={e=>e.stopPropagation()}>
                <div style={{ fontSize:28,marginBottom:12 }}>⚠️</div>
                <div style={{ ...S.modalTitle,fontSize:16,marginBottom:6 }}>{confirm.title}</div>
                <div style={{ fontSize:13,color:"var(--fg2)",lineHeight:1.6,marginBottom:20 }}>{confirm.msg}</div>
                <div style={{ display:"flex",gap:8 }}>
                  <button style={{ ...S.primaryBtn,background:"rgba(255,255,255,0.06)",color:"var(--fg2)" }} onClick={()=>{setModal(null);setConfirm(null);}}>Cancel</button>
                  <button style={{ ...S.primaryBtn,background:"#f87171" }} onClick={()=>{confirm.onConfirm();setModal(null);setConfirm(null);}}>Confirm</button>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
