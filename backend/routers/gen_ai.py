import io
import torch
from fastapi import APIRouter, UploadFile, File, Form, Response
from PIL import Image
from diffusers import StableDiffusionInstructPix2PixPipeline, EulerAncestralDiscreteScheduler

# Create the Router instead of a full App
router = APIRouter()

# Global Variable
pipe = None

def get_model():
    global pipe
    if pipe is None:
        print("[GenAI] Loading AI Model (Safe Mode)...")
        model_id = "timbrooks/instruct-pix2pix"
        
        # 1. Load in Standard Float32 (No torch_dtype argument)
        # This prevents the "Half/Float" mismatch error completely.
        pipe = StableDiffusionInstructPix2PixPipeline.from_pretrained(
            model_id, 
            safety_checker=None
        )
        
        # 2. Scheduler setup
        pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(pipe.scheduler.config)
        
        # 3. CRITICAL: Aggressive Memory Management
        # "sequential_cpu_offload" is stronger than "model_cpu_offload".
        # It allows 4GB GPUs to run full Float32 models by processing layer-by-layer.
        pipe.enable_sequential_cpu_offload()
        
        # 4. Tiling & Slicing (Extra safety against OOM)
        pipe.enable_attention_slicing("max")
        pipe.vae.enable_tiling() 
        
        print("[GenAI] Model loaded successfully in Safe Mode!")
    return pipe

@router.post("/generate")
async def generate_image(
    file: UploadFile = File(...), 
    prompt: str = Form(...),
    negative_prompt: str = Form(default="")
):
    try:
        pipeline = get_model()
        
        # Process Input
        image_data = await file.read()
        input_image = Image.open(io.BytesIO(image_data)).convert("RGBA")
        
        # Create white background
        background = Image.new("RGBA", input_image.size, (255, 255, 255))
        composite_image = Image.alpha_composite(background, input_image).convert("RGB")
        
        # Resize to 512x512 (Standard for Stability)
        original_size = composite_image.size
        composite_image = composite_image.resize((512, 512))

        print(f"[GenAI] Generating: '{prompt}'...")

        # Run Inference
        result = pipeline(
            prompt,
            negative_prompt=negative_prompt,
            image=composite_image,
            num_inference_steps=20,       # Bumped up slightly for quality
            image_guidance_scale=2.0,     # Strict structure lock
            guidance_scale=8.0            # Gentle prompting
        ).images[0]

        # Resize back
        result = result.resize(original_size)

        # Return
        img_byte_arr = io.BytesIO()
        result.save(img_byte_arr, format='PNG')
        return Response(content=img_byte_arr.getvalue(), media_type="image/png")
        
    except Exception as e:
        print(f"[GenAI] Error: {e}")
        return Response(content=f"Backend Error: {str(e)}", status_code=500)