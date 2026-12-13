const recordings = [
  {
    label: "riding a horse",
    prompt: "a man in a plaid shirt and jeans riding a brown horse with a black mane, 8k, ultra-detailed",
    original: "riding_a_horse@20250813-221029",
    aldobe: "riding_a_horse@20261213-040715",
  },
  {
    label: "riding a motorcycle",
    prompt: "a young man wearing a plaid shirt and jeans riding a motorcycle, 8k, ultra-detailed",
    original: "riding_a_motorcycle@20250817-053615",
    aldobe: "riding_a_motorcycle@20260309-024350",
    // Supplied CLIP scores in comparison order: standard SDS, VPA-SDS.
    suppliedScores: [0.3557, 0.3788],
  },
];

const root = "./online_generation/pre_generation_visiualization";
const minutes = 25;
const duration = minutes * 60;
const storageKey = "assembledhoi-replay";

function clock(seconds) {
  const twoDigits = value => String(value).padStart(2, "0");
  return `${twoDigits(Math.floor(seconds / 60))}:${twoDigits(seconds % 60)}`;
}

export function mount(container) {
  container.className = "online-layout";
  container.innerHTML = `
    <form class="panel generation-form">
      <h2>场景设置</h2>
      <label for="generation-prompt">预设文本</label>
      <select id="generation-prompt" lang="en"></select>
      <div class="conditioning" id="generation-conditioning" lang="en"></div>
      <fieldset class="generation-speed">
        <legend>生成倍速</legend>
        <label><input type="radio" name="speed" value="1" checked><span>1×<small>25 分钟</small></span></label>
        <label><input type="radio" name="speed" value="5"><span>5×<small>5 分钟</small></span></label>
        <label><input type="radio" name="speed" value="10"><span>10×<small>2.5 分钟</small></span></label>
        <label><input type="radio" name="speed" value="25"><span>25×<small>1 分钟</small></span></label>
      </fieldset>
      <button id="generation-submit" type="submit" class="button primary">提交生成 <span aria-hidden="true">→</span></button>
      <button id="generation-stop" type="button" class="button secondary" hidden>结束生成</button>
      <section class="generation-explanation">
        <h3>指标评估</h3>
        <p class="note"><strong lang="en">CLIP Score ↑</strong> 衡量渲染图像与提示文本的语义一致性。对比实验取 120 个视角的平均分。分数越高，图像内容与文本描述越吻合。</p>
        <p class="note generation-method"><strong>注：</strong>当前模型为 AssembledHOI，采用标准 SDS 生成原始场景。aldobe 化仅用于去除场景中的曝光效果，不涉及 VPA-SDS 采样。</p>
      </section>
    </form>
    <section class="panel generation-output" aria-labelledby="generation-preview-title">
      <div class="generation-heading">
        <h2 id="generation-preview-title">生成预览</h2>
        <span id="generation-state" class="job-state" role="status">待提交</span>
      </div>
      <div class="media-box live-preview" id="generation-placeholder">
        <p class="media-error">提交预设文本后，迭代预览将在此显示。</p>
      </div>
      <div id="generation-replay" hidden>
        <div class="generation-pair">
          <div class="media-box">
            <p class="media-error" id="generation-wait"></p>
            <img id="generation-frame" alt="" hidden>
            <video controls muted playsinline aria-label="原始生成结果" hidden></video>
          </div>
          <div class="generation-arrow">aldobe化<span aria-hidden="true"></span></div>
          <div class="media-box">
            <p class="media-error" id="generation-aldobe-wait">完成后展示 aldobe 视频</p>
            <video controls muted playsinline aria-label="aldobe 化结果" hidden></video>
          </div>
        </div>
        <div id="generation-progress">
          <div class="generation-readout">
            <span id="generation-step"></span>
            <span id="generation-time"></span>
          </div>
          <input type="range" min="0" max="${duration}" value="0" id="generation-bar"
            aria-label="生成回放时间轴" aria-describedby="generation-hint" disabled>
          <div class="generation-actions">
            <p id="generation-hint" class="note"></p>
            <button id="generation-evaluate" class="button secondary" type="button"
              aria-expanded="false" aria-controls="generation-metrics" hidden>分数评估</button>
          </div>
        </div>
      </div>
    </section>
    <div class="panel table-wrap" id="generation-metrics" hidden>
      <table>
        <caption>当前场景指标 · AssembledHOI <span id="generation-source"></span></caption>
        <thead><tr><th scope="col">指标</th><th scope="col">标准 SDS</th><th scope="col">VPA-SDS</th></tr></thead>
        <tbody>
          <tr id="generation-scores"><th scope="row">CLIP Score ↑</th><td></td><td></td></tr>
          <tr id="generation-no-scores" hidden><td colspan="3"></td></tr>
        </tbody>
      </table>
    </div>`;

  const get = id => container.querySelector(`#generation-${id}`);
  const form = container.querySelector("form");
  const preset = get("prompt");
  const bar = get("bar");
  const frame = get("frame");
  const videos = container.querySelectorAll("video");
  const [original, aldobe] = videos;
  const evaluate = get("evaluate");
  const metrics = get("metrics");
  const comparison = fetch("./comparative_validation/assembledhoi-runs.json")
    .then(response => response.ok ? response.json() : null)
    .catch(() => null);
  const nextFrame = new Image();
  let run = null;
  let timer;
  let shownMinute = -1;

  for (const scene of recordings) preset.add(new Option(scene.label, scene.original));
  const selected = () => recordings[preset.selectedIndex];
  const imagePath = minute => `${root}/${selected().original}/save/o_it${minute * 100}-0.png`;

  function updateEvaluation() {
    evaluate.hidden = shownMinute !== minutes || original.readyState < 2 || aldobe.readyState < 2;
    if (evaluate.hidden) {
      metrics.hidden = true;
      evaluate.setAttribute("aria-expanded", "false");
    }
  }

  for (const video of videos) video.addEventListener("canplay", updateEvaluation);
  evaluate.addEventListener("click", async () => {
    const runs = await comparison;
    if (evaluate.hidden) return;
    const scene = selected().original.split("@")[0];
    const comparisonScores = runs?.[scene]?.metrics?.clip_score;
    const scores = comparisonScores ?? selected().suppliedScores;
    get("source").textContent = !comparisonScores && scores ? "补充实验数据" : "对比验证";
    get("scores").hidden = !scores;
    get("no-scores").hidden = Boolean(scores);
    if (scores) {
      get("scores").querySelectorAll("td").forEach((cell, index) => {
        cell.textContent = scores[index].toFixed(4);
        cell.classList.toggle("metric-best", scores[index] > scores[1 - index]);
      });
    } else {
      get("no-scores").querySelector("td").textContent = runs ? "该场景暂无对比数据" : "对比数据加载失败，请刷新页面重试";
    }
    metrics.hidden = !metrics.hidden;
    evaluate.setAttribute("aria-expanded", String(!metrics.hidden));
    if (!metrics.hidden) metrics.scrollIntoView({ block: "nearest" });
  });

  function setRunning(active) {
    preset.disabled = active;
    get("submit").hidden = active;
    get("stop").hidden = !active;
  }

  function reset() {
    clearInterval(timer);
    run = null;
    sessionStorage.removeItem(storageKey);
    shownMinute = -1;
    updateEvaluation();
    for (const video of videos) {
      video.pause();
      video.removeAttribute("src");
      video.load();
      video.hidden = true;
    }
    get("aldobe-wait").hidden = false;
    frame.hidden = true;
    frame.removeAttribute("src");
    get("conditioning").textContent = selected().prompt;
    get("state").textContent = "待提交";
    get("placeholder").hidden = false;
    get("replay").hidden = true;
    setRunning(false);
    bar.disabled = true;
    bar.step = 1;
    bar.value = 0;
  }

  function showMinute(minute) {
    if (shownMinute === minute) return;
    shownMinute = minute;
    const final = minute === minutes;
    const scene = selected();
    // A suspended tab can skip the final preload minute.
    if (minute >= minutes - 1 && !original.hasAttribute("src")) {
      original.src = `${root}/${scene.original}/save/o_it2400-test.mp4`;
      aldobe.src = `${root}/aldobe/${scene.aldobe}/save/o_it2400-test.mp4`;
    }
    frame.hidden = !minute || final;
    original.hidden = !final;
    get("wait").hidden = minute > 0;
    if (final) {
      get("step").textContent = "最终视频";
      get("aldobe-wait").hidden = true;
      aldobe.hidden = false;
      for (const video of videos) {
        video.currentTime = 0;
        if (!container.closest("[hidden]")) video.play().catch(() => {});
      }
    } else {
      original.pause();
      if (minute) {
        frame.alt = `${scene.label} · 第 ${minute * 100} 步`;
        frame.src = imagePath(minute);
      }
      get("step").textContent = minute ? `第 ${minute * 100} 步 · ${minute} / 24` : "等待首次迭代预览";
      if (run && minute < minutes - 1) nextFrame.src = imagePath(minute + 1);
    }
    updateEvaluation();
  }

  function display(seconds) {
    const minute = Math.floor(seconds / 60);
    bar.value = seconds;
    bar.style.setProperty("--played", `${(seconds - bar.min) / (duration - bar.min) * 100}%`);
    bar.setAttribute("aria-valuetext", minute === minutes ? "最终视频" : `第 ${minute * 100} 步`);
    get("time").textContent = `${clock(seconds)} / 25:00`;
    showMinute(minute);
  }

  // Anchor each speed interval to wall time so background tabs cannot slow the replay.
  function elapsed() {
    return Math.min(duration, run.offset + (Date.now() - run.start) * run.speed / 1000);
  }

  function tick() {
    const seconds = elapsed();
    if (seconds >= duration) {
      clearInterval(timer);
      run = null;
      sessionStorage.removeItem(storageKey);
      get("state").textContent = "生成完成";
      get("hint").textContent = "拖动进度条回看 24 张迭代图，滑至末端查看双视频。";
      setRunning(false);
      bar.disabled = false;
      bar.min = 60;
      bar.step = 60;
    } else {
      if (seconds < 60) get("wait").textContent = `${clock(Math.ceil((60 - seconds) / run.speed))} 后显示第 100 步`;
      get("hint").textContent = `剩余 ${clock(Math.ceil((duration - seconds) / run.speed))} · 完成后可拖动进度条回看迭代图`;
    }
    display(Math.floor(seconds));
  }

  function start(record) {
    run = record;
    sessionStorage.setItem(storageKey, JSON.stringify(run));
    get("state").textContent = "生成中";
    get("placeholder").hidden = true;
    get("replay").hidden = false;
    setRunning(true);
    bar.min = 0;
    timer = setInterval(tick, 250);
    tick();
  }

  preset.addEventListener("change", reset);
  get("stop").addEventListener("click", reset);
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (run) return;
    reset();
    start({ scene: preset.value, start: Date.now(), offset: 0, speed: Number(form.elements.speed.value) });
  });
  form.addEventListener("change", event => {
    if (!run || event.target.name !== "speed") return;
    run.offset = elapsed();
    run.start = Date.now();
    run.speed = Number(event.target.value);
    sessionStorage.setItem(storageKey, JSON.stringify(run));
    tick();
  });
  bar.addEventListener("input", () => {
    if (!bar.disabled) display(bar.valueAsNumber);
  });

  const saved = JSON.parse(sessionStorage.getItem(storageKey));
  if (saved && recordings.some(scene => scene.original === saved.scene)) {
    preset.value = saved.scene;
    form.elements.speed.value = String(saved.speed);
  }
  reset();
  if (saved?.scene === preset.value) start(saved);
}
