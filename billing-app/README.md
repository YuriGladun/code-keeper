# Billing App

## 📌 Overview

Billing App is a RESTful microservice for managing invoices and billing operations. It integrates with PostgreSQL for data persistence and RabbitMQ for asynchronous message processing, enabling event-driven billing workflows.

## 🏗️ Architecture

```
┌──────────────────┐
│   API Gateway    │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐      ┌──────────────────┐
│  Billing App     │◄─────│   RabbitMQ       │
│   (Node.js)      │      │  (Message Queue) │
│  Port 8081       │      └──────────────────┘
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  PostgreSQL DB   │  ← StatefulSet
│   (Port 5432)    │
└──────────────────┘
```

## 🚀 Features

- ✅ RESTful API for invoice management
- ✅ PostgreSQL database integration
- ✅ RabbitMQ message consumer
- ✅ Asynchronous billing processing
- ✅ CRUD operations for invoices
- ✅ Input validation with Joi
- ✅ Health checks and readiness probes
- ✅ Structured logging with Winston
- ✅ StatefulSet deployment for reliability

## 📋 Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0
- PostgreSQL >= 15
- RabbitMQ >= 3.12
- Docker (for containerization)
- Kubernetes cluster (for deployment)
- GitLab with CI/CD configured

## 🛠️ Local Development

### Installation

```bash
# Clone repository
git clone <your-gitlab-url>/billing-app.git
cd billing-app

# Install dependencies
npm install

# Create .env file
cp .env.example .env
```

### Environment Variables

Create `.env` file:

```env
PORT=8081
NODE_ENV=development
DB_HOST=localhost
DB_PORT=5432
DB_NAME=billing
DB_USER=postgres
DB_PASSWORD=postgres
RABBITMQ_URL=amqp://admin:admin@localhost:5672
```

### Services Setup

```bash
# Start PostgreSQL
docker run -d \
  --name billing-db \
  -e POSTGRES_DB=billing \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -p 5432:5432 \
  postgres:15-alpine

# Start RabbitMQ
docker run -d \
  --name rabbitmq \
  -e RABBITMQ_DEFAULT_USER=admin \
  -e RABBITMQ_DEFAULT_PASS=admin \
  -p 5672:5672 \
  -p 15672:15672 \
  rabbitmq:3.12-management-alpine
```

### Running Locally

```bash
# Development mode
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
| GET | `/health` | Health check with DB and RabbitMQ status |
| GET | `/ready` | Readiness check |
| GET | `/` | API information |

### Invoice Operations

| Method | Endpoint | Description | Body |
|--------|----------|-------------|------|
| GET | `/invoices` | Get all invoices | - |
| GET | `/invoices/:id` | Get single invoice | - |
| POST | `/invoices` | Create new invoice | JSON |
| PUT | `/invoices/:id` | Update invoice | JSON |
| DELETE | `/invoices/:id` | Delete invoice | - |

### Request Examples

**Create Invoice:**
```bash
curl -X POST http://localhost:8081/invoices \
  -H "Content-Type: application/json" \
  -d '{
    "customer_name": "John Doe",
    "amount": 299.99,
    "description": "Monthly subscription",
    "status": "pending"
  }'
```

**Get All Invoices:**
```bash
curl http://localhost:8081/invoices
```

**Get Invoices by Status:**
```bash
curl "http://localhost:8081/invoices?status=paid"
```

**Update Invoice:**
```bash
curl -X PUT http://localhost:8081/invoices/1 \
  -H "Content-Type: application/json" \
  -d '{
    "customer_name": "John Doe",
    "amount": 299.99,
    "description": "Monthly subscription - Updated",
    "status": "paid"
  }'
```

## 🐰 RabbitMQ Integration

### Message Format

The billing app consumes messages from the `billing_queue`:

```json
{
  "customer_name": "Jane Smith",
  "amount": 199.99,
  "description": "Product purchase"
}
```

### Publishing Messages

```bash
# Using RabbitMQ Management UI (http://localhost:15672)
# Username: admin
# Password: admin
# Queue: billing_queue

# Or using command line
docker exec rabbitmq rabbitmqadmin publish \
  routing_key=billing_queue \
  payload='{"customer_name":"Test User","amount":99.99,"description":"Test invoice"}'
```

### Message Processing

When a message is received:
1. App validates the message
2. Creates invoice in database with status "processing"
3. Acknowledges the message
4. If error occurs, message is requeued

## 🐳 Docker

### Build Image

```bash
docker build -t billing-app:latest .
```

### Run with Docker Compose

```yaml
version: '3.8'
services:
  billing-app:
    build: .
    ports:
      - "8081:8081"
    environment:
      - DB_HOST=billingdb
      - DB_PASSWORD=postgres
      - RABBITMQ_URL=amqp://admin:admin@rabbitmq:5672
    depends_on:
      - billingdb
      - rabbitmq
  
  billingdb:
    image: postgres:15-alpine
    environment:
      - POSTGRES_DB=billing
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=postgres
    volumes:
      - postgres-data:/var/lib/postgresql/data
  
  rabbitmq:
    image: rabbitmq:3.12-management-alpine
    environment:
      - RABBITMQ_DEFAULT_USER=admin
      - RABBITMQ_DEFAULT_PASS=admin
    ports:
      - "5672:5672"
      - "15672:15672"

volumes:
  postgres-data:
```

## ☸️ Kubernetes Deployment

### Deploy to Staging

```bash
kubectl create namespace staging

kubectl apply -f k8s/pv.yaml -n staging
kubectl apply -f k8s/secrets.yaml -n staging
kubectl apply -f k8s/statefulset-db.yaml -n staging
kubectl apply -f k8s/service-db.yaml -n staging
kubectl apply -f k8s/statefulset-app.yaml -n staging
kubectl apply -f k8s/service-app.yaml -n staging

kubectl get pods -n staging
```

### Deploy to Production

```bash
kubectl create namespace production
kubectl apply -f k8s/ -n production
kubectl rollout status statefulset/billing-app -n production
```

## 🔄 CI/CD Pipeline

1. **Build** - Installs dependencies
2. **Test** - Runs unit tests and linting
3. **Scan** - Security scanning with Snyk
4. **Containerize** - Builds and pushes Docker image
5. **Deploy to Staging** - Deploys to staging environment
6. **Approval** - Manual gate for production
7. **Deploy to Production** - Deploys to production

### Required GitLab Variables

| Variable | Description | Protected | Masked |
|----------|-------------|-----------|--------|
| `DOCKER_USERNAME` | Docker Hub username | ✅ | ❌ |
| `DOCKER_PASSWORD` | Docker Hub password | ✅ | ✅ |
| `SNYK_TOKEN` | Snyk API token | ✅ | ✅ |
| `KUBECONFIG_STAGING_CONTENT` | Base64 kubeconfig staging | ✅ | ✅ |
| `KUBECONFIG_PRODUCTION_CONTENT` | Base64 kubeconfig production | ✅ | ✅ |

## 📊 Monitoring

### Health Endpoints

```bash
curl http://localhost:8081/health
curl http://localhost:8081/ready
```

### RabbitMQ Management

Access: http://localhost:15672  
Username: admin  
Password: admin

### Database

```bash
kubectl exec -it billingdb-0 -n staging -- \
  psql -U postgres -d billing -c "SELECT * FROM invoices LIMIT 10;"
```

### Logs

```bash
# Application logs
kubectl logs -f statefulset/billing-app -n staging

# Database logs
kubectl logs -f statefulset/billingdb -n staging
```

## 🔒 Security

- ✅ Non-root user in Docker
- ✅ Secrets via Kubernetes Secrets
- ✅ Input validation with Joi
- ✅ SQL injection prevention
- ✅ Message acknowledgment in RabbitMQ
- ✅ Resource limits configured

## 🗄️ Database Schema

```sql
CREATE TABLE invoices (
  id SERIAL PRIMARY KEY,
  customer_name VARCHAR(255) NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  status VARCHAR(50) DEFAULT 'pending',
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## 🐛 Troubleshooting

### RabbitMQ Connection Issues

```bash
# Check RabbitMQ pod
kubectl get pods -n staging | grep rabbitmq

# Check connection
kubectl exec billing-app-0 -n staging -- \
  nc -zv rabbitmq 5672
```

### Database Issues

```bash
kubectl exec -it billingdb-0 -n staging -- \
  pg_isready -U postgres
```

## 🤝 Contributing

1. Create feature branch
2. Make changes
3. Run tests: `npm test`
4. Run linter: `npm run lint`
5. Commit and push
6. Create merge request

## 📄 License

Kood

## 👤 Author

eandreyc

---

For more information, see the main project documentation.
