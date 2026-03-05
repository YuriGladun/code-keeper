# Inventory App

## 📌 Overview

Inventory App is a RESTful microservice for managing inventory items. It provides CRUD operations for inventory management and integrates with PostgreSQL database for persistent storage.

## 🏗️ Architecture

```
┌──────────────────┐
│   API Gateway    │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Inventory App   │  ← ClusterIP Service (Port 8080)
│   (Node.js)      │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  PostgreSQL DB   │  ← StatefulSet
│   (Port 5432)    │
└──────────────────┘
```

## 🚀 Features

- ✅ RESTful API for inventory management
- ✅ PostgreSQL database integration
- ✅ CRUD operations (Create, Read, Update, Delete)
- ✅ Input validation with Joi
- ✅ Health checks and readiness probes
- ✅ Structured logging with Winston
- ✅ Connection pooling
- ✅ Docker containerization
- ✅ Kubernetes deployment with StatefulSet DB

## 📋 Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0
- PostgreSQL >= 15
- Docker (for containerization)
- Kubernetes cluster (for deployment)
- GitLab with CI/CD configured

## 🛠️ Local Development

### Installation

```bash
# Clone repository
git clone <your-gitlab-url>/inventory-app.git
cd inventory-app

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
PORT=8080
NODE_ENV=development
DB_HOST=localhost
DB_PORT=5432
DB_NAME=inventory
DB_USER=postgres
DB_PASSWORD=postgres
```

### Database Setup

```bash
# Start PostgreSQL with Docker
docker run -d \
  --name inventory-db \
  -e POSTGRES_DB=inventory \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -p 5432:5432 \
  postgres:15-alpine

# Or use existing PostgreSQL and create database
createdb inventory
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

## 📡 API Endpoints

### Health Checks

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check with DB status |
| GET | `/ready` | Readiness check |
| GET | `/` | API information |

### Inventory Operations

| Method | Endpoint | Description | Body |
|--------|----------|-------------|------|
| GET | `/items` | Get all items | - |
| GET | `/items/:id` | Get single item | - |
| POST | `/items` | Create new item | JSON |
| PUT | `/items/:id` | Update item | JSON |
| DELETE | `/items/:id` | Delete item | - |

### Request Examples

**Create Item:**
```bash
curl -X POST http://localhost:8080/items \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Laptop",
    "description": "Dell XPS 15",
    "quantity": 10,
    "price": 1299.99,
    "category": "Electronics"
  }'
```

**Get All Items:**
```bash
curl http://localhost:8080/items
```

**Get Item by ID:**
```bash
curl http://localhost:8080/items/1
```

**Update Item:**
```bash
curl -X PUT http://localhost:8080/items/1 \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Laptop",
    "description": "Dell XPS 15 Updated",
    "quantity": 8,
    "price": 1199.99,
    "category": "Electronics"
  }'
```

**Delete Item:**
```bash
curl -X DELETE http://localhost:8080/items/1
```

## 🐳 Docker

### Build Image

```bash
docker build -t inventory-app:latest .
```

### Run Container

```bash
docker run -d \
  -p 8080:8080 \
  -e DB_HOST=host.docker.internal \
  -e DB_PASSWORD=your_password \
  --name inventory-app \
  inventory-app:latest
```

### Docker Compose

```yaml
version: '3.8'
services:
  inventory-app:
    build: .
    ports:
      - "8080:8080"
    environment:
      - DB_HOST=inventorydb
      - DB_PASSWORD=postgres
    depends_on:
      - inventorydb
  
  inventorydb:
    image: postgres:15-alpine
    environment:
      - POSTGRES_DB=inventory
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=postgres
    volumes:
      - postgres-data:/var/lib/postgresql/data

volumes:
  postgres-data:
```

## ☸️ Kubernetes Deployment

### Deploy to Staging

```bash
# Create namespace
kubectl create namespace staging

# Apply manifests
kubectl apply -f k8s/pv.yaml -n staging
kubectl apply -f k8s/secrets.yaml -n staging
kubectl apply -f k8s/statefulset-db.yaml -n staging
kubectl apply -f k8s/service-db.yaml -n staging
kubectl apply -f k8s/deployment.yaml -n staging
kubectl apply -f k8s/service.yaml -n staging

# Check status
kubectl get pods -n staging
kubectl get svc -n staging
```

### Deploy to Production

```bash
kubectl create namespace production
kubectl apply -f k8s/ -n production
kubectl rollout status deployment/inventory-app -n production
```

### Access Database

```bash
# Port-forward to database
kubectl port-forward svc/inventorydb 5432:5432 -n staging

# Connect with psql
psql -h localhost -U postgres -d inventory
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

| Variable | Description | Protected | Masked |
|----------|-------------|-----------|--------|
| `DOCKER_USERNAME` | Docker Hub username | ✅ | ❌ |
| `DOCKER_PASSWORD` | Docker Hub password | ✅ | ✅ |
| `SNYK_TOKEN` | Snyk API token | ✅ | ✅ |
| `KUBECONFIG_STAGING_CONTENT` | Base64 kubeconfig for staging | ✅ | ✅ |
| `KUBECONFIG_PRODUCTION_CONTENT` | Base64 kubeconfig for production | ✅ | ✅ |

## 📊 Monitoring

### Health Endpoints

```bash
# Health check (includes DB status)
curl http://localhost:8080/health

# Readiness check
curl http://localhost:8080/ready
```

### Database Status

```bash
# Check database in Kubernetes
kubectl exec -it inventorydb-0 -n staging -- psql -U postgres -d inventory -c "SELECT COUNT(*) FROM items;"
```

### Logs

```bash
# Application logs
kubectl logs -f deployment/inventory-app -n staging

# Database logs
kubectl logs -f statefulset/inventorydb -n staging
```

## 🔒 Security

- ✅ Non-root user in Docker container
- ✅ Secrets management via Kubernetes Secrets
- ✅ Input validation with Joi
- ✅ SQL injection prevention (parameterized queries)
- ✅ Connection pooling with limits
- ✅ Health checks configured
- ✅ Resource limits set

## 🗄️ Database Schema

```sql
CREATE TABLE items (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  quantity INTEGER DEFAULT 0,
  price DECIMAL(10, 2),
  category VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## 🐛 Troubleshooting

### Database Connection Issues

```bash
# Check if database pod is running
kubectl get pods -n staging | grep inventorydb

# Check database logs
kubectl logs inventorydb-0 -n staging

# Test database connection
kubectl run -it --rm debug --image=postgres:15-alpine --restart=Never -- \
  psql -h inventorydb -U postgres -d inventory
```

### Application Not Starting

```bash
# Check pod status
kubectl describe pod <pod-name> -n staging

# Check logs
kubectl logs <pod-name> -n staging

# Check environment variables
kubectl exec <pod-name> -n staging -- env | grep DB_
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
