import Chatbot from "./components/Chatbot";
import DynamicForm from "./components/DynamicForm";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { getAdminUser, supabase, supabaseConfigured } from "./lib/supabase";

type Slot = { slot_number:number; title:string; image_url:string|null; destination_url:string|null; is_published:boolean; sort_order:number };
type Media = { placement:"hero"|"banner"; media_type:"image"|"video"; url:string|null; is_published:boolean };
type Page = { slug:string; title:string; content_json:{description_ta?:string}; status:"draft"|"published"|"archived" };
const defaults:Slot[] = [
 {slot_number:1,title:"நிகழ்ச்சிகள்",image_url:null,destination_url:"/page.html?slot=1",is_published:true,sort_order:1},
 {slot_number:2,title:"பக்தி",image_url:null,destination_url:"/page.html?slot=2",is_published:true,sort_order:2},
 {slot_number:3,title:"ஆன்மிகம்",image_url:null,destination_url:"/page.html?slot=3",is_published:true,sort_order:3},
 {slot_number:4,title:"நேர்காணல்கள்",image_url:null,destination_url:"/page.html?slot=4",is_published:true,sort_order:4},
 {slot_number:5,title:"சிறப்பு பதிவுகள்",image_url:null,destination_url:"/page.html?slot=5",is_published:true,sort_order:5},
 {slot_number:6,title:"புதிய வெளியீடுகள்",image_url:null,destination_url:"/page.html?slot=6",is_published:true,sort_order:6}
];
const defaultMedia:Media[]=[
 {placement:"hero",media_type:"image",url:null,is_published:false},
 {placement:"banner",media_type:"image",url:null,is_published:false}
];

export default function App() {
 const [slots,setSlots]=useState<Slot[]>(defaults),[media,setMedia]=useState<Media[]>(defaultMedia),[pages,setPages]=useState<Page[]>([]);
 const [admin,setAdmin]=useState<{id:string;email?:string;isAdmin:boolean}|null>(null);
 const [path,setPath]=useState(window.location.pathname+window.location.search),[email,setEmail]=useState(""),[password,setPassword]=useState("");
 const [notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{const pop=()=>setPath(window.location.pathname+window.location.search);window.addEventListener("popstate",pop);return()=>window.removeEventListener("popstate",pop)},[]);
 useEffect(()=>{
  if(!supabase)return;const client=supabase;let active=true;
  const load=async()=>{
   const [s,m,p,u]=await Promise.all([
    client.from("ott_home_slots").select("slot_number,title,image_url,destination_url,is_published,sort_order").order("sort_order"),
    client.from("ott_home_media").select("placement,media_type,url,is_published"),
    client.from("ott_pages").select("slug,title,content_json,status"),
    getAdminUser()
   ]);
   if(!active)return;
   if(!s.error){const visible=(s.data||[]) as Slot[];setSlots(defaults.map(d=>visible.find(x=>x.slot_number===d.slot_number)||{...d,is_published:false}));}
   if(!m.error&&m.data?.length)setMedia(defaultMedia.map(d=>(m.data as Media[]).find(x=>x.placement===d.placement)||d));
   if(!p.error&&p.data)setPages(p.data as Page[]);
   setAdmin(u?{id:u.id,email:u.email,isAdmin:u.isAdmin}:null);
  };
  void load();
  const {data:{subscription}}=client.auth.onAuthStateChange(()=>{void getAdminUser().then(u=>active&&setAdmin(u?{id:u.id,email:u.email,isAdmin:u.isAdmin}:null))});
  return()=>{active=false;subscription.unsubscribe()};
 },[]);
 const go=(to:string)=>{window.history.pushState({},"",to);setPath(window.location.pathname);window.scrollTo(0,0)};
 const editSlot=(n:number,patch:Partial<Slot>)=>setSlots(old=>old.map(s=>s.slot_number===n?{...s,...patch}:s));
 const editMedia=(placement:"hero"|"banner",patch:Partial<Media>)=>setMedia(old=>old.map(m=>m.placement===placement?{...m,...patch}:m));
 const moveSlot=(slotNumber:number,direction:-1|1)=>{const ordered=slots.slice().sort((a,b)=>a.sort_order-b.sort_order);const i=ordered.findIndex(s=>s.slot_number===slotNumber);const j=i+direction;if(i<0||j<0||j>=ordered.length)return;const first=ordered[i],second=ordered[j];setSlots(old=>old.map(s=>s.slot_number===first.slot_number?{...s,sort_order:second.sort_order}:s.slot_number===second.slot_number?{...s,sort_order:first.sort_order}:s));};
 async function signIn(e:FormEvent){
  e.preventDefault();if(!supabase)return;setBusy(true);setNotice("");
  const {data,error}=await supabase.auth.signInWithPassword({email,password});
  if(error)setNotice(error.message);
  else if(data.user?.app_metadata?.role!=="ott_admin"){await supabase.auth.signOut();setNotice("இந்தக் கணக்கிற்கு Admin அனுமதி இல்லை.")}
  else{setAdmin({id:data.user.id,email:data.user.email,isAdmin:true});setNotice("Admin login வெற்றிகரமாக முடிந்தது.")}
  setBusy(false);
 }
 async function signOut(){if(supabase)await supabase.auth.signOut();setAdmin(null);setNotice("")}
 async function uploadAsset(folder:string,file:File):Promise<string|null>{
  if(!supabase||!admin?.isAdmin){setNotice("Admin login தேவை.");return null;}
  const allowed=["image/jpeg","image/png","image/webp","image/avif","video/mp4","video/webm"];
  if(!allowed.includes(file.type)){setNotice("இந்தக் கோப்பு வகையைப் பயன்படுத்த முடியாது.");return null;}
  setBusy(true);setNotice("");
  const ext=file.name.split(".").pop()?.toLowerCase()||"bin";
  const path=folder+"/"+crypto.randomUUID()+"."+ext;
  const {error}=await supabase.storage.from("ott-media").upload(path,file,{upsert:false,contentType:file.type});
  if(error){setNotice("கோப்பைப் பதிவேற்ற முடியவில்லை: "+error.message);setBusy(false);return null;}
  const {data}=supabase.storage.from("ott-media").getPublicUrl(path);
  setNotice("கோப்பு பதிவேற்றம் முடிந்தது.");
  setBusy(false);
  return data.publicUrl;
 }
 async function saveSlots(){
  if(!supabase||!admin?.isAdmin)return;setBusy(true);setNotice("");
  const rows=slots.map(s=>({...s,updated_by:admin.id,updated_at:new Date().toISOString()}));
  const {error}=await supabase.from("ott_home_slots").upsert(rows,{onConflict:"slot_number"});
  setNotice(error?"அட்டைகளைச் சேமிக்க முடியவில்லை: "+error.message:"ஆறு Card-களின் விவரங்களும் சேமிக்கப்பட்டன.");
  setBusy(false);
 }
 async function saveMedia(){
  if(!supabase||!admin?.isAdmin)return;setBusy(true);setNotice("");
  const rows=media.map(m=>({...m,updated_by:admin.id,updated_at:new Date().toISOString()}));
  const {error}=await supabase.from("ott_home_media").upsert(rows,{onConflict:"placement"});
  setNotice(error?"ஊடகங்களைச் சேமிக்க முடியவில்லை: "+error.message:"Hero மற்றும் Banner விவரங்கள் சேமிக்கப்பட்டன.");
  setBusy(false);
 }
 async function savePages(){
  if(!supabase||!admin?.isAdmin)return;setBusy(true);setNotice("");
  const rows=pages.map(p=>({...p,updated_by:admin.id,updated_at:new Date().toISOString(),published_at:p.status==="published"?new Date().toISOString():null}));
  const {error}=await supabase.from("ott_pages").upsert(rows,{onConflict:"slug"});
  setNotice(error?"பக்கங்களைச் சேமிக்க முடியவில்லை: "+error.message:"ஆறு தனிப்பட்ட பக்கங்களும் சேமிக்கப்பட்டன.");
  setBusy(false);
 }
 const hero=media.find(m=>m.placement==="hero"),banner=media.find(m=>m.placement==="banner");
 if(path.startsWith("/chatbot"))return <Chatbot />;
 if(path.startsWith("/apply"))return <DynamicForm />;
 if(path.startsWith("/admin"))return <main className="admin-shell">
  <div className="admin-top"><a className="brand" href="/" onClick={e=>{e.preventDefault();go("/")}}>VELAN TV <span>OTT</span></a><a href="/" onClick={e=>{e.preventDefault();go("/")}}>இணையதள முன்னோட்டம் ↗</a></div>
  <section className="admin-card admin-wide"><p className="eyebrow">உள்ளடக்க மேலாண்மை</p><h1>நிர்வாகப் பலகை</h1>
   {!supabaseConfigured&&<p className="notice">Supabase இணைப்பு அமைக்கப்படவில்லை. Environment variables சேர்க்கவும்.</p>}
   {admin?.isAdmin?<><div className="admin-user"><span>உள்நுழைந்துள்ள மின்னஞ்சல்: {admin.email}</span><button onClick={signOut}>வெளியேறு</button></div>
    <h2>முகப்புப் பக்க ஊடகங்கள்</h2><p className="muted">Hero மற்றும் Banner இரண்டும் 16:9 விகிதத்தில் இருக்க வேண்டும். Video என்றால் video player, image என்றால் image ஆகவே காட்டப்படும்.</p>
    {(["hero","banner"] as const).map(place=>{const m=media.find(x=>x.placement===place)||defaultMedia.find(x=>x.placement===place)!;return <div className="editor-panel" key={place}><h3>{place==="hero"?"பகுதி 1 — முதன்மைப் படம் / காணொளி":"பகுதி 2 — பதாகை"}</h3><label>ஊடக வகை<select value={m.media_type} onChange={e=>editMedia(place,{media_type:e.target.value as "image"|"video"})}><option value="image">படம்</option><option value="video">காணொளி</option></select></label><label>ஊடக இணைய முகவரி<input value={m.url||""} onChange={e=>editMedia(place,{url:e.target.value||null})} placeholder="https://…"/></label><label>கோப்பைப் பதிவேற்று<input type="file" accept={m.media_type==="video"?"video/mp4,video/webm":"image/jpeg,image/png,image/webp,image/avif"} onChange={e=>{const file=e.target.files?.[0];if(file)void uploadAsset("home/"+place,file).then(url=>url&&editMedia(place,{url}));}}/></label><label className="check-row"><input type="checkbox" checked={m.is_published} onChange={e=>editMedia(place,{is_published:e.target.checked})}/> வெளியிடப்பட்டது</label></div>})}
    <button disabled={busy} onClick={()=>void saveMedia()}>{busy?"சேமிக்கிறது…":"ஊடக மாற்றங்களைச் சேமி"}</button>
    <h2 className="admin-section-title">முகப்புப் பக்கத்தின் ஆறு அட்டைகள்</h2><p className="muted">ஆறு Card-கள் நிரந்தரமாக இருக்கும். Title, image, destination மற்றும் publish நிலையை மாற்றலாம்.</p>
    {slots.slice().sort((a,b)=>a.sort_order-b.sort_order).map(s=><div className="editor-panel" key={s.slot_number}><div className="editor-title-row"><h3>அட்டை {s.slot_number}</h3><div><button type="button" className="move-button" onClick={()=>moveSlot(s.slot_number,-1)}>↑</button><button type="button" className="move-button" onClick={()=>moveSlot(s.slot_number,1)}>↓</button></div></div><label>தலைப்பு<input value={s.title} onChange={e=>editSlot(s.slot_number,{title:e.target.value})}/></label><label>படத்தின் இணைய முகவரி<input value={s.image_url||""} onChange={e=>editSlot(s.slot_number,{image_url:e.target.value||null})} placeholder="https://…"/></label><label>படத்தைப் பதிவேற்று<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e=>{const file=e.target.files?.[0];if(file)void uploadAsset("cards/card-"+s.slot_number,file).then(url=>url&&editSlot(s.slot_number,{image_url:url}));}}/></label><label>செல்ல வேண்டிய பக்கத்தின் முகவரி<input value={s.destination_url||""} onChange={e=>editSlot(s.slot_number,{destination_url:e.target.value||null})}/></label><label className="check-row"><input type="checkbox" checked={s.is_published} onChange={e=>editSlot(s.slot_number,{is_published:e.target.checked})}/> வெளியிடப்பட்டது</label></div>)}
    <button disabled={busy} onClick={()=>void saveSlots()}>{busy?"சேமிக்கிறது…":"ஆறு அட்டைகளையும் சேமி"}</button>
    <h2 className="admin-section-title">திருத்தக்கூடிய ஆறு தனிப்பக்கங்கள்</h2><p className="muted">ஒவ்வொரு Card-க்கும் தனித்தனி Title, விளக்கம் மற்றும் Publish நிலை.</p>
    {Array.from({length:6},(_,i)=>{const slug="slot-"+(i+1);const page=pages.find(p=>p.slug===slug)||{slug,title:defaults[i].title,content_json:{description_ta:""},status:"draft" as const};return <div className="editor-panel" key={slug}><h3>பக்கம் {i+1} — {slug}</h3><label>பக்கத் தலைப்பு<input value={page.title} onChange={e=>setPages(old=>[...old.filter(p=>p.slug!==slug),{...page,title:e.target.value}])}/></label><label>பக்க விளக்கம்<textarea value={page.content_json?.description_ta||""} onChange={e=>setPages(old=>[...old.filter(p=>p.slug!==slug),{...page,content_json:{...page.content_json,description_ta:e.target.value}}])}/></label><label className="check-row"><input type="checkbox" checked={page.status==="published"} onChange={e=>setPages(old=>[...old.filter(p=>p.slug!==slug),{...page,status:e.target.checked?"published":"draft"}])}/> வெளியிடப்பட்டது</label></div>})}
    <button disabled={busy} onClick={()=>void savePages()}>{busy?"சேமிக்கிறது…":"ஆறு பக்கங்களையும் சேமி"}</button>
   </>:<form onSubmit={signIn} className="login-form"><label>மின்னஞ்சல்<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>கடவுச்சொல்<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button disabled={busy||!supabaseConfigured}>{busy?"உள்நுழைகிறது…":"நிர்வாகியாக உள்நுழை"}</button></form>}
   {notice&&<p className="notice" role="status">{notice}</p>}
  </section></main>;
 if(path.startsWith("/page.html")){
  const slotNumber=Number(new URLSearchParams(window.location.search).get("slot")||"1");
  const selected=slots.find(s=>s.slot_number===slotNumber)||defaults[0];
  const route=new URLSearchParams(window.location.search).get("route")||("slot-"+slotNumber);
  const detail=pages.find(p=>p.slug===route&&p.status==="published");
  return <div className="site detail-page"><header className="site-header"><a className="brand" href="/" onClick={e=>{e.preventDefault();go("/")}}>VELAN TV <span>OTT</span></a><button onClick={()=>go("/")}>← முகப்புக்குச் செல்ல</button></header><main><section className="detail-content"><p className="eyebrow">வேலன் டிவி • நிகழ்ச்சி</p><h1>{detail?.title||selected.title}</h1><p>{detail?.content_json?.description_ta||"இந்தப் பிரிவுக்கான நிகழ்ச்சிகள் விரைவில் சேர்க்கப்படும்."}</p></section></main></div>;
 }
 return <div className="site">
  <header className="site-header"><a className="brand" href="/" onClick={e=>{e.preventDefault();go("/")}}>VELAN TV <span>OTT</span></a><nav><a href="#programmes">நிகழ்ச்சிகள்</a><a href="#about">எங்களைப் பற்றி</a><button className="admin-link" onClick={()=>go("/admin")}>Admin</button></nav></header>
  <main>
   <section className="hero-media" aria-label="Featured media">{hero?.is_published&&hero.url&&hero.media_type==="video"?<video src={hero.url} controls playsInline/>:hero?.is_published&&hero.url?<img src={hero.url} alt="VELAN TV featured media"/>:<div className="media-placeholder"><span className="play-mark">▶</span><p>VELAN TV</p><small>சிறப்பு நிகழ்ச்சி</small></div>}</section>
   <section className="banner-media" aria-label="Promotional banner">{banner?.is_published&&banner.url?<img src={banner.url} alt="VELAN TV banner"/>:<div className="banner-placeholder"><span>வேலன் டிவி</span><strong>உங்கள் விருப்பமான நிகழ்ச்சிகள் ஒரே இடத்தில்</strong><small>VELAN TV • ORIGINALS</small></div>}</section>
   <section id="programmes" className="programmes"><div className="section-heading"><p className="eyebrow">பாருங்கள் • கண்டறியுங்கள் • மகிழுங்கள்</p><h1>நிகழ்ச்சிகள்</h1></div><div className="programme-grid">{slots.slice().sort((a,b)=>a.sort_order-b.sort_order).map(item=>{const target=item.destination_url||("/page.html?slot="+item.slot_number+"&route=slot-"+item.slot_number);return <a className="programme-card" key={item.slot_number} href={target} onClick={e=>{e.preventDefault();go(target)}}><div className="card-art">{item.is_published&&item.image_url?<img src={item.image_url} alt=""/>:<><span className="card-index">0{item.slot_number}</span><span className="card-symbol">✦</span></>}</div><div className="card-caption"><span>{item.is_published?item.title:"விரைவில்"}</span><span>↗</span></div></a>})}</div></section>
   <section id="about" className="about"><p className="eyebrow">எங்களைப் பற்றி</p><h2>வேலன் டிவி</h2><p>தமிழ் மக்களுக்கான நிகழ்ச்சிகள், ஆன்மிகப் பதிவுகள் மற்றும் தனித்துவமான படைப்புகளை ஒரே தளத்தில் வழங்கும் உங்கள் VELAN TV.</p></section>
  </main><footer><span>© {new Date().getFullYear()} VELAN TV</span><span className="footer-links"><a href="/apply?form=general" onClick={e=>{e.preventDefault();go("/apply?form=general")}}>விண்ணப்பம்</a><a href="/chatbot" onClick={e=>{e.preventDefault();go("/chatbot")}}>உதவி</a><span>ஜெமினி ஓடிடி தளம்</span></span></footer>
 </div>;
}