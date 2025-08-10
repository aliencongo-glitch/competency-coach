
const TEMPLATES = {
  leadership: [
    "Tell me about a time you led a team through ambiguity.",
    "Describe a situation where you set direction and others followed."
  ],
  communication: [
    "Give an example of explaining a complex topic to a non‑expert audience.",
    "Describe a time your communication changed an outcome."
  ],
  stakeholder: [
    "Tell me about a time you influenced a difficult stakeholder without authority.",
    "Describe how you managed competing stakeholder priorities."
  ],
  risk: [
    "Give an example of identifying and mitigating a major risk.",
    "Describe a time benefits realisation or risk trade‑offs drove your decision."
  ],
  delivery: [
    "Tell me about delivering a complex programme to time, budget, and quality.",
    "Describe a project rescue you led. What did you do?"
  ],
  agile: [
    "Describe how you introduced or adapted Agile ways of working.",
    "Tell me about blending Agile with governance in a complex environment."
  ],
  analysis: [
    "Give an example where business analysis changed the solution.",
    "Describe how you translated business needs into technical requirements."
  ],
  resilience: [
    "Tell me about a setback you faced and how you responded.",
    "Describe a time you maintained performance under pressure."
  ],
  collaboration: [
    "Give an example of cross‑functional collaboration that unlocked value.",
    "Describe how you built a high‑performing team culture."
  ],
  portfolio: [
    "Tell me about balancing resources across a portfolio of initiatives.",
    "Describe how you aligned programmes to strategy and governance changes."
  ]
};

function extractSignals(text) {
  const lower = text.toLowerCase();
  const signals = {
    leadership: [/lead(er|ing|ship)/g, /high\-perform/g],
    communication: [/communicat(e|ion)/g, /report/g],
    stakeholder: [/stakeholder/g, /influenc/g, /governance/g],
    risk: [/risk/g, /benefit/g],
    delivery: [/deliver/g, /project/g, /program(me)?/g, /rescu/g],
    agile: [/agile/g, /user\s?centred|user\s?centered|ux/g],
    analysis: [/business\sanalysis|analyst/g, /requirement/g, /process\s(improve|optimi)/g],
    resilience: [/resilien/g, /pressure|setback/g],
    collaboration: [/collaborat/g, /cross\-functional|cross\scultural/g, /team\s(work|culture)/g],
    portfolio: [/portfolio/g, /resource\s(balance|allocat)/g, /strategy|strategic/g]
  };
  const matched = [];
  Object.entries(signals).forEach(([k, regs]) => {
    for (const r of regs) { if (lower.match(r)) { matched.push(k); break; } }
  });

  const sections = [
    /essential\s+skill[^\n]*([\s\S]{0,800})/i,
    /essential\s+knowledge[^\n]*([\s\S]{0,800})/i,
    /key\s+competenc[^\n]*([\s\S]{0,1200})/i,
    /purpose\s+of\s+the\s+role[^\n]*([\s\S]{0,800})/i,
    /key\s+accountabilit[^\n]*([\s\S]{0,1200})/i
  ];
  const extracts = [];
  for (const s of sections) {
    const m = text.match(s);
    if (m && m[1]) extracts.push(m[1]);
  }
  const bullets = extracts.join("\n")
    .split(/\n|\u2022|\-|•/)
    .map(b => b.trim())
    .filter(b => b.length > 0 && b.length < 180)
    .slice(0, 24);

  return { competencies: Array.from(new Set(matched)), bullets };
}

function download(filename, text) {
  const blob = new Blob([text], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

const els = {
  fileInput: document.getElementById("fileInput"),
  useSample: document.getElementById("useSample"),
  clearAll: document.getElementById("clearAll"),
  jdText: document.getElementById("jdText"),
  competencies: document.getElementById("competencies"),
  bullets: document.getElementById("bullets"),
  generate: document.getElementById("generate"),
  questions: document.getElementById("questions"),
  noQs: document.getElementById("noQs"),
  storyCompetency: document.getElementById("storyCompetency"),
  storyCue: document.getElementById("storyCue"),
  storyST: document.getElementById("storyST"),
  storyA: document.getElementById("storyA"),
  storyR: document.getElementById("storyR"),
  saveStory: document.getElementById("saveStory"),
  clearStory: document.getElementById("clearStory"),
  storyBank: document.getElementById("storyBank"),
  duration: document.getElementById("duration"),
  start: document.getElementById("start"),
  pause: document.getElementById("pause"),
  reset: document.getElementById("reset"),
  practiceQ: document.getElementById("practiceQ"),
  bar: document.getElementById("bar"),
  remaining: document.getElementById("remaining"),
  notes: document.getElementById("notes"),
  rating: document.getElementById("rating"),
  exportPack: document.getElementById("exportPack"),
  helpLink: document.getElementById("helpLink"),
  helpDialog: document.getElementById("helpDialog"),
  closeHelp: document.getElementById("closeHelp")
};

let parsed = { competencies: [], bullets: [] };
let generatedQs = [];
let storyBank = [];
let timer = { running: false, last: 0, remaining: 90, duration: 90, raf: 0 };

function fillCompetencyOptions() {
  els.storyCompetency.innerHTML = Object.keys(TEMPLATES).map(k => `<option value="${k}">${k}</option>`).join("");
}
fillCompetencyOptions();

function renderSignals() {
  els.competencies.innerHTML = parsed.competencies.length
    ? parsed.competencies.map(c => `<span class="chip">${c}</span>`).join("")
    : `<div class="hint">None yet — upload or paste a JD.</div>`;
  els.bullets.innerHTML = parsed.bullets.length
    ? parsed.bullets.map((b)=>`<li>• ${b}</li>`).join("")
    : `<div class="hint">Upload a JD to see highlights.</div>`;
}

function setJD(text) {
  els.jdText.value = text;
  parsed = extractSignals(text || "");
  renderSignals();
}

async function readPdf(file) {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const doc = await loadingTask.promise;
  let text = "";
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items.map(it => (it.str || "")).join(" ");
    text += "\n" + pageText;
  }
  return text;
}

// Uploads
els.fileInput.addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (file.name.toLowerCase().endsWith(".pdf")) {
    try {
      const text = await readPdf(file);
      setJD(text);
    } catch (err) {
      alert("PDF parsing failed. Try copy/paste the text instead.");
    }
  } else if (file.name.toLowerCase().endsWith(".txt")) {
    const text = await file.text();
    setJD(text);
  } else {
    alert("Please upload a PDF or TXT file.");
  }
});

// Controls
els.useSample.addEventListener("click", () => setJD(SAMPLE_JD));
els.clearAll.addEventListener("click", () => setJD(""));
els.jdText.addEventListener("input", (e) => setJD(e.target.value || ""));

els.generate.addEventListener("click", () => {
  const qs = [];
  const seen = new Set();
  const keys = parsed.competencies.length ? parsed.competencies : Object.keys(TEMPLATES);
  keys.forEach(k => (TEMPLATES[k]||[]).forEach(q => { if (!seen.has(q)) { seen.add(q); qs.push(q); }}));
  parsed.bullets.slice(0, 8).forEach(b => qs.push(`Walk me through an example related to: ${b}`));
  generatedQs = qs;
  els.noQs.style.display = qs.length ? "none" : "block";
  els.questions.innerHTML = qs.map(q=>`<li>${q}</li>`).join("");
});

els.saveStory.addEventListener("click", () => {
  const s = {
    id: crypto.randomUUID(),
    competency: els.storyCompetency.value,
    cue: els.storyCue.value,
    st: els.storyST.value,
    a: els.storyA.value,
    r: els.storyR.value
  };
  storyBank = [s, ...storyBank];
  els.storyCue.value = ""; els.storyST.value = ""; els.storyA.value = ""; els.storyR.value = "";
  renderStories();
});

els.clearStory.addEventListener("click", () => {
  els.storyCue.value = ""; els.storyST.value = ""; els.storyA.value = ""; els.storyR.value = "";
});

function renderStories() {
  if (!storyBank.length) { els.storyBank.innerHTML = `<div class="hint">Add stories and they will appear here.</div>`; return; }
  els.storyBank.innerHTML = storyBank.map(s => `
    <div class="story">
      <div class="meta">
        <span class="badge">${s.competency}</span>
        <span class="tiny">Cue: ${s.cue || "—"}</span>
        <span style="flex:1"></span>
        <button data-del="${s.id}">Delete</button>
      </div>
      <div class="grid2">
        <div><strong>S/T:</strong> ${s.st}</div>
        <div><strong>A:</strong> ${s.a}</div>
        <div><strong>R:</strong> ${s.r}</div>
      </div>
    </div>
  `).join("");
  els.storyBank.querySelectorAll("button[data-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-del");
      storyBank = storyBank.filter(x => x.id !== id);
      renderStories();
    });
  });
}
renderStories();

// Timer
function tick(now) {
  if (!timer.running) return;
  if (!timer.last) timer.last = now;
  const delta = (now - timer.last) / 1000;
  timer.last = now;
  timer.remaining = Math.max(0, timer.remaining - delta);
  const pct = Math.max(0, Math.min(100, (timer.remaining / timer.duration) * 100));
  els.bar.style.width = pct + "%";
  els.remaining.textContent = String(Math.ceil(timer.remaining));
  if (timer.remaining <= 0) { timer.running = false; }
  else { timer.raf = requestAnimationFrame(tick); }
}

els.start.addEventListener("click", () => {
  const pool = generatedQs.length ? generatedQs : Object.values(TEMPLATES).flat();
  const q = pool[Math.floor(Math.random() * pool.length)];
  els.practiceQ.textContent = q;
  const d = Number(els.duration.value || 90);
  timer.duration = d; timer.remaining = d; timer.last = 0;
  els.remaining.textContent = String(d);
  timer.running = true;
  cancelAnimationFrame(timer.raf || 0);
  timer.raf = requestAnimationFrame(tick);
});

els.pause.addEventListener("click", () => { timer.running = false; });
els.reset.addEventListener("click", () => {
  const d = Number(els.duration.value || 90);
  timer.duration = d; timer.remaining = d; timer.last = 0; timer.running = false;
  els.bar.style.width = "0%"; els.remaining.textContent = String(d);
});

els.exportPack.addEventListener("click", () => {
  const payload = {
    generatedAt: new Date().toISOString(),
    jdPreview: (els.jdText.value || "").slice(0, 1200),
    competencies: parsed.competencies,
    bullets: parsed.bullets,
    questions: generatedQs,
    storyBank,
    notes: els.notes.value,
    rating: els.rating.value
  };
  download("competency-coach-pack.json", JSON.stringify(payload, null, 2));
});

els.helpLink.addEventListener("click", (e) => { e.preventDefault(); document.getElementById("helpDialog").showModal(); });
els.closeHelp.addEventListener("click", () => document.getElementById("helpDialog").close());

const SAMPLE_JD = `Role title  Associate Director of Programmes and Business Analysis
Purpose: Lead programme, project and change managers to deliver publishing, product development, business change and technology projects. Manage business analysts and operational analysts to drive process improvement.
Key accountabilities: Strategy & Portfolio Management; Programme Delivery; Team Leadership & Development; Stakeholder Engagement.
Essential skills & experience: Leading programme managers/analysts; delivering complex multi‑disciplinary change; lifecycle delivery to time/budget/quality; Agile & UCD; senior stakeholder engagement; cross‑cultural teams; influence without authority; conflict resolution; risk & benefits; communication & reporting; resilience; commercial acumen.
Key competencies (functional): Programme Management; Relationship Management; Risk & Benefits Management; Portfolio Management; Customer‑centricity; Leadership; Resilience; Excellence; Integrity; Adaptability; Empathy.
Budget: £40m programmes p.a., £1.2m overheads. Team: 48 across Cambridge & Madrid.`;
