# Cauli Quest

A tiny browser platformer where a cauliflower risks it all for carrot-based glory.

## Live Game

Play it on GitHub Pages: https://mikeveerman.github.io/cauli-quest/

## Screenshot

![Cauli Quest preview](assets/cauli-quest-preview.png)

## Plot (Extremely Serious)

Cora the Cauliflower wakes up, chooses violence, and parkours across a suspiciously dangerous vegetable garden.

## Mission

- Collect every carrot.
- Avoid beetles with zero respect for personal space.
- Reach the finish flag before your 3 lives become a tragic salad.

## Controls

- Move: `ArrowLeft` / `ArrowRight` or `A` / `D`
- Jump: `Space`, `ArrowUp`, or `W`
- Restart run: `R`

## Run Locally

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Tech Stack

- Vanilla JavaScript
- HTML Canvas
- CSS
- Unreasonable vegetable confidence

## Asset Generation (Optional)

If you want to regenerate art via the image generation script:

```bash
export OPENAI_API_KEY="<your key>"
bash scripts/generate_game_assets.sh
```

Outputs are written to `output/imagegen/`.
