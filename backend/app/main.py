"""FastAPI application entry point; business routes are added in later TDD phases."""

from fastapi import FastAPI

app = FastAPI(title="EventHub API", version="0.1.0")
