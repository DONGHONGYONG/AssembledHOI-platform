"""Evaluate rendered views using GaussianDreamer's multi_view_clip_score.py protocol."""

import json
from pathlib import Path
import sys

import numpy as np
import torch
from PIL import Image
from torchmetrics.multimodal import CLIPScore
from torchvision import transforms


def evaluate(model_path, frames, prompt):
    images = sorted(
        (file for file in frames.iterdir() if file.suffix.lower() == ".png"),
        key=lambda file: int(file.stem),
    )
    if not images:
        raise ValueError("No rendered views are available for evaluation")

    # Keep the 512 px bilinear resize and uint8 input from multi_view_clip_score.py.
    preprocess = transforms.Compose([
        transforms.Resize((512, 512), transforms.InterpolationMode.BILINEAR),
        transforms.ToTensor(),
    ])
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    metric = CLIPScore(model_name_or_path=model_path).to(device).eval()
    scores = []
    with torch.inference_mode():
        for path in images:
            with Image.open(path) as image:
                pixels = (preprocess(image.convert("RGB")) * 255).to(device=device, dtype=torch.uint8)
            # Reuse the model while applying TorchMetrics' score to each view separately.
            metric.update(pixels, prompt)
            scores.append(metric.compute().item())
            metric.reset()

    average = np.mean(np.array(scores) / 100)
    return {"clip_score": float(f"{average:.4f}"), "views": len(scores)}


if __name__ == "__main__":
    model_path, frames, prompt, result = sys.argv[1:]
    Path(result).write_text(json.dumps(evaluate(model_path, Path(frames), prompt)))
