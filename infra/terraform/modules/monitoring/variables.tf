variable "dashboard_name" {
  description = "Name of the CloudWatch dashboard"
  type        = string
}

variable "widgets" {
  description = "List of dashboard widgets"
  type        = any
  default     = []
}
