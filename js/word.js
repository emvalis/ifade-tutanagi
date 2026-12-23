/* ---------------- Base64 -> Uint8Array ---------------- */
function b64ToUint8(b64){
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for(let i=0;i<len;i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/* ---------------- Build statement paragraphs XML for docx ---------------- */
function buildStatementParagraphsXml(paras){
  const src = paras.length ? paras : ['Ben, ..., beyan ederim.'];
  return src.map(line => (
    '<w:p w:rsidR="0062000C" w:rsidRDefault="0062000C" w:rsidP="0062000C">' +
    '<w:pPr><w:spacing w:after="120" w:line="240" w:lineRule="auto"/><w:jc w:val="both"/>' +
    '<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/></w:rPr></w:pPr>' +
    '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/></w:rPr>' +
    `<w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`
  )).join('');
}

/* ---------------- Generate & download docx (her tanık için ayrı dosya) ---------------- */
function replaceMarkerParagraph(xml, marker, newXml){
  const i = xml.indexOf(marker);
  if(i < 0) return null;
  const a = Math.max(xml.lastIndexOf('<w:p ', i), xml.lastIndexOf('<w:p>', i));
  const b = xml.indexOf('</w:p>', i) + 6;
  if(a < 0 || b < 6) return null;
  return xml.slice(0, a) + newXml + xml.slice(b);
}

async function buildDocxBlob(bytes, s, t, story){
  const zip = await JSZip.loadAsync(bytes);
  let xml = await zip.file('word/document.xml').async('string');
  const map = {
    '{{IFADE_SEBEBI}}': 'Tanık', '{{BASVURU_NO}}': s.basvuruNo, '{{AD_SOYAD}}': t.adSoyad,
    '{{BASVURU_TARIHI}}': s.basvuruTarihi, '{{TC_KIMLIK_NO}}': t.tcKimlikNo, '{{IFADE_TARIHI}}': s.ifadeTarihi,
    '{{KIMLIK_SERI_NO}}': t.kimlikSeriNo, '{{IFADE_SAATI}}': s.ifadeSaati, '{{ADRES_TEL}}': t.adresTel,
    '{{IFADE_ALINAN_YER}}': s.ifadeAlinanYer, '{{TUTANAK_TARIHI}}': s.tutanakTarihi, '{{TANIK_ADI}}': t.tanikAdi,
    '{{ALAN1_ADI}}': s.alan1Adi, '{{ALAN1_UNVANI}}': s.alan1Unvani, '{{ALAN2_ADI}}': s.alan2Adi, '{{ALAN2_UNVANI}}': s.alan2Unvani
  };
  for(const [k, val] of Object.entries(map)) xml = xml.split(k).join(escapeXml(val));
  const replaced = replaceMarkerParagraph(xml, '@@IFADE_METNI_BLOCK@@', buildStatementParagraphsXml(computeIfadeParagraphs(s, t, story)));
  if(replaced === null) throw new Error('MARKER');
  if(/\{\{[A-Z0-9_]+\}\}/.test(replaced)) throw new Error('PLACEHOLDER');
  zip.file('word/document.xml', replaced);
  return zip.generateAsync({ type:'blob', mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

function triggerDownload(blob, filename){
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function validateForm(){
  const statusEl = $('f_statusMsg');
  const s = getState();
  const aktif = s.tanikler.filter((t, i) => i === 0 || t.dolu);
  const missing = [];
  if(!s.basvuruNo) missing.push('Başvuru No');
  if(!$('f_basvuruTarihi').value) missing.push('Başvuru Tarihi');
  if(!s.ifadeAlinanYer) missing.push('İfade Alınan Yer');
  if(!$('f_manualIfadeZaman').checked){
    if(!$('f_ifadeTarihi').value) missing.push('İfade Tarihi');
    if(!s.ifadeSaati) missing.push('İfade Saati');
  }
  aktif.forEach(t => {
    const L = `${t.no}. Tanık`;
    if(!t.adSoyad) missing.push(`${L} Adı Soyadı`);
    if(!t.tcKimlikNo) missing.push(`${L} T.C. Kimlik No`);
    else if(!isValidTCKimlik(t.tcKimlikNo)) missing.push(`${L} T.C. Kimlik No geçersiz`);
    else if(t.tcKimlikNo === s.malikTc) missing.push(`${L} T.C.'si malikle aynı olamaz`);
    if(!t.parcels.length) missing.push(`${L} Ada/Parsel Bilgisi`);
  });
  if(aktif.length === 2 && aktif[0].tcKimlikNo && aktif[0].tcKimlikNo === aktif[1].tcKimlikNo) missing.push('1. ve 2. tanığın T.C. numarası aynı olamaz');
  if(!s.malikAd) missing.push('Malik Adı Soyadı');
  if(!s.malikTc) missing.push('Malikin T.C. Kimlik No');
  else if(!isValidTCKimlik(s.malikTc)) missing.push('Malikin T.C. Kimlik No geçersiz');
  if(!malikParcels.length) missing.push('Malikin Ada/Parsel Bilgisi');
  if(missing.length){
    statusEl.style.color = '#c24a34';
    statusEl.textContent = 'Eksik/hatalı alan(lar): ' + missing.join(', ');
    return null;
  }

  s.aktif = aktif;
  return s;
}

function dosyaAdi(t, files){
  const safe = t.adSoyad.replace(/[^\p{L}\p{N}\s-]/gu,'').trim().replace(/\s+/g,'_') || `Tanik${t.no}`;
  const ad = `Ifade_Tutanagi_${safe}`;
  return files.some(f => f.fn.startsWith(ad + '.')) ? `${ad}_${t.no}` : ad;
}
async function indir(files){
  let ad = files[0].fn;
  if(files.length === 1) triggerDownload(files[0].blob, ad);
  else { const z = new JSZip(); files.forEach(f => z.file(f.fn, f.blob)); ad = 'Ifade_Tutanaklari.zip'; triggerDownload(await z.generateAsync({type:'blob'}), ad); }
  $('f_statusMsg').style.color = '#4f7a5c';
  $('f_statusMsg').textContent = `İndirildi: ${ad}${files.length > 1 ? ` (${files.length} belge)` : ''}`;
}

async function generateDocx(){
  const s = validateForm(); if(!s) return;
  const statusEl = $('f_statusMsg'), btn = $('f_downloadBtn'), aktif = s.aktif;
  statusEl.textContent = '';
  btn.disabled = true;
  const originalLabel = btn.innerHTML;
  btn.innerHTML = 'Belgeler hazırlanıyor…';
  statusEl.style.color = '#9aa3b5'; statusEl.textContent = '';
  try{
    const bytes = b64ToUint8(TEMPLATE_DOCX_B64);
    const files = [];
    for(const t of aktif) files.push({fn: dosyaAdi(t, files) + '.docx', blob: await buildDocxBlob(bytes, s, t, buildStory(t))});
    await indir(files);
  } catch(err){
    console.error(err);
    statusEl.style.color = '#c24a34';
    statusEl.textContent =
      (typeof JSZip === 'undefined') ? 'Word kütüphanesi yüklenemedi; internet bağlantınızı kontrol edip sayfayı yenileyin.' :
      err.message === 'MARKER' ? 'Şablonda beyan metni alanı (@@IFADE_METNI_BLOCK@@) bulunamadı.' :
      err.message === 'PLACEHOLDER' ? 'Şablonda doldurulamayan {{...}} alanı kaldı; şablon etiketleri Word tarafından bölünmüş olabilir.' :
      'Bir hata oluştu, lütfen tekrar deneyin.';
  } finally {
    btn.disabled = false; btn.innerHTML = originalLabel;
  }
}


$('f_downloadBtn').addEventListener('click', generateDocx);
