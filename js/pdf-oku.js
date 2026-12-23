/* e-Devlet / TAKBİS “Nüfus Kayıt Örneği” PDF okuyucu. Dosya tarayıcıdan dışarı gönderilmez. */
if(window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

const trTitle = s => (s||'').toLocaleLowerCase('tr').replace(/(^|[\s.-])(\p{L})/gu, (m,a,b) => a + b.toLocaleUpperCase('tr'));
const adSoyadBicim = k => `${trTitle(k.ad)} ${k.soyad.toLocaleUpperCase('tr')}`.trim();

async function readNufusPdf(file){
  if(!window.pdfjsLib) throw Error('PDF kütüphanesi yüklenemedi. İnternet bağlantınızı kontrol edip sayfayı yenileyin.');
  if(file.size > 10485760) throw Error('Dosya 10 MB’tan büyük.');
  const buf = await file.arrayBuffer();
  if(String.fromCharCode(...new Uint8Array(buf.slice(0,5))) !== '%PDF-') throw Error('Seçilen dosya geçerli bir PDF değil.');
  let pdf;
  try{ pdf = await pdfjsLib.getDocument({data:buf, isEvalSupported:false}).promise; }
  catch(e){ throw Error(e.name === 'PasswordException' ? 'PDF şifreli; şifresiz kopyasını yükleyin.' : 'PDF açılamadı.'); }
  const pages = [];
  for(let n=1; n<=pdf.numPages; n++){
    const page = await pdf.getPage(n), vp = page.getViewport({scale:1});
    pages.push((await page.getTextContent()).items.filter(i => i.str.trim()).map(i => {
      const [x,y] = vp.convertToViewportPoint(i.transform[4], i.transform[5]);
      return {s:i.str.trim(), x, y, c:x + i.width/2};
    }).sort((a,b) => a.y-b.y || a.x-b.x));
  }
  return parseNufus(pages);
}

function parseNufus(pages){
  if(!pages.some(p => p.length)) throw Error('PDF’de metin yok (taranmış görüntü olabilir). Orijinal PDF’yi yükleyin.');
  const people = [], adres = {};
  const HEAD = {tc:'TCKimlikNo', ad:'Adı', soyad:'Soyadı', baba:'Baba Adı', anne:'Anne Adı', dogum:'Doğum Yeri ve', cins:'Cinsiyet', medeni:'Medeni', tescil:'Tescil', olay:'Nüfus Olay Bilgisi', seri:'Nüfus Cüzdanı Seri /'};
  pages.forEach(items => {
    const cols = Object.entries(HEAD).map(([k,l]) => [k, items.find(i => i.s === l)]).filter(x => x[1]);
    const colOf = i => cols.reduce((a,b) => Math.abs(b[1].c-i.c) < Math.abs(a[1].c-i.c) ? b : a)[0];
    if(cols.some(c => c[0]==='tc') && cols.some(c => c[0]==='ad')){
      const top = Math.max(...cols.map(c => c[1].y)) + 12;
      const foot = items.find(i => /KADASTRO ÇALIŞMALARINDA/.test(i.s));
      const end = foot ? foot.y - 5 : Infinity;
      const rows = items.filter(i => i.y > top && /^\d{11}$/.test(i.s) && colOf(i) === 'tc');
      rows.forEach((r,n) => {
        const next = rows[n+1] ? rows[n+1].y - 6 : Math.min(end, r.y + 70), cell = {};
        items.filter(i => i.y >= r.y-6 && i.y < next).forEach(i => (cell[colOf(i)] ||= []).push(i.s));
        const j = k => (cell[k]||[]).join(' ');
        const olum = j('olay').match(/Ölüm:\s*(\d{1,2}\.\d{1,2}\.\d{4})/);
        const seri = (j('seri').match(/Seri:\s*([A-ZÇĞİÖŞÜ0-9]+)/)||[])[1] || '';
        const no = (j('seri').match(/(?:^| )No:\s*([0-9]+)/)||[])[1] || '';
        people.push({tc:r.s, ad:j('ad'), soyad:j('soyad'), baba:j('baba'), anne:j('anne'),
          dogum:(j('dogum').match(/\d{1,2}\.\d{1,2}\.\d{4}/)||[''])[0], cins:/Kadın/i.test(j('cins'))?'Kadın':'Erkek',
          olum: olum ? olum[1] : '', seri: seri + no});
      });
    }
    /* Adres sayfası */
    let tc = '', collecting = false;
    items.forEach(i => {
      if(/KADASTRO ÇALIŞMALARINDA/.test(i.s)) { collecting = false; return; }
      if(/^\d{11}$/.test(i.s) && items.some(k => k.s === 'TC Kimlik No:' && Math.abs(k.y-i.y) < 5)){ tc = i.s; collecting = false; return; }
      if(/^Adres\s*:/.test(i.s) && tc){ collecting = true; adres[tc] = i.s.replace(/^Adres\s*:/,''); return; }
      if(collecting) adres[tc] += ' ' + i.s;
    });
  });
  if(!people.length) throw Error('Bu dosyada kişi satırı bulunamadı. “Nüfus Kayıt Örneği” PDF’sini yükleyin.');
  people.forEach(p => p.adres = (adres[p.tc]||'').replace(/\s+/g,' ').trim());
  return people;
}

function pdfMessage(kind, type, text){ const el = $('pdfMsg_'+kind); el.className = 'pdf-msg ' + type; el.textContent = text; }
function clearPdfMessages(){ document.querySelectorAll('.pdf-msg').forEach(e => { e.textContent=''; e.className='pdf-msg'; }); }

function applyPerson(kind, p, slot){
  const notes = [];
  if(!isValidTCKimlik(p.tc)) notes.push('T.C. numarası doğrulamadan geçmedi.');
  const kim = tcKullanimi(p.tc, kind === 'tanik' ? slot : 'malik');
  if(kim) return pdfMessage(kind,'err',`${adSoyadBicim(p)} zaten ${kim} olarak eklendi; bilgiler aktarılmadı. Aynı kişi iki kez kullanılamaz.`);
  if(kind === 'tanik'){
    if(p.olum) return pdfMessage(kind,'err',`${adSoyadBicim(p)} nüfus kaydında ${p.olum} tarihinde vefat etmiş görünüyor; tanık olamaz.`);
    if(slot !== curW) switchW(slot);
    $('f_adSoyad').value = adSoyadBicim(p); $('f_tcKimlikNo').value = p.tc;
    $('f_kimlikSeriNo').value = p.seri; $('f_adres').value = p.adres;
    applyTcValidationStyle($('f_tcKimlikNo'), $('f_tcKimlikNoStatus'));
    if(!p.adres) notes.push('Adres bulunamadı.');
    if(!p.seri) notes.push('Kimlik seri no belgede yok, gerekiyorsa elle girin.');
  } else {
    const yil = p.dogum.split('.').pop();
    const aile = p.baba && p.anne ? `${trTitle(p.baba)} ile ${trTitle(p.anne)} ${p.cins==='Kadın'?'kızı':'oğlu'} ` : '';
    $('f_malikAd').value = `${yil ? yil+' doğumlu, ' : ''}${aile}${adSoyadBicim(p)}`;
    $('f_malikTc').value = p.tc; $('f_malikOlum').value = p.olum;
    applyTcValidationStyle($('f_malikTc'), $('f_malikTcStatus'));
    if(p.olum) notes.push(`Ölüm kaydı var (${p.olum}); “Malikin Durumu”ndan uygun “Vefat Etti” seçeneğini işaretleyin.`);
  }
  renderPreview();
  pdfMessage(kind, notes.length ? 'warn' : 'ok', `${adSoyadBicim(p)} bilgileri aktarıldı. ${notes.join(' ')}`);
}

async function handleNufus(kind, file){
  if(!file) return;
  const slot = curW;
  pdfMessage(kind,'warn','PDF okunuyor…');
  try{
    const people = await readNufusPdf(file);
    if(people.length === 1) return applyPerson(kind, people[0], slot);
    pdfMessage(kind,'warn',`Belgede ${people.length} kişi var. Kullanılacak kişiyi seçin:`);
    const sel = document.createElement('select');
    sel.add(new Option('Kişi seçin',''));
    people.forEach((p,i) => sel.add(new Option(`${adSoyadBicim(p)}, ${p.tc}${p.olum?' (vefat)':''}`, i)));
    sel.onchange = () => sel.value !== '' && applyPerson(kind, people[sel.value], slot);
    $('pdfMsg_'+kind).appendChild(sel);
  }catch(e){ pdfMessage(kind,'err',e.message); }
}

document.querySelectorAll('.pdf-zone').forEach(zone => {
  const kind = zone.dataset.pdf, input = zone.querySelector('input');
  input.addEventListener('change', () => { handleNufus(kind, input.files[0]); input.value=''; });
  ['dragenter','dragover'].forEach(n => zone.addEventListener(n, e => { e.preventDefault(); zone.classList.add('drag'); }));
  ['dragleave','drop'].forEach(n => zone.addEventListener(n, e => { e.preventDefault(); zone.classList.remove('drag'); }));
  zone.addEventListener('drop', e => handleNufus(kind, e.dataTransfer.files[0]));
});
/* Alana denk gelmeyen dosya bırakılınca tarayıcı sayfadan ayrılmasın */
['dragover','drop'].forEach(n => addEventListener(n, e => e.preventDefault()));
/* Malik T.C. elle değişirse PDF’den gelen ölüm kaydı geçersiz olur */
$('f_malikTc').addEventListener('input', () => { $('f_malikOlum').value = ''; });
