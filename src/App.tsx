import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { getAdminUser, supabase, supabaseConfigured } from "./lib/supabase";

type Slot = { slot_number:number; title:string; image_url:string|null; destination_url:string|null; is_published:boolean };
type Media = { placement:"hero"|"banner"; media_type:"image"|"video"; url:string|null; is_published:boolean };
const defaults:Slot[] = [
 {slot_number:1,title:"நிகழ்ச்சிகள்",image_url:null,destination_url:"/page.html?slot=1",is_published:true},
 {slot_number:2,title:"பக்தி",image_url:null,destination_url:"/page.html?slot=2",is_published:true},
 {slot_number:3,title:"ஆன்மிகம்",image_url:null,destination_url:"/page.html?slot=3",is_published:true},
 {slot_number:4,title:"நேர்காணல்கள்",image_url:null,destination_url:"/page.html?slot=4",is_published:true},
 {slot_number:5,title:"சிறப்பு பதிவுகள்",image_url:null,destination_url:"/page.html?slot=5",is_published:true},
 {slot_number:6,title:"புதிய வெளியீடுகள்",image_url:null,destination_url:"/page.html?slot=6",is_published:true}
];
export default function App() {
 const [slots,setSlots]=useState<Slot[]>(defaults),[media,setMedia]=useState<Media[]>([]);
 const [admin,setAdmin]=useState<{email?:string;isAdmin:boolean}|null>(null);
 const [path,setPath]=useState(window.location.pathname),[email,setEmail]=useState(""),[password,setPassword]=useState("");
 const [notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{const pop=()=>setPath(window.location.pathname);window.addEventListener("popstate",pop);return()=>window.removeEventListener("popstate",pop)},[]);
 useEffect(()=>{
  if(!supabase)return;let active=true;
  const load=async()=>{
   const [s,m,u]=await Promise.all([
    supabase.from("ott_home_slots").select("slot_number,title,image_url,destination_url,is_published").eq("is_published",true).order("slot_number"),
    supabase.from("ott_home_media").select("placement,media_type,url,is_published").eq("is_published",true),
    getAdminUser()
   ]);
   if(!active)return;
   if(!s.error&&s.data?.length===6)setSlots(s.data as Slot[]);
   if(!m.error&&m.data)setMedia(m.data as Media[]);
   setAdmin(u?{email:u.email,isAdmin:u.isAdmin}:null);
  };
  void load();
  const {data:{subscription}}=supabase.auth.onAuthStateChange(()=>{void getAdminUser().then(u=>active&&setAdmin(u?{email:u.email,isAdmin:u.isAdmin}:null))});
  return()=>{active=false;subscription.unsubscribe()};
 },[]);
 const go=(to:string)=>{window.history.pushState({},"",to);setPath(to);window.scrollTo(0,0)};
 async function signIn(e:FormEvent){e.preventDefault();if(!supabase)return;setBusy(true);setNotice("");
  const {data,error}=await supabase.auth.signInWithPassword({email,password});
  if(error)setNotice(error.message);
  else if(data.user?.app_metadata?.role!=="ott_admin"){await supabase.auth.signOut();setNotice("இந்தக் கணக்கிற்கு Admin அனுமதி இல்லை.")}
  else{setAdmin({email:data.user.email,isAdmin:true});setNotice("Admin login வெற்றிகரமாக முடிந்தது.")}
  setBusy(false);
 }
 async function signOut(){if(supabase)await supabase.auth.signOut();setAdmin(null);setNotice("")}
 if(path.startsWith("/admin"))return <main className="admin-shell">
  <div className="admin-top"><a className="brand" href="/" onClick={e=>{e.preventDefault();go("/")}}>VELAN TV <span>OTT</span></a><a href="/" onClick={e=>{e.preventDefault();go("/")}}>Website preview ↗</a></div>
  <section className="admin-card"><p className="eyebrow">CONTENT MANAGEMENT SYSTEM</p><h1>Admin Console</h1>
   {!supabaseConfigured&&<p className="notice">Supabase இணைப்பு அமைக்கப்படவில்லை. Environment variables சேர்க்கவும்.</p>}
   {admin?.isAdmin?<><p className="muted">Signed in as {admin.email}</p><h2>Dashboard foundation</h2><p>Admin authentication சரிபார்க்கப்பட்டது. Content editor, media upload, visual page builder ஆகியவை அடுத்த development modules.</p><button onClick={signOut}>Sign out</button></>:
   <form onSubmit={signIn} className="login-form"><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button disabled={busy||!supabaseConfigured}>{busy?"Signing in…":"Admin sign in"}</button></form>}
   {notice&&<p className="notice" role="status">{notice}</p>}
  </section></main>;
 const hero=media.find(m=>m.placement==="hero"),banner=media.find(m=>m.placement==="banner");
 return <div className="site">
  <header className="site-header"><a className="brand" href="/" onClick={e=>{e.preventDefault();go("/")}}>VELAN TV <span>OTT</span></a><nav><a href="#programmes">நிகழ்ச்சிகள்</a><a href="#about">எங்களைப் பற்றி</a><button className="admin-link" onClick={()=>go("/admin")}>Admin</button></nav></header>
  <main>
   <section className="hero-media" aria-label="Featured media">{hero?.url&&hero.media_type==="video"?<video src={hero.url} controls playsInline/>:hero?.url?<img src={hero.url} alt="VELAN TV featured media"/>:<div className="media-placeholder"><span className="play-mark">▶</span><p>VELAN TV</p><small>FEATURED PROGRAMME</small></div>}</section>
   <section className="banner-media" aria-label="Promotional banner">{banner?.url?<img src={banner.url} alt="VELAN TV banner"/>:<div className="banner-placeholder"><span>வேலன் டிவி</span><strong>உங்கள் விருப்பமான நிகழ்ச்சிகள் ஒரே இடத்தில்</strong><small>VELAN TV • ORIGINALS</small></div>}</section>
   <section id="programmes" className="programmes"><div className="section-heading"><p className="eyebrow">WATCH • DISCOVER • ENJOY</p><h1>நிகழ்ச்சிகள்</h1></div><div className="programme-grid">{defaults.map(f=>{const item=slots.find(s=>s.slot_number===f.slot_number)||f;const target=item.destination_url||("/page.html?slot="+item.slot_number);return <a className="programme-card" key={item.slot_number} href={target} onClick={e=>{e.preventDefault();go(target)}}><div className="card-art">{item.image_url?<img src={item.image_url} alt=""/>:<><span className="card-index">0{item.slot_number}</span><span className="card-symbol">✦</span></>}</div><div className="card-caption"><span>{item.title}</span><span>↗</span></div></a>})}</div></section>
   <section id="about" className="about"><p className="eyebrow">OUR STORY</p><h2>வேலன் டிவி</h2><p>தமிழ் மக்களுக்கான நிகழ்ச்சிகள், ஆன்மிகப் பதிவுகள் மற்றும் தனித்துவமான படைப்புகளை ஒரே தளத்தில் வழங்கும் உங்கள் VELAN TV.</p></section>
  </main><footer><span>© {new Date().getFullYear()} VELAN TV</span><span>GEMINI OTT PLATFORM</span></footer>
 </div>;
}