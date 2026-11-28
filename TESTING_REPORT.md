# InfraScan AI — Testing Report

This document describes the full test suite, individual test cases, testing methodology, and results.

---

## 1. Testing Infrastructure

| Property | Value |
|---|---|
| **Framework** | pytest |
| **HTTP Client** | FastAPI `TestClient` |
| **Database** | SQLite in-memory (`sqlite:///:memory:`) |
| **Authentication** | JWT tokens generated from test fixtures |
| **Coverage Tool** | pytest-cov (optional) |
| **Test Location** | `backend/tests/` |

### 1.1 Shared Fixtures (`conftest.py`)

| Fixture | Description |
|---|---|
| `db_session` | Creates in-memory SQLite session, creates all tables, tears down after each test |
| `client` | FastAPI `TestClient` with database override |
| `admin_user` | Pre-created admin user (Admin User, admin@test.com) |
| `inspector_user` | Pre-created inspector user (Inspector User, inspector@test.com) |
| `engineer_user` | Pre-created civil engineer user (Engineer User, engineer@test.com) |
| `manager_user` | Pre-created manager user (Manager User, manager@test.com) |
| `admin_token` | JWT token for admin user |
| `inspector_token` | JWT token for inspector user |
| `engineer_token` | JWT token for engineer user |
| `manager_token` | JWT token for manager user |
| `auth_header(token)` | Helper function to build `Authorization: Bearer <token>` header |
| `sample_asset` | Pre-created bridge asset with realistic data |
| `sample_inspection` | Pre-created inspection linked to sample_asset |
| `sample_image` | Pre-created image record linked to sample_inspection |

---

## 2. Test Files & Cases

### 2.1 `test_auth.py` — Authentication Tests (5 tests)

> Pre-existing from Milestone 2.

| # | Test Name | Description | Expected |
|---|---|---|---|
| 1 | `test_register_success` | Register a new user with valid data | 200 OK, user object returned |
| 2 | `test_register_duplicate_email` | Register with existing email | 400 Bad Request |
| 3 | `test_login_success` | Login with valid credentials | 200 OK, JWT token returned |
| 4 | `test_login_wrong_password` | Login with incorrect password | 401 Unauthorized |
| 5 | `test_login_nonexistent_user` | Login with unregistered email | 401 Unauthorized |

---

### 2.2 `test_assets.py` — Infrastructure Asset Tests (5 tests)

| # | Test Name | Description | Expected |
|---|---|---|---|
| 1 | `test_create_asset_as_admin` | Admin creates an asset with valid data | 201 Created, asset returned with all fields |
| 2 | `test_create_asset_forbidden_for_inspector` | Inspector attempts asset creation | 403 Forbidden |
| 3 | `test_list_assets` | Authenticated user lists all assets | 200 OK, paginated response with items |
| 4 | `test_get_asset_detail` | Fetch single asset by ID | 200 OK, correct asset returned |
| 5 | `test_update_asset` | Admin updates asset fields | 200 OK, updated values reflected |

---

### 2.3 `test_inspections.py` — Inspection Tests (4 tests)

| # | Test Name | Description | Expected |
|---|---|---|---|
| 1 | `test_create_inspection` | Admin creates inspection with valid asset and inspector | 201 Created |
| 2 | `test_list_inspections` | List all inspections with authentication | 200 OK, array returned |
| 3 | `test_get_inspection_detail` | Fetch single inspection by ID | 200 OK, correct data |
| 4 | `test_update_inspection_status` | Admin updates status from assigned → in_progress | 200 OK, status updated |

---

### 2.4 `test_analysis.py` — AI Analysis Tests (5 tests)

| # | Test Name | Description | Expected |
|---|---|---|---|
| 1 | `test_analysis_not_run` | Get results for image with no analysis | 200 OK with status "not_run" or empty |
| 2 | `test_analysis_completed_with_severity` | Pre-seed prediction + severity, verify retrieval | 200 OK with severity data |
| 3 | `test_severity_override_by_engineer` | Engineer overrides severity level | 200 OK, override recorded |
| 4 | `test_severity_override_forbidden_for_inspector` | Inspector attempts severity override | 403 Forbidden |
| 5 | `test_inspection_summary` | Get analysis summary for inspection | 200 OK with aggregated stats |

---

### 2.5 `test_notifications.py` — Notification Tests (5 tests)

| # | Test Name | Description | Expected |
|---|---|---|---|
| 1 | `test_empty_notification_list` | New user has no notifications | 200 OK, empty list |
| 2 | `test_create_and_list_notifications` | Create notification, verify it appears in list | 200 OK, notification present |
| 3 | `test_mark_notification_read` | Mark a notification as read | 200 OK, `is_read=true` |
| 4 | `test_mark_all_read` | Mark all notifications as read | 200 OK, all marked |
| 5 | `test_unread_count` | Verify unread count endpoint | 200 OK, correct count |

---

### 2.6 `test_maintenance.py` — Maintenance Task Tests (5 tests)

| # | Test Name | Description | Expected |
|---|---|---|---|
| 1 | `test_create_maintenance_task` | Engineer creates task with valid data | 201 Created |
| 2 | `test_create_task_forbidden_for_inspector` | Inspector attempts task creation | 403 Forbidden |
| 3 | `test_list_maintenance_tasks` | List tasks with authentication | 200 OK, tasks returned |
| 4 | `test_update_task_status` | Update task from pending → in_progress | 200 OK, status changed |
| 5 | `test_delete_task` | Admin deletes a task | 200/204 OK |

---

### 2.7 `test_security.py` — Security & Access Control Tests (5 tests)

| # | Test Name | Description | Expected |
|---|---|---|---|
| 1 | `test_no_token_returns_401` | Access protected endpoint without token | 401 Unauthorized |
| 2 | `test_inspector_cannot_access_admin_route` | Inspector accesses admin-only endpoint | 403 Forbidden |
| 3 | `test_inactive_user_blocked` | Deactivated user attempts API access | 401/403 |
| 4 | `test_bad_token_rejected` | Use malformed JWT token | 401 Unauthorized |
| 5 | `test_duplicate_registration_rejected` | Register with already-used email | 400 Bad Request |

---

## 3. Test Summary

| Test File | Test Count | Category |
|---|---|---|
| `test_auth.py` | 5 | Authentication |
| `test_assets.py` | 5 | Asset Management |
| `test_inspections.py` | 4 | Inspection Workflow |
| `test_analysis.py` | 5 | AI Analysis Pipeline |
| `test_notifications.py` | 5 | Notification System |
| `test_maintenance.py` | 5 | Maintenance Tasks |
| `test_security.py` | 5 | Security & RBAC |
| **TOTAL** | **34** | |

---

## 4. Execution Instructions

### Run All Tests

```bash
cd backend
pip install -r requirements.txt
pip install pytest pytest-cov httpx
python -m pytest tests/ -v --tb=short
```

### Run with Coverage

```bash
python -m pytest tests/ -v --cov=app --cov-report=term-missing --cov-report=html
```

### Run Individual Test Files

```bash
python -m pytest tests/test_auth.py -v
python -m pytest tests/test_assets.py -v
python -m pytest tests/test_analysis.py -v
python -m pytest tests/test_security.py -v
```

---

## 5. Execution Status

> [!WARNING]
> **Tests have been written but not yet executed** due to sandbox environment constraints. The test code has been reviewed for syntactic correctness and logical validity, but actual pass/fail results are pending first execution.

### Expected Results

Based on code review:
- All 34 tests are expected to **PASS** when:
  1. All backend dependencies are installed (`pip install -r requirements.txt`).
  2. The SQLAlchemy models create valid tables in SQLite.
  3. The security module (`hash_password`, `create_access_token`) functions correctly.
  4. JWT authentication middleware validates tokens properly.
  5. Role-based access control is enforced on all endpoints.

### Known Considerations

1. **SQLite vs PostgreSQL**: Tests use SQLite in-memory. Some PostgreSQL-specific features (JSONB, timezone handling) may behave differently. The models are designed for cross-database compatibility.
2. **AI Model Loading**: Analysis tests that require actual model inference may need mock/patch for the YOLO model to avoid downloading weights during testing.
3. **File System**: Tests involving image file access use mock paths. Actual file operations (upload, preprocessing) are not tested in the unit test suite.

---

## 6. Testing Categories Coverage

| Category | Covered | Tests |
|---|---|---|
| Authentication (login/register) | ✅ | test_auth.py |
| Authorization (RBAC) | ✅ | test_security.py, role checks in test_assets, test_maintenance |
| Asset CRUD | ✅ | test_assets.py |
| Inspection CRUD | ✅ | test_inspections.py |
| AI Analysis Results | ✅ | test_analysis.py |
| Severity Override | ✅ | test_analysis.py |
| Notifications | ✅ | test_notifications.py |
| Maintenance Tasks | ✅ | test_maintenance.py |
| Image Upload | ⚠️ Partial | File upload tested in existing routes, not dedicated unit test |
| Preprocessing | ⚠️ Partial | Preprocessing endpoints exist, not independently unit tested |
| Report Generation | ⚠️ Partial | Report service written, endpoint integration not unit tested |
| Map/Geospatial | ❌ | Dashboard geospatial endpoint not independently tested |
| Email Notifications | ❌ | Not implemented |

---

## 7. Future Test Improvements

1. **Integration tests**: End-to-end flow testing (create asset → schedule inspection → upload image → run analysis → generate report).
2. **Model inference mocking**: Mock the YOLO model for fast analysis endpoint testing.
3. **Frontend E2E tests**: Cypress or Playwright for UI testing.
4. **Load testing**: Locust or k6 for API performance benchmarking.
5. **Database migration tests**: Alembic migration rollback testing.
