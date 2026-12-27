const $=s=>document.querySelector(s),app=$('#app'),dlg=$('#dlg');
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0],sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const f1=n=>(Math.abs(n)<.05?0:n).toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1}),f0=n=>(Math.round(n)||0).toLocaleString('fr-FR'),sg=(n,f=f1)=>(n>=(f===f0?.5:.05)?'+':'')+f(n);
const NQ=12,DOMS=['Finance','RH','Leadership','Commercial','Qualité et risques','Stratégie'];
const DEP=['Production','Ventes','Qualité','Gestion'];
const SECT={
 air:{t:'Transport aérien',u:'passagers',pu:45000,cap:2500,dem:2350,vc:.47,fix:27,conf:62,j:['Pilote','Mécanique','Chef de cabine','Agent d’escale','Planning','Réservations','Agences','Assurance qualité','Sécurité','Comptabilité','RH']},
 com:{t:'Commerce',u:'clients',pu:15000,cap:7600,dem:7100,vc:.59,fix:14,conf:56,j:['Logistique','Magasin','Achats','Caisse','Livraison','Vente','Vente en ligne','Contrôle qualité','Hygiène et sécurité','Comptabilité','RH']},
 srv:{t:'Services',u:'missions',pu:850000,cap:124,dem:117,vc:.24,fix:47,conf:58,j:['Chef de projet','Technique','Technique','Support client','Conseil','Commercial','Grands comptes','Méthodes','Sécurité des données','Comptabilité','RH']}};
const NAMES='Amina S.|Saïd M.|Nadjat A.|Youssouf B.|Fatima H.|Ibrahim K.|Zainaba D.|Ali R.|Mariama T.|Soilihi F.|Echati N.|Hassane O.|Rahma I.|Moussa C.|Sitti L.|Abdou V.|Halima E.|Omar J.|Anfia P.|Djamal G.|Roukia Y.|Farid Z.|Salima W.|Kamal Q.|Naïma B.|Idriss A.|Asma F.|Bacar S.|Chaima M.|Nassur T.'.split('|');
const NEEDS={salaire:'Se sent moins payé que le marché',reconnaissance:'Son travail passe inaperçu',evolution:'A le sentiment de stagner',charge:'Porte une charge trop lourde'};
let G=null,view='bureau',tab={},pickS='air',co='';

/* ---------- Partie ---------- */
const mSal=s=>.55+s*.0125; // salaire de marché, M KMF par trimestre
function person(dep,job,skill,mot){const n=G.names.pop()||'Recrue '+(++G.uid);return{id:++G.uid,n,dep,job,skill:Math.round(skill),mot:Math.round(mot),sal:+(mSal(skill)*rnd(.9,1.06)).toFixed(2),need:pick(Object.keys(NEEDS)),known:0,acted:0}}
function newGame(s,name){
  const S=SECT[s];G={v:1,s,name:name||'Ma société',q:1,uid:0,names:[...NAMES].sort(()=>Math.random()-.5),cash:32,debt:20,line:0,rec:0,assets:60,eq:70,sat:60,rep:58,conf:S.conf,trust:60,dem:0,mkt:1,
   price:100,mk:4,ql:3,mt:4,cr:30,att:5,attMax:5,done:{},proj:[],later:[],used:[],hist:[],log:[],dos:[],cand:[],staff:[],over:null};
  S.j.forEach((j,i)=>G.staff.push(person(i<5?0:i<7?1:i<9?2:3,j,rnd(48,72),rnd(50,72))));
  G.rec=S.dem*S.pu/1e6*G.cr/90;draw2();cands();view='bureau';save();render();help();
}
function draw2(){
  const pool=DOSSIERS.filter(d=>!G.used.includes(d.id)&&!(d.id==='dividende'&&(G.hist.at(-1)?.net??0)<2)&&!(d.id==='tresorerie'&&G.cash>45));
  const left=DOSSIERS.filter(d=>!G.used.includes(d.id));
  const a=pick(pool.length?pool:left),others=l=>l.filter(d=>d!==a&&d.d!==a.d),b=pick(others(pool).length?others(pool):left.filter(d=>d!==a));
  const by=[...G.staff].sort((x,y)=>y.skill-x.skill);
  G.dos=[a,b].map(d=>{G.used.push(d.id);return{id:d.id,star:by[0]?.id,weak:[...G.staff].sort((x,y)=>x.mot-y.mot).find(p=>p.id!==by[0]?.id)?.id,starN:by[0]?.n,ch:null,an:0,ord:[0,1,2].sort(()=>Math.random()-.5)}});
  for(const d of G.dos)d.weakN=G.staff.find(p=>p.id===d.weak)?.n;
}
function cands(){G.cand=[0,1,2].map(()=>{const dep=pick([0,0,1,2,3]),p=person(dep,pick(['Profil expérimenté','Jeune diplômé(e)','Reconversion','Mobilité externe']),rnd(38,86),70);p.cv=clamp(Math.round(p.skill+rnd(-16,16)),30,92);p.sal=+(mSal(p.cv)*rnd(.92,1.1)).toFixed(2);p.met=0;return p})}
const dos=d=>DOSSIERS.find(x=>x.id===d.id),fill=(s,d)=>s.replace(/\{star\}/g,d.starN||'Un collègue').replace(/\{weak\}/g,d.weakN||'Un collègue');

/* ---------- Modèle économique ---------- */
const force=d=>sum(G.staff.filter(p=>p.dep===d),p=>p.skill/60*(.55+.45*p.mot/60)),mor=()=>G.staff.length?sum(G.staff,p=>p.mot)/G.staff.length:0;
function model(noise=1){
  const S=SECT[G.s],has=k=>G.done[k];
  const cap=S.cap*Math.pow(force(0)/5,.65)*Math.pow(G.eq/70,.5)*(has('digital')?1.12:1);
  const dem=S.dem*G.mkt*noise*Math.pow(G.price/100,-1.7)*(.6+G.rep/145)*(.7+G.sat/200)*(.8+.2*Math.sqrt(G.mk/4))*Math.pow(Math.max(.2,force(1)/2),.2)*({0:.94,30:1,60:1.06}[G.cr])*(1+G.dem/100)*(has('agence')?1.18:1);
  const units=Math.min(cap,dem),rev=units*S.pu*G.price/100/1e6,vc=units*S.pu/1e6*S.vc*(has('digital')?.96:1),pay=sum(G.staff,p=>p.sal)*1.15;
  const pj=sum(G.proj,p=>PROJETS.find(x=>x.id===p.id).c),bud=G.mk+G.ql+G.mt,dep=G.assets*.04,int=G.debt*.025+Math.max(0,-G.cash)*.06;
  const ebt=rev-vc-pay-S.fix-bud-pj-dep-int,part=has('interes')?Math.max(0,ebt)*.08:0,tax=Math.max(0,ebt-part)*.25,net=ebt-part-tax,rec=rev*G.cr/90,rmb=G.debt*.05;
  return{cap,dem,units,load:dem/cap,rev,vc,pay,fix:S.fix,bud,pj,dep,int,part,tax,net,rec,drec:rec-G.rec,rmb,flow:net+dep-(rec-G.rec)-rmb};
}
function apply(s,d){ // applique « cash-4 mor+3 » ; renvoie la liste lisible
  const out=[],L={mor:'Motivation',sat:'Clients',rep:'Réputation',conf:'Conformité',eq:'Matériel',trust:'Conseil',skill:'Compétences',dem:'Demande'};
  for(const w of s.split(' ')){
    const m=w.match(/^([a-z]+)([+-][\d.]+)?$/),k=m[1],v=+m[2]||0,who=G.staff.find(p=>p.id===(k.startsWith('weak')?d?.weak:d?.star));
    if(k==='cash'){G.cash+=v;G.extra=(G.extra||0)+v;out.push([`Trésorerie ${sg(v)} M`,v])}
    else if(k==='debt'){G.debt+=v;out.push([`Dette ${sg(v)} M`,-v])}
    else if(k==='mor'){G.staff.forEach(p=>p.mot=clamp(p.mot+v));out.push([L.mor+' '+sg(v,f0),v])}
    else if(k==='skill'){G.staff.forEach(p=>p.skill=clamp(p.skill+v,0,98));out.push([L.skill+' '+sg(v,f0),v])}
    else if(k==='dem'){G.dem+=v;out.push([`Demande ${sg(v,f0)} %`,v])}
    else if(k==='sal'){G.staff.forEach(p=>p.sal=+(p.sal*(1+v/100)).toFixed(2));out.push([`Salaires +${v} %`,-1])}
    else if(k==='att'){G.attN=(G.attN||0)+v;out.push([`Temps disponible au prochain trimestre ${sg(v,f0)}`,v])}
    else if(k==='line'){G.line=1;out.push(['Ligne de crédit : découvert autorisé doublé',1])}
    else if(k==='starmot'||k==='weakmot'){if(who){who.mot=clamp(who.mot+v);out.push([`${who.n} : motivation ${sg(v,f0)}`,v])}}
    else if(k==='starsal'){if(who){who.sal=+(who.sal*(1+v/100)).toFixed(2);out.push([`${who.n} : salaire +${v} %`,-1])}}
    else if(k==='quit'||k==='weakquit'){if(who){G.staff=G.staff.filter(p=>p!==who);out.push([`Départ de ${who.n}`,-1])}}
    else if(k in L&&v){G[k]=clamp(G[k]+v);out.push([L[k]+' '+sg(v,f0),v])}
  }return out;
}
const fxH=l=>`<div class="fx">${l.map(([t,v])=>`<span class="${v>0?'up':'dn'}">${esc(t)}</span>`).join('')}</div>`;

function closeQ(){
  const c0=G.cash,b={mor:mor(),sat:G.sat,rep:G.rep,conf:G.conf},news=[],bad=t=>news.push([t,1]),ok=t=>news.push([t,0]);
  const r=model(rnd(.95,1.06));G.cash+=r.flow;G.debt-=r.rmb;G.rec=r.rec;G.assets-=r.dep;const opEx=G.extra||0;G.extra=0;
  // Clients, réputation, conformité, matériel
  const over=Math.max(0,r.load-1);
  G.sat=clamp(G.sat+(48+G.conf*.12+(mor()-55)*.3+(G.price<100?2:-(G.price-100)*.25)-over*70-G.sat)*.3);
  G.rep=clamp(G.rep+(G.sat*.75+17-G.rep)*.2);
  G.conf=clamp(G.conf+(30+G.ql*6.5+Math.min(force(2),4)*6-G.conf)*.25);
  G.eq=clamp(G.eq-6+G.mt*1.25,10,100);G.dem*=.88;G.mkt*=rnd(1.0,1.025);
  if(over>.08)bad(`La demande dépasse votre capacité de ${f0(over*100)} % : clients refusés et équipes sous tension.`);
  // Projets
  for(const p of G.proj)p.left--;
  for(const p of G.proj.filter(p=>p.left<=0)){const P=PROJETS.find(x=>x.id===p.id);
    if(p.id==='iso'&&G.conf<60){p.left=1;bad('Audit de certification ajourné : la conformité doit atteindre 60. Le projet se prolonge.');continue}
    G.done[p.id]=1;ok('Projet terminé : '+P.t+'. '+P.g+'.');if(p.id==='iso'){G.rep=clamp(G.rep+10);G.dem+=9;G.conf=clamp(G.conf+6)}if(p.id==='deleg')G.attMax+=2}
  G.proj=G.proj.filter(p=>p.left>0);
  // Équipe
  for(const p of G.staff){
    const t=57+clamp((p.sal/mSal(p.skill)-1)*70,-18,14)-over*(p.dep===0?55:20)+(G.done.interes?7:0)+(p.known===2?6:0);
    p.mot=clamp(Math.round(p.mot+(t-p.mot)*.25+rnd(-3,2)));if(G.done.ecole)p.skill=Math.min(95,p.skill+1);p.acted=0;if(p.known===2&&Math.random()<.2){p.known=0;p.need=pick(Object.keys(NEEDS))}}
  for(const p of [...G.staff])if(p.mot<36&&Math.random()<.4){G.staff=G.staff.filter(x=>x!==p);bad(`${p.n} (${p.job}) a démissionné. Sa motivation était tombée à ${p.mot}.`)}
  // Conséquences différées
  for(const l of G.later.filter(l=>l.q<=G.q)){if(Math.random()<l.p){const e=apply(l.fx,l.d);news.push([`Suite de « ${l.t} » : ${fill(l.x,l.d)} (${e.map(z=>z[0]).join(', ')||'sans effet chiffré'})`,e.some(z=>z[1]<0)?1:0])}}
  G.later=G.later.filter(l=>l.q>G.q);
  // Incidents
  const risk=clamp((62-G.conf)/90+(50-G.eq)/140,.03,.6);
  if(Math.random()<risk){const c=rnd(4,9)*(G.done.pca?.5:1);G.cash-=c;G.extra-=c;G.sat=clamp(G.sat-4);G.rep=clamp(G.rep-3);bad(`${G.eq<50?'Panne majeure du matériel':'Incident qualité'} : ${f1(c)} M KMF${G.done.pca?', coût réduit par votre plan de continuité':''}. Le risque était de ${f0(risk*100)} %.`)}
  const evts=G.extra;G.extra=0;
  // Conseil
  G.trust=clamp(G.trust+clamp(r.net*.7,-7,5)+(G.cash<0?-7:G.cash<8?-2:1)+(G.sat>60?1:-1));
  const h={q:G.q,...r,cash:G.cash,opEx,evts,mor:mor(),sat:G.sat,rep:G.rep,conf:G.conf,trust:G.trust,c0:c0-opEx};G.hist.push(h);
  if(!news.length)ok('Trimestre sans événement majeur.');
  G.q++;G.att=Math.max(2,G.attMax+(G.attN||0));G.attN=0;
  const lim=G.line?-24:-12;
  if(G.cash<lim)G.over='caisse';else if(G.trust<12)G.over='conseil';else if(G.staff.length<5)G.over='equipe';else if(G.q>NQ)G.over='fin';
  if(!G.over){draw2();cands()}
  G.rep0={h,b,news,lesson:lesson(h)};save();view='bureau';render();report();
}
function lesson(h){
  if(h.net>0&&h.cash<h.c0)return'Vous êtes bénéficiaire et pourtant la caisse baisse. Entre le bénéfice et l’argent disponible, il y a les délais clients, les remboursements et les investissements.';
  if(h.load>1.08)return'La demande dépasse la capacité. Trois leviers : monter le prix, recruter ou former en production, moderniser le matériel. Dépenser en marketing maintenant aggraverait le problème.';
  if(h.load<.8)return'Votre capacité est sous-employée : vous payez des charges fixes pour rien. Travaillez la demande avant d’investir ou de recruter.';
  if(h.mor<50)return'La motivation passe sous 50. Un entretien révèle le besoin réel de chacun : répondre au bon besoin vaut mieux qu’une prime générale.';
  if(h.conf<52)return'La conformité est basse : la probabilité d’incident grimpe. Le coût de la prévention est certain mais petit, celui de l’accident est incertain mais grand.';
  if(h.net<0)return'Trimestre déficitaire. Regardez d’abord la marge par vente et le prix, puis les charges fixes, et seulement ensuite les dépenses qui construisent l’avenir.';
  if(h.cash>60)return'Votre trésorerie dort. Au-delà de quelques mois de charges, l’argent devrait financer un projet, du matériel ou le désendettement.';
  return'Trimestre équilibré. C’est le bon moment pour les sujets importants mais non urgents : relève, délégation, prévention.';
}

/* ---------- Dessins ---------- */
const SK=['#8a5a3c','#6f4329','#a06a48','#5b3522'];
const shirt=m=>m>=60?'#04140d':m>=42?'#fff':'#e0244f';
function bust(p){const m=p.mot,y=m>=60?4:m>=42?0:-4;return`<circle cx="22" cy="22" r="22" fill="${['#00a86b','#ffd6e0','#dfe6e2','#7fd8b2'][p.dep]}"/><path d="M6 40Q8 28 22 28T38 40Q30 45 22 44T6 40Z" fill="${shirt(m)}"/><path d="M18 24h8v7q-4 4-8 0Z" fill="${SK[p.id%4]}"/><ellipse cx="22" cy="18" rx="8.5" ry="10" fill="${SK[p.id%4]}"/><path d="${p.id%3?'M13 17Q12 6 22 6T31 17Q27 11 22 11T13 17Z':'M12 25Q9 5 22 5T32 25Q31 12 22 11T12 25Z'}" fill="${p.id%3?'#140d0a':'#7a1f3d'}"/><circle cx="19" cy="18" r="1.1"/><circle cx="25" cy="18" r="1.1"/><path d="M18.500 22.500q3.500 ${y} 7 0" fill="none" stroke="#140d0a" stroke-width="1.300" stroke-linecap="round"/>`}
const face=p=>`<svg viewBox="0 0 44 44" aria-hidden="true">${bust(p)}</svg>`;
function room(d){
  const l=G?G.staff.filter(p=>p.dep===d).slice(0,8):[],n=Math.max(l.length,3),w=n*74+20;
  const ppl=l.map((p,i)=>{const x=14+i*74+(l.length<3?(3-l.length)*37:0),s=SK[p.id%4],lo=p.mot<42?5:0;
   return`<g transform="translate(${x} 0)"><path d="M12 116Q12 82 32 82T52 116Z" fill="${shirt(p.mot)}"/><path d="M28 ${70+lo}h8v14q-4 4-8 0Z" fill="${s}"/><ellipse cx="32" cy="${62+lo}" rx="11" ry="13" fill="${s}"/><path transform="translate(0 ${lo})" d="${p.id%3?'M20 61Q18 45 32 45T44 61Q39 52 32 52T20 61Z':'M18 74Q14 44 32 44T46 74Q45 53 32 52T18 74Z'}" fill="${p.id%3?'#140d0a':'#7a1f3d'}"/><circle cx="28" cy="${62+lo}" r="1.500"/><circle cx="36" cy="${62+lo}" r="1.500"/><path d="M27.500 ${68+lo}q4.500 ${p.mot>=60?5:p.mot>=42?0:-5} 9 0" fill="none" stroke="#140d0a" stroke-width="1.600" stroke-linecap="round"/><path d="M38 92h28v20H38z" fill="#23332b"/><path d="M41 95h22v14H41z" fill="#cfeee0"/><path d="M50 112h5v5h-5z" fill="#23332b"/></g>`}).join('');
  return`<svg viewBox="0 0 ${w} 132" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="M-900 126h2600v10H-900z" fill="#0b0f0d" opacity=".18"/>${ppl}<path d="M4 116h${w-8}v7H4z" fill="#0b0f0d"/><path d="M12 123h5v9h-5zM${w-17} 123h5v9h-5z" fill="#0b0f0d"/></svg>`;
}
const ICO={bureau:'M3 11l9-7 9 7v9H3zM9 20v-6h6v6',equipe:'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21q0-7 7-7t7 7M16 4a4 4 0 010 7M18 14q4 1 4 7',finances:'M4 20V10M10 20V4M16 20v-8M22 20H2',ventes:'M3 12l9-9h8v8l-9 9zM16 8h.01',qualite:'M12 3l8 3v6q0 6-8 9-8-3-8-9V6zM8 12l3 3 5-6',projets:'M5 21V4h13l-3 4 3 4H5'};
const LAB={bureau:'Bureau',equipe:'Équipe',finances:'Finances',ventes:'Ventes',qualite:'Qualité',projets:'Projets'};

/* ---------- Écrans ---------- */
const met=(t,v,w=100)=>`<div class="m">${t} <b class="num">${f0(v)}</b><div class="trk"><i class="${v<42?'lo':''}" style="width:${clamp(v/w*100)}%"></i></div></div>`;
const tabs=(k,l)=>`<div class="tabs">${l.map(([i,t])=>`<button data-a="tab" data-v="${k}:${i}" class="${(tab[k]||l[0][0])===i?'on':''}">${t}</button>`).join('')}</div>`;
const range=(k,t,a,b,s,u)=>`<div><label for="r-${k}">${t}<span class="num" id="v-${k}">${u(G[k])}</span></label><input type="range" id="r-${k}" data-r="${k}" min="${a}" max="${b}" step="${s}" value="${G[k]}"></div>`;
const U={price:v=>f0(SECT[G.s].pu*v/100)+' KMF',mk:v=>f1(v)+' M',ql:v=>f1(v)+' M',mt:v=>f1(v)+' M'};
const fore=()=>{const m=model();return`<div class="row" style="gap:6px 28px"><div><small>Résultat prévu</small><div class="big num ${m.net<0?'dn':''}">${sg(m.net)} M</div></div><div><small>Trésorerie fin de trimestre</small><div class="big num ${G.cash+m.flow<0?'dn':''}">${f1(G.cash+m.flow)} M</div></div></div><p class="sm">Demande ${f0(m.dem)} ${SECT[G.s].u}, capacité ${f0(m.cap)}. ${m.load>1.03?'Vous refuserez des clients.':m.load<.85?'Une partie de la capacité restera vide.':'L’équilibre est bon.'}</p>`};
const V={
bureau(){
  const h=G.hist,p=h.at(-1),pp=h.at(-2),df=(a,b,t='')=>a==null||b==null?'':`<span class="${a>=b?'up':'dn'}">${sg(a-b,t?f1:f0)}</span>`,open=G.dos.filter(d=>d.ch==null).length,k=(t,v,i,to)=>`<button data-a="go" data-v="${to}"><small>${t}</small><b class="num">${v}</b><i class="num">${i}</i></button>`;
  return`<div class="desk"><div class="kpi">${k('Caisse, M',f1(G.cash),df(G.cash,p?p.c0:null,1),'finances')}${k('Équipe',f0(mor()),df(mor(),pp?.mor),'equipe')}${k('Clients',f0(G.sat),df(G.sat,pp?.sat),'ventes')}${k('Conseil',f0(G.trust),df(G.trust,pp?.trust),'projets')}</div>
  <div class="house">${DEP.map((n,i)=>{const l=G.staff.filter(p=>p.dep===i),lo=l.filter(p=>p.mot<42).length;return`<button class="room r${i}" data-a="dep" data-v="${i}"><span>${n}<small>${!l.length?'Service vide':lo?lo+' à écouter':''}</small></span>${room(i)}</button>`}).join('')}</div>
  <div class="todo">${G.dos.map((d,i)=>`<button class="dos ${d.ch!=null?'ok':''}" data-a="dos" data-v="${i}"><span><b>${dos(d).t}</b><small>${dos(d).d}</small></span><em>${d.ch!=null?'Tranché':'Décider'}</em></button>`).join('')}</div>
  <div class="end"><button class="btn em" data-a="close" ${open?'disabled':''}>${open?`${open} dossier${open>1?'s':''} à trancher d’abord`:`Clôturer le trimestre ${G.q}`}</button></div></div>`},
equipe(){
  const t=tab.equipe||'team',f=tab.dep;let b;
  if(t==='team'){const l=G.staff.filter(p=>f==null||p.dep===+f);b=`<div class="tabs scrollx" style="flex-wrap:wrap"><button data-a="dep" data-v="" class="${f==null?'on':''}">Tous</button>${DEP.map((d,i)=>`<button data-a="dep" data-v="${i}" class="${f==i&&f!=null?'on':''}">${d}</button>`).join('')}</div><div class="list">${l.sort((a,b)=>a.mot-b.mot).map(p=>`<button class="pers" data-a="pers" data-v="${p.id}">${face(p)}<span><b>${p.n}</b><small class="soft">${p.job}</small></span>${met('Motivation',p.mot)}${met('Niveau',p.skill)}</button>`).join('')||'<p style="padding:16px 0">Personne dans ce service. Recrutez vite.</p>'}</div>`}
  else b=`<p class="soft">Le niveau du CV est une estimation. Un entretien révèle le niveau réel (1 point de temps). L’embauche coûte 1 M et 1 point.</p><div class="cols">${G.cand.map(p=>`<div class="box"><div class="row">${face(p).replace('<svg','<svg width="52"')}<div><h3>${p.n}</h3><small>${DEP[p.dep]}, ${p.job.toLowerCase()}</small></div></div>${met(p.met?'Niveau réel':'Niveau selon le CV',p.met?p.skill:p.cv)}<p class="num">Demande ${f1(p.sal)} M par trimestre<br><small class="soft">Marché pour ce ${p.met?'niveau':'CV'} : ${f1(mSal(p.met?p.skill:p.cv))} M</small></p><div class="row"><button class="btn" data-a="meet" data-v="${p.id}" ${p.met||G.att<1?'disabled':''}>Entretien</button><button class="btn em" data-a="hire" data-v="${p.id}" ${G.att<1?'disabled':''}>Embaucher</button></div></div>`).join('')||'<p>Plus de candidat ce trimestre.</p>'}</div>`;
  return`<div class="page"><h1>Équipe</h1>${tabs('equipe',[['team',`${G.staff.length} personnes`],['rec','Recruter']])}${b}</div>`},
finances(){
  const t=tab.finances||'prev',m=model(),l=G.hist.at(-1),T=(h)=>`<table>${[['Ventes',h.rev],['Coûts variables',-h.vc],['Marge brute',h.rev-h.vc,1],['Salaires et charges',-h.pay],['Frais fixes',-h.fix],['Budgets ventes, qualité, entretien',-h.bud],['Projets',-h.pj],['Amortissement',-h.dep],['Intérêts',-h.int],['Intéressement',-h.part],['Impôt (hypothèse 25 %)',-h.tax],['Résultat net',h.net,1]].filter(r=>r[2]||Math.abs(r[1])>.01).map(r=>`<tr class="${r[2]?'t':''}"><td>${r[0]}</td><td class="${r[2]&&r[1]<0?'dn':''}">${f1(r[1])}</td></tr>`).join('')}</table>`;
  const b=t==='prev'?`<div class="cols"><div><h3>Prévision du trimestre ${G.q}, en M KMF</h3>${T(m)}</div><div class="box"><h3>Du résultat à la caisse</h3>${bridge([['Résultat net',m.net],['Amortissement',m.dep],['Délais clients',-m.drec],['Remboursement',-m.rmb]])}<p class="sm">Caisse prévue : <b>${f1(G.cash+m.flow)} M</b>. L’amortissement est une charge sans sortie d’argent ; les délais clients sont des ventes pas encore encaissées.</p></div></div>`
  :t==='fin'?`<div class="cols"><div class="box"><h3>Dette</h3><div class="big num">${f1(G.debt)} M</div><p class="sm">Taux de 2,5 % par trimestre, 5 % du capital remboursés automatiquement. Plafond bancaire : ${f0(maxDebt())} M.</p><div class="row"><button class="btn" data-a="loan" data-v="10" ${G.debt+10>maxDebt()?'disabled':''}>Emprunter 10 M</button><button class="btn lt" style="background:var(--bg)" data-a="loan" data-v="-5" ${G.debt<5||G.cash<5?'disabled':''}>Rembourser 5 M</button></div></div><div class="box"><h3>Délai de paiement des clients</h3><div class="seg">${[0,30,60].map(d=>`<button data-a="cr" data-v="${d}" class="${G.cr===d?'on':''}">${d?d+' jours':'Comptant'}</button>`).join('')}</div><p class="sm">Un délai long attire des clients, mais c’est vous qui financez leur crédit. Créances actuelles : ${f1(G.rec)} M.</p></div><div class="box pinkb"><h3>Seuil d’alerte</h3><p>Sous ${G.line?'−24':'−12'} M de caisse, l’entreprise est en cessation de paiements et la partie s’arrête. Le découvert coûte 6 % par trimestre.</p></div></div>`
  :l?`<div class="cols"><div><h3>Trésorerie, en M KMF</h3>${chart(G.hist.map(h=>h.cash))}<h3 style="margin-top:12px">Résultat net, en M KMF</h3>${chart(G.hist.map(h=>h.net))}</div><div><h3>Compte du trimestre ${l.q}, en M KMF</h3>${T(l)}</div></div>`:'<p>Votre premier historique apparaîtra après la clôture du trimestre 1.</p>';
  return`<div class="page"><h1>Finances</h1>${tabs('finances',[['prev','Prévision'],['fin','Financement'],['hist','Historique']])}${b}</div>`},
ventes(){return`<div class="page"><h1>Ventes</h1><div class="cols"><div class="box">${range('price','Prix de vente',75,135,1,U.price)}${range('mk','Budget marketing',0,14,.5,U.mk)}<p class="sm soft">Le prix de départ du marché est ${U.price(100)}. L’effet du marketing diminue à mesure que le budget monte.</p></div><div class="box emb"><h3>Effet prévu</h3><div id="fore">${fore()}</div></div></div><div class="cols">${met('Satisfaction des clients',G.sat)}${met('Réputation',G.rep)}</div></div>`},
qualite(){const rk=clamp((62-G.conf)/90+(50-G.eq)/140,.03,.6);return`<div class="page"><h1>Qualité et moyens</h1><div class="cols"><div class="box">${range('ql','Budget qualité et sécurité',0,10,.5,U.ql)}${range('mt','Entretien du matériel',0,10,.5,U.mt)}<p class="sm soft">Il faut environ 5 M d’entretien pour que le matériel ne s’use pas.</p></div><div class="box ${rk>.2?'pinkb':'emb'}"><h3>Risque d’incident ce trimestre</h3><div class="big num">${f0(rk*100)} %</div><p class="sm">Coût probable : ${G.done.pca?'2 à 5':'4 à 9'} M KMF, plus la perte de confiance des clients.</p></div></div><div class="cols">${met('Conformité',G.conf)}${met('État du matériel',G.eq)}</div><div class="box"><h3>Moderniser le matériel</h3><p>10 M KMF, état du matériel +15. Augmente la capacité et réduit les pannes. L’investissement s’amortit dans le temps.</p><button class="btn" data-a="inv" ${G.cash<10||G.eq>92?'disabled':''}>${G.cash<10?'Trésorerie insuffisante':'Investir 10 M'}</button></div><div id="fore" class="box">${fore()}</div></div>`},
projets(){return`<div class="page"><h1>Projets</h1><p class="soft">Deux projets à la fois au maximum. Un lancement prend 1 point de temps.</p><div class="list">${PROJETS.map(p=>{const r=G.proj.find(x=>x.id===p.id),d=G.done[p.id];return`<div class="dos" style="padding-inline:0;border-bottom:1px solid var(--line);border-right:0"><span><b>${p.t}</b><small>${p.d}<br>${p.g}. ${f1(p.c)} M par trimestre, ${p.n} trimestre${p.n>1?'s':''}.</small></span>${d?'<em style="background:none" class="up">Acquis</em>':r?`<em>Encore ${r.left}</em>`:`<button class="btn" data-a="proj" data-v="${p.id}" ${G.proj.length>1||G.att<1?'disabled':''}>Lancer</button>`}</div>`}).join('')}</div><div class="box"><h3>Ce que le conseil attend</h3><p>Des résultats positifs, une caisse au-dessus de 8 M et des clients satisfaits. Sous 12 de confiance, vous êtes remercié. Confiance actuelle : <b>${f0(G.trust)}</b>.</p></div></div>`}};
const maxDebt=()=>Math.max(20,20+(G.hist.at(-1)?.rev??90)*.35);
function bridge(l){const m=Math.max(...l.map(x=>Math.abs(x[1])),1);return`<div class="brg">${l.map(([t,v])=>`<div class="${v<0?'neg':''}"><span>${t}</span><u style="width:${Math.max(1,Math.abs(v)/m*100)}%"></u><b class="num">${sg(v)}</b></div>`).join('')}</div>`}
function chart(a){const W=520,H=190,mx=Math.max(...a,1),mn=Math.min(...a,0),y=v=>24+(mx-v)/(mx-mn||1)*(H-56),bw=W/NQ;return`<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${a.map((v,i)=>'T'+(i+1)+' : '+f1(v)).join(', ')}">${a.map((v,i)=>`<rect x="${i*bw+5}" width="${bw-10}" y="${Math.min(y(v),y(0))}" height="${Math.max(2,Math.abs(y(v)-y(0)))}" fill="${v<0?'var(--bad)':'var(--em)'}"/><text x="${i*bw+bw/2}" y="${v<0?y(v)+14:y(v)-5}" text-anchor="middle" fill="var(--ink)">${f0(v)}</text>`).join('')}<path d="M0 ${y(0)}H${W}" stroke="var(--ink)" stroke-width="1.500"/></svg>`}

function render(){
  if(!G){app.innerHTML=startH();return}
  const sc=$('main')?.scrollTop||0,same=$('main')?.dataset.v===view;
  app.innerHTML=`<div class="shell"><header class="top"><div class="who"><b style="display:block">${esc(G.name)}</b><small>Trimestre ${Math.min(G.q,NQ)} sur ${NQ}</small></div><div class="time" role="img" aria-label="Temps disponible : ${G.att} points">Temps ${Array.from({length:Math.max(G.attMax,G.att)},(_,i)=>`<i class="${i<G.att?'':'u'}"></i>`).join('')}</div><button data-a="help">Aide</button></header><main data-v="${view}">${V[view]()}</main><nav>${Object.keys(ICO).map(k=>`<button data-a="go" data-v="${k}" class="${view===k?'on':''}" ${view===k?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[k]}"/></svg>${LAB[k]}</button>`).join('')}</nav></div>`;
  if(same)$('main').scrollTop=sc;
}
const TOWER=()=>{let s='';for(let r=0;r<7;r++)for(let k=0;k<4;k++){const on=(r*5+k*3)%4;s+=`<path d="M${196+k*44} ${150+r*48}h32v32h-32z" fill="${on===1?'#ffd6e0':on===2?'#fff':'#1f4a37'}"/>`;if(on===1)s+=`<circle cx="${212+k*44}" cy="${168+r*48}" r="6" fill="#6f4329"/><path d="M${202+k*44} ${182+r*48}q10-16 20 0z" fill="#04140d"/>`}
 return`<svg viewBox="0 0 480 560" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><circle cx="120" cy="250" r="74" fill="#ffd6e0"/><path d="M-400 380h500v220h-500zM40 320h90v280H40z" fill="#008a58"/><path d="M400 300h110v300H400zM480 400h500v200H480z" fill="#008a58"/><path d="M180 130h196v440H180z" fill="#04140d"/><path d="M376 130l34 26v414h-34z" fill="#0f3425"/>${s}<path d="M246 490h64v80h-64z" fill="#fff"/><path d="M276 490h4v80h-4z" fill="#04140d"/><path d="M262 130V84h3v46z" fill="#04140d"/><path d="M265 84h44l-10 12 10 12h-44z" fill="#fff"/><path d="M-400 548h1300v30H-400z" fill="#04140d"/></svg>`};
const startH=()=>`<div class="start"><div class="art"><h1>Direction <br>générale</h1>${TOWER()}</div><div class="fm"><p>Douze trimestres à la tête d’une entreprise. Vous tranchez, vous gérez, vous assumez les conséquences.</p><div class="sec">${Object.entries(SECT).map(([k,s])=>`<button data-a="sect" data-v="${k}" class="${pickS===k?'on':''}" aria-pressed="${pickS===k}">${s.t}</button>`).join('')}</div><input type="text" id="co" maxlength="28" placeholder="Nom de votre entreprise" aria-label="Nom de votre entreprise" value="${esc(co)}"><button class="btn em" data-a="new">Prendre la direction</button></div></div>`;

/* ---------- Fiches ---------- */
function sheet(h,lock){dlg.innerHTML=`<div class="sheet">${h}</div>`;dlg.dataset.lock=lock?1:'';if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
const hd=(t,x=1)=>`<div class="hd"><h2 id="dt">${t}</h2>${x?'<button class="x" data-a="shut">Fermer</button>':''}</div>`;
function dosS(i){
  const g=G.dos[i],d=dos(g);
  if(g.ch!=null){const o=d.o[g.ch];return sheet(`${hd(d.t)}<p class="soft">Votre décision</p><h3>${o[0]}</h3>${fxH(g.fx)}<div class="box ${o[2]>1?'emb':'pinkb'}"><h3>${['Décision risquée','Défendable, mais incomplet','Bonne décision','Très bonne décision'][o[2]]}</h3><p>${o[3]}</p></div>${o[4]?'<p class="sm soft">Cette décision peut encore avoir des suites dans les prochains trimestres.</p>':''}<button class="btn" data-a="shut">Continuer</button>`)}
  sheet(`${hd(d.t)}<p>${fill(d.x,g)}</p><div class="av">${d.av.map(a=>`<p><b>${a[0]}</b>${a[1]}</p>`).join('')}</div>${g.an?'':`<button class="btn lt" data-a="an" data-v="${i}" ${G.att<1?'disabled':''}>Faire analyser les risques (1 point de temps)</button>`}${g.ord.map(j=>{const o=d.o[j],c=o[1].match(/cash([+-][\d.]+)/);return`<button class="opt" data-a="ch" data-v="${i}:${j}"><span>${o[0]}</span><small class="num">${c?sg(+c[1])+' M':'Sans coût direct'}</small>${g.an?`<small class="risk">${o[4]?`Suite possible à ${f0(o[4][1]*100)} % : ${fill(o[4][3],g)}`:'Pas de suite différée identifiée.'}</small>`:''}</button>`}).join('')}`);
}
const ACT=[['talk','Entretien individuel','Révèle son besoin réel, motivation +5'],['praise','Reconnaître son travail devant l’équipe','Répond au besoin de reconnaissance'],['raise','Augmenter de 10 %','Répond au besoin de salaire'],['grow','Former, pour 1 M','Niveau +7, répond au besoin d’évolution'],['ease','Alléger sa charge','Répond à la surcharge, demande un peu de budget (0,5 M)']];
const FIT={praise:'reconnaissance',raise:'salaire',grow:'evolution',ease:'charge'};
function persS(id,msg=''){const p=G.staff.find(x=>x.id===id);if(!p)return dlg.close();const sev=+(p.sal*1.5).toFixed(1);
  sheet(`<div class="hd"><div class="row" style="flex-wrap:nowrap">${face(p).replace('<svg','<svg width="64"')}<div><h2 id="dt">${p.n}</h2><p class="soft">${p.job}, ${DEP[p.dep]}</p></div></div><button class="x" data-a="shut">Fermer</button></div>${msg?`<div class="box emb"><p>${msg}</p></div>`:''}<div class="cols" style="grid-template-columns:1fr 1fr;gap:16px">${met('Motivation',p.mot)}${met('Niveau',p.skill)}</div><p class="num">Salaire ${f1(p.sal)} M par trimestre, marché ${f1(mSal(p.skill))} M.<br>${p.known===2?'Son besoin principal a été satisfait.':p.known?`<b>${NEEDS[p.need]}.</b>`:'Besoin principal inconnu : un entretien le révélera.'}</p>${p.acted?'<p class="soft">Vous avez déjà agi avec cette personne ce trimestre.</p>':G.att<1?'<p class="soft">Vous n’avez plus de temps ce trimestre.</p>':ACT.filter(a=>a[0]!=='talk'||!p.known).map(a=>`<button class="opt" data-a="act" data-v="${id}:${a[0]}"><span>${a[1]}</span><small>1 point</small><small class="risk">${a[2]}</small></button>`).join('')}<button class="btn lt" data-a="fire" data-v="${id}">Se séparer de cette personne (${f1(sev)} M)</button>`)}
function act(id,a){const p=G.staff.find(x=>x.id===id);if(!p||p.acted||G.att<1)return;G.att--;let m,fit=FIT[a]===p.need&&p.known!==2;
  if(a==='talk'){p.known=1;p.mot=clamp(p.mot+5);m=`Vous avez pris le temps d’écouter. ${NEEDS[p.need]}.`;p.acted=0;return persS(id,m)}
  p.acted=1;if(a==='raise')p.sal=+(p.sal*1.1).toFixed(2);if(a==='grow'){p.skill=Math.min(96,p.skill+7);G.cash--;G.extra=(G.extra||0)-1}if(a==='ease'){G.cash-=.5;G.extra=(G.extra||0)-.5}
  if(fit){p.mot=clamp(p.mot+17);p.known=2;m='C’était exactement son besoin : motivation +17, avec un effet durable.'}else{p.mot=clamp(p.mot+4);m='Geste apprécié, motivation +4, mais ce n’était pas son besoin principal.'}persS(id,m)}
function report(){const r=G.rep0,h=r.h,d=(t,a,b)=>`<div class="m">${t}<br><b class="num" style="font-size:24px">${f0(a)}</b> <span class="${a>=b?'up':'dn'}">${sg(a-b,f0)}</span></div>`;
  sheet(`${hd(`Bilan du trimestre ${h.q}`,0)}<div class="row" style="gap:6px 32px"><div><small>Résultat net</small><div class="big num ${h.net<0?'dn':''}">${sg(h.net)} M</div></div><div><small>Trésorerie</small><div class="big num ${h.cash<0?'dn':''}">${f1(h.cash)} M</div></div></div>${bridge([['Résultat net',h.net],['Amortissement',h.dep],['Délais clients',-h.drec],['Remboursement',-h.rmb],['Décisions et investissements',h.opEx],['Événements',h.evts]].filter(x=>Math.abs(x[1])>.05))}<div class="cols" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:10px">${d('Équipe',h.mor,r.b.mor)}${d('Clients',h.sat,r.b.sat)}${d('Réputation',h.rep,r.b.rep)}${d('Conformité',h.conf,r.b.conf)}</div><ul class="news">${r.news.map(n=>`<li class="${n[1]?'b':''}">${esc(n[0])}</li>`).join('')}</ul><div class="box emb"><h3>À retenir</h3><p>${r.lesson}</p></div><button class="btn" data-a="${G.over?'final':'shut'}">${G.over?'Voir mon évaluation':`Ouvrir le trimestre ${G.q}`}</button>`,1)}
function scores(){const S={};for(const d of DOMS){const l=G.log.filter(x=>x.d===d);S[d]=l.length?[sum(l,x=>x.n)/l.length/3*100,l.length]:[null,0]}
  const H=G.hist.at(-1),mix=(d,v)=>S[d]=[S[d][0]==null?v:S[d][0]*.6+v*.4,S[d][1]];
  mix('Finance',clamp(45+sum(G.hist,h=>h.net)/G.hist.length*5+(G.cash<0?-25:G.cash>15?10:0)));mix('RH',clamp((mor()-35)*2.2));mix('Commercial',clamp(G.sat*.6+G.rep*.4+5));mix('Qualité et risques',clamp((G.conf-25)*1.5));mix('Stratégie',clamp(25+Object.keys(G.done).length*17));mix('Leadership',clamp(G.trust));return S}
const TIP={Finance:'Comparez chaque trimestre résultat et caisse, et fixez-vous une réserve minimale en mois de charges.',RH:'Faites des entretiens avant d’agir : le bon geste dépend du besoin de la personne.',Leadership:'Posez des règles claires et tenez-les, surtout quand elles vous coûtent.',Commercial:'Négociez des contreparties et surveillez l’écart entre demande et capacité avant de toucher au prix.','Qualité et risques':'Raisonnez en gravité fois probabilité, et payez la prévention tôt.','Stratégie':'Lancez un projet structurant dès les premiers trimestres : ses effets se cumulent.'};
function final(){const S=scores(),a=Object.entries(S).sort((x,y)=>y[1][0]-x[1][0]),win=G.over==='fin',tot=sum(a,x=>x[1][0])/6*(win?1:.75),val=Math.max(0,sum(G.hist.slice(-4),h=>h.net)*4+G.cash-G.debt+G.assets*.5),t={fin:tot>=78?'Dirigeant accompli':tot>=62?'Dirigeant solide':tot>=46?'Dirigeant en construction':'Mandat difficile',caisse:'Cessation de paiements',conseil:'Le conseil met fin à votre mandat',equipe:'L’équipe est partie'}[G.over];
  let b=0;try{b=+localStorage.getItem('dg-best')||0;if(tot>b)localStorage.setItem('dg-best',Math.round(tot))}catch{}
  const w=G.log.filter(x=>x.n===0),bad=w.slice(0,4);
  sheet(`${hd(t,0)}<div class="row" style="gap:6px 32px"><div><small>Note globale</small><div class="big num">${f0(tot)} / 100</div></div><div><small>Valeur de l’entreprise</small><div class="big num">${f0(val)} M</div></div></div>${b?`<p class="soft">Votre meilleure note avant cette partie : ${b}.</p>`:''}<div style="display:grid;gap:10px">${a.map(([d,s])=>met(d,s[0])).join('')}</div><div class="box emb"><h3>Votre force : ${a[0][0]}</h3><p>${G.log.filter(x=>x.n===3).length} très bonnes décisions sur ${G.log.length} dossiers.</p></div><div class="box pinkb"><h3>À travailler : ${a[5][0]}</h3><p>${TIP[a[5][0]]}</p></div>${bad.length?`<h3>Décisions à revoir</h3><ul class="news">${bad.map(x=>`<li class="b"><b>${x.t}</b> : ${x.o}. ${x.w}</li>`).join('')}</ul>`:''}<p class="sm soft">La note des dossiers suit des principes de management courants. Plusieurs réponses restent défendables selon le contexte réel.</p><button class="btn em" data-a="restart">Nouvelle partie</button>`,1)}
function help(){sheet(`${hd('Votre mandat')}<p>Vous dirigez <b>${esc(G.name)}</b> pendant 12 trimestres. Chaque trimestre se joue en trois temps.</p><div class="box"><p><b>Trancher</b> les deux dossiers du bureau. Certaines suites n’arrivent que des mois plus tard.</p><p><b>Gérer</b> l’équipe, les finances, les ventes, la qualité et les projets. Votre temps est limité : ce sont les barres vertes en haut.</p><p><b>Clôturer</b> et lire le bilan pour comprendre ce qui a marché.</p></div><p>La partie s’arrête si la caisse s’effondre, si le conseil perd confiance ou si l’équipe s’en va. Elle est enregistrée sur cet appareil.</p><p class="sm soft">Entreprise, chiffres et personnes sont fictifs. Montants en millions de francs comoriens (M KMF).</p><button class="btn em" data-a="shut">Au travail</button><button class="btn lt" data-a="askre">Abandonner et recommencer</button>`)}
const ask=(t,p,a,v,l)=>sheet(`${hd(t)}<p>${p}</p><div class="row"><button class="btn lt" data-a="shut">Annuler</button><button class="btn" data-a="${a}" data-v="${v}">${l}</button></div>`);

/* ---------- Commandes ---------- */
const X={
 go(v){view=v;if(v==='equipe')tab.dep=null;render()},tab(v){const[a,b]=v.split(':');tab[a]=b;render()},dep(v){view='equipe';tab.equipe='team';tab.dep=v===''?null:v;render()},
 dos:v=>dosS(+v),pers:v=>persS(+v),help,shut(){dlg.close()},final,close(){if(G.dos.every(d=>d.ch!=null)&&!G.over)closeQ()},
 an(v){if(G.att<1)return;G.att--;G.dos[v].an=1;dosS(+v)},
 ch(v){const[i,j]=v.split(':').map(Number),g=G.dos[i],d=dos(g),o=d.o[j];if(g.ch!=null)return;g.ch=j;g.fx=apply(o[1],g);G.log.push({t:d.t,d:d.d,n:o[2],o:o[0],w:o[3]});if(o[4])G.later.push({q:G.q+o[4][0],p:o[4][1],fx:o[4][2],x:o[4][3],t:d.t,d:{star:g.star,weak:g.weak,starN:g.starN,weakN:g.weakN}});dosS(i)},
 act(v){const[i,a]=v.split(':');act(+i,a)},
 fire(v){const p=G.staff.find(x=>x.id==v);ask('Se séparer de '+p.n+' ?',`Indemnité de ${f1(p.sal*1.5)} M KMF. Les collègues le vivront mal, surtout si cette personne était motivée.`,'fire2',v,'Confirmer la séparation')},
 fire2(v){const p=G.staff.find(x=>x.id==v),c=p.sal*1.5;G.cash-=c;G.extra=(G.extra||0)-c;G.staff=G.staff.filter(x=>x!==p);G.staff.forEach(x=>x.mot=clamp(x.mot-(p.mot<42?2:6)));dlg.close()},
 meet(v){if(G.att<1)return;G.att--;G.cand.find(p=>p.id==v).met=1;render()},
 hire(v){if(G.att<1)return;const p=G.cand.find(x=>x.id==v);G.att--;G.cash--;G.extra=(G.extra||0)-1;G.cand=G.cand.filter(x=>x!==p);p.job='Recrue du trimestre '+G.q;G.staff.push(p);render()},
 loan(v){v=+v;if(v>0&&G.debt+v>maxDebt())return;G.debt+=v;G.cash+=v;G.extra=(G.extra||0)+v;render()},cr(v){G.cr=+v;render()},
 inv(){if(G.cash<10)return;G.cash-=10;G.extra=(G.extra||0)-10;G.assets+=10;G.eq=clamp(G.eq+15);render()},
 proj(v){if(G.proj.length>1||G.att<1)return;G.att--;G.proj.push({id:v,left:PROJETS.find(p=>p.id===v).n});render()},
 sect(v){pickS=v;render()},new(){newGame(pickS,co.trim())},
 askre(){ask('Recommencer ?','La partie en cours sera effacée.','restart','','Effacer la partie')},restart(){G=null;dlg.close();save();render()}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;X[b.dataset.a](b.dataset.v);save()});
document.addEventListener('input',e=>{if(e.target.id==='co')co=e.target.value;const k=e.target.dataset.r;if(!k)return;G[k]=+e.target.value;$('#v-'+k).textContent=U[k](G[k]);$('#fore').innerHTML=fore();save()});
document.addEventListener('change',e=>{if(e.target.dataset.r){const i=e.target.id;render();$('#'+i)?.focus()}});
dlg.addEventListener('cancel',e=>{if(dlg.dataset.lock)e.preventDefault()});
dlg.addEventListener('close',()=>{if(G?.over){final();return}render()});
function save(){const s=G?{G,view}:{};try{localStorage.setItem('dg-partie',JSON.stringify(s))}catch{}try{window.claude?.hot?.snapshot(()=>s)}catch{}}
function boot(d){if(!d?.G)try{d=JSON.parse(localStorage.getItem('dg-partie')||'{}')}catch{d={}}if(d?.G?.v===1){G=d.G;view=V[d.view]?d.view:'bureau'}render();if(G?.over)final()}
const hot=window.claude?.hot;hot?.ready?hot.ready(boot):boot(hot?.data);
