terraform {
  backend "s3" {
    bucket         = "code-keeper-tfstate"
    key            = "tfstate/staging/terraform.tfstate"
    region         = "eu-west-2"
    dynamodb_table = "code-keeper-terraform-lock-staging"
    encrypt        = true
  }
}
