resource "aws_eks_node_group" "main" {
  cluster_name    = var.cluster_name
  node_group_name = "${var.cluster_name}-node-group"
  node_role_arn   = var.node_role_arn
  subnet_ids      = var.subnet_ids

  scaling_config {
    desired_size = 2
    max_size     = 3
    min_size     = 1
  }

  instance_types = ["t3.large"]

  disk_size = 20

  tags = {
    Name      = "${var.cluster_name}-node-group"
    ManagedBy = "Terraform"
    Project   = "CodeKeeper"
  }

  depends_on = [
    var.node_role_arn
  ]
}
