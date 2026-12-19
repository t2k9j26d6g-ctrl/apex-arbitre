/* APEX V2.5.0 — journal genou indépendant du moteur sportif et du cloud. */
(function(){
  'use strict';
  const KEY_KNEE='apex_knee_v250';
  const el=id=>document.getElementById(id);
  const root=el('rehab');
  if(!root)return;
  const dateNow=()=>localToday();
  const empty=()=>({schema:1,active:false,setup:{phase:'pre',side:'',surgery:'',consult:'',implant:'',instructions:'',goal:''},exercises:[],entries:[],schedule:[]});
  const phases={pre:'Préparation préopératoire',post:'Récupération postopératoire',return:'Reprise encadrée de l’activité'};
  const ranges={before:[0,10],after:[0,10],next:[0,10],flexion:[0,160],extension:[0,90],right:[15,100],left:[15,100],minutes:[0,600]};
  const clean=(v,n=2500)=>typeof v==='string'?v.slice(0,n):'';
  const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
  const dateOrEmpty=v=>validDate(v)?v:'';
  const number=(v,k)=>{if(v===null||v===''||v===undefined)return null;const n=Number(v),r=ranges[k];return Number.isFinite(n)&&n>=r[0]&&n<=r[1]?n:null};
  const normalize=x=>{
    if(!x||x.schema!==1||!Array.isArray(x.exercises)||!Array.isArray(x.entries)||!x.setup||typeof x.setup!=='object')throw new Error('Format non compatible');
    if(x.entries.length>20000||x.exercises.length>500)throw new Error('Journal trop volumineux');
    const s=x.setup, out=empty();
    out.active=x.active===true;
    out.setup={phase:Object.hasOwn(phases,s.phase)?s.phase:'pre',side:['Droit','Gauche'].includes(s.side)?s.side:'',surgery:dateOrEmpty(s.surgery),consult:dateOrEmpty(s.consult),implant:clean(s.implant,160),instructions:clean(s.instructions,3000),goal:clean(s.goal,200)};
    const ex=new Map();
    for(const a of x.exercises){if(!a||typeof a!=='object')continue;const id=clean(a.id,80),name=clean(a.name,120),dose=clean(a.dose,220);if(id&&name&&dose)ex.set(id,{id,name,dose,archived:a.archived===true})}
    out.exercises=[...ex.values()];
    const days=new Map();
    for(const a of x.entries){if(!a||!validDate(a.date))continue;const row={date:a.date,swelling:['Aucun','Stable','Augmenté'].includes(a.swelling)?a.swelling:'',note:clean(a.note),exercises:Array.isArray(a.exercises)?a.exercises.filter(v=>typeof v==='string').slice(0,500).map(v=>clean(v,350)):[]};for(const k of Object.keys(ranges))row[k]=number(a[k],k);days.set(row.date,row)}
    out.entries=[...days.values()].sort((a,b)=>a.date.localeCompare(b.date));
    if(x.schedule!==undefined&&!Array.isArray(x.schedule))throw new Error('Planning non compatible');
    if((x.schedule||[]).length>20000)throw new Error('Planning trop volumineux');
    const scheduled=new Map();
    for(const a of x.schedule||[]){if(!a||!validDate(a.date)||!Array.isArray(a.exercises))continue;
      const items=new Map();
      for(const ex of a.exercises.slice(0,500)){if(!ex||typeof ex!=='object')continue;const id=clean(ex.id,80),name=clean(ex.name,120),dose=clean(ex.dose,220);if(id&&name&&dose)items.set(id,{id,name,dose})}
      if(items.size||a.pending===true)scheduled.set(a.date,{date:a.date,exercises:[...items.values()],pending:items.size===0,cancelled:a.cancelled===true});
    }
    out.schedule=[...scheduled.values()].sort((a,b)=>a.date.localeCompare(b.date));
    return out;
  };
  let data=empty(), readError=false, storageError=false;
  try{const raw=localStorage.getItem(KEY_KNEE);if(raw)data=normalize(JSON.parse(raw))}catch(e){readError=true;storageError=true;console.warn('APEX genou : journal non lisible',e)}
  function status(msg,error=false){const n=el('rehabStatus');n.textContent=msg;n.dataset.error=String(error)}
  function commit(candidate,msg){
    if(readError){status('Journal illisible. Exporte la copie brute ou importe une sauvegarde compatible avant toute modification.',true);return false}
    const next=normalize(candidate);
    try{localStorage.setItem(KEY_KNEE,JSON.stringify(next));data=next;storageError=false;status(msg);return true}
    catch(e){storageError=true;status('Enregistrement impossible sur cet appareil. Rien n’a été modifié.',true);return false}
  }
  const formatDate=v=>v?new Date(v+'T12:00:00').toLocaleDateString('fr-FR'):'—';
  const val=(v,unit='')=>v===null||v===undefined||v===''?'—':String(v).replace('.',',')+unit;
  function node(tag,txt,cls){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n}
  function button(label,fn,cls='ghost'){const b=node('button',label,cls);b.type='button';b.addEventListener('click',fn);return b}
  function setFields(form,obj){for(const [k,v] of Object.entries(obj)){const n=form.elements.namedItem(k);if(n)n.value=v??''}}
  function getFields(form){return Object.fromEntries(new FormData(form).entries())}
  const setup=el('rehabSetup'),journal=el('rehabJournal'),exerciseForm=el('rehabExerciseForm');
  const labelExercise=a=>a.name+' — '+a.dose;
  function checkedExercises(){return [...el('rehabExerciseChecks').querySelectorAll('input:checked')].map(n=>n.value)}
  const prehabCatalog=[
    {name:'Contraction isométrique du quadriceps',group:'Quadriceps · activation',how:'Assis ou allongé, jambe tendue et soutenue. Contracter l’avant de la cuisse en rapprochant doucement l’arrière du genou du support. Relâcher complètement.',focus:'Contrôle de la contraction, sans mouvement forcé ni charge ajoutée.'},
    {name:'Extension courte sur serviette roulée',group:'Quadriceps · contrôle',how:'Allongé, poser une serviette roulée sous le genou. Contracter la cuisse pour soulever progressivement le talon, sans décoller le genou de la serviette. Redescendre lentement.',focus:'Amplitude et maintien à définir avec le kiné.'},
    {name:'Élévation de jambe tendue',group:'Quadriceps · contrôle',how:'Allongé, contracter la cuisse de la jambe tendue, soulever légèrement la jambe puis la redescendre en contrôlant le mouvement.',focus:'À faire uniquement si le genou reste bien tendu, sans compensation ni douleur croissante. Si le verrouillage est difficile, le signaler au kiné.'},
    {name:'Extension du genou assis',group:'Quadriceps · renforcement',how:'Assis sur une chaise stable, tendre progressivement le genou dans l’amplitude autorisée, puis revenir lentement.',focus:'Sans poids ni résistance par défaut ; amplitude à déterminer avec le kiné.'},
    {name:'Contraction isométrique des fessiers',group:'Fessiers · activation',how:'Assis ou allongé, contracter les fessiers puis relâcher progressivement, sans déplacer le bassin.',focus:'Travail musculaire sans appui supplémentaire sur le genou.'},
    {name:'Pont fessier bilatéral',group:'Fessiers et chaîne postérieure',how:'Allongé sur le dos, genoux fléchis et pieds posés. Soulever le bassin dans une amplitude confortable, puis redescendre lentement.',focus:'À valider selon la tolérance de la flexion et de l’appui. Pas de pont unilatéral automatique.'},
    {name:'Ouverture de hanche sur le côté (clamshell)',group:'Hanche · stabilité',how:'Allongé sur le côté, genoux fléchis selon la tolérance, garder les pieds ensemble et ouvrir doucement le genou supérieur sans rouler le bassin. Revenir lentement.',focus:'Aucune bande élastique par défaut ; déterminer le mouvement et les appuis avec le kiné.'}
  ];
  function renderCatalog(){
    const host=el('rehabCatalog');if(!host)return;host.replaceChildren();
    for(const a of prehabCatalog){
      const card=node('article',undefined,'rehab-catalog-card');const active=data.exercises.some(v=>!v.archived&&v.name===a.name);
      card.append(node('small',a.group),node('h3',a.name),node('p',a.how),node('p',a.focus,'rehab-note'));
      const select=button(active?'Déjà dans mes exercices':'Sélectionner et renseigner le dosage',()=>{
        exerciseForm.elements.name.value=a.name;exerciseForm.elements.dose.value='';exerciseForm.elements.approved.checked=false;
        exerciseForm.scrollIntoView({block:'center',behavior:'smooth'});exerciseForm.elements.dose.focus();
      },'ghost');select.disabled=active;card.append(select);host.append(card)
    }
  }
  let showPastPlan=false;
  const planner=el('rehabPlanForm');
  const planMsg=(message,error=false)=>{const n=el('rehabPlanStatus');n.textContent=message;n.dataset.error=String(error)};
  const dayAdd=(date,delta)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10)};
  const isValidForDate=(day)=>data.setup.phase==='pre'&&(!data.setup.surgery||day<data.setup.surgery);
  const isCurrentExercise=ex=>data.exercises.some(a=>!a.archived&&a.id===ex.id&&a.name===ex.name&&a.dose===ex.dose);
  const sessionDone=a=>{const done=data.entries.find(r=>r.date===a.date)?.exercises||[];return a.exercises.filter(x=>done.includes(labelExercise(x))).length};
  const canCancel=a=>!a.cancelled&&a.date>=dateNow()&&sessionDone(a)===0;
  function cancelSessions(dates){
    if(commit({...data,schedule:data.schedule.map(a=>dates.includes(a.date)&&canCancel(a)?{...a,cancelled:true}:a)},'Planning genou mis à jour.')){renderPlan();renderPlanner();planMsg('Séance(s) annulée(s). Elles restent dans l’historique.')}
    else planMsg('Échec de l’enregistrement ; aucune séance modifiée.',true)
  }
  function showPlanner(open){el('rehabPlanEditor').hidden=!open;el('rehabPlanToggle').setAttribute('aria-expanded',String(open));el('rehabPlanToggle').textContent=open?'Fermer':'Programmer';if(open)renderPlanner()}
  function updatePlanApproval(){
    const selected=!!el('rehabPlanOptions').querySelector('input:checked');
    el('rehabPlanApproval').hidden=!selected;planner.elements.approved.required=selected;
    if(!selected)planner.elements.approved.checked=false;
    const hint=el('rehabPlanRules');
    const invalid=!isValidForDate(planner.elements.start.value);
    hint.textContent=readError?'Journal illisible : importe une sauvegarde compatible.':invalid?'Cette date ne peut pas être programmée en préopératoire.':selected?'Confirme les consignes validées avant d’ajouter les exercices.':'Sans exercice sélectionné, la séance sera réservée « À définir », sans consigne d’entraînement.';
  }
  function renderPlanner(){
    const options=el('rehabPlanOptions'),chosen=new Set([...options.querySelectorAll('input:checked')].map(a=>a.value));
    const available=data.exercises.filter(a=>!a.archived),today=dateNow();options.replaceChildren();
    for(const a of available){const label=node('label',undefined,'rehab-plan-check'),input=node('input');input.type='checkbox';input.name='exercise';input.value=a.id;input.checked=chosen.has(a.id);label.append(input,node('span',labelExercise(a)));options.append(label)}
    if(!available.length)options.append(node('p','Aucun exercice validé pour le moment. Tu peux quand même réserver une séance.','muted'));
    if(!planner.elements.start.value||planner.elements.start.value<today)planner.elements.start.value=today;
    planner.elements.start.min=today;
    planner.elements.end.min=planner.elements.start.value;
    const valid=isValidForDate(planner.elements.start.value);
    const max=data.setup.surgery&&data.setup.phase==='pre'?dayAdd(data.setup.surgery,-1):'';
    for(const field of [planner.elements.start,planner.elements.end]){if(max)field.max=max;else field.removeAttribute('max')}
    el('rehabPlanSubmit').disabled=!valid||readError;updatePlanApproval();
    el('rehabPlanRecurrence').hidden=planner.elements.repeat.value!=='weekly';planner.elements.end.required=planner.elements.repeat.value==='weekly';planner.elements.end.disabled=planner.elements.repeat.value!=='weekly';
    el('rehabPlanCancelAll').hidden=!data.schedule.some(canCancel);
    const count=data.schedule.filter(a=>!a.cancelled&&a.date>=today).length;
    el('rehabPlanSummary').textContent=data.setup.phase!=='pre'?'Préhabilitation terminée : aucune nouvelle séance préopératoire ne peut être programmée.':data.setup.surgery&&today>=data.setup.surgery?'Date de l’intervention atteinte : programmation préopératoire suspendue.':count?count+' séance(s) de renforcement à venir.':'Aucune séance de renforcement programmée.';
  }
  el('rehabPlanToggle').addEventListener('click',()=>showPlanner(el('rehabPlanEditor').hidden));
  el('rehabPlanChoose').addEventListener('click',()=>{go('rehab');exerciseForm.scrollIntoView({block:'center',behavior:'smooth'})});
  el('rehabPlanFromExercises').addEventListener('click',()=>{go('plan');showPlanner(true);el('rehabPlanEditor').scrollIntoView({block:'center',behavior:'smooth'})});
  // Les choix de dates et de fréquence sont saisis, jamais prescrits par APEX.
  el('rehabPlanOptions').addEventListener('change',()=>{planner.elements.approved.checked=false;updatePlanApproval()});
  planner.elements.repeat.addEventListener('change',renderPlanner);
  planner.elements.start.addEventListener('change',renderPlanner);
  el('rehabPlanCancelAll').addEventListener('click',()=>{const dates=data.schedule.filter(canCancel).map(a=>a.date);if(dates.length&&confirm('Annuler les '+dates.length+' séance(s) genou à venir non commencées ? L’historique reste conservé.'))cancelSessions(dates)});
  planner.addEventListener('submit',e=>{
    e.preventDefault();const f=new FormData(planner),start=String(f.get('start')||''),repeat=f.get('repeat')==='weekly',end=repeat?String(f.get('end')||''):start;
    const selected=data.exercises.filter(a=>!a.archived&&f.getAll('exercise').includes(a.id)).map(({id,name,dose})=>({id,name,dose}));
    if(selected.length&&!planner.elements.approved.checked)return planMsg('Confirme les exercices et la fréquence validés, ou désélectionne les exercices pour réserver seulement.',true);
    if(!validDate(start)||!validDate(end)||start<dateNow()||end<start||end>dayAdd(start,365)||!isValidForDate(start)||!isValidForDate(end))return planMsg('Vérifie les dates : période de 366 jours maximum, avant l’intervention si sa date est renseignée.',true);
    const weekdays=new Set(f.getAll('weekday').map(Number));if(repeat&&!weekdays.size)return planMsg('Choisis au moins un jour de la semaine.',true);
    const dates=[];for(let day=start;day<=end;day=dayAdd(day,1)){if(!repeat||weekdays.has(new Date(day+'T12:00:00Z').getUTCDay()))dates.push(day)}
    if(!dates.length)return planMsg('Aucune date ne correspond aux jours sélectionnés.',true);
    const schedule=new Map(data.schedule.map(a=>[a.date,a]));let added=0,skipped=0;
    for(const day of dates){const previous=schedule.get(day);if(previous&&!previous.cancelled&&!(previous.pending&&selected.length)){skipped++;continue}
      schedule.set(day,{date:day,exercises:selected,pending:selected.length===0,cancelled:false});added++;
    }
    if(!added)return planMsg('Ces dates sont déjà programmées. Annule les séances non commencées à modifier, puis reprogramme-les.',true);
    if(commit({...data,schedule:[...schedule.values()]},'Planning genou enregistré.')){planner.elements.approved.checked=false;renderPlan();renderPlanner();planMsg(added+(selected.length?' séance(s) ajoutée(s) ou complétée(s).':' séance(s) réservée(s) à définir.')+(skipped?' '+skipped+' date(s) déjà programmée(s), inchangée(s).':''));showPlanner(false)}
    else planMsg('Échec de l’enregistrement ; planning inchangé.',true);
  });
  function makePlanRow(a){
    const today=dateNow(),done=sessionDone(a),past=a.date<today,valid=isValidForDate(a.date)&&a.exercises.every(isCurrentExercise);
    const row=node('article',undefined,'plan-row rehab-plan-row '+(past?'past':a.date===today?'today':''));
    row.dataset.date=a.date;row.dataset.cancelled=String(a.cancelled);
    const box=node('div',undefined,'datebox'),date=new Date(a.date+'T12:00:00Z');
    box.append(node('b',a.date.slice(8)+'/'+a.date.slice(5,7)),node('span',date.toLocaleDateString('fr-FR',{weekday:'short',timeZone:'UTC'})));
    const code=node('div','GEN','plan-code'),body=node('div',undefined,'plan-body');
    const stateLabel=a.cancelled?'Annulée':a.pending?'À définir':done===a.exercises.length?'Réalisée':done?'Partiellement réalisée':!valid&&!past?'À revalider':past?'Non renseignée':'Planifiée';
    body.append(node('h3','Renforcement genou · '+stateLabel));
    if(a.pending)body.append(node('p','Créneau réservé. Exercices et dosage à définir avec le kiné. Aucun exercice prescrit.'));
    for(const x of a.exercises)body.append(node('p',x.name+' — '+x.dose));
    if(!valid&&!past&&!a.cancelled&&done!==a.exercises.length)body.append(node('small','Consignes ou phase modifiées : fais revalider la séance avant de la réaliser.'));
    const actions=node('div',undefined,'rehab-plan-actions');
    if(a.pending&&!a.cancelled&&!past&&isValidForDate(a.date))actions.append(button('Compléter les exercices',()=>{
      planner.elements.start.value=a.date;planner.elements.repeat.value='once';planner.elements.approved.checked=false;
      for(const check of el('rehabPlanOptions').querySelectorAll('input'))check.checked=false;
      showPlanner(true);el('rehabPlanEditor').scrollIntoView({block:'center',behavior:'smooth'});
      if(!data.exercises.some(x=>!x.archived))planMsg('Ajoute d’abord les exercices validés via « Gérer mes exercices validés », puis complète ce créneau.');
    },'ghost'));
    if(!a.pending&&a.date<=today&&!a.cancelled)actions.append(button('Suivi de la séance',()=>{go('rehab');loadDay(a.date);journal.scrollIntoView({block:'start',behavior:'smooth'})},'ghost'));
    if(canCancel(a))actions.append(button('Annuler',()=>{if(confirm('Annuler la séance genou du '+formatDate(a.date)+' ?'))cancelSessions([a.date])}));
    row.append(box,code,body,actions);return row;
  }
  function refreshPlanVisibility(){
    const host=el('planTimeline'),toggle=el('apexPlanHistoryToggle');if(!host||!toggle)return;
    const today=dateNow(),rows=[...host.querySelectorAll('.plan-row')],past=rows.filter(a=>a.classList.contains('past')||a.dataset.cancelled==='true');
    for(const row of rows)row.hidden=!showPastPlan&&past.includes(row);
    toggle.textContent=showPastPlan?'Masquer l’historique':'Afficher l’historique ('+past.length+')';
    toggle.disabled=past.length===0;toggle.setAttribute('aria-pressed',String(showPastPlan));
    el('apexPlanRange').textContent=showPastPlan?'Toutes les dates':'À partir du '+formatDate(today);
    el('apexPlanCount').textContent=(rows.length-past.length)+' séance(s) à venir ou aujourd’hui · '+past.length+' passée(s) ou annulée(s) conservée(s)';
    el('apexPlanEmpty').hidden=showPastPlan?rows.length>0:rows.length>past.length;
    el('apexPlanReadOnly').hidden=!data.active;
  }
  const planRenderOriginal=renderPlan;
  renderPlan=function(){
    const result=planRenderOriginal.apply(this,arguments),host=el('planTimeline');
    const sports=[...host.querySelectorAll('.plan-row')];
    const plan=state.plan||[];
    sports.forEach((row,i)=>{row.dataset.date=plan[i]?.date||''});
    for(const a of data.schedule)host.append(makePlanRow(a));
    const all=[...host.querySelectorAll('.plan-row')];
    all.sort((a,b)=>a.dataset.date.localeCompare(b.dataset.date)||(Number(b.classList.contains('rehab-plan-row'))-Number(a.classList.contains('rehab-plan-row'))));
    if(all.length===host.children.length)host.replaceChildren(...all);
    refreshPlanVisibility();return result;
  };
  el('apexPlanHistoryToggle').addEventListener('click',()=>{showPastPlan=!showPastPlan;refreshPlanVisibility()});

  function renderExercises(selected=checkedExercises()){
    const host=el('rehabExercises'), checks=el('rehabExerciseChecks');renderCatalog();
    host.replaceChildren();checks.replaceChildren();
    const available=data.exercises.filter(a=>!a.archived);
    if(!available.length)host.append(node('p','Aucun exercice enregistré.','rehab-note'));
    for(const a of available){
      const row=node('article',undefined,'rehab-exercise'), d=node('div');d.append(node('b',a.name),node('p',a.dose));row.append(d,button('Archiver',()=>{if(!confirm('Archiver cet exercice ? Les anciennes séances seront conservées.'))return;if(commit({...data,exercises:data.exercises.map(v=>v.id===a.id?{...v,archived:true}:v)},'Exercice archivé.'))renderExercises()}));host.append(row);
    }
    const choices=[...new Set([...available.map(labelExercise),...selected])];
    if(!choices.length)checks.append(node('p','Ajoute les exercices validés dans la rubrique précédente.','rehab-note'));
    for(const name of choices){const label=node('label',undefined,'rehab-check'),input=node('input');input.type='checkbox';input.value=name;input.checked=selected.includes(name);label.append(input,node('span',name));checks.append(label)}
    renderPlanner();renderPlan();
  }
  function loadDay(day){
    const row=data.entries.find(a=>a.date===day);journal.reset();setFields(journal,{date:day,...(row||{})});renderExercises(row?.exercises||[]);
    status(row?'Journée existante : tu peux compléter la réaction du lendemain.':'Nouvelle journée.');
  }
  function renderTrends(){
    const t=el('rehabTrends');t.replaceChildren();
    const stats=[['Douleur avant','before',' /10'],['Douleur lendemain','next',' /10'],['Flexion','flexion','°'],['Déficit extension','extension','°'],['Tour cuisse droite','right',' cm'],['Tour cuisse gauche','left',' cm'],['Activité','minutes',' min']];
    for(const [label,k,unit] of stats){
      const rows=data.entries.filter(a=>a[k]!==null),first=rows[0],last=rows[rows.length-1],card=node('article');
      card.append(node('small',label),node('strong',last?val(last[k],unit):'—'),node('small',last?formatDate(last.date)+(first!==last?' · départ '+val(first[k],unit):''):'Pas de mesure'));t.append(card);
    }
    const latest=data.entries.filter(a=>a.right!==null&&a.left!==null).at(-1),delta=node('article');
    delta.append(node('small','Écart cuisses (D – G)'),node('strong',latest?val(Math.round((latest.right-latest.left)*10)/10,' cm'):'—'),node('small',latest?formatDate(latest.date):'Mesurer les deux côtés'));t.append(delta);
  }
  function renderEntries(){
    const host=el('rehabEntries');host.replaceChildren();
    if(!data.entries.length){host.append(node('p','Aucune journée enregistrée.','rehab-note'));return}
    for(const row of [...data.entries].reverse()){
      const a=node('article',undefined,'rehab-entry'),d=node('div'),actions=node('div',undefined,'actions');
      d.append(node('b',formatDate(row.date)),node('p','Douleur : '+val(row.before)+' avant · '+val(row.after)+' après · '+val(row.next)+' à J+1 /10'),node('small','Gonflement : '+(row.swelling||'—')+' · Flexion : '+val(row.flexion,'°')+' · Activité : '+val(row.minutes,' min')));
      if(row.exercises.length)d.append(node('p',row.exercises.join(' ; ')));
      if(row.note)d.append(node('p',row.note));
      actions.append(button('Modifier',()=>{loadDay(row.date);journal.scrollIntoView({block:'start',behavior:'smooth'})}),button('Supprimer',()=>{if(confirm('Supprimer cette journée du journal ?')&&commit({...data,entries:data.entries.filter(r=>r.date!==row.date)},'Journée supprimée.')){renderEntries();renderTrends();renderMode();if(journal.elements.date.value===row.date)loadDay(dateNow())}}));a.append(d,actions);host.append(a);
    }
  }
  const cockpit=el('cockpit'), cockpitPanel=node('div',undefined,'panel');
  cockpitPanel.id='rehabCockpit';cockpit.prepend(cockpitPanel);
  function renderMode(){
    const active=data.active;
    el('rehabCatalogPanel').hidden=data.setup.phase!=='pre';renderPlanner();renderPlan();
    document.body.classList.toggle('apex-rehab-active',active);
    el('rehabModeBadge').textContent=active?'Mode genou actif':'Mode sport';
    el('rehabModeText').textContent=active?'Les suggestions et séances sportives sont suspendues. Ton parcours et tes mesures restent accessibles.':'Le mode sport reste actif. Le journal genou est accessible indépendamment.';
    el('rehabToggle').textContent=active?'Revenir au mode sport':'Activer le mode genou';
    cockpitPanel.replaceChildren(node('h1',phases[data.setup.phase]),node('p','Mode préparation / récupération actif. Aucun entraînement automatique n’est recommandé. Suis les consignes validées par ton équipe soignante.'));
    if(data.setup.goal)cockpitPanel.append(node('p','Objectif : '+data.setup.goal));
    if(data.setup.consult)cockpitPanel.append(node('p','Prochain rendez-vous : '+formatDate(data.setup.consult)));
    if(data.setup.surgery)cockpitPanel.append(node('p','Intervention : '+formatDate(data.setup.surgery)));
    const last=data.entries.at(-1);cockpitPanel.append(node('p',last?'Dernière saisie : '+formatDate(last.date)+' · douleur avant '+val(last.before,' /10'):'Aucune mesure enregistrée pour le moment.'),button('Ouvrir mon suivi genou',()=>go('rehab'),'primary'));
    // Si une ancienne vue d’entraînement est encore ouverte, revenir au parcours dédié.
    if(active&&['checkin','library'].some(id=>el(id)?.classList.contains('active')))go('rehab');
  }
  function renderAll(){setFields(setup,data.setup);renderExercises();renderTrends();renderEntries();renderMode()}
  const renderVersion=()=>document.querySelectorAll('.version').forEach(n=>n.textContent='V2.5.3');
  const legacyRefresh=refreshAll;
  refreshAll=function(){const result=legacyRefresh.apply(this,arguments);renderVersion();return result};
  renderVersion();
  const legacyGo=go;
  go=function(id){return legacyGo(data.active&&['checkin','library'].includes(id)?'rehab':id)};
  // Le menu latéral est masqué sur téléphone : ajouter le module à la barre mobile.
  const mobileNav=document.querySelector('.mobile-bottom-nav');
  if(mobileNav&&!mobileNav.querySelector('.rehab-mobile-link')){
    const mobileButton=button('✚',()=>{if(typeof closeExecution==='function')closeExecution();go('rehab')},'rehab-mobile-link');
    mobileButton.setAttribute('aria-label','Préparation genou');
    mobileButton.append(node('span','Genou')); 
    mobileNav.insertBefore(mobileButton,mobileNav.children[1]||null);
    mobileNav.classList.add('has-rehab');
  }
  // Ne modifie pas les plans ou données du coach ; les commandes d’entraînement sont suspendues.
  const reason=()=>{alert('Mode genou actif : utilise le parcours et les exercices validés avec ton professionnel.');go('rehab')};
  function block(name){const old=window[name];if(typeof old==='function')window[name]=function(){if(data.active)return reason();return old.apply(this,arguments)}}
  ['generateApexWeek','resetPlan','openSession','startDomyos','startPilates','applyApexAdaptation','keepApexPlan','saveCheckin','markTraining'].forEach(block);
  el('rehabToggle').addEventListener('click',()=>{
    if(data.active&&!confirm('Réactiver les suggestions sportives APEX ? Cela ne constitue pas une autorisation médicale de reprendre l’entraînement.'))return;
    if(commit({...data,active:!data.active},data.active?'Mode sport réactivé.':'Mode genou activé.')){if(data.active){if(typeof closeSession==='function')closeSession();if(typeof closeExecution==='function')closeExecution()}renderMode()}
  });
  setup.addEventListener('submit',e=>{e.preventDefault();if(commit({...data,setup:getFields(setup)},'Parcours enregistré.'))renderMode()});
  exerciseForm.addEventListener('submit',e=>{e.preventDefault();const a=getFields(exerciseForm);if(!exerciseForm.elements.approved.checked)return status('Confirme la validation du kiné.',true);if(!a.name.trim()||!a.dose.trim())return status('Renseigne le nom et les consignes validées.',true);if(data.exercises.some(v=>!v.archived&&v.name===a.name.trim()&&v.dose===a.dose.trim()))return status('Cet exercice existe déjà.',true);if(commit({...data,exercises:[...data.exercises,{id:crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2),name:a.name.trim(),dose:a.dose.trim(),archived:false}]},'Exercice ajouté.')){exerciseForm.reset();renderExercises()}});
  journal.addEventListener('submit',e=>{e.preventDefault();const f=getFields(journal);if(!validDate(f.date))return status('Indique une date valide.',true);const row={...f,exercises:checkedExercises()};const msg=data.entries.some(r=>r.date===row.date)?'Journée mise à jour.':'Journée enregistrée.';if(commit({...data,entries:[...data.entries.filter(r=>r.date!==row.date),row]},msg)){renderTrends();renderEntries();renderMode()}});
  journal.elements.date.addEventListener('change',()=>loadDay(journal.elements.date.value||dateNow()));
  el('rehabNewDay').addEventListener('click',()=>loadDay(dateNow()));
  function download(name,content,type){const url=URL.createObjectURL(new Blob([content],{type})),a=node('a');a.href=url;a.download=name;document.body.append(a);a.click();setTimeout(()=>{a.remove();URL.revokeObjectURL(url)},500)}
  el('rehabExport').addEventListener('click',()=>download('APEX_genou_'+dateNow()+'.json',readError?(localStorage.getItem(KEY_KNEE)||''):JSON.stringify(data,null,2),'application/json'));
  function csvCell(v){let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
  el('rehabCsv').addEventListener('click',()=>{const headers=['Date','Douleur avant','Douleur après','Douleur J+1','Gonflement','Flexion °','Déficit extension °','Cuisse D cm','Cuisse G cm','Activité min','Exercices','Note'];const rows=data.entries.map(r=>[r.date,r.before,r.after,r.next,r.swelling,r.flexion,r.extension,r.right,r.left,r.minutes,r.exercises.join(' ; '),r.note]);download('APEX_genou_'+dateNow()+'.csv','\uFEFF'+[headers,...rows].map(r=>r.map(csvCell).join(';')).join('\r\n'),'text/csv;charset=utf-8')});
  el('rehabImport').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>5000000)throw new Error('fichier trop volumineux');const imported=normalize(JSON.parse(await file.text()));if(!confirm('Remplacer uniquement le journal genou de cet appareil par cette sauvegarde ? Exporte d’abord ta copie actuelle si nécessaire.'))return;const wasError=readError;readError=false;if(commit(imported,'Journal importé.')){renderAll();loadDay(dateNow());status('Journal importé.')}else readError=wasError}catch(err){status('Import refusé : fichier invalide ou incompatible.',true)}finally{e.target.value=''}});
  window.addEventListener('storage',e=>{if(e.key!==KEY_KNEE)return;try{data=e.newValue?normalize(JSON.parse(e.newValue)):empty();readError=false;renderAll();loadDay(journal.elements.date.value||dateNow());status('Suivi actualisé depuis un autre onglet.')}catch(err){status('Journal non lisible dans cet onglet.',true)}});
  renderAll();loadDay(dateNow());refreshPlanVisibility();if(storageError)status('Impossible de lire le journal. Préserve sa copie via l’export avant de réimporter.',true);
})();
