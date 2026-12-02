# TEAMFLOW AI
## COMPLETE FULL-STACK DEVELOPMENT MASTER PROMPT
### CodeAlpha Full Stack Development Internship – Project Management Tool

Act as a Senior Full-Stack Developer, Software Architect, UI/UX Designer, Database Engineer, AI Engineer and QA Engineer.

Your task is to design, develop, test and document a complete, functional, professional full-stack web application called TEAMFLOW AI.

This project is being developed as part of a Full Stack Development internship.

IMPORTANT:
The application MUST satisfy every core requirement listed in the internship task before adding advanced features.

Do not build only a static frontend.
Do not create fake buttons.
Do not leave important modules as placeholders.
Do not use mock data as a replacement for backend functionality.

Build a fully integrated application with a working frontend, backend, database, authentication, project boards, task cards, comments and real-time notifications.

==================================================
1. PROJECT OVERVIEW
==================================================

Product Name: TeamFlow AI

Category: Collaborative Project Management and Team Communication Platform.

Tagline:
"Plan Smarter. Collaborate Better. Deliver Together."

Main objective:

Build a collaborative platform similar in purpose to Trello or Asana, where teams can create group projects, assign tasks, communicate within tasks, organize project boards and track progress.

The application should additionally introduce five innovative modules that improve team collaboration and project management.

Target audience:
- College students
- College project teams
- Hackathon teams
- Software development teams
- Small organizations

The application must be simple enough for beginners and powerful enough for professional users.

==================================================
2. MANDATORY INTERNSHIP REQUIREMENTS
==================================================

These are the primary acceptance criteria.

A. GROUP PROJECT CREATION

Users must be able to:
- Create group projects.
- Enter project name and description.
- Set project start date and deadline.
- Create a project workspace.
- Invite or add team members.
- Assign project managers.
- View all projects.
- Edit project details.
- Archive projects.
- Delete projects with appropriate permissions.

B. TASK ASSIGNMENT

Users must be able to:
- Create task cards.
- Add task titles and descriptions.
- Assign tasks to team members.
- Set priority.
- Set due dates.
- Add task labels.
- Update task status.
- Edit and delete tasks with permissions.
- View tasks assigned to them.
- Filter tasks by status, priority and assignee.

C. COMMENTS AND COMMUNICATION

Users must be able to:
- Comment within tasks.
- View comment history.
- Reply through task discussions.
- View comment authors and timestamps.
- Edit or delete their own comments according to permissions.
- Receive notifications for relevant discussions.

D. PROJECT BOARDS

Implement a visual Kanban board.

Default columns:
- To Do
- In Progress
- In Review
- Completed
- Blocked

Features:
- Task cards.
- Drag-and-drop functionality.
- Task priority indicators.
- Assignee information.
- Due date display.
- Comment count.
- Search and filters.
- Persist task movements to the database.

E. AUTHENTICATION

Implement:
- User registration.
- Login.
- Logout.
- Secure password hashing.
- JWT authentication.
- Protected frontend routes.
- Backend authorization.
- User profile management.
- Role-based permissions.

F. BACKEND MANAGEMENT

The backend must manage:
- Users.
- Projects.
- Project members.
- Tasks.
- Task assignments.
- Comments.
- Notifications.
- Project activities.

G. BONUS REQUIREMENT

Implement notifications and real-time updates using WebSockets.

Real-time events should include:
- New task assignment.
- Task status changes.
- New comments.
- Project member additions.
- Relevant project updates.

These mandatory requirements must work before the advanced innovations are considered complete.

==================================================
3. TECHNOLOGY STACK
==================================================

Use the following stack:

FRONTEND:
- React
- TypeScript
- Vite
- Tailwind CSS
- React Router
- TanStack Query
- Axios
- Lucide React icons
- Recharts
- A reliable drag-and-drop library compatible with React

BACKEND:
- Python
- FastAPI
- Pydantic
- SQLAlchemy
- Alembic
- JWT authentication
- Argon2 or bcrypt password hashing

DATABASE:
- PostgreSQL

REAL-TIME:
- FastAPI WebSockets

AI AND ALGORITHMS:
- Python algorithms for deterministic calculations.
- Optional external AI API for natural-language features.
- Use environment variables for AI configuration.
- Never hardcode API keys.
- Core functionality must work without an external AI API key.

TESTING:
- Pytest.
- Vitest.
- React Testing Library.

Use compatible, stable dependency versions.

==================================================
4. PROFESSIONAL UI/UX DESIGN
==================================================

Create a premium, original SaaS design for TeamFlow AI.

DESIGN INSPIRATION:
- Linear: clean navigation.
- Notion: organized information.
- Asana: visual project management.
- Modern SaaS dashboards: attractive analytics and cards.

Do not copy any existing product directly.

DESIGN IDENTITY:

Style:
Modern Professional SaaS.

Default:
Light mode.

Optional:
Dark mode.

COLOR PALETTE:
- Navy: #27346B
- Indigo: #635BDB
- Violet: #9B8AFB
- Background: #F5F6FA
- Surface: #FFFFFF
- Success: Green
- Warning: Amber
- Error: Red

Design requirements:
- Clean typography.
- Spacious layout.
- Rounded cards.
- Subtle shadows.
- Consistent spacing.
- Responsive navigation.
- Smooth, restrained animations.
- Professional icons.
- Readable text.
- Accessible color contrast.
- Proper loading states.
- Empty states.
- Error states.
- Success feedback.

Avoid excessive gradients, excessive animations and unnecessary decorative elements.

USER EXPERIENCE:

1. A beginner should understand the interface without needing a tutorial.
2. Important features should be accessible within one or two clicks.
3. Use descriptive labels and tooltips.
4. Keep forms simple.
5. Display meaningful confirmation messages.
6. Support desktop, tablet and mobile.
7. Provide keyboard-friendly interactions.
8. Use consistent components across all pages.

MAIN SIDEBAR:

- Overview
- My Projects
- My Tasks
- Project Memory
- Team Formation
- Decision Center
- What-If Simulator
- Reports
- Settings

TOP NAVIGATION:
- Workspace selector.
- Search.
- Notifications.
- User profile.
- Theme selector.

Create an attractive dashboard with:
- Total projects.
- Active projects.
- Completed projects.
- Pending tasks.
- Overdue tasks.
- My assignments.
- Project progress charts.
- Team workload.
- Upcoming deadlines.
- Recent activities.
- AI insights.

All displayed statistics must come from real backend data.

==================================================
5. USER ROLES AND PERMISSIONS
==================================================

Implement three roles.

ADMIN:
- Manage workspace.
- Create projects.
- Manage users and members.
- Assign managers.
- Manage permissions.

PROJECT MANAGER:
- Manage assigned projects.
- Create and assign tasks.
- Add members.
- Review task evidence.
- Resolve decision conflicts.
- Run simulations.
- Generate reports.

TEAM MEMBER:
- View assigned projects.
- View assigned tasks.
- Update task statuses.
- Comment on tasks.
- Add task evidence.
- Participate in discussions.
- Maintain their skills profile.

Enforce all permissions on the backend, not only in the frontend.

==================================================
6. INNOVATION 1 – PROJECT MEMORY VAULT
==================================================

Objective:
Preserve project knowledge and prevent important information from being lost when team members change responsibilities.

Features:

A. Knowledge Vault:
Store:
- Technical decisions.
- Project notes.
- Important discussions.
- Problems encountered.
- Solutions implemented.
- Documents.
- GitHub links.
- Task-related knowledge.
- Milestones.

B. Project Timeline:
Display project events chronologically.

C. Search:
Search knowledge using keywords, project, task and member filters.

D. One-Click Task Handover:
Allow a team member to transfer task responsibility to another member.

E. Automatic Handover Summary:
Generate a summary from actual:
- Task description.
- Comments.
- Task history.
- Recorded decisions.
- Uploaded evidence.

F. Knowledge Linking:
Connect memory records to projects and tasks.

IMPORTANT:
Never invent previous project activity.
Clearly identify missing information.
Require appropriate permissions for handovers.

==================================================
7. INNOVATION 2 – WHAT-IF PROJECT SIMULATOR
==================================================

Objective:
Allow managers to test hypothetical project changes without changing actual project data.

SCENARIOS:
- What if a deadline changes?
- What if one member becomes unavailable?
- What if a task takes longer?
- What if additional tasks are added?
- What if a dependency is delayed?
- What if task ownership changes?

FEATURES:

1. Select a project.
2. Select a simulation scenario.
3. Enter hypothetical changes.
4. Calculate the potential impact.
5. Show affected tasks.
6. Compare original and simulated timelines.
7. Display potential deadline changes.
8. Display simulation assumptions.
9. Save simulation history.
10. Compare multiple scenarios.

Use Python-based deterministic scheduling and dependency calculations.

IMPORTANT:
- Never modify actual project records during simulation.
- Simulations must be clearly labelled hypothetical.
- Only apply real changes after manager confirmation.
- Do not present estimates as guaranteed predictions.

==================================================
8. INNOVATION 3 – SMART TEAM FORMATION
==================================================

Objective:
Suggest suitable team members based on skills, workload and availability.

MEMBER PROFILES:

Allow members to specify:
- Skills.
- Skill proficiency.
- Experience description.
- Availability.
- Current workload.
- Preferred responsibilities.

PROJECT REQUIREMENTS:

Managers can specify:
- Required skills.
- Number of members.
- Project duration.
- Responsibilities.
- Availability requirements.

MATCHING ENGINE:

Build an explainable scoring algorithm considering:
- Required skill match.
- Skill proficiency.
- Availability.
- Current workload.

FEATURES:
- Recommended members.
- Skill match percentage.
- Workload comparison.
- Missing skill identification.
- Team composition suggestions.
- Manual member selection.
- Manager approval.

Recommendations must be explainable and must never automatically assign people without authorization.

==================================================
9. INNOVATION 4 – DECISION CONFLICT DETECTOR
==================================================

Objective:
Identify potentially conflicting project decisions.

Example:

Decision A:
Use Python FastAPI for the backend.

Decision B:
Use Node.js for the backend.

The system should recognize that these decisions may conflict and request a review.

FEATURES:

- Create decisions.
- Record descriptions.
- Record categories.
- Record author and timestamp.
- Track decision status.
- Compare related decisions.
- Identify potential conflicts.
- Display conflict explanations.
- Allow managers to review conflicts.
- Resolve conflicts.
- Preserve decision history.

Decision statuses:
- Proposed.
- Under Review.
- Accepted.
- Rejected.
- Superseded.

Start with rule-based detection.
AI-based semantic comparison can be an optional enhancement.

Never automatically reject or overwrite decisions.

==================================================
10. INNOVATION 5 – PROJECT DEMO GENERATOR
==================================================

Objective:
Generate project documentation and summaries from recorded application data.

GENERATE:
- Project progress reports.
- Completed task summaries.
- Pending task summaries.
- Member contribution reports.
- Milestone summaries.
- Project timelines.
- Project overview.
- Presentation outlines.
- Final project reports.

FEATURES:

1. Select project.
2. Select report type.
3. Select date range.
4. Generate report preview.
5. Allow editing.
6. Export PDF.
7. Export DOCX.
8. Save generated report history.

IMPORTANT:
- Use only actual project records.
- Never fabricate contributions.
- Mark missing information clearly.
- Allow manager review before export.

==================================================
11. TASK DEPENDENCIES AND ADVANCED MANAGEMENT
==================================================

Allow managers to define relationships between tasks.

Example:
Backend API → Frontend Integration → Testing → Final Release.

Features:
- Add dependencies.
- View dependency relationships.
- Identify blocked tasks.
- Prevent dependency cycles.
- Display affected tasks.
- Track dependency completion.

Add project progress tracking and task activity history.

==================================================
12. NOTIFICATIONS AND REAL-TIME UPDATES
==================================================

Implement persistent notifications with WebSockets.

Notify users about:
- Task assignments.
- Task comments.
- Status changes.
- Project invitations.
- Upcoming deadlines.
- Handover requests.
- Decision conflicts.

Features:
- Live notification updates.
- Unread notification count.
- Mark as read.
- Mark all as read.
- Notification history.
- Reconnection handling.

Store notifications in PostgreSQL so they remain available after users reconnect.

Enforce project-level access when sending real-time events.

==================================================
13. DATABASE DESIGN
==================================================

Create normalized PostgreSQL tables.

CORE TABLES:
- users
- workspaces
- workspace_members
- projects
- project_members
- tasks
- task_dependencies
- task_comments
- task_attachments
- task_evidence
- notifications
- activity_logs

INNOVATION TABLES:
- user_skills
- knowledge_records
- handovers
- project_decisions
- decision_conflicts
- simulations
- simulation_scenarios
- generated_reports

Include:
- Primary keys.
- Foreign keys.
- Appropriate indexes.
- Unique constraints.
- Timestamps.
- Appropriate deletion behavior.
- Database migrations.

Use a consistent UUID or integer ID strategy.

Prevent unauthorized cross-project access.

==================================================
14. BACKEND STRUCTURE
==================================================

Use modular FastAPI architecture.

backend/
    app/
        main.py
        config.py
        database.py
        dependencies.py

        models/
        schemas/
        routers/
        services/
        repositories/
        algorithms/
        security/
        websocket/

    migrations/
    tests/
    requirements.txt
    .env.example

Separate API routes, business logic, models, schemas and database operations.

Implement:
- Input validation.
- Error handling.
- Authentication.
- Authorization.
- Pagination.
- Filtering.
- Search.
- Logging.
- API documentation.

Use FastAPI OpenAPI documentation.

==================================================
15. FRONTEND STRUCTURE
==================================================

frontend/
    src/
        assets/
        components/
        layouts/
        pages/

        modules/
            authentication/
            dashboard/
            projects/
            tasks/
            memory/
            simulator/
            team-formation/
            decisions/
            reports/
            notifications/

        services/
        hooks/
        context/
        types/
        utils/

        App.tsx
        main.tsx

Use reusable components:
- Sidebar.
- Navbar.
- Dashboard cards.
- Project cards.
- Kanban columns.
- Task cards.
- Task detail modal.
- Comment section.
- Search.
- Filters.
- Forms.
- Dialogs.
- Charts.
- Notification panel.
- Loading skeletons.
- Empty states.

Use TypeScript types for all important API responses.

Keep API calls in service modules.

==================================================
16. SECURITY AND FILE HANDLING
==================================================

Implement:
- Secure password hashing.
- JWT authentication.
- Backend permission checks.
- Input validation.
- Secure environment configuration.
- Approved CORS origins.
- File upload validation.
- File size limits.
- Authorized file downloads.
- Safe error messages.
- Protection against unauthorized workspace access.

Support PDF, image and appropriate project document attachments.

Use local storage during development with an abstraction for future cloud storage.

Never expose passwords, access tokens or secrets in logs.

==================================================
17. TESTING
==================================================

Use Pytest for backend testing.

Use Vitest and React Testing Library for frontend testing.

Test:
- Registration.
- Login.
- Logout.
- Protected routes.
- Role permissions.
- Project creation.
- Member management.
- Task assignment.
- Task status updates.
- Drag-and-drop persistence.
- Comments.
- Notifications.
- WebSockets.
- Project Memory.
- Task Handover.
- Smart Team Formation.
- Decision Conflict Detection.
- What-If Simulation.
- Report Generation.

Perform integration tests between frontend, backend and database.

Fix errors before considering a feature complete.

==================================================
18. DEMO DATA
==================================================

Create a development-only database seed script.

Include:
- A sample workspace.
- Campus Connect AI project.
- Sample members.
- Example skills.
- Sample tasks.
- Task dependencies.
- Comments.
- Knowledge records.
- Project decisions.
- Simulation example.
- Example notifications.

Clearly identify demo data.

Do not create insecure production default credentials.

==================================================
19. DEVELOPMENT PHASES
==================================================

Implement the application in the following order.

PHASE 1:
- Inspect workspace.
- Set up React frontend.
- Set up FastAPI backend.
- Configure PostgreSQL.
- Create database models and migrations.
- Build design system.
- Build registration and login.
- Implement role permissions.

PHASE 2:
- Project creation.
- Group membership.
- Task creation and assignment.
- Kanban project board.
- Task detail pages.
- Comments.
- Task dependencies.

PHASE 3:
- Project Memory Vault.
- Project timeline.
- Task Handover.
- Knowledge search.

PHASE 4:
- Smart Team Formation.
- Skills management.
- Workload analysis.

PHASE 5:
- Decision Conflict Detector.
- Decision history.
- Manager review.

PHASE 6:
- What-If Project Simulator.
- Scenario comparison.
- Impact analysis.

PHASE 7:
- Project Demo Generator.
- PDF and DOCX export.
- Report history.

PHASE 8:
- WebSockets.
- Persistent notifications.
- Live updates.
- Activity history.

PHASE 9:
- Full integration testing.
- Responsive UI testing.
- Security review.
- Bug fixing.
- Documentation.
- GitHub readiness.

==================================================
20. IMPORTANT ANTIGRAVITY EXECUTION RULES
==================================================

1. First inspect the existing workspace.
2. Do not overwrite existing files without checking.
3. Prepare an implementation plan.
4. Build the actual application, not only documentation.
5. Complete mandatory internship features before advanced innovations.
6. Connect all pages to real APIs.
7. Connect backend APIs to PostgreSQL.
8. Verify data persistence.
9. Use migrations.
10. Run tests after each phase.
11. Fix errors before moving forward.
12. Keep code modular and maintainable.
13. Do not introduce unnecessary microservices.
14. Do not introduce unnecessary complexity.
15. Do not hardcode credentials.
16. Do not claim unimplemented features are complete.
17. Use mock data only in explicitly identified development/demo environments.
18. If an external API is unavailable, provide a graceful fallback.
19. Do not ask the user to manually create files that you can safely create yourself.
20. Preserve all existing user work.

After each phase, provide:
- What was implemented.
- Files created or modified.
- Commands to run.
- Tests performed.
- Any remaining issues.

Continue systematically until all acceptance criteria are satisfied.

==================================================
21. FINAL ACCEPTANCE CRITERIA
==================================================

CORE INTERNSHIP REQUIREMENTS:
- Authentication works.
- Users can create group projects.
- Users can add project members.
- Users can assign tasks.
- Task cards work.
- Project boards work.
- Comments work.
- Backend manages users, projects, tasks and comments.
- Notifications work.
- WebSocket real-time updates work.

FIVE INNOVATIONS:
- Project Memory Vault works.
- One-click Task Handover works.
- What-If Simulator works.
- Smart Team Formation works.
- Decision Conflict Detector works.
- Project Demo Generator works.

QUALITY:
- Frontend and backend are integrated.
- PostgreSQL persistence works.
- Role-based permissions work.
- Responsive UI works.
- Important tests pass.
- No fake or dead buttons.
- Setup documentation is complete.
- GitHub repository is ready.

==================================================
22. FINAL PRODUCT EXPECTATION
==================================================

The finished application must feel like a real SaaS product.

It should combine:
- Project management.
- Team collaboration.
- Task communication.
- Knowledge preservation.
- Intelligent team suggestions.
- Decision tracking.
- Scenario simulation.
- Automated project reporting.

The five innovations must enhance the mandatory project management workflow rather than replace it.

Build TeamFlow AI as a stable, maintainable, visually polished and fully functional full-stack application.

START NOW:

First inspect the workspace, verify the development environment and create the Phase 1 implementation plan.

Then begin actual implementation. Do not stop after generating the plan.