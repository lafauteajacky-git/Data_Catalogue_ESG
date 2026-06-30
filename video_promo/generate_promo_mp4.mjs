import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const workspaceRoot = path.resolve(__dirname, "..");
const projectPath = path.join(__dirname, "project.json");
const framesDir = path.join(__dirname, "frames");
const renderedDir = path.join(__dirname, "rendered");
const debugDir = path.join(__dirname, "debug");

async function loadPlaywright() {
  const pnpmRoot = "C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm";
  const entries = await fs.readdir(pnpmRoot, { withFileTypes: true });
  const playwrightEntry = entries.find(entry => entry.isDirectory() && entry.name.startsWith("playwright@"));
  if (!playwrightEntry) {
    throw new Error("Impossible de localiser Playwright dans le runtime Node.");
  }
  const moduleEntry = path.join(pnpmRoot, playwrightEntry.name, "node_modules", "playwright", "index.js");
  const runtimeRequire = createRequire(moduleEntry);
  return runtimeRequire("playwright");
}

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

function easeInOut(t) {
  return 0.5 - 0.5 * Math.cos(Math.PI * t);
}

async function ensureCleanDir(dirPath) {
  await fs.rm(dirPath, { recursive: true, force: true });
  await fs.mkdir(dirPath, { recursive: true });
}

async function loadProject() {
  return JSON.parse(await fs.readFile(projectPath, "utf8"));
}

function createStaticServer(rootDir) {
  return http.createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const safePath = urlPath === "/" ? "/index.html" : urlPath;
      const absolutePath = path.normalize(path.join(rootDir, safePath));

      if (!absolutePath.startsWith(rootDir)) {
        res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Forbidden");
        return;
      }

      const fileBuffer = await fs.readFile(absolutePath);
      const ext = path.extname(absolutePath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": mimeTypes[ext] || "application/octet-stream",
        "Cache-Control": "no-store"
      });
      res.end(fileBuffer);
    } catch (error) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
    }
  });
}

async function startStaticServer(rootDir, preferredPort) {
  for (let port = preferredPort; port < preferredPort + 20; port += 1) {
    const server = createStaticServer(rootDir);
    try {
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, "127.0.0.1", () => resolve());
      });
      return { server, port };
    } catch (error) {
      server.close();
      if (error && error.code === "EADDRINUSE") continue;
      throw error;
    }
  }
  throw new Error("Aucun port local disponible pour le serveur de rendu.");
}

async function waitForCatalogueReady(page, baseUrl) {
  await page.goto(`${baseUrl}/index.html`, { waitUntil: "load" });
  await page.waitForFunction(
    () =>
      typeof window.applyFilters === "function" &&
      typeof window.resetFilters === "function" &&
      typeof window.selectDataset === "function" &&
      Boolean(document.getElementById("resultsCount")),
    { timeout: 15000 }
  );
  await page.waitForTimeout(700);
}

async function applySceneState(page, state) {
  await page.evaluate(async sceneState => {
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const dispatch = (el, type) => {
      if (el) el.dispatchEvent(new Event(type, { bubbles: true }));
    };
    const setValue = (id, value, eventType = "change") => {
      const el = document.getElementById(id);
      if (!el) return;
      el.value = value ?? "";
      dispatch(el, eventType);
    };

    if (typeof closeDetailOverlay === "function") closeDetailOverlay();
    document.body.style.overflow = "";
    window.scrollTo(0, 0);

    if (typeof resetFilters === "function") {
      resetFilters();
      await sleep(120);
    } else {
      setValue("search", "", "input");
      setValue("riskFilter", "");
      setValue("criticalityFilter", "");
      setValue("hazardFilter", "");
      setValue("subCategoryFilter", "");
      setValue("formatFilter", "");
      setValue("methodFilter", "");
      setValue("economicAccessFilter", "");
      if (typeof applyFilters === "function") applyFilters();
    }

    const frameworkSector = document.getElementById("frameworkSectorSelect");
    const frameworkGeo = document.getElementById("frameworkGeoSelect");
    if (frameworkSector) {
      frameworkSector.value = "tous";
      dispatch(frameworkSector, "change");
    }
    if (frameworkGeo) {
      frameworkGeo.value = "tous";
      dispatch(frameworkGeo, "change");
    }

    if (sceneState.search) setValue("search", sceneState.search, "input");
    if (sceneState.risk) {
      setValue("riskFilter", sceneState.risk);
      await sleep(120);
    }
    if (sceneState.useCase) setValue("criticalityFilter", sceneState.useCase);
    if (sceneState.hazard) setValue("hazardFilter", sceneState.hazard);
    if (sceneState.subCategory) setValue("subCategoryFilter", sceneState.subCategory);
    if (sceneState.format) setValue("formatFilter", sceneState.format);
    if (sceneState.method) setValue("methodFilter", sceneState.method);
    if (sceneState.economic) setValue("economicAccessFilter", sceneState.economic);

    if (typeof applyFilters === "function") {
      applyFilters();
      await sleep(180);
    }

    if (sceneState.select && typeof selectDataset === "function") {
      selectDataset(sceneState.select);
      await sleep(180);
      if (!sceneState.overlay && typeof closeDetailOverlay === "function") closeDetailOverlay();
    }
    if (sceneState.overlay && typeof openDetailOverlay === "function") {
      openDetailOverlay();
      await sleep(180);
    }

    if (frameworkSector && sceneState.frameworkSector) {
      frameworkSector.value = sceneState.frameworkSector;
      dispatch(frameworkSector, "change");
      await sleep(120);
    }
    if (frameworkGeo && sceneState.frameworkGeo) {
      frameworkGeo.value = sceneState.frameworkGeo;
      dispatch(frameworkGeo, "change");
      await sleep(120);
    }

    if (sceneState.section) {
      const target = document.getElementById(sceneState.section);
      if (target) {
        const top =
          Math.max(0, target.getBoundingClientRect().top + window.scrollY - 18) +
          Number(sceneState.scrollOffset || 0);
        window.scrollTo(0, top);
      }
    }

    await sleep(500);
  }, state);

  await page.waitForTimeout(500);
}

async function captureScenes(browser, baseUrl, project) {
  const page = await browser.newPage({
    viewport: project.viewport,
    deviceScaleFactor: 1
  });

  const debugRows = [];

  for (const scene of project.scenes) {
    await waitForCatalogueReady(page, baseUrl);
    await applySceneState(page, scene.state || {});
    const outPath = path.join(framesDir, `${scene.id}.png`);
    await page.screenshot({ path: outPath });

    const debugState = await page.evaluate(() => ({
      scrollY: Math.round(window.scrollY),
      title: document.title,
      overlayVisible: document.getElementById("detailOverlay")?.classList.contains("show") || false,
      activeSidebar: document.querySelector(".catalog-nav a.active")?.getAttribute("href") || "",
      resultsText: document.getElementById("resultsCount")?.textContent || ""
    }));
    debugRows.push({ id: scene.id, ...debugState });
  }

  await page.close();
  await fs.writeFile(
    path.join(debugDir, "capture-report.json"),
    JSON.stringify(debugRows, null, 2),
    "utf8"
  );
  return debugRows;
}

async function imageToDataUrl(imagePath) {
  const buffer = await fs.readFile(imagePath);
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

function buildComposerHtml(project, scenes) {
  const payload = JSON.stringify({ ...project, scenes });

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${project.title}</title>
  <style>
    :root{
      --ink:#061A2D;
      --ink-2:#102F4A;
      --peach:#F1A986;
      --cream:#F8F4EF;
      --line:rgba(255,255,255,.18);
      --shadow:0 28px 70px rgba(0,0,0,.22);
    }
    html,body{
      margin:0;
      background:radial-gradient(circle at top left, rgba(241,169,134,.22), transparent 32%), #09131f;
      overflow:hidden;
      width:100%;
      height:100%;
      font-family:"Segoe UI", Arial, sans-serif;
    }
    canvas{
      display:block;
      width:${project.viewport.width}px;
      height:${project.viewport.height}px;
      margin:0 auto;
      background:#fff;
    }
  </style>
</head>
<body>
  <canvas id="promo" width="${project.viewport.width}" height="${project.viewport.height}"></canvas>
  <script>
    const project = ${payload};
    const canvas = document.getElementById("promo");
    const ctx = canvas.getContext("2d");
    const transitionMs = project.transition_ms;
    const fps = project.fps;
    const sceneTimeline = [];

    function easeInOut(t){
      return 0.5 - 0.5 * Math.cos(Math.PI * t);
    }
    function lerp(a, b, t){
      return a + (b - a) * t;
    }
    function clamp(v, min, max){
      return Math.max(min, Math.min(max, v));
    }

    function buildTimeline(){
      let time = 0;
      project.scenes.forEach((scene, index) => {
        const hold = scene.hold_ms;
        sceneTimeline.push({
          type: "hold",
          sceneIndex: index,
          start: time,
          end: time + hold
        });
        time += hold;
        if(index < project.scenes.length - 1){
          sceneTimeline.push({
            type: "transition",
            sceneIndex: index,
            start: time,
            end: time + transitionMs
          });
          time += transitionMs;
        }
      });
      return time;
    }

    function drawScene(scene, alpha, frameProgress, options = {}){
      const image = scene.image;
      const zoom = lerp(scene.zoom_from || 1, scene.zoom_to || 1.02, frameProgress);
      const drawWidth = canvas.width * zoom;
      const drawHeight = canvas.height * zoom;
      const x = (canvas.width - drawWidth) / 2 + (options.offsetX || 0);
      const y = (canvas.height - drawHeight) / 2 + (options.offsetY || 0);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(image, x, y, drawWidth, drawHeight);

      const topFade = ctx.createLinearGradient(0, 0, 0, canvas.height);
      topFade.addColorStop(0, "rgba(6,26,45,.12)");
      topFade.addColorStop(0.35, "rgba(6,26,45,.02)");
      topFade.addColorStop(1, "rgba(6,26,45,.10)");
      ctx.fillStyle = topFade;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.restore();
    }

    function drawScrim(alpha){
      ctx.save();
      ctx.globalAlpha = alpha;
      const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
      gradient.addColorStop(0, "rgba(6,26,45,.18)");
      gradient.addColorStop(1, "rgba(6,26,45,.52)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }

    function drawLabel(scene, alpha){
      const boxX = 40;
      const boxY = canvas.height - 160;
      const boxW = 560;
      const boxH = 104;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(6,26,45,.72)";
      roundRect(boxX, boxY, boxW, boxH, 24);
      ctx.fill();

      ctx.strokeStyle = "rgba(255,255,255,.12)";
      ctx.lineWidth = 1;
      roundRect(boxX, boxY, boxW, boxH, 24);
      ctx.stroke();

      ctx.fillStyle = "#F1A986";
      ctx.font = "700 13px Segoe UI";
      ctx.letterSpacing = "0.12em";
      ctx.fillText("PARCOURS UTILISATEUR", boxX + 22, boxY + 28);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 32px Segoe UI";
      ctx.fillText(scene.label, boxX + 22, boxY + 64);

      ctx.fillStyle = "rgba(255,255,255,.78)";
      ctx.font = "500 18px Segoe UI";
      wrapText(scene.subLabel, boxX + 22, boxY + 90, boxW - 44, 24);
      ctx.restore();
    }

    function wrapText(text, x, y, maxWidth, lineHeight){
      const words = String(text || "").split(" ");
      let line = "";
      for (const word of words){
        const testLine = line ? line + " " + word : word;
        const width = ctx.measureText(testLine).width;
        if(width > maxWidth && line){
          ctx.fillText(line, x, y);
          line = word;
          y += lineHeight;
        } else {
          line = testLine;
        }
      }
      if(line) ctx.fillText(line, x, y);
    }

    function roundRect(x, y, width, height, radius){
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + width - radius, y);
      ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
      ctx.lineTo(x + width, y + height - radius);
      ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
      ctx.lineTo(x + radius, y + height);
      ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
    }

    function drawCursor(x, y, clickProgress){
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "rgba(0,0,0,.25)";
      ctx.beginPath();
      ctx.moveTo(4, 4);
      ctx.lineTo(4, 34);
      ctx.lineTo(20, 24);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = "#061A2D";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 30);
      ctx.lineTo(16, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if(clickProgress !== null){
        const radius = lerp(16, 40, clickProgress);
        ctx.strokeStyle = "rgba(241,169,134," + (0.85 - clickProgress * 0.85) + ")";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(2, 4, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    function sceneForTime(ms){
      return sceneTimeline.find(item => ms >= item.start && ms <= item.end) || sceneTimeline[sceneTimeline.length - 1];
    }

    function renderScrollTransition(current, next, p){
      const direction = (next.scrollY || 0) >= (current.scrollY || 0) ? 1 : -1;
      const travel = canvas.height * 0.84;
      const currentOffset = -direction * travel * p;
      const nextOffset = direction * travel * (1 - p);
      drawScene(current, 1, 1, { offsetY: currentOffset });
      drawScene(next, 1, 0, { offsetY: nextOffset });
      drawScrim(0.10 + 0.08 * p);
    }

    function renderFocusTransition(current, next, p){
      drawScene(current, 1, 1, { offsetY: -18 * p });
      drawScene(next, 0.25 + 0.75 * p, p, { offsetY: 16 * (1 - p) });
    }

    function renderOverlayTransition(current, next, p){
      drawScene(current, 1, 1);
      drawScrim(0.16 + 0.28 * p);
      const overlayLift = 70 * (1 - p);
      drawScene(next, 0.18 + 0.82 * p, p, { offsetY: overlayLift });
    }

    function renderFrame(ms, totalDuration){
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const slot = sceneForTime(ms);
      if(!slot) return;

      if(slot.type === "hold"){
        const scene = project.scenes[slot.sceneIndex];
        const local = clamp((ms - slot.start) / Math.max(1, slot.end - slot.start), 0, 1);
        drawScene(scene, 1, local);
        const labelFade = clamp(Math.min(local * 3, (1 - local) * 3, 1), 0, 1);
        drawLabel(scene, labelFade);
        const clickProgress = scene.click && (ms - slot.start) < 420
          ? clamp((ms - slot.start) / 420, 0, 1)
          : null;
        drawCursor(scene.cursor[0], scene.cursor[1], clickProgress);
      } else {
        const current = project.scenes[slot.sceneIndex];
        const next = project.scenes[slot.sceneIndex + 1];
        const rawProgress = clamp((ms - slot.start) / Math.max(1, slot.end - slot.start), 0, 1);
        const p = easeInOut(rawProgress);
        const transitionMode = current.transition_to_next || "scroll";
        if(transitionMode === "overlay"){
          renderOverlayTransition(current, next, p);
        } else if(transitionMode === "focus"){
          renderFocusTransition(current, next, p);
        } else {
          renderScrollTransition(current, next, p);
        }
        drawLabel(next, 0.22 + 0.78 * p);
        drawCursor(
          lerp(current.cursor[0], next.cursor[0], p),
          lerp(current.cursor[1], next.cursor[1], p),
          null
        );
      }

      ctx.save();
      const cornerGlow = ctx.createRadialGradient(canvas.width * 0.88, canvas.height * 0.12, 30, canvas.width * 0.88, canvas.height * 0.12, 260);
      cornerGlow.addColorStop(0, "rgba(241,169,134,.18)");
      cornerGlow.addColorStop(1, "rgba(241,169,134,0)");
      ctx.fillStyle = cornerGlow;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();

      if(ms > totalDuration - 900){
        const outro = clamp((ms - (totalDuration - 900)) / 900, 0, 1);
        ctx.save();
        ctx.globalAlpha = outro * 0.82;
        ctx.fillStyle = "#061A2D";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = outro;
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "700 52px Segoe UI";
        ctx.fillText("AURIA ADVISORY", 80, canvas.height / 2 - 10);
        ctx.fillStyle = "#F1A986";
        ctx.font = "600 22px Segoe UI";
        ctx.fillText("Catalogue ESG, climat et nature risk", 82, canvas.height / 2 + 34);
        ctx.restore();
      }
    }

    async function preloadImages(){
      await Promise.all(project.scenes.map(scene => new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          scene.image = img;
          resolve();
        };
        img.onerror = reject;
        img.src = scene.imageSrc;
      })));
    }

    window.renderPromoVideo = async function(){
      await preloadImages();
      const totalDuration = buildTimeline();
      renderFrame(0, totalDuration);

      const candidates = [
        "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
        "video/mp4;codecs=avc1.42E01E",
        "video/mp4;codecs=avc1",
        "video/mp4"
      ];
      const mimeType = candidates.find(type => MediaRecorder.isTypeSupported(type)) || "video/mp4";
      const stream = canvas.captureStream(fps);
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: project.video_bits_per_second
      });
      const chunks = [];
      recorder.ondataavailable = event => {
        if(event.data && event.data.size) chunks.push(event.data);
      };
      const stopped = new Promise(resolve => recorder.onstop = resolve);

      recorder.start(200);
      const startedAt = performance.now();

      await new Promise(resolve => {
        function tick(now){
          const elapsed = now - startedAt;
          renderFrame(Math.min(elapsed, totalDuration), totalDuration);
          if(elapsed < totalDuration + 40){
            requestAnimationFrame(tick);
          } else {
            recorder.stop();
            resolve();
          }
        }
        requestAnimationFrame(tick);
      });

      await stopped;

      const blob = new Blob(chunks, { type: "video/mp4" });
      const array = new Uint8Array(await blob.arrayBuffer());
      const chunkSize = 0x8000;
      let binary = "";
      for(let index = 0; index < array.length; index += chunkSize){
        binary += String.fromCharCode(...array.subarray(index, index + chunkSize));
      }

      return {
        mimeType,
        size: blob.size,
        base64: btoa(binary)
      };
    };
  </script>
</body>
</html>`;
}

async function renderVideo(browser, project, captureRows) {
  const scenes = [];
  for (const scene of project.scenes) {
    const captured = captureRows.find(row => row.id === scene.id) || {};
    scenes.push({
      ...scene,
      scrollY: captured.scrollY || 0,
      resultsText: captured.resultsText || "",
      imageSrc: await imageToDataUrl(path.join(framesDir, `${scene.id}.png`))
    });
  }

  const composerHtml = buildComposerHtml(project, scenes);
  await fs.writeFile(path.join(debugDir, "composer-preview.html"), composerHtml, "utf8");

  const page = await browser.newPage({
    viewport: project.viewport,
    deviceScaleFactor: 1
  });
  await page.setContent(composerHtml, { waitUntil: "load" });
  const videoResult = await page.evaluate(async () => await window.renderPromoVideo());
  await page.close();

  const outPath = path.join(renderedDir, project.output_file);
  await fs.writeFile(outPath, Buffer.from(videoResult.base64, "base64"));
  await fs.writeFile(
    path.join(debugDir, "render-report.json"),
    JSON.stringify(
      {
        mimeType: videoResult.mimeType,
        size: videoResult.size,
        output: outPath
      },
      null,
      2
    ),
    "utf8"
  );

  return outPath;
}

async function main() {
  const project = await loadProject();
  const { chromium } = await loadPlaywright();
  await ensureCleanDir(framesDir);
  await ensureCleanDir(renderedDir);
  await ensureCleanDir(debugDir);

  const { server, port } = await startStaticServer(workspaceRoot, project.server_port);
  const baseUrl = `http://127.0.0.1:${port}`;

  const browser = await chromium.launch({
    headless: true,
    executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
  });

  try {
    const captureRows = await captureScenes(browser, baseUrl, project);
    const outputPath = await renderVideo(browser, project, captureRows);
    console.log(outputPath);
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
