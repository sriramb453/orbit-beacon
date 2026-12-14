# Orbit Beacon — DevOps Assignment

A containerized order-tracking application with an automated CI/CD workflow, built using Docker, Docker Compose, Node.js, PostgreSQL, Redis, Nginx, Jenkins, and a cloud virtual machine.

This repository documents the implementation of the Spider DevOps assignment, covering repository assessment, containerization, service orchestration, CI/CD automation, deployment, security, and operational reliability.

> **Security notice:** Never commit production `.env` files, passwords, JWT secrets, SSH private keys, cloud credentials, access tokens, or unredacted deployment logs.

---

# Table of Contents

1. [Project Overview](#1-project-overview)
2. [Architecture](#2-architecture)
3. [Repository Structure](#3-repository-structure)
4. [L0 — Repository Assessment](#4-l0--repository-assessment)
5. [L1 — Containerization and Infrastructure](#5-l1--containerization-and-infrastructure)
6. [L2 — CI/CD Pipeline](#6-l2--cicd-pipeline)
7. [L3 — Production Deployment and Reliability](#7-l3--production-deployment-and-reliability)
8. [Setup Guide](#8-setup-guide)
9. [Engineering Decision Log](#9-engineering-decision-log)
10. [Proof and Evidence](#10-proof-and-evidence)
11. [Known Gaps and Future Improvements](#11-known-gaps-and-future-improvements)
12. [Security Guidelines](#12-security-guidelines)

---

# 1. Project Overview

Orbit Beacon is an order-tracking application composed of multiple independent services.

## Technology Stack

| Component | Technology |
|---|---|
| Backend API | Node.js, Express |
| Frontend | HTML, CSS, JavaScript |
| Database | PostgreSQL |
| Background processing | Redis |
| Containerization | Docker |
| Orchestration | Docker Compose |
| Reverse proxy | Nginx |
| CI/CD | Jenkins |
| Container registry | Docker Hub |
| Deployment environment | Linux cloud VM |

## Project Objectives

- Containerize the application services.
- Manage service dependencies through Docker Compose.
- Persist application data using Docker volumes.
- Route application traffic through Nginx.
- Automate builds and deployments using Jenkins.
- Detect accidentally committed secrets.
- Publish container images to a registry.
- Deploy the application to a cloud VM.
- Document operational risks and future improvements.

---

# 2. Architecture

## 2.1 Architecture Diagram

```text
                         Developer
                             |
                             | Git Push
                             v
                      GitHub Repository
                             |
                             | Webhook
                             v
                          Jenkins
                             |
               +-------------+-------------+
               |             |             |
               v             v             v
          Secret Scan    Validation    Docker Build
                             |             |
                             v             v
                         Test Stage    Image Scan
                                           |
                                           v
                                    Container Registry
                                           |
                                           v
                                    Cloud Deployment
                                           |
                                           v
                                      Nginx
                                    Public Entry
                                           |
                             +-------------+-------------+
                             |                           |
                             v                           v
                         Frontend                       API
                                                         |
                                               +---------+---------+
                                               |                   |
                                               v                   v
                                           PostgreSQL            Redis
                                                                   |
                                                                   v
                                                                 Worker
                                                                   |
                                                                   v
                                                               PostgreSQL
```

## 2.2 Request Flow

1. A user accesses the application through the public Nginx endpoint.
2. Nginx forwards frontend requests to the frontend container.
3. The frontend sends API requests using the `/api/` path.
4. Nginx forwards API requests to the Express API container.
5. The API communicates with PostgreSQL for persistent data.
6. Redis supports background order-event processing.
7. The worker processes events and updates PostgreSQL.

PostgreSQL and Redis communicate through the internal Docker network and are not intended to be directly accessible from the public internet.

---

# 3. Repository Structure

The main repository structure is:

```text
orbit-beacon/
│
├── services/
│   ├── api/
│   │   ├── src/
│   │   ├── migrations/
│   │   ├── Dockerfile
│   │   └── package.json
│   │
│   ├── worker/
│   │   ├── src/
│   │   ├── Dockerfile
│   │   └── package.json
│   │
│   └── frontend/
│       ├── src/
│       ├── Dockerfile
│       └── package.json
│
├── nginx/
│   ├── Dockerfile
│   ├── default.conf
│   └── 50x.html
│
├── docker-compose.yml
├── .env.example
├── .dockerignore
├── .gitleaks.toml
├── Jenkinsfile
└── README.md
```

---

# 4. L0 — Repository Assessment

## L0.1 — Repository Inspection and Risk Identification

The existing application repository was inspected to understand its structure, dependencies, configuration, and deployment requirements.

The following areas were reviewed:

- API and frontend source code.
- Background worker implementation.
- PostgreSQL connectivity.
- Redis connectivity and event processing.
- Database migration scripts.
- Existing Dockerfiles.
- Docker Compose configuration.
- Environment-variable usage.
- Nginx reverse-proxy configuration.
- CI/CD configuration.

### Initial Risks Identified

1. Sensitive configuration could be accidentally committed to Git.
2. Services could start before their dependencies were ready.
3. Database data could be lost when containers were recreated without persistent storage.
4. Application services could be unnecessarily exposed.
5. Deployment failures could leave the application unavailable.
6. Unverified container images could introduce security vulnerabilities.

## L0.2 — Risk Mitigation

The following improvements were made or incorporated into the implementation:

| Risk | Mitigation |
|---|---|
| Environment secrets | Added `.env.example` and configured Git to ignore actual `.env` files. |
| Incorrect startup order | Added Docker Compose health checks and dependency conditions. |
| Database data loss | Configured named Docker volumes. |
| Unnecessary public exposure | Used Nginx as the public entry point. |
| Container failures | Configured restart policies and health checks. |
| Secret leakage | Integrated Gitleaks into Jenkins. |
| Production configuration management | Used environment variables and Jenkins-managed credentials. |

A historical secret-scanning finding requires credential remediation and coordination with the repository maintainer. Secret scanning should not be bypassed merely to obtain a successful build.

## L0.3 — Risk Table

| Risk | Impact | Mitigation |
|---|---|---|
| Secrets committed to Git history | Unauthorized access | Gitleaks scanning and credential rotation |
| Database data loss | Loss of persistent data | Named volumes |
| Redis unavailable | Background processing interruption | Redis health checks |
| Incorrect startup order | Application startup failure | Health-based dependencies |
| Container crash | Service interruption | Restart policies |
| Public database exposure | Unauthorized database access | Internal Docker networking |
| Unencrypted traffic | Data exposure in transit | Production HTTPS |
| Failed deployment | Application downtime | Deployment validation and future rollback improvements |

---

# 5. L1 — Containerization and Infrastructure

## L1.1 — Dockerfiles for Application Services

Separate Dockerfiles are maintained for:

- API
- Worker
- Frontend
- Nginx

The Node.js services use Node 22 Alpine base images.

### API Dockerfile

```dockerfile
FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev

COPY src ./src
COPY migrations ./migrations

EXPOSE 3000

CMD ["npm", "start"]
```

The worker and frontend have their own Dockerfiles.

`.dockerignore` files exclude unnecessary files such as:

- `node_modules`
- `.env`
- Git metadata
- npm debug logs
- Coverage output

**Status:** Separate service Dockerfiles and `.dockerignore` files are present.

**Remaining improvements:** Multi-stage builds, pinned base-image digests, and non-root execution should be implemented and verified.

## L1.2 — Container Health Checks

Health checks are configured through Docker Compose.

| Service | Health-check approach |
|---|---|
| API | Calls `/health` |
| Worker | Checks whether its process is running |
| Frontend | Checks the frontend HTTP endpoint |
| PostgreSQL | Uses `pg_isready` |
| Redis | Uses `redis-cli ping` |

The API health endpoint checks PostgreSQL and Redis connectivity and reports the service health.

Health checks help Docker Compose determine when dependencies are ready.

## L1.3 — Docker Compose Orchestration

The production application is managed using:

```text
docker-compose.yml
```

The configuration includes:

- PostgreSQL.
- Redis.
- Database migration service.
- API.
- Worker.
- Frontend.
- Nginx reverse proxy.

It also configures:

- Named persistent volumes.
- Service health checks.
- Dependency conditions.
- Restart policies.
- Internal service networking.

The API and worker depend on the database, Redis, and successful migration completion.

**Remaining improvement:** Resource limits should be configured and tested.

## L1.4 — Environment Configuration

An `.env.example` file provides the required configuration template.

| Variable | Purpose |
|---|---|
| `PORT` | API listening port |
| `DB_HOST` | Database hostname |
| `DB_PORT` | Database port |
| `DB_USER` | Database username |
| `DB_PASSWORD` | Database password |
| `DB_NAME` | Database name |
| `REDIS_URL` | Redis connection URL |
| `JWT_SECRET` | JWT signing secret |
| `IMAGE_OWNER` | Container registry owner |
| `IMAGE_TAG` | Production image tag |

Actual credentials belong in a local `.env` file or an appropriate secret-management system.

The `.env` file must never be committed.

## L1.5 — Docker Image Size Optimization

Image size affects:

- Registry storage.
- Image transfer time.
- Deployment time.
- Unnecessary dependencies.

The current Node.js Dockerfiles use Alpine-based images and install production dependencies using:

```bash
npm ci --omit=dev
```

### Image Size Measurements

Use:

```bash
docker images
```

Record actual measurements below after collecting the build output.

| Image | Before optimization | After optimization |
|---|---|---|
| API | Pending measurement | Pending measurement |
| Worker | Pending measurement | Pending measurement |
| Frontend | Pending measurement | Pending measurement |
| Nginx | Pending measurement | Pending measurement |

Do not enter estimated values as measured results.

## L1.6 — Nginx Reverse Proxy and Security

Nginx acts as the public entry point for application traffic.

The production Nginx configuration includes:

- HTTP-to-HTTPS redirection.
- TLS configuration.
- API reverse proxying.
- Frontend reverse proxying.
- Gzip compression.
- API request rate limiting.
- Static asset caching.
- Security headers.
- Disabled server-token disclosure.
- Custom error page.

Configured security headers include:

- HSTS
- X-Content-Type-Options
- X-Frame-Options
- Referrer-Policy

**Remaining gap:** Content Security Policy (CSP) needs to be implemented and verified.

## L1.7 — Internal Database and Redis Access

PostgreSQL and Redis communicate with the other application services through Docker networking.

The production Compose configuration does not publish PostgreSQL or Redis host ports.

Nginx is the public application entry point.

This reduces unnecessary external access to infrastructure services.

## L1.8 — Application Version Endpoint

The assignment requires a `/version` endpoint that returns information such as:

- Git commit SHA.
- Build timestamp.
- GitHub username.

**Status: Not implemented in the current application.**

This remains a future improvement and is not represented as completed.

---

# 6. L2 — CI/CD Pipeline

## L2.1 — GitHub Webhook Integration

A GitHub webhook triggers Jenkins when repository changes are pushed.

This removes the need to manually start a pipeline after every code change.

**Status:** Webhook-based pipeline triggering implemented.

## L2.2 — Linting and Automated Tests

Automated validation is important because deployment should not proceed with known application errors.

The API and worker currently define test scripts using Node.js's built-in test runner.

Run tests inside the corresponding service directory:

```bash
npm test
```

**Remaining work:**

- Verify meaningful automated tests for every service.
- Ensure Jenkins fails when tests fail.
- Replace placeholder API and worker lint scripts with actual lint tools.

The existing lint scripts print a message indicating that no linter is configured. They should not be described as completed linting.

## L2.3 — Secret Scanning

Gitleaks is integrated into the Jenkins pipeline.

Configuration:

```text
.gitleaks.toml
```

The pipeline runs secret scanning before proceeding with the deployment stages.

Example command:

```bash
docker run --rm \
  -v "$WORKSPACE:/repo" \
  zricethezav/gitleaks:latest \
  detect \
  --source=/repo \
  --config=/repo/.gitleaks.toml \
  --redact \
  --exit-code 1
```

The `--redact` option helps prevent detected secret values from appearing in reports.

A detected secret causes the scan to fail.

Historical findings require proper credential rotation and coordinated repository-history remediation.

## L2.4 — Docker Image Tagging

Images should use traceable tags based on the Git commit SHA.

This allows a deployment to be associated with a specific source revision.

Production deployment should use a specific version tag rather than relying on a mutable `latest` tag.

**Remaining work:** Verify consistent short-SHA tagging for all four images and confirm that the deployed tag is recorded.

## L2.5 — Container Vulnerability Scanning

Container image scanning is intended to detect known vulnerabilities in application images and their dependencies.

The assignment requires a policy that fails the pipeline for HIGH and CRITICAL vulnerabilities, with documented exceptions where appropriate.

**Status:** Actual scanning and enforcement need to be verified with pipeline evidence.

## L2.6 — Push Images to Container Registry

Docker Hub is used as the container image registry.

The application images include:

```text
orbit-beacon-api
orbit-beacon-worker
orbit-beacon-frontend
orbit-beacon-nginx
```

Images are published to the configured registry namespace.

## L2.7 — Remote Deployment over SSH

Jenkins deploys the application to a Linux cloud VM over SSH.

The deployment workflow uses Jenkins-managed credentials rather than storing private keys in the Jenkinsfile.

The production Compose configuration uses registry images.

Sensitive deployment addresses and credentials are intentionally excluded from this public README.

## L2.8 — Deployment Smoke Tests and Automatic Rollback

The assignment requires post-deployment smoke tests and automatic rollback if deployment validation fails.

**Status: Not implemented in the current deployment workflow.**

Future implementation should include:

1. Deploy the new application version.
2. Check API health.
3. Check frontend availability.
4. Verify the deployed image version.
5. Roll back to the previous known-good version if validation fails.

## L2.9 — Jenkins Credentials

Sensitive deployment information should be stored in Jenkins Credentials.

The implementation uses Jenkins-managed credentials for:

- Container registry authentication.
- SSH-based deployment access.

Credential values must never be hardcoded in the Jenkinsfile or committed to Git.

## L2.10 — Pipeline Reliability and Cleanup

The Jenkins pipeline includes reliability options such as:

- Build timeout.
- Disabled concurrent builds.
- Timestamped console output.
- Clearly named pipeline stages.

These features help make pipeline execution easier to monitor and reduce overlapping deployment attempts.

**Remaining work:** Verify old-build cleanup and workspace cleanup against the assignment requirements.

---

# 7. L3 — Production Deployment and Reliability

## L3.1 — Public Application URL

The deployed application URL is:

**https://orbitbeacons.duckdns.org**

Check the URL before evaluation to confirm that the deployment is currently available.

## L3.2 — HTTPS Configuration

The production Nginx configuration includes:

- HTTPS listener.
- TLS certificate configuration.
- HTTP-to-HTTPS redirection.
- TLS 1.2 and TLS 1.3.
- Security-related response headers.

The production certificate files are mounted into the Nginx container.

## L3.3 — Zero-Downtime Deployment

The assignment requires blue-green deployment or an equivalent zero-downtime deployment strategy.

**Status: Not implemented.**

The current deployment should not be described as blue-green or zero-downtime.

A future implementation could use two application environments and switch Nginx upstream traffic only after the new environment passes health checks.

## L3.4 — Network Security

The intended production network policy is:

| Port | Purpose | Access |
|---|---|---|
| 80 | HTTP and HTTPS redirection | Public |
| 443 | HTTPS application traffic | Public |
| 22 | SSH administration | Restricted |
| PostgreSQL | Database communication | Internal only |
| Redis | Background processing | Internal only |

Cloud security-group rules must be verified before claiming this requirement is complete.

## L3.5 — Push-to-Deploy

The GitHub webhook triggers Jenkins after a repository push.

Jenkins performs the configured build and deployment workflow.

This provides an automated path from a Git push to a cloud deployment.

**Status:** Push-triggered deployment workflow implemented.

## L3.6 — Failure Drills

The assignment requires testing how the deployment behaves under operational failures.

The following scenarios must be tested and documented.

### Drill 1: Application Container Crash

**Procedure:**

1. Identify an application container.
2. Stop or terminate the container.
3. Observe Docker's restart behavior.
4. Check whether the service becomes healthy again.

Commands:

```bash
docker compose ps
docker compose logs api
```

**Result:** Pending actual test and evidence.

### Drill 2: Cloud VM Reboot

**Procedure:**

1. Record the running service status.
2. Reboot the deployment VM during an approved test window.
3. Wait for the VM to become reachable.
4. Check whether Docker and application services recover.
5. Verify the public application URL.

**Result:** Pending actual test and evidence.

### Drill 3: Container Registry Unavailable

**Procedure:**

1. Perform a controlled deployment test while registry access is unavailable.
2. Observe whether image pulls fail.
3. Verify that running application containers are not unintentionally removed.
4. Restore registry access.
5. Confirm that a subsequent deployment succeeds.

**Result:** Pending actual test and evidence.

Do not mark a drill successful until it has actually been performed and verified.

---

# 8. Setup Guide

This section explains the current production Compose setup. It does not claim that a separate local source-build configuration exists.

## 8.1 Prerequisites

Install:

- Git
- Docker
- Docker Compose plugin

Verify:

```bash
git --version
docker --version
docker compose version
```

## 8.2 Clone the Repository

```bash
git clone https://github.com/Lavanyaa-1204/orbit-beacon.git
cd orbit-beacon
```

## 8.3 Configure Environment Variables

Create your environment file:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and provide the required configuration.

For the production Compose network, the service addresses should be:

```env
DB_HOST=postgres
REDIS_URL=redis://redis:6379
```

Configure your own database credentials and JWT secret.

The production Compose file also requires:

- `IMAGE_OWNER`
- `IMAGE_TAG`

These select the registry namespace and image version used by the deployment.

Do not reuse production secrets or commit your `.env` file.

## 8.4 Verify Registry Access

The production Compose configuration uses prebuilt registry images.

The developer or deployment operator must have access to the configured images.

If the images are private, authenticate using an authorized registry account:

```bash
docker login
```

Never put registry passwords directly into shell scripts or the README.

## 8.5 Prepare Production TLS Certificates

The production Nginx configuration expects certificate files under:

```text
certbot/conf/
```

The required certificate paths are:

```text
certbot/conf/live/orbitbeacons.duckdns.org/fullchain.pem
certbot/conf/live/orbitbeacons.duckdns.org/privkey.pem
```

A valid certificate must be provisioned before starting the production HTTPS configuration.

The ACME webroot is mounted under:

```text
certbot/www/
```

A developer running only the production Compose configuration should not assume that production certificate files or DNS configuration are automatically created by Docker Compose.

## 8.6 Start the Application

After configuring `.env`, obtaining access to the required images, and preparing the production certificate files:

```bash
docker compose config
```

This validates the Compose configuration.

Then start the services:

```bash
docker compose up -d
```

## 8.7 Check Service Status

```bash
docker compose ps
```

Inspect logs:

```bash
docker compose logs
```

Inspect an individual service:

```bash
docker compose logs api
```

## 8.8 Stop the Application

```bash
docker compose down
```

To remove named database and Redis volumes as well:

```bash
docker compose down -v
```

**Warning:** The second command deletes persistent application data.

## 8.9 Important Setup Limitation

The current repository contains a production Compose configuration that uses prebuilt registry images and production Nginx TLS configuration.

It does not currently include a separate local source-build Compose configuration.

A portable local development workflow with automatic source builds and development-only HTTP routing is a future improvement.

---

# 9. Engineering Decision Log

| No. | Decision | Reason |
|---|---|---|
| 1 | Docker Compose instead of manually starting containers | Simplifies multi-service orchestration. |
| 2 | PostgreSQL for persistent data | Provides structured relational storage. |
| 3 | Redis for background events | Separates background processing from HTTP request handling. |
| 4 | Nginx as the public entry point | Keeps application services behind a reverse proxy. |
| 5 | Separate API, worker, and frontend containers | Improves service isolation and maintainability. |
| 6 | Named volumes for PostgreSQL and Redis | Preserves data when containers are recreated. |
| 7 | Health-based service dependencies | Reduces failures caused by startup-order problems. |
| 8 | Gitleaks for secret detection | Helps detect accidentally committed credentials. |
| 9 | Docker Hub as the registry | Provides a central location for application images. |
| 10 | Environment variables for configuration | Separates environment-specific settings from source code. |
| 11 | Registry images for production deployment | Separates image building from deployment. |
| 12 | Nginx for HTTPS termination and request routing | Centralizes public traffic handling. |

---

# 10. Proof and Evidence

Proof should support implementation claims. Screenshots and logs should be redacted before publication.

Add actual screenshots, logs, or links for the following items as they are verified.

| Assignment | Evidence required | Status |
|---|---|---|
| L0.1–L0.3 | Repository inspection and risk table | Documented |
| L1.1 | Dockerfiles and image build output | Implemented; optimization gaps remain |
| L1.2 | Health-check and service status output | Verify final output |
| L1.3 | Compose configuration and running services | Configuration available; evidence to attach |
| L1.4 | `.env.example` | Implemented |
| L1.5 | Before/after image size comparison | Pending |
| L1.6 | Nginx configuration and HTTPS evidence | Configuration available; CSP gap |
| L1.7 | Compose network and port configuration | Configuration available |
| L1.8 | `/version` response | Not implemented |
| L2.1 | GitHub webhook and Jenkins build | Implemented; add screenshot |
| L2.2 | Meaningful test output for each service | Pending verification |
| L2.3 | Gitleaks pipeline output | Implemented; historical finding requires remediation |
| L2.4 | Image tags and deployment tag | Verify short-SHA tagging |
| L2.5 | Trivy scan report | Pending verification |
| L2.6 | Registry image listing | Add screenshot |
| L2.7 | Redacted deployment output | Add screenshot |
| L2.8 | Smoke-test and rollback output | Not implemented |
| L2.9 | Jenkins credentials configuration | Implemented; do not expose values |
| L2.10 | Jenkins pipeline and cleanup evidence | Partially documented |
| L3.1 | Public application screenshot | Add current screenshot |
| L3.2 | HTTPS browser or certificate evidence | Add current evidence |
| L3.3 | Blue-green deployment proof | Not implemented |
| L3.4 | Redacted cloud security-group rules | Verify and add evidence |
| L3.5 | Git push triggering Jenkins deployment | Implemented; add build evidence |
| L3.6 | Failure-drill outputs | Pending |

## Additional Infrastructure Evidence

If Terraform or Ansible is implemented, include:

- Redacted Terraform plan and apply output.
- Ansible playbook execution output.
- Ansible idempotency evidence, including the required `changed=0` run.

If these tools have not been implemented, document them as future work rather than including fabricated output.

---

# 11. Known Gaps and Future Improvements

| Area | Current gap | Future improvement |
|---|---|---|
| Docker images | Single-stage builds and floating base-image tags | Multi-stage builds, pinned digests, non-root users |
| Resource management | Resource limits need validation | Configure CPU and memory limits |
| Image optimization | Before/after measurements not recorded | Measure and document image sizes |
| Nginx security | CSP not configured | Add and verify Content Security Policy |
| Version endpoint | `/version` not implemented | Expose commit SHA and build information |
| Automated tests | Meaningful coverage for every service needs verification | Add unit and integration tests |
| Linting | Current API and worker lint scripts are placeholders | Introduce actual lint tools |
| Vulnerability scanning | HIGH/CRITICAL enforcement needs verification | Add Trivy policy and documented exceptions |
| Image tagging | Short-SHA tagging needs verification | Use immutable, traceable tags |
| Rollback | Automated rollback not implemented | Add smoke tests and rollback |
| Deployment strategy | Blue-green deployment not implemented | Introduce verified zero-downtime deployment |
| Local development | Separate source-build Compose configuration is absent | Add a development Compose setup |
| Infrastructure as Code | Terraform evidence not available | Automate infrastructure provisioning |
| Configuration management | Ansible evidence not available | Automate server configuration |
| Reliability | Failure drills not documented | Perform L3.6 drills |
| Observability | Monitoring and alerting not configured | Add metrics, centralized logging, and alerts |

---

# 12. Security Guidelines

1. Never commit `.env` files.
2. Use `.env.example` only for placeholder configuration.
3. Never publish passwords, JWT secrets, SSH keys, or cloud credentials.
4. Store deployment credentials in Jenkins Credentials.
5. Rotate credentials if they are exposed.
6. Do not expose PostgreSQL or Redis directly to the public internet.
7. Use HTTPS for production application traffic.
8. Redact sensitive information from logs and screenshots.
9. Do not bypass secret scanning to hide real credentials.
10. Coordinate repository-history cleanup with the repository owner before rewriting shared Git history.

---

# Conclusion

Orbit Beacon demonstrates a multi-service application architecture and a DevOps workflow built around containerization, service orchestration, automated builds, secret scanning, image publishing, and cloud deployment.

The project documents the implementation, engineering decisions, operational risks, deployment workflow, and remaining improvements.

The implementation status and evidence in this README should be updated as the remaining assignment requirements are completed.
