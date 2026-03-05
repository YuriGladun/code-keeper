# API Gateway

## 📌 Overview

API Gateway serves as the entry point for all client requests in the microservices architecture. It routes requests to appropriate backend services (Inventory and Billing) and provides centralized authentication, logging, and monitoring.

## 🏗️ Architecture

```
┌─────────────┐
│   Clients   │
└──────┬──────┘
       │
       ▼
┌─────────────────┐
│  API Gateway    │  ← LoadBalancer Service
│  (Port 80/3000) │
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
    ▼         ▼
┌────────┐ ┌────────┐
│Inventory│ │Billing │
│ Service │ │Service │
└─────────┘ └────────┘
```

## 🚀 Features

- ✅ HTTP request routing and proxying
- ✅ Service discovery and load balancing
- ✅ Health checks and readiness probes
- ✅ Centralized logging with Winston
- ✅ CORS support
- ✅ Error handling and circuit breaking
- ✅ Docker containerization
- ✅ Kubernetes deployment ready

## 📋 Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0
- Docker (for containerization)
- Kubernetes cluster (for deployment)
- GitLab with CI/CD configured

## 🛠️ Local Development

### Installation

```bash
# Clone repository
git clone <your-gitlab-url>/api-gateway.git
cd api-gateway

# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Edit environment variables
nano .env
```

### Environment Variables

Create `.env` file:

```env
PORT=3000
NODE_ENV=development
INVENTORY_SERVICE_URL=http://localhost:8080
BILLING_SERVICE_URL=http://localhost:8081
```

### Running Locally

```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start

# Run tests
npm test

# Run linter
npm run lint
```

### Testing Endpoints

```bash
# Health check
curl http://localhost:3000/health

# Root endpoint
curl http://localhost:3000/

# Proxy to inventory
curl http://localhost:3000/api/inventory/items

# Proxy to billing
curl http://localhost:3000/api/billing/invoices
```

## 🐳 Docker

### Build Image

```bash
docker build -t api-gateway:latest .
```

### Run Container

```bash
docker run -d \
  -p 3000:3000 \
  -e INVENTORY_SERVICE_URL=http://inventory-app:8080 \
  -e BILLING_SERVICE_URL=http://billing-app:8081 \
  --name api-gateway \
  api-gateway:latest
```

### Docker Compose (Optional)

```yaml
version: '3.8'
services:
  api-gateway:
    build: .
    ports:
      - "3000:3000"
    environment:
      - INVENTORY_SERVICE_URL=http://inventory-app:8080
      - BILLING_SERVICE_URL=http://billing-app:8081
    depends_on:
      - rabbitmq
```

## ☸️ Kubernetes Deployment

### Deploy to Staging

```bash
# Create namespace
kubectl create namespace staging

# Apply manifests
kubectl apply -f k8s/configmap.yaml -n staging
kubectl apply -f k8s/deployment.yaml -n staging
kubectl apply -f k8s/service.yaml -n staging
kubectl apply -f k8s/deployment-rabbitmq.yaml -n staging
kubectl apply -f k8s/service-rabbitmq.yaml -n staging

# Check status
kubectl get pods -n staging
kubectl get svc -n staging
```

### Deploy to Production

```bash
# Create namespace
kubectl create namespace production

# Apply manifests
kubectl apply -f k8s/ -n production

# Check rollout status
kubectl rollout status deployment/api-gateway -n production
```

### Get LoadBalancer URL

```bash
kubectl get svc api-gateway -n staging
# or
kubectl get svc api-gateway -n production
```

## 🔄 CI/CD Pipeline

The GitLab CI/CD pipeline automatically:

1. **Build** - Installs dependencies
2. **Test** - Runs unit tests and linting
3. **Scan** - Security scanning with Snyk
4. **Containerize** - Builds and pushes Docker image
5. **Deploy to Staging** - Deploys to staging environment
6. **Approval** - Manual gate for production
7. **Deploy to Production** - Deploys to production

### Required GitLab CI/CD Variables

Set these in **Settings → CI/CD → Variables**:

| Variable | Description | Protected | Masked |
|----------|-------------|-----------|--------|
| `DOCKER_USERNAME` | Docker Hub username | ✅ | ❌ |
| `DOCKER_PASSWORD` | Docker Hub password | ✅ | ✅ |
| `SNYK_TOKEN` | Snyk API token | ✅ | ✅ |
| `KUBECONFIG_STAGING_CONTENT` | Base64 kubeconfig for staging | ✅ | ✅ |
| `KUBECONFIG_PRODUCTION_CONTENT` | Base64 kubeconfig for production | ✅ | ✅ |

### Generate Base64 Kubeconfig

```bash
# For staging
cat ~/.kube/config-staging | base64 -w 0

# For production
cat ~/.kube/config-production | base64 -w 0
```

## 📊 Monitoring

### Health Endpoints

- `GET /health` - Liveness probe
- `GET /ready` - Readiness probe

### Logs

```bash
# View logs in Kubernetes
kubectl logs -f deployment/api-gateway -n staging

# View logs locally
npm start
```

## 🔒 Security

- ✅ Non-root user in Docker container
- ✅ Health checks configured
- ✅ Resource limits set
- ✅ Secrets management via Kubernetes
- ✅ CORS configured
- ✅ Security scanning in CI/CD

## 📝 API Endpoints

### Gateway Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | API information |
| GET | `/health` | Health check |
| GET | `/ready` | Readiness check |

### Proxied Services

| Path | Target Service |
|------|----------------|
| `/api/inventory/*` | Inventory Service |
| `/api/billing/*` | Billing Service |

## 🐛 Troubleshooting

### Common Issues

**Issue: Service unavailable**
```bash
# Check if pods are running
kubectl get pods -n staging

# Check logs
kubectl logs -f <pod-name> -n staging
```

**Issue: Cannot connect to backend services**
```bash
# Verify services
kubectl get svc -n staging

# Test connectivity
kubectl run -it --rm debug --image=busybox --restart=Never -- wget -O- http://inventory-app:8080/health
```

## 🤝 Contributing

1. Create feature branch
2. Make changes
3. Run tests: `npm test`
4. Run linter: `npm run lint`
5. Commit and push
6. Create merge request

## 📄 License

MIT License

## 👥 Team

DevOps Team - Code-Keeper Project

---

For more information, see the main project documentation.
