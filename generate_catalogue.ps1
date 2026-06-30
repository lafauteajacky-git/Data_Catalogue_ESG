$sourcePath = Get-ChildItem -Path 'C:\Users\PC\Documents' -Filter 'auria_catalogue_v2.html' -Recurse -File |
  Select-Object -First 1 -ExpandProperty FullName
$outputPath = 'C:\Users\PC\Documents\Data catalogue ESG\index.html'

$null = if(-not $sourcePath){ throw 'Source HTML introuvable.' }

$html = Get-Content -LiteralPath $sourcePath -Raw -Encoding UTF8

$overrideStyle = @'
<style id="catalog-premium-overrides">
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&display=swap');

  :root{
    --ink:#2C3446;
    --ink-2:#39506C;
    --peach:#DC8056;
    --peach-dark:#B85F38;
    --peach-soft:#FBEDE4;
    --accent-soft:#FBEDE4;
    --cream:#F4F4F4;
    --card:#FFFFFF;
    --panel-soft:#F6F7F8;
    --line:#E7E6E6;
    --line-soft:#F0F0F0;
    --muted:#7C8492;
    --muted-2:#5D6675;
    --shadow-sm:0 1px 2px rgba(44,52,70,.05), 0 10px 28px rgba(44,52,70,.06);
    --shadow:0 1px 2px rgba(44,52,70,.05), 0 12px 30px rgba(44,52,70,.07);
    --shadow-lg:0 1px 2px rgba(44,52,70,.05), 0 18px 40px rgba(44,52,70,.08);
    --r-xl:18px;
    --r-lg:14px;
    --r-md:12px;
    --serif:"Cormorant Garamond","Georgia","Cambria","Times New Roman",serif;
    --sans:"Segoe UI",system-ui,-apple-system,Roboto,Helvetica,Arial,sans-serif;
  }

  body.catalog-premium{
    font-family:var(--sans);
    color:var(--ink);
    background:var(--cream);
    line-height:1.55;
  }

  body.catalog-premium::before{
    display:none;
  }

  .catalog-app-shell{
    display:flex;
    min-height:100vh;
    align-items:flex-start;
  }

  .catalog-sidebar{
    width:252px;
    flex:0 0 252px;
    background:var(--ink);
    color:#fff;
    padding:22px 18px;
    position:sticky;
    top:0;
    height:100vh;
    overflow-y:auto;
    border-right:1px solid rgba(255,255,255,.12);
    z-index:60;
  }

  .catalog-main-shell{
    flex:1;
    min-width:0;
  }

  .catalog-brand{
    margin-bottom:28px;
  }

  .catalog-brand-logo{
    display:block;
    width:168px;
    height:54px;
    background-image:url('https://auria-advisory.fr/wp-content/uploads/2025/10/Logo-final-vertical-or-blanc-h.png');
    background-repeat:no-repeat;
    background-position:left center;
    background-size:contain;
    text-indent:-9999px;
    overflow:hidden;
    white-space:nowrap;
  }

  .catalog-brand-sub{
    margin-top:10px;
    display:block;
    color:rgba(255,255,255,.78);
  }

  .catalog-brand-sub strong{
    display:block;
    font-family:var(--serif);
    font-size:22px;
    line-height:1.04;
    font-weight:600;
    color:#fff;
  }

  .catalog-brand-sub span{
    display:block;
    margin-top:4px;
    font-size:10.5px;
    letter-spacing:.04em;
    color:rgba(255,255,255,.72);
  }

  .catalog-nav-group{
    margin-bottom:18px;
  }

  .catalog-nav-label{
    font-size:10.5px;
    letter-spacing:.12em;
    text-transform:uppercase;
    color:rgba(255,255,255,.58);
    font-weight:700;
    margin:0 0 8px 8px;
  }

  .catalog-nav a{
    display:flex;
    align-items:center;
    gap:9px;
    padding:7px 10px;
    border-radius:8px;
    border-left:2px solid transparent;
    color:rgba(255,255,255,.92);
    text-decoration:none;
    font-size:13.5px;
    cursor:pointer;
    transition:background .12s,color .12s,border-color .12s;
  }

  .catalog-nav a:hover{
    background:rgba(255,255,255,.08);
    color:#fff;
  }

  .catalog-nav a.active{
    background:#fff;
    color:var(--ink);
    font-weight:600;
    border-left-color:var(--peach);
    box-shadow:var(--shadow-sm);
  }

  .catalog-nav .ico{
    width:16px;
    text-align:center;
    opacity:.92;
    flex:0 0 auto;
  }

  .catalog-side-actions{
    display:grid;
    gap:8px;
  }

  .catalog-side-action{
    display:flex;
    align-items:center;
    gap:9px;
    width:100%;
    padding:9px 10px;
    border-radius:8px;
    border:1px solid rgba(255,255,255,.12);
    background:rgba(255,255,255,.04);
    color:rgba(255,255,255,.92);
    text-align:left;
    font-size:13.5px;
    font-family:inherit;
    cursor:pointer;
    transition:background .12s,color .12s,border-color .12s;
  }

  .catalog-side-action:hover{
    background:rgba(255,255,255,.10);
    color:#fff;
    border-color:rgba(255,255,255,.2);
  }

  .catalog-contact-list{
    border-top:1px solid rgba(255,255,255,.12);
    border-bottom:1px solid rgba(255,255,255,.12);
  }

  .catalog-contact-item{
    display:grid;
    grid-template-columns:22px 1fr auto;
    align-items:center;
    gap:10px;
    padding:12px 0;
    color:rgba(255,255,255,.92);
    text-decoration:none;
    font-size:12.5px;
    line-height:1.35;
    border-bottom:1px solid rgba(255,255,255,.12);
  }

  .catalog-contact-item:last-child{
    border-bottom:none;
  }

  .catalog-contact-item:hover{
    color:#fff;
  }

  .catalog-contact-dot{
    width:22px;
    height:22px;
    border-radius:999px;
    display:flex;
    align-items:center;
    justify-content:center;
    background:#F3CCB4;
    color:var(--ink);
    font-size:10px;
    font-weight:700;
    text-transform:lowercase;
  }

  .catalog-contact-tag{
    color:#F3CCB4;
    font-size:11px;
    font-weight:700;
    letter-spacing:.1em;
    text-transform:uppercase;
  }

  .catalog-side-foot{
    margin-top:26px;
    padding-top:16px;
    border-top:1px solid rgba(255,255,255,.12);
    font-size:11px;
    color:rgba(255,255,255,.68);
  }

  .catalog-side-foot b{
    color:#fff;
    font-weight:600;
  }

  .catalog-side-foot .tagline{
    font-family:var(--serif);
    font-style:italic;
    color:#F3B18C;
    margin-bottom:7px;
    font-size:12px;
  }

  body.catalog-premium .shell{
    max-width:none;
    margin:0;
    padding:0 clamp(20px,4vw,56px);
  }

  body.catalog-premium #catalog-home{
    padding:22px 0 72px;
  }

  body.catalog-premium section{
    scroll-margin-top:28px;
  }

  body.catalog-premium .hero{
    padding:0 0 22px;
  }

  body.catalog-premium .hero-grid{
    grid-template-columns:minmax(0,1.25fr) minmax(300px,.78fr);
    gap:18px;
  }

  body.catalog-premium .hero-card,
  body.catalog-premium .chart-card,
  body.catalog-premium .toolbar,
  body.catalog-premium .detail-panel,
  body.catalog-premium .method-card,
  body.catalog-premium .contact-panel{
    background:var(--card);
    border:1px solid var(--line);
    box-shadow:var(--shadow-sm);
  }

  body.catalog-premium .hero-card{
    border-radius:var(--r-md);
    padding:28px 30px;
    color:var(--ink);
    overflow:hidden;
  }

  body.catalog-premium .hero-card::before,
  body.catalog-premium .hero-card::after,
  body.catalog-premium .method-card::before{
    display:none;
  }

  body.catalog-premium .eyebrow{
    display:inline-block;
    padding:0;
    margin:0 0 12px;
    border:none;
    background:none;
    color:var(--peach-dark);
    font-size:11px;
    font-weight:700;
    letter-spacing:.16em;
    text-transform:uppercase;
  }

  body.catalog-premium .eyebrow::before{
    display:none;
  }

  body.catalog-premium .hero-card h1,
  body.catalog-premium .results-head h2,
  body.catalog-premium .detail-empty h3,
  body.catalog-premium .detail-header h3,
  body.catalog-premium .section-title,
  body.catalog-premium .contact-panel h2{
    font-family:var(--serif);
    font-weight:700;
    letter-spacing:-.02em;
    color:var(--ink);
  }

  body.catalog-premium .hero-card h1{
    font-size:clamp(34px,4vw,50px);
    line-height:1.02;
    max-width:760px;
  }

  body.catalog-premium .hero-card p,
  body.catalog-premium .section-subtitle,
  body.catalog-premium .lead{
    color:#4A4D52;
    font-size:14.5px;
    line-height:1.7;
  }

  body.catalog-premium .hero-side,
  body.catalog-premium .kpi-grid{
    gap:12px;
  }

  body.catalog-premium .stat{
    border-radius:var(--r-md);
    background:var(--panel-soft);
    border:1px solid var(--line);
    box-shadow:none;
    padding:18px 18px 16px;
  }

  body.catalog-premium .stat:hover{
    transform:none;
    box-shadow:none;
  }

  body.catalog-premium .stat .value{
    font-family:var(--serif);
    font-size:34px;
    font-weight:700;
    color:var(--ink);
  }

  body.catalog-premium .stat .label{
    font-size:12px;
    color:var(--muted);
  }

  body.catalog-premium .stat .delta{
    background:var(--peach-soft);
    color:var(--peach-dark);
  }

  body.catalog-premium .charts-bar{
    margin:0 0 22px;
    gap:14px;
  }

  body.catalog-premium .chart-card{
    border-radius:var(--r-md);
    padding:18px 18px 14px;
  }

  body.catalog-premium .chart-card h4,
  body.catalog-premium .section h4,
  body.catalog-premium .kicker{
    color:var(--muted);
    font-size:10.5px;
    font-weight:700;
    letter-spacing:.12em;
    text-transform:uppercase;
  }

  body.catalog-premium .workspace{
    margin-top:0;
  }

  body.catalog-premium .toolbar{
    border-radius:var(--r-md);
    padding:20px;
    margin-bottom:22px;
  }

  body.catalog-premium .field label{
    font-size:10.5px;
    font-weight:700;
    letter-spacing:.12em;
    text-transform:uppercase;
    color:var(--muted);
  }

  body.catalog-premium input,
  body.catalog-premium select{
    border:1px solid var(--line);
    border-radius:10px;
    background:#fff;
    color:var(--ink);
    min-height:42px;
  }

  body.catalog-premium input:focus,
  body.catalog-premium select:focus{
    border-color:var(--peach);
    box-shadow:0 0 0 4px rgba(220,128,86,.12);
  }

  body.catalog-premium .search-wrap{
    border:1px solid var(--line);
    border-radius:10px;
    background:#fff;
  }

  body.catalog-premium .ghost-btn,
  body.catalog-premium .file-label,
  body.catalog-premium .reset-btn,
  body.catalog-premium .sort-btn,
  body.catalog-premium .limit-control{
    border-color:var(--line);
    border-radius:999px;
    background:#fff;
    box-shadow:none;
  }

  body.catalog-premium .ghost-btn:hover,
  body.catalog-premium .file-label:hover,
  body.catalog-premium .reset-btn:hover,
  body.catalog-premium .sort-btn:hover,
  body.catalog-premium .limit-control:hover{
    border-color:var(--peach);
    background:var(--peach-soft);
  }

  body.catalog-premium .view-toggle{
    border-color:var(--line);
    background:#fff;
  }

  body.catalog-premium .view-btn{
    color:var(--muted);
  }

  body.catalog-premium .view-btn.active{
    background:var(--ink);
    color:#fff;
  }

  body.catalog-premium .sort-dropdown{
    border-color:var(--line);
    border-radius:12px;
  }

  body.catalog-premium .sort-option.active{
    background:var(--peach-soft);
    color:var(--peach-dark);
  }

  body.catalog-premium .content-grid{
    grid-template-columns:minmax(0,1fr) 390px;
    gap:18px;
    align-items:start;
  }

  body.catalog-premium #catalogue-results{
    background:var(--card);
    border:1px solid var(--line);
    border-radius:var(--r-md);
    box-shadow:var(--shadow-sm);
    padding:16px;
  }

  body.catalog-premium .card-grid{
    gap:12px;
  }

  body.catalog-premium .dataset-card{
    min-height:208px;
    border:1px solid var(--line);
    border-radius:12px;
    background:var(--panel-soft);
    box-shadow:none;
    padding:18px;
  }

  body.catalog-premium .dataset-card:hover{
    transform:translateY(-2px);
    border-color:#d9b29f;
    box-shadow:var(--shadow-sm);
  }

  body.catalog-premium .dataset-card.active{
    border-color:var(--peach);
    box-shadow:0 0 0 3px rgba(220,128,86,.12);
  }

  body.catalog-premium .dataset-title{
    font-size:16px;
    font-weight:700;
    color:var(--ink);
  }

  body.catalog-premium .dataset-source,
  body.catalog-premium .description,
  body.catalog-premium .list-row-source,
  body.catalog-premium .list-col{
    color:#5A5F68;
  }

  body.catalog-premium .badge.ink{
    background:var(--ink-2);
    color:#fff;
  }

  body.catalog-premium .badge.peach{
    background:var(--peach-soft);
    color:#864222;
    border-color:#f0c7b5;
  }

  body.catalog-premium .badge.light{
    background:#fff;
    border-color:var(--line);
  }

  body.catalog-premium .list-header{
    color:var(--muted);
  }

  body.catalog-premium .list-row{
    border:1px solid var(--line);
    border-radius:12px;
    background:var(--panel-soft);
    box-shadow:none;
  }

  body.catalog-premium .list-row:hover{
    transform:translateX(2px);
    border-color:#d9b29f;
  }

  body.catalog-premium .list-row.active{
    border-color:var(--peach);
    box-shadow:0 0 0 3px rgba(220,128,86,.12);
  }

  body.catalog-premium .detail-panel{
    top:18px;
    max-height:calc(100vh - 36px);
    border-radius:var(--r-md);
  }

  body.catalog-premium .detail-empty{
    padding:28px 24px;
  }

  body.catalog-premium .detail-empty .circle{
    width:58px;
    height:58px;
    border:1px solid #efc4af;
    background:var(--peach-soft);
    color:var(--peach-dark);
    margin-bottom:16px;
  }

  body.catalog-premium .detail-header{
    padding:22px 24px 18px;
    background:var(--ink);
    border-radius:12px 12px 0 0;
  }

  body.catalog-premium .detail-header::after{
    right:-90px;
    top:-110px;
    width:230px;
    height:230px;
    border:26px solid rgba(220,128,86,.32);
  }

  body.catalog-premium .detail-header h3{
    color:#fff;
    font-size:24px;
    font-weight:600;
  }

  body.catalog-premium .detail-header p{
    color:rgba(255,255,255,.74);
  }

  body.catalog-premium .source-link{
    background:#fff;
    color:var(--ink);
    border:1px solid rgba(255,255,255,.2);
  }

  body.catalog-premium .source-link:hover{
    background:var(--peach-soft);
  }

  body.catalog-premium .kv-grid{
    border:1px solid var(--line);
    border-radius:12px;
  }

  body.catalog-premium .kv{
    border-bottom:1px solid var(--line-soft);
  }

  body.catalog-premium .method-card,
  body.catalog-premium .demo-section{
    margin:0;
  }

  body.catalog-premium .method-grid,
  body.catalog-premium .contact-grid{
    margin-top:20px;
  }

  body.catalog-premium .method-step,
  body.catalog-premium .contact-links a{
    border-radius:12px;
    border:1px solid var(--line);
    background:var(--panel-soft);
  }

  body.catalog-premium .method-cta{
    background:var(--ink);
    border-color:var(--ink);
  }

  body.catalog-premium .method-cta:hover,
  body.catalog-premium .method-cta:focus-visible{
    background:var(--ink-2);
    border-color:var(--ink-2);
  }

  body.catalog-premium .contact-logo{
    background:var(--peach-soft);
    color:var(--peach-dark);
  }

  body.catalog-premium .footer{
    margin:22px clamp(20px,4vw,56px) 0;
    padding:18px 0 0;
    border-top:1px solid var(--line);
    color:var(--muted);
  }

  @media (max-width:1180px){
    .catalog-sidebar{
      display:none;
    }

    body.catalog-premium .content-grid{
      grid-template-columns:1fr;
    }

    body.catalog-premium .detail-panel{
      position:relative;
      top:auto;
      max-height:none;
    }

    body.catalog-premium .method-card,
    body.catalog-premium .contact-panel,
    body.catalog-premium .footer{
      margin-left:0;
      margin-right:0;
    }
  }

  @media (max-width:900px){
    body.catalog-premium .hero-grid,
    body.catalog-premium .charts-bar,
    body.catalog-premium .present-kpis,
    body.catalog-premium .present-charts,
    body.catalog-premium .p-dataset-preview,
    body.catalog-premium .definition-grid,
    body.catalog-premium .tools-grid{
      grid-template-columns:1fr;
    }

    body.catalog-premium .kpi-grid{
      grid-template-columns:repeat(2,1fr);
    }

    body.catalog-premium .card-grid{
      grid-template-columns:1fr;
    }

    body.catalog-premium .toolbar-main{
      grid-template-columns:1fr;
    }

    body.catalog-premium .results-controls{
      width:100%;
      justify-content:flex-start;
    }
  }
</style>
'@

$sidebarMarkup = @'
<div class="catalog-app-shell">
  <aside class="catalog-sidebar" aria-label="Navigation catalogue premium">
    <div class="catalog-brand">
      <a class="catalog-brand-logo" href="https://auria-advisory.fr/" target="_blank" rel="noopener noreferrer" aria-label="Auria Advisory, nouvel onglet">Auria Advisory</a>
      <div class="catalog-brand-sub">
        <strong>Catalogue ESG</strong>
        <span>Sidebar premium &middot; inspiration KYC</span>
      </div>
    </div>

    <nav class="catalog-nav">
      <div class="catalog-nav-group">
        <a href="#catalog-home" class="active"><span class="ico">1</span>Accueil</a>
      </div>
      <div class="catalog-nav-group">
        <div class="catalog-nav-label">Explorer</div>
        <a href="#catalog-charts"><span class="ico">2</span>Visualisations</a>
        <a href="#catalog-workspace"><span class="ico">3</span>Filtres</a>
        <a href="#catalogue-results"><span class="ico">4</span>Datasets</a>
      </div>
      <div class="catalog-nav-group">
        <div class="catalog-nav-label">M&eacute;thode</div>
        <a href="#methode-auria"><span class="ico">5</span>M&eacute;thode Auria</a>
      </div>
      <div class="catalog-nav-group">
        <div class="catalog-nav-label">Contactez-nous</div>
        <div class="catalog-contact-list">
          <a class="catalog-contact-item" href="https://auria-advisory.fr/" target="_blank" rel="noopener noreferrer">
            <span class="catalog-contact-dot">w</span>
            <span>Site internet</span>
            <span class="catalog-contact-tag">Web</span>
          </a>
          <a class="catalog-contact-item" href="https://www.linkedin.com/company/auria-advisory/" target="_blank" rel="noopener noreferrer">
            <span class="catalog-contact-dot">in</span>
            <span>Page LinkedIn</span>
            <span class="catalog-contact-tag">In</span>
          </a>
          <a class="catalog-contact-item" href="mailto:contact@auria-advisory.fr">
            <span class="catalog-contact-dot">@</span>
            <span>contact@auria-advisory.fr</span>
            <span class="catalog-contact-tag">Mail</span>
          </a>
        </div>
      </div>
    </nav>

    <div class="catalog-side-foot">
      <div class="tagline">Reference visuelle</div>
      <b>Catalogue ESG, climat &amp; nature risk</b><br>
      Mise a jour verifiee le <span id="catalogSidebarDate">23 juin 2026</span>
    </div>
  </aside>
  <div class="catalog-main-shell">
'@

$enhancerScript = @'
<script>
  (function(){
    document.body.classList.add('catalog-premium');

    const chartsSection = document.querySelector('section[aria-label="Visualisations du catalogue"]');
    if(chartsSection && !chartsSection.id) chartsSection.id = 'catalog-charts';

    const workspaceSection = document.querySelector('section.workspace');
    if(workspaceSection && !workspaceSection.id) workspaceSection.id = 'catalog-workspace';

    const sidebarDate = document.getElementById('catalogSidebarDate');
    if(sidebarDate){
      sidebarDate.textContent = new Date().toLocaleDateString('fr-FR', {
        day:'2-digit',
        month:'long',
        year:'numeric'
      });
    }

    const navLinks = Array.from(document.querySelectorAll('.catalog-nav a[href^="#"]'));
    const sections = navLinks
      .map(function(link){ return document.querySelector(link.getAttribute('href')); })
      .filter(Boolean);

    function setActiveLink(targetId){
      navLinks.forEach(function(link){
        link.classList.toggle('active', link.getAttribute('href') === '#' + targetId);
      });
    }

    if(sections.length){
      const observer = new IntersectionObserver(function(entries){
        const visible = entries
          .filter(function(entry){ return entry.isIntersecting; })
          .sort(function(a, b){ return b.intersectionRatio - a.intersectionRatio; });

        if(visible.length){
          setActiveLink(visible[0].target.id);
        }
      }, {
        rootMargin:'-20% 0px -55% 0px',
        threshold:[0.15, 0.3, 0.5]
      });

      sections.forEach(function(section){ observer.observe(section); });
    }

    navLinks.forEach(function(link){
      link.addEventListener('click', function(){
        navLinks.forEach(function(item){ item.classList.remove('active'); });
        link.classList.add('active');
      });
    });
  })();
</script>
'@

$html = $html.Replace('</head>', "$overrideStyle`r`n</head>")
$html = $html.Replace('<header class="topbar">', "$sidebarMarkup")
$html = $html -replace '<div class="shell topbar-inner">[\s\S]*?</header>\s*', ''
$html = $html -replace '<section class="contact-panel" id="contact"[\s\S]*?</section>\s*', ''
$html = $html.Replace('document.getElementById("openPresent").addEventListener("click", () => {', 'const openPresentBtn = document.getElementById("openPresent"); if(openPresentBtn) openPresentBtn.addEventListener("click", () => {')
$html = $html.Replace('document.getElementById("openEsgGuide").addEventListener("click", openEsgGuide);', 'const openEsgGuideBtn = document.getElementById("openEsgGuide"); if(openEsgGuideBtn) openEsgGuideBtn.addEventListener("click", openEsgGuide);')
$html = $html.Replace('</main>', "</main>`r`n  </div>`r`n</div>")
$html = $html.Replace('</body>', "$enhancerScript`r`n</body>")

Set-Content -LiteralPath $outputPath -Value $html -Encoding UTF8
Write-Output "Generated $outputPath"
