import torch
from PIL import Image
from diffusers import StableDiffusionInstructPix2PixPipeline, EulerAncestralDiscreteScheduler
import os

# -----------------------------
# CONFIG
# -----------------------------
INPUT_IMAGE_PATH = "Passport Photo - Abhinav.jpeg"     # change this
OUTPUT_IMAGE_PATH = "output_bw.png"

PROMPT = (
    "Convert the face into a composite sketch style where eyes, nose, mouth, and eyebrows look like separate drawn components assembled onto a base face. Flat shading, minimal realism, simplified facial planes, visible component boundaries, hand-drawn pencil look, monochrome grayscale, white background, slightly uncanny, cut-and-paste sketch aesthetic."
)

NEGATIVE_PROMPT = (
    "color, blurry, low contrast, artifacts, distorted"
)

# -----------------------------
# LOAD MODEL (SAFE MODE)
# -----------------------------
print("[GenAI] Loading model...")

pipe = StableDiffusionInstructPix2PixPipeline.from_pretrained(
    "timbrooks/instruct-pix2pix",
    safety_checker=None
)

pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(
    pipe.scheduler.config
)

# Aggressive memory safety
pipe.enable_sequential_cpu_offload()
pipe.enable_attention_slicing("max")
pipe.vae.enable_tiling()

print("[GenAI] Model loaded")

# -----------------------------
# LOAD & PREP IMAGE
# -----------------------------
image = Image.open(INPUT_IMAGE_PATH).convert("RGBA")

# White background for transparency
background = Image.new("RGBA", image.size, (255, 255, 255))
image = Image.alpha_composite(background, image).convert("RGB")

original_size = image.size
image = image.resize((512, 512))

# -----------------------------
# RUN INFERENCE
# -----------------------------
print("[GenAI] Generating black & white image...")

result = pipe(
    PROMPT,
    negative_prompt=NEGATIVE_PROMPT,
    image=image,
    num_inference_steps=20,
    image_guidance_scale=2.0,   # preserve structure
    guidance_scale=8.0          # enforce prompt
).images[0]

# Resize back
result = result.resize(original_size)

# -----------------------------
# SAVE OUTPUT
# -----------------------------
result.save(OUTPUT_IMAGE_PATH)
print(f"[GenAI] Saved output -> {OUTPUT_IMAGE_PATH}")
