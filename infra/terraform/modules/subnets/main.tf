data "aws_availability_zones" "available" {
  state = "available"
}

# Public Subnets
resource "aws_subnet" "public" {
  count                   = var.public_count
  vpc_id                  = var.vpc_id
  cidr_block              = cidrsubnet(var.vpc_cidr_block, 8, count.index)
  availability_zone       = data.aws_availability_zones.available.names[count.index]
  map_public_ip_on_launch = true

  tags = {
    Name        = "public-subnet-${var.environment}-${count.index + 1}"
    Environment = var.environment
    Type        = "Public"
    ManagedBy   = "Terraform"
    Project     = "CodeKeeper"
  }
}

# Private Subnets
resource "aws_subnet" "private" {
  count             = var.private_count
  vpc_id            = var.vpc_id
  cidr_block        = cidrsubnet(var.vpc_cidr_block, 8, var.public_count + count.index)
  availability_zone = data.aws_availability_zones.available.names[count.index]

  tags = {
    Name                              = "private-subnet-${var.environment}-${count.index + 1}"
    Environment                       = var.environment
    Type                              = "Private"
    ManagedBy                         = "Terraform"
    Project                           = "CodeKeeper"
    "kubernetes.io/role/internal-elb" = "1"
  }
}

# NAT Gateway
resource "aws_nat_gateway" "nat" {
  allocation_id = var.nat_eip_allocation_id
  subnet_id     = aws_subnet.public[0].id

  tags = {
    Name        = "nat-gateway-${var.environment}"
    Environment = var.environment
    ManagedBy   = "Terraform"
    Project     = "CodeKeeper"
  }
}

# Route Table for Public Subnets
resource "aws_route_table" "public" {
  vpc_id = var.vpc_id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = var.igw_id
  }

  tags = {
    Name        = "public-rt-${var.environment}"
    Environment = var.environment
    ManagedBy   = "Terraform"
    Project     = "CodeKeeper"
  }
}

# Route Table for Private Subnets
resource "aws_route_table" "private" {
  vpc_id = var.vpc_id

  route {
    cidr_block     = "0.0.0.0/0"
    nat_gateway_id = aws_nat_gateway.nat.id
  }

  tags = {
    Name        = "private-rt-${var.environment}"
    Environment = var.environment
    ManagedBy   = "Terraform"
    Project     = "CodeKeeper"
  }
}

# Route Table Associations - Public
resource "aws_route_table_association" "public" {
  count          = var.public_count
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

# Route Table Associations - Private
resource "aws_route_table_association" "private" {
  count          = var.private_count
  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private.id
}
