# Clever Personas and Multi-District Tenancy Plan

## Existing OAuth Touchpoints
- [`fetchCleverUserData()`](server.js:101) currently retrieves `/me`, `/users/:id`, and `/districts/:id`, giving us Clever user IDs, district linkage, and role metadata needed for downstream authorization.
- The OAuth callback handler in [`server.js`](server.js:164) serializes the data to the browser, and the UI bootstrapper in [`public/index.html`](public/index.html:356) persists the payload to `localStorage`. We will extend this hand-off to persist user profiles server-side immediately after Clever login.

## Personas Derived from Clever
### Teacher
- Identified when `roles.teacher` is present on the Clever user profile. These users initiate print requests and manage their own submissions.
- Require access to submit uploads, view personal request history, request delivery locations, and receive status notifications.
- Restricted to reading data scoped to their own Clever user ID and district.

### Central Print Staff
- Represented by Clever users with `roles.staff` or a district-created custom role. They process queues and operate within one or multiple districts.
- Need abilities to claim requests, update production states, record pickup or delivery completion, and communicate with teachers.
- Must be limited to districts they belong to; cross-district visibility requires explicit assignment in our data layer.

### District Administrator
- Users with `roles.district_admin` (or higher such as `system_admin`) who oversee operations and manage staff assignments.
- Capabilities include viewing aggregated analytics, managing district-level settings (delivery defaults, SLA windows), and assigning staff to districts.
- They inherit staff capabilities plus elevated management privileges.

## Role Mapping Strategy
| Clever Role Signal | Application Persona | Default Permissions |
| --- | --- | --- |
| `roles.teacher` | Teacher | Submit requests, view own history, cancel pending submissions, request delivery |
| `roles.staff` | Central Print Staff | View district queues, claim/complete requests, add production notes |
| `roles.district_admin` or `roles.system_admin` | District Administrator | All staff permissions, manage district configuration, assign staff coverage |
| Combination of `roles.staff` and `roles.teacher` | Dual Persona | Both teacher self-service and queue processing within same district |
| No recognized role | Blocked | Deny access until mapped manually or flagged for review |

- We will codify the mapping in a dedicated `roleMapping` module for reuse across middleware, replacing ad-hoc checks.
- If Clever introduces additional roles, we can extend the table without altering upstream OAuth flows.

## Multi-District Tenancy Controls
1. Persist `clever_district_id` for every user session and database record and treat it as the tenant key.
2. Store staff-to-district assignments in a join table to support users who serve multiple districts.
3. Require district scoping on every API query by injecting `WHERE district_id = ?` filters through centralized repository helpers.
4. Encode the district context in session tokens (JWT or server session) to prevent header tampering.
5. Enforce uploads to land in storage prefixes like `district/{district_id}/requests/{request_id}/document.pdf` to segregate documents.
6. Keep audit trails that include user ID, district ID, and IP metadata for compliance review.

## Data Persistence Requirements
- `users`: `id`, `clever_user_id`, `district_id`, `email`, `full_name`, `roles`, `last_login_at`.
- `district_users`: `user_id`, `district_id`, `persona`, `assigned_at` to support multi-district staff.
- `print_requests`: `id`, `teacher_id`, `district_id`, `title`, `instructions`, `copies`, `duplex`, `color`, `delivery_option`, `delivery_location`, `due_at`, `file_key`, `status`.
- `request_status_history`: `id`, `request_id`, `actor_id`, `from_status`, `to_status`, `note`, `occurred_at`.
- `delivery_preferences`: optional table for recurring teacher locations.

## Authorization Patterns
- Gate every protected route with middleware that loads the user from `clever_user_id` and asserts persona-specific permissions.
- Teachers may only operate on rows where `teacher_id` matches; staff and admins must match district coverage before performing actions.
- When rendering admin dashboards, fetch aggregate metrics using scoped SQL views that respect district joins.
- Revalidate Clever role data on each login to catch role changes (e.g., teacher promoted to staff) and update stored personas.

## Open Questions & Follow-Up
- Some districts may not classify central office staff via `roles.staff`; we might need a manual override UI for admins to assign personas when Clever data is insufficient.
- Confirm whether delivery logistics require integration with external courier systems or remain internal to the central office.
- Decide on session mechanism (secure cookie vs. JWT) to carry persona and district claims alongside short-lived Clever tokens.