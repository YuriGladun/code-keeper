resource "aws_eks_cluster" "main" {
  name     = var.name
  role_arn = var.eks_role_arn
  version  = "1.30"

  vpc_config {
    subnet_ids              = var.subnet_ids
    endpoint_private_access = true
    endpoint_public_access  = true
    public_access_cidrs     = ["0.0.0.0/0"]
  }

  tags = {
    Name      = var.name
    ManagedBy = "Terraform"
    Project   = "CodeKeeper"
  }

  depends_on = [
    var.eks_role_arn
  ]
}
