variable "iam_name_node" {
  description = "Name for the EKS node IAM role"
  type        = string
}

variable "iam_name_worker" {
  description = "Name for the EKS cluster IAM role"
  type        = string
}
