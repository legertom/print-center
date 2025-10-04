# Teacher and Admin UI/UX Flows

## Design Principles
- **Clever-First Login**: All personas begin with Clever SSO; app shell should detect session state and route accordingly.
- **District Context Awareness**: Every screen displays the active district name; admins with multiple districts can switch via dropdown.
- **Progress Visibility**: Teachers see clear status badges and due dates; staff/admin dashboards highlight SLAs and queues.
- **Accessibility**: Commit to WCAG 2.1 AA, keyboard-friendly components, descriptive alt text, and color contrast compliance.
- **Responsive Layouts**: Support desktop-first but ensure workable tablet experience for staff on the go.

## Key Screens & Flows

### 1. Login & Landing
1. **Landing Page**: Minimal page offering “Sign in with Clever” and short copy about Print Center; inherited from existing [`public/index.html`](public/index.html) but re-themed.
2. **Post-Login Redirect**: After Clever callback, back-end persists session and redirects to `/app`.
3. **Role Detection**: Front-end fetches `/api/me` to determine persona(s) and district coverage.
   - Teacher-only → Teacher dashboard.
   - Staff/Admin → Queue dashboard.
   - Dual persona → Prompt for role selection stored in session until changed.

### 2. Teacher Experience

#### Dashboard (`/teacher`)
- **Top Bar**: Active district, persona switcher, notifications bell (placeholder).
- **Primary Actions**:
  - “New Print Request” button leading to wizard.
  - Request summary cards (Submitted, In Progress, Ready for Pickup/Delivery).
- **Recent Requests Table**:
  - Columns: Title, Submitted, Status, Due, Delivery Option, Assigned Staff.
  - Action menu per row: View details, Cancel (if eligible), Duplicate (future).
- **Empty State**: Illustration and CTA when no requests exist.

#### New Request Wizard (`/teacher/requests/new`)
1. **Step 1: Upload PDF**
   - Drag-and-drop zone with file validation messaging.
   - Display extracted metadata (pages, size) after upload via async call.
2. **Step 2: Print Options**
   - Inputs: Copies, Color vs. B/W, Duplex toggle, Paper size, Additional instructions (textarea).
   - Preview summary card updates live.
3. **Step 3: Delivery**
   - Radio buttons: “Pickup” vs. “Delivery”.
   - If Delivery selected: show location dropdown (populate via `/api/delivery/preferences` and allow on-the-fly addition), due date/time picker with earliest allowable time.
4. **Review & Submit**
   - Consolidated summary with ability to edit previous steps.
   - Submit button triggers API call; success redirects to Confirmation screen.

#### Request Detail (`/teacher/requests/:id`)
- Header with title, status badge, and due time.
- Tabs:
  - **Overview**: Instructions, print options, delivery details.
  - **Status Timeline**: Chronological view from `request_status_history`.
  - **Document**: PDF preview (embedded viewer via signed URL; fallback to download link).
- Alert banners for “Ready for Pickup” or “Out for Delivery” with next steps.
- Cancellation button when status permits.

### 3. Staff Queue Management

#### Queue Dashboard (`/staff/queue`)
- Filters panel: Status (Submitted, Queued, In Progress, Awaiting Pickup, Out for Delivery), Delivery Option, Due Date.
- Queue Table:
  - Columns: Priority indicator (based on due date/SLAs), Teacher name, Title, Submitted, Due, Delivery.
  - Quick actions: “Claim” or “View”.
- Bulk Assignment (future) placeholder disabled until Phase 2.
- SLA Alerts: Requests nearing or past due highlighted in red.

#### Request Workbench (`/staff/requests/:id`)
- **Header**: Title, teacher contact info, current status, assigned staff.
- **Document Pane**: PDF preview with page count and metadata.
- **Action Sidebar**:
  - Status progression buttons (e.g., “Start Printing”, “Mark Awaiting Pickup”, “Mark Out for Delivery”).
  - Delivery scheduling inputs (for setting actual delivery time).
  - Notes textarea appended to history.
- **Timeline**: Real-time updates as transitions occur.

### 4. Admin Controls

#### District Overview (`/admin`)
- KPIs: Requests Submitted (today/week), Average Turnaround, Pending Deliveries.
- District Selector (if multiple).
- Quick links to:
  - Staff assignments management
  - SLA configuration (delivery windows, allowed pickup locations)
  - Delivery locations CRUD interface
- Analytics Preview (Phase 2): Placeholder chart area with message referencing upcoming features.

#### Staff Assignment (`/admin/staff`)
- List of staff users with persona badges.
- Table showing districts covered; ability to add/remove coverage via modal selecting districts.
- Toggle to grant admin privileges (upgrades persona).

#### Settings (`/admin/settings`)
- Configure default delivery locations, due date rules.
- Upload district logos or contact info for documents (future).

### 5. Global Components

- **Top Navigation**: Persona switcher, district switcher, account menu with logout.
- **Notifications Drawer**: Placeholder for Phase 2 real-time updates; in MVP show static list from latest status changes.
- **Feedback Banner**: Encourage teachers to report issues; CTA opens modal to draft future support ticket.

## Flow Diagrams

```mermaid
flowchart LR
    TeacherLanding -->|Login/Clever| AppShell
    AppShell -->|persona=teacher| TeacherDashboard
    TeacherDashboard --> NewRequestWizard
    NewRequestWizard --> RequestSubmitted
    RequestSubmitted --> TeacherDashboard
    TeacherDashboard --> RequestDetail
    RequestDetail --> TeacherDashboard

    AppShell -->|persona=staff/admin| QueueDashboard
    QueueDashboard --> RequestWorkbench
    RequestWorkbench --> QueueDashboard
    QueueDashboard --> AdminOverview
    AdminOverview --> StaffAssignment
    AdminOverview --> Settings
```

## Error Handling & Empty States
- **Expired Session**: Redirect to login with toast explaining the need to reauthenticate.
- **Upload Errors**: Inline messaging under file drop zone with specific causes (size limit, invalid type).
- **No Requests Yet**: Provide illustrated card guiding teacher to create first request.
- **No Queue Items**: Display congratulatory empty state encouraging staff to check back later.

## Future Enhancements (Phase 2+)
- Real-time notification toasts (Socket.IO) when status changes.
- Bulk actions for staff (print multiple requests).
- Analytics dashboards with charts and export options.
- Teacher ability to duplicate previous request templates.
