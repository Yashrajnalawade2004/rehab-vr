from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import auth, patients, sessions, pose

app = FastAPI(
    title="RehabVR API",
    description="AI-Powered Affordable Remote Rehabilitation Monitoring System",
    version="1.0.0",
)

# CORS configuration -- allow frontend and dashboard origins
origins = [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router)
app.include_router(patients.router)
app.include_router(sessions.router)
app.include_router(pose.router)


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "healthy", "service": "rehab-vr-api", "version": "1.0.0"}
