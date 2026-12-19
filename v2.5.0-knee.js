/* APEX V2.5.0 — journal genou indépendant du moteur sportif et du cloud. */
(function(){
  'use strict';
  const KEY_KNEE='apex_knee_v250';
  const el=id=>document.getElementById(id);
  const root=el('rehab');
  if(!root)return;
  const dateNow=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
  const empty=()=>({schema:1,active:false,setup:{phase:'pre',side:'',surgery:'',consult:'',implant:'',instructions:'',goal:''},exercises:[],entries:[]});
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
  function refreshPlanVisibility(){
    const host=el('planTimeline'),toggle=el('apexPlanHistoryToggle');if(!host||!toggle)return;
    const rows=[...host.querySelectorAll('.plan-row')],past=rows.filter(a=>a.classList.contains('past'));
    for(const row of rows)row.hidden=!showPastPlan&&row.classList.contains('past');
    toggle.textContent=showPastPlan?'Masquer l’historique':'Afficher l’historique ('+past.length+')';
    toggle.disabled=past.length===0;toggle.setAttribute('aria-pressed',String(showPastPlan));
    el('apexPlanRange').textContent=showPastPlan?'Toutes les dates':'À partir du '+formatDate(localToday());
    el('apexPlanCount').textContent=(rows.length-past.length)+' séance(s) à partir d’aujourd’hui · '+past.length+' passée(s) conservée(s)';
    el('apexPlanEmpty').hidden=showPastPlan?rows.length>0:rows.length>past.length;
    el('apexPlanReadOnly').hidden=!data.active;
  }
  const planRenderOriginal=renderPlan;
  renderPlan=function(){const result=planRenderOriginal.apply(this,arguments);refreshPlanVisibility();return result};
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
    el('rehabCatalogPanel').hidden=data.setup.phase!=='pre';refreshPlanVisibility();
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
  const renderVersion=()=>document.querySelectorAll('.version').forEach(n=>n.textContent='V2.5.1');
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
