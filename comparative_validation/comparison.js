const models = {
  AssembledHOI: {
    source: "AssembledHOI 本地对照实验 · 随机种子 0 · 第 2,400 步",
    rows: [
      ["CLIP Score ↑", "0.3835", "0.3888"],
      ["GPT-4V 选择率 ↑", "46.5%", "53.5%"],
      ["生成耗时 ↓", "25 分钟", "26 分钟"],
    ],
  },
  GaussianDreamer: {
    source: "GaussianDreamer 本地实验 · 标准 SDS 优化 1,200 步 · VPA-SDS 优化 1,200 步",
    metricSource: "GaussianDreamer 的整体实验指标取自中期报告表 4。",
    rows: [
      ["single_obj_quality ↑", "50.3870", "50.4255"],
      ["single_obj_gpt ↑", "55.750", "58.875"],
      ["single_obj 平均 ↑", "53.0685", "54.6503"],
      ["CLIP Score ↑", "0.3164", "0.3230"],
    ],
  },
};
const methods = [["sds", "标准 SDS"], ["vpa", "VPA-SDS"]];
const sceneMetricLabels = {
  clip_score: "CLIP Score ↑",
  single_obj_quality: "single_obj_quality ↑",
};

function renderMetricValues(cells, values, lowerIsBetter = false) {
  const numbers = values.map(Number.parseFloat);
  const best = lowerIsBetter ? Math.min(...numbers) : Math.max(...numbers);
  const tied = numbers[0] === numbers[1];
  cells.forEach((cell, index) => {
    cell.textContent = values[index];
    cell.classList.toggle("metric-best", !tied && numbers[index] === best);
  });
}

function renderMetricRows(tbody, rows) {
  tbody.replaceChildren();
  for (const [name, baseline, adaptive] of rows) {
    const row = tbody.insertRow();
    const header = document.createElement("th");
    header.scope = "row";
    header.textContent = name;
    row.append(header);
    renderMetricValues([row.insertCell(), row.insertCell()], [baseline, adaptive], name.endsWith("↓"));
  }
}

export async function mount(container) {
  const [assembledhoiRuns, gaussiandreamerRuns] = await Promise.all(
    ["assembledhoi", "gaussiandreamer"].map(async model => {
      const response = await fetch(`./comparative_validation/${model}-runs.json`);
      if (!response.ok) throw new Error("runs");
      return response.json();
    })
  );
  const runsByModel = { AssembledHOI: assembledhoiRuns, GaussianDreamer: gaussiandreamerRuns };
  container.className = "comparison";
  container.innerHTML = `
    <div class="control-row panel">
      <label>生成框架
        <select id="compare-model"><option>AssembledHOI</option><option>GaussianDreamer</option></select>
      </label>
      <label>预设文本<select id="compare-prompt"></select></label>
      <label>监督方法
        <select id="compare-method">
          <option value="">并排对比</option><option value="sds">标准 SDS</option><option value="vpa">VPA-SDS</option>
        </select>
      </label>
    </div>
    <section class="panel compare-visual" aria-labelledby="qualitative-title">
      <div class="comparison-heading">
        <div><h2 id="qualitative-title">定性对照</h2><p class="note" id="comparison-source"></p></div>
        <button type="button" class="button secondary" id="sync-compare">同步播放</button>
      </div>
      <p class="comparison-prompt" id="comparison-text" lang="en"></p>
      <div class="comparison-grid" id="comparison-grid"></div>
      <p id="comparison-status" class="note" role="status"></p>
      <div class="table-wrap" id="scene-metrics" hidden><table>
        <caption>当前场景指标</caption>
        <thead><tr><th scope="col">指标</th><th scope="col">标准 SDS</th><th scope="col">VPA-SDS</th></tr></thead>
        <tbody></tbody>
      </table></div>
    </section>
    <section class="panel" aria-labelledby="quantitative-title">
      <h2 id="quantitative-title">量化指标</h2>
      <p id="metric-source" class="note"></p>
      <div class="table-wrap"><table>
        <thead><tr><th scope="col">指标</th><th scope="col">标准 SDS</th><th scope="col">VPA-SDS</th></tr></thead>
        <tbody id="compare-metrics"></tbody>
      </table></div>
    </section>`;
  const model = container.querySelector("#compare-model");
  const prompt = container.querySelector("#compare-prompt");
  const method = container.querySelector("#compare-method");
  const grid = container.querySelector("#comparison-grid");
  const sync = container.querySelector("#sync-compare");
  const status = container.querySelector("#comparison-status");
  const isHOI = () => model.value === "AssembledHOI";
  let synced = [];
  const guitarLabels = {
    playing_a_guitar: "playing a guitar · red cap",
    playing_a_guitar2: "playing a guitar · white hoodie",
  };

  function stopSync() {
    for (const video of synced) video.pause();
    synced = [];
    sync.textContent = "同步播放";
  }

  function updatePrompts() {
    const runs = runsByModel[model.value];
    prompt.replaceChildren(...Object.entries(runs).map(([id, scene]) => {
      const label = isHOI()
        ? guitarLabels[id] ?? id.replaceAll("_", " ").replace(/(\D)(\d+)$/, "$1 $2")
        : scene.prompt;
      return new Option(label, id);
    }));
    if (isHOI() && runs.playing_a_guitar) prompt.value = "playing_a_guitar";
  }

  function render() {
    stopSync();
    const config = models[model.value];
    const scene = runsByModel[model.value][prompt.value];
    container.querySelector("#comparison-source").textContent = config.source;
    container.querySelector("#comparison-text").textContent = scene.prompt;
    status.textContent = "";
    const sceneMetrics = container.querySelector("#scene-metrics");
    const sceneRows = [];
    for (const [key, label] of Object.entries(sceneMetricLabels)) {
      const scores = scene.metrics?.[key];
      if (scores) sceneRows.push([label, ...scores.map(score => score.toFixed(4))]);
    }
    sceneMetrics.hidden = !sceneRows.length;
    renderMetricRows(sceneMetrics.querySelector("tbody"), sceneRows);
    grid.replaceChildren();
    const shown = methods.filter(([id]) => !method.value || id === method.value);
    grid.classList.toggle("single-result", shown.length === 1);
    sync.hidden = shown.length < 2;
    for (const [id, title] of shown) {
      const figure = document.createElement("figure");
      figure.className = "comparison-result";
      const caption = document.createElement("figcaption");
      caption.textContent = title;
      const box = document.createElement("div");
      box.className = "media-box result-box";
      const media = document.createElement("video");
      media.controls = true;
      media.muted = true;
      media.playsInline = true;
      media.preload = "metadata";
      media.src = `./comparative_validation/media/${model.value}/${prompt.value}-${id}.mp4`;
      media.setAttribute("aria-label", `${title}环绕视频`);
      media.addEventListener("pause", () => {
        if (media.paused && !media.ended && synced.includes(media)) stopSync();
      });
      media.addEventListener("ended", () => {
        if (!media.ended) return;
        const index = synced.indexOf(media);
        if (index !== -1) {
          synced.splice(index, 1);
          if (!synced.length) stopSync();
        }
        media.currentTime = 0;
      });
      media.addEventListener("seeked", () => {
        if (media.ended || !synced.includes(media)) return;
        for (const other of synced) {
          if (other !== media && !other.ended && Math.abs(other.currentTime - media.currentTime) > .15) {
            other.currentTime = media.currentTime;
          }
        }
      });
      media.addEventListener("error", () => {
        const message = document.createElement("p");
        message.className = "media-error";
        message.textContent = "对照素材加载失败。";
        box.replaceChildren(message);
        sync.hidden = true;
        stopSync();
      });
      box.append(media);
      figure.append(caption, box);
      grid.append(figure);
    }
    const source = container.querySelector("#metric-source");
    source.textContent = config.metricSource ?? "";
    source.hidden = !config.metricSource;
    renderMetricRows(container.querySelector("#compare-metrics"), config.rows);
  }

  sync.addEventListener("click", async () => {
    if (synced.length) {
      stopSync();
      return;
    }
    const pair = [...grid.querySelectorAll("video")];
    synced = pair;
    try {
      for (const video of pair) video.currentTime = 0;
      await Promise.all(pair.map(video => video.play()));
      if (synced === pair) {
        const time = Math.min(...pair.map(video => video.currentTime));
        for (const video of pair) video.currentTime = time;
        sync.textContent = "暂停对照";
      }
    } catch {
      if (synced === pair) {
        stopSync();
        status.textContent = "无法同步播放，可分别使用视频控件。";
      }
    }
  });
  model.addEventListener("change", () => { updatePrompts(); render(); });
  prompt.addEventListener("change", render);
  method.addEventListener("change", render);
  updatePrompts();
  render();
}
