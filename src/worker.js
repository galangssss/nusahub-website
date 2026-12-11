const CATEGORIES = [
 {name:"Berita Indonesia",query:"berita Indonesia terbaru"},
 {name:"Teknologi & AI",query:"teknologi artificial intelligence AI"},
 {name:"Bisnis & peluang uang",query:"bisnis UMKM peluang usaha Indonesia"},
 {name:"Karier & pekerjaan",query:"lowongan kerja karier pekerjaan Indonesia"},
 {name:"Tren viral",query:"tren viral Indonesia"},
 {name:"Ekonomi & keuangan",query:"ekonomi keuangan Indonesia"},
 {name:"Pendidikan & beasiswa",query:"pendidikan beasiswa Indonesia"},
 {name:"Berita internasional",query:"world international news"}
];
const FEEDS = [
 {name:"ANTARA",url:"https://www.antaranews.com/rss/terkini.xml",category:"Berita Indonesia"},
 ...CATEGORIES.map(c=>({name:"Google News",url:"https://news.google.com/rss/search?q="+encodeURIComponent(c.query)+"&hl=id&gl=ID&ceid=ID:id",category:c.name}))
];
const cors={ "content-type":"application/json; charset=utf-8","cache-control":"no-store" };
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:cors});}
function esc(s){return String(s||"").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g," ").trim();}
function tag(xml,name){const m=xml.match(new RegExp("<"+name+"(?:\\s[^>]*)?>([\\s\\S]*?)</"+name+">","i"));return m?esc(m[1]):"";}
function itemBlocks(xml){return xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi)||xml.match(/<entry(?:\s[^>]*)?>[\s\S]*?<\/entry>/gi)||[];}
function entryUrl(x){let u=tag(x,"link");if(!u){const m=x.match(/<link[^>]+href=["']([^"']+)/i);u=m?m[1]:"";}return u;}
function validUrl(s){try{const u=new URL(s);return u.protocol==="https:"||u.protocol==="http:"?u.href:null}catch{return null}}
function categoryFor(title,fallback){const t=title.toLowerCase();if(/ai|artificial intelligence|teknologi|digital|gadget/.test(t))return "Teknologi & AI";if(/kerja|karier|karir|lowongan|rekrutmen/.test(t))return "Karier & pekerjaan";if(/bisnis|usaha|umkm|startup/.test(t))return "Bisnis & peluang uang";if(/ekonomi|rupiah|saham|inflasi|keuangan/.test(t))return "Ekonomi & keuangan";if(/beasiswa|sekolah|kampus|pendidikan/.test(t))return "Pendidikan & beasiswa";return fallback||"Berita Indonesia";}
async function summarize(env,title,source){if(!env.AI)return "Ringkasan otomatis belum tersedia. Baca sumber asli dan periksa informasi sebelum publikasi.";try{const r=await env.AI.run("@cf/meta/llama-3.1-8b-instruct",{messages:[{role:"system",content:"Anda asisten redaksi. Buat ringkasan berita Bahasa Indonesia 1-2 kalimat, netral, tidak menambah fakta, angka, kutipan, atau kesimpulan yang tidak tersedia. Jika judul saja tidak cukup, katakan bahwa isi perlu diperiksa dari sumber asli."},{role:"user",content:"Judul: "+title+"\nSumber: "+source+"\nBuat ringkasan singkat yang aman berdasarkan informasi terbatas ini."}],max_tokens:110});return (r.response||"").trim()||"Ringkasan belum tersedia; periksa sumber asli."}catch{return "Ringkasan AI gagal dibuat. Baca sumber asli dan periksa informasi sebelum publikasi.";}}
async function ingest(env){let inserted=0,checked=0,errors=[];for(const feed of FEEDS){try{const res=await fetch(feed.url,{headers:{"user-agent":"NUSAHubResearchBot/1.0 (+editorial RSS reader)","accept":"application/rss+xml, application/xml, text/xml"}});if(!res.ok)throw Error("HTTP "+res.status);const xml=await res.text();for(const raw of itemBlocks(xml).slice(0,12)){checked++;const title=tag(raw,"title");const url=validUrl(entryUrl(raw));if(!title||!url)continue;const published=tag(raw,"pubDate")||tag(raw,"published")||tag(raw,"updated");const date=published&&!Number.isNaN(Date.parse(published))?new Date(published).toISOString():new Date().toISOString();const source=feed.name==="Google News"?(tag(raw,"source")||"Google News"):feed.name;const category=categoryFor(title,feed.category);const summary=await summarize(env,title,source);const result=await env.NEWS_DB.prepare("INSERT OR IGNORE INTO research_items (title,url,source,category,summary,published_at,status,created_at) VALUES (?,?,?,?,?,?,?,?)").bind(title,url,source,category,summary,date,"pending",new Date().toISOString()).run();if(result.meta?.changes)inserted++;}}catch(e){errors.push(feed.name+": "+String(e.message||e));}}return {inserted,checked,errors};}
async function articleImage(articleUrl){
try{
const u=new URL(articleUrl);
if(u.protocol!=="http:"&&u.protocol!=="https:")return null;
const res=await fetch(u.href,{redirect:"follow",headers:{"user-agent":"Mozilla/5.0","accept":"text/html"}});
if(!res.ok)return null;
const html=(await res.text()).slice(0,800000);
const tags=html.match(new RegExp("<meta\\b[^>]*>","gi"))||[];
for(const tag of tags){
const pm=tag.match(new RegExp("(?:property|name)\\s*=\\s*[\"']([^\"']+)[\"']","i"));
const prop=pm?pm[1].toLowerCase():"";
if(prop!=="og:image"&&prop!=="twitter:image")continue;
const cm=tag.match(new RegExp("content\\s*=\\s*[\"']([^\"']+)[\"']","i"));
if(!cm)continue;
const imageUrl=new URL(cm[1].replace(/&amp;/g,"&"),res.url||u.href);
if(imageUrl.protocol==="http:"||imageUrl.protocol==="https:")return imageUrl.href;
}
return null;
}catch{return null;}
}
function authorized(req,env){const token=env.ADMIN_TOKEN;return !!token&&req.headers.get("authorization")==="Bearer "+token;}
async function handle(req,env){const url=new URL(req.url);if(url.pathname==="/api/health")return json({ok:true,service:"NUSAHub Research Engine",ai:!!env.AI,database:!!env.NEWS_DB});
if(url.pathname==="/api/featured"&&req.method==="GET"){const item=await env.NEWS_DB.prepare("SELECT id,title,url,source,category,summary,published_at FROM research_items WHERE status='published' AND featured=1 ORDER BY published_at DESC LIMIT 1").first();if(item){item.image_url=await articleImage(item.url);if(!item.image_url){const category=(item.category||"").toLowerCase();item.image_url=/teknologi|ai|digital/.test(category)?"https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1400&q=85":/bisnis|ekonomi/.test(category)?"https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1400&q=85":/karier|pekerjaan/.test(category)?"https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1400&q=85":/pendidikan|beasiswa/.test(category)?"https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1400&q=85":"https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1400&q=85";}}return json({item:item||null});}
if(url.pathname==="/api/news"&&req.method==="GET"){const limit=Math.min(30,Math.max(1,Number(url.searchParams.get("limit")||12)));const {results=[]}=await env.NEWS_DB.prepare("SELECT id,title,url,source,category,summary,published_at,created_at FROM research_items WHERE status='published' ORDER BY published_at DESC LIMIT ?").bind(limit).all();return json({items:results});}
if(url.pathname==="/api/trends"&&req.method==="GET"){const {results=[]}=await env.NEWS_DB.prepare("SELECT category,COUNT(*) AS count FROM research_items WHERE created_at >= datetime('now','-7 days') GROUP BY category ORDER BY count DESC").all();return json({items:results});}
if(url.pathname.startsWith("/api/admin/")){if(!authorized(req,env))return json({error:"Akses ditolak. Periksa ADMIN_TOKEN."},401);
if(url.pathname==="/api/admin/news"&&req.method==="GET"){const {results=[]}=await env.NEWS_DB.prepare("SELECT * FROM research_items WHERE status='pending' ORDER BY created_at DESC LIMIT 100").all();return json({items:results});}
if(url.pathname==="/api/admin/ingest"&&req.method==="POST")return json(await ingest(env));
const m=url.pathname.match(/^\/api\/admin\/news\/(\d+)$/);if(m&&req.method==="PATCH"){const id=Number(m[1]);const body=await req.json();const updates=[];const values=[];if(typeof body.summary==="string"){updates.push("summary=?");values.push(body.summary.slice(0,1200));}
if(body.featured===true){await env.NEWS_DB.prepare("UPDATE research_items SET featured=0").run();updates.push("featured=1");}
if(body.featured===false){updates.push("featured=0");}if(["pending","published","rejected"].includes(body.status)){updates.push("status=?");values.push(body.status);if(body.status==="published"){updates.push("published_at=?");values.push(new Date().toISOString());}}if(!updates.length)return json({error:"Tidak ada perubahan valid."},400);values.push(id);await env.NEWS_DB.prepare("UPDATE research_items SET "+updates.join(", ")+" WHERE id=?").bind(...values).run();return json({ok:true});}
return json({error:"Endpoint admin tidak ditemukan."},404);}
return null;}
export default {async fetch(req,env){try{const r=await handle(req,env);if(r)return r;const asset=await env.ASSETS.fetch(req);const path=new URL(req.url).pathname;if(path==="/"||path==="/index.html"){const headers=new Headers(asset.headers);headers.set("Cache-Control","no-store, no-cache, must-revalidate");return new Response(asset.body,{status:asset.status,statusText:asset.statusText,headers});}return asset;}catch(e){return json({error:"Kesalahan server",detail:String(e.message||e)},500);}},async scheduled(event,env,ctx){ctx.waitUntil(ingest(env));}};
