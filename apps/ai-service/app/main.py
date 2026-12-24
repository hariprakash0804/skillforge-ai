from datetime import datetime, timezone
import os
from fastapi import FastAPI

app = FastAPI(
    title="SkillForge AI Service",
    version="0.1.0",
    description="Provider-independent AI service for question generation, interviews, and reports.",
)


@app.get("/health")
def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "skillforge-ai-service",
        "version": "0.1.0",
        "provider": os.getenv("AI_PROVIDER", "mock"),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
