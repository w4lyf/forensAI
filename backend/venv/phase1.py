import os
import sys
from PIL import Image
from diffusers import (
    StableDiffusionInstructPix2PixPipeline,
    EulerAncestralDiscreteScheduler
)

# =========================
# HARD-CODED CONFIG
# =========================

INPUT_IMAGE_PATH = "hair8.png"
OUTPUT_DIR = "outputs"

PROMPT = "Make the hair straight. No face"
NEGATIVE_PROMPT = "Face, colored background, washout"

NUM_IMAGES = 5

# Default values (used if no CLI args)
START_IMAGE_GUIDANCE = 1.5
END_IMAGE_GUIDANCE = 2.0

START_GUIDANCE = 8.0
END_GUIDANCE = 4.5

MODEL_ID = "timbrooks/instruct-pix2pix"

# =========================
# OPTIONAL CLI OVERRIDE
# =========================
# Usage: python3 test.py 1.2 6.0

if len(sys.argv) == 3:
    START_IMAGE_GUIDANCE = float(sys.argv[1])
    START_GUIDANCE = float(sys.argv[2])

    # Preserve the same sweep distance as defaults
    ig_range = END_IMAGE_GUIDANCE - 1.2
    g_range = 4.5 - 8.0

    END_IMAGE_GUIDANCE = START_IMAGE_GUIDANCE + ig_range
    END_GUIDANCE = START_GUIDANCE + g_range

    print(f"CLI override detected:")
    print(f"  START_IMAGE_GUIDANCE = {START_IMAGE_GUIDANCE}")
    print(f"  START_GUIDANCE       = {START_GUIDANCE}")

# =========================
# SETUP
# =========================

os.makedirs(OUTPUT_DIR, exist_ok=True)

print("Loading model (Safe Mode)...")

pipe = StableDiffusionInstructPix2PixPipeline.from_pretrained(
    MODEL_ID,
    safety_checker=None
)

pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(
    pipe.scheduler.config
)

pipe.enable_sequential_cpu_offload()
pipe.enable_attention_slicing("max")
pipe.vae.enable_tiling()

print("Model loaded successfully!")

# =========================
# LOAD & PREP IMAGE
# =========================

input_image = Image.open(INPUT_IMAGE_PATH).convert("RGBA")

background = Image.new("RGBA", input_image.size, (255, 255, 255))
composite_image = Image.alpha_composite(background, input_image).convert("RGB")

original_size = composite_image.size
composite_image = composite_image.resize((512, 512))

# =========================
# PARAMETER SWEEP
# =========================

for i in range(NUM_IMAGES):
    t = i / (NUM_IMAGES - 1)

    image_guidance_scale = (
        START_IMAGE_GUIDANCE +
        t * (END_IMAGE_GUIDANCE - START_IMAGE_GUIDANCE)
    )

    guidance_scale = (
        START_GUIDANCE +
        t * (END_GUIDANCE - START_GUIDANCE)
    )

    ig = round(image_guidance_scale, 2)
    gs = round(guidance_scale, 2)

    print(f"Generating image {i+1}/{NUM_IMAGES} | ig={ig}, gs={gs}")

    result = pipe(
        PROMPT,
        negative_prompt=NEGATIVE_PROMPT,
        image=composite_image,
        num_inference_steps=10,
        image_guidance_scale=ig,
        guidance_scale=gs
    ).images[0]

    result = result.resize(original_size)

    output_path = os.path.join(
        OUTPUT_DIR,
        f"ig{ig}_g{gs}.png"
    )

    result.save(output_path)
    print(f"Saved: {output_path}")

print("All images generated successfully!")
