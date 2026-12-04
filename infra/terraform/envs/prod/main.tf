provider "google" {
  project = var.project_id
  region  = var.region
  # discoveryengine requires explicit quota project with user ADC (same as staging)
  user_project_override = true
  billing_project       = var.project_id
}

resource "google_project_service" "cloudscheduler" {
  project                    = var.project_id
  service                    = "cloudscheduler.googleapis.com"
  disable_on_destroy         = false
  disable_dependent_services = false
}

module "cloud_run" {
  source           = "../../modules/cloudrun"
  project_id       = var.project_id
  location         = var.region
  service_name     = "ssw-mcp-prod"
  image            = "gcr.io/cloudrun/hello"
  runtime_sa_email = var.runtime_sa_email
  max_instances    = 20
  # min_instances=1: 1 インスタンスを常時ウォームに保ち、コールドスタートで
  # Claude のコネクタ接続/ツール読み込みがタイムアウトするのを防ぐ。
  min_instances = 1
  concurrency   = 80
  ingress       = "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER"
  # /mcp はステートレス Streamable HTTP (sessionIdGenerator: undefined) のため、
  # インスタンス単位のセッション固定は不要（Global HTTPS LB 経由の水平スケールに対応）。
  session_affinity = false
  # allow_unauthenticated=true: LB + Cloud Armor (ssw-waf-policy-prod) protect the service.
  # Application-layer auth (SSW_AUTH_MODE=jwt) distinguishes Free/Pro tiers.
  # See ADR-013 §Cloud Run ingress for the auth layering rationale.
  allow_unauthenticated = true
  env                   = "prod"
  env_vars = {
    SSW_ENV                      = "prod"
    SSW_VERTEX_MODE              = "real"
    SSW_VERTEX_PROJECT           = "ssw-compass-prod-494613"
    SSW_VERTEX_LOCATION          = "asia-northeast1"
    SSW_VERTEX_COLLECTION        = "default_collection"
    SSW_VERTEX_DATA_STORE_ID     = "visa_legal"
    SSW_VERTEX_SERVING_CONFIG_ID = "default_config"
    SSW_VERTEX_DATASTORE_ROUTING = "v2"
    # DLP_ENABLED temporarily false on prod: fail-closed DLP API errors block all
    # search_visa queries (same issue as staging Sprint 3 Batch 6).
    # Diagnosis: ssw-runtime SA may lack roles/dlp.user in prod context, or
    # DLP API quota is being exceeded. Sprint 5 Phase B task: diagnose and re-enable.
    # ADR-011: DLP re-enabled. IAM confirmed OK (roles/dlp.user on ssw-runtime SA).
    # Sprint 4 failure was likely DLP API cold-start on first prod request.
    DLP_ENABLED           = "true"
    CLOUDSDK_CORE_PROJECT = var.project_id
    # ADR-013: 明示的に jwt モード (コード既定値と同じ)。token 無し → 匿名 Free、
    # 不正 token → 401。staging との parity のため明示する。
    SSW_AUTH_MODE = "jwt"
    # ADR-024: GCS バケット名はシークレットではないため plain env var で注入。
    # バケット未作成の間は空文字列のまま — prepare_document_package は PACKAGE_ARTIFACT_BUCKET
    # が空のとき起動時例外を throw して処理を止める（ハンドラ層で catch）。
    PACKAGE_ARTIFACT_BUCKET = "ssw-compass-packages-prod"
    # Phase 2a: Pro ツール未認可時の外部アップグレード導線。
    # DNS/HTTPS は module.lb + root_domain_cert で mcp.ssw-compass.jp を受ける。
    COMPASS_PRO_UPGRADE_URL = "https://mcp.ssw-compass.jp/pro"
  }
  # ADR-013: SSW_JWT_SECRET from Secret Manager.
  # gcloud secrets create ssw-jwt-secret --project=PROJECT_ID
  # printf '%s' "$(openssl rand -base64 48)" | gcloud secrets versions add ssw-jwt-secret --data-file=- --project=PROJECT_ID
  #
  # ADR-024: Supabase 承認状態ストア接続情報 from Secret Manager (asia-northeast1)。
  # gcloud secrets create ssw-supabase-url --replication-policy=user-managed --locations=asia-northeast1
  # gcloud secrets create ssw-supabase-service-role-key --replication-policy=user-managed --locations=asia-northeast1
  # printf '%s' "https://<ref>.supabase.co" | gcloud secrets versions add ssw-supabase-url --data-file=-
  # printf '%s' "<service_role_key>" | gcloud secrets versions add ssw-supabase-service-role-key --data-file=-
  secret_env_vars = {
    SSW_JWT_SECRET            = "ssw-jwt-secret"
    SUPABASE_URL              = "ssw-supabase-url"
    SUPABASE_SERVICE_ROLE_KEY = "ssw-supabase-service-role-key"
  }

  # ADR-012: route all Cloud Run egress through the prod VPC connector so
  # outbound traffic exits via the Cloud NAT static IP (parity with staging).
  # Without this, prod egress used the default Cloud Run path and the pinned
  # NAT IP did not apply.
  vpc_connector_id = module.vpc_egress.connector_id

  depends_on = [module.vpc_egress]
}

resource "google_cloud_run_v2_job" "ops_maintenance" {
  name     = "ssw-ops-maintenance-prod"
  location = var.region
  project  = var.project_id

  template {
    template {
      service_account = var.runtime_sa_email
      timeout         = "900s"
      max_retries     = 1

      containers {
        image   = "gcr.io/cloudrun/hello"
        command = ["/nodejs/bin/node"]
        args    = ["dist/jobs/ops-maintenance.js"]

        env {
          name  = "SSW_ENV"
          value = "prod"
        }

        resources {
          limits = {
            cpu    = "1"
            memory = "512Mi"
          }
        }
      }
    }
  }

  depends_on = [google_project_service.cloudscheduler]
}

resource "google_project_iam_member" "ops_scheduler_run_invoker" {
  project = var.project_id
  role    = "roles/run.invoker"
  member  = "serviceAccount:${var.runtime_sa_email}"
}

resource "google_cloud_scheduler_job" "ops_maintenance_monthly" {
  name        = "ssw-ops-maintenance-monthly-prod"
  description = "Monthly URL health and law-updates review candidate scan for SSW Compass prod."
  schedule    = "0 8 1 * *"
  time_zone   = "Asia/Tokyo"
  region      = var.region
  project     = var.project_id

  http_target {
    http_method = "POST"
    uri         = "https://run.googleapis.com/apis/run.googleapis.com/v1/namespaces/${var.project_id}/jobs/${google_cloud_run_v2_job.ops_maintenance.name}:run"

    oauth_token {
      service_account_email = var.runtime_sa_email
    }
  }

  depends_on = [google_project_iam_member.ops_scheduler_run_invoker]
}

module "logging" {
  source         = "../../modules/logging"
  project_id     = var.project_id
  bucket_id      = "ssw-logs-prod"
  retention_days = 90
  locked         = true
  env            = "prod"
}

# ADR-015: 7-year WORM audit log bucket.
# ⚠️ is_locked=true is IRREVERSIBLE — run terraform plan first.
# No logging_sa_email needed: unique_writer_identity=true auto-creates a per-sink SA.
module "audit_log" {
  source      = "../../modules/audit-log"
  project_id  = var.project_id
  bucket_name = "ssw-compass-audit-7y"
  env         = "prod"
}

module "rag_buckets" {
  source               = "../../modules/rag-buckets"
  project_id           = var.project_id
  location             = var.region
  env                  = "prod"
  raw_bucket_name      = "ssw-compass-rag-raw-prod"
  metadata_bucket_name = "ssw-compass-rag-metadata-prod"
  writer_members       = ["serviceAccount:${var.runtime_sa_email}"]
}

module "vertex_ai_search" {
  source     = "../../modules/vertex-ai-search"
  project_id = var.project_id
  location   = var.region
  enabled    = true # data stores mirror staging (Batch 5 will ingest content)
  # v2 RAG data stores are project/collection scoped and already managed by
  # staging in the shared project. Do not create duplicate prod state entries
  # for the same global Discovery Engine resources.
  enable_rag_v2_stores = false
}

module "vpc_egress" {
  source     = "../../modules/vpc-egress"
  project_id = var.project_id
  region     = var.region
  enabled    = true
  env        = "prod"
  # Use prod-specific names to avoid 409 conflict with staging resources
  # (both staging and prod share the same GCP project ssw-compass-prod-494613)
  network_name = "ssw-vpc-prod"
}

# ADR-024: prepare_document_package の成果物バケット。
# 24h ライフサイクルで自動削除。PII 非格納。署名 URL は Cloud Run が発行。
module "package_artifacts" {
  source           = "../../modules/package-artifacts"
  project_id       = var.project_id
  location         = var.region
  bucket_name      = "ssw-compass-packages-prod"
  runtime_sa_email = var.runtime_sa_email
  env              = "prod"
}

module "cloud_armor" {
  source     = "../../modules/cloud-armor"
  project_id = var.project_id
  enabled    = true
  env        = "prod"
  # Use prod-specific policy name to avoid 409 conflict with staging's ssw-waf-policy
  policy_name = "ssw-waf-policy-prod"

  # Anthropic / OpenAI のクラウドインフラは Claude.ai / ChatGPT の全ユーザー
  # で NAT IP を共有するため、10 rpm/IP だと一瞬で 429 を返してしまう。
  # 本番は 600 rpm (10 rps) = 1 IP あたり同時 60 ユーザーセッションを許容。
  # DDoS 耐性は Cloud Armor Standard の標準機能 + Cloud Run autoscaling で担保。
  mcp_rate_limit_rpm = 600
}

# ssw-compass.jp root domain certificate.
# Keep this separate from module.lb's existing mcp.ssw-compass.jp certificate to
# avoid replacing the active MCP certificate and causing temporary TLS impact.
resource "google_compute_managed_ssl_certificate" "root_domain_cert" {
  project = var.project_id
  name    = "ssw-prod-root-domain-cert"

  managed {
    domains = ["ssw-compass.jp"]
  }
}

# Global HTTPS LB + Cloud Armor attach (ADR-012 §Decision 1)
# ⚠️ Pre-apply checklist (see docs/deploy-runbook.md §Batch 11):
#   1. DNS cut-over: mcp.ssw-compass.jp A → output.lb_ip_address
#   2. ssw-jwt-secret in Secret Manager (prod)
#   3. Run terraform apply -target=module.cloud_run FIRST, then
#      terraform apply -target=module.lb (so NEG can reference the running service)
module "lb" {
  source                 = "../../modules/lb-https"
  project_id             = var.project_id
  region                 = var.region
  enabled                = true
  name_prefix            = "ssw-prod"
  cloud_run_service_name = "ssw-mcp-prod"
  security_policy_id     = module.cloud_armor.policy_self_link
  domains                = ["mcp.ssw-compass.jp"]
  extra_ssl_certificate_ids = [
    google_compute_managed_ssl_certificate.root_domain_cert.id,
  ]

  depends_on = [module.cloud_run, module.cloud_armor, google_compute_managed_ssl_certificate.root_domain_cert]
}
