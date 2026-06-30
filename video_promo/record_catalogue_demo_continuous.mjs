import fs from "node:fs";
import fsp from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const workspaceRoot = path.resolve(__dirname, "..");
const projectPath = path.join(__dirname, "continuous_demo_project.json");

const browserCandidates = [
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe"
];

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".webm": "video/webm",
  ".mp4": "video/mp4"
};

let frameRecorder = null;

async function wait(ms) {
  if (!frameRecorder || ms <= 0) {
    await new Promise(resolve => setTimeout(resolve, ms));
    return;
  }

  const frameDuration = 1000 / frameRecorder.fps;
  const frameCount = Math.max(1, Math.round(ms / frameDuration));
  const sleepPerFrame = Math.max(1, Math.round(ms / frameCount));

  for (let i = 0; i < frameCount; i += 1) {
    await captureFrame(frameRecorder.page);
    await new Promise(resolve => setTimeout(resolve, sleepPerFrame));
  }
}

function ensureDirSync(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

async function captureFrame(page) {
  if (!frameRecorder) return;
  const filename = `frame_${String(frameRecorder.index).padStart(5, "0")}.png`;
  const framePath = path.join(frameRecorder.framesDir, filename);
  await page.screenshot({
    path: framePath,
    type: "png"
  });
  frameRecorder.index += 1;
}

async function loadProject() {
  return JSON.parse(await fsp.readFile(projectPath, "utf8"));
}

async function loadPlaywright() {
  const pnpmRoot = "C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm";
  const entries = await fsp.readdir(pnpmRoot, { withFileTypes: true });
  const playwrightEntry = entries.find(entry => entry.isDirectory() && entry.name.startsWith("playwright@"));
  if (!playwrightEntry) {
    throw new Error("Playwright introuvable dans le runtime Node.");
  }
  const moduleEntry = path.join(pnpmRoot, playwrightEntry.name, "node_modules", "playwright", "index.js");
  const runtimeRequire = createRequire(moduleEntry);
  return runtimeRequire("playwright");
}

function resolveLocalFfmpeg() {
  const localPackagePath = path.join(__dirname, "package.json");
  if (!fs.existsSync(localPackagePath)) return null;
  try {
    const localRequire = createRequire(localPackagePath);
    return localRequire("ffmpeg-static");
  } catch {
    return null;
  }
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

      const buffer = await fsp.readFile(absolutePath);
      const ext = path.extname(absolutePath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": mimeTypes[ext] || "application/octet-stream",
        "Cache-Control": "no-store"
      });
      res.end(buffer);
    } catch {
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
      if (error?.code === "EADDRINUSE") continue;
      throw error;
    }
  }
  throw new Error("Impossible de démarrer le serveur local de démonstration.");
}

function getBrowserLaunchOptions(executablePath) {
  if (executablePath) {
    return {
      headless: true,
      executablePath,
      args: ["--autoplay-policy=no-user-gesture-required"]
    };
  }

  return {
    headless: true,
    channel: "msedge",
    args: ["--autoplay-policy=no-user-gesture-required"]
  };
}

async function injectPresentationLayer(page) {
  await page.addStyleTag({
    content: `
      * { scroll-behavior: auto !important; }
      #demo-cursor {
        position: fixed;
        width: 18px;
        height: 18px;
        border-radius: 999px;
        background: #f4d3c3;
        border: 2px solid #dc8056;
        box-shadow: 0 0 0 8px rgba(220,128,86,.16), 0 14px 34px rgba(44,52,70,.12);
        pointer-events: none;
        z-index: 999999;
        transform: translate(-50%, -50%);
        transition: transform .08s linear;
      }
      #demo-cursor.is-clicking {
        transform: translate(-50%, -50%) scale(.88);
      }
      .demo-ripple {
        position: fixed;
        width: 22px;
        height: 22px;
        border-radius: 999px;
        border: 2px solid rgba(220,128,86,.92);
        pointer-events: none;
        z-index: 999998;
        transform: translate(-50%, -50%) scale(.55);
        animation: demo-ripple .62s ease-out forwards;
      }
      @keyframes demo-ripple {
        0% { opacity: 1; transform: translate(-50%, -50%) scale(.55); }
        100% { opacity: 0; transform: translate(-50%, -50%) scale(3.2); }
      }
      #demo-outro {
        position: fixed;
        inset: 0;
        display: grid;
        place-items: center;
        background:
          radial-gradient(circle at 78% 28%, rgba(220,128,86,.18), transparent 22%),
          linear-gradient(180deg, rgba(248,245,240,0), rgba(248,245,240,0));
        opacity: 0;
        pointer-events: none;
        z-index: 999996;
        transition: opacity .9s ease, background .9s ease;
      }
      #demo-outro.active {
        opacity: 1;
        background:
          radial-gradient(circle at 78% 28%, rgba(220,128,86,.18), transparent 22%),
          linear-gradient(180deg, rgba(248,245,240,.98), rgba(248,245,240,1));
      }
      #demo-outro .outro-shell {
        display: grid;
        gap: 10px;
        justify-items: center;
        text-align: center;
      }
      #demo-outro .outro-mark {
        font: 700 68px/.92 Georgia, serif;
        letter-spacing: .04em;
        color: #24344d;
      }
      #demo-outro .outro-sub {
        font: 700 22px/1.1 "DM Sans", "Segoe UI", sans-serif;
        letter-spacing: .38em;
        text-transform: uppercase;
        color: #dc8056;
        padding-left: .38em;
      }
    `
  });

  await page.evaluate(() => {
    const cursor = document.createElement("div");
    cursor.id = "demo-cursor";
    cursor.style.left = "160px";
    cursor.style.top = "120px";
    document.body.appendChild(cursor);

    const outro = document.createElement("div");
    outro.id = "demo-outro";
    outro.innerHTML = `
      <div class="outro-shell">
        <div class="outro-mark">AURIA</div>
        <div class="outro-sub">Advisory</div>
      </div>
    `;
    document.body.appendChild(outro);
  });
}

async function setCaption(page, caption) {
  await page.evaluate(data => {
    const node = document.getElementById("demo-caption");
    if (!node) return;
    node.innerHTML = `
      <p class="eyebrow">${data.eyebrow}</p>
      <p class="title">${data.title}</p>
      <p class="body">${data.body}</p>
    `;
  }, caption);
}

async function hideCaption(page) {
  await page.evaluate(() => {
    const node = document.getElementById("demo-caption");
    if (!node) return;
    node.style.opacity = "0";
    node.style.transform = "translateY(-10px)";
  });
}

async function showCaption(page) {
  await page.evaluate(() => {
    const node = document.getElementById("demo-caption");
    if (!node) return;
    node.style.opacity = "1";
    node.style.transform = "translateY(0)";
  });
}

async function getCursorPosition(page) {
  return page.evaluate(() => {
    const cursor = document.getElementById("demo-cursor");
    return {
      x: Number(cursor?.style.left?.replace("px", "")) || 0,
      y: Number(cursor?.style.top?.replace("px", "")) || 0
    };
  });
}

async function moveCursor(page, x, y, options = {}) {
  const start = await getCursorPosition(page);
  const steps = options.steps ?? 24;
  const duration = options.duration ?? 700;
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const ease = 1 - Math.pow(1 - t, 2);
    const currentX = start.x + (x - start.x) * ease;
    const currentY = start.y + (y - start.y) * ease;
    await page.mouse.move(currentX, currentY);
    await page.evaluate(({ currentX, currentY }) => {
      const cursor = document.getElementById("demo-cursor");
      if (!cursor) return;
      cursor.style.left = `${currentX}px`;
      cursor.style.top = `${currentY}px`;
    }, { currentX, currentY });
    await wait(Math.max(12, Math.round(duration / steps)));
  }
}

async function clickAt(page, x, y) {
  await moveCursor(page, x, y, { duration: 460, steps: 16 });
  await page.evaluate(({ x, y }) => {
    const cursor = document.getElementById("demo-cursor");
    if (cursor) cursor.classList.add("is-clicking");
    const ripple = document.createElement("div");
    ripple.className = "demo-ripple";
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    document.body.appendChild(ripple);
    setTimeout(() => {
      cursor?.classList.remove("is-clicking");
      ripple.remove();
    }, 640);
  }, { x, y });
  await page.mouse.click(x, y, { delay: 70 });
  await wait(420);
}

async function clickSelector(page, selector) {
  const locator = page.locator(selector).first();
  await locator.waitFor({ state: "visible", timeout: 15000 });
  const box = await locator.boundingBox();
  if (!box) throw new Error(`Bounding box introuvable pour ${selector}`);
  await clickAt(page, box.x + box.width / 2, box.y + box.height / 2);
}

async function selectOptionWithPointer(page, selector, value) {
  await clickSelector(page, selector);
  await page.selectOption(selector, value);
  await wait(550);
}

async function clickFirstVisibleDataset(page) {
  const selector = await page.evaluate(() => {
    const rows = [...document.querySelectorAll("#cards .list-row, #cards .dataset-card")];
    const candidate = rows.find(node => {
      const rect = node.getBoundingClientRect();
      return rect.height > 20 && rect.top >= 120 && rect.bottom <= window.innerHeight - 80;
    }) || rows[0];
    return candidate?.getAttribute("data-id") || "";
  });

  if (!selector) {
    throw new Error("Aucun dataset visible à cliquer dans le catalogue.");
  }

  await clickSelector(page, `[data-id="${selector}"]`);
  return selector;
}

async function clickDatasetById(page, datasetId) {
  await page.evaluate(id => {
    const row = document.querySelector(`[data-id="${id}"]`);
    row?.scrollIntoView({ block: "center", behavior: "instant" });
  }, datasetId);
  await wait(180);
  await clickSelector(page, `[data-id="${datasetId}"]`);
}

async function prepareCatalogueResults(page) {
  await page.evaluate(() => {
    const displayLimit = document.getElementById("displayLimit");
    if (displayLimit) {
      displayLimit.value = "50";
      displayLimit.dispatchEvent(new Event("change", { bubbles: true }));
    }

    const ascOption = [...document.querySelectorAll(".sort-option")]
      .find(node => node.dataset.field === "nom_dataset" && node.dataset.dir === "asc");

    if (ascOption && typeof activateSortOption === "function") {
      activateSortOption(ascOption);
      return;
    }

    if (typeof app !== "undefined") {
      app.sortField = "nom_dataset";
      app.sortDir = "asc";
      const sortLabel = document.getElementById("sortLabel");
      if (sortLabel) sortLabel.textContent = "Nom A → Z";
      if (typeof applyFilters === "function") applyFilters();
    }
  });
  await wait(350);
}

async function sweepResultsToDataset(page, datasetId, duration = 2000) {
  const targetY = await page.evaluate(id => {
    const row = document.querySelector(`[data-id="${id}"]`);
    if (!row) return window.scrollY;
    const rect = row.getBoundingClientRect();
    return Math.max(0, Math.round(window.scrollY + rect.top - 180));
  }, datasetId);
  await smoothScroll(page, targetY, duration, 28);
}

async function sweepSection(page, selector, duration = 2000, travel = 260) {
  await smoothScrollToSelector(page, selector, 24, Math.round(duration * 0.52));
  await wait(100);
  await smoothScroll(page, await page.evaluate(() => window.scrollY) + travel, Math.round(duration * 0.48), 18);
}

async function showOutro(page) {
  await hideCaption(page);
  await page.evaluate(() => {
    const cursor = document.getElementById("demo-cursor");
    if (cursor) cursor.style.opacity = "0";
    const outro = document.getElementById("demo-outro");
    outro?.classList.add("active");
  });
  await wait(1800);
}

async function closeDetailOverlayForDemo(page) {
  await clickSelector(page, "#closeDetailOverlay");

  try {
    await page.waitForFunction(() => {
      const overlay = document.getElementById("detailOverlay");
      return overlay && !overlay.classList.contains("show") && overlay.getAttribute("aria-hidden") === "true";
    }, { timeout: 1500 });
  } catch {
    await page.keyboard.press("Escape").catch(() => {});
    await wait(180);
    await page.evaluate(() => {
      if (typeof window.closeDetailOverlay === "function") {
        window.closeDetailOverlay();
      } else {
        const overlay = document.getElementById("detailOverlay");
        if (overlay) {
          overlay.classList.remove("show");
          overlay.setAttribute("aria-hidden", "true");
        }
        document.body.style.overflow = "";
      }
    });
    await page.waitForFunction(() => {
      const overlay = document.getElementById("detailOverlay");
      return overlay && !overlay.classList.contains("show") && overlay.getAttribute("aria-hidden") === "true";
    }, { timeout: 1500 });
  }

  await wait(260);
}

async function saveDebugFrame(page, outputDir, name) {
  const debugDir = path.join(outputDir, "debug_frames");
  ensureDirSync(debugDir);
  await page.screenshot({ path: path.join(debugDir, `${name}.png`) });
}

async function smoothScroll(page, targetY, duration = 1200, steps = 30) {
  const startY = await page.evaluate(() => window.scrollY);
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const ease = 0.5 - 0.5 * Math.cos(Math.PI * t);
    const y = Math.round(startY + (targetY - startY) * ease);
    await page.evaluate(nextY => window.scrollTo(0, nextY), y);
    await wait(Math.max(14, Math.round(duration / steps)));
  }
}

async function smoothScrollToSelector(page, selector, offset = 40, duration = 1400) {
  const targetY = await page.evaluate(
    ({ selector, offset }) => {
      const node = document.querySelector(selector);
      if (!node) return window.scrollY;
      const rect = node.getBoundingClientRect();
      return Math.max(0, Math.round(window.scrollY + rect.top - offset));
    },
    { selector, offset }
  );
  await smoothScroll(page, targetY, duration);
}

async function smoothScrollContainer(page, selector, target, duration = 2400, steps = 28) {
  const start = await page.locator(selector).evaluate(node => node.scrollTop);
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const ease = 0.5 - 0.5 * Math.cos(Math.PI * t);
    const value = Math.round(start + (target - start) * ease);
    await page.locator(selector).evaluate((node, scrollTop) => {
      node.scrollTop = scrollTop;
    }, value);
    await wait(Math.max(14, Math.round(duration / steps)));
  }
}

async function warmupPage(page, baseUrl) {
  await page.route(/^https?:\/\//, route => {
    const url = route.request().url();
    if (url.startsWith(baseUrl)) return route.continue();
    return route.abort();
  });
  await page.goto(`${baseUrl}/index.html`, { waitUntil: "load" });
  await page.waitForFunction(
    () =>
      typeof window.applyFilters === "function" &&
      typeof window.resetFilters === "function" &&
      Boolean(document.getElementById("resultsCount")) &&
      document.querySelectorAll("#riskFilter option").length > 1,
    { timeout: 20000 }
  );
  await page.addStyleTag({
    content: `
      .dataset-card, .list-row, .framework-card, .stat-tile, .chart-card, .glossary-card {
        transition: none !important;
      }
    `
  });
  await page.evaluate(() => {
    if (typeof window.closeDetailOverlay === "function") window.closeDetailOverlay();
    if (typeof window.resetFilters === "function") window.resetFilters();
    const frameworkSector = document.getElementById("frameworkSectorSelect");
    const frameworkGeo = document.getElementById("frameworkGeoSelect");
    if (frameworkSector) frameworkSector.value = "tous";
    if (frameworkGeo) frameworkGeo.value = "tous";
    frameworkSector?.dispatchEvent(new Event("change", { bubbles: true }));
    frameworkGeo?.dispatchEvent(new Event("change", { bubbles: true }));
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(900);
}

async function recordContinuousDemo(playwright, project, browserExecutable) {
  const outputDir = path.join(__dirname, project.outputDir);
  const rawDir = path.join(outputDir, project.rawDir);
  ensureDirSync(outputDir);
  await fsp.rm(rawDir, { recursive: true, force: true });
  ensureDirSync(rawDir);

  const { server, port } = await startStaticServer(workspaceRoot, 4187);
  const baseUrl = `http://127.0.0.1:${port}`;
  const launchOptions = getBrowserLaunchOptions(browserExecutable);
  const browser = await playwright.chromium.launch(launchOptions);

  try {
    const context = await browser.newContext({
      viewport: project.viewport,
      colorScheme: "light",
      recordVideo: {
        dir: rawDir,
        size: project.viewport
      }
    });

    const page = await context.newPage();
    page.on("pageerror", error => console.error("PAGEERROR", error.message));
    page.on("console", msg => {
      if (msg.type() === "error") console.error("CONSOLE", msg.text());
    });

    await warmupPage(page, baseUrl);
    await injectPresentationLayer(page);
    frameRecorder = {
      page,
      framesDir: rawDir,
      fps: 25,
      index: 0
    };
    await setCaption(page, project.captions.intro);
    await wait(900);

    await moveCursor(page, 260, 180, { duration: 560, steps: 18 });
    await wait(160);
    await smoothScroll(page, 200, 650, 14);
    await wait(120);
    await smoothScrollToSelector(page, "#catalog-workspace", 26, 900);
    await wait(220);

    await setCaption(page, project.captions.filters);
    await selectOptionWithPointer(page, "#riskFilter", project.riskFocus);
    await prepareCatalogueResults(page);
    await wait(220);

    await setCaption(page, project.captions.results);
    await sweepResultsToDataset(page, project.datasetFocusId, 2000);
    await wait(120);

    await setCaption(page, project.captions.overlay);
    await clickDatasetById(page, project.datasetFocusId);
    console.log(`Overlay dataset opened: ${project.datasetFocusId}`);
    await wait(220);
    await smoothScrollContainer(page, "#detailPanel", 620, 2000, 20);
    await wait(120);
    await smoothScrollContainer(page, "#detailPanel", 1020, 1000, 12);
    await wait(120);
    await closeDetailOverlayForDemo(page);
    await wait(240);
    await saveDebugFrame(page, outputDir, "after_overlay_close");
    await setCaption(page, project.captions.stats);
    await showCaption(page);
    await sweepSection(page, "#statistiques", 4000, 280);
    await wait(120);
    await saveDebugFrame(page, outputDir, "stats_section");

    await setCaption(page, project.captions.glossary);
    await sweepSection(page, "#glossaire-esg", 4000, 240);
    await wait(120);
    await saveDebugFrame(page, outputDir, "glossary_section");

    await setCaption(page, project.captions.frameworks);
    await sweepSection(page, "#cadres-reglementaires", 4000, 240);
    await wait(180);
    await saveDebugFrame(page, outputDir, "frameworks_section");

    await showOutro(page);
    await saveDebugFrame(page, outputDir, "outro_screen");
    await wait(600);
    frameRecorder = null;
    await context.close();
    return { framesDir: rawDir, baseUrl, server };
  } finally {
    frameRecorder = null;
    await browser.close();
  }
}

async function transcodeWebmToMp4(playwright, project, browserExecutable, inputWebmPath, baseUrl) {
  const outputDir = path.join(__dirname, project.outputDir);
  const outputMp4Path = path.join(outputDir, project.outputMp4);
  const ffmpegPath = resolveLocalFfmpeg();

  if (ffmpegPath && fs.existsSync(ffmpegPath)) {
    await new Promise((resolve, reject) => {
      const args = [
        "-y",
        "-i", inputWebmPath,
        "-t", "32",
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-crf", "23",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        "-an",
        outputMp4Path
      ];
      const child = spawn(ffmpegPath, args, {
        cwd: __dirname,
        stdio: ["ignore", "pipe", "pipe"]
      });

      let stderr = "";
      child.stderr.on("data", chunk => {
        stderr += chunk.toString();
      });
      child.on("error", reject);
      child.on("close", code => {
        if (code === 0 && fs.existsSync(outputMp4Path) && fs.statSync(outputMp4Path).size > 0) {
          console.log(`FFmpeg output saved: ${outputMp4Path}`);
          resolve();
          return;
        }
        reject(new Error(`FFmpeg conversion failed (code ${code}). ${stderr}`));
      });
    });

    return outputMp4Path;
  }

  const launchOptions = getBrowserLaunchOptions(browserExecutable);
  const browser = await playwright.chromium.launch(launchOptions);

  try {
    const page = await browser.newPage({
      viewport: project.viewport,
      colorScheme: "light"
    });

    const relativeVideoPath = path.relative(workspaceRoot, inputWebmPath).replace(/\\/g, "/");
    const inputUrl = `${baseUrl}/${relativeVideoPath}`;
    const html = `<!doctype html>
      <html lang="fr">
      <head><meta charset="utf-8"><title>Transcode</title></head>
      <body style="margin:0;background:#fff;">
        <video id="source" src="${inputUrl}" muted playsinline preload="auto" style="display:none"></video>
        <canvas id="stage" width="${project.viewport.width}" height="${project.viewport.height}" style="display:none"></canvas>
      </body>
      </html>`;

    console.log(`Transcode input: ${inputUrl}`);
    await page.setContent(html, { waitUntil: "load" });
    const mimeType = await page.evaluate(() => {
      const candidates = [
        "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
        "video/mp4",
        "video/webm;codecs=vp9,opus",
        "video/webm"
      ];
      return candidates.find(type => MediaRecorder.isTypeSupported(type)) || "";
    });

    if (!mimeType.startsWith("video/mp4")) {
      throw new Error(`La conversion MP4 n'est pas supportée par MediaRecorder sur ce navigateur. Support détecté: ${mimeType || "aucun"}`);
    }
    console.log(`Transcode mimeType: ${mimeType}`);

    const result = await page.evaluate(async ({ mimeType, fps }) => {
      const video = document.getElementById("source");
      const canvas = document.getElementById("stage");
      const ctx = canvas.getContext("2d");
      const chunks = [];

      await new Promise((resolve, reject) => {
        const onError = () => reject(new Error("Lecture WEBM impossible."));
        video.addEventListener("error", onError, { once: true });
        video.addEventListener("loadedmetadata", () => resolve(), { once: true });
        video.load();
      });

      const stream = canvas.captureStream(fps);
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 8_500_000
      });

      recorder.ondataavailable = event => {
        if (event.data && event.data.size) chunks.push(event.data);
      };

      const stopPromise = new Promise(resolve => {
        recorder.onstop = async () => {
          const blob = new Blob(chunks, { type: mimeType });
          const buffer = await blob.arrayBuffer();
          let binary = "";
          const bytes = new Uint8Array(buffer);
          const chunkSize = 0x8000;
          for (let i = 0; i < bytes.length; i += chunkSize) {
            const slice = bytes.subarray(i, i + chunkSize);
            binary += String.fromCharCode(...slice);
          }
          resolve({
            base64: btoa(binary),
            chunkCount: chunks.length,
            byteLength: bytes.length
          });
        };
      });

      let rafId = 0;
      const draw = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        if (!video.paused && !video.ended) rafId = requestAnimationFrame(draw);
      };

      recorder.start();
      video.currentTime = 0;
      await video.play();
      draw();

      await new Promise(resolve => {
        video.addEventListener("ended", resolve, { once: true });
      });

      cancelAnimationFrame(rafId);
      recorder.requestData();
      recorder.stop();
      return stopPromise;
    }, { mimeType, fps: 30 });

    console.log(`Transcode chunks: ${result.chunkCount}`);
    console.log(`Transcode byteLength: ${result.byteLength}`);
    const buffer = Buffer.from(result.base64, "base64");
    await fsp.writeFile(outputMp4Path, buffer);
    console.log(`Transcode output saved: ${outputMp4Path}`);
    return outputMp4Path;
  } finally {
    await browser.close();
  }
}

async function encodeFrames(project, framesDir) {
  const outputDir = path.join(__dirname, project.outputDir);
  const outputWebmPath = path.join(outputDir, project.outputWebm);
  const outputMp4Path = path.join(outputDir, project.outputMp4);
  const ffmpegPath = resolveLocalFfmpeg();

  if (!ffmpegPath || !fs.existsSync(ffmpegPath)) {
    throw new Error("FFmpeg local introuvable pour l'encodage image par image.");
  }

  const framePattern = path.join(framesDir, "frame_%05d.png");
  const runFfmpeg = args => new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, args, {
      cwd: __dirname,
      stdio: ["ignore", "pipe", "pipe"]
    });

    let stderr = "";
    child.stderr.on("data", chunk => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", code => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`FFmpeg conversion failed (code ${code}). ${stderr}`));
    });
  });

  await runFfmpeg([
    "-y",
    "-framerate", "25",
    "-i", framePattern,
    "-c:v", "libvpx-vp9",
    "-pix_fmt", "yuv420p",
    outputWebmPath
  ]);

  await runFfmpeg([
    "-y",
    "-framerate", "25",
    "-i", framePattern,
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-crf", "20",
    "-pix_fmt", "yuv420p",
    "-movflags", "+faststart",
    outputMp4Path
  ]);

  console.log(`WEBM output saved: ${outputWebmPath}`);
  console.log(`MP4 output saved: ${outputMp4Path}`);
  return { outputWebmPath, outputMp4Path };
}

async function main() {
  const project = await loadProject();
  const playwright = await loadPlaywright();
  const browserExecutable = browserCandidates.find(candidate => fs.existsSync(candidate));

  let server;
  try {
    console.log("Mode full: capture image par image + encodage");
    const result = await recordContinuousDemo(playwright, project, browserExecutable);
    server = result.server;
    console.log(`Frames captured in: ${result.framesDir}`);

    const outputs = await encodeFrames(project, result.framesDir);
    console.log(`WEBM: ${outputs.outputWebmPath}`);
    console.log(`MP4: ${outputs.outputMp4Path}`);
  } finally {
    if (server) {
      await new Promise(resolve => server.close(() => resolve()));
    }
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
