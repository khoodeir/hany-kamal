/* تحميل بوابة ولي الأمر كملف واحد يتفتح من على الجهاز.
   الملف بيقرا الستايل والمكتبات من الموقع نفسه (base)، فبيفضل متحدّث ومحتاج إنترنت. */
(function(){
  function t(ar, en){ return (document.documentElement.lang || 'ar').indexOf('en') === 0 ? en : ar; }
  async function get(u, as){ const r = await fetch(u); if(!r.ok) throw new Error(u); return r[as](); }
  function toDataURI(blob){ return new Promise(function(res){ const f = new FileReader(); f.onload = function(){ res(f.result); }; f.readAsDataURL(blob); }); }

  async function buildParent(){
    const site = new URL('./', location.href).href;
    if(!/^https?:/.test(site)) throw new Error('offline copy');
    let html = await get('parent_portal.html', 'text');
    const logo = await toDataURI(await get('logo.webp', 'blob'));
    html = html.replace(/<a class="back-top-btn" href="index\.html">[\s\S]*?<\/a>/, '')
      .replace(/<div id="milexDownloadRow"[\s\S]*?<\/div>\s*(?=<div class="search-card")/, '')
      .replace(/src="logo\.webp"/g, function(){ return 'src="' + logo + '"'; })
      .replace(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*>\s*/g, '')
      .replace(/<script src="milex-download\.js"><\/script>\s*/, '')
      .replace(/<head>/, '<head>\n<base href="' + site + '">');
    return new Blob([html], { type:'text/html;charset=utf-8' });
  }

  window.MILEX_DL = {
    start: async function(role, btn){
      const old = btn && btn.textContent;
      if(btn){ btn.disabled = true; btn.textContent = t('جاري التحميل...', 'Preparing...'); }
      try{
        const a = document.createElement('a');
        a.href = URL.createObjectURL(await buildParent()); a.download = 'Tensor-Parent-Portal.html';
        document.body.appendChild(a); a.click();
        setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      }catch(e){
        console.error(e);
        alert(t('تعذّر تجهيز الملف. اتأكد إنك فاتح الموقع أونلاين (مش ملف على الجهاز) وجرّب تاني.', 'Could not prepare the file. Open the site online, then try again.'));
      }finally{ if(btn){ btn.disabled = false; btn.textContent = old; } }
    }
  };
})();
