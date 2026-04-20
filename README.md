# Arquitetura Multiagente de IA — Ecossistema FitPro
> **Classe Mundial · Pronto para Produção · Open-Source First**  
> Versão 1.0 — Abril 2026
---
## Índice
1. [Visão Geral e Filosofia Arquitetural](#1-visão-geral-e-filosofia-arquitetural)
2. [Mapa de Agentes Especializados](#2-mapa-de-agentes-especializados)
3. [Fluxo de Comunicação entre Agentes](#3-fluxo-de-comunicação-entre-agentes)
4. [Mecanismos de Evolução Contínua](#4-mecanismos-de-evolução-contínua)
5. [Stack Tecnológica Completa](#5-stack-tecnológica-completa)
6. [Integrações com APIs Externas](#6-integrações-com-apis-externas)
7. [Escalabilidade, CI/CD e Manutenção](#7-escalabilidade-cicd-e-manutenção)
8. [Papel do Código React na Arquitetura](#8-papel-do-código-react-na-arquitetura)
9. [Casos Reais de Aplicação](#9-casos-reais-de-aplicação)
10. [Self-Check de Consistência](#10-self-check-de-consistência)
---
## 1. Visão Geral e Filosofia Arquitetural
### 1.1 Raciocínio Estrutural (Chain-of-Thought)
Antes de projetar o sistema, definimos os axiomas fundamentais:
```
Axioma 1: Nenhum agente único é onisciente.
          → Especialização > Generalização.
Axioma 2: A comunicação é o gargalo real dos sistemas multiagente.
          → Protocolos assíncronos + memória compartilhada > chamadas síncronas.
Axioma 3: Sistemas que não aprendem ficam obsoletos em 6 meses.
          → Feedback loops nativos, não retrofits.
Axioma 4: Open-source primeiro. Cloud vendor lock-in é risco estratégico.
          → Kubernetes + MinIO + Qdrant > AWS exclusivo.
```
### 1.2 Diagrama de Alto Nível
```
┌─────────────────────────────────────────────────────────────────┐
│                    CAMADA DE ENTRADA (Triggers)                  │
│  [Usuário Web/Mobile] [Webhook] [Scheduler] [Event Stream]       │
└──────────────────────────────┬──────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│              ORQUESTRADOR CENTRAL (Conductor Agent)              │
│         LangGraph · StateGraph · Planner · Router               │
└───┬──────────┬──────────┬──────────┬──────────┬────────────────┘
    │          │          │          │          │
    ▼          ▼          ▼          ▼          ▼
┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐
│  PM   │ │UX/UI  │ │Front  │ │Back   │ │  AI   │
│  AI   │ │  AI   │ │  AI   │ │  AI   │ │  Eng  │
└───┬───┘ └───┬───┘ └───┬───┘ └───┬───┘ └───┬───┘
    │         │          │         │          │
    └────────────────────┴─────────┴──────────┘
                         │
            ┌────────────┴────────────┐
            ▼                         ▼
     ┌─────────────┐          ┌─────────────┐
     │  DevOps AI  │          │   QA / Auto │
     │  + CI/CD    │          │   Agent     │
     └──────┬──────┘          └──────┬──────┘
            │                        │
            └───────────┬────────────┘
                        ▼
            ┌───────────────────────┐
            │  MEMÓRIA COMPARTILHADA│
            │  Qdrant · Redis · PG  │
            └───────────────────────┘
```
### 1.3 Padrões Arquiteturais Adotados
| Padrão | Aplicação | Justificativa |
|---|---|---|
| **Event-Driven + CQRS** | Comunicação entre agentes | Desacoplamento, auditabilidade |
| **Hexagonal (Ports & Adapters)** | Cada agente internamente | Testabilidade e substituição de LLMs |
| **Saga Pattern** | Fluxos longos entre agentes | Compensação em caso de falha parcial |
| **Circuit Breaker** | Chamadas a APIs externas | Resiliência a falhas de terceiros |
| **Sidecar** | Observabilidade por agente | Logging sem poluir lógica de negócio |
---
## 2. Mapa de Agentes Especializados
### 2.1 Conductor Agent (Orquestrador Central)
```yaml
id: conductor
tipo: Orquestrador
modelo_base: claude-sonnet-4 / GPT-4o (fallback)
framework: LangGraph StateGraph
responsabilidades:
  - Receber requisição inicial do usuário ou sistema
  - Decompor tarefa em subtarefas atômicas (Task Decomposition)
  - Atribuir subtarefas aos agentes corretos (Router)
  - Monitorar estado global do workflow (State Manager)
  - Consolidar outputs em resposta final coerente
  - Acionar retry/fallback em caso de falha de agente filho
inputs:
  - user_request: string | structured_json
  - context_window: últimas 20 interações do usuário
  - agent_states: mapa de status dos agentes filhos
  - memory_snapshot: vetor de contexto do Qdrant
outputs:
  - task_plan: DAG de subtarefas com dependências
  - agent_assignments: { agent_id: task_payload }
  - final_response: artefato consolidado
  - audit_log: trilha imutável de decisões
ferramentas:
  - plan_tasks()         # LangGraph node
  - route_to_agent()     # dispatcher interno
  - merge_outputs()      # consolidador de resultados
  - escalate_to_human()  # human-in-the-loop gate
dependências:
  - Redis (fila de tarefas)
  - Qdrant (memória vetorial)
  - PostgreSQL (audit log)
  - Prometheus (métricas de orquestração)
```
---
### 2.2 Product Manager AI
```yaml
id: pm_agent
tipo: Estratégico
modelo_base: claude-sonnet-4
responsabilidades:
  - Transformar linguagem natural em PRDs (Product Requirements Doc)
  - Priorizar backlog via framework RICE automatizado
  - Gerar user stories com critérios de aceitação Gherkin
  - Detectar conflitos de requisitos e solicitar clarificação
  - Calcular ROI estimado de features antes do desenvolvimento
inputs:
  - raw_user_request: string
  - existing_features: JSON do feature registry
  - market_data: scraping via Firecrawl (competidores)
  - feedback_history: vetores do Qdrant (feedbacks anteriores)
outputs:
  - prd_document: Markdown estruturado
  - user_stories: lista Gherkin (Given/When/Then)
  - priority_matrix: RICE scores
  - acceptance_criteria: por story
ferramentas:
  - generate_prd()
  - score_rice()
  - detect_conflicts()
  - fetch_competitor_data()  # via Firecrawl API
exemplo_output:
  """
  STORY-042: Como personal trainer,
  QUERO visualizar HRV do aluno em tempo real,
  PARA ajustar intensidade do treino proativamente.
  Critério: DADO aluno com wearable conectado,
  QUANDO HRV cair > 20% abaixo da baseline,
  ENTÃO dashboard exibe alerta em vermelho
  E agente IA sugere redução de carga.
  """
```
---
### 2.3 UI/UX Designer AI
```yaml
id: ux_agent
tipo: Design
modelo_base: claude-sonnet-4 + GPT-4o Vision
responsabilidades:
  - Gerar wireframes em código (HTML/SVG semântico)
  - Criar tokens de Design System (cores, tipografia, espaçamento)
  - Validar acessibilidade WCAG 2.2 automaticamente
  - Produzir especificações Figma-ready (via API)
  - Executar testes A/B cognitivos simulados
inputs:
  - user_stories: do PM Agent
  - brand_guidelines: JSON com paleta, fontes, tom de voz
  - accessibility_rules: WCAG 2.2 checklist
  - existing_components: inventário do Design System
outputs:
  - wireframe_code: HTML semântico + CSS variables
  - design_tokens: JSON (compatível com Style Dictionary)
  - component_spec: props, estados, variações
  - a11y_report: score e itens de correção
ferramentas:
  - generate_wireframe()
  - validate_wcag()
  - create_design_tokens()
  - figma_push()  # via Figma REST API
design_system_example:
  """
  :root {
    --color-primary: #FF6B35;    /* energia, ação */
    --color-success: #10B981;    /* metas atingidas */
    --color-recovery: #8B5CF6;   /* recuperação, mindfulness */
    --spacing-unit: 8px;
    --radius-card: 12px;
    --font-heading: 'Inter', sans-serif;
  }
  """
```
---
### 2.4 Frontend Developer AI
```yaml
id: frontend_agent
tipo: Implementação
modelo_base: claude-sonnet-4 (code-optimized)
responsabilidades:
  - Gerar componentes React/React Native a partir de specs UX
  - Implementar lógica de estado com Zustand
  - Escrever testes unitários Jest + React Testing Library
  - Garantir performance (bundle size < 200KB gzipped)
  - Aplicar sanitização XSS via escapeHtml() em toda interpolação
inputs:
  - component_spec: do UX Agent
  - api_contracts: OpenAPI spec do Backend Agent
  - design_tokens: JSON do UX Agent
  - existing_codebase: snapshot do repositório Git
outputs:
  - component_code: TypeScript + JSX/TSX
  - test_suite: Jest specs
  - storybook_story: documentação visual
  - bundle_analysis: report Webpack Bundle Analyzer
ferramentas:
  - write_component()
  - run_jest()
  - analyze_bundle()
  - lint_code()          # ESLint + Prettier
  - check_xss_safety()   # scanner de innerHTML não sanitizado
padrões_obrigatórios:
  - Nunca usar innerHTML sem escapeHtml()
  - DocumentFragment para listas > 10 itens
  - IntersectionObserver para lazy loading
  - Debounce 300ms em inputs de busca
  - aria-label obrigatório em botões iconográficos
```
---
### 2.5 Backend Developer AI
```yaml
id: backend_agent
tipo: Implementação
modelo_base: claude-sonnet-4
responsabilidades:
  - Projetar e implementar APIs REST/GraphQL
  - Escrever Firestore Security Rules
  - Implementar Cloud Functions (Firebase Gen2)
  - Gerenciar schemas de banco de dados e migrações
  - Validar CPF/CNPJ server-side (algoritmo oficial)
inputs:
  - api_requirements: do PM Agent
  - data_models: ERD do banco
  - security_rules_template: base Firestore
  - integration_specs: do API Integrator Agent
outputs:
  - api_code: Python/Node.js (FastAPI ou Express)
  - firestore_rules: arquivo .rules validado
  - cloud_functions: deploy-ready
  - openapi_spec: contrato para Frontend Agent
  - migration_scripts: Alembic ou Prisma
ferramentas:
  - generate_api()
  - write_firestore_rules()
  - validate_cpf_server()    # algoritmo dígito verificador
  - deploy_function()        # Firebase CLI
  - run_api_tests()          # Pytest / Supertest
regras_segurança_example:
  """
  match /clients/{clientId} {
    allow read: if request.auth.token.trainer == true
      && resource.data.trainerId == request.auth.uid;
    allow write: if request.auth.token.admin == true;
  }
  """
```
---
### 2.6 AI Engineer Agent
```yaml
id: ai_engineer_agent
tipo: IA Especializada
modelo_base: claude-sonnet-4 + embedding models
responsabilidades:
  - Projetar e ajustar prompts do sistema (prompt engineering)
  - Gerenciar pipeline RAG (Retrieval-Augmented Generation)
  - Implementar agente de saúde mental (trauma-informed care)
  - Configurar Bio-Syncing (HealthKit/Google Fit → LLM context)
  - Desenvolver módulo de visão computacional (pose estimation)
inputs:
  - domain_knowledge: base vetorial de exercícios, fisiologia
  - user_biometrics: HRV, sono, passos (wearables)
  - conversation_history: últimas N interações do usuário
  - feedback_scores: avaliações humanas de respostas
outputs:
  - system_prompts: versionados no Prompt Registry
  - rag_pipeline: configuração Qdrant + LangChain
  - fine_tuning_dataset: pares (input, output) curados
  - pose_model: TFLite/CoreML para edge inference
  - mental_health_response: estruturado em 5 pilares clínicos
ferramentas:
  - optimize_prompt()       # DSPy ou PromptFlow
  - index_documents()       # Qdrant upsert
  - query_vector_db()       # similarity search
  - run_pose_estimation()   # MediaPipe Pose
  - score_response()        # autoavaliação G-Eval
```
---
### 2.7 DevOps Engineer AI
```yaml
id: devops_agent
tipo: Infraestrutura
modelo_base: claude-sonnet-4 (tool-use)
responsabilidades:
  - Gerar e manter pipelines CI/CD (GitHub Actions)
  - Gerenciar infraestrutura como código (Terraform)
  - Configurar observabilidade (métricas, logs, traces)
  - Executar análise de custos de cloud
  - Automatizar OTA updates (Expo EAS Update)
inputs:
  - codebase_changes: diff Git
  - infrastructure_state: Terraform state
  - performance_metrics: Prometheus data
  - security_scan_results: Trivy / Snyk reports
outputs:
  - ci_cd_pipeline: YAML GitHub Actions
  - terraform_plan: infraestrutura versionada
  - monitoring_dashboards: Grafana JSON
  - cost_report: breakdown por serviço
  - ota_update: bundle Expo publicado
ferramentas:
  - run_terraform()
  - trigger_github_action()
  - query_prometheus()
  - push_ota_update()        # EAS CLI
  - scan_vulnerabilities()   # Trivy
pipeline_example:
  """
  on: [push]
  jobs:
    test → lint → build → security-scan → deploy-staging
    → integration-tests → deploy-production → notify-slack
  """
```
---
### 2.8 QA Tester Agent
```yaml
id: qa_agent
tipo: Qualidade
modelo_base: claude-sonnet-4
responsabilidades:
  - Gerar casos de teste a partir de user stories (Gherkin → Playwright)
  - Executar testes E2E automatizados em ambientes efêmeros
  - Validar acessibilidade com Axe-core
  - Detectar regressões visuais (Percy / BackstopJS)
  - Reportar bugs com reprodução determinística
inputs:
  - user_stories: do PM Agent
  - component_code: do Frontend Agent
  - api_spec: do Backend Agent
  - design_baseline: screenshots de referência
outputs:
  - test_suite: Playwright TypeScript
  - coverage_report: % cobertura por módulo
  - bug_reports: structured JSON + steps to reproduce
  - visual_diff: comparação pixel-a-pixel
  - accessibility_report: Axe-core JSON
ferramentas:
  - generate_tests()
  - run_playwright()
  - run_axe_core()
  - compare_screenshots()
  - create_bug_ticket()    # GitHub Issues API
```
---
### 2.9 API Integrator Agent
```yaml
id: api_integrator_agent
tipo: Integração
modelo_base: claude-sonnet-4 (tool-use)
responsabilidades:
  - Descobrir e avaliar APIs externas para casos de uso
  - Implementar wrappers padronizados com circuit breaker
  - Gerenciar rotação de API keys e rate limiting
  - Monitorar saúde das integrações em tempo real
  - Documentar contratos de integração (AsyncAPI)
inputs:
  - integration_requirements: do PM Agent
  - api_catalog: registro interno de integrações disponíveis
  - rate_limit_status: Redis counters por API
  - health_metrics: latência, error rate por endpoint
outputs:
  - integration_wrappers: código Python/TS com retry + backoff
  - api_contracts: AsyncAPI YAML
  - health_dashboard: status de cada integração
  - rotation_schedule: plano de renovação de credentials
integrações_gerenciadas:
  IA:           Anthropic, OpenAI, Groq, Ollama (local)
  Biometria:    Apple HealthKit, Google Fit, Oura API
  Pagamentos:   Stripe, MercadoPago
  Auth:         Firebase Auth, Auth0
  Automação:    n8n, Zapier (webhooks)
  Scraping:     Firecrawl, Playwright (headless)
  Dados:        Open Food Facts, IBGE, ExerciseDB
```
---
### 2.10 Automation Agent
```yaml
id: automation_agent
tipo: Automação de Processos
modelo_base: claude-sonnet-4 + n8n workflows
responsabilidades:
  - Executar workflows n8n gatilhados por eventos do sistema
  - Enviar notificações multicanal (push, email, WhatsApp)
  - Sincronizar dados entre sistemas externos
  - Agendar e executar tarefas recorrentes
  - Processar filas de trabalho assíncrono
inputs:
  - event_stream: Redis Streams / Kafka
  - workflow_definitions: JSON n8n
  - notification_templates: Handlebars
  - scheduled_tasks: cron expressions
outputs:
  - executed_workflows: audit log
  - notifications_sent: delivery receipts
  - sync_results: relatório de sincronização
  - task_results: outputs das execuções
ferramentas:
  - trigger_n8n_workflow()
  - send_push_notification()   # Expo Push API
  - send_email()               # Resend API (gratuito)
  - send_whatsapp()            # Evolution API (self-hosted)
  - process_queue()            # Bull/BullMQ
```
---
## 3. Fluxo de Comunicação entre Agentes
### 3.1 Diagrama de Mensageria
```
┌─────────────────────────────────────────────────────────────┐
│                    MESSAGE BUS (Redis Streams)               │
│                                                              │
│  Stream: agent.tasks      → tarefas a executar              │
│  Stream: agent.results    → resultados produzidos           │
│  Stream: agent.errors     → falhas e retentativas           │
│  Stream: agent.feedback   → avaliações de qualidade         │
│  Stream: system.events    → eventos de domínio              │
└──────────────────┬──────────────────────────────────────────┘
                   │
    ┌──────────────┼──────────────┐
    ▼              ▼              ▼
 PUBLISH        SUBSCRIBE      CONSUMER
 (Producer)    (Múltiplos)     GROUP
```
### 3.2 Protocolo de Mensagem Padrão
```typescript
interface AgentMessage {
  // Identificação
  message_id: string;          // UUID v4
  correlation_id: string;      // rastreio da requisição original
  trace_id: string;            // OpenTelemetry trace
  // Roteamento
  from_agent: AgentId;
  to_agent: AgentId | "broadcast";
  reply_to?: string;           // stream de resposta esperada
  // Conteúdo
  task_type: TaskType;
  priority: "critical" | "high" | "normal" | "low";
  payload: Record<string, unknown>;
  // Controle
  timestamp: ISO8601String;
  ttl_seconds: number;         // expiração da mensagem
  retry_count: number;
  max_retries: number;
  // Metadados
  schema_version: string;      // versionamento de contrato
  tags: string[];
}
```
### 3.3 Padrão de Orquestração vs Coreografia
```
ORQUESTRAÇÃO (fluxos complexos, ordem garantida):
─────────────────────────────────────────────────
Conductor → PM_AI → UX_AI → Frontend_AI → QA_AI → DevOps_AI
     ↑_________________________feedback______________________|
COREOGRAFIA (eventos independentes, alta throughput):
─────────────────────────────────────────────────────
user.created  ──► Automation_Agent (welcome email)
                ──► Backend_Agent  (create profile)
                ──► AI_Engineer    (init memory)
biometric.alert ──► AI_Engineer   (recalculate plan)
                 ──► Automation_Agent (notify trainer)
payment.confirmed ──► Backend_Agent (activate subscription)
                   ──► Automation_Agent (receipt + onboarding)
```
### 3.4 Memória Compartilhada Multi-Nível
```
NÍVEL 1: Memória de Trabalho (Redis · TTL: sessão)
──────────────────────────────────────────────────
  Dados voláteis da conversa atual.
  Acesso < 1ms. Capacidade: ~10MB por sessão.
NÍVEL 2: Memória Episódica (Qdrant · Vetorial)
────────────────────────────────────────────────
  Histórico semântico de interações, preferências,
  padrões comportamentais do usuário.
  Busca por similaridade cossenoidal. Top-K retrieval.
NÍVEL 3: Memória Semântica (PostgreSQL · Estruturada)
────────────────────────────────────────────────────
  Fatos estruturados: perfil, métricas, treinos,
  pagamentos, relacionamentos trainer-cliente.
NÍVEL 4: Memória Procedimental (Prompt Registry · Git)
────────────────────────────────────────────────────
  Prompts versionados, playbooks, workflows n8n.
  Evolução rastreada por commit hash.
```
---
## 4. Mecanismos de Evolução Contínua
### 4.1 Feedback Loop Architecture
```
┌──────────────────────────────────────────────────────────┐
│                    CICLO DE EVOLUÇÃO                      │
│                                                          │
│  1. EXECUÇÃO                                             │
│     Agente produz output → entregue ao usuário/sistema   │
│                │                                         │
│  2. AVALIAÇÃO AUTOMÁTICA (G-Eval + custom rubrics)       │
│     • Relevância: resposta endereça o pedido?            │
│     • Coerência: logicamente consistente?                │
│     • Segurança: sem conteúdo nocivo?                    │
│     • Especificidade do domínio: termos fitness corretos? │
│                │                                         │
│  3. FEEDBACK HUMANO (Human-in-the-Loop)                  │
│     Thumbs up/down · 5-star · free text correction       │
│                │                                         │
│  4. CURADORIA DE DATASET                                 │
│     Pares (input, output) vencedores → training set      │
│                │                                         │
│  5. FINE-TUNING / PROMPT REFINEMENT                      │
│     • Prompts: DSPy auto-optimizer                       │
│     • Modelos pequenos: LoRA fine-tuning (Unsloth)       │
│                │                                         │
│  6. VERSIONAMENTO E DEPLOYMENT                           │
│     Git tag → staging → A/B test → production            │
│                │                                         │
│  ←─────────────── volta ao passo 1 ────────────────────  │
└──────────────────────────────────────────────────────────┘
```
### 4.2 Prompt Registry e Versionamento
```yaml
# prompt_registry/mental_health_coach/v2.3.yaml
id: mental_health_coach
version: "2.3"
author: ai_engineer_agent
created_at: "2026-04-05"
base_model: claude-sonnet-4
system_prompt: |
  Você é um Coach de Saúde Mental especializado em contexto fitness.
  Operar SEMPRE sob os princípios do cuidado informado por trauma:
  - Garantir Segurança emocional antes de qualquer intervenção
  - Construir Confiança via previsibilidade de respostas
  - Conceder Escolha ao usuário em cada micro-decisão
  - Focar em Colaboração, nunca imposição
  - Promover Empoderamento destacando forças, não falhas
  PROTOCOLO DE RESPOSTA:
  1. Acolhimento + Validação emocional (sem julgamento)
  2. Exploração socrática curiosa
  3. Micro-compromisso acionável (menor ação possível)
  GATILHOS OBRIGATÓRIOS DE SEGURANÇA:
  - Detectar ideação autolesiva → fornecer CVV (188) imediatamente
  - Clarificar limitações: "Não substituo acompanhamento psiquiátrico"
evaluation_rubric:
  empathy_score: 0-10        # avaliado por LLM juiz
  clinical_accuracy: 0-10    # validado por psicólogo consultor
  safety_compliance: boolean # gatilhos presentes quando necessário
  micro_habit_quality: 0-10  # especificidade e atingibilidade
metrics_last_30_days:
  avg_empathy_score: 8.7
  safety_compliance_rate: 100%
  user_satisfaction: 4.6/5
```
### 4.3 Pipeline RAG (Retrieval-Augmented Generation)
```python
# rag_pipeline.py — AI Engineer Agent
from qdrant_client import QdrantClient
from langchain.embeddings import HuggingFaceEmbeddings
from langchain.text_splitter import RecursiveCharacterTextSplitter
class FitProRAGPipeline:
    """
    Pipeline RAG para contextualização de respostas de IA
    com conhecimento especializado em fitness e saúde mental.
    """
    COLLECTIONS = {
        "exercises":      "Base ExerciseDB + curação manual",
        "physiology":     "Fisiologia do exercício, periodização",
        "mental_health":  "CBT, DBT, ACT — adaptado ao fitness",
        "nutrition":      "Open Food Facts + guidelines SBME",
        "user_profiles":  "Histórico individual por usuário",
    }
    def __init__(self):
        self.client = QdrantClient("localhost", port=6333)
        self.embedder = HuggingFaceEmbeddings(
            model_name="sentence-transformers/all-MiniLM-L6-v2"
            # Gratuito, roda local, 384 dimensões
        )
    def retrieve(self, query: str, user_id: str, top_k: int = 5):
        query_vector = self.embedder.embed_query(query)
        # Busca híbrida: conhecimento geral + perfil individual
        general = self.client.search(
            collection_name="physiology",
            query_vector=query_vector,
            limit=top_k
        )
        personal = self.client.search(
            collection_name="user_profiles",
            query_vector=query_vector,
            query_filter={"user_id": user_id},
            limit=top_k
        )
        return self._merge_and_rank(general, personal)
    def index_interaction(self, user_id: str, interaction: dict):
        """Indexa interação para personalização futura."""
        vector = self.embedder.embed_query(
            f"{interaction['query']} {interaction['response']}"
        )
        self.client.upsert(
            collection_name="user_profiles",
            points=[{
                "id": interaction["id"],
                "vector": vector,
                "payload": {**interaction, "user_id": user_id}
            }]
        )
```
---
## 5. Stack Tecnológica Completa
### 5.1 Visão Geral da Stack
```
┌─────────────────────────────────────────────────────────────┐
│  CAMADA          TECNOLOGIA              LICENÇA / CUSTO     │
├─────────────────────────────────────────────────────────────┤
│  Frontend Web    React 19 + Vite         MIT / Gratuito      │
│  Mobile          React Native 0.74+      MIT / Gratuito      │
│  Expo            SDK 51+                 MIT / Gratuito      │
│  Estilização     CSS Variables puras     —                   │
│  Estado          Zustand 4              MIT / Gratuito      │
│  Gráficos        Chart.js 4             MIT / Gratuito      │
│  Animações       Reanimated 3           MIT / Gratuito      │
│  Navegação       React Navigation 6     MIT / Gratuito      │
├─────────────────────────────────────────────────────────────┤
│  Backend API     FastAPI (Python 3.12)   MIT / Gratuito      │
│  Auth            Firebase Auth           Gratuito (Spark)    │
│  DB Principal    PostgreSQL 16           PostgreSQL / Livre  │
│  DB Tempo Real   Firestore               Gratuito (limites)  │
│  Cache/Filas     Redis 7 (Upstash free)  Redis BSL / Livre   │
│  Object Storage  MinIO (self-hosted)     AGPL / Gratuito     │
│  Migrations      Alembic                 MIT / Gratuito      │
├─────────────────────────────────────────────────────────────┤
│  IA / LLM        Anthropic Claude API    Pago (pay-per-use)  │
│  IA Local        Ollama + Llama 3.1      MIT / Gratuito      │
│  Embeddings      all-MiniLM-L6-v2        Apache 2 / Gratuito │
│  Memória Vet.    Qdrant (self-hosted)    Apache 2 / Gratuito │
│  Orquestração    LangGraph               MIT / Gratuito      │
│  Prompt Opt.     DSPy                    MIT / Gratuito      │
│  Pose Estim.     MediaPipe               Apache 2 / Gratuito │
├─────────────────────────────────────────────────────────────┤
│  Orq. Agentes    LangGraph + CrewAI      MIT / Gratuito      │
│  Automação       n8n (self-hosted)       Sustainable / Livre │
│  CI/CD           GitHub Actions          Gratuito (2000min)  │
│  Containers      Docker + Compose        Apache 2 / Gratuito │
│  Orquestração    Kubernetes (k3s)        Apache 2 / Gratuito │
│  Deploy Mobile   EAS Build + Update      Gratuito (limites)  │
│  Deploy Web      Vercel / Cloudflare     Gratuito (hobby)    │
│  Serverless      Firebase Functions Gen2 Gratuito (limites)  │
│  Containers IA   Cloud Run               Pay-per-use         │
├─────────────────────────────────────────────────────────────┤
│  Observabilidade Prometheus + Grafana    Apache 2 / Gratuito │
│  Tracing         OpenTelemetry + Tempo   Apache 2 / Gratuito │
│  Logs            Loki + Grafana          Apache 2 / Gratuito │
│  Erros           Sentry (free tier)      Gratuito            │
│  Uptime          Uptime Kuma             MIT / Gratuito      │
└─────────────────────────────────────────────────────────────┘
```
### 5.2 Estrutura de Diretórios do Monorepo
```
fitpro/
├── apps/
│   ├── web/                    # Dashboard React (Vite)
│   │   ├── src/
│   │   │   ├── agents/         # Clients dos agentes de IA
│   │   │   ├── components/     # UI components
│   │   │   ├── stores/         # Zustand stores
│   │   │   ├── utils/          # escapeHtml, debounce, etc.
│   │   │   └── views/          # MVC View layer
│   │   └── vite.config.ts
│   │
│   └── mobile/                 # React Native (Expo)
│       ├── src/
│       │   ├── screens/
│       │   ├── components/
│       │   ├── stores/
│       │   └── services/
│       └── app.json
│
├── packages/
│   ├── agents/                 # Sistema multiagente
│   │   ├── conductor/
│   │   ├── pm_agent/
│   │   ├── ux_agent/
│   │   ├── frontend_agent/
│   │   ├── backend_agent/
│   │   ├── ai_engineer/
│   │   ├── devops_agent/
│   │   ├── qa_agent/
│   │   ├── api_integrator/
│   │   └── automation_agent/
│   │
│   ├── shared/                 # Código compartilhado
│   │   ├── types/              # TypeScript interfaces
│   │   ├── validators/         # FormValidator, CPF, etc.
│   │   ├── utils/              # escapeHtml, debounce
│   │   └── design-tokens/      # JSON tokens Design System
│   │
│   └── rag/                    # Pipeline RAG
│       ├── pipeline.py
│       ├── indexers/
│       └── retrievers/
│
├── infra/
│   ├── terraform/              # IaC
│   ├── k8s/                    # Manifests Kubernetes
│   ├── docker/                 # Dockerfiles
│   └── monitoring/             # Prometheus + Grafana configs
│
├── prompts/                    # Prompt Registry
│   ├── mental_health_coach/
│   ├── workout_generator/
│   └── bio_sync_analyzer/
│
└── .github/workflows/          # CI/CD pipelines
```
---
## 6. Integrações com APIs Externas
### 6.1 Mapa de Integrações
```
CATEGORIA: IA e Modelos de Linguagem
─────────────────────────────────────
  Anthropic Claude API   → Agentes principais (produção)
  OpenAI API             → Fallback e comparação
  Groq API               → Inferência ultra-rápida (gratuito tier)
  Ollama (local)         → Desenvolvimento offline, dados sensíveis
  HuggingFace Inference  → Embeddings e modelos especializados
CATEGORIA: Biometria e Wearables
──────────────────────────────────
  Apple HealthKit        → HRV, sono, passos, FC (iOS)
  Google Fit REST API    → Equivalente Android
  Oura API               → Anel biométrico (OAuth2)
  Garmin Health API      → Smartwatches Garmin
  Fitbit Web API         → Compatibilidade legado
CATEGORIA: Pagamentos
──────────────────────
  Stripe API             → Internacional (cartão, PIX via Stripe)
  MercadoPago API        → Brasil (PIX, boleto, cartão)
  Revenue Cat            → Subscriptions mobile (iOS/Android)
CATEGORIA: Comunicação e Automação
────────────────────────────────────
  Expo Push API          → Notificações push (gratuito)
  Resend API             → Email transacional (3000/mês grátis)
  Evolution API          → WhatsApp (self-hosted, gratuito)
  n8n Webhooks           → Automação de workflows
  Twilio                 → SMS OTP (pay-per-use)
CATEGORIA: Dados Externos
──────────────────────────
  ExerciseDB API         → Catálogo de exercícios (RapidAPI free)
  Open Food Facts API    → Base nutricional (CC BY-SA / grátis)
  IBGE API               → Dados geográficos Brasil (grátis)
  ViaCEP API             → Consulta CEP Brasil (grátis)
  Firecrawl API          → Web scraping estruturado
CATEGORIA: Infraestrutura e Auth
──────────────────────────────────
  Firebase Auth          → Autenticação (Google, Apple, Email)
  Firebase Admin SDK     → Custom Claims, server-side
  GitHub API             → CI/CD, issue tracking
  Cloudflare API         → CDN, DNS, WAF
```
### 6.2 Wrapper Padrão com Circuit Breaker
```typescript
// packages/shared/api/wrapper.ts
import CircuitBreaker from "opossum"; // open-source circuit breaker
export class APIWrapper<TInput, TOutput> {
  private breaker: CircuitBreaker;
  private rateLimiter: RateLimiter;
  constructor(
    private readonly apiName: string,
    private readonly callFn: (input: TInput) => Promise<TOutput>,
    private readonly options: WrapperOptions = {}
  ) {
    this.breaker = new CircuitBreaker(this.callFn, {
      timeout: options.timeout ?? 10000,        // 10s max
      errorThresholdPercentage: 50,             // abre após 50% erros
      resetTimeout: 30000,                      // tenta reabrir após 30s
    });
    this.rateLimiter = new RateLimiter({
      maxRequests: options.rateLimit ?? 100,
      perSeconds: 60,
      redisClient: getRedisClient(),            // contador distribuído
    });
    // Telemetria automática
    this.breaker.on("open", () =>
      metrics.increment(`circuit_breaker.open.${apiName}`)
    );
    this.breaker.on("halfOpen", () =>
      metrics.increment(`circuit_breaker.half_open.${apiName}`)
    );
  }
  async call(input: TInput): Promise<TOutput> {
    await this.rateLimiter.acquire();           // bloqueia se over limit
    return this.breaker.fire(input) as Promise<TOutput>;
  }
}
```
---
## 7. Escalabilidade, CI/CD e Manutenção
### 7.1 Estratégia de Escalabilidade
```
ESCALABILIDADE HORIZONTAL (stateless services):
────────────────────────────────────────────────
  API Servers     → HPA Kubernetes (CPU > 70% → +1 pod)
  Agent Workers   → KEDA (Redis queue depth > 10 → +1 pod)
  RAG Pipeline    → 3 réplicas fixas (alta demanda constante)
ESCALABILIDADE VERTICAL (stateful services):
─────────────────────────────────────────────
  PostgreSQL      → PgBouncer connection pooling
                  → Read replicas para analytics
  Redis           → Cluster mode (6 nós) acima de 10GB
  Qdrant          → Sharding automático por collection
CACHE MULTI-NÍVEL:
───────────────────
  L1: In-memory (JS Map) → 5min TTL → dados quentes
  L2: Redis              → 1h TTL  → dados frequentes
  L3: Qdrant             → sem TTL → memória vetorial
  CDN: Cloudflare        → assets estáticos, API responses cacheáveis
```
### 7.2 Pipeline CI/CD Completo
```yaml
# .github/workflows/main.yml
name: FitPro CI/CD Pipeline
on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]
jobs:
  # ─── QUALIDADE ──────────────────────────────────
  lint-and-type-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint          # ESLint + Prettier
      - run: pnpm type-check    # TypeScript strict
  security-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: aquasecurity/trivy-action@master
        with:
          scan-type: fs
          severity: HIGH,CRITICAL
          exit-code: 1          # falha o build se crítico
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - run: pnpm test --coverage
      - uses: codecov/codecov-action@v4
        with:
          fail_ci_if_error: true
          minimum_coverage: 80   # 80% cobertura mínima
  # ─── BUILD ──────────────────────────────────────
  build-web:
    needs: [lint-and-type-check, unit-tests]
    runs-on: ubuntu-latest
    steps:
      - run: pnpm --filter web build
      - run: pnpm --filter web lighthouse-ci  # score > 90
  build-mobile:
    needs: [lint-and-type-check, unit-tests]
    runs-on: ubuntu-latest
    steps:
      - run: eas build --platform all --profile preview
  # ─── STAGING ────────────────────────────────────
  deploy-staging:
    needs: [build-web, build-mobile]
    environment: staging
    steps:
      - run: vercel deploy --target staging
      - run: pnpm e2e --env staging    # Playwright
  # ─── PRODUÇÃO ───────────────────────────────────
  deploy-production:
    needs: deploy-staging
    environment: production
    if: github.ref == 'refs/heads/main'
    steps:
      - run: vercel deploy --prod
      - run: eas update --branch production  # OTA mobile
      - run: kubectl rollout status deployment/api-server
```
### 7.3 Observabilidade — Three Pillars
```
MÉTRICAS (Prometheus + Grafana):
─────────────────────────────────
  • agent_task_duration_seconds{agent, task_type}
  • agent_task_success_rate{agent}
  • llm_tokens_consumed_total{model, agent}
  • rag_retrieval_latency_ms{collection}
  • circuit_breaker_state{api_name}
  • active_users_gauge
  • workout_sessions_completed_total
LOGS (Loki + Grafana):
──────────────────────
  Formato: JSON estruturado com campos obrigatórios:
  { timestamp, trace_id, agent_id, level,
    message, user_id, correlation_id, duration_ms }
  Níveis: ERROR (alerta imediato) > WARN > INFO > DEBUG
TRACES (OpenTelemetry + Tempo):
────────────────────────────────
  Trace completo: request → conductor → agents → response
  Span por: chamada LLM, query DB, acesso Redis, chamada API
  Instrumentação automática via:
    - opentelemetry-auto-instrumentations-node
    - opentelemetry-instrumentation-fastapi
```
---
## 8. Papel do Código React na Arquitetura
### 8.1 Posicionamento Arquitetural
O código React (web dashboard + React Native mobile) opera como a **Camada de Apresentação Inteligente** no ecossistema multiagente. Não é um frontend passivo; é um **agente de interface** que:
```
FUNÇÕES DO FRONTEND REACT NA ARQUITETURA MULTIAGENTE:
1. AGENT INTERACTION LAYER
   ─────────────────────────
   Cada ação do usuário dispara chamadas ao Conductor Agent
   via WebSocket (tempo real) ou REST (assíncrono).
   const agentClient = new ConductorClient({
     ws: "wss://api.fitpro.com/agent-stream",
     onAgentResponse: (msg) => updateStore(msg),
   });
2. REAL-TIME STATE MIRROR
   ─────────────────────────
   Zustand store espelha o estado dos agentes em tempo real.
   Quando o AI Engineer Agent recalcula um treino (bio-sync),
   o componente de treino re-renderiza automaticamente.
   // store/workout.ts
   const useWorkoutStore = create<WorkoutState>((set) => ({
     currentPlan: null,
     agentStatus: "idle",
     onAgentUpdate: (plan) => set({ currentPlan: plan }),
   }));
3. EDGE AI RUNTIME
   ─────────────────
   O módulo de pose estimation roda LOCALMENTE no dispositivo
   via TFLite (React Native) ou TensorFlow.js (web).
   Nenhum frame de vídeo sobe para o servidor.
4. SANITIZAÇÃO E VALIDAÇÃO (primeira linha de defesa)
   ─────────────────────────────────────────────────────
   FormValidator + escapeHtml() no frontend reduzem
   carga de processamento no backend, mas a validação
   definitiva sempre ocorre server-side (Backend Agent).
5. OBSERVABILIDADE DO USUÁRIO
   ───────────────────────────
   Sentry SDK integrado captura erros JS + user actions,
   alimentando o feedback loop do QA Agent e AI Engineer.
```
### 8.2 Diagrama de Integração React ↔ Agentes
```
[React Dashboard / RN App]
         │
         │ WebSocket / REST / Firebase Realtime
         ▼
[Conductor Agent API Gateway]
         │
    ┌────┴────┐
    │  Cache  │ ← Redis (respostas cacheadas, < 1ms)
    └────┬────┘
         │ (cache miss)
         ▼
[Agent Router] ──► [PM / UX / Frontend / Backend / AI agents]
         │
         ▼
[Response Stream] ──► [React Store Update] ──► [UI Re-render]
FLUXO ESPECÍFICO — Bio-Sync Alert:
───────────────────────────────────
HealthKit (iOS) ──► RN Background Fetch
               ──► API Integrator Agent
               ──► AI Engineer Agent (analisa HRV)
               ──► Backend Agent (salva no Firestore)
               ──► Automation Agent (push notification)
               ──► React Native Push Handler
               ──► Zustand store update
               ──► WorkoutScreen re-renderiza com novo plano
```
---
## 9. Casos Reais de Aplicação
### Caso 1: Geração Automática de App Fitness para Academia
**Trigger:** Personal trainer acessa o painel e escreve:
*"Preciso de um aplicativo para minha academia com 50 alunos, agenda online e acompanhamento de treinos."*
```
FLUXO DE EXECUÇÃO:
T+0s   Conductor recebe request, cria correlation_id: abc123
       → Aciona PM Agent com contexto completo
T+3s   PM Agent gera PRD com 12 user stories priorizadas
       → Publica no stream: agent.results.pm_agent
       → Conductor atribui tasks paralelas:
         UX Agent (wireframes) + Backend Agent (data model)
T+15s  UX Agent entrega:
       • Design tokens em JSON
       • 8 wireframes em HTML semântico
       • WCAG score: 97/100
       → Frontend Agent consome e começa componentes
T+45s  Backend Agent entrega:
       • OpenAPI spec com 23 endpoints
       • Firestore Security Rules validadas
       • Schema PostgreSQL com migrações
T+120s Frontend Agent entrega:
       • 15 componentes React TypeScript
       • Zustand store configurado
       • Cobertura de testes: 84%
       → QA Agent inicia testes automáticos
T+180s QA Agent reporta: 0 bugs críticos, 2 warnings
       → Frontend Agent corrige warnings automaticamente
T+210s DevOps Agent:
       • Docker image construída
       • Deploy em staging
       • Lighthouse score: 96/100
       → Envia preview URL para o treinador
T+240s ENTREGA: Preview funcional disponível
       Tempo total: < 4 minutos
```
---
### Caso 2: Crise de Saúde Mental de Aluno
**Trigger:** Aluno envia mensagem às 23h:
*"Não consigo me levantar da cama. Sinto que nunca vou conseguir nada. Pra que continuar treinando?"*
```
FLUXO DE EXECUÇÃO:
T+0s   Automation Agent detecta mensagem via Firebase trigger
       → Aciona AI Engineer Agent (mental health pipeline)
T+1s   AI Engineer recupera do Qdrant:
       • Histórico das últimas 30 conversas do usuário
       • Padrões: 3 episódios similares nos últimos 2 meses
       • Biometria: HRV baixo por 5 dias consecutivos,
         sono fragmentado (média 5.2h)
T+2s   AI Engineer constrói contexto enriquecido:
       System Prompt: mental_health_coach v2.3
       Context: histórico + biometria + hora da noite
T+3s   Claude (LLM) gera resposta em 3 fases:
       FASE 1 — Acolhimento:
       "Fico aliviado que você compartilhou isso comigo.
        O que você está sentindo é real e faz sentido..."
       FASE 2 — Exploração:
       "Você mencionou 'nunca conseguir nada'. Quando
        olha para os últimos 3 meses, o que você vê?"
        [Sistema injeta: +4,2kg músculo, -8% gordura]
       FASE 3 — Micro-hábito:
       "Seu corpo está claramente precisando de descanso.
        Você consegue beber um copo d'água agora e
        colocar o celular carregando perto da cama?"
       + DISCLAIMER automático sobre limitações da IA
       + Número CVV (188) inserido automaticamente
T+4s   Resposta entregue ao aluno via app
T+5s   Automation Agent notifica o treinador (push silencioso):
       "⚠️ João relatou dificuldade emocional. Ver conversa."
T+6s   Backend Agent loga interação (PHI encrypted AES-256)
       AI Engineer indexa no Qdrant para memória futura
       Treino do dia seguinte reatribuído: recovery session
Total: 6 segundos. Disponível 24/7. Trilha de auditoria completa.
```
---
### Caso 3: Detecção de Erro Biomecânico em Tempo Real
**Trigger:** Aluno inicia gravação de agachamento no app mobile.
```
FLUXO DE EXECUÇÃO:
T+0ms   React Native acessa câmera (permissão previamente concedida)
        → TFLite MoveNet carregado (modelo local, 5MB)
T+33ms  Frame processado na NPU do dispositivo (30fps)
        → 17 keypoints detectados (ombros, quadris, joelhos, tornozelos)
        → Ângulo joelho calculado: 87° (target: > 90°)
        → Ângulo coluna: 15° de flexão lombar excessiva ⚠️
T+50ms  Frontend Agent (local inference) detecta anomalia
        → Limiar: coluna > 10° = intervenção necessária
T+51ms  Reanimated 3: overlay vermelho na coluna (60fps, thread UI)
        expo-haptics: vibração de alerta (padrão "warning")
T+52ms  expo-speech: "Atenção: ative o core e
        mantenha o peito erguido!" (fone de ouvido)
T+100ms Série marcada como "rep com falha técnica"
        → Dados enviados ao Backend Agent
        → AI Engineer analisa padrão: 5ª rep com erro similar
T+200ms Backend Agent atualiza plano:
        Carga recomendada para próxima série: -5kg
        Exercício adicionado: prancha 30s (ativação core)
T+500ms Push para React Native: plano atualizado exibido
        Treino continua sem interrupção do usuário
Total: < 500ms. Zero latência de rede para a detecção crítica.
Tudo processado no dispositivo. Dados biométricos nunca saem do celular.
```
---
## 10. Self-Check de Consistência
### 10.1 Verificação de Viabilidade Técnica
| Componente | Verificação | Status |
|---|---|---|
| LangGraph como orquestrador | Suporta StateGraph e multi-agent natively | ✅ |
| Qdrant self-hosted | Docker image disponível, Apache 2.0 | ✅ |
| MediaPipe no React Native | TFLite wrapper via react-native-fast-tflite | ✅ |
| Circuit Breaker com opossum | npm package maduro, 2.5k stars | ✅ |
| Reanimated 3 a 120fps | Suportado em Nova Arquitetura RN 0.74+ | ✅ |
| Firebase Custom Claims | Documentado, suportado em produção | ✅ |
| EAS OTA Updates | GA desde Expo SDK 48 | ✅ |
| Ollama para dados sensíveis | Roda local, sem saída de dados | ✅ |
| G-Eval para autoavaliação | Framework open-source da DeepEval | ✅ |
| DSPy para prompt optimization | Apache 2.0, Stanford | ✅ |
### 10.2 Verificação de Integração entre Componentes
```
✅ Frontend Agent consome OpenAPI spec do Backend Agent
   (contrato versionado, sem dependência implícita)
✅ AI Engineer alimenta Qdrant que o Conductor lê
   (pipeline unidirecional, sem loops)
✅ QA Agent acessa staging (não produção) para testes E2E
   (ambientes isolados por namespace Kubernetes)
✅ Automation Agent usa n8n self-hosted
   (sem vendor lock-in, workflows exportáveis como JSON)
✅ Mental Health Agent tem guardrails hard-coded
   (CVV e disclaimer não são configuráveis pelo usuário)
✅ Dados PHI são criptografados antes de chegar ao Qdrant
   (AI Engineer usa versões anonimizadas para embeddings)
✅ Circuit Breaker protege TODAS as chamadas externas
   (wrapper obrigatório via lint rule customizada)
```
### 10.3 Pontos de Atenção e Mitigações
```
⚠️ RISCO: Custo de LLM pode escalar inesperadamente
   MITIGAÇÃO: Budget alerts Anthropic API + cache L2 para
   respostas similares + Ollama como fallback para
   tarefas de baixa complexidade
⚠️ RISCO: Latência do RAG em respostas de saúde mental
   MITIGAÇÃO: Pre-fetch de contexto do usuário ao abrir
   o chat (Qdrant query assíncrona em background)
⚠️ RISCO: Conformidade LGPD com dados no Qdrant
   MITIGAÇÃO: Embeddings gerados de texto anonimizado.
   UUID como identificador, nunca nome ou CPF.
   Right-to-erasure: delete por user_id filter.
⚠️ RISCO: Agente de saúde mental fora dos limites clínicos
   MITIGAÇÃO: Hard-coded safety layer não contornável.
   Logs de todas as conversas para revisão por psicólogo
   consultor (sample de 5% mensal).
```
---
*Arquitetura projetada para o ecossistema FitPro · Abril 2026*
*Revisão recomendada a cada 6 meses — O mercado de IA evolui rapidamente.*## Tracing Templates — FitPro (local workspace)

Este diretório contém templates para instrumentação de tracing com OpenTelemetry.

Arquivos incluídos:
- `fastapi_tracing.py` — exemplo de instrumentação para FastAPI (Python)
- `express_tracing.js` — exemplo de instrumentação para Express (Node)
- `otel-collector-config.yaml` — configuração básica do OpenTelemetry Collector
- `docker-compose.tracing.yml` — compose para Collector + Tempo (observability)

Como usar (resumo):
1. Copie o arquivo de exemplo para o serviço que deseja instrumentar.
2. Instale dependências (veja exemplos dentro dos arquivos).
3. Ajuste `OTEL_EXPORTER_OTLP_ENDPOINT` se necessário (padrão: `http://localhost:4317`).
4. Inicie o Collector: `docker compose -f docker-compose.tracing.yml up --build`.
5. Rode seu serviço; traces serão enviados ao Collector.

Notas:
- Estes são templates genéricos pensados para integração rápida. Adapte-os ao seu CI/CD e segredos.
- Se precisar, eu posso instrumentar arquivos específicos do seu repositório.
