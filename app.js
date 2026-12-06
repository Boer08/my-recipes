(() => {
  const $ = id => document.getElementById(id);
  const recipes = window.RECIPES || [];
  let currentRecipe = null, currentStep = 0, servings = 4;
  const checkedIngredients = new Set();
  let timerEnd = null, timerHandle = null, audioCtx = null;
  let editingNoteId = null;

  function formatQty(q){
    if(q == null) return "";
    const r = Math.round(q*100)/100, whole = Math.floor(r), frac = r-whole;
    const map = [[0.25,"¼"],[0.5,"½"],[0.75,"¾"]];
    for(const [v,s] of map){ if(Math.abs(frac-v)<0.02) return (whole?whole+" ":"")+s; }
    return Number.isInteger(r) ? String(r) : String(r);
  }
  function formatTime(sec){
    sec=Math.max(0,Math.ceil(sec));
    return `${String(Math.floor(sec/60)).padStart(2,"0")}:${String(sec%60).padStart(2,"0")}`;
  }
  function renderHome(){
    $("pageTitle").textContent="Dinner";
    $("homeView").classList.remove("hidden");
    $("recipeView").classList.add("hidden");
    $("homeBtn").classList.add("hidden");
    $("recipeGrid").innerHTML="";
    recipes.forEach(r=>{
      const b=document.createElement("button");
      b.className="recipe-tile";
      b.innerHTML=`<p class="eyebrow">${r.category}</p><h3>${r.name}</h3><p>${r.meta}</p>`;
      b.onclick=()=>openRecipe(r.id);
      $("recipeGrid").appendChild(b);
    });
  }
  function openRecipe(id){
    currentRecipe=recipes.find(r=>r.id===id);
    if(!currentRecipe) return;
    checkedIngredients.clear();
    servings=Number(localStorage.getItem(`servings:${id}`)) || currentRecipe.baseServings;
    currentStep=Number(localStorage.getItem(`step:${id}`)) || 0;
    if(currentStep>=currentRecipe.steps.length) currentStep=0;
    $("homeView").classList.add("hidden");
    $("recipeView").classList.remove("hidden");
    $("homeBtn").classList.remove("hidden");
    $("pageTitle").textContent=currentRecipe.name;
    $("recipeName").textContent=currentRecipe.name;
    $("recipeCategory").textContent=currentRecipe.category;
    $("recipeMeta").textContent=`${currentRecipe.meta} • base recipe serves ${currentRecipe.baseServings}`;
    $("servingsSlider").value=servings;
    $("servingsValue").textContent=servings;
    renderIngredients();
    renderStep();
    switchTab("ingredients");
  }
  function ingredientAmount(ingredient) {
    const quantity = ingredient.qty == null ? "" : formatQty(ingredient.qty * servings / currentRecipe.baseServings);
    return [quantity, ingredient.unit].filter(Boolean).join(" ");
  }

  function renderIngredients() {
    const list = $("ingredientsList");
    list.replaceChildren();
    currentRecipe.ingredients.forEach((ingredient, index) => {
      const row = document.createElement("label");
      row.className = "ingredient-row";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = checkedIngredients.has(index);
      checkbox.onchange = () => {
        if (checkbox.checked) checkedIngredients.add(index);
        else checkedIngredients.delete(index);
        updateGroceryShare();
      };

      const description = document.createElement("span");
      const amount = ingredientAmount(ingredient);
      if (amount) {
        const quantity = document.createElement("strong");
        quantity.textContent = amount;
        description.append(quantity, " ");
      }
      description.append(ingredient.item);
      row.append(checkbox, description);
      list.append(row);
    });
    updateGroceryShare();
  }

  function updateGroceryShare() {
    const missing = currentRecipe.ingredients.filter((_, index) => !checkedIngredients.has(index));
    const email = $("groceryEmail");
    const whatsapp = $("groceryWhatsApp");
    $("groceryShare").classList.toggle("hidden", missing.length === 0);
    if (!missing.length) {
      $("groceryStatus").textContent = "You have all the ingredients.";
      email.removeAttribute("href");
      whatsapp.removeAttribute("href");
      return;
    }

    const ingredientLabel = missing.length === 1 ? "ingredient" : "ingredients";
    $("groceryStatus").textContent = `${missing.length} ${ingredientLabel} to buy`;
    const subject = `Grocery list for ${currentRecipe.name}`;
    const servingLabel = servings === 1 ? "serving" : "servings";
    const items = missing.map(ingredient => `- ${[ingredientAmount(ingredient), ingredient.item].filter(Boolean).join(" ")}`);
    const message = [`${subject} (${servings} ${servingLabel})`, "", ...items].join("\n");
    email.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message.replace(/\n/g, "\r\n"))}`;
    whatsapp.href = `https://wa.me/?text=${encodeURIComponent(message)}`;
  }
  function switchTab(tab){
    document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
    $("ingredientsTab").classList.toggle("hidden",tab!=="ingredients");
    $("guidedTab").classList.toggle("hidden",tab!=="guided");
    $("notesTab").classList.toggle("hidden",tab!=="notes");
    if(tab==="notes"){ populateNoteSections(); renderNotes(); }
  }

  function notesKey(){ return `notes:${currentRecipe.id}`; }

  function getNotes(){
    try { return JSON.parse(localStorage.getItem(notesKey()) || "[]"); }
    catch(e){ return []; }
  }

  function setNotes(notes){
    localStorage.setItem(notesKey(), JSON.stringify(notes));
  }

  function noteSectionOptions(){
    const options = [
      {value:"general", label:"General / whole recipe"},
      {value:"ingredients", label:"Ingredients"}
    ];
    currentRecipe.steps.forEach((s,i)=>options.push({value:`step-${i+1}`, label:`Step ${i+1}: ${s.title}`}));
    return options;
  }

  function populateNoteSections(){
    const select=$("noteSection");
    const previous=select.value;
    select.innerHTML="";
    noteSectionOptions().forEach(o=>{
      const opt=document.createElement("option");
      opt.value=o.value; opt.textContent=o.label; select.appendChild(opt);
    });
    if([...select.options].some(o=>o.value===previous)) select.value=previous;
  }

  function sectionLabel(value){
    const found=noteSectionOptions().find(o=>o.value===value);
    return found ? found.label : value;
  }

  function saveNote(){
    const text=$("noteText").value.trim();
    if(!text){ alert("Write a note first."); return; }
    const notes=getNotes();
    if(editingNoteId){
      const n=notes.find(n=>n.id===editingNoteId);
      if(n){
        n.text=text;
        n.section=$("noteSection").value;
        n.updatedAt=new Date().toISOString();
      }
    }else{
      notes.unshift({
        id:`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
        recipeId:currentRecipe.id,
        recipeName:currentRecipe.name,
        section:$("noteSection").value,
        text,
        createdAt:new Date().toISOString()
      });
    }
    setNotes(notes);
    editingNoteId=null;
    $("noteText").value="";
    $("saveNoteBtn").textContent="Save note";
    renderNotes();
  }

  function renderNotes(){
    const list=$("notesList");
    const notes=getNotes().sort((a,b)=>new Date(b.updatedAt||b.createdAt)-new Date(a.updatedAt||a.createdAt));
    list.innerHTML="";
    if(!notes.length){
      list.innerHTML='<div class="empty-notes">No notes saved for this recipe yet.</div>';
      return;
    }
    notes.forEach(n=>{
      const card=document.createElement("article");
      card.className="note-card";
      const when=new Date(n.updatedAt||n.createdAt);
      const safeText=document.createElement("div");
      safeText.textContent=n.text;
      card.innerHTML=`<div class="note-card-header"><span class="note-section">${sectionLabel(n.section)}</span><span class="note-date">${when.toLocaleString()}</span></div>
        <p class="note-body"></p>
        <div class="note-actions"><button class="secondary edit-note">Edit</button><button class="ghost delete-note">Delete</button></div>`;
      card.querySelector(".note-body").textContent=n.text;
      card.querySelector(".edit-note").onclick=()=>{
        editingNoteId=n.id;
        $("noteSection").value=n.section;
        $("noteText").value=n.text;
        $("saveNoteBtn").textContent="Update note";
        $("noteText").focus();
        window.scrollTo({top:$("noteText").getBoundingClientRect().top+window.scrollY-90,behavior:"smooth"});
      };
      card.querySelector(".delete-note").onclick=()=>{
        if(confirm("Delete this note?")){
          setNotes(getNotes().filter(x=>x.id!==n.id));
          if(editingNoteId===n.id){ editingNoteId=null; $("noteText").value=""; $("saveNoteBtn").textContent="Save note"; }
          renderNotes();
        }
      };
      list.appendChild(card);
    });
  }

  function exportNotes(){
    const payload={
      app:"My Dinner Recipes",
      version:1,
      exportedAt:new Date().toISOString(),
      recipe:{id:currentRecipe.id,name:currentRecipe.name},
      notes:getNotes()
    };
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    const date=new Date().toISOString().slice(0,10);
    a.href=url;
    a.download=`${currentRecipe.id}-notes-${date}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  async function importNotes(file){
    try{
      const payload=JSON.parse(await file.text());
      const imported=Array.isArray(payload) ? payload : payload.notes;
      if(!Array.isArray(imported)) throw new Error("No notes array");
      const current=getNotes();
      const byId=new Map(current.map(n=>[n.id,n]));
      imported.forEach(n=>{
        if(!n || typeof n.text!=="string") return;
        const note={
          ...n,
          id:n.id || `${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
          recipeId:currentRecipe.id,
          recipeName:currentRecipe.name,
          section:n.section || "general",
          createdAt:n.createdAt || new Date().toISOString()
        };
        byId.set(note.id,note);
      });
      setNotes([...byId.values()]);
      renderNotes();
      alert("Notes backup imported.");
    }catch(e){
      alert("That file could not be imported as a notes backup.");
    }finally{
      $("importNotesInput").value="";
    }
  }
  function renderStep(){
    stopTimer(false);
    const s=currentRecipe.steps[currentStep], total=currentRecipe.steps.length, pct=Math.round(((currentStep+1)/total)*100);
    $("stepProgress").textContent=`Step ${currentStep+1} of ${total}`;
    $("progressPercent").textContent=`${pct}%`;
    $("progressBar").style.width=`${pct}%`;
    $("stepNumber").textContent=`STEP ${currentStep+1}`;
    $("stepTitle").textContent=s.title;
    $("stepInstruction").textContent="";
    const checklist=$("stepChecklist");
    checklist.innerHTML="";
    const actions = Array.isArray(s.actions) ? s.actions : (s.instruction ? [s.instruction] : []);
    actions.forEach((action,i)=>{
      const label=document.createElement("label");
      label.className="step-action";
      label.innerHTML=`<input type="checkbox" data-action-index="${i}"><span></span>`;
      label.querySelector("span").textContent=action;
      checklist.appendChild(label);
    });
    $("prepText").textContent=s.prep || "Nothing else needs preparing.";
    $("stepCheckbox").checked=false;
    $("nextStepBtn").textContent=currentStep===total-1?"✓ Finish recipe":"✓ Done — next step";
    $("timerPanel").classList.toggle("hidden",!s.timerSec);
    $("timerPanel").classList.remove("timer-warning");
    if(s.timerSec){
      $("timerDisplay").textContent=formatTime(s.timerSec);
      $("timerStartBtn").textContent="Start";
      $("timerNote").textContent=`Suggested timer: ${formatTime(s.timerSec)}.`;
    }
    localStorage.setItem(`step:${currentRecipe.id}`,currentStep);
  }
  function initAudio(){
    if(!audioCtx){
      const AC=window.AudioContext||window.webkitAudioContext;
      if(AC) audioCtx=new AC();
    }
    if(audioCtx&&audioCtx.state==="suspended") audioCtx.resume();
  }
  function alarm(){
    try{
      initAudio();
      if(audioCtx){
        const osc=audioCtx.createOscillator(), gain=audioCtx.createGain();
        osc.frequency.value=880; gain.gain.value=.18; osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(); setTimeout(()=>osc.stop(),1200);
      }
      if(navigator.vibrate) navigator.vibrate([300,150,300,150,500]);
    }catch(e){}
    $("timerNote").textContent="⏰ Timer finished. Check the pan, then continue when ready.";
  }
  function updateTimer(){
    if(!timerEnd) return;
    const rem=Math.max(0,Math.ceil((timerEnd-Date.now())/1000));
    $("timerDisplay").textContent=formatTime(rem);

    const warning = rem > 0 && rem <= 15;
    $("timerPanel").classList.toggle("timer-warning", warning);
    if(warning){
      $("timerNote").textContent=`⚠️ ${rem} second${rem===1?"":"s"} remaining`;
    }

    if(rem<=0){
      clearInterval(timerHandle); timerHandle=null; timerEnd=null;
      $("timerPanel").classList.remove("timer-warning");
      $("timerStartBtn").textContent="Start"; alarm();
    }
  }
  function startTimer(){
    initAudio();
    const s=currentRecipe.steps[currentStep];
    if(!timerEnd){
      const p=$("timerDisplay").textContent.split(":").map(Number);
      const rem=p[0]*60+p[1];
      timerEnd=Date.now()+(rem||s.timerSec)*1000;
      timerHandle=setInterval(updateTimer,250);
      $("timerStartBtn").textContent="Pause";
      $("timerNote").textContent="Timer running. You can prepare the next items while it runs.";
    }else stopTimer(true);
  }
  function stopTimer(preserve){
    if(timerHandle) clearInterval(timerHandle);
    timerHandle=null;
    if(preserve&&timerEnd){
      const rem=Math.max(0,Math.ceil((timerEnd-Date.now())/1000));
      $("timerDisplay").textContent=formatTime(rem);
      $("timerNote").textContent="Timer paused.";
    }
    timerEnd=null;
    if(!preserve) $("timerPanel").classList.remove("timer-warning");
    if($("timerStartBtn")) $("timerStartBtn").textContent="Start";
  }
  function resetTimer(){
    stopTimer(false);
    $("timerPanel").classList.remove("timer-warning");
    const s=currentRecipe.steps[currentStep];
    $("timerDisplay").textContent=formatTime(s.timerSec||0);
    $("timerNote").textContent=`Suggested timer: ${formatTime(s.timerSec||0)}.`;
  }

  document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
  $("startCookingBtn").onclick=()=>{switchTab("guided");renderStep();};
  $("servingsSlider").oninput=e=>{
    servings=Number(e.target.value);
    $("servingsValue").textContent=servings;
    localStorage.setItem(`servings:${currentRecipe.id}`,servings);
    renderIngredients();
  };
  $("nextStepBtn").onclick=()=>{
    $("stepCheckbox").checked=true;
    if(currentStep<currentRecipe.steps.length-1){currentStep++;renderStep();window.scrollTo({top:0,behavior:"smooth"});}
    else{localStorage.setItem(`step:${currentRecipe.id}`,0);alert("✓ Recipe complete");currentStep=0;renderStep();}
  };
  $("prevStepBtn").onclick=()=>{
    if(currentStep===0){
      switchTab("ingredients");
      window.scrollTo({top:0,behavior:"smooth"});
      return;
    }
    currentStep--;
    renderStep();
  };
  $("timerStartBtn").onclick=startTimer;
  $("timerResetBtn").onclick=resetTimer;
  $("saveNoteBtn").onclick=saveNote;
  $("exportNotesBtn").onclick=exportNotes;
  $("importNotesInput").onchange=e=>{ if(e.target.files && e.target.files[0]) importNotes(e.target.files[0]); };
  $("homeBtn").onclick=renderHome;
  if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("service-worker.js").catch(()=>{}));}
  renderHome();
})();
