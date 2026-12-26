// Run with node --test test_site.cjs. Exercise the shipped code without network requests.
const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const html=fs.readFileSync(__dirname+"/index.html","utf8");
const source=html.split("<script>")[1].split("</script>")[0].replace(/\ninitApp\(\);\s*$/, "");
const data=html.split('id="study-data">')[1].split("</script>")[0];
function run(code){
  const elements=new Map();
  function getElementById(id){
    if(!elements.has(id)) elements.set(id,{
      value:id.includes("search")?"":"all",checked:false,style:{},dataset:{},
      textContent:id==="study-data"?data:"",innerHTML:"",
      insertAdjacentHTML(_,value){this.innerHTML+=value},querySelector(){return null}
    });
    return elements.get(id);
  }
  const context={assert,document:{getElementById,addEventListener(){}},window:{addEventListener(){}}};
  vm.runInNewContext(source+"\n"+code,context);
}

test("Each 49-question shuffle uses all four slots without changing saved answers",()=>run(`
 assert.equal(QUIZ_BANK.length,49);
 for(let round=0;round<20;round++){
   shuffleQuiz();
   const counts=[0,0,0,0];
   for(const q of QUIZ_BANK){
     const order=optionOrders.get(q.id);
     assert.equal([...order].sort().join(),"0,1,2,3");
     counts[order.indexOf(q.correct)]++;
     currentQuizIdx=filteredQuiz.indexOf(q);
     appState.quizAnswers[q.id]=q.correct;
     renderQuizQuestion();
     const buttons=v2El("quiz-options-list").innerHTML.split("<button").slice(1);
     assert.equal(buttons.length,4);
     order.forEach((index,i)=>{
       assert.ok(buttons[i].includes(","+index+")"));
       assert.ok(buttons[i].includes(v2Esc(q.options[index])));
       assert.equal(buttons[i].includes("selected-correct"),index===q.correct);
     });
   }
   assert.deepEqual(counts.sort(),[12,12,12,13]);
 }
`));

test("Incorrect retries update canonical score and weak review",()=>run(`
 filterQuiz();
 const q=filteredQuiz[0], wrong=(q.correct+1)%4;
 submitQuizAttempt(q.id,wrong);
 assert.equal(v2NormalizeState(appState).quizAnswers[q.id],wrong);
 v2El("quiz-weak-only").checked=true;
 filterQuiz();
 assert.equal(filteredQuiz.length,1);
 retryIncorrect();
 submitQuizAttempt(q.id,q.correct);
 nextQuizQuestion();
 assert.equal(filteredQuiz.length,0);
 assert.equal(appState.quizAnswers[q.id],q.correct);
`));

test("Slot transitions match the master register, including Sundays and published exceptions",()=>run(`
 const first=V2_CALENDAR[0], second=V2_CALENDAR[1];
 assert.equal(refreshSlots(Date.parse("2026-12-24T11:29:59Z")),false);
 assert.equal(refreshSlots(Date.parse("2026-12-24T11:30:00Z")),true);
 assert.equal(first.status,"Awaiting upload");
 second.status="Published";
 refreshSlots(Date.parse("2027-04-01T00:00:00Z"));
 assert.equal(second.status,"Published");
 assert.equal(V2_CALENDAR.filter(ep=>ep.status==="Awaiting upload").length,152);
 v2El("cal-status-filter").value="Awaiting upload";
 renderCalendar();
 assert.match(v2El("calendar-count").textContent,/^152 /);
`));

test("All 153 embedded slots agree with episodes.json",()=>{
 const rows=JSON.parse(data).calendar;
 const master=JSON.parse(fs.readFileSync(__dirname+"/episodes.json"));
 assert.equal(rows.length,master.length);
 for(const row of rows){
   const match=master.find(x=>x.id===row.id);
   assert.equal(row.date,match.date);
   assert.equal(row.time.padStart(5,"0"),match.time);
 }
});

test("Exam labels include both endpoints and expire the following day",()=>run(`
 for(const [id,start,end] of [["it","2027-02-01","2027-02-15"],["model","2027-02-16","2027-02-20"],["main","2027-03-01","2027-03-01"]]){
   function label(date){
     v2TodayIST=()=>date;
     updateCountdowns();
     return v2El("countdown-"+id+"-days").textContent;
   }
   assert.match(label(start),/Today/);
   assert.match(label(end),/Today|In progress/);
   assert.match(label(new Date(Date.parse(end)+86400000).toISOString().slice(0,10)),/Completed/);
 }
`));

test("All papers grouped once, core subjects first, single-subject search expanded",()=>run(`
 renderExams();
 const grid=v2El("exams-grid");
 assert.equal((grid.innerHTML.match(/data-paper-id=/g)||[]).length,75);
 assert.equal(V2_PAPERS.at(-1).subject,"Additional Hindi");
 assert.ok(!grid.innerHTML.includes(".pdf</h4>"));
 assert.ok(!grid.innerHTML.includes("<details open"));
 v2El("paper-search").value="2026 Biology";
 renderExams();
 assert.match(grid.innerHTML,/<details open>/);
 assert.match(grid.innerHTML,/Biology · Model 2026 · Set A/);
 assert.equal((grid.innerHTML.match(/data-paper-id=/g)||[]).length,4);
`));

test("Homepage study actions precede the countdown and all nine sections remain",()=>{
 assert.ok(html.indexOf('id="home-today-lessons"')<html.indexOf('id="countdown-main-days"'));
 assert.equal((html.match(/<section id="view-/g)||[]).length,9);
 assert.equal((source.match(/function eduLoadPublicVideos/g)||[]).length,1);
});

test("Home shows today's lessons plus next, countdowns from current IST date, no stale fallbacks",()=>{
 assert.ok(!html.includes("68 ദിവസം"));
 assert.ok(!html.includes("55 ദിവസം"));
 assert.ok(!html.includes("അവലംബ തീയതി: 2026 ഡിസംബർ 23"));
 run(`
  v2TodayIST=()=>"2026-12-26";
  updateCountdowns();
  assert.equal(v2El("countdown-main-days").textContent,"65 ദിവസം");
  assert.equal(v2El("countdown-model-days").textContent,"52 ദിവസം");
  assert.equal(v2El("countdown-it-days").textContent,"37 ദിവസം");
  renderHome();
  const cards=v2El("home-today-lessons").innerHTML;
  assert.ok(cards.includes("ഇന്ന്"));
  assert.ok(cards.includes("നാളെ"));
  assert.equal((cards.match(/<article/g)||[]).length,4);
  v2TodayIST=()=>"2027-02-28";
  updateCountdowns();
  assert.match(v2El("countdown-main-days").textContent,/Tomorrow/);
 `);
});

test("Featured videos section embeds verified channel videos with click-to-play facade",()=>{
  for(const id of ["4umA1CoyerM","55GB_O80L9U","3ztK-Mdt584","tdX3dWBVYjA","VHjlaWjKJsI"]) assert.ok(html.includes(`data-edu-video="${id}"`),id);
  for(const id of ["8ZAzK2XM1xk","QC1cP4DqY2U"]) assert.ok(html.includes(`data-edu-short="${id}"`),id);
  assert.ok(html.includes("പ്രധാന വീഡിയോകൾ"));
  assert.ok(html.includes("youtube-nocookie.com/embed/"));
  assert.ok(html.includes("prefers-reduced-motion"));
});

test("Featured player auto-embeds channel uploads playlist",()=>{
  assert.ok(html.includes('data-edu-playlist="UU2NG5EOpzBRFZLqI-48zQ7Q"'));
  assert.ok(html.includes("embed/videoseries?list="));
});

test("Visual refresh layer present with dark-mode and sticky header",()=>{
  assert.ok(html.includes("EduScope visual refresh"));
  assert.ok(html.includes("prefers-color-scheme:dark"));
  assert.ok(html.includes("position:sticky"));
});

test("Dark-mode contrast fix re-darkens white-hardcoded cards after light rules",()=>{
  const fix=html.indexOf("Dark-mode contrast fix");
  assert.ok(fix>html.indexOf(".edu-scard{scroll-snap-align"),"fix layer must come after light card rules");
  const layer=html.slice(fix,html.indexOf("</style>",fix));
  for(const sel of [".edu-vcard",".edu-scard",".status-card",".v2-promo",".video-tile","#exams-grid details",".study-hero h2"]) assert.ok(layer.includes(sel),sel);
  assert.ok(layer.includes("background:#10222e"));
  assert.ok(!/background:(#fff|white)\b/.test(layer),"no white surfaces in dark layer");
});

test("Audit fixes: manifest matches featured videos, SEO files, wording, version",()=>{
  const manifest=JSON.parse(fs.readFileSync(__dirname+"/videos.json","utf8"));
  const featured={"ES27-001":"VHjlaWjKJsI","ES27-002":"tdX3dWBVYjA","ES27-003":"3ztK-Mdt584","ES27-004":"55GB_O80L9U","ES27-005":"4umA1CoyerM"};
  for(const [ep,id] of Object.entries(featured)){
    assert.equal(manifest.episodes[ep].videoId,id,ep);
    assert.ok(html.includes(`data-edu-video="${id}"`),id);
  }
  assert.ok(html.includes('<link rel="canonical" href="https://eduscope-kerala.pages.dev/">'));
  assert.ok(fs.readFileSync(__dirname+"/robots.txt","utf8").includes("Sitemap:"));
  assert.ok(fs.readFileSync(__dirname+"/sitemap.xml","utf8").includes("https://eduscope-kerala.pages.dev/"));
  assert.ok(!html.includes("Notebook-ൽ"));
  assert.ok(!html.includes("മാസ്റ്റർ പ്രൊഡക്ഷൻ രജിസ്റ്റർ"));
  assert.ok(html.includes("EduScope Kerala V2.1"));
  assert.ok(!html.includes("V2.0"));
  assert.ok(html.includes('placeholder="പാഠം തിരയുക"'));
  assert.ok(html.includes("--label-size: 0.875rem"));
});

test("Mobile layout layer stacks phone widths with 44px+ targets after dark fix",()=>{
  const layer=html.indexOf('id="mobile-layout-2026-12-26"');
  assert.ok(layer>html.indexOf("Dark-mode contrast fix"),"mobile layer must come last");
  const css=html.slice(layer,html.indexOf("</style>",layer));
  assert.ok(css.includes("@media(max-width:760px)"));
  assert.ok(css.includes("@media(max-width:400px)"));
  for(const sel of [".site-header{position:static",".nav-btn{min-height:48px",".input-control,.select-control{width:100%;min-height:48px;font-size:1rem",".edu-shorts-row{grid-auto-columns:minmax(8.25rem,42vw)",".table-wrap{overflow-x:auto","table{min-width:35rem",".quiz-option{min-height:52px","env(safe-area-inset-bottom)"]) assert.ok(css.includes(sel),sel);
});

test("Contrast: light vars scoped to light mode, dark inks and active pills readable",()=>{
  // Regression: an unconditional :root{--page-wash:#f6f9fa} in the later layer
  // overrode the dark page background, leaving near-white headings/lede/footer
  // text on a cream page (1.07:1) in dark mode.
  assert.ok(html.includes("@media(prefers-color-scheme:light){:root{--primary:#007466;--page-wash:#f6f9fa}}"));
  assert.ok(!/(^|[}\n]):root\{--primary:#007466/.test(html),"light vars must not apply unconditionally");
  const fix=html.indexOf("Dark-mode contrast fix");
  const layer=html.slice(fix,html.indexOf("</style>",fix));
  assert.ok(layer.includes("--primary:#35c9b8"),"dark primary ink lightened");
  assert.ok(layer.includes(".level-pill.active{background:#0b6e63;color:#fff"));
  assert.ok(layer.includes(".chapter-tab.active{background:#0b6e63;color:#fff"));
  assert.ok(layer.includes("body,.v2-global{background:var(--page-wash)}"));
  // White text on the primary-button gradient needs >=4.5:1 at both stops.
  assert.ok(html.includes("linear-gradient(135deg,#00796b,#00695f)"));
  assert.ok(!html.includes("#009688"),"3.67:1 gradient stop removed");
  assert.ok(html.includes(".edu-video-status{font-size:.9rem;color:var(--on-surface-variant)"));
});
