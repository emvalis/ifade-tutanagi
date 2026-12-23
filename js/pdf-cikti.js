/* Metni seçilebilir PDF (ilmühaber sistemindeki yöntem: pdfmake + gömülü yazı tipi) */
const PDFMAKE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.2.7/pdfmake.min.js';
const yuklenen = {};
const jsYukle = src => yuklenen[src] || (yuklenen[src] = new Promise((ok, hata) => {
  const s = document.createElement('script'); s.src = src; s.onload = ok;
  s.onerror = () => { delete yuklenen[src]; s.remove(); hata(Error(src + ' yüklenemedi')); };
  document.body.appendChild(s);
}));

/* Sıra: times.js → bilgisayardaki Times New Roman → eşdeğer Liberation Serif */
async function pdfFontu(){
  await jsYukle('js/times.js').catch(() => {});
  if(typeof TIMES_FONT === 'object') return TIMES_FONT;
  try{
    const adlar = ['TimesNewRomanPSMT','TimesNewRomanPS-BoldMT'];
    const liste = await queryLocalFonts({postscriptNames: adlar});
    const [n,k] = adlar.map(a => liste.find(x => x.postscriptName === a));
    if(n && k){
      const b64 = async f => new Promise(async ok => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.readAsDataURL(await f.blob()); });
      return {'Regular.ttf': await b64(n), 'Bold.ttf': await b64(k)};
    }
  }catch(e){}
  await jsYukle('js/font.js');
  return PDF_FONT;
}

function pdfTanim(s, t, paras){
  const cizgi = {hLineWidth:()=>.7, vLineWidth:()=>.7, paddingLeft:()=>5, paddingRight:()=>5, paddingTop:()=>4, paddingBottom:()=>4};
  const k = x => ({text:x, bold:true});
  const v = x => ({text:x || ''});
  const etiketli = (a,b) => ({text:[{text:a+' ', bold:true}, b || ''], colSpan:2});
  const p = x => ({text:x, alignment:'justify', leadingIndent:28, margin:[0,0,0,7]});
  const imza = {unbreakable:true, margin:[0,14,0,4], layout:cizgi, table:{widths:['*','*','*'], body:[
    ['Tanık','İfadeyi Alan','İfadeyi Alan'].map(x => ({text:x, bold:true, alignment:'center'})),
    [t.tanikAdi, s.alan1Adi, s.alan2Adi].map(x => ({text:x || ' ', bold:true, alignment:'center', margin:[0,12,0,12]})),
    ['', s.alan1Unvani, s.alan2Unvani].map(x => ({text:x || ' ', alignment:'center'}))
  ]}};
  return {
    pageSize:'A4', pageMargins:[40,36,40,44],
    info:{title:'İfade Tutanağı - ' + t.adSoyad},
    defaultStyle:{font:'Times', fontSize:10.5, lineHeight:1.1},
    footer:() => ({text:'70156023.FR.434   Rev. No/Tarih: 00/31.05.2016', fontSize:8, margin:[40,14,40,0]}),
    content:[
      {text:'EK-1', alignment:'right'},
      {text:'İFADE TUTANAĞI', bold:true, fontSize:13, alignment:'center', margin:[0,4,0,10]},
      {layout:cizgi, table:{widths:[88,'*',88,'*'], body:[
        [k('İfade Sebebi'), v('Tanık'), k('Başvuru No'), v(s.basvuruNo)],
        [k('Adı Soyadı'), v(t.adSoyad), k('Başvuru Tarihi'), v(s.basvuruTarihi)],
        [k('T.C. Kimlik No'), v(t.tcKimlikNo), k('İfade Tarihi'), v(s.ifadeTarihi)],
        [k('Kimlik Seri No'), v(t.kimlikSeriNo), k('İfade Saati'), v(s.ifadeSaati)],
        [etiketli('Adresi ve Telefonu:', t.adresTel), {}, etiketli('İfade Alınan Yer:', s.ifadeAlinanYer), {}],
        [{colSpan:4, margin:[2,6,2,0], stack:[...paras.map(p), p(LEGAL[0]), p(LEGAL[1] + ' ' + s.tutanakTarihi), imza]}, {}, {}, {}]
      ]}}
    ]
  };
}

async function generatePdf(){
  const s = validateForm(); if(!s) return;
  const status = $('f_statusMsg'), btn = $('f_pdfBtn');
  btn.disabled = true; status.style.color = ''; status.textContent = 'PDF hazırlanıyor…';
  try{
    await jsYukle(PDFMAKE_URL);
    pdfMake.vfs = await pdfFontu();
    pdfMake.fonts = {Times:{normal:'Regular.ttf', bold:'Bold.ttf', italics:'Regular.ttf', bolditalics:'Bold.ttf'}};
    const files = [];
    for(const t of s.aktif){
      const def = pdfTanim(s, t, computeIfadeParagraphs(s, t, buildStory(t)));
      files.push({fn: dosyaAdi(t, files) + '.pdf', blob: await new Promise(ok => pdfMake.createPdf(def).getBlob(ok))});
    }
    await indir(files);
  }catch(e){
    console.error(e); status.style.color = '#c24a34';
    status.textContent = 'PDF oluşturulamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.';
  }finally{ btn.disabled = false; }
}
$('f_pdfBtn').addEventListener('click', generatePdf);
