import base64
import asyncio
import urllib.request
from fastapi import APIRouter, UploadFile, File, Form, Response
from pydantic import BaseModel

router = APIRouter()

# --- GLOBAL STATE (The "Mailbox") ---
# Keeps track of the current job between React and the External Script
current_job = {
    "payload": None,   # Data waiting for External Script
    "result": None     # Data waiting for React
}

# --- 1. REACT CALLS THIS (The "Sender") ---
# React sends the image/prompt here. We hold the connection open until the result arrives.
@router.post("/generate")
async def generate_bridge(
    file: UploadFile = File(...), 
    prompt: str = Form(...)
):
    print(f"[Gemini Bridge] New Request: '{prompt}'")
    
    # 1. Reset Mailbox
    current_job["payload"] = None
    current_job["result"] = None
    
    # 2. Prepare Payload (Convert Image to Base64)
    image_bytes = await file.read()
    image_b64 = base64.b64encode(image_bytes).decode('utf-8')
    
    # 3. Put in Mailbox for External Script
    current_job["payload"] = {
        "prompt": prompt,
        "image_base64": image_b64
    }
    
    print("[Gemini Bridge] Waiting for External Script to pickup...")

    # 4. WAIT LOOP (Long Polling)
    # We wait up to 60 seconds for the result to arrive via /result
    for _ in range(1500): # 600 * 0.1s = 60 seconds
        if current_job["result"]:
            print("[Gemini Bridge] Result found! Sending to React.")
            return Response(content=current_job["result"], media_type="image/png")
        
        await asyncio.sleep(0.1)
        
    return Response(content="Error: Timeout. External script didn't respond.", status_code=504)


# --- 2. EXTERNAL SCRIPT CALLS THIS (The "Worker") ---
@router.get("/payload")
def get_payload():
    if current_job["payload"]:
        print("[Gemini Bridge] Payload picked up by worker.")
        # Return and clear the payload so it's not processed twice
        data = current_job["payload"]
        current_job["payload"] = None 
        return data
    return {"message": "No work"}


# --- 3. EXTERNAL SCRIPT SENDS RESULT HERE ---
class ResultRequest(BaseModel):
    image_base64: str
    mime: str | None = "image/png"

@router.post("/result")
def receive_result(data: ResultRequest):
    print("[Gemini Bridge] Image received from browser")

    try:
        image_bytes = base64.b64decode(data.image_base64)

        # Store result for waiting React request
        current_job["result"] = image_bytes

        return {"status": "ok"}
    except Exception as e:
        print(f"[Gemini Bridge] Decode Error: {e}")
        return {"status": "error", "message": str(e)}
