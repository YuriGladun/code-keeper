terraform {
  backend "s3" {
    bucket         = "code-keeper-tfstate"
    key            = "tfstate/production/terraform.tfstate"
    region         = "eu-west-2"
    dynamodb_table = "code-keeper-terraform-lock-production"
    encrypt        = true
  }
}
