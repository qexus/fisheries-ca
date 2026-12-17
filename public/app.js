(() => {
  'use strict';
  const requestedLanguage = new URLSearchParams(location.search).get('lang') || document.documentElement.lang;
  const language = ['fr','uk'].includes(requestedLanguage) ? requestedLanguage : 'ru';
  const messages = window.QX_APP_I18N?.[language];
  function T(source, values = {}) {
    const translated = messages && Object.hasOwn(messages, source) ? messages[source] : source;
    return typeof translated === 'string'
      ? translated.replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(values, key) ? values[key] : match)
      : translated;
  }
  const SEED = window.CANADA_FISHERIES_SEED || {companies:[],jobs:[],lessons:[],glossary:[],sources:[]};
  const KEY='qexus-fisheries-canada-v1';
  const provinceNames={QC:'Квебек',NB:'Нью-Брансуик',NS:'Новая Шотландия',NL:'Ньюфаундленд и Лабрадор',PE:'Остров Принца Эдуарда',BC:'Британская Колумбия',ON:'Онтарио',AB:'Альберта',MB:'Манитоба',SK:'Саскачеван',YT:'Юкон',NT:'СЗТ',NU:'Нунавут'};
  const $=s=>document.querySelector(s);
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const h=(...args)=>esc(T(...args));
  const url=x=>{try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password?esc(u.href):'#'}catch{return '#'}};
  const fmt=x=>Number.isFinite(Number(x))?Number(x).toLocaleString(language==='fr'?'fr-CA':language==='uk'?'uk-UA':'ru-RU'):String(x);
  const money=x=>Number(x||0).toLocaleString(language==='fr'?'fr-CA':language==='uk'?'uk-UA':'en-CA',{style:'currency',currency:'CAD',maximumFractionDigits:2});
  const dataFromStorage=()=>{try{const val=JSON.parse(localStorage.getItem(KEY)||'{}');return typeof val==='object'&&val!==null?val:{}}catch{return {}}};
  const local=dataFromStorage();
  const state={view:'dashboard',search:'',province:'ALL',category:'ALL',lesson:null,local:{completed:local.completed||[],notes:local.notes||{},favorites:local.favorites||[],imported:local.imported||[]},registry:{status:'loading',companies:[],aquaculture:[],warnings:[]},salary:{rate:20,hours:40,weeks:48},companyLimit:60};
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state.local))}catch{toast(T('Браузер не разрешает сохранять данные'))}};
  const allCompanies=()=>{const map=new Map();[...(SEED.companies||[]),...state.registry.companies,...state.registry.aquaculture,...state.local.imported].forEach(c=>{const k=c.registration?('reg:'+c.registration+':'+(c.province||'')+':'+(c.name||'').toLowerCase()):c.id;map.set(k,c)});return [...map.values()]};
  const showLink=(link,label=T('Источник ↗'))=>`<a href="${url(link)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
  const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),3200)};
  const navNames={dashboard:'Обзор',companies:'Компании',jobs:'Вакансии',aquaculture:'Аквакультура',course:'Учебник',glossary:'Словарь',documents:'Документы',salary:'Калькулятор',sources:'Источники'};

  // The twelve-lesson Academy uses separate localStorage keys from the legacy UI.
  // Keep these keys in browser-only JSON backups; never upload user notes.
  function exportAcademyData(){
    const snapshot={};
    try{
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);
        if(key && ["qexus-academy-Canada-","qx-expanded-canada-"].some(prefix=>key.startsWith(prefix))){
          const value=localStorage.getItem(key);
          if(typeof value==='string'&&value.length<=500000)snapshot[key]=value;
        }
      }
    }catch{}
    return snapshot;
  }
  function restoreAcademyData(snapshot){
    if(!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot))return;
    try{
      for(const [key,value] of Object.entries(snapshot).slice(0,30)){
        if(!["qexus-academy-Canada-","qx-expanded-canada-"].some(prefix=>key.startsWith(prefix))||typeof value!=='string'||value.length>500000)continue;
        const parsed=JSON.parse(value);
        if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))localStorage.setItem(key,value);
      }
    }catch{}
  }

  function go(view){state.view=view;state.search='';state.province='ALL';state.category='ALL';state.lesson=null;state.companyLimit=60;render();window.scrollTo({top:0,behavior:'smooth'});$('#sidebar').classList.remove('open');$('#menuToggle')?.setAttribute('aria-expanded','false')}
  const heading=(k,title,sub)=>`<div class="eyebrow">${esc(k)}</div><h1>${esc(title)}</h1><p class="lead">${esc(sub)}</p>`;
  const stat=(n,label,go)=>go?`<button type="button" class="stat stat-link" ${go}><strong>${esc(fmt(n))}</strong><small>${esc(label)}</small><span class="stat-go" aria-hidden="true">→</span></button>`:`<div class="stat"><strong>${esc(fmt(n))}</strong><small>${esc(label)}</small></div>`;
  function provinces(records){return [...new Set(records.map(x=>x.province).filter(Boolean))].sort()}
  function dropdown(options,id,selected,def){return `<select id="${id}" aria-label="${h('Провинция')}"><option value="ALL">${esc(def)}</option>${options.map(x=>`<option value="${esc(x)}" ${x===selected?'selected':''}>${h(provinceNames[x]||x)}</option>`).join('')}</select>`}
  function matchesSearch(value) {
    const normalize = input => String(input).normalize('NFKD').replace(/\p{Mark}/gu, '').toLowerCase();
    const query = normalize(state.search);
    return normalize(value).includes(query) || normalize(T(value)).includes(query);
  }
  function registryWarning(warning) {
    if (language === 'ru') return warning;
    if (/^CFIA CSV не обработан/.test(warning)) return T('CFIA CSV не обработан; пробуем HTML.');
    const unavailable = /^(CFIA|BC shellfish|BC marine finfish|BC landbased) unavailable:/.exec(warning);
    if (unavailable) return T('Источник {source} недоступен.', {source:T(unavailable[1])});
    if (/^CFIA download failed:/.test(warning)) return T('Источник {source}: сохранены предыдущие записи.', {source:T('CFIA')});
    const previous = /^(BC shellfish|BC marine finfish|BC landbased) download failed: keeping (\d+) prior records/.exec(warning);
    if (previous) return T('Для источника {source} сохранены предыдущие записи ({count}).', {source:T(previous[1]), count:fmt(previous[2])});
    return messages && Object.hasOwn(messages, warning) ? T(warning) : T('В журнале сборки есть предупреждение.');
  }
  const fileError=(error,fallback)=>error instanceof FileInputError?error.message:T(fallback);
  class FileInputError extends Error {}
  function notice(text,kind='info'){return `<div class="notice ${kind}">${text}</div>`}
  let summary, loading = false, ready = false, requestedSummary = false;
  function updateRegistryView() {
    if (document.querySelector('#main .qa-wrap,#main .qj-wrap,#main .qd-wrap,#main .qp-wrap')) return;
    if (!document.querySelector('#main .hero, #main #searchBox, #main #csvFile')) return;
    const input = document.activeElement;
    const selection = input?.id === 'searchBox' && [input.selectionStart, input.selectionEnd];
    render();
    if (selection) {
      const next = $('#searchBox');
      next?.focus({preventScroll:true});
      next?.setSelectionRange(...selection);
    }
  }
  async function loadSummary() {
    requestedSummary = true;
    try {
      const response = await fetch('./generated/summary.json', {cache:'no-cache'});
      if (!response.ok) throw Error('No summary');
      const data = await response.json();
      if (!data.provinces || !Number.isInteger(data.total)) throw Error('Invalid summary');
      if (ready) return;
      summary = data;
      if (state.view === 'dashboard') updateRegistryView();
    } catch {
      if (state.view === 'dashboard') registry();
    }
  }
  function dashboard(){
    const info = ready || state.local.imported.length ? null : summary;
    const companies=allCompanies(), aqu=state.registry.aquaculture||[], jobs=SEED.jobs||[], completed=(()=>{try{return Object.values(JSON.parse(localStorage.getItem('qexus-academy-Canada-lessons')||'{}')).filter(Boolean)}catch{return []}})();
    const recent=(info || state.registry).generated_at?.slice(0,10)||T('не запускалось');
    const ageDays=(info || state.registry).generated_at?(Date.now()-Date.parse((info || state.registry).generated_at))/86400000:null;
    const isOld=Number.isFinite(ageDays)&&ageDays>10;
    const status=isOld?T('Последняя публикация реестра старше 10 дней — проверь дату'):(info || state.registry).status==='fresh'?T('Данные обновлены автоматически'):((info || state.registry).status==='partial'?T('Государственные реестры загружены частично'):(info || state.registry).status==='stale'?T('Предыдущее обновление сохранилось, текущая выгрузка не удалась'):(info || state.registry).status==='loading'?T('Загружаем дополнительный реестр…'):T('Автообновление недоступно: показан стартовый список'));
    const pcounts=Object.entries(info?.provinces ?? companies.reduce((a,c)=>(a[c.province]=(a[c.province]||0)+1,a),{})).sort((a,b)=>b[1]-a[1]).slice(0,8);
    return `<section class="hero"><div class="eyebrow">${h('CANADIAN FISHERIES INTELLIGENCE')}</div><h1>${h("Рыбная отрасль Канады")} <span style="color:var(--accent)">🇨🇦</span></h1><p class="lead">${h('Предприятия, рыбопереработка, аквакультура, исторические объявления Job Bank и бесплатное обучение. Вакансии нужно перепроверять перед откликом.')}</p><div class="meta"><span class="pill green">● ${h("Публичные реестры")}</span><span class="pill">🇨🇦 CA · ${h("13 территорий и провинций")}</span></div></section>
    <div class="stats">${stat(info?.total ?? companies.length,T('записей предприятий и объектов'),'data-go="companies"')}${stat(jobs.length,T('объявлений · снимок 16.11.2026'),'data-go="jobs"')}${stat(info?.aquaculture ?? aqu.length,T('объектов аквакультуры BC'),'data-go="aquaculture"')}${stat(completed.length+'/12',T('уроков завершено'),'data-qa-view="curriculum"')}</div>
    ${notice(h('{status} · последняя сборка: {date}. По источникам: CFIA — {companies} записей, DFO BC — {aquaculture} объектов, отдельные справочные и локальные записи — {other}. Некоторые записи могут пересекаться. Реестр предприятий ≠ список вакансий. Работа и иммиграционный статус проверяются отдельно.', {
      status, date:recent, companies:fmt(info?.companies ?? state.registry.companies.length), aquaculture:fmt(info?.aquaculture ?? aqu.length), other:fmt(SEED.companies.length+state.local.imported.length)
    }))}
    <div class="layout2"><section class="panel province-panel"><h2>${h('Поиск по провинциям')}</h2><div class="province-map">${pcounts.map(([p,count])=>`<button class="quick-province" data-p="${esc(p)}"><b>${esc(p)}</b>${fmt(count)} <span>${h('зарегистрированных объектов')}</span></button>`).join('')}</div><p class="tiny muted">${h('Показывается количество известных объектов, а не число свободных рабочих мест.')}</p></section>
    <section class="panel"><h2>${h('Что стоит искать сначала')}</h2><button type="button" class="listrow listrow-link" data-qx-view="matrix"><div class="title">${h('01 · Техник и оператор оборудования')}</div><small>${h('Maintenance, конвейеры, помпы, RAS, контроль производства — используй существующий промышленный опыт.')}</small><span class="stat-go" aria-hidden="true">→</span></button><button type="button" class="listrow listrow-link" data-qx-view="matrix"><div class="title">${h('02 · Рыбопереработка')}</div><small>${h('Чаще встречаются начальные позиции с обучением на месте; могут быть сезонными.')}</small><span class="stat-go" aria-hidden="true">→</span></button><button type="button" class="listrow listrow-link" data-qx-view="matrix"><div class="title">${h('03 · Рыболовные суда')}</div><small>${h('Нужны отдельные проверки требований Transport Canada и судовладельца.')}</small><span class="stat-go" aria-hidden="true">→</span></button><button class="button primary" data-go="jobs">${h('Посмотреть вакансии →')}</button></section></div>
    <div class="layout2"><section class="panel"><h2>${h('Новые для анализа объявления')}</h2>${jobs.filter(x=>x.posted>='2026-11-06').slice(0,5).map(j=>{const href=url(j.link);const inner=`<div class="title">${h(j.title)}</div><small>${esc(j.company)} · ${esc(j.province)} · ${h("{wage}/ч · № {number}", {wage:money(j.wage_cad), number:j.job_number})}</small>`;return href&&href!=='#'?`<a class="listrow listrow-link" href="${href}" target="_blank" rel="noopener noreferrer">${inner}<span class="stat-go" aria-hidden="true">↗</span></a>`:`<div class="listrow">${inner}</div>`}).join('')}<button class="button" data-go="jobs">${h('Все объявления →')}</button></section><section class="panel"><h2>${h('Подготовка')}</h2><p>${h('Производство, безопасность, технические обязанности, права на работу, зарплата и интервью — 12 объединённых уроков с заданиями.')}</p><div class="progress-track"><div class="progress-fill" style="width:${Math.round(completed.length*100/12)}%"></div></div><p class="muted">${h("Пройдено {count} из 12 уроков. Прогресс хранится на этом устройстве.", {count:fmt(completed.length)})}</p><button class="button primary" data-qa-view="curriculum">${h('Открыть обучение →')}</button></section></div>`;
  }
  function companyBlock(c){const star=state.local.favorites.includes(c.id);const isLocal=c.category==='Локальный импорт CSV'||String(c.id||'').startsWith('manual-');const origin=isLocal?T('Локальный импорт'):(c.imported?T('Государственный реестр'):T('Исходная справочная запись'));return `<article class="company-card"><div class="company-head"><h3 data-no-translate>${esc(c.name)}</h3><span class="pill ${isLocal?'amber':'green'}">${esc(origin)}</span></div><div class="meta"><span class="tag">${esc(c.city||T('Регион не указан'))}${c.province?', '+esc(c.province):''}</span><span class="tag">${h(c.category||"Реестр")}</span>${c.registration?`<span class="tag">ID: ${esc(c.registration)}</span>`:''}</div><div class="company-desc">${h(c.notes||"Лицензированная или зарегистрированная организация; наличие вакансий неизвестно.")}</div><div class="company-links">${showLink(c.source,T('Госреестр ↗'))}<button class="button favorite" data-id="${esc(c.id)}">${h(star?'★ В избранном':'☆ Сохранить локально')}</button></div></article>`}
  function companiesView(aquacultureOnly=false){const all=aquacultureOnly?state.registry.aquaculture:allCompanies();const filtered=all.filter(c=>state.province==='ALL'||c.province===state.province).filter(c=>!state.search||Object.values(c).some(matchesSearch));const list=filtered.slice(0,state.companyLimit);return `${heading(T('КАТАЛОГ'),aquacultureOnly?T('Аквакультура Британской Колумбии'):T('Предприятия и фабрики'),aquacultureOnly?T('Лицензированные площадки из реестров DFO. Наличие вакансий не следует из лицензии.'):T('Публичные записи CFIA и DFO; отбирай компании по провинции и затем проверяй сайты и вакансии.'))}${aquacultureOnly&&state.registry.aquaculture.length===0?notice(h('Список BC пока пуст. Попытка автоматической загрузки предусмотрена, но без доступной выгрузки данные не выдумываются. Проверь официальный источник ниже.'),'info'):''}<div class="filters"><input id="searchBox" type="search" aria-label="${h('Поиск предприятий')}" placeholder="${h('Поиск: компания, город, реестр…')}" value="${esc(state.search)}">${dropdown(provinces(all),'provinceFilter',state.province,T('Все провинции'))}</div><div class="results-top"><span>${h("Найдено {count} из {total} · показано {shown}", {count:fmt(filtered.length), total:fmt(all.length), shown:fmt(list.length)})}</span><span>${h('Источники — государственные')}</span></div>${list.length?list.map(companyBlock).join(''):`<div class="panel">${h('Записей по фильтру нет.')}</div>`}${filtered.length>list.length?`<p class="results-top"><button type="button" class="button" id="loadMoreCompanies">${h('Показать ещё 60 ↓')}</button></p>`:''}${aquacultureOnly?`<p>${showLink('https://open.canada.ca/data/dataset/522d1b67-30d8-4a34-9b62-5da99b1035e6',T('Официальный список DFO BC ↗'))}</p>`:''}`}
  function jobsView(){const jobs=(SEED.jobs||[]).filter(j=>(state.province==='ALL'||j.province===state.province)&&(state.category==='ALL'||j.category===state.category)).filter(j=>!state.search||Object.values(j).some(matchesSearch));return `${heading(T('JOB BANK'), T('Архив Job Bank — проверяй актуальность'),T('Снимок официальной выдачи на 16 ноября 2026 года. Это не поток вакансий в реальном времени: перед откликом найди номер объявления на Job Bank.'))}${notice(h('Зарплаты из объявлений указаны до налогов. Отображение вакансии здесь не означает, что она ещё активна или подходит по всем условиям.'),'')}<div class="filters"><input id="searchBox" type="search" aria-label="${h('Поиск объявлений')}" placeholder="${h('Должность, фирма, номер…')}" value="${esc(state.search)}">${dropdown(provinces(SEED.jobs||[]),'provinceFilter',state.province,T('Все провинции'))}<select id="categoryFilter" aria-label="${h('Направление')}"><option value="ALL">${h('Все направления')}</option><option value="Техническая" ${state.category==='Техническая'?'selected':''}>${h('Технические')}</option><option value="Производство" ${state.category==='Производство'?'selected':''}>${h('Производство')}</option></select></div><div class="results-top"><span>${h("Найдено: {count}", {count:fmt(jobs.length)})}</span><a href="${url('https://www.jobbank.gc.ca/jobsearch/jobsearch?fn21=95107&sort=D')}" target="_blank" rel="noopener">${h('Все свежие NOC 95107 ↗')}</a></div>${jobs.length?jobs.map(j=>`<article class="company-card"><p class="tiny muted"><strong>${h('Архивный снимок 16.11.2026 · статус вакансии неизвестен')}</strong></p><div class="company-head"><h3>${h(j.title)}</h3><span class="salary-value">${money(j.wage_cad)}<span class="tiny muted">${h(' / ч')}</span></span></div><div class="meta"><span class="tag" data-no-translate>${esc(j.company)}</span><span class="tag">${esc(j.city)}, ${esc(j.province)}</span><span class="tag">${h("Опубликовано: {date}", {date:j.posted})}</span></div><div class="company-desc">${h("Job Bank №")} <b>${esc(j.job_number)}</b> · ${h(j.notes)}</div><div class="company-links">${showLink(j.link,T('Проверить номер на Job Bank ↗'))}<button class="button" data-copy="${esc(j.job_number)}">${h("Скопировать № {number}", {number:j.job_number})}</button></div></article>`).join(''):`<div class="panel">${h('Не нашлось объявлений по фильтрам.')}</div>`}`}
  function courseView(){const completed=state.local.completed||[];if(state.lesson){const l=SEED.lessons.find(x=>x.id===state.lesson);if(!l)return '';return `<button class="back" id="lessonBack">${h('← Все уроки')}</button>${heading(T('УРОК {id}', {id:l.id}),T(l.title),T('Теория → упражнение → контроль понимания'))}<div class="panel"><h2>${h('Теория')}</h2><p>${h(l.theory)}</p><h3>${h('Практическое задание')}</h3><p>${h(l.task)}</p><label for="lessonNote">${h('Твои заметки (сохраняются только в браузере)')}</label><textarea id="lessonNote" class="field" rows="5">${esc(state.local.notes[l.id]||'')}</textarea><div style="margin-top:12px"><button class="button" id="saveLessonNote">${h('Сохранить заметку')}</button></div></div><div class="panel"><h2>${h('Проверка')}</h2><p><strong>${h(l.question)}</strong></p>${l.answers.map((a,i)=>`<button class="quiz-answer" data-answer="${i}">${h(a)}</button>`).join('')}<p id="quizResult" aria-live="polite"></p></div><div class="panel"><button id="completeLesson" class="button primary">${h(completed.includes(l.id)?'✓ Урок завершён':'Отметить урок пройденным')}</button></div>`}
  return `${heading(T('LEARNING HUB'),T('Учебник по рыбной отрасли Канады'),T('10 вводных уроков по работе на фабриках, судах и в аквакультуре. Не заменяет обязательные сертификаты и обучение на рабочем месте.'))}<div class="panel"><strong>${h("Прогресс: {count} / 10", {count:fmt(completed.length)})}</strong><div class="progress-track"><div class="progress-fill" style="width:${completed.length*10}%"></div></div><p class="tiny muted">${h('Сохраняется на текущем устройстве. Можно экспортировать резервную копию в разделе «Источники».')}</p></div>${SEED.lessons.map(l=>`<div class="lesson-card"><div class="lesson-id">${esc(l.id)}</div><div><h3>${h(l.title)}</h3><div class="muted tiny">${h(completed.includes(l.id)?'✓ Пройден':'Теория • практическое задание • вопрос')}</div></div><button class="button lesson-open" data-id="${esc(l.id)}">${h('Открыть →')}</button></div>`).join('')}`}
  function glossaryView(){const arr=SEED.glossary.filter(t=>!state.search||matchesSearch(t.en)||matchesSearch(t.ru));return `${heading(T('LANGUAGE'),T('Словарь рыболовной отрасли'),T('Английские термины с переводом на русский. Для Квебека потребуется также отрабатывать французские названия должностей.'))}<div class="filters"><input id="searchBox" type="search" aria-label="${h('Поиск термина…')}" placeholder="${h('Поиск термина…')}" value="${esc(state.search)}"></div><div class="panel">${arr.map(t=>`<div class="term"><b lang="en" data-no-translate>${esc(t.en)}</b><span>${h(t.ru)}</span></div>`).join('')||h('Нет совпадений.')}</div>`}
  function documentsView(){return `${heading(T('DOCUMENTS'),T('Документы и право на работу'),T('Разделяем работу на фабрике и трудоустройство на рыболовном судне: правила могут отличаться.'))}
  <div class="layout2"><div class="panel"><h2>${h('Для работы на предприятии')}</h2><ol class="steps"><li>${h("Проверь срок и ограничения именно своего {permit} и наличие действующего SIN.", {permit:T("open work permit")})}</li><li>${h('Подготовь резюме на английском; для Квебека — французскую версию, если вакансия этого требует.')}</li><li>${h('Проверь, нужна ли санитарная подготовка, PPE, WHMIS или обучение для конкретной позиции.')}</li><li>${h('Сверь условия: сезонность, транспорт, размещение, overtime, охрана труда.')}</li><li>${h('После получения оффера проверь работодателя и условия договора.')}</li></ol><p>${showLink('https://www.canada.ca/en/immigration-refugees-citizenship/services/work-canada/open-work-permit.html',T('Официальные условия IRCC ↗'))}</p></div><div class="panel"><h2>${h('Для рыболовного судна')}</h2><ol class="steps"><li>${h('Определи тип, размер и район плавания судна.')}</li><li>${h('Уточни требования Transport Canada к сертификатам, Marine Emergency Duties (MED), медицинским документам и роли на борту.')}</li><li>${h('Спроси о графике, доле от улова или фиксированной оплате, безопасности и страховке.')}</li><li>${h('Не покупай учебный сертификат без подтверждения, что его принимает конкретный работодатель и регулятор.')}</li></ol><p>${showLink('https://tc.canada.ca/en/marine-transportation/marine-safety/small-fishing-vessel-safety',T('Transport Canada: safety ↗'))}</p></div></div>
  ${notice(h('Для украинцев в Канаде действуют отдельные правила продления разрешений. Уточняй актуальную дату и подходящий критерий на сайте IRCC; не размещай персональные документы на GitHub.'),'info')}<div class="panel"><h2>${h('NOC для поиска')}</h2><div class="listrow"><strong>95107</strong> — ${h("Labourers in fish and seafood processing")}</div><div class="listrow"><strong>94142</strong> — ${h("Fish and seafood plant workers")}</div><div class="listrow">${h('Maintenance / machinery / aquaculture technician — определяется фактическими обязанностями, а не одним названием должности.')}</div></div>`}
  function salaryView(){const c=state.salary;const week=c.rate*c.hours;return `${heading(T('CALCULATOR'),T('Калькулятор зарплаты CAD'),T('Сравнение валового заработка до налогов, страховых удержаний, расходов на жильё и проезд.'))}
  <div class="panel"><div class="calc-row"><div><label for="hourlyRate">${h('CAD / час')}</label><input class="field" id="hourlyRate" type="number" min="0" max="400" step="0.25" value="${c.rate}"></div><div><label for="hoursPerWeek">${h('Часов / неделя')}</label><input class="field" id="hoursPerWeek" type="number" min="0" max="168" step="1" value="${c.hours}"></div><div><label for="weeksPerYear">${h('Рабочих недель / год')}</label><input class="field" id="weeksPerYear" type="number" min="0" max="52" step="1" value="${c.weeks}"></div></div></div><div class="stats" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="stat"><small>${h('За неделю')}</small><strong class="calc-out" id="weekPay">${money(week)}</strong></div><div class="stat"><small>${h('За месяц, среднее за 12 мес')}</small><strong class="calc-out" id="monthPay">${money(week*c.weeks/12)}</strong></div><div class="stat"><small>${h('За год')}</small><strong class="calc-out" id="yearPay">${money(week*c.weeks)}</strong></div></div>${notice(h('Это только валовая математическая оценка. Провинциальные правила overtime, сезонные простои и удержания здесь не рассчитаны.'),'info')}<div class="panel"><p>${h("Для справки: медианная почасовая ставка NOC 95107 по Job Bank — {wage} (данные обновлены {date}). Это не юридический минимум и не обещание работодателя.", {wage:money(SEED.wage_example.median_cad), date:SEED.wage_example.wage_last_updated})}</p>${showLink(SEED.wage_example.source,T('Источник Job Bank ↗'))}</div>`}
  function sourcesView(){return `${heading(T('OPEN DATA'),T('Источники и импорт'),T('Публичные канадские данные и перенос личных отметок. Не импортируй сюда паспорт, SIN и медицинские документы.'))}
  ${notice(`${h("Автоматическая сборка: {status}; время: {date}. Источники выгрузки: {sources}.", {status:T(state.registry.status), date:state.registry.generated_at||T("нет"), sources:Object.keys(state.registry.sources||{}).map(T).join(", ")||T("недоступны")})} ${esc((state.registry.warnings||[]).slice(0,3).map(registryWarning).join(" "))}`)}
  <div class="layout2"><section class="panel"><h2>${h('Официальные источники')}</h2>${(SEED.sources||[]).map(s=>`<div class="source-card"><span class="pill">${h(s.type)}</span><div style="margin-top:7px">${showLink(s.url,T(s.title)+' ↗')}</div><p>${h(s.detail)}</p></div>`).join('')}</section><section><div class="panel"><h2>${h('Импорт CSV на это устройство')}</h2><p>${h('Можно добавить выгрузку CFIA (6 колонок) или DFO (известные поля владельца/сайта). Импорт не отправляет файл на сервер. Данные сохраняются локально.')}</p><label for="csvFile">${h('CSV-файл (UTF-8)')}</label><input type="file" accept=".csv,text/csv" id="csvFile" class="field"><div style="margin-top:12px"><button class="button primary" id="importCSV">${h('Добавить записи')}</button></div></div><div class="panel"><h2>${h('Резервная копия')}</h2><p>${h('Избранное, заметки, пройденные уроки, вручную импортированные компании. JSON останется только на твоём устройстве.')}</p><button class="button" id="exportNotes">${h('Экспорт JSON ↓')}</button><label for="restoreFile">${h('Восстановить JSON')}</label><input type="file" accept="application/json,.json" class="field" id="restoreFile"><div style="margin-top:12px"><button class="button" id="restoreNotes">${h('Восстановить')}</button></div></div></section></div>`}
  function render(){const nav=state.view;
    if (['companies','aquaculture','sources'].includes(nav) || (nav === 'dashboard' && state.local.imported.length)) registry();
    else if (nav === 'dashboard' && !ready && !requestedSummary && (!new URLSearchParams(location.search).get('view') || document.readyState !== 'loading')) loadSummary();
    $('#viewName').textContent=T(navNames[nav]||nav);document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===nav));const views={dashboard,companies:()=>companiesView(false),jobs:jobsView,aquaculture:()=>companiesView(true),course:courseView,glossary:glossaryView,documents:documentsView,salary:salaryView,sources:sourcesView};$('#main').innerHTML=(views[nav]||dashboard)();bind()}
  function bind(){document.querySelectorAll('[data-go]').forEach(e=>e.addEventListener('click',()=>go(e.dataset.go)));document.querySelectorAll('.quick-province').forEach(e=>e.addEventListener('click',()=>{go('companies');state.province=e.dataset.p;render()}));$('#loadMoreCompanies')?.addEventListener('click',()=>{state.companyLimit+=60;render()});const search=$('#searchBox');if(search)search.addEventListener('input',e=>{state.search=e.target.value;state.companyLimit=60;const pos=e.target.selectionStart;render();const x=$('#searchBox');x?.focus();x?.setSelectionRange(pos,pos)});const prov=$('#provinceFilter');if(prov)prov.addEventListener('change',e=>{state.province=e.target.value;state.companyLimit=60;render()});const cat=$('#categoryFilter');if(cat)cat.addEventListener('change',e=>{state.category=e.target.value;render()});
    document.querySelectorAll('.favorite').forEach(e=>e.addEventListener('click',()=>{const id=e.dataset.id;state.local.favorites=state.local.favorites.includes(id)?state.local.favorites.filter(x=>x!==id):[...state.local.favorites,id];save();render()}));
    document.querySelectorAll('.lesson-open').forEach(e=>e.addEventListener('click',()=>{state.lesson=e.dataset.id;render()}));
    $('#lessonBack')?.addEventListener('click',()=>{state.lesson=null;render()});
    $('#saveLessonNote')?.addEventListener('click',()=>{state.local.notes[state.lesson]=$('#lessonNote').value.slice(0,20000);save();toast(T('Заметка сохранена на устройстве'))});
    document.querySelectorAll('.quiz-answer').forEach(e=>e.addEventListener('click',()=>{const lesson=SEED.lessons.find(l=>l.id===state.lesson);const yes=Number(e.dataset.answer)===lesson.correct;document.querySelectorAll('.quiz-answer').forEach(x=>x.classList.remove('right','wrong'));e.classList.add(yes?'right':'wrong');$('#quizResult').textContent=yes?T('Верно!'):T('Проверь теорию и попробуй снова.')}));
    $('#completeLesson')?.addEventListener('click',()=>{state.local.notes[state.lesson]=$('#lessonNote')?.value?.slice(0,20000)||'';if(!state.local.completed.includes(state.lesson))state.local.completed.push(state.lesson);save();state.lesson=null;render();toast(T('Урок отмечен пройденным'))});
    ['hourlyRate','hoursPerWeek','weeksPerYear'].forEach((id,i)=>$('#'+id)?.addEventListener('input',()=>{const inputs=['hourlyRate','hoursPerWeek','weeksPerYear'].map(x=>Math.max(0,Number($('#'+x).value)||0));const [rate,hours,weeks]=inputs;state.salary={rate,hours,weeks};$('#weekPay').textContent=money(rate*hours);$('#monthPay').textContent=money(rate*hours*weeks/12);$('#yearPay').textContent=money(rate*hours*weeks)}));
    document.querySelectorAll('[data-copy]').forEach(e=>e.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(e.dataset.copy);toast(T('Номер скопирован'))}catch{toast(T('Не удалось скопировать номер'))}}));
    $('#exportNotes')?.addEventListener('click',()=>{const json=JSON.stringify({app:'qexus-fisheries-canada',version:1,saved_at:new Date().toISOString(),data:state.local,academy:exportAcademyData(),journey:window.qxCandidateJourney?.exportState?.(),desk:window.qxCandidateDesk?.exportState?.(),practice:window.qxPracticum?.exportState?.()},null,2);download(new Blob([json],{type:'application/json'}),'qexus-canada-backup.json')});
    $('#restoreNotes')?.addEventListener('click',async()=>{const file=$('#restoreFile').files?.[0];if(!file)return toast(T('Выбери JSON-файл'));try{if(file.size>3e6)throw new FileInputError(T('слишком большой файл'));const val=JSON.parse(await file.text());if(val?.app!=='qexus-fisheries-canada'||!val.data)throw new FileInputError(T('неправильный формат'));try{window.qxValidateBackup(val,'canada')}catch{throw new FileInputError(T('неправильный формат'))}const d=val.data;state.local={completed:Array.isArray(d.completed)?d.completed.filter(x=>typeof x==='string').slice(0,10):[],notes:d.notes&&typeof d.notes==='object'?d.notes:{},favorites:Array.isArray(d.favorites)?d.favorites.slice(0,2000):[],imported:Array.isArray(d.imported)?d.imported.slice(0,10000):[]};save();restoreAcademyData(val.academy);if(val.journey!==undefined)window.qxCandidateJourney.restoreState(val.journey);if(val.desk!==undefined)window.qxCandidateDesk.restoreState(val.desk);if(val.practice!==undefined)window.qxPracticum.restoreState(val.practice);toast(T('Восстановлено, включая прогресс Академии'));render()}catch(e){toast(T('Ошибка: {reason}', {reason:fileError(e, 'Не удалось прочитать резервную копию')}))}});
    $('#importCSV')?.addEventListener('click',async()=>{const file=$('#csvFile').files?.[0];if(!file)return toast(T('Выбери CSV-файл'));try{if(file.size>6e6)throw new FileInputError(T('файл больше 6 МБ'));const text=await file.text();const rows=parseCSV(text);if(!rows.length)throw new FileInputError(T('CSV пустой'));const found=rows.slice(0,10000).map((r,i)=>rowToCompany(r,i)).filter(Boolean);if(!found.length)throw new FileInputError(T('Не найдены поля компании/сайта и провинции'));const map=new Map(state.local.imported.map(x=>[x.id,x]));for(const x of found)map.set(x.id,x);state.local.imported=[...map.values()].slice(0,10000);save();toast(T('Импортировано {count} записей', {count:fmt(found.length)}));go('companies')}catch(e){toast(T('Ошибка импорта: {reason}', {reason:fileError(e, 'Не удалось прочитать CSV')}))}});
  }
  const norm=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'');
  function parseCSV(source){const line=source.slice(0,4000).split(/\r?\n/).find(x=>x.trim())||'';const counts=[',',';','\t'].map(del=>[del,line.split(del).length]);const delimiter=counts.sort((a,b)=>b[1]-a[1])[0][0];let rows=[],row=[],cell='',quote=false;for(let i=0;i<source.length;i++){const c=source[i];if(c==='"'){if(quote&&source[i+1]==='"'){cell+='"';i++}else quote=!quote}else if(!quote&&c===delimiter){row.push(cell);cell=''}else if(!quote&&(c==='\n'||c==='\r')){if(c==='\r'&&source[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell=''}else cell+=c}row.push(cell);if(row.some(x=>x.trim()))rows.push(row);const headers=rows.shift()?.map(norm)||[];return rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,(r[i]||'').trim()])))}
  function rowToCompany(r,i){const take=(...k)=>k.map(norm).map(k=>r[k]).find(Boolean)||'';const name=take('name','nom','legal name','licence holder','licensee','company','site name','facility name','establishment name');const province=take('province','prov','provincial');const city=take('city','ville','municipality','town','community');const reference=take('ref #','reference number','reference','ref','license number','licence number','registration');if(!name||(!province&&!city))return null;const id='manual-'+norm(name).slice(0,28)+'-'+norm(city).slice(0,18)+'-'+i;return {id,name:name.slice(0,180),province:province.slice(0,25),city:city.slice(0,90),registration:reference.slice(0,60),category:'Локальный импорт CSV',source:'https://apps.inspection.canada.ca/webapps/FishList/?lang=en',imported:true,notes:'Добавлено пользователем локально; источник файла необходимо проверить.'}}
  function download(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
  async function registry(){
    if (ready || loading) return;
    loading = true;
    try{
      const r=await fetch('./generated/registry.json',{cache:'no-cache'});
      if(!r.ok)throw Error('HTTP '+r.status);
      const data=await r.json();
      if(!Array.isArray(data.companies)||!Array.isArray(data.aquaculture))throw Error('Invalid registry schema');
      if(data.companies.length+data.aquaculture.length===0)throw Error('Опубликованная база пока пуста');
      state.registry={status:data.status||'unknown',generated_at:data.generated_at,
        companies:data.companies,aquaculture:data.aquaculture,
        warnings:Array.isArray(data.warnings)?data.warnings:[],sources:data.sources||{}};
      ready = true;
    }catch(e){
      state.registry={...state.registry,status:'unavailable',warnings:['Не удалось загрузить опубликованную базу.']};
    } finally {
      loading = false;
      updateRegistryView();
    }
  }

  document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>go(b.dataset.view)));
  $('#menuToggle').addEventListener('click',()=>{const open=$('#sidebar').classList.toggle('open');$('#menuToggle').setAttribute('aria-expanded',String(open))});
  document.addEventListener('click',e=>{if(window.innerWidth<=740&&!e.target.closest('.sidebar')&&!e.target.closest('#menuToggle')){$('#sidebar').classList.remove('open');$('#menuToggle').setAttribute('aria-expanded','false')}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#sidebar').classList.contains('open')){$('#sidebar').classList.remove('open');$('#menuToggle').setAttribute('aria-expanded','false');$('#menuToggle').focus()}});
  document.addEventListener('DOMContentLoaded', () => {
    if (!ready && !loading && !requestedSummary && state.view === 'dashboard' && document.querySelector('#main .hero')) loadSummary();
  }, {once:true});
  window.qexusNavigate=go;
  render();
})();
