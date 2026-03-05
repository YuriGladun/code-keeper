variable "vpc_id" {
  description = "ID of the VPC"
  type        = string
}

variable "vpc_cidr_block" {
  description = "CIDR block of the VPC"
  type        = string
}

variable "public_count" {
  description = "Number of public subnets"
  type        = number
  default     = 2
}

variable "private_count" {
  description = "Number of private subnets"
  type        = number
  default     = 2
}

variable "igw_id" {
  description = "ID of the Internet Gateway"
  type        = string
}

variable "nat_eip_allocation_id" {
  description = "Allocation ID of the NAT EIP"
  type        = string
}

variable "environment" {
  description = "Environment name (staging/production)"
  type        = string
}
