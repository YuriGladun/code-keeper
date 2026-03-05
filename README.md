# CODE-KEEPER

## 📌 Project Overview

Code-Keeper is a complete DevOps CI/CD implementation for a cloud-native microservices architecture. This project demonstrates industry best practices for continuous integration, continuous deployment, infrastructure as code, and security.

## 🎯 Project Goals

- ✅ Implement complete CI/CD pipelines for microservices
- ✅ Deploy infrastructure using Terraform (IaC)
- ✅ Automate GitLab deployment with Ansible
- ✅ Separate staging and production environments
- ✅ Implement security scanning and best practices
- ✅ Deploy to AWS EKS (Kubernetes)

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        GitLab                                │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ api-gateway  │  │ inventory-app│  │ billing-app  │      │
│  │   Repo       │  │    Repo      │  │    Repo      │      │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘      │
│         │                  │                  │               │
│         └──────────────────┴──────────────────┘              │
│                            │                                  │
│         ┌──────────────────▼──────────────────┐              │
│         │  CI/CD Pipeline                     │              │
│         │  Build → Test → Scan → Containerize │              │
│         └──────────────┬──────────────────────┘              │
└────────────────────────┼─────────────────────────────────────┘
                         │
         ┌───────────────▼───────────────┐
         │  Docker Registry (DockerHub)  │
         └───────────────┬───────────────┘
                         │
    ┌────────────────────┴────────────────────┐
    │                                         │
┌───▼──────────────┐              ┌───────────▼──────┐
│ Staging (EKS)    │              │ Production (EKS) │
│ 10.1.0.0/16      │              │ 10.0.0.0/16      │
│                  │   Approval   │                  │
│ - API Gateway    │◄─────────────┤ - API Gateway    │
│ - Inventory App  │              │ - Inventory App  │
│ - Billing App    │              │ - Billing App    │
│ - Databases      │              │ - Databases      │
│ - RabbitMQ       │              │ - RabbitMQ       │
└──────────────────┘              └──────────────────┘
```

## 📂 Repository Structure

This project consists of **4 separate GitLab repositories**:

### 1. **api-gateway**
- API Gateway microservice
- Routes requests to backend services
- Integrates with RabbitMQ
- LoadBalancer service (public access)

### 2. **inventory-app**
- Inventory management microservice
- PostgreSQL database
- RESTful API for CRUD operations

### 3. **billing-app**
- Billing microservice
- PostgreSQL database
- RabbitMQ consumer for async processing
- Invoice management

### 4. **infra**
- Terraform modules (VPC, EKS, IAM, Monitoring)
- Ansible playbooks (GitLab deployment)
- Infrastructure CI/CD pipeline

## 🚀 Getting Started

### Prerequisites

- AWS Account
- GitLab instance (will be deployed via Ansible)
- Docker Hub account
- Terraform >= 1.9.4
- Ansible >= 2.14
- kubectl >= 1.28
- AWS CLI configured

### Step 1: Deploy GitLab

```bash
# Navigate to infra repository
cd infra/ansible

# Update inventory with your server IP
nano inventory.ini

# Deploy GitLab
ansible-playbook -i inventory.ini gitlab-playbook.yml
```

**Result:** GitLab deployed with 4 repositories created automatically.

### Step 2: Deploy Infrastructure

```bash
# Navigate to infra repository
cd infra/terraform/staging

# Initialize Terraform
terraform init

# Deploy staging environment
terraform plan
terraform apply

# Get kubeconfig
aws eks update-kubeconfig --name code-keeper-staging --region eu-west-2
```

**Repeat for production:**

```bash
cd ../production
terraform init
terraform plan
terraform apply
```

### Step 3: Configure GitLab CI/CD Variables

In each repository, add GitLab CI/CD variables:

| Variable | Value | Protected | Masked |
|----------|-------|-----------|--------|
| `DOCKER_USERNAME` | Your Docker Hub username | ✅ | ❌ |
| `DOCKER_PASSWORD` | Your Docker Hub password | ✅ | ✅ |
| `SNYK_TOKEN` | Your Snyk token | ✅ | ✅ |
| `KUBECONFIG_STAGING_CONTENT` | Base64 kubeconfig staging | ✅ | ✅ |
| `KUBECONFIG_PRODUCTION_CONTENT` | Base64 kubeconfig production | ✅ | ✅ |

**Generate base64 kubeconfig:**

```bash
# Staging
cat ~/.kube/config | base64 -w 0

# Production
cat ~/.kube/config-production | base64 -w 0
```

### Step 4: Push Code to Repositories

```bash
# For each repository (api-gateway, inventory-app, billing-app, infra)
git init
git remote add origin http://your-gitlab-url/root/repository-name.git
git add .
git commit -m "Initial commit"
git push -u origin main
```

### Step 5: Watch Pipelines Execute

1. Go to GitLab → Your Project → CI/CD → Pipelines
2. Watch the pipeline execute:
   - Build → Test → Scan → Containerize → Deploy to Staging
3. After successful staging deployment, click "Play" on approval job
4. Deploy to production

## 🔄 CI/CD Pipeline Workflow

### For Applications (api-gateway, inventory-app, billing-app):

```
main branch commit
      ↓
  Build (npm install)
      ↓
  Test (npm test + eslint)
      ↓
  Scan (Snyk security scan)
      ↓
  Containerize (Docker build + push)
      ↓
  Deploy to Staging (kubectl apply)
      ↓
  Manual Approval ⏸️
      ↓
  Deploy to Production (kubectl apply)
```

### For Infrastructure (infra):

```
main branch commit
      ↓
  Init (terraform init)
      ↓
  Validate (terraform validate)
      ↓
  Plan (terraform plan)
      ↓
  Apply to Staging
      ↓
  Manual Approval ⏸️
      ↓
  Apply to Production
```

## 🏗️ Infrastructure Details

### AWS Resources Created:

**Per Environment (Staging + Production):**
- VPC with public/private subnets
- Internet Gateway
- NAT Gateway
- EKS Cluster (Kubernetes 1.30)
- EKS Node Group (t3.large, 1-3 nodes)
- IAM Roles for EKS
- CloudWatch Dashboard

### Networking:

| Environment | VPC CIDR | Subnets |
|------------|----------|---------|
| Staging | 10.1.0.0/16 | 2 Public + 2 Private |
| Production | 10.0.0.0/16 | 2 Public + 2 Private |

## 🔒 Security Features

- ✅ **Secrets Management** - GitLab CI/CD variables (masked & protected)
- ✅ **Security Scanning** - Snyk for dependency vulnerabilities
- ✅ **Protected Branches** - Only main branch triggers deployments
- ✅ **IAM Least Privilege** - Minimal permissions for roles
- ✅ **Network Isolation** - Private subnets for EKS nodes
- ✅ **State Encryption** - Terraform state encrypted in S3
- ✅ **Container Security** - Non-root users in Docker images

## 📊 Monitoring

### CloudWatch Dashboards

- **Staging Dashboard:** CodeKeeper-Dashboard-Staging
- **Production Dashboard:** CodeKeeper-Dashboard-Production

### Kubernetes Monitoring

```bash
# Check cluster status
kubectl get nodes
kubectl get pods --all-namespaces

# View application logs
kubectl logs -f deployment/api-gateway -n production
kubectl logs -f deployment/inventory-app -n production
kubectl logs -f statefulset/billing-app -n production
```

## 🧪 Testing

### Test Deployments

```bash
# Get LoadBalancer URL
kubectl get svc api-gateway -n staging

# Test API Gateway
curl http://<LOAD_BALANCER_URL>/health

# Test Inventory Service (via Gateway)
curl http://<LOAD_BALANCER_URL>/api/inventory/items

# Test Billing Service (via Gateway)
curl http://<LOAD_BALANCER_URL>/api/billing/invoices
```

## 💰 Cost Estimation

**Monthly AWS Costs (Approximate):**

| Resource | Staging | Production | Total |
|----------|---------|------------|-------|
| EKS Cluster | $73 | $73 | $146 |
| EC2 Nodes (t3.large x2) | $120 | $120 | $240 |
| NAT Gateway | $35 | $35 | $70 |
| **Total** | **$228** | **$228** | **~$456/month** |

**Cost Optimization Tips:**
- Use t3.medium instead of t3.large
- Reduce node count in staging (min=1, max=2)
- Stop environments when not in use
- Use Spot Instances for non-production

## 🐛 Troubleshooting

### Pipeline Failures

**Issue: Docker build fails**
```bash
# Check Docker service in GitLab Runner
sudo systemctl status docker
```

**Issue: Kubectl connection timeout**
```bash
# Verify kubeconfig is correct
kubectl config current-context

# Test AWS credentials
aws sts get-caller-identity
```

### Application Issues

**Issue: Pods not starting**
```bash
# Check pod status
kubectl describe pod <pod-name> -n staging

# Check logs
kubectl logs <pod-name> -n staging
```

**Issue: Database connection failed**
```bash
# Check database pod
kubectl get pods -n staging | grep db

# Test connection
kubectl exec -it <app-pod> -n staging -- nc -zv inventorydb 5432
```

## 📚 Documentation

Each repository contains detailed README:
- [api-gateway/README.md](api-gateway/README.md)
- [inventory-app/README.md](inventory-app/README.md)
- [billing-app/README.md](billing-app/README.md)
- [infra/README.md](infra/README.md)

## 🎓 Learning Outcomes

This project demonstrates:
- ✅ GitLab CI/CD pipelines
- ✅ Terraform infrastructure as code
- ✅ Ansible automation
- ✅ Kubernetes (EKS) orchestration
- ✅ Docker containerization
- ✅ Microservices architecture
- ✅ Security best practices
- ✅ Monitoring and logging

## 🤝 Contributing

1. Create feature branch: `git checkout -b feature/my-feature`
2. Make changes and test
3. Commit: `git commit -m "Add my feature"`
4. Push: `git push origin feature/my-feature`
5. Create merge request in GitLab

## 📄 License

Kood

## 👤 Author

YuriGladun

## 🙏 Acknowledgments

- Anthropic Claude for code assistance
- Kood/Jõhvi for project requirements
- AWS, GitLab, Terraform, Ansible communities

---

**Project Status:** ✅ Ready for deployment

**Last Updated:** December 2025

For questions or issues, please create an issue in the respective GitLab repository.
