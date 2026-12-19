export async function onRequestPost({request,env}) {
  const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'};
  const respond=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
  if(!env.GEMINI_API_KEY)return respond({error:'GEMINI_API_KEY saknas i Cloudflare Pages Settings > Variables and Secrets.'},503);
  let body;try{body=await request.json()}catch{return respond({error:'Ogiltig JSON'},400)}
  const message=typeof body.message==='string'?body.message.trim():'';
  if(!message||message.length>2000)return respond({error:'Skriv ett meddelande på högst 2000 tecken.'},400);
  const model=String(env.AI_MODEL||'gemini-3.8-flash').trim().replace(/^models\//,'');
  if(!/^[a-zA-Z0-9._-]+$/.test(model))return respond({error:'Ogiltigt AI_MODEL i Cloudflare.'},500);
  const history=Array.isArray(body.history)?body.history.slice(-8).filter(x=>x&&['user','model'].includes(x.role)&&typeof x.text==='string').map(x=>({role:x.role,parts:[{text:x.text.slice(0,2000)}]})):[];
  const payload={systemInstruction:{parts:[{text:'Du är JARVIS Mobile, en hjälpsam svensk AI-assistent. Var tydlig och kortfattad. Låtsas aldrig kunna styra Android eller läsa sensorer som inte är anslutna.'}]},contents:[...history,{role:'user',parts:[{text:message}]}],generationConfig:{maxOutputTokens:450}};
  try{
    const upstream=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':env.GEMINI_API_KEY},body:JSON.stringify(payload)});
    const data=await upstream.json();if(!upstream.ok)return respond({error:'Gemini-fel '+upstream.status+': '+String(data?.error?.message||'Kontrollera modell och API-nyckel').slice(0,220)},502);
    const reply=(data.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('').trim();return reply?respond({reply}):respond({error:'Gemini gav inget textsvar.'},502)
  }catch{return respond({error:'Kunde inte ansluta till Gemini.'},502)}
}
