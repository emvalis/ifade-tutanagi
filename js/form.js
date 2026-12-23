const TC_FIELD_MAP = {
  f_tcKimlikNo: 'f_tcKimlikNoStatus',
  f_malikTc: 'f_malikTcStatus'
};
Object.keys(TC_FIELD_MAP).forEach(id => {
  $(id).addEventListener('input', () => {
    const c = $(id).value.replace(/\D/g,'');
    if(c !== $(id).value) $(id).value = c;
  });
});

const MANUAL_DATE_PLACEHOLDER = `..... / ..... / ${new Date().getFullYear()}`;
const MANUAL_TIME_PLACEHOLDER = '..... : .....';

$('f_manualIfadeZaman').addEventListener('change', () => {
  const manual = $('f_manualIfadeZaman').checked;
  $('f_ifadeZamanAutoWrap').style.display = manual ? 'none' : '';
  $('f_ifadeZamanManualNote').style.display = manual ? '' : 'none';
  renderPreview();
});

/* ---------------- Default dates ---------------- */
$('f_basvuruTarihi').value = todayISO();
$('f_ifadeTarihi').value = todayISO();



/* ---------------- Sync toggles ---------------- */

$('f_syncMalikMahalle').addEventListener('change', () => {
  updateMalikSyncAvailability();
  renderPreview();
});

/* ---------------- Parcel chip management ---------------- */
/* ---------------- Parcel chip management (mahalle destekli) ---------------- */
const W = [{vals:{}, parcels:[]}, {vals:{}, parcels:[]}];   // 1. ve 2. tanık
let curW = 0;
let sahitParcels = W[0].parcels;                            // aktif tanığın parselleri
const WFIELDS = ['f_adSoyad','f_tcKimlikNo','f_kimlikSeriNo','f_adres','f_telefon'];
function stashW(){ WFIELDS.forEach(id => { W[curW].vals[id] = $(id).value; }); }
function loadW(){
  WFIELDS.forEach(id => { $(id).value = W[curW].vals[id] || ''; });
  sahitParcels = W[curW].parcels;
  refreshSahitList();
  applyTcValidationStyle($('f_tcKimlikNo'), $('f_tcKimlikNoStatus'));
}
function switchW(n){ if(n === curW) return; pdfMessage('tanik','',''); stashW(); curW = n; loadW(); renderPreview(); }
document.querySelectorAll('.wtab').forEach(b => b.addEventListener('click', () => switchW(+b.dataset.w)));
const malikParcels = [];   // {mahalle, ada, parsel}

function renderChipList(containerEl, arr, onRemove){
  if(arr.length === 0){
    containerEl.innerHTML = '<span class="chip-empty">Henüz parsel eklenmedi</span>';
    return;
  }
  containerEl.innerHTML = arr.map((p, idx) => {
    const label = p.ada ? `${escapeHtml(p.ada)}/${escapeHtml(p.parsel)}` : `${escapeHtml(p.parsel)} parsel`;
    return `<span class="chip">${escapeHtml(p.mahalle)}: ${label}<button type="button" data-idx="${idx}">×</button></span>`;
  }).join('');
  containerEl.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
      onRemove(parseInt(btn.dataset.idx, 10));
    });
  });
}

function refreshSahitList(){
  renderChipList($('f_sahitParcelList'), sahitParcels, (idx) => {
    sahitParcels.splice(idx,1);
    refreshSahitList();
    updateMalikSyncAvailability();
    renderPreview();
  });
}
function refreshMalikList(){
  renderChipList($('f_malikParcelList'), malikParcels, (idx) => { malikParcels.splice(idx,1); refreshMalikList(); renderPreview(); });
}

$('f_sahitParcelAdd').addEventListener('click', () => {
  const mahalle = cleanMahalle($('f_sahitMahalle').value);
  const ada = $('f_sahitAda').value.trim();
  const parsel = $('f_sahitParsel').value.trim();
  if(!mahalle || !parsel){ flashErr([...(!mahalle?['f_sahitMahalle']:[]), ...(!parsel?['f_sahitParsel']:[])]); return; }
  if(sahitParcels.some(p => trKey(p.mahalle)===trKey(mahalle) && p.ada===ada && p.parsel===parsel)) { flashErr(['f_sahitParsel']); toast('Bu parsel zaten eklenmiş.'); return; }
  sahitParcels.push({mahalle, ada, parsel});
  $('f_sahitAda').value = '';
  $('f_sahitParsel').value = '';
  $('f_sahitMahalle').focus();
  refreshSahitList();
  updateMalikSyncAvailability();
  renderPreview();
});
$('f_malikParcelAdd').addEventListener('click', () => {
  const mahalle = cleanMahalle($('f_malikMahalle').value);
  const ada = $('f_malikAda').value.trim();
  const parsel = $('f_malikParsel').value.trim();
  if(!mahalle || !parsel){ flashErr([...(!mahalle?['f_malikMahalle']:[]), ...(!parsel?['f_malikParsel']:[])]); return; }
  if(malikParcels.some(p => trKey(p.mahalle)===trKey(mahalle) && p.ada===ada && p.parsel===parsel)) { flashErr(['f_malikParsel']); toast('Bu parsel zaten eklenmiş.'); return; }
  malikParcels.push({mahalle, ada, parsel});
  $('f_malikAda').value = '';
  $('f_malikParsel').value = '';
  if(!$('f_syncMalikMahalle').checked) $('f_malikMahalle').focus();
  refreshMalikList();
  renderPreview();
});
['f_sahitMahalle','f_sahitAda','f_sahitParsel'].forEach(id => {
  $(id).addEventListener('keydown', (e) => { if(e.key === 'Enter'){ e.preventDefault(); $('f_sahitParcelAdd').click(); } });
});
['f_malikMahalle','f_malikAda','f_malikParsel'].forEach(id => {
  $(id).addEventListener('keydown', (e) => { if(e.key === 'Enter'){ e.preventDefault(); $('f_malikParcelAdd').click(); } });
});

/* ---------------- Tanık tek mahalle mi kontrolü + Malik senkron checkbox yönetimi ---------------- */
const trKey = (t) => (t||'').toLocaleLowerCase('tr').trim();
function cleanMahalle(m){ const t=(m||'').trim().replace(/\s+/g,' '); const x=t.toLocaleLowerCase('tr').match(/ (mahallesi|mahalle|mah\.?)$/); return x ? t.slice(0,-x[0].length) : t; }
function flashErr(ids){
  ids.forEach(id => { const e = $(id); e.classList.add('err'); setTimeout(()=>e.classList.remove('err'),1400); });
  if(ids.length) $(ids[0]).focus();
}
function getSahitDistinctMahalleler(){
  const seen = new Map();
  W.forEach(w => w.parcels.forEach(p => { const k = trKey(p.mahalle); if(!seen.has(k)) seen.set(k, p.mahalle); }));
  return [...seen.values()];
}

function updateMalikSyncAvailability(){
  const distinct = getSahitDistinctMahalleler();
  const checkbox = $('f_syncMalikMahalle');
  const hint = $('f_syncMalikMahalleHint');
  const input = $('f_malikMahalle');

  if(distinct.length >= 2){
    // Önceden senkron ise otomatik doldurulan değeri temizle; kullanıcının yazdığına dokunma
    if(checkbox.checked || input.hasAttribute('readonly')) input.value = '';
    checkbox.checked = false;
    checkbox.disabled = true;
    hint.style.display = '';
    input.removeAttribute('readonly');
    input.style.opacity = '1';
  } else {
    checkbox.disabled = false;
    hint.style.display = 'none';
    applyMalikMahalleSync();
  }
}

function applyMalikMahalleSync(){
  const checkbox = $('f_syncMalikMahalle');
  const input = $('f_malikMahalle');
  const distinct = getSahitDistinctMahalleler();

  if(checkbox.checked && !checkbox.disabled && distinct.length === 1){
    input.value = distinct[0];
    input.setAttribute('readonly', 'readonly');
    input.style.opacity = '0.75';
  } else {
    const wasLocked = input.hasAttribute('readonly');
    input.removeAttribute('readonly');
    input.style.opacity = '1';
    if(wasLocked) input.value = '';
  }
}






/* ---------------- Toggle cards (radio / checkbox groups) ---------------- */
const selections = { kullanim: null, durum: null, ek: new Set() };

const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3"><path d="M5 12l5 5L20 7"/></svg>';
const CARD_DEFS = {
  durum: [
    ['vefat_mirasci','Vefat Etti','Mirasçıları kullanmaya devam ediyor'],
    ['vefat_bos','Vefat Etti','Taşınmaz boş kaldı, kullanılmıyor'],
    ['hayatta_kendisi','Hayatta','Taşınmazı bizzat kendisi kullanıyor'],
    ['hayatta_baskasi','Hayatta','İzniyle başkası kullanıyor'],
    ['hayatta_aile','Hayatta','Aile bireyleri kullanıyor'],
    ['hayatta_bos','Hayatta','Taşınmaz şu an boş'],
    ['none','Belirtilmesin','Bu cümleler eklenmez']
  ],
  kullanim: [
    ['tarla','Tarla / Arazi','Tarımsal amaçla ekip biçiyor'],
    ['ev','Ev / Mesken','İkamet ediyor, hanesi burada'],
    ['ikisi','Ev + Tarla','Hem oturuyor hem tarım yapıyor'],
    ['bahce','Bahçe / Meyvelik','Bahçe ve meyve ağaçlarını işliyor'],
    ['hayvancilik','Hayvancılık','Ahır / mera olarak kullanıyor'],
    ['isyeri','İşyeri / Ticari','Ticari faaliyet yürütüyor'],
    ['bos','Boş Arazi','Kullanmadan muhafaza ediyor'],
    ['none','Belirtilmesin','Kullanım cümlesi eklenmez']
  ],
  ek: [
    ['long_acquaintance','Uzun Yıllardır Tanıma','Maliki uzun süredir tanırım'],
    ['hemsehri','Aynı Bölgede Yaşıyorum','Bölge sakini olarak biliyorum'],
    ['akrabalik_yok','Akrabalık / Çıkar Yok','Malikle akrabalığım yok'],
    ['neighbor','Komşu Parsel','Taşınmaz, parselime komşu'],
    ['sinir','Sınırları Biliyorum','Arazide gösterebilirim'],
    ['zilyetlik','Kesintisiz Kullanım','Çekişmesiz, aralıksız zilyetlik'],
    ['no_other_claim','Başka İddia Sahibi Yok','Başka hak iddia eden yok'],
    ['devir_yok','Devir / Satış Yok','Başkasına satılmadı, devredilmedi'],
    ['no_dispute','İhtilaf Yok','Taraflar arasında anlaşmazlık yok']
  ]
};
[['durum','f_durumGrid'],['kullanim','f_kullanimGrid'],['ek','f_ekGrid']].forEach(([g,id]) => {
  $(id).innerHTML = CARD_DEFS[g].map(([v,t,d]) =>
    `<div tabindex="0" role="${g==='ek'?'checkbox':'radio'}" aria-checked="false" class="toggle-card${g==='ek'?'':' radio-style'}" data-group="${g}" data-value="${v}"><span class="mark">${CHECK_SVG}</span><span><span class="card-title">${t}</span>${d}</span></div>`).join('');
});

function wireToggleGroup(groupName, multi){
  document.querySelectorAll(`.toggle-card[data-group="${groupName}"]`).forEach(card => {
    card.addEventListener('keydown', e => { if(e.key===' '||e.key==='Enter'){ e.preventDefault(); card.click(); } });
    card.addEventListener('click', () => {
      const val = card.dataset.value;
      if(multi){
        if(selections.ek.has(val)) selections.ek.delete(val); else selections.ek.add(val);
        card.classList.toggle('selected');
      } else {
        const was = card.classList.contains('selected');
        document.querySelectorAll(`.toggle-card[data-group="${groupName}"]`).forEach(c => c.classList.remove('selected'));
        if(was){ selections[groupName] = null; }
        else { card.classList.add('selected'); selections[groupName] = val; }
      }
      syncAria();
      renderPreview();
    });
  });
}
wireToggleGroup('kullanim', false);
wireToggleGroup('durum', false);
wireToggleGroup('ek', true);

function syncAria(){ document.querySelectorAll('.toggle-card').forEach(c => c.setAttribute('aria-checked', String(c.classList.contains('selected')))); }
