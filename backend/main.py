from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import uvicorn
import os

# Import Routers
from routers import auth, gen_ai, forensics, gemini 

app = FastAPI()

# --- CORS (Allow Frontend) ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Allow React App
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- STATIC FILES (For serving match images) ---
# Ensure database folder exists
if not os.path.exists("database"):
    os.makedirs("database")
app.mount("/static", StaticFiles(directory="database"), name="static")

# --- REGISTER ROUTERS ---
app.include_router(gen_ai.router)
app.include_router(auth.router)       # Adds /send-otp, /verify-otp
app.include_router(forensics.router)  # Adds /match
app.include_router(gemini.router, prefix="/gemini") 

print("✅ ForensAI System Online")
print("   - Auth Module Loaded")
print("   - Forensics Module Loaded")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)