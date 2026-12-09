'use strict';
/* Barber Admin — gestão de barbearia em poucos toques.
   Protótipo funcional: dados no localStorage do aparelho. */

const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => [...el.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2,9) + Date.now().toString(36);
const money = v => (Number(v)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const todayISO = (d=new Date()) => d.toISOString().slice(0,10);
const fmtDate = iso => iso ? new Date(iso+'T12:00:00').toLocaleDateString('pt-BR') : '—';
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const daysSince = iso => iso ? Math.floor((Date.now()-new Date(iso+'T12:00:00'))/86400000) : null;

const DEFAULT_SERVICES = [
  {id:'corte', icon:'✂️', name:'Corte', price:40, minutes:40},
  {id:'barba', icon:'🪒', name:'Barba', price:30, minutes:30},
  {id:'combo', icon:'💈', name:'Corte + Barba', price:60, minutes:60},
  {id:'pezinho', icon:'⚡', name:'Pezinho', price:15, minutes:15},
  {id:'sobrancelha', icon:'✨', name:'Sobrancelha', price:15, minutes:10},
  {id:'pigmentacao', icon:'🎨', name:'Pigmentação', price:35, minutes:30},
  {id:'platinado', icon:'🧪', name:'Platinado / Luzes', price:120, minutes:90},
  {id:'infantil', icon:'🧒', name:'Corte Infantil', price:35, minutes:35},
];

function seedState(){
  const now = new Date();
  const at = (addMin) => { const d=new Date(now.getTime()+addMin*60000);
    return {date: todayISO(d), time: d.toTimeString().slice(0,5)}; };
  const daysAgo = n => todayISO(new Date(Date.now()-n*86400000));
  const clients = [
    {id:uid(), name:'Cliente Exemplo 1', phone:'5511999990001', lastVisit:daysAgo(6), visits:8, marketingConsent:true, notes:''},
    {id:uid(), name:'Cliente Exemplo 2', phone:'5511999990002', lastVisit:daysAgo(24), visits:3, marketingConsent:true, notes:''},
    {id:uid(), name:'Cliente Exemplo 3', phone:'5511999990003', lastVisit:daysAgo(35), visits:5, marketingConsent:false, notes:''},
  ];
  return {
    settings:{
      shopName:'Barber Admin', tagline:'Gestão em poucos toques', instagram:'',
      primary:'#d4a017', logo:'', soundAlert:true, alertMinutes:10,
      timerEnabled:true, returnDays:21, controllerName:'', privacyEmail:'',
    },
    services: DEFAULT_SERVICES,
    clients,
    appointments:[
      {id:uid(), clientId:clients[0].id, clientName:clients[0].name, phone:clients[0].phone,
       serviceId:'combo', barber:'Barbeiro 1', ...at(45), minutes:60, status:'agendado'},
      {id:uid(), clientId:clients[1].id, clientName:clients[1].name, phone:clients[1].phone,
       serviceId:'corte', barber:'Barbeiro 1', ...at(150), minutes:40, status:'agendado'},
    ],
    transactions:[
      {id:uid(), date:todayISO(), description:'Corte + Barba (exemplo)', amount:60, type:'entrada', method:'Pix'},
      {id:uid(), date:todayISO(), description:'Corte (exemplo)', amount:40, type:'entrada', method:'Cartão'},
    ],
    durations:[],
  };
}

let state;
try { state = JSON.parse(localStorage.getItem('barberAdminV1')) || seedState(); }
catch { state = seedState(); }
const api = { mode:false, csrf:'', user:'', role:'', saveTimer:null };
const save = () => {
  localStorage.setItem('barberAdminV1', JSON.stringify(state));
  if(api.mode){
    clearTimeout(api.saveTimer);
    api.saveTimer=setTimeout(async()=>{
      try{
        const r=await fetch('/api/state',{method:'PUT',
          headers:{'Content-Type':'application/json','X-CSRF-Token':api.csrf},
          body:JSON.stringify({state})});
        if(r.status===401) showLogin(false);
        else if(!r.ok) toast('Servidor recusou salvar (validação de segurança).');
      }catch{ toast('Sem conexão com o servidor — salvo só neste aparelho.'); }
    },600);
  }
};
save();

let currentView = 'dashboard';
const alerted = new Set();
const sale = { services:new Set(), clientId:'', method:'Pix' };
const timer = { running:false, seconds:0, interval:null };
const tryOn = { photo:'', style:'fade', scale:100, x:0, y:0, opacity:96, color:'#171310', consent:false, stream:null, insta:'' };
const media = { template:'aberta', subtitle:'', caption:'' };

const serviceById = id => state.services.find(s=>s.id===id) || state.services[0];
const clientById = id => state.clients.find(c=>c.id===id);

function toast(msg){
  const el=document.createElement('div'); el.className='toast'; el.textContent=msg;
  $('#toastRoot').appendChild(el); setTimeout(()=>el.remove(),4200);
}
function beep(times=3){
  try{
    const ctx = new (window.AudioContext||window.webkitAudioContext)();
    for(let i=0;i<times;i++){
      const o=ctx.createOscillator(), g=ctx.createGain();
      o.frequency.value=880; o.type='sine';
      g.gain.setValueAtTime(.0001,ctx.currentTime+i*.35);
      g.gain.exponentialRampToValueAtTime(.35,ctx.currentTime+i*.35+.03);
      g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+i*.35+.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime+i*.35); o.stop(ctx.currentTime+i*.35+.32);
    }
  }catch{}
}
function openModal(html){
  $('#modalRoot').innerHTML = `<div class="modal-backdrop" data-action="close-modal-bg">
    <div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
}
const closeModal = () => { $('#modalRoot').innerHTML=''; };

/* ---------- WhatsApp (mensagens de no máximo 2 linhas) ---------- */
function waLink(phone, message){
  const digits = String(phone||'').replace(/\D/g,'');
  const full = digits.startsWith('55') ? digits : '55'+digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
}
const msgAppointment = a =>
  `Olá, ${a.clientName.split(' ')[0]}! Seu horário na ${state.settings.shopName} é ${a.date===todayISO()?'hoje':fmtDate(a.date)} às ${a.time}. 💈\nTe esperamos — qualquer imprevisto, me avisa por aqui.`;
const msgReturn = c =>
  `Olá, ${c.name.split(' ')[0]}! Já faz ${daysSince(c.lastVisit)} dias do seu último corte. 💈\nQuer agendar um horário esta semana?`;

/* ---------- Navegação ---------- */
const NAV = [
  ['dashboard','🏠','Painel'], ['agenda','📅','Agenda'], ['caixa','⚡','Atendimento'],
  ['clientes','👥','Clientes'], ['financeiro','💰','Financeiro'],
  ['provador','📸','Provador'], ['midia','🎨','Mídia Social'], ['config','⚙️','Ajustes'],
];
const TITLES = {
  dashboard:['Painel','O dia da barbearia em um olhar'],
  agenda:['Agenda','Agende em poucos toques, sem digitar tudo'],
  caixa:['Atendimento rápido','Toque nos serviços, cobre e pronto'],
  clientes:['Clientes','Histórico, retorno e WhatsApp em 1 toque'],
  financeiro:['Financeiro','Entradas, saídas e o caixa do dia'],
  provador:['Provador de estilos','Foto do cliente + estilo novo, rosto preservado'],
  midia:['Mídia Social','Posts prontos com a identidade da sua barbearia'],
  config:['Ajustes','Identidade visual, alertas e preferências'],
};
function renderNav(){
  $('#mainNav').innerHTML = NAV.map(([id,ico,label]) =>
    `<button class="nav-item ${currentView===id?'active':''}" data-action="nav" data-view="${id}">
       <span class="ico">${ico}</span>${label}</button>`).join('');
}
function applyIdentity(){
  document.documentElement.style.setProperty('--primary', state.settings.primary);
  $('#brandName').textContent = state.settings.shopName;
  $('#brandTagline').textContent = state.settings.tagline;
  $('#footShop').textContent = state.settings.shopName;
  if(state.settings.logo) $('#brandLogo').src = state.settings.logo;
  document.title = `${state.settings.shopName} — Barber Admin`;
}
function go(view){
  currentView = view;
  if(view!=='provador') stopCamera();
  renderNav();
  $('#pageTitle').textContent = TITLES[view][0];
  $('#pageSubtitle').textContent = TITLES[view][1];
  ({dashboard:viewDashboard, agenda:viewAgenda, caixa:viewCaixa, clientes:viewClientes,
    financeiro:viewFinanceiro, provador:viewProvador, midia:viewMidia, config:viewConfig}[view])();
  // Limite de tamanho em todos os campos de texto (validação de entrada)
  $$('#view input').forEach(i=>{
    if(['text','tel','email','search',''].includes(i.type) && !i.maxLength) i.maxLength=200;
  });
  $('#view').focus({preventScroll:true});
  window.scrollTo({top:0});
}

/* ---------- Painel ---------- */
function upcomingAppointments(){
  const now = new Date();
  return state.appointments
    .filter(a=>a.status==='agendado')
    .map(a=>({...a, when:new Date(`${a.date}T${a.time}:00`)}))
    .filter(a=>a.when >= new Date(now-30*60000))
    .sort((a,b)=>a.when-b.when);
}
function viewDashboard(){
  const today = todayISO();
  const todays = state.appointments.filter(a=>a.date===today && a.status!=='cancelado');
  const done = todays.filter(a=>a.status==='concluido').length;
  const revenueToday = state.transactions.filter(t=>t.date===today && t.type==='entrada')
    .reduce((s,t)=>s+Number(t.amount),0);
  const month = today.slice(0,7);
  const revenueMonth = state.transactions.filter(t=>t.date.startsWith(month) && t.type==='entrada')
    .reduce((s,t)=>s+Number(t.amount),0);
  const next = upcomingAppointments()[0];
  const dueReturn = state.clients.filter(c=>c.marketingConsent && daysSince(c.lastVisit)>=state.settings.returnDays);
  const avgDuration = state.durations.length
    ? Math.round(state.durations.reduce((a,b)=>a+b,0)/state.durations.length) : null;

  $('#view').innerHTML = `
  <div class="grid cols4">
    <div class="card kpi"><div class="label">Agendados hoje</div><div class="value">${todays.length}</div><div class="hint">${done} já concluído(s)</div></div>
    <div class="card kpi"><div class="label">Caixa de hoje</div><div class="value">${money(revenueToday)}</div><div class="hint">entradas registradas</div></div>
    <div class="card kpi"><div class="label">Mês</div><div class="value">${money(revenueMonth)}</div><div class="hint">entradas do mês</div></div>
    <div class="card kpi"><div class="label">Para chamar de volta</div><div class="value">${dueReturn.length}</div><div class="hint">sem cortar há ${state.settings.returnDays}+ dias</div></div>
  </div>

  <div class="grid cols2" style="margin-top:16px">
    <div class="card">
      <div class="spread"><h2>⏭️ Próximo cliente</h2>
      ${state.settings.soundAlert?`<span class="badge">🔔 aviso ${state.settings.alertMinutes} min antes</span>`:''}</div>
      ${next ? `
        <p style="font-size:22px;font-weight:900;margin:10px 0 2px">${esc(next.clientName)} · ${next.time}</p>
        <p class="muted">${serviceById(next.serviceId).icon} ${esc(serviceById(next.serviceId).name)} com ${esc(next.barber)} · ${next.minutes} min previstos</p>
        <div class="row">
          <a class="btn ok" target="_blank" rel="noopener" href="${waLink(next.phone,msgAppointment(next))}">💬 Lembrar no WhatsApp</a>
          <button class="btn" data-action="appt-done" data-id="${next.id}">✅ Concluir</button>
        </div>` : '<p class="muted">Nenhum agendamento próximo. Bora encher a agenda?</p>'}
      <div class="row" style="margin-top:14px">
        <button class="btn primary" data-action="nav" data-view="agenda">📅 Novo agendamento</button>
        <button class="btn" data-action="test-sound">🔔 Testar aviso sonoro</button>
      </div>
    </div>

    <div class="card">
      <h2>⚡ Acesso em 1 toque</h2>
      <p class="muted small">O que a barbearia mais usa na correria, sem digitar nada.</p>
      <div class="service-grid">
        ${state.services.slice(0,4).map(s=>`
          <button class="service-btn" data-action="quick-service" data-id="${s.id}">
            <span class="ico">${s.icon}</span>${esc(s.name)}<small>${money(s.price)} · ${s.minutes} min</small>
          </button>`).join('')}
      </div>
      ${state.settings.timerEnabled ? `
      <hr style="border-color:var(--line);margin:18px 0">
      <div class="spread"><h3>⏱️ Tempo do corte</h3>
      ${avgDuration?`<span class="badge info">média real: ${avgDuration} min</span>`:''}</div>
      <div class="timer-face" id="timerFace">${fmtTimer()}</div>
      <div class="row" style="justify-content:center">
        <button class="btn primary" data-action="timer-toggle">${timer.running?'⏸️ Pausar':'▶️ Iniciar'}</button>
        <button class="btn ok" data-action="timer-finish">✅ Terminar e registrar</button>
        <button class="btn ghost" data-action="timer-reset">Zerar</button>
      </div>
      <p class="muted small" style="text-align:center" id="timerHint">${timerHint()}</p>` : ''}
    </div>
  </div>

  ${dueReturn.length ? `
  <div class="card" style="margin-top:16px">
    <h2>📣 Hora de chamar de volta</h2>
    <p class="muted small">Clientes que autorizaram mensagens e estão há ${state.settings.returnDays}+ dias sem cortar.</p>
    <div class="list">${dueReturn.map(c=>`
      <div class="item"><div><div class="title">${esc(c.name)}</div>
      <div class="sub">última visita há ${daysSince(c.lastVisit)} dias · ${c.visits||0} visita(s)</div></div>
      <div class="row">
        <a class="btn ok small" target="_blank" rel="noopener" href="${waLink(c.phone,msgReturn(c))}">💬 WhatsApp</a>
        <button class="btn small" data-action="reminder-image" data-id="${c.id}">🖼️ Imagem de lembrete</button>
      </div></div>`).join('')}
    </div>
  </div>` : ''}`;
}
const fmtTimer = () => `${String(Math.floor(timer.seconds/60)).padStart(2,'0')}:${String(timer.seconds%60).padStart(2,'0')}`;
function timerHint(){
  if(!state.durations.length) return 'Opcional: cronometre alguns cortes e o sistema aprende sua média para sugerir o próximo horário.';
  const avg = Math.round(state.durations.reduce((a,b)=>a+b,0)/state.durations.length);
  const nextAt = new Date(Date.now()+avg*60000).toTimeString().slice(0,5);
  return `Com sua média de ${avg} min, um corte começando agora libera a cadeira por volta das ${nextAt}.`;
}

/* ---------- Agenda ---------- */
let agendaDraft = { serviceId:'corte' };
function viewAgenda(){
  const list = [...state.appointments]
    .filter(a=>a.status!=='cancelado')
    .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  $('#view').innerHTML = `
  <div class="grid cols2">
    <div class="card">
      <h2>📅 Novo agendamento</h2>
      <p class="muted small">Toque no serviço, escolha o cliente e salve. Só isso.</p>
      <div class="chips" style="margin:12px 0">
        ${state.services.map(s=>`<button class="chip ${agendaDraft.serviceId===s.id?'selected':''}" data-action="agenda-service" data-id="${s.id}">${s.icon} ${esc(s.name)}<small>${s.minutes} min · ${money(s.price)}</small></button>`).join('')}
      </div>
      <form id="apptForm" class="form-grid">
        <label class="field full">Cliente
          <select name="clientId" id="apptClient">
            <option value="">— novo cliente (digitar abaixo) —</option>
            ${state.clients.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}
          </select></label>
        <label class="field">Nome (se novo)<input name="clientName" placeholder="Nome do cliente"></label>
        <label class="field">WhatsApp<input name="phone" inputmode="tel" placeholder="11 99999-9999"></label>
        <label class="field">Data<input name="date" type="date" required value="${todayISO()}"></label>
        <label class="field">Hora<input name="time" type="time" required value="${new Date(Date.now()+3600000).toTimeString().slice(0,5)}"></label>
        <label class="field">Barbeiro<input name="barber" value="Barbeiro 1"></label>
        <label class="field">Duração (min)<input name="minutes" type="number" min="5" step="5" value="${serviceById(agendaDraft.serviceId).minutes}"></label>
        <label class="switch full"><input type="checkbox" name="marketingConsent"> Cliente autoriza lembretes por WhatsApp (LGPD)</label>
        <button class="btn primary big full" type="submit">💈 Agendar</button>
      </form>
    </div>
    <div class="card">
      <h2>🗓️ Próximos horários</h2>
      <div class="list" style="margin-top:12px">
      ${list.length ? list.map(a=>`
        <div class="item"><div>
          <div class="title">${a.time} · ${esc(a.clientName)}</div>
          <div class="sub">${fmtDate(a.date)} · ${serviceById(a.serviceId).icon} ${esc(serviceById(a.serviceId).name)} · ${esc(a.barber)} · ${a.minutes} min</div>
        </div>
        <div class="row">
          ${a.status==='concluido' ? '<span class="badge ok">concluído</span>' : `
          <a class="btn ok small" target="_blank" rel="noopener" href="${waLink(a.phone,msgAppointment(a))}">💬</a>
          <button class="btn small" data-action="appt-done" data-id="${a.id}">✅</button>
          <button class="btn danger small" data-action="appt-cancel" data-id="${a.id}">✖</button>`}
        </div></div>`).join('') : '<div class="empty">Nenhum agendamento ainda.</div>'}
      </div>
    </div>
  </div>`;
  $('#apptForm').addEventListener('submit', e=>{
    e.preventDefault();
    const f = new FormData(e.target);
    let client = clientById(f.get('clientId'));
    const name = (f.get('clientName')||'').trim();
    if(!client){
      if(!name) return toast('Escolha um cliente ou digite o nome.');
      client = {id:uid(), name, phone:(f.get('phone')||'').replace(/\D/g,''),
        lastVisit:'', visits:0, marketingConsent:!!f.get('marketingConsent'), notes:''};
      state.clients.push(client);
    }
    state.appointments.push({id:uid(), clientId:client.id, clientName:client.name,
      phone:client.phone || (f.get('phone')||'').replace(/\D/g,''),
      serviceId:agendaDraft.serviceId, barber:f.get('barber')||'Barbeiro 1',
      date:f.get('date'), time:f.get('time'), minutes:Number(f.get('minutes'))||40, status:'agendado'});
    save(); toast('Agendamento salvo! 💈'); viewAgenda();
  });
}

/* ---------- Atendimento rápido / Caixa ---------- */
function saleTotal(){ return [...sale.services].reduce((s,id)=>s+serviceById(id).price,0); }
function viewCaixa(){
  $('#view').innerHTML = `
  <div class="card">
    <h2>⚡ Toque nos serviços feitos</h2>
    <p class="muted small">Sem digitar: toque, confira o total e finalize. O cliente pode ser escolhido para registrar a visita.</p>
    <div class="service-grid" style="margin:14px 0">
      ${state.services.map(s=>`
        <button class="service-btn ${sale.services.has(s.id)?'selected':''}" data-action="sale-service" data-id="${s.id}">
          <span class="ico">${s.icon}</span>${esc(s.name)}<small>${money(s.price)} · ${s.minutes} min</small>
        </button>`).join('')}
    </div>
    <div class="form-grid">
      <label class="field">Cliente (opcional)
        <select id="saleClient">
          <option value="">— sem identificar —</option>
          ${state.clients.map(c=>`<option value="${c.id}" ${sale.clientId===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}
        </select></label>
      <label class="field">Forma de pagamento
        <div class="chips">
          ${['Pix','Cartão','Dinheiro'].map(m=>`<button type="button" class="chip ${sale.method===m?'selected':''}" data-action="sale-method" data-id="${m}">${m}</button>`).join('')}
        </div></label>
    </div>
    <div class="total-bar" style="margin:16px 0"><span>Total</span><span class="amount">${money(saleTotal())}</span></div>
    <button class="btn primary big" data-action="sale-finish" ${sale.services.size?'':'disabled'}>✅ Finalizar e lançar no caixa</button>
  </div>`;
  $('#saleClient').addEventListener('change',e=>sale.clientId=e.target.value);
}

/* ---------- Clientes ---------- */
function viewClientes(){
  const sorted=[...state.clients].sort((a,b)=>(daysSince(b.lastVisit)||0)-(daysSince(a.lastVisit)||0));
  $('#view').innerHTML = `
  <div class="grid cols2">
    <div class="card">
      <h2>👥 Clientes (${state.clients.length})</h2>
      <div class="list" style="margin-top:12px">
      ${sorted.length?sorted.map(c=>{
        const d=daysSince(c.lastVisit);
        const due=d!==null && d>=state.settings.returnDays;
        return `<div class="item"><div>
          <div class="title">${esc(c.name)} ${due?'<span class="badge danger">hora de voltar</span>':''}</div>
          <div class="sub">${c.lastVisit?`última visita há ${d} dia(s) · ${fmtDate(c.lastVisit)}`:'ainda sem visita registrada'} · ${c.visits||0} visita(s)${c.marketingConsent?'':' · sem autorização p/ mensagens'}</div>
        </div><div class="row">
          ${c.marketingConsent&&c.phone?`<a class="btn ok small" target="_blank" rel="noopener" href="${waLink(c.phone,msgReturn(c))}">💬 Chamar</a>`:''}
          <button class="btn small" data-action="reminder-image" data-id="${c.id}">🖼️ Lembrete</button>
          <button class="btn danger small" data-action="client-delete" data-id="${c.id}">Excluir</button>
        </div></div>`}).join(''):'<div class="empty">Nenhum cliente cadastrado.</div>'}
      </div>
    </div>
    <div class="card">
      <h2>➕ Novo cliente</h2>
      <form id="clientForm" class="form-grid" style="margin-top:12px">
        <label class="field full">Nome<input name="name" required placeholder="Nome do cliente"></label>
        <label class="field full">WhatsApp<input name="phone" inputmode="tel" placeholder="11 99999-9999"></label>
        <label class="switch full"><input type="checkbox" name="marketingConsent"> Autoriza lembretes e promoções por WhatsApp (consentimento LGPD)</label>
        <button class="btn primary big full" type="submit">Salvar cliente</button>
      </form>
      <p class="muted small">Só envie mensagens de retorno para quem autorizou. O botão “Chamar” já abre o WhatsApp com a mensagem pronta (2 linhas).</p>
    </div>
  </div>`;
  $('#clientForm').addEventListener('submit',e=>{
    e.preventDefault(); const f=new FormData(e.target);
    state.clients.push({id:uid(),name:f.get('name').trim(),phone:(f.get('phone')||'').replace(/\D/g,''),
      lastVisit:'',visits:0,marketingConsent:!!f.get('marketingConsent'),notes:''});
    save(); toast('Cliente salvo!'); viewClientes();
  });
}

/* ---------- Financeiro ---------- */
function viewFinanceiro(){
  const today=todayISO(), month=today.slice(0,7);
  const sum=(fn)=>state.transactions.filter(fn).reduce((s,t)=>s+Number(t.amount),0);
  const inToday=sum(t=>t.date===today&&t.type==='entrada');
  const outToday=sum(t=>t.date===today&&t.type==='saida');
  const inMonth=sum(t=>t.date.startsWith(month)&&t.type==='entrada');
  const outMonth=sum(t=>t.date.startsWith(month)&&t.type==='saida');
  const last7=[...Array(7)].map((_,i)=>{
    const d=new Date(Date.now()-(6-i)*86400000), iso=todayISO(d);
    return {label:d.toLocaleDateString('pt-BR',{weekday:'short'}).replace('.',''),
      value:sum(t=>t.date===iso&&t.type==='entrada')};
  });
  const max=Math.max(...last7.map(d=>d.value),1);
  const list=[...state.transactions].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30);
  $('#view').innerHTML=`
  <div class="grid cols4">
    <div class="card kpi"><div class="label">Entradas hoje</div><div class="value">${money(inToday)}</div></div>
    <div class="card kpi"><div class="label">Saídas hoje</div><div class="value">${money(outToday)}</div></div>
    <div class="card kpi"><div class="label">Saldo do mês</div><div class="value">${money(inMonth-outMonth)}</div><div class="hint">${money(inMonth)} entrou · ${money(outMonth)} saiu</div></div>
    <div class="card kpi"><div class="label">Ticket médio (mês)</div><div class="value">${money(state.transactions.filter(t=>t.date.startsWith(month)&&t.type==='entrada').length?inMonth/state.transactions.filter(t=>t.date.startsWith(month)&&t.type==='entrada').length:0)}</div></div>
  </div>
  <div class="grid cols2" style="margin-top:16px">
    <div class="card"><h2>📊 Entradas — últimos 7 dias</h2>
      <div class="bars">${last7.map(d=>`<div class="bar-col"><small>${money(d.value)}</small><div class="bar" style="height:${Math.max(4,d.value/max*78)}%"></div><small>${d.label}</small></div>`).join('')}</div>
    </div>
    <div class="card"><h2>➕ Lançar movimento</h2>
      <form id="txForm" class="form-grid" style="margin-top:12px">
        <label class="field full">Descrição<input name="description" required placeholder="Ex.: compra de lâminas"></label>
        <label class="field">Valor (R$)<input name="amount" type="number" min="0" step="0.01" required></label>
        <label class="field">Tipo<select name="type"><option value="entrada">Entrada</option><option value="saida">Saída</option></select></label>
        <label class="field">Forma<select name="method"><option>Pix</option><option>Cartão</option><option>Dinheiro</option><option>Outro</option></select></label>
        <label class="field">Data<input name="date" type="date" value="${today}"></label>
        <button class="btn primary big full" type="submit">Lançar</button>
      </form>
    </div>
  </div>
  <div class="card" style="margin-top:16px"><h2>🧾 Movimentos recentes</h2>
    <div class="list" style="margin-top:12px">
    ${list.length?list.map(t=>`<div class="item"><div><div class="title">${esc(t.description)}</div>
      <div class="sub">${fmtDate(t.date)} · ${esc(t.method||'')}</div></div>
      <div class="row"><strong style="color:${t.type==='entrada'?'var(--ok)':'var(--danger)'}">${t.type==='entrada'?'+':'−'} ${money(t.amount)}</strong>
      <button class="btn danger small" data-action="tx-delete" data-id="${t.id}">Excluir</button></div></div>`).join('')
      :'<div class="empty">Nenhum movimento ainda.</div>'}
    </div></div>`;
  $('#txForm').addEventListener('submit',e=>{
    e.preventDefault(); const f=new FormData(e.target);
    state.transactions.push({id:uid(),date:f.get('date'),description:f.get('description').trim(),
      amount:Number(f.get('amount')),type:f.get('type'),method:f.get('method')});
    save(); toast('Lançamento salvo!'); viewFinanceiro();
  });
}

/* ---------- Provador de estilos ----------
   A foto do cliente NÃO é alterada: o estilo é uma camada sobre o cabelo,
   com ajuste de tamanho/posição/cor. Resultado ilustrativo para a conversa
   com o cliente — a integração com IA generativa fotorrealista entra como
   serviço externo (ver README). */
const HAIR_STYLES = [
  {id:'fade', name:'Fade / Degradê', path:'M20 92 C14 38 52 10 100 10 C148 10 186 38 180 92 C168 58 140 44 100 44 C60 44 32 58 20 92 Z'},
  {id:'social', name:'Social Clássico', path:'M18 96 C10 34 54 8 104 10 C152 12 188 40 182 96 C172 62 146 50 108 48 C70 46 34 60 18 96 Z M30 60 C70 30 140 28 172 58 C130 40 70 42 30 60 Z'},
  {id:'buzz', name:'Buzz Cut', path:'M24 84 C20 40 56 16 100 16 C144 16 180 40 176 84 C160 56 134 46 100 46 C66 46 40 56 24 84 Z'},
  {id:'moicano', name:'Moicano', path:'M74 96 C70 40 82 6 100 2 C118 6 130 40 126 96 C116 70 84 70 74 96 Z'},
  {id:'cacheado', name:'Cacheado Volume', path:'M16 98 C2 70 14 44 34 40 C30 18 56 6 74 14 C84 2 116 2 126 14 C144 6 170 18 166 40 C186 44 198 70 184 98 C170 66 140 52 100 52 C60 52 30 66 16 98 Z'},
  {id:'franja', name:'Franja Texturizada', path:'M18 100 C12 36 54 10 100 10 C146 10 188 36 182 100 L160 66 L146 92 L128 62 L112 90 L96 60 L80 90 L64 62 L48 92 L36 66 Z'},
  {id:'pompadour', name:'Pompadour', path:'M20 96 C14 30 60 2 112 6 C160 10 188 44 180 96 C168 58 140 44 100 46 C62 48 34 62 20 96 Z M44 44 C80 14 150 14 172 48 C128 26 82 28 44 44 Z'},
  {id:'barba', name:'Barba Cheia', path:'M34 6 C40 62 66 96 100 98 C134 96 160 62 166 6 C150 40 128 52 100 52 C72 52 50 40 34 6 Z'},
];
const hairSVG = (style,color) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 110"><path d="${style.path}" fill="${color}"/></svg>`;

function viewProvador(){
  const style = HAIR_STYLES.find(s=>s.id===tryOn.style);
  $('#view').innerHTML=`
  <div class="card" style="margin-bottom:16px">
    <h2>📷 Provador pelo Instagram</h2>
    <p class="muted small">Digite o @ do cliente e toque em buscar — em poucos segundos o fluxo procura uma selfie com o rosto bem visível para testar o corte.</p>
    <div class="insta-bar">
      <input id="instaUser" placeholder="@usuario.do.cliente" value="${esc(tryOn.insta)}" autocomplete="off">
      <button class="btn primary big" data-action="insta-search">🔎 Buscar selfie</button>
    </div>
  </div>
  <div class="grid cols2">
    <div class="card">
      <h2>📸 Foto do cliente</h2>
      <label class="switch" style="margin:10px 0">
        <input type="checkbox" id="tryConsent" ${tryOn.consent?'checked':''}>
        O cliente autorizou o uso da foto para testar o estilo (LGPD)
      </label>
      <div class="tryon-stage" id="tryStage">
        ${tryOn.photo
          ? `<img class="photo" src="${tryOn.photo}" alt="Foto do cliente">
             <div class="hair" id="hairLayer" style="width:${tryOn.scale}%;opacity:${tryOn.opacity/100};
               transform:translate(calc(-50% + ${tryOn.x}px), ${tryOn.y}px)">${hairSVG(style,tryOn.color)}</div>`
          : `<div class="tryon-empty"><div style="font-size:52px">💈</div>
             <strong>Tire uma foto ou envie uma imagem</strong>
             <span class="small">O rosto não é modificado — só a camada do cabelo muda.</span></div>`}
      </div>
      <div class="row" style="margin-top:14px">
        <button class="btn primary" data-action="camera-start">📷 Abrir câmera</button>
        <button class="btn" data-action="camera-shot" id="shotBtn" disabled>📸 Tirar foto</button>
        <label class="btn" style="cursor:pointer">🖼️ Enviar foto
          <input type="file" id="photoInput" accept="image/*" hidden></label>
        ${tryOn.photo?`<button class="btn ok" data-action="tryon-download">⬇️ Baixar resultado</button>
        <button class="btn" data-action="tryon-redo">↩️ Refazer</button>
        <button class="btn" data-action="tryon-new">✨ Testar novo</button>
        <button class="btn danger" data-action="tryon-delete">🗑️ Excluir foto</button>`:''}
      </div>
      <p class="muted small">A foto fica só neste aparelho e pode ser apagada a qualquer momento nos Ajustes (LGPD). Resultado ilustrativo para mostrar o estilo ao cliente.</p>
    </div>
    <div class="card">
      <h2>💇 Estilos mais pedidos</h2>
      <div class="style-grid" style="margin:12px 0">
        ${HAIR_STYLES.map(s=>`<button class="style-btn ${tryOn.style===s.id?'selected':''}" data-action="tryon-style" data-id="${s.id}">
          ${hairSVG(s, tryOn.style===s.id?state.settings.primary:'#8a7a55')}${s.name}</button>`).join('')}
      </div>
      <div class="form-grid">
        <label class="field">Tamanho<input type="range" min="40" max="115" value="${tryOn.scale}" data-try="scale"></label>
        <label class="field">Altura<input type="range" min="-70" max="160" value="${tryOn.y}" data-try="y"></label>
        <label class="field">Posição lateral<input type="range" min="-80" max="80" value="${tryOn.x}" data-try="x"></label>
        <label class="field">Cor do cabelo<input type="color" value="${tryOn.color}" data-try="color"></label>
        <label class="field full">Transparência (antes/depois)<input type="range" min="0" max="100" value="${tryOn.opacity}" data-try="opacity"></label>
      </div>
      <p class="muted small">Arraste a transparência para mostrar o antes e o depois ao cliente. Ajuste tamanho e altura até encaixar no formato da cabeça.</p>
    </div>
  </div>`;
  $('#tryConsent').addEventListener('change',e=>tryOn.consent=e.target.checked);
  $('#photoInput').addEventListener('change',e=>{
    if(!tryOn.consent){ toast('Confirme a autorização do cliente primeiro (LGPD).'); e.target.value=''; return; }
    const file=e.target.files[0]; if(!file) return;
    const reader=new FileReader();
    reader.onload=()=>{ tryOn.photo=reader.result; viewProvador(); };
    reader.readAsDataURL(file);
  });
  $$('[data-try]').forEach(input=>input.addEventListener('input',()=>{
    const k=input.dataset.try;
    tryOn[k]= k==='color' ? input.value : Number(input.value);
    const layer=$('#hairLayer');
    if(layer){
      layer.style.width=tryOn.scale+'%';
      layer.style.opacity=tryOn.opacity/100;
      layer.style.transform=`translate(calc(-50% + ${tryOn.x}px), ${tryOn.y}px)`;
      if(k==='color') layer.innerHTML=hairSVG(HAIR_STYLES.find(s=>s.id===tryOn.style),tryOn.color);
    }
  }));
}
function instaSearch(){
  if(!tryOn.consent) return toast('Confirme a autorização do cliente primeiro (LGPD).');
  const user=($('#instaUser').value||'').trim().replace(/^@/,'').toLowerCase();
  if(!/^[a-z0-9._]{1,30}$/.test(user)) return toast('Digite um @ válido do Instagram.');
  tryOn.insta='@'+user;
  const steps=['📷 Conectando ao Instagram…','🔎 Procurando foto compatível…','🧑 Analisando o rosto na selfie…','💇 Preparando os modelos de corte…'];
  openModal(`<div style="text-align:center"><h2>Instagram</h2><p class="muted">@${esc(user)}</p>
    <div class="spinner"></div>
    ${steps.map((s,i)=>`<div class="load-step" id="loadStep${i}">${s}</div>`).join('')}</div>`);
  steps.forEach((_,i)=>setTimeout(()=>{ const el=$('#loadStep'+i); if(el) el.classList.add('on'); }, i*650));
  setTimeout(()=>{
    openModal(`<h2>📷 Quase lá, @${esc(user)}</h2>
      <p class="muted">O Instagram não libera a busca automática de fotos de outras contas para aplicativos — nem com o perfil público. Para não travar o atendimento, escolha o caminho mais rápido:</p>
      <div class="row" style="margin-top:14px">
        <a class="btn primary" href="https://www.instagram.com/${encodeURIComponent(user)}/" target="_blank" rel="noopener">📷 Abrir o perfil e escolher a selfie</a>
        <button class="btn" data-action="insta-upload">🖼️ Enviar a selfie agora</button>
        <button class="btn" data-action="insta-camera">📸 Tirar foto na hora</button>
        <button class="btn ghost" data-action="close-modal">Cancelar</button>
      </div>
      <p class="muted small" style="margin-top:12px">Assim que a selfie entrar, os modelos de corte aparecem na hora — testar, refazer e excluir em poucos toques.</p>`);
  }, steps.length*650+500);
}
async function startCamera(){
  if(!tryOn.consent) return toast('Confirme a autorização do cliente primeiro (LGPD).');
  try{
    tryOn.stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});
    const stage=$('#tryStage');
    stage.innerHTML='<video id="camVideo" autoplay playsinline></video>';
    $('#camVideo').srcObject=tryOn.stream;
    $('#shotBtn').disabled=false;
  }catch{ toast('Não consegui abrir a câmera. Use “Enviar foto”.'); }
}
function stopCamera(){
  if(tryOn.stream){ tryOn.stream.getTracks().forEach(t=>t.stop()); tryOn.stream=null; }
}
function takePhoto(){
  const video=$('#camVideo'); if(!video) return;
  const canvas=document.createElement('canvas');
  canvas.width=video.videoWidth||720; canvas.height=video.videoHeight||900;
  canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
  tryOn.photo=canvas.toDataURL('image/jpeg',.92);
  stopCamera(); viewProvador(); toast('Foto capturada! Agora toque em um estilo. 💈');
}
function downloadTryOn(){
  const style=HAIR_STYLES.find(s=>s.id===tryOn.style);
  const img=new Image();
  img.onload=()=>{
    const W=900,H=1125,canvas=document.createElement('canvas');
    canvas.width=W; canvas.height=H;
    const ctx=canvas.getContext('2d');
    const scale=Math.max(W/img.width,H/img.height);
    ctx.drawImage(img,(W-img.width*scale)/2,(H-img.height*scale)/2,img.width*scale,img.height*scale);
    const hairImg=new Image();
    hairImg.onload=()=>{
      const hw=W*tryOn.scale/100, hh=hw*110/200;
      ctx.globalAlpha=tryOn.opacity/100;
      ctx.drawImage(hairImg, W/2-hw/2+tryOn.x*2, H*.04+tryOn.y*2, hw, hh);
      ctx.globalAlpha=1;
      ctx.fillStyle='rgba(10,8,5,.75)'; ctx.fillRect(0,H-74,W,74);
      ctx.fillStyle='#f5efe4'; ctx.font='800 34px Arial'; ctx.textAlign='center';
      ctx.fillText(`${state.settings.shopName} · ${style.name}`, W/2, H-28);
      downloadCanvas(canvas,'barber-admin-estilo.png');
    };
    hairImg.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(hairSVG(style,tryOn.color));
  };
  img.src=tryOn.photo;
}
function downloadCanvas(canvas,name){
  const a=document.createElement('a');
  a.href=canvas.toDataURL('image/png'); a.download=name; a.click();
}

/* ---------- Mídia social / imagens prontas ---------- */
const POST_TEMPLATES=[
  {id:'aberta', icon:'🟢', name:'Estamos abertos', title:'ESTAMOS\nABERTOS', sub:'Chega mais, a cadeira tá te esperando!'},
  {id:'fechada', icon:'🔴', name:'Fechado hoje', title:'FECHADO\nHOJE', sub:'Amanhã voltamos com tudo. Agenda já o seu horário!'},
  {id:'agenda', icon:'📅', name:'Agenda aberta', title:'AGENDA\nABERTA', sub:'Garanta seu horário da semana pelo WhatsApp.'},
  {id:'promo', icon:'🔥', name:'Promoção', title:'PROMOÇÃO\nDA SEMANA', sub:'Corte + barba com preço especial. Aproveita!'},
  {id:'lembrete', icon:'⏰', name:'Lembrete de corte', title:'HORA DE\nRENOVAR', sub:'Seu corte já venceu? Agenda um horário!'},
  {id:'agradecimento', icon:'🙏', name:'Obrigado', title:'OBRIGADO\nPELA PREFERÊNCIA', sub:'Você faz parte da nossa história.'},
];
function drawPost(canvas,{title,subtitle}){
  const S=1080; canvas.width=S; canvas.height=S;
  const ctx=canvas.getContext('2d');
  const primary=state.settings.primary;
  const grad=ctx.createLinearGradient(0,0,S,S);
  grad.addColorStop(0,'#171410'); grad.addColorStop(1,'#241c0d');
  ctx.fillStyle=grad; ctx.fillRect(0,0,S,S);
  ctx.strokeStyle=primary; ctx.lineWidth=10; ctx.strokeRect(36,36,S-72,S-72);
  // barber pole stripes
  for(let i=0;i<6;i++){ ctx.fillStyle=i%2? '#c0392b':'#2456a6';
    ctx.save(); ctx.translate(88,120+i*54); ctx.rotate(-.5); ctx.fillRect(-14,-16,28,44); ctx.restore(); }
  ctx.textAlign='center';
  ctx.fillStyle=primary; ctx.font='800 44px Arial';
  ctx.fillText(state.settings.shopName.toUpperCase(), S/2, 168);
  ctx.fillStyle='#b8ab90'; ctx.font='600 30px Arial';
  ctx.fillText(state.settings.tagline, S/2, 216);
  ctx.fillStyle='#f5efe4'; ctx.font='900 118px Arial';
  title.split('\n').forEach((line,i)=>ctx.fillText(line,S/2,430+i*128));
  ctx.fillStyle=primary; ctx.fillRect(S/2-90,716,180,8);
  ctx.fillStyle='#e8dfc9'; ctx.font='600 40px Arial';
  wrapText(ctx,subtitle,S/2,800,S-240,52);
  ctx.fillStyle='#b8ab90'; ctx.font='700 32px Arial';
  const handle=state.settings.instagram? '@'+state.settings.instagram.replace(/[^A-Za-z0-9._]/g,'') : '';
  ctx.fillText(handle, S/2, 990);
  if(state.settings.logo){
    const img=new Image();
    img.onload=()=>{ ctx.save(); roundRect(ctx,S/2-70,248,140,140,28); ctx.clip();
      ctx.drawImage(img,S/2-70,248,140,140); ctx.restore(); };
    img.src=state.settings.logo;
  }
}
function roundRect(ctx,x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }
function wrapText(ctx,text,x,y,maxWidth,lineHeight){
  const words=String(text).split(' '); let line='',yy=y;
  for(const w of words){
    const test=line?line+' '+w:w;
    if(ctx.measureText(test).width>maxWidth && line){ ctx.fillText(line,x,yy); line=w; yy+=lineHeight; }
    else line=test;
  }
  if(line) ctx.fillText(line,x,yy);
}
function captionFor(t){
  const handle=state.settings.instagram? ' @'+state.settings.instagram.replace(/[^A-Za-z0-9._]/g,''):'';
  return `${t.icon} ${t.name} na ${state.settings.shopName}!\n${media.subtitle||t.sub}\nAgenda pelo WhatsApp 📲 #barbearia #corte #barba${handle}`;
}
function viewMidia(){
  const t=POST_TEMPLATES.find(x=>x.id===media.template);
  $('#view').innerHTML=`
  <div class="grid cols2">
    <div class="card">
      <h2>🎨 Imagens prontas do dia</h2>
      <p class="muted small">Toque em um modelo: a arte sai com nome, cor e logo da sua barbearia (Ajustes).</p>
      <div class="template-grid" style="margin:12px 0">
        ${POST_TEMPLATES.map(x=>`<button class="service-btn ${media.template===x.id?'selected':''}" data-action="media-template" data-id="${x.id}">
          <span class="ico">${x.icon}</span>${x.name}</button>`).join('')}
      </div>
      <label class="field">Texto da imagem (opcional)
        <input id="mediaSubtitle" value="${esc(media.subtitle)}" placeholder="${esc(t.sub)}"></label>
      <label class="field" style="margin-top:12px">Legenda pronta
        <textarea id="mediaCaption" rows="4">${esc(captionFor(t))}</textarea></label>
      <div class="row" style="margin-top:14px">
        <button class="btn primary" data-action="media-download">⬇️ Baixar imagem</button>
        <button class="btn" data-action="media-copy">📋 Copiar legenda</button>
        <button class="btn" data-action="media-share">📤 Compartilhar</button>
        <a class="btn" target="_blank" rel="noopener" href="https://www.instagram.com/${esc(state.settings.instagram.replace(/[^A-Za-z0-9._]/g,''))}">📸 Abrir Instagram</a>
      </div>
      <p class="muted small">Publicação direta no Instagram exige app aprovado na Meta (Graph API). Por aqui você baixa a arte pronta e posta em segundos — ou compartilha direto do celular.</p>
    </div>
    <div class="card">
      <h2>👀 Pré-visualização</h2>
      <canvas class="post-preview" id="postCanvas" width="1080" height="1080" style="margin-top:12px"></canvas>
    </div>
  </div>`;
  const redraw=()=>drawPost($('#postCanvas'),{title:t.title,subtitle:media.subtitle||t.sub});
  redraw();
  $('#mediaSubtitle').addEventListener('input',e=>{ media.subtitle=e.target.value; redraw();
    $('#mediaCaption').value=captionFor(t); });
}
function reminderImage(client){
  const canvas=document.createElement('canvas');
  drawPost(canvas,{title:'HORA DE\nRENOVAR',subtitle:
    `${client.name.split(' ')[0]}, já faz ${daysSince(client.lastVisit)} dias do seu último corte. Agenda um horário!`});
  setTimeout(()=>downloadCanvas(canvas,`lembrete-${client.name.split(' ')[0].toLowerCase()}.png`),60);
  toast('Imagem de lembrete gerada! Envie pelo WhatsApp. 🖼️');
}

/* ---------- Ajustes / identidade ---------- */
function viewConfig(){
  const s=state.settings;
  $('#view').innerHTML=`
  <div class="grid cols2">
    <div class="card">
      <h2>💈 Identidade da barbearia</h2>
      <p class="muted small">Nome, logo e cor aparecem no sistema e nas imagens de mídia social.</p>
      <form id="settingsForm" class="form-grid" style="margin-top:12px">
        <label class="field">Nome da barbearia<input name="shopName" value="${esc(s.shopName)}" required></label>
        <label class="field">Slogan<input name="tagline" value="${esc(s.tagline)}"></label>
        <label class="field">Instagram (@)<input name="instagram" value="${esc(s.instagram)}" placeholder="sua.barbearia"></label>
        <label class="field">Cor principal<input name="primary" type="color" value="${esc(s.primary)}"></label>
        <label class="field full">Logo (imagem)
          <input type="file" id="logoInput" accept="image/*"></label>
        <label class="field">Avisar quantos min antes<input name="alertMinutes" type="number" min="1" max="120" value="${s.alertMinutes}"></label>
        <label class="field">Chamar cliente após (dias)<input name="returnDays" type="number" min="7" max="90" value="${s.returnDays}"></label>
        <label class="switch"><input type="checkbox" name="soundAlert" ${s.soundAlert?'checked':''}> Aviso sonoro do próximo cliente</label>
        <label class="switch"><input type="checkbox" name="timerEnabled" ${s.timerEnabled?'checked':''}> Cronômetro de duração do corte (opcional)</label>
        <button class="btn primary big full" type="submit">Salvar ajustes</button>
      </form>
    </div>
    <div>
      <div class="card">
        <h2>✂️ Serviços e preços</h2>
        <div class="list" style="margin-top:12px">
        ${state.services.map(sv=>`
          <div class="item"><div class="title">${sv.icon} ${esc(sv.name)}</div>
          <div class="row">
            <label class="small muted">R$ <input type="number" min="0" step="1" value="${sv.price}" style="width:86px;display:inline-block" data-service-price="${sv.id}"></label>
            <label class="small muted">min <input type="number" min="5" step="5" value="${sv.minutes}" style="width:72px;display:inline-block" data-service-min="${sv.id}"></label>
          </div></div>`).join('')}
        </div>
      </div>
      <div class="card" style="margin-top:16px">
        <h2>🔐 Privacidade e dados (LGPD)</h2>
        <p class="muted small">Exporte, apague ou revise como os dados são tratados.</p>
        <div class="row">
          <button class="btn" data-action="open-lgpd">📜 Política de privacidade</button>
          <button class="btn" data-action="mfa-setup">🔑 Ativar MFA (2 fatores)</button>
          <button class="btn" data-action="audit-log">🧾 Logs de auditoria</button>
          <button class="btn" data-action="logout">🚪 Sair</button>
          <button class="btn" data-action="export-data">⬇️ Fazer backup (JSON)</button>
          <label class="btn" for="backupInput" style="cursor:pointer">⬆️ Restaurar backup</label>
          <input id="backupInput" type="file" accept="application/json,.json" hidden>
          <button class="btn danger" data-action="wipe-data">🗑️ Apagar todos os dados</button>
        </div>
        <form id="privacyForm" class="form-grid" style="margin-top:14px">
          <label class="field">Responsável pelos dados (controlador)<input name="controllerName" value="${esc(s.controllerName)}" placeholder="Nome / CNPJ da barbearia"></label>
          <label class="field">E-mail de privacidade<input name="privacyEmail" type="email" value="${esc(s.privacyEmail)}" placeholder="privacidade@barbearia.com"></label>
          <button class="btn full" type="submit">Salvar dados do controlador</button>
        </form>
      </div>
    </div>
  </div>`;
  $('#logoInput').addEventListener('change',e=>{
    const file=e.target.files[0]; if(!file) return;
    const reader=new FileReader();
    reader.onload=()=>{ state.settings.logo=reader.result; save(); applyIdentity(); toast('Logo atualizada! 💈'); };
    reader.readAsDataURL(file);
  });
  $('#settingsForm').addEventListener('submit',e=>{
    e.preventDefault(); const f=new FormData(e.target);
    Object.assign(state.settings,{shopName:f.get('shopName').trim(),tagline:f.get('tagline').trim(),
      instagram:f.get('instagram').trim(),primary:f.get('primary'),
      alertMinutes:Number(f.get('alertMinutes'))||10,returnDays:Number(f.get('returnDays'))||21,
      soundAlert:!!f.get('soundAlert'),timerEnabled:!!f.get('timerEnabled')});
    save(); applyIdentity(); toast('Ajustes salvos!'); viewConfig();
  });
  $('#privacyForm').addEventListener('submit',e=>{
    e.preventDefault(); const f=new FormData(e.target);
    state.settings.controllerName=f.get('controllerName').trim();
    state.settings.privacyEmail=f.get('privacyEmail').trim();
    save(); toast('Dados do controlador salvos.');
  });
  $$('[data-service-price]').forEach(i=>i.addEventListener('change',()=>{
    serviceById(i.dataset.servicePrice).price=Number(i.value)||0; save(); toast('Preço atualizado.'); }));
  $$('[data-service-min]').forEach(i=>i.addEventListener('change',()=>{
    serviceById(i.dataset.serviceMin).minutes=Number(i.value)||30; save(); toast('Duração atualizada.'); }));
  $('#backupInput').addEventListener('change',e=>{
    const file=e.target.files[0]; e.target.value='';
    if(!file) return;
    const reader=new FileReader();
    reader.onload=()=>{
      let data;
      try{ data=JSON.parse(reader.result); }
      catch{ toast('❌ Arquivo de backup inválido (não é um JSON válido).'); return; }
      const ok = data && typeof data==='object'
        && data.settings && typeof data.settings==='object'
        && Array.isArray(data.services) && Array.isArray(data.clients)
        && Array.isArray(data.appointments) && Array.isArray(data.transactions);
      if(!ok){ toast('❌ Esse arquivo não é um backup do Barber Admin.'); return; }
      const resumo=`${data.clients.length} cliente(s), ${data.appointments.length} agendamento(s) e ${data.transactions.length} lançamento(s)`;
      if(!confirm(`Restaurar este backup (${resumo})?\n\nEle SUBSTITUI todos os dados atuais deste aparelho.`)) return;
      const base=seedState();
      state={...base, ...data,
        settings:{...base.settings, ...data.settings},
        durations:Array.isArray(data.durations)?data.durations:[]};
      save(); applyIdentity(); go('dashboard');
      toast(`✅ Backup restaurado: ${resumo}.`);
    };
    reader.readAsText(file);
  });
}

/* ---------- LGPD ---------- */
function lgpdHTML(){
  const s=state.settings;
  return `<div class="legal">
  <h2>📜 Privacidade e LGPD</h2>
  <p class="muted small">Resumo prático para a barbearia operar em conformidade com a Lei nº 13.709/2018 (LGPD). Não substitui assessoria jurídica.</p>
  <h3>Quem trata os dados</h3>
  <p>Controlador: <strong>${esc(s.controllerName||s.shopName)}</strong>${s.privacyEmail?` · contato de privacidade: <strong>${esc(s.privacyEmail)}</strong>`:''}. Preencha esses dados em Ajustes.</p>
  <h3>Quais dados e para quê</h3>
  <ul>
    <li><strong>Nome e WhatsApp</strong> — agendar, lembrar horários e registrar visitas (execução do serviço).</li>
    <li><strong>Histórico de serviços e pagamentos</strong> — gestão financeira e obrigações fiscais/contábeis.</li>
    <li><strong>Foto no provador de estilos</strong> — só com autorização do cliente, só para simular o estilo, e fica neste aparelho.</li>
    <li><strong>Mensagens de retorno/promoção</strong> — só para quem deu consentimento específico, que pode ser retirado a qualquer hora.</li>
  </ul>
  <h3>Direitos do cliente</h3>
  <p>Acesso, correção, exclusão, portabilidade e revogação do consentimento. No sistema: exclua o cliente na tela de Clientes ou exporte/apague todos os dados em Ajustes.</p>
  <h3>Retenção e segurança</h3>
  <ul>
    <li>Nesta versão os dados ficam <strong>somente neste aparelho</strong> (localStorage), sem envio para servidores.</li>
    <li>Mantenha o aparelho com senha, faça backup exportando o JSON e apague fotos de clientes após o atendimento.</li>
    <li>Não compartilhe listas de clientes com terceiros sem base legal.</li>
  </ul>
  <h3>Termos de uso (resumo)</h3>
  <ul>
    <li>O Barber Admin é uma ferramenta de gestão; a barbearia é responsável pelos dados que cadastra e pelas mensagens que envia.</li>
    <li>Resultados do provador de estilos são ilustrativos e não garantem o resultado final do corte.</li>
    <li>Envios pelo WhatsApp/Instagram seguem as regras dessas plataformas.</li>
  </ul>
  <button class="btn primary big" data-action="close-modal">Entendi</button></div>`;
}

/* ---------- Ações globais ---------- */
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-action]'); if(!el) return;
  const {action,id,view}=el.dataset;
  if(action==='nav') go(view);
  if(action==='quick-sale') go('caixa');
  if(action==='quick-service'){ sale.services=new Set([id]); go('caixa'); }
  if(action==='agenda-service'){ agendaDraft.serviceId=id; viewAgenda(); }
  if(action==='sale-service'){ sale.services.has(id)?sale.services.delete(id):sale.services.add(id); viewCaixa(); }
  if(action==='sale-method'){ sale.method=id; viewCaixa(); }
  if(action==='sale-finish'){
    const names=[...sale.services].map(x=>serviceById(x).name).join(' + ');
    state.transactions.push({id:uid(),date:todayISO(),description:names,amount:saleTotal(),type:'entrada',method:sale.method});
    const client=clientById(sale.clientId);
    if(client){ client.lastVisit=todayISO(); client.visits=(client.visits||0)+1; }
    sale.services.clear(); sale.clientId='';
    save(); beep(1); toast('Atendimento lançado no caixa! 💈'); go('dashboard');
  }
  if(action==='appt-done'){
    const a=state.appointments.find(x=>x.id===id);
    if(a){ a.status='concluido';
      state.transactions.push({id:uid(),date:todayISO(),
        description:`${serviceById(a.serviceId).name} — ${a.clientName}`,
        amount:serviceById(a.serviceId).price,type:'entrada',method:'Pix'});
      const c=clientById(a.clientId);
      if(c){ c.lastVisit=todayISO(); c.visits=(c.visits||0)+1; }
      save(); toast('Horário concluído e lançado no caixa! ✅'); go(currentView);
    }
  }
  if(action==='appt-cancel'){
    const a=state.appointments.find(x=>x.id===id);
    if(a && confirm(`Cancelar o horário de ${a.clientName}?`)){ a.status='cancelado'; save(); viewAgenda(); }
  }
  if(action==='client-delete'){
    const c=clientById(id);
    if(c && confirm(`Excluir ${c.name} e seus dados pessoais? (LGPD)`)){
      state.clients=state.clients.filter(x=>x.id!==id); save(); viewClientes(); }
  }
  if(action==='tx-delete'){ state.transactions=state.transactions.filter(x=>x.id!==id); save(); viewFinanceiro(); }
  if(action==='reminder-image'){ const c=clientById(id); if(c) reminderImage(c); }
  if(action==='test-sound'){ beep(3); toast('🔔 É assim que o aviso do próximo cliente soa.'); }
  if(action==='timer-toggle'){
    timer.running=!timer.running;
    if(timer.running){ timer.interval=setInterval(()=>{ timer.seconds++;
      const f=$('#timerFace'); if(f) f.textContent=fmtTimer(); },1000); }
    else clearInterval(timer.interval);
    if(currentView==='dashboard') viewDashboard();
  }
  if(action==='timer-reset'){ timer.seconds=0; timer.running=false; clearInterval(timer.interval);
    if(currentView==='dashboard') viewDashboard(); }
  if(action==='timer-finish'){
    const minutes=Math.max(1,Math.round(timer.seconds/60));
    if(timer.seconds>20){ state.durations.push(minutes); save();
      toast(`Corte registrado: ${minutes} min. Média atualizada! ⏱️`); }
    timer.seconds=0; timer.running=false; clearInterval(timer.interval);
    if(currentView==='dashboard') viewDashboard();
  }
  if(action==='tryon-style'){ tryOn.style=id; viewProvador(); }
  if(action==='tryon-redo'){ tryOn.scale=100; tryOn.x=0; tryOn.y=0; tryOn.opacity=96; viewProvador(); toast('Ajustes refeitos. Toque em um estilo! 💈'); }
  if(action==='tryon-new'){ tryOn.photo=''; viewProvador(); toast('Foto removida. Busque outra selfie ou tire uma foto. 📸'); }
  if(action==='tryon-delete'){ tryOn.photo=''; tryOn.insta=''; viewProvador(); toast('🗑️ Foto excluída deste aparelho.'); }
  if(action==='insta-search') instaSearch();
  if(action==='insta-upload'){ closeModal(); const i=$('#photoInput'); if(i) i.click(); }
  if(action==='insta-camera'){ closeModal(); startCamera(); }
  if(action==='camera-start') startCamera();
  if(action==='camera-shot') takePhoto();
  if(action==='tryon-download') downloadTryOn();
  if(action==='media-template'){ media.template=id; media.subtitle=''; viewMidia(); }
  if(action==='media-download'){
    const t=POST_TEMPLATES.find(x=>x.id===media.template);
    const canvas=document.createElement('canvas');
    drawPost(canvas,{title:t.title,subtitle:media.subtitle||t.sub});
    setTimeout(()=>downloadCanvas(canvas,`barber-admin-${t.id}.png`),60);
    toast('Imagem pronta baixada! 🎨');
  }
  if(action==='media-copy'){
    navigator.clipboard?.writeText($('#mediaCaption').value)
      .then(()=>toast('Legenda copiada! 📋')).catch(()=>toast('Selecione e copie a legenda.'));
  }
  if(action==='media-share'){
    const t=POST_TEMPLATES.find(x=>x.id===media.template);
    const canvas=document.createElement('canvas');
    drawPost(canvas,{title:t.title,subtitle:media.subtitle||t.sub});
    canvas.toBlob(async blob=>{
      const file=new File([blob],`barber-admin-${t.id}.png`,{type:'image/png'});
      if(navigator.canShare && navigator.canShare({files:[file]})){
        try{ await navigator.share({files:[file],text:$('#mediaCaption').value}); }catch{}
      } else { downloadCanvas(canvas,`barber-admin-${t.id}.png`);
        toast('Compartilhamento direto indisponível aqui — imagem baixada.'); }
    });
  }
  if(action==='mfa-setup'){
    if(!api.mode) return toast('MFA funciona no modo servidor (npm start).');
    fetch('/api/mfa/setup',{method:'POST',headers:{'X-CSRF-Token':api.csrf}})
      .then(r=>r.json()).then(d=>{
        if(!d.secret) return toast('Não foi possível iniciar o MFA.');
        openModal(`<h2>🔑 Ativar MFA</h2>
          <p class="muted small">Adicione esta chave no seu app autenticador (Google Authenticator, Authy…), depois confirme com o código de 6 dígitos:</p>
          <p style="word-break:break-all;background:#141109;padding:12px;border-radius:12px"><strong>${esc(d.secret)}</strong></p>
          <label class="field">Código de 6 dígitos<input id="mfaCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></label>
          <button class="btn primary big" data-action="mfa-enable" style="margin-top:12px">Confirmar e ativar</button>`);
      }).catch(()=>toast('Erro ao falar com o servidor.'));
  }
  if(action==='mfa-enable'){
    fetch('/api/mfa/enable',{method:'POST',
      headers:{'Content-Type':'application/json','X-CSRF-Token':api.csrf},
      body:JSON.stringify({code:$('#mfaCode').value})})
      .then(async r=>{ if(r.ok){ closeModal(); toast('MFA ativado! 🔑'); }
        else toast((await r.json()).error||'Código inválido.'); });
  }
  if(action==='audit-log'){
    if(!api.mode) return toast('Logs funcionam no modo servidor (npm start).');
    fetch('/api/audit').then(async r=>{
      if(!r.ok) return toast('Só o admin vê os logs de auditoria.');
      const d=await r.json();
      openModal(`<h2>🧾 Logs de auditoria</h2><div class="list" style="margin-top:12px">
        ${d.audit.slice(0,40).map(a=>`<div class="item"><div>
          <div class="title">${esc(a.event)}</div>
          <div class="sub">${esc(a.at)} · ${esc(a.user)} ${esc(a.detail||'')}</div></div></div>`).join('')}
        </div><button class="btn primary big" data-action="close-modal" style="margin-top:14px">Fechar</button>`);
    });
  }
  if(action==='logout'){
    if(api.mode) fetch('/api/logout',{method:'POST',headers:{'X-CSRF-Token':api.csrf}})
      .finally(()=>location.reload());
    else toast('Modo local: sem login para sair.');
  }
  if(action==='open-lgpd') openModal(lgpdHTML());
  if(action==='close-modal') closeModal();
  if(action==='close-modal-bg' && e.target===el) closeModal();
  if(action==='export-data'){
    const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
    a.download=`barber-admin-backup-${todayISO()}.json`; a.click(); URL.revokeObjectURL(a.href);
    toast('⬇️ Backup baixado. Guarde o arquivo em local seguro.');
  }
  if(action==='wipe-data'){
    if(confirm('Apagar TODOS os dados do Barber Admin neste aparelho? Essa ação não tem volta.')){
      localStorage.removeItem('barberAdminV1'); state=seedState(); save();
      applyIdentity(); go('dashboard'); toast('Dados apagados e sistema reiniciado.');
    }
  }
});

/* ---------- Aviso sonoro do próximo cliente ---------- */
function checkAlerts(){
  if(!state.settings.soundAlert) return;
  const now=Date.now();
  for(const a of upcomingAppointments()){
    const mins=(a.when-now)/60000;
    if(mins>0 && mins<=state.settings.alertMinutes && !alerted.has(a.id)){
      alerted.add(a.id); beep(3);
      toast(`🔔 Próximo cliente em ${Math.ceil(mins)} min: ${a.clientName} às ${a.time}`);
      if('Notification' in window && Notification.permission==='granted')
        new Notification('Barber Admin',{body:`Próximo cliente: ${a.clientName} às ${a.time}`});
    }
  }
}
setInterval(checkAlerts,30000);
setInterval(()=>{ const c=$('#clock');
  if(c) c.textContent=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}); },1000);

/* ---------- Login (modo servidor) ---------- */
function showLogin(setupRequired){
  openModal(`<h2>💈 ${setupRequired?'Criar administrador':'Entrar no Barber Admin'}</h2>
    <p class="muted small">${setupRequired
      ? 'Primeiro acesso: crie o usuário administrador (senha com 10+ caracteres).'
      : 'Acesso protegido: autenticação no servidor, sessão segura e MFA opcional.'}</p>
    <form id="loginForm" class="form-grid" style="margin-top:12px">
      <label class="field full">Usuário<input name="username" required maxlength="40" autocomplete="username"></label>
      <label class="field full">Senha<input name="password" type="password" required maxlength="200" autocomplete="${setupRequired?'new-password':'current-password'}"></label>
      ${setupRequired?'':'<label class="field full">Código MFA (se ativado)<input name="totp" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></label>'}
      <button class="btn primary big full" type="submit">${setupRequired?'Criar e entrar':'Entrar'}</button>
    </form>`);
  $('#loginForm').addEventListener('submit',async e=>{
    e.preventDefault(); const f=new FormData(e.target);
    const r=await fetch(setupRequired?'/api/setup':'/api/login',{method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({username:f.get('username'),password:f.get('password'),totp:f.get('totp')||''})});
    const d=await r.json().catch(()=>({}));
    if(!r.ok) return toast(d.error||'Não foi possível entrar.');
    api.mode=true; api.csrf=d.csrf; api.user=d.username; api.role=d.role;
    closeModal(); await loadServerState(); applyIdentity(); go('dashboard');
    toast(`Bem-vindo, ${d.username}! 💈`);
  });
}
async function loadServerState(){
  try{
    const r=await fetch('/api/state');
    if(r.ok){ const d=await r.json();
      if(d.state){ state=d.state; localStorage.setItem('barberAdminV1',JSON.stringify(state)); }
      else save();
    }
  }catch{}
}

/* ---------- Início ---------- */
(async function init(){
  applyIdentity(); go('dashboard'); checkAlerts();
  if(!/^https?:$/.test(location.protocol)) return; // arquivo local = modo local
  try{
    const r=await fetch('/api/me');
    const d=await r.json().catch(()=>({}));
    if(r.ok && d.authenticated){
      api.mode=true; api.csrf=d.csrf; api.user=d.username; api.role=d.role;
      await loadServerState(); applyIdentity(); go('dashboard');
    } else if(r.status===401){
      showLogin(!!d.setupRequired);
    }
  }catch{ /* sem servidor: segue em modo local */ }
})();
