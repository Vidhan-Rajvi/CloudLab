import { COMPONENT_CATALOG } from './componentCatalog.js'
import { getDefaultConfig } from '../utils/componentSchemas.js'
import {
  ARCHITECTURE_FORMAT,
  ARCHITECTURE_VERSION,
} from '../utils/architectureExport.js'

const catalogMap = new Map(
  COMPONENT_CATALOG.map((item) => [item.id, item]),
)

function buildTemplateNode(id, componentId, position, labelOverride, configOverrides = {}) {
  const component = catalogMap.get(componentId)
  if (!component) {
    throw new Error(`Unknown catalog component "${componentId}" in template definition.`)
  }
  const category = component.category.toUpperCase()
  return {
    id,
    type: 'infrastructure',
    position,
    data: {
      label: labelOverride || component.label,
      category,
      componentId: component.id,
      description: component.description,
      icon: component.icon,
      color: component.color,
      configured: true,
      config: {
        ...getDefaultConfig(component.id, category),
        ...configOverrides,
      },
    },
  }
}

function buildTemplateEdge(id, source, target, label) {
  return {
    id,
    source,
    target,
    sourceHandle: null,
    targetHandle: null,
    label,
    type: 'smoothstep',
    animated: true,
  }
}

export const TEMPLATE_CATEGORIES = [
  'All',
  'Web & App',
  'AWS',
  'Azure',
  'Serverless & Edge',
  'Hybrid',
  'Microservices',
]

export const ARCHITECTURE_TEMPLATES = [
  {
    id: 'three-tier-web-app',
    name: 'Three-Tier Web Application',
    category: 'Web & App',
    provider: 'AWS',
    difficulty: 'Starter',
    summary:
      'Classic scalable web architecture separating traffic balancing, web/app compute tiers, relational storage, and static asset buckets.',
    tags: ['3-tier', 'load-balancer', 'postgresql', 'web-app'],
    document: {
      format: ARCHITECTURE_FORMAT,
      version: ARCHITECTURE_VERSION,
      design: {
        name: 'Three-Tier Web Application',
        description:
          'Load-balanced web and application servers backed by PostgreSQL and Object Storage.',
        nodes: [
          buildTemplateNode('tpl-3t-cloud', 'aws-cloud', { x: 60, y: 180 }, 'AWS Production Cloud'),
          buildTemplateNode('tpl-3t-alb', 'load-balancer', { x: 320, y: 180 }, 'Application Load Balancer', {
            algorithm: 'Round Robin',
            listenerPort: '443',
          }),
          buildTemplateNode('tpl-3t-web', 'web-server', { x: 580, y: 90 }, 'Frontend Web Tier', {
            instanceType: 't3.medium',
            vcpu: '2',
            memoryGb: '4',
          }),
          buildTemplateNode('tpl-3t-app', 'application-server', { x: 580, y: 270 }, 'Backend API Tier', {
            instanceType: 'm5.large',
            vcpu: '2',
            memoryGb: '8',
          }),
          buildTemplateNode('tpl-3t-db', 'postgresql', { x: 860, y: 270 }, 'Primary PostgreSQL', {
            dbName: 'webapp_prod',
            port: '5432',
            storageGb: '100',
            multiAz: 'Enabled',
          }),
          buildTemplateNode('tpl-3t-s3', 'object-storage', { x: 860, y: 90 }, 'Media & Static Bucket', {
            bucketName: 'cloudlab-webapp-assets',
            storageClass: 'Standard',
            encryption: 'AES-256',
          }),
        ],
        edges: [
          buildTemplateEdge('tpl-3t-e1', 'tpl-3t-cloud', 'tpl-3t-alb', 'provides'),
          buildTemplateEdge('tpl-3t-e2', 'tpl-3t-alb', 'tpl-3t-web', 'balances to'),
          buildTemplateEdge('tpl-3t-e3', 'tpl-3t-web', 'tpl-3t-app', 'communicates with'),
          buildTemplateEdge('tpl-3t-e4', 'tpl-3t-app', 'tpl-3t-db', 'queries'),
          buildTemplateEdge('tpl-3t-e5', 'tpl-3t-web', 'tpl-3t-s3', 'reads / writes'),
        ],
      },
    },
  },
  {
    id: 'aws-cloud-infrastructure',
    name: 'AWS Cloud Infrastructure',
    category: 'AWS',
    provider: 'AWS',
    difficulty: 'Intermediate',
    summary:
      'Isolated AWS VPC topology with public gateway ingress, private subnet segmentation, security group enforcement, EC2 compute, and RDS.',
    tags: ['aws', 'vpc', 'subnet', 'security-group', 'rds'],
    document: {
      format: ARCHITECTURE_FORMAT,
      version: ARCHITECTURE_VERSION,
      design: {
        name: 'AWS Cloud Infrastructure',
        description:
          'VPC-isolated AWS stack with Internet Gateway, Subnet, Security Group, Virtual Machine, and PostgreSQL.',
        nodes: [
          buildTemplateNode('tpl-aws-cloud', 'aws-cloud', { x: 50, y: 190 }, 'AWS Cloud (us-east-1)'),
          buildTemplateNode('tpl-aws-vpc', 'vpc', { x: 290, y: 190 }, 'Production VPC', {
            cidrBlock: '10.0.0.0/16',
            visibility: 'Private',
          }),
          buildTemplateNode('tpl-aws-igw', 'internet-gateway', { x: 540, y: 60 }, 'VPC Internet Gateway', {
            cidrBlock: '0.0.0.0/0',
            visibility: 'Public',
          }),
          buildTemplateNode('tpl-aws-sub', 'subnet', { x: 540, y: 210 }, 'App Private Subnet', {
            cidrBlock: '10.0.1.0/24',
            visibility: 'Private',
          }),
          buildTemplateNode('tpl-aws-sg', 'security-group', { x: 540, y: 350 }, 'App Security Group', {
            policyMode: 'Enforce',
            allowedPorts: '443, 5432',
          }),
          buildTemplateNode('tpl-aws-ec2', 'virtual-machine', { x: 810, y: 150 }, 'EC2 App Instance', {
            instanceType: 'm5.large',
            vcpu: '2',
            memoryGb: '8',
          }),
          buildTemplateNode('tpl-aws-rds', 'postgresql', { x: 1070, y: 150 }, 'Amazon RDS PostgreSQL', {
            dbName: 'aws_core_db',
            port: '5432',
            storageGb: '120',
            multiAz: 'Enabled',
          }),
          buildTemplateNode('tpl-aws-s3', 'object-storage', { x: 1070, y: 310 }, 'S3 Backup Bucket', {
            bucketName: 'aws-prod-backups',
            storageClass: 'Standard',
            encryption: 'KMS Managed',
          }),
        ],
        edges: [
          buildTemplateEdge('tpl-aws-e1', 'tpl-aws-cloud', 'tpl-aws-vpc', 'contains'),
          buildTemplateEdge('tpl-aws-e2', 'tpl-aws-vpc', 'tpl-aws-igw', 'routes to'),
          buildTemplateEdge('tpl-aws-e3', 'tpl-aws-vpc', 'tpl-aws-sub', 'routes to'),
          buildTemplateEdge('tpl-aws-e4', 'tpl-aws-sub', 'tpl-aws-ec2', 'connects'),
          buildTemplateEdge('tpl-aws-e5', 'tpl-aws-sg', 'tpl-aws-ec2', 'secures'),
          buildTemplateEdge('tpl-aws-e6', 'tpl-aws-ec2', 'tpl-aws-rds', 'queries'),
          buildTemplateEdge('tpl-aws-e7', 'tpl-aws-rds', 'tpl-aws-s3', 'backs up to'),
        ],
      },
    },
  },
  {
    id: 'azure-cloud-infrastructure',
    name: 'Azure Cloud Infrastructure',
    category: 'Azure',
    provider: 'Azure',
    difficulty: 'Starter',
    summary:
      'Enterprise Microsoft Azure workload combining Azure Load Balancer, App Service compute, shared File Storage, IAM policies, and PostgreSQL.',
    tags: ['azure', 'iam', 'file-storage', 'enterprise'],
    document: {
      format: ARCHITECTURE_FORMAT,
      version: ARCHITECTURE_VERSION,
      design: {
        name: 'Azure Cloud Infrastructure',
        description:
          'Managed Azure enterprise deployment with IAM governance, Load Balancer, Application Server, File Storage, and PostgreSQL.',
        nodes: [
          buildTemplateNode('tpl-az-cloud', 'azure-cloud', { x: 60, y: 190 }, 'Azure Subscription', {
            region: 'eu-west-1',
            environment: 'Production',
          }),
          buildTemplateNode('tpl-az-iam', 'iam', { x: 320, y: 70 }, 'Azure Entra IAM', {
            policyMode: 'Enforce',
            allowedPorts: '443',
          }),
          buildTemplateNode('tpl-az-lb', 'load-balancer', { x: 320, y: 240 }, 'Azure Load Balancer', {
            region: 'eu-west-1',
            algorithm: 'Least Connections',
            listenerPort: '443',
          }),
          buildTemplateNode('tpl-az-app', 'application-server', { x: 600, y: 240 }, 'Azure App Service', {
            region: 'eu-west-1',
            instanceType: 'm5.large',
            vcpu: '2',
            memoryGb: '8',
          }),
          buildTemplateNode('tpl-az-files', 'file-storage', { x: 880, y: 110 }, 'Azure Files Share', {
            region: 'eu-west-1',
            bucketName: 'azure-shared-files',
            storageClass: 'Standard',
            encryption: 'AES-256',
          }),
          buildTemplateNode('tpl-az-db', 'postgresql', { x: 880, y: 290 }, 'Azure Database for PostgreSQL', {
            region: 'eu-west-1',
            dbName: 'azure_enterprise_db',
            port: '5432',
            storageGb: '100',
            multiAz: 'Enabled',
          }),
        ],
        edges: [
          buildTemplateEdge('tpl-az-e1', 'tpl-az-cloud', 'tpl-az-iam', 'enforces'),
          buildTemplateEdge('tpl-az-e2', 'tpl-az-cloud', 'tpl-az-lb', 'provides'),
          buildTemplateEdge('tpl-az-e3', 'tpl-az-lb', 'tpl-az-app', 'balances to'),
          buildTemplateEdge('tpl-az-e4', 'tpl-az-iam', 'tpl-az-app', 'secures'),
          buildTemplateEdge('tpl-az-e5', 'tpl-az-app', 'tpl-az-files', 'reads / writes'),
          buildTemplateEdge('tpl-az-e6', 'tpl-az-app', 'tpl-az-db', 'queries'),
        ],
      },
    },
  },
  {
    id: 'serverless-edge-architecture',
    name: 'Serverless & Edge Architecture',
    category: 'Serverless & Edge',
    provider: 'AWS',
    difficulty: 'Starter',
    summary:
      'Low-latency edge delivery topology pairing global CDN caching, perimeter firewall rules, object storage, and low-latency Redis state.',
    tags: ['serverless', 'cdn', 'edge', 'redis', 'object-storage'],
    document: {
      format: ARCHITECTURE_FORMAT,
      version: ARCHITECTURE_VERSION,
      design: {
        name: 'Serverless & Edge Architecture',
        description:
          'Edge-cached static and event-driven workload protected by WAF Firewall with Object Storage and Redis.',
        nodes: [
          buildTemplateNode('tpl-sv-cloud', 'aws-cloud', { x: 60, y: 180 }, 'AWS Edge Cloud'),
          buildTemplateNode('tpl-sv-fw', 'firewall', { x: 320, y: 80 }, 'Edge WAF Firewall', {
            policyMode: 'Enforce',
            allowedPorts: '80, 443',
          }),
          buildTemplateNode('tpl-sv-cdn', 'cdn', { x: 320, y: 240 }, 'Global Edge CDN', {
            algorithm: 'Edge Cache',
            listenerPort: '443',
          }),
          buildTemplateNode('tpl-sv-s3', 'object-storage', { x: 610, y: 150 }, 'Static Web & Function Artifacts', {
            bucketName: 'cloudlab-edge-artifacts',
            storageClass: 'Standard',
            encryption: 'AES-256',
          }),
          buildTemplateNode('tpl-sv-app', 'application-server', { x: 610, y: 310 }, 'Event Compute Worker', {
            instanceType: 't3.small',
            vcpu: '2',
            memoryGb: '2',
          }),
          buildTemplateNode('tpl-sv-redis', 'redis', { x: 890, y: 310 }, 'Serverless Session Cache', {
            dbName: 'edge_session_cache',
            port: '6379',
            storageGb: '10',
          }),
        ],
        edges: [
          buildTemplateEdge('tpl-sv-e1', 'tpl-sv-cloud', 'tpl-sv-fw', 'enforces'),
          buildTemplateEdge('tpl-sv-e2', 'tpl-sv-cloud', 'tpl-sv-cdn', 'provides'),
          buildTemplateEdge('tpl-sv-e3', 'tpl-sv-fw', 'tpl-sv-cdn', 'protects'),
          buildTemplateEdge('tpl-sv-e4', 'tpl-sv-cdn', 'tpl-sv-s3', 'serves from'),
          buildTemplateEdge('tpl-sv-e5', 'tpl-sv-cdn', 'tpl-sv-app', 'balances to'),
          buildTemplateEdge('tpl-sv-e6', 'tpl-sv-app', 'tpl-sv-redis', 'queries'),
        ],
      },
    },
  },
  {
    id: 'hybrid-cloud-architecture',
    name: 'Hybrid Cloud Infrastructure',
    category: 'Hybrid',
    provider: 'Multi-Cloud',
    difficulty: 'Advanced',
    summary:
      'Interconnected private-to-public cloud topology with dedicated edge routing, perimeter firewall inspection, block volumes, and MySQL.',
    tags: ['hybrid', 'router', 'firewall', 'block-storage', 'mysql'],
    document: {
      format: ARCHITECTURE_FORMAT,
      version: ARCHITECTURE_VERSION,
      design: {
        name: 'Hybrid Cloud Infrastructure',
        description:
          'Hybrid cloud interconnect linking routed private segments through perimeter firewall controls to compute and MySQL.',
        nodes: [
          buildTemplateNode('tpl-hy-cloud', 'cloud', { x: 60, y: 180 }, 'Hybrid Cloud Boundary'),
          buildTemplateNode('tpl-hy-router', 'router', { x: 310, y: 180 }, 'Core Transit Router', {
            cidrBlock: '10.10.0.0/16',
            visibility: 'Private',
          }),
          buildTemplateNode('tpl-hy-fw', 'firewall', { x: 560, y: 80 }, 'Perimeter Firewall', {
            policyMode: 'Enforce',
            allowedPorts: '443, 3306',
          }),
          buildTemplateNode('tpl-hy-vm', 'virtual-machine', { x: 560, y: 250 }, 'Hybrid Integration Host', {
            instanceType: 'c5.xlarge',
            vcpu: '4',
            memoryGb: '8',
          }),
          buildTemplateNode('tpl-hy-ebs', 'block-storage', { x: 840, y: 140 }, 'Persistent Block Volume', {
            bucketName: 'hybrid-data-vol-01',
            storageClass: 'Standard',
            encryption: 'KMS Managed',
          }),
          buildTemplateNode('tpl-hy-mysql', 'mysql', { x: 840, y: 300 }, 'Transactional MySQL DB', {
            dbName: 'hybrid_ledger',
            port: '3306',
            storageGb: '200',
            multiAz: 'Enabled',
          }),
        ],
        edges: [
          buildTemplateEdge('tpl-hy-e1', 'tpl-hy-cloud', 'tpl-hy-router', 'contains'),
          buildTemplateEdge('tpl-hy-e2', 'tpl-hy-router', 'tpl-hy-vm', 'connects'),
          buildTemplateEdge('tpl-hy-e3', 'tpl-hy-fw', 'tpl-hy-router', 'filters'),
          buildTemplateEdge('tpl-hy-e4', 'tpl-hy-fw', 'tpl-hy-vm', 'secures'),
          buildTemplateEdge('tpl-hy-e5', 'tpl-hy-vm', 'tpl-hy-ebs', 'reads / writes'),
          buildTemplateEdge('tpl-hy-e6', 'tpl-hy-vm', 'tpl-hy-mysql', 'queries'),
        ],
      },
    },
  },
  {
    id: 'microservices-architecture',
    name: 'Microservices Architecture',
    category: 'Microservices',
    provider: 'AWS',
    difficulty: 'Advanced',
    summary:
      'Decoupled service mesh foundation with API gateway routing, independent compute services, Redis cache, PostgreSQL persistence, and IAM.',
    tags: ['microservices', 'api-gateway', 'redis', 'postgresql', 'iam'],
    document: {
      format: ARCHITECTURE_FORMAT,
      version: ARCHITECTURE_VERSION,
      design: {
        name: 'Microservices Architecture',
        description:
          'Load-balanced microservice nodes backed by Redis caching, PostgreSQL persistence, and centralized IAM.',
        nodes: [
          buildTemplateNode('tpl-ms-cloud', 'aws-cloud', { x: 50, y: 200 }, 'AWS Microservices Cluster'),
          buildTemplateNode('tpl-ms-gw', 'load-balancer', { x: 300, y: 200 }, 'API Ingress Gateway', {
            algorithm: 'Least Connections',
            listenerPort: '443',
          }),
          buildTemplateNode('tpl-ms-auth', 'application-server', { x: 570, y: 90 }, 'Auth & Identity Service', {
            instanceType: 't3.medium',
            vcpu: '2',
            memoryGb: '4',
          }),
          buildTemplateNode('tpl-ms-orders', 'application-server', { x: 570, y: 290 }, 'Orders & Billing Service', {
            instanceType: 'm5.large',
            vcpu: '2',
            memoryGb: '8',
          }),
          buildTemplateNode('tpl-ms-iam', 'iam', { x: 300, y: 60 }, 'Service Mesh IAM', {
            policyMode: 'Enforce',
            allowedPorts: '443',
          }),
          buildTemplateNode('tpl-ms-redis', 'redis', { x: 860, y: 90 }, 'Distributed Redis Cache', {
            dbName: 'ms_token_cache',
            port: '6379',
            storageGb: '20',
          }),
          buildTemplateNode('tpl-ms-db', 'postgresql', { x: 860, y: 290 }, 'Orders PostgreSQL DB', {
            dbName: 'orders_service_db',
            port: '5432',
            storageGb: '150',
            multiAz: 'Enabled',
          }),
        ],
        edges: [
          buildTemplateEdge('tpl-ms-e1', 'tpl-ms-cloud', 'tpl-ms-gw', 'provides'),
          buildTemplateEdge('tpl-ms-e2', 'tpl-ms-cloud', 'tpl-ms-iam', 'enforces'),
          buildTemplateEdge('tpl-ms-e3', 'tpl-ms-gw', 'tpl-ms-auth', 'balances to'),
          buildTemplateEdge('tpl-ms-e4', 'tpl-ms-gw', 'tpl-ms-orders', 'balances to'),
          buildTemplateEdge('tpl-ms-e5', 'tpl-ms-iam', 'tpl-ms-auth', 'secures'),
          buildTemplateEdge('tpl-ms-e6', 'tpl-ms-auth', 'tpl-ms-redis', 'queries'),
          buildTemplateEdge('tpl-ms-e7', 'tpl-ms-orders', 'tpl-ms-db', 'queries'),
        ],
      },
    },
  },
]
