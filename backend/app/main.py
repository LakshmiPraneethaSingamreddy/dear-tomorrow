
from contextlib import asynccontextmanager
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine, migrate_source_text
from app import models
from app.routes import promises, activities, capture


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: create database tables
    Base.metadata.create_all(bind=engine)
    migrate_source_text()

    yield

    # Shutdown: add cleanup logic here if needed


app = FastAPI(
    title="Dear Tomorrow API",
    description="Personal memory assistant API",
    version="1.0.0",
    lifespan=lifespan,
)
frontend_url = os.getenv(
    "FRONTEND_URL",
    "https://dear-tomorrow-indol.vercel.app",
    "http://localhost:8443"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://dear-tomorrow-indol.vercel.app",
        "http://localhost:8443",
        "http://127.0.0.1:8443",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(promises.router)
app.include_router(activities.router)
app.include_router(capture.router)

@app.get("/")
def root():
    return {"message": "Dear Tomorrow API is running!"}


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "application": "Dear Tomorrow",
    }
