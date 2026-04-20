"""Exemplo de instrumentação OpenTelemetry para FastAPI.

Instalar dependências (exemplo venv):
pip install fastapi uvicorn
pip install opentelemetry-api opentelemetry-sdk opentelemetry-instrumentation-fastapi \
  opentelemetry-exporter-otlp-proto-grpc

Uso:
1. Ajuste `OTEL_EXPORTER_OTLP_ENDPOINT` para apontar ao Collector (ex: http://localhost:4317)
2. Execute o Collector (docker-compose.tracing.yml)
3. Rode: `uvicorn fastapi_tracing:app --reload`
"""

import os
from fastapi import FastAPI

from opentelemetry import trace
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor


OTEL_ENDPOINT = os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT", "http://localhost:4317")

# Configure provider
resource = Resource.create({"service.name": "fitpro-backend-example"})
provider = TracerProvider(resource=resource)
trace.set_tracer_provider(provider)

otlp_exporter = OTLPSpanExporter(endpoint=OTEL_ENDPOINT, insecure=True)
span_processor = BatchSpanProcessor(otlp_exporter)
provider.add_span_processor(span_processor)

app = FastAPI()

# Instrumenta FastAPI automaticamente
FastAPIInstrumentor.instrument_app(app)


@app.get("/")
async def root():
    return {"message": "Olá — tracing ativo (FastAPI)"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("fastapi_tracing:app", host="0.0.0.0", port=8000, reload=True)
