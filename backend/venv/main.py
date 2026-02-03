from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

# Import all routers
from routers import gen_ai, forensics, gemini 

app = FastAPI(title="ForensAI Backend")

app.mount("/static", StaticFiles(directory="venv/database"), name="static")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 1. Local GPU Generation -> /generate
app.include_router(gen_ai.router)

# 2. Face Matching -> /match
app.include_router(forensics.router)

# 3. Gemini Bridge -> /gemini/generate, /gemini/payload, /gemini/result
# The prefix PREVENTS OVERLAP with gen_ai.py
app.include_router(gemini.router, prefix="/gemini") 

@app.get("/")
def health_check():
    return {"status": "ForensAI Online"}