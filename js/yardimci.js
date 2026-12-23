
/* ---------------------------------------------------------
   Tanık İfade Tutanağı Oluşturucu
   - Canlı önizleme (A4 boyutunda)
   - Tık tabanlı "hikaye oluşturucu" ile beyan metni üretimi
   - JSZip ile base64 gömülü .docx şablonunun placeholder'larını
     doldurup indirme
   - Koyu / açık tema
--------------------------------------------------------- */

const $ = (id) => document.getElementById(id);



const STORAGE_KEY = 'tanikIfadeFormData_v2';
const TEXT_FIELD_IDS = [
  'f_basvuruNo','f_basvuruTarihi','f_ifadeAlinanYer','f_ifadeTarihi','f_ifadeSaati',
  'f_alan1Adi','f_alan1Unvani','f_alan2Adi','f_alan2Unvani',
  'f_malikMahalle','f_malikAd','f_malikTc','f_malikOlum','f_ekCumle'
];
const CHECK_FIELD_IDS = ['f_syncMalikMahalle','f_manualIfadeZaman'];

/* ---------------- Preview auto-scale (keeps exact A4 proportions) ---------------- */
function fitPreviewScale(){
  const wrap = $('f_previewScale'), pages = $('f_pages');
  if(!wrap || !pages) return;
  pages.style.transform = 'none'; pages.style.marginBottom = '0';
  const scale = Math.min(1, wrap.clientWidth / pages.offsetWidth);
  pages.style.transform = `scale(${scale})`;
  pages.style.marginBottom = (-(pages.offsetHeight * (1 - scale))) + 'px';
}
window.addEventListener('resize', fitPreviewScale);

function todayISO(){
  const d = new Date();
  const pad = (n)=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
}
function isoToSlash(iso){
  if(!iso) return '';
  const [y,m,d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
function isoToDot(iso){
  if(!iso) return '';
  const [y,m,d] = iso.split('-');
  return `${d}.${m}.${y}`;
}
function escapeHtml(str){
  return (str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function escapeXml(str){
  str = (str||'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
  return str
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;')
    .replace(/'/g,'&apos;');
}



function isValidTCKimlik(tc){
  if(!/^[1-9][0-9]{10}$/.test(tc)) return false;
  const digits = tc.split('').map(Number);
  const oddSum = digits[0]+digits[2]+digits[4]+digits[6]+digits[8];
  const evenSum = digits[1]+digits[3]+digits[5]+digits[7];
  const d10 = ((((oddSum*7) - evenSum) % 10) + 10) % 10;
  if(d10 !== digits[9]) return false;
  const sumFirst10 = digits.slice(0,10).reduce((a,b)=>a+b,0);
  const d11 = sumFirst10 % 10;
  return d11 === digits[10];
}

function applyTcValidationStyle(inputEl, statusEl){
  const val = inputEl.value.trim();
  inputEl.classList.remove('tc-valid','tc-invalid');
  if(statusEl){ statusEl.classList.remove('valid','invalid'); statusEl.textContent = ''; }
  if(val.length === 0) return;
  if(isValidTCKimlik(val)){
    inputEl.classList.add('tc-valid');
    if(statusEl){ statusEl.classList.add('valid'); statusEl.textContent = '✓ Geçerli'; }
  } else {
    inputEl.classList.add('tc-invalid');
    if(statusEl){ statusEl.classList.add('invalid'); statusEl.textContent = '✕ Geçersiz'; }
  }
}





function toast(msg){
  const el=document.createElement('div'); el.className='toast'; el.setAttribute('role','status'); el.textContent=msg;
  document.body.appendChild(el); setTimeout(()=>el.remove(),4200);
}

const LEGAL = ['Yapılacak işlemlerde bu beyanımdan doğabilecek her türlü hukuki ve cezai sorumluluğu kabul ettiğimi açıkça ifade ederim.',
  'Yukarıdaki ifade, ifade sahibine okunmuş ve kendisine okutulmuş; beyanına uygun olduğu anlaşıldıktan sonra tutanak birlikte imzalanmıştır.'];

/* Aynı T.C. hem iki tanıkta hem tanık/malikte kullanılamaz. slot: 0, 1 veya 'malik' */
function tcKullanimi(tc, slot){
  if(!tc) return '';
  stashW();
  if(slot !== 'malik' && $('f_malikTc').value.trim() === tc) return 'malik';
  for(const i of [0,1]) if(i !== slot && (W[i].vals.f_tcKimlikNo||'').trim() === tc) return `${i+1}. tanık`;
  return '';
}
function dupCheck(){
  [['f_tcKimlikNo','f_tcKimlikNoStatus',curW],['f_malikTc','f_malikTcStatus','malik']].forEach(([id,st,slot]) => {
    applyTcValidationStyle($(id), $(st));
    const tc = $(id).value.trim(), kim = tc.length === 11 ? tcKullanimi(tc, slot) : '';
    if(kim){ $(id).classList.remove('tc-valid'); $(id).classList.add('tc-invalid'); $(st).className = 'tc-status invalid'; $(st).textContent = `✕ Bu kişi ${kim} olarak girildi`; }
  });
}
