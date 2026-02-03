import io
import os
import torch
import math
from fastapi import APIRouter, UploadFile, File
from fastapi.responses import JSONResponse
from PIL import Image, ImageOps
from facenet_pytorch import MTCNN, InceptionResnetV1

router = APIRouter()

# --- CONFIGURATION ---
mtcnn = MTCNN(keep_all=False, device='cpu') 
resnet = InceptionResnetV1(pretrained='vggface2').eval()

database_embeddings = []

# --- HELPER: CALIBRATED SCORING ---
def calculate_similarity(distance):
    """
    Converts Euclidean distance into a confidence score.
    
    CALIBRATION FOR SKETCHES:
    - Photo-to-Photo match is usually < 0.6 distance.
    - Sketch-to-Photo match is usually ~0.8 to 1.2 distance.
    
    We shift the sigmoid curve to accept higher distances as "good matches".
    """
    # 1. Sigmoid Function shifted to center at 1.2 (instead of 0.7)
    # This means a distance of 1.2 will give 50% score.
    # A distance of 0.8 (good sketch) will give ~75-80% score.
    logistic_score = 1.0 / (1.0 + math.exp(3.5 * (distance - 1.2)))
    
    # 2. Scale to 100%
    percentage = logistic_score * 100
    
    # 3. Hard Cap to fix the ">100%" bug
    # We cap at 99.9% because 100% implies identical pixels (impossible for sketch vs photo)
    return round(min(percentage, 99.9), 1)

# --- INDEXING (No Changes) ---
def load_database():
    global database_embeddings
    database_embeddings = [] 
    
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    db_path = os.path.join(base_dir, "database")
    
    if not os.path.exists(db_path):
        os.makedirs(db_path)
        print(f"[Forensics] ⚠️ Created empty folder at {db_path}.")
        return

    files = [f for f in os.listdir(db_path) if f.lower().endswith(('.jpg', '.png', '.jpeg'))]
    print(f"[Forensics] Indexing {len(files)} suspects...")

    count = 0
    for filename in files:
        path = os.path.join(db_path, filename)
        try:
            # Open and convert to Grayscale (L) then back to RGB
            # This helps the AI focus on structural features (edges/shapes) rather than color
            img = Image.open(path).convert('RGB')
            img_gray = ImageOps.grayscale(img).convert('RGB')
            
            face_tensor = mtcnn(img_gray) 
            
            if face_tensor is not None:
                embedding = resnet(face_tensor.unsqueeze(0))
                database_embeddings.append({
                    "filename": filename,
                    "embedding": embedding.detach()
                })
                count += 1
            else:
                print(f"[Forensics] ❌ No face detected in {filename}")
        except Exception as e:
            print(f"[Forensics] Error {filename}: {e}")
            
    print(f"[Forensics] ✅ Indexed {count} suspects.")

load_database()

# --- MATCH ENDPOINT ---
@router.post("/match")
async def match_face(file: UploadFile = File(...)):
    if len(database_embeddings) == 0:
        load_database()
        if len(database_embeddings) == 0:
            return JSONResponse(content=[])

    try:
        # 1. Read Input
        image_data = await file.read()
        pil_image = Image.open(io.BytesIO(image_data)).convert("RGBA")
        
        # 2. Handle Transparency
        background = Image.new("RGBA", pil_image.size, (255, 255, 255))
        input_rgb = Image.alpha_composite(background, pil_image).convert("RGB")
        
        # 3. Preprocessing: Grayscale -> Contrast Boost -> RGB
        # We boost contrast slightly to make pencil lines pop for the AI
        input_gray = ImageOps.grayscale(input_rgb)
        input_gray = ImageOps.autocontrast(input_gray) # NEW: Auto-contrast
        input_final = input_gray.convert('RGB')
        
        # Debug Save
        if not os.path.exists("./outputs"): os.makedirs("./outputs")
        input_final.save("./outputs/debug_last_scan.jpg")
        
        # 4. Detect
        face_tensor = mtcnn(input_final)
        if face_tensor is None:
            return JSONResponse(content=[])
            
        input_embedding = resnet(face_tensor.unsqueeze(0))
        
        # 5. Compare
        matches = []
        for suspect in database_embeddings:
            dist = (input_embedding - suspect['embedding']).norm().item()
            
            # Use new calibrated scoring
            similarity = calculate_similarity(dist)
            
            # Lowered filter threshold to 20% to ensure we see results even for rough sketches
            if similarity > 20: 
                matches.append({
                    "filename": suspect['filename'],
                    "match_confidence": similarity,
                    "score": round(dist, 4)
                })
            
        matches.sort(key=lambda x: x['match_confidence'], reverse=True)
        return JSONResponse(content=matches[:3])

    except Exception as e:
        print(f"[Forensics] Error: {e}")
        return JSONResponse(content={"error": str(e)}, status_code=500)