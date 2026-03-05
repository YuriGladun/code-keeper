# Infrastructure

## 📌 Overview

This repository contains all Infrastructure as Code (IaC) for the Code-Keeper project, including:
- **Terraform** - AWS infrastructure (VPC, EKS, IAM, Monitoring)
- **Ansible** - GitLab and GitLab Runners deployment
- **CI/CD Pipeline** - Automated infrastructure deployment

## 🏗️ Architecture

```
AWS Cloud (eu-west-2)
├── Staging Environment (10.1.0.0/16)
│   ├── VPC with Public/Private Subnets
│   ├── EKS Cluster (code-keeper-staging)
│   ├── Node Group (t3.large, 1-3 nodes)
│   └── CloudWatch Dashboard
│
└── Production Environment (10.0.0.0/16)
    ├── VPC with Public/Private Subnets
    ├── EKS Cluster (code-keeper-production)
    ├── Node Group (t3.large, 1-3 nodes)
    └── CloudWatch Dashboard
```

## 📋 Prerequisites

### For Terraform:
- AWS Account with credentials
- Terraform >= 1.9.4
- AWS CLI configured
- S3 bucket for Terraform state
- DynamoDB tables for state locking

### For Ansible:
- Ubuntu server for GitLab
- SSH access to the server
- Ansible >= 2.14

## 🚀 Quick Start

### 1. Setup AWS Credentials

```bash
export AWS_ACCESS_KEY_ID="your-access-key"
export AWS_SECRET_ACCESS_KEY="your-secret-key"
export AWS_DEFAULT_REGION="eu-west-2"
```

### 2. Create S3 Bucket and DynamoDB Tables

```bash
# Create S3 bucket for Terraform state
aws s3 mb s3://code-keeper-tfstate --region eu-west-2

# Enable versioning
aws s3api put-bucket-versioning \
  --bucket code-keeper-tfstate \
  --versioning-configuration Status=Enabled

# Create DynamoDB table for staging
aws dynamodb create-table \
  --table-name code-keeper-terraform-lock-staging \
  --attribute-definitions AttributeName=LockID,AttributeType=S \
  --key-schema AttributeName=LockID,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --region eu-west-2

# Create DynamoDB table for production
aws dynamodb create-table \
  --table-name code-keeper-terraform-lock-production \
  --attribute-definitions AttributeName=LockID,AttributeType=S \
  --key-schema AttributeName=LockID,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --region eu-west-2
```

## 🏗️ Terraform

### Directory Structure

```
terraform/
├── modules/
│   ├── vpc/              # VPC and networking
│   ├── subnets/          # Public/Private subnets
│   ├── iam/              # IAM roles for EKS
│   ├── eks/              # EKS cluster
│   ├── eks_node_group/   # EKS node group
│   └── monitoring/       # CloudWatch dashboard
├── staging/
│   ├── main.tf           # Staging configuration
│   ├── backend.tf        # S3 backend config
│   └── variables.tf      # Variables
└── production/
    ├── main.tf           # Production configuration
    ├── backend.tf        # S3 backend config
    └── variables.tf      # Variables
```

### Deploy Staging Infrastructure

```bash
cd terraform/staging

# Initialize Terraform
terraform init

# Validate configuration
terraform validate

# Plan changes
terraform plan

# Apply changes
terraform apply
```

### Deploy Production Infrastructure

```bash
cd terraform/production

terraform init
terraform validate
terraform plan
terraform apply
```

### Get EKS Kubeconfig

```bash
# Staging
aws eks update-kubeconfig \
  --region eu-west-2 \
  --name code-keeper-staging \
  --kubeconfig ~/.kube/config-staging

# Production
aws eks update-kubeconfig \
  --region eu-west-2 \
  --name code-keeper-production \
  --kubeconfig ~/.kube/config-production
```

### Destroy Infrastructure (Cleanup)

```bash
# Staging
cd terraform/staging
terraform destroy

# Production
cd terraform/production
terraform destroy
```

## 🤖 Ansible

### Deploy GitLab

#### 1. Update Inventory

Edit `ansible/inventory.ini`:

```ini
[gitlab_server]
gitlab-host ansible_host=YOUR_SERVER_IP ansible_user=ubuntu ansible_ssh_private_key_file=~/.ssh/id_rsa
```

#### 2. Create Vault File (for secrets)

```bash
# Create vault password file
echo "your-vault-password" > .vault_pass

# Create encrypted variables
ansible-vault create ansible/vault.yml --vault-password-file .vault_pass
```

Add to `vault.yml`:

```yaml
vault_gitlab_root_password: "YourSecurePassword123!"
vault_gitlab_personal_token: "glpat-xxxxxxxxxxxxxxxxxxxx"
```

#### 3. Run Playbook

```bash
cd ansible

# Check connectivity
ansible -i inventory.ini gitlab_server -m ping

# Run playbook
ansible-playbook -i inventory.ini gitlab-playbook.yml \
  --vault-password-file ../.vault_pass
```

#### 4. Access GitLab

After installation:
- URL: `http://YOUR_SERVER_IP`
- Username: `root`
- Password: From your vault file

### Created Repositories

The playbook automatically creates:
1. `api-gateway` - API Gateway microservice
2. `inventory-app` - Inventory management service
3. `billing-app` - Billing service with RabbitMQ
4. `infra` - Infrastructure as Code

## 🔄 CI/CD Pipeline

The GitLab CI/CD pipeline for infrastructure includes:

### Stages:

1. **init** - Initialize Terraform for both environments
2. **validate** - Validate Terraform configuration
3. **plan** - Create execution plans
4. **apply_staging** - Deploy to staging
5. **approval** - Manual gate before production
6. **apply_production** - Deploy to production

### Required GitLab CI/CD Variables

Set in **Settings → CI/CD → Variables**:

| Variable | Description | Protected | Masked |
|----------|-------------|-----------|--------|
| `AWS_ACCESS_KEY_ID` | AWS access key | ✅ | ✅ |
| `AWS_SECRET_ACCESS_KEY` | AWS secret key | ✅ | ✅ |

### Trigger Pipeline

```bash
# Commit and push changes
git add .
git commit -m "Update infrastructure"
git push origin main
```

## 📊 Monitoring

### CloudWatch Dashboard

Access dashboards:
- Staging: AWS Console → CloudWatch → Dashboards → CodeKeeper-Dashboard-Staging
- Production: AWS Console → CloudWatch → Dashboards → CodeKeeper-Dashboard-Production

### EKS Cluster Status

```bash
# Staging
kubectl get nodes --kubeconfig ~/.kube/config-staging
kubectl get pods --all-namespaces --kubeconfig ~/.kube/config-staging

# Production
kubectl get nodes --kubeconfig ~/.kube/config-production
kubectl get pods --all-namespaces --kubeconfig ~/.kube/config-production
```

## 🔒 Security Best Practices

- ✅ State stored in S3 with encryption
- ✅ State locking via DynamoDB
- ✅ Secrets in GitLab CI/CD variables (masked)
- ✅ IAM roles follow least privilege
- ✅ Private subnets for EKS nodes
- ✅ Network isolation between environments

## 🐛 Troubleshooting

### Terraform State Lock

If state is locked:

```bash
# Force unlock (use with caution!)
terraform force-unlock LOCK_ID
```

### EKS Access Issues

```bash
# Verify AWS credentials
aws sts get-caller-identity

# Update kubeconfig
aws eks update-kubeconfig --name code-keeper-staging --region eu-west-2
```

### GitLab Installation Issues

```bash
# Check GitLab status
sudo gitlab-ctl status

# View logs
sudo gitlab-ctl tail

# Reconfigure
sudo gitlab-ctl reconfigure
```

## 💰 Cost Optimization

**Estimated Monthly Costs:**

| Resource | Staging | Production | Total |
|----------|---------|------------|-------|
| EKS Cluster | $73 | $73 | $146 |
| EC2 (t3.large x2) | ~$120 | ~$120 | ~$240 |
| NAT Gateway | ~$35 | ~$35 | ~$70 |
| **Total** | **~$228** | **~$228** | **~$456/month** |

**To reduce costs:**
- Use t3.medium instead of t3.large
- Reduce node count to 1 in staging
- Delete environments when not in use

## 🤝 Contributing

1. Create feature branch
2. Make infrastructure changes
3. Test in staging first
4. Create merge request
5. After approval, deploy to production

## 📄 License

Kood

## 👤 Author

eandreyc

---

For application deployment, see respective app repositories:
- [api-gateway](../api-gateway)
- [inventory-app](../inventory-app)
- [billing-app](../billing-app)
