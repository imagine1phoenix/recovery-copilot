from datetime import datetime, timezone
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.utils.logger import logger

app = FastAPI(
    title="Recovery Copilot API",
    description="Autonomous AI Agent for recovering failed payments (Razorpay Buildathon Track 03)",
    version="1.0.0",
)

# CORS setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL, "http://localhost:5173", "http://127.0.0.1:5173", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


from app.routers.batch import router as batch_router
from app.routers.audit import router as audit_router
from app.routers.exceptions import router as exceptions_router
from app.routers.webhook import router as webhook_router
from app.routers.extensions import router as extensions_router

app.include_router(batch_router)
app.include_router(audit_router)
app.include_router(exceptions_router)
app.include_router(webhook_router)
app.include_router(webhook_router, prefix="/api")
app.include_router(extensions_router, prefix="/api")
app.include_router(extensions_router)


@app.get("/")
def read_root():
    return {
        "project": "Recovery Copilot",
        "version": "1.0.0",
        "description": "Autonomous failed payment recovery agent for Indian merchants",
        "docs_url": "/docs",
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "recovery-copilot",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "simulation_mode": settings.SIMULATION_MODE,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
