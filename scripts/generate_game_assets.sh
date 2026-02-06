#!/usr/bin/env bash
set -euo pipefail

CODEX_HOME="${CODEX_HOME:-$HOME/.codex}"
IMAGE_GEN="$CODEX_HOME/skills/imagegen/scripts/image_gen.py"
OUT_DIR="output/imagegen"

if [[ -z "${OPENAI_API_KEY:-}" ]]; then
  echo "OPENAI_API_KEY is missing."
  echo "Set it first, then rerun: OPENAI_API_KEY=... bash scripts/generate_game_assets.sh"
  exit 1
fi

mkdir -p "$OUT_DIR"

echo "Generating cauliflower hero sprite..."
python "$IMAGE_GEN" generate \
  --prompt "Use case: illustration-story
Asset type: 2D game sprite
Primary request: cute cauliflower hero standing, full body, front-facing, tiny leafy cape
Style/medium: crisp cartoon illustration
Composition/framing: centered character with transparent background
Color palette: soft cream florets, fresh green leaves, warm earthy accents
Constraints: no text, no watermark, clean silhouette for platformer sprite" \
  --size 1024x1024 \
  --quality high \
  --background transparent \
  --output-format png \
  --out "$OUT_DIR/cauliflower-hero.png"

echo "Generating seamless ground tile..."
python "$IMAGE_GEN" generate \
  --prompt "Use case: stylized-concept
Asset type: 2D platformer tile
Primary request: seamless cartoon garden ground tile with soil, roots, and leafy grass top
Style/medium: bright game-ready texture
Composition/framing: seamless square tile, top edge readable as walkable surface
Constraints: no text, no watermark, no perspective distortion" \
  --size 1024x1024 \
  --quality high \
  --background transparent \
  --output-format png \
  --out "$OUT_DIR/ground-tile.png"

echo "Generating side-scrolling background..."
python "$IMAGE_GEN" generate \
  --prompt "Use case: illustration-story
Asset type: platformer background
Primary request: whimsical vegetable kingdom with giant leaves, distant garden hills, and soft clouds
Style/medium: colorful 2D illustrated backdrop
Composition/framing: wide panoramic layer for side-scrolling game, no foreground objects blocking gameplay
Lighting/mood: cheerful morning light
Constraints: no text, no watermark" \
  --size 1536x1024 \
  --quality high \
  --out "$OUT_DIR/veggie-garden-bg.png"

echo "Generating carrot collectible..."
python "$IMAGE_GEN" generate \
  --prompt "Use case: illustration-story
Asset type: collectible sprite
Primary request: shiny cute carrot collectible icon for platform game
Style/medium: simple cartoon with clean outline
Composition/framing: centered object, transparent background
Constraints: no text, no watermark" \
  --size 1024x1024 \
  --quality high \
  --background transparent \
  --output-format png \
  --out "$OUT_DIR/carrot-gem.png"

echo "Generating beetle enemy sprite..."
python "$IMAGE_GEN" generate \
  --prompt "Use case: illustration-story
Asset type: enemy sprite
Primary request: adorable but mischievous beetle enemy for vegetable platformer
Style/medium: cartoon game art
Composition/framing: full body side view, transparent background
Constraints: no text, no watermark" \
  --size 1024x1024 \
  --quality high \
  --background transparent \
  --output-format png \
  --out "$OUT_DIR/beetle-enemy.png"

echo "Done. Assets saved in $OUT_DIR"
