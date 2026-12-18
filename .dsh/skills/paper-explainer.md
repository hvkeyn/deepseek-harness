---
name: paper-explainer
description: "Use this when a paper, a PDF, a scientific topic, or a data set should become a short explainer video: extract real claims and numbers, storyboard six to ten beats, and render one HTML animation."
---

# Turn a paper into an explainer video

Use this when someone hands you a paper (or a topic with numbers) and wants a short video that teaches it. The output is a real, watchable clip — not a slide deck with a voiceover bolted on.

1. **Get the text.** A digital PDF: `pwsh` with `pdftotext` (poppler) if present, else a Python library via the bundled interpreter. A photo or scan: `photo-ocr`. A topic without a paper: gather two or three sources with `web-reach` and cite them. Never invent numbers; every statistic must trace to the text.
2. **Collect the claims.** Write down 5–10 facts with their units and sources: the effect size, the sample, the baseline, the caveat the authors themselves name. One number per beat is plenty.
3. **Storyboard six to ten beats.** Each beat: one sentence of narration, one visual, one number. Open with the question the paper answers, close with the caveat. Say the total duration (30–90 s) and the aspect (16:9 or 9:16) before rendering.
4. **Build one self-contained HTML file** (`write`) with inline CSS/SVG/Canvas: a deterministic timeline driven by elapsed time, system fonts, no network assets. Follow `cinecode` for the composition rules and `visualize` when a diagram carries the idea better than text.
5. **Voiceover is optional.** If the user wants narration, use a locally available TTS (or their recording); otherwise render text on screen with enough reading time — roughly one second per two words.
6. **Render with a real browser**: `pwsh` Playwright samples frames at 30 fps, `ffmpeg` muxes them into MP4. Without `ffmpeg`, deliver the frame sequence plus the HTML and say the MP4 was not produced.
7. **Check before delivering**: duration, fps, frame count, every number matches the source, the first three seconds carry the question, and the last beat states the caveat. Play it once end to end.
8. **Report** the file, duration, resolution, the sources, and what you simplified for a general audience.

Adapted from CEditNeuro's `paper-explainer`; the upstream Manim/LaTeX pipeline is not a dependency.
