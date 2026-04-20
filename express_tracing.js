/* Exemplo de instrumentação OpenTelemetry para Express (Node.js)

Instalar dependências:
npm install express
npm install @opentelemetry/sdk-node @opentelemetry/api @opentelemetry/auto-instrumentations-node \
  @opentelemetry/exporter-trace-otlp-grpc

Uso:
1. Ajuste OTEL_EXPORTER_OTLP_ENDPOINT via env (padrão: http://localhost:4317)
2. Inicie o Collector
3. Rode: `node express_tracing.js`
*/

const express = require('express');
const { NodeSDK } = require('@opentelemetry/sdk-node');
const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-grpc');
const { getNodeAutoInstrumentations } = require('@opentelemetry/auto-instrumentations-node');

const OTEL_ENDPOINT = process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'localhost:4317';

const traceExporter = new OTLPTraceExporter({ url: OTEL_ENDPOINT });

const sdk = new NodeSDK({
  traceExporter,
  instrumentations: [getNodeAutoInstrumentations()],
});

sdk.start()
  .then(() => console.log('OpenTelemetry SDK iniciado'))
  .catch((err) => console.error('Erro ao iniciar OTel SDK', err));

const app = express();

app.get('/', (req, res) => {
  res.json({ message: 'Olá — tracing ativo (Express)' });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`App escutando em http://localhost:${port}`));

process.on('SIGTERM', () => sdk.shutdown().then(() => process.exit(0)));
