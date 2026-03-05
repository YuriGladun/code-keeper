provider "aws" {
  region = var.aws_region
}

module "vpc" {
  source      = "../modules/vpc"
  cidr_block  = "10.0.0.0/16"
  environment = "production"
}

module "subnets" {
  source                = "../modules/subnets"
  vpc_id                = module.vpc.vpc_id
  public_count          = 2
  private_count         = 2
  igw_id                = module.vpc.igw_id
  nat_eip_allocation_id = module.vpc.nat_eip_allocation_id
  vpc_cidr_block        = "10.0.0.0/16"
  environment           = "production"
}

module "iam" {
  source          = "../modules/iam"
  iam_name_node   = "code-keeper-node-prod"
  iam_name_worker = "code-keeper-master-prod"
}

module "eks" {
  source            = "../modules/eks"
  subnet_ids        = module.subnets.private_subnet_ids
  public_subnet_ids = module.subnets.public_subnet_ids
  eks_role_arn      = module.iam.eks_role_arn
  name              = "code-keeper-production"
}

module "eks_node_group" {
  source        = "../modules/eks_node_group"
  cluster_name  = module.eks.cluster_name
  node_role_arn = module.iam.eks_node_role_arn
  subnet_ids    = module.subnets.private_subnet_ids
  vpc_id        = module.vpc.vpc_id
}

module "cloudwatch_dashboard" {
  source         = "../modules/monitoring"
  dashboard_name = "CodeKeeper-Dashboard-Production"

  widgets = [
    {
      type   = "metric"
      width  = 24
      height = 6
      properties = {
        region = var.aws_region
        metrics = [
          ["AWS/EKS", "cluster_failed_node_count", "ClusterName", module.eks.cluster_name]
        ]
        period = 300
        stat   = "Average"
        title  = "EKS Cluster Health"
        view   = "timeSeries"
      }
    }
  ]
}
