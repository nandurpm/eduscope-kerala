// Public YouTube embeds: never fetch media or expose scheduled/private video IDs.
const EDU_CHANNEL = "UC2NG5EOpzBRFZLqI-48zQ7Q";
const EDU_PLAYLISTS = [
  ["Mathematics","PLEAtXG9I-390"],["Physics","PLG1UEzGZ6I60"],
  ["Chemistry","PLEHbtPWo3gM1"],["Biology","PLMPM4zQE6w3w"],
  ["Social Science","PLiHhXZgV0G1"],["ICT","PLIjvBl6ZUyLs"],
  ["Malayalam","PLE2Tm_TiiMec"],["English","PLHzES-FPxRF0"],
  ["Hindi","PLMCUpf8O6TbA"],["Exam Paper Practice","PLLaeSRsK8BX0"]
];
let eduVideoMap = new Map(), eduSyncState = "Awaiting public channel sync";
const eduSafeId = s=>typeof s==="string" && /^[A-Za-z0-9_-]{11}$/.test(s);
function eduPlayer(button,kind,id){
 if(kind==="video"&&!eduSafeId(id))return;
 if(kind==="playlist"&&!EDU_PLAYLISTS.some(p=>p[1]===id))return;
 const slot=button.closest(".video-tile,.edu-video-slot");
 if(!slot)return;
 const player=document.createElement("iframe");
 player.className="edu-video-frame"+(id==="QC1cP4DqY2U"?" is-short":"");
 player.title=kind==="video"?"EduScope Kerala video":"EduScope Kerala subject playlist";
 player.src=kind==="video"?"https://www.youtube-nocookie.com/embed/"+id:"https://www.youtube-nocookie.com/embed/videoseries?list="+id;
 player.allow="encrypted-media; picture-in-picture; fullscreen";player.allowFullscreen=true;player.referrerPolicy="strict-origin-when-cross-origin";
 const prior=slot.querySelector("iframe");if(prior)prior.remove();
 slot.appendChild(player);button.textContent="Reload player";
}
function eduVideoMarkup(videoId,title){
 if(!eduSafeId(videoId))return "";
 return `<div class="edu-video-slot"><p class="kpi-caption">${v2Esc(title)}</p><div class="edu-player-actions"><button class="btn btn-primary" onclick="eduPlayer(this,'video','${videoId}')">▶ Play video</button><a class="btn btn-ghost" href="https://www.youtube.com/watch?v=${videoId}" target="_blank" rel="noopener noreferrer">YouTube-ൽ കാണുക ↗</a></div></div>`;
}
function eduVideoLibrary(){
 const today=v2El("home-today-lessons");if(!today)return;
 let panel=v2El("edu-public-videos");if(!panel){panel=document.createElement("section");panel.id="edu-public-videos";panel.className="panel";today.parentElement.insertAdjacentElement("afterend",panel);}
 const entries=[...eduVideoMap.entries()].sort((a,b)=>b[1].publishedAt.localeCompare(a[1].publishedAt));
 panel.innerHTML=`<h2 class="section-title">YouTube വീഡിയോ ലൈബ്രറി</h2><p class="edu-video-status">${v2Esc(eduSyncState)} • Only videos matched to their exact episode or unique lesson title are marked Published. Players load only on request.</p><div class="video-grid"><article class="video-tile"><h3>EduScope Kerala — Launch Promo</h3>${eduVideoMarkup("QC1cP4DqY2U","Public launch video · not a numbered episode")}</article>${entries.map(([id,v])=>`<article class="video-tile"><span class="chip" data-status="ok">${v2Esc(id)} · Published</span><h3>${v2Esc(V2_CALENDAR_BY_ID.get(id).title)}</h3>${eduVideoMarkup(v.videoId,v.title)}</article>`).join("")}</div><h3 class="subhead" style="margin-top:1.4rem">Subject playlists · വിഷയാടിസ്ഥാനത്തിലുള്ള വീഡിയോകൾ</h3><p class="kpi-caption">Official public YouTube playlists automatically include newly added videos. Empty playlists show no lessons until the channel adds videos.</p><div class="video-grid">${EDU_PLAYLISTS.map(([name,id])=>`<article class="video-tile"><h4>${v2Esc(name)}</h4><button class="btn btn-primary" onclick="eduPlayer(this,'playlist','${id}')">▶ Open playlist</button><a class="btn btn-ghost" href="https://www.youtube.com/playlist?list=${id}" target="_blank" rel="noopener noreferrer">YouTube ↗</a></article>`).join("")}</div>`;
}
const eduBaseHome=renderHome;renderHome=function(){eduBaseHome();eduVideoLibrary();};
const eduBaseLesson=renderActiveChapter;renderActiveChapter=function(){eduBaseLesson();const ep=V2_CALENDAR_BY_ID.get(appState.activeChapterId),v=eduVideoMap.get(appState.activeChapterId);if(ep&&v&&v2El("chapter-detail-container"))v2El("chapter-detail-container").insertAdjacentHTML("afterbegin",`<section class="panel"><h3 class="subhead">ഈ പാഠത്തിന്റെ വീഡിയോ</h3>${eduVideoMarkup(v.videoId,v.title)}</section>`);};
const eduBaseCalendar=renderCalendar;renderCalendar=function(){eduBaseCalendar();for(const [id,v] of eduVideoMap){const row=document.querySelector('[data-episode-id="'+id+'"]');if(row&&row.lastElementChild)row.lastElementChild.innerHTML=eduVideoMarkup(v.videoId,"Watch");}};
async function eduLoadPublicVideos(){
 try{
  const response=await fetch("./videos.json",{cache:"no-store",credentials:"omit"});
  if(!response.ok)throw new Error("Manifest unavailable");
  const manifest=await response.json();
  if(manifest.schema!==1||manifest.channelId!==EDU_CHANNEL||!manifest.episodes||typeof manifest.episodes!=="object")throw new Error("Wrong channel or schema");
  const seen=new Set();for(const [id,v] of Object.entries(manifest.episodes)){
   if(!V2_CALENDAR_BY_ID.has(id)||!v||!eduSafeId(v.videoId)||seen.has(v.videoId)||!Number.isFinite(Date.parse(v.publishedAt))||Date.parse(v.publishedAt)>Date.now())continue;
   seen.add(v.videoId);eduVideoMap.set(id,v);const ep=V2_CALENDAR_BY_ID.get(id);ep.status="Published";ep.videoUrl="https://www.youtube.com/watch?v="+v.videoId;
  }
  eduSyncState=manifest.lastSuccess?"Last successful public-feed check: "+new Date(manifest.lastSuccess).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST":"No successful automatic feed check recorded yet";
 }catch{eduSyncState="Automatic feed data unavailable; official playlists and verified launch promo remain accessible.";}
 renderHome();renderActiveChapter();renderCalendar();
}
const eduBaseInit=initApp;initApp=async function(){await eduBaseInit();await eduLoadPublicVideos();};
