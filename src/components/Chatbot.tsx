import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../lib/supabase";

type FAQ={id:string;question_ta:string;answer_ta:string;question_en:string;answer_en:string};
type Message={from:"user"|"bot";text:string};
export default function Chatbot(){
 const [faqs,setFaqs]=useState<FAQ[]>([]);
 const [messages,setMessages]=useState<Message[]>([{from:"bot",text:"வணக்கம்! வேலன் டிவி தொடர்பான உங்கள் கேள்வியை கேளுங்கள்."}]);
 const [query,setQuery]=useState("");
 const [loading,setLoading]=useState(false);
 useEffect(()=>{if(!supabase)return;void supabase.from("ott_faqs").select("id,question_ta,answer_ta,question_en,answer_en").eq("is_published",true).order("sort_order").then(({data})=>{if(data)setFaqs(data as FAQ[])})},[]);
 function send(e:FormEvent){e.preventDefault();const q=query.trim();if(!q||loading)return;setMessages(m=>[...m,{from:"user",text:q}]);setQuery("");setLoading(true);
  const normalized=q.toLocaleLowerCase();
  const match=faqs.find(f=>[f.question_ta,f.question_en].some(t=>t&&normalized.includes(t.toLocaleLowerCase()))||normalized.split(/\s+/).some(word=>word.length>2&&[f.question_ta,f.question_en].some(t=>t?.toLocaleLowerCase().includes(word))));
  const answer=match?(match.answer_ta||match.answer_en):"இந்தக் கேள்விக்கான பதில் தற்போது FAQ-ல் இல்லை. வேலன் டிவி நிர்வாகக் குழுவைத் தொடர்புகொள்ளவும்.";
  window.setTimeout(()=>{setMessages(m=>[...m,{from:"bot",text:answer}]);setLoading(false)},250);
 }
 return <main className="tool-page"><header className="tool-header"><a href="/" className="brand">VELAN TV <span>OTT</span></a><a href="/">முகப்பு</a></header><section className="tool-card"><p className="eyebrow">வேலன் டிவி உதவியாளர்</p><h1>உங்களுக்கு என்ன உதவி வேண்டும்?</h1><div className="chat-window" aria-live="polite">{messages.map((m,i)=><div key={i} className={"chat-message "+m.from}>{m.text}</div>)}{loading&&<div className="chat-message bot">பதில் தேடப்படுகிறது…</div>}</div><form className="chat-form" onSubmit={send}><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="உங்கள் கேள்வியை எழுதுங்கள்…" aria-label="உங்கள் கேள்வி"/><button disabled={!query.trim()||loading}>அனுப்பு</button></form></section></main>;
}