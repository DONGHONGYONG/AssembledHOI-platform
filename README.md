# AssembledHOI 可视化验证平台

平台按中期报告第 3.3 节组织。顶部导航提供「查看论文」的 PDF 链接。

## 启动

在 GPU 服务器上的平台目录运行以下命令。

```bash
python server.py --port 8765 --gpu 0
```

浏览器打开 [http://127.0.0.1:8765](http://127.0.0.1:8765)。平台服务默认监听本机地址。通过 SSH 连接服务器时，可以转发该端口访问。

服务端使用 Python 标准库。在线生成默认调用同级 `gaussiandreamer` 项目和 `/usr/local/miniconda/envs/gaussiandreamer/bin/python` 环境。项目路径、环境和 GPU 编号可通过 `--project`、`--python` 和 `--gpu` 指定。默认优化至第 2,400 步并渲染 120 个视角。使用 NPZ 联合先验的场景沿用模型第 1,200 步的起点。用 `python server.py --help` 查看参数。

在线 CLIP 评估沿用 GaussianDreamer 的 `threestudio/systems/multi_view_clip_score.py`。渲染图缩放至 1024 × 1024 后，经 TorchMetrics 逐张评分，将分数除以 100 后取平均。运行评估的 Python 环境需包含 `torchmetrics`。

## 模块与数据

| 目录 | 内容 |
| --- | --- |
| `online_generation` | 22 个预设短语的初始化配置、GPU 任务、迭代回传和 CLIP 评估。生成结果及日志保存在 `.runs/<任务 ID>`。 |
| `sample_display_video` | `video_and_gsply` 存放原始视频。`video_and_gsply/gsply` 存放与视频同名的完整 PLY 副本，以及文件名带 `_preview.ply` 的采样点云。采样点云由同目录的完整 PLY 生成，用于浏览器拖拽预览。 |
| `comparative_validation` | `media/AssembledHOI` 中的 10 组对照视频，`media/GaussianDreamer` 中的 20 组对照视频，以及报告表 3、表 4 的整体实验指标。 |

在线生成与样例展示共用 `shared/scenes.json` 中的短语和顺序。在线任务使用 AssembledHOI 的标准 SDS。吉他变体使用各自的交互提示，咖啡和盾牌变体使用各自的 OBJ 人体先验。当前研究代码的 NPZ 分支用于单物体实验，平台启动器在独立任务进程中使用现有 NPZ 中的人体与物体联合先验。

AssembledHOI 的离线对照由 `gaussiandreamer/outputs/adoble_va_tsds_true_and_false` 中的对应任务提供。`comparative_validation/assembledhoi-runs.json` 记录每个场景的原始任务目录、条件文本和分数表中的逐场景 CLIP Score。整体指标取自中期报告表 3 和表 4。

GaussianDreamer 的标准 SDS 视频取自 `gaussiandreamer_ori/outputs/gs_output/<任务>/save/it1200-test.mp4`，VPA-SDS 视频取自 `gaussiandreamer/outputs/gaussiandreamer_add_va_tsds/<任务>/save/o_it2400-test.mp4`。两种方法均执行 1,200 步优化。VPA-SDS 从全局步数 1,200 开始计数，完成后保存的文件名含 `it2400`。`comparative_validation/gaussiandreamer-runs.json` 记录每组原始任务、提示词和逐场景指标。单物体显示 `single_obj_quality`，角色显示 CLIP Score。摩托车的评分来自 `gaussiandreamer_ori/outputs/result/single_obj` 中的评估结果文件。逐场景分数均按标准 SDS、VPA-SDS 排列。

点云预览在完整 PLY 的外表面体素上均匀取样，保留三个坐标轴方向的最外点，每个样例最多 16,000 点。采样 PLY 保留原始坐标，并从完整资产的颜色系数还原 RGB。更换 `gsply` 中的完整 PLY 后，可在安装了 NumPy 和 SciPy 的环境中运行 `python sample_display_video/build_previews.py` 重新生成采样 PLY 及旧版页面使用的 `previews`。缺少本地完整 PLY 时，旧下载接口可通过服务器的 `--archive` 参数读取原档案。


## GitHub 发布

[可视化平台](https://donghongyong.github.io/AssembledHOI-platform/) 从本仓库 `main` 分支根目录发布。将网页、视频或采样点云的更改提交并推送到 `main` 后，GitHub Pages 会重新部署。静态站点提供样例视频、可拖拽的采样点云、对比验证与报告。提交在线生成任务需要按上文启动 GPU 服务。

本仓库的 [GitHub Release](https://github.com/DONGHONGYONG/AssembledHOI-platform/releases/tag/visualization-platform-assets-v1) 提供全部 22 个完整 PLY。平台通过 `sample-ply-download-base` 元数据链接到该 Release。若需在本地重新采样，把下载的同名完整 PLY 放入 `sample_display_video/video_and_gsply/gsply/`。完整 PLY 由 Release 分发，采样 PLY 随站点发布。
