# API_DOCUMENTATION.md — InfraScan

Base URL: `http://localhost:8000`  
Interactive Docs: `http://localhost:8000/docs`

## Authentication

All endpoints (except `/auth/*` and `/health`) require a Bearer token:
```
Authorization: Bearer <JWT_TOKEN>
```

### POST /auth/register
Create a new user (auto-assigned `inspector` role).
```json
{ "full_name": "John Doe", "email": "john@example.com", "password": "StrongPass1!" }
```

### POST /auth/login
OAuth2 password flow. Send form-encoded: `username=email&password=pass`
Returns: `{ "access_token": "...", "token_type": "bearer", "role": "inspector" }`

## Users
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | /users/me | Auth | Get own profile |
| PUT | /users/me | Auth | Update full name |
| POST | /users/me/change-password | Auth | Change password |
| GET | /users/inspectors | Admin/Manager/Engineer | List inspectors |
| GET | /users | Admin | List all users |
| PUT | /users/{id}/role | Admin | Update role |
| PUT | /users/{id}/active | Admin | Activate/deactivate |

## Assets
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | /assets | Admin/Manager | Create asset |
| GET | /assets | Auth | List (paginated, search, filter) |
| GET | /assets/geojson | Auth | GeoJSON export |
| GET | /assets/{id} | Auth | Get detail |
| PUT | /assets/{id} | Admin/Manager | Update |
| DELETE | /assets/{id} | Admin | Delete |

## Inspections
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | /inspections | Admin/Manager/Engineer | Create |
| GET | /inspections | Auth | List (role-scoped) |
| GET | /inspections/{id} | Auth | Get detail |
| PUT | /inspections/{id}/status | Auth (role-scoped) | Update status |

## Images
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | /inspections/{id}/images | Inspector(own)/Engineer/Admin | Batch upload |
| GET | /inspections/{id}/images | Auth | List images |
| POST | /inspections/{id}/preprocess | Admin/Engineer | Re-run all preprocessing |
| GET | /images/{id} | Auth | Get metadata |
| GET | /images/{id}/file | Auth | Stream original |
| GET | /images/{id}/processed | Auth | Stream CLAHE-enhanced |
| POST | /images/{id}/preprocess | Auth | Re-run single preprocessing |
| DELETE | /images/{id} | Admin/Engineer/Uploader | Delete |

## AI Analysis
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | /analysis/images/{id}/analyze | Auth | Trigger AI analysis (async) |
| GET | /analysis/images/{id}/results | Auth | Get detection results + geometry + severity |
| GET | /analysis/images/{id}/mask | Auth | Stream segmentation mask PNG |
| GET | /analysis/images/{id}/overlay | Auth | Stream detection overlay JPEG |
| GET | /analysis/images/{id}/xai | Auth | Stream XAI composite panel |
| PUT | /analysis/predictions/{id}/severity-override | Engineer/Admin | Override severity |
| GET | /analysis/inspections/{id}/summary | Auth | Inspection-level summary |
| GET | /analysis/models | Auth | List model versions |

## Maintenance
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | /maintenance | Engineer/Manager/Admin | Create task |
| GET | /maintenance | Auth | List (filterable) |
| GET | /maintenance/{id} | Auth | Get task |
| PUT | /maintenance/{id} | Auth | Update task |
| DELETE | /maintenance/{id} | Admin/Manager | Delete task |

## Notifications
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | /notifications | Auth | List (own, with unread count) |
| PUT | /notifications/{id}/read | Auth | Mark read |
| PUT | /notifications/read-all | Auth | Mark all read |
| DELETE | /notifications/{id} | Auth | Delete |
| GET | /notifications/unread-count | Auth | Get count |

## Dashboard
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | /dashboard/stats | Auth | Role-specific stats |
| GET | /dashboard/assets/geospatial | Auth | GeoJSON with severity |

## Reports
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | /reports/inspections/{id}/generate?report_format=pdf | Auth | Generate & download report |
| GET | /reports/inspections/{id}/history | Auth | Report generation history |

Supported formats: `pdf`, `csv`, `excel`, `json`

## Historical Comparison
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | /history/assets/{asset_id}/inspections | Auth | Get inspection timeline with analysis summaries |
| GET | /history/compare?inspection_a={id}&inspection_b={id} | Auth | Compare two inspections (severity trend, new/resolved defects) |

## Health
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /health | Returns `{ "status": "ok", "version": "2.0.0" }` |
