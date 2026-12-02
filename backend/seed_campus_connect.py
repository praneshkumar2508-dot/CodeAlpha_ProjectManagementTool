import sys
import os
import json
from datetime import datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.database import SessionLocal, engine, Base
from app.models.models import (
    User, Workspace, WorkspaceMember, Project, ProjectMember, Task,
    TaskDependency, TaskComment, Notification, ActivityLog, UserSkill,
    KnowledgeRecord, TaskHandover, ProjectDecision, DecisionConflict,
    Simulation, GeneratedReport, ProjectRequirement, ExternalCandidate, TeamInvitation
)
from app.algorithms.scheduling import run_what_if_simulation
from app.algorithms.report_generator import generate_project_report

def seed_campus_connect_ai():
    print("🚀 Seeding Comprehensive Campus Connect AI Project...")
    db = SessionLocal()
    try:
        now = datetime.utcnow()
        start_date = now - timedelta(days=14)
        target_end_date = now + timedelta(days=45)

        # 1. Ensure all core users exist
        users_map = {}
        for u in db.query(User).all():
            users_map[u.email] = u

        user_pranesh = db.query(User).filter(User.id == 1).first()
        admin_user = users_map.get("admin@teamflow.ai")
        manager_user = users_map.get("manager@teamflow.ai")
        frontend_user = users_map.get("frontend@teamflow.ai")
        backend_user = users_map.get("backend@teamflow.ai")
        ai_user = users_map.get("ai_eng@teamflow.ai")

        if not admin_user or not manager_user:
            print("⚠️ Core admin or manager users missing. Run main seed first.")
            return

        # 2. Get or create Workspace: Campus Connect Innovation Hub
        cc_ws = db.query(Workspace).filter(Workspace.name == "Campus Connect Innovation Hub").first()
        if not cc_ws:
            cc_ws = Workspace(
                name="Campus Connect Innovation Hub",
                slug="campus-connect",
                description="Central collaborative workspace for AI-powered student services, smart campus tools, and cross-functional squads.",
                owner_id=admin_user.id,
                is_practice=False
            )
            db.add(cc_ws)
            db.flush()

        # Also get user 1's personal workspace
        user1_ws = db.query(Workspace).filter(Workspace.id == 1).first()

        target_workspaces = [cc_ws]
        if user1_ws and user1_ws.id != cc_ws.id:
            target_workspaces.append(user1_ws)

        # Ensure all key users are members of target workspaces
        for ws in target_workspaces:
            for u in [user_pranesh, admin_user, manager_user, frontend_user, backend_user, ai_user]:
                if u:
                    existing_wm = db.query(WorkspaceMember).filter(
                        WorkspaceMember.workspace_id == ws.id,
                        WorkspaceMember.user_id == u.id
                    ).first()
                    if not existing_wm:
                        db.add(WorkspaceMember(
                            workspace_id=ws.id,
                            user_id=u.id,
                            role="ADMIN" if (u.id == 1 or u.role == "ADMIN") else u.role
                        ))

        db.flush()

        # 3. Create or Update Campus Connect AI in each target workspace
        for ws in target_workspaces:
            print(f"📦 Configuring Campus Connect AI in workspace '{ws.name}' (ID: {ws.id})...")
            
            project = db.query(Project).filter(
                Project.workspace_id == ws.id,
                Project.key == "CCAI"
            ).first()

            if not project:
                project = Project(
                    workspace_id=ws.id,
                    name="Campus Connect AI",
                    key="CCAI",
                    description="Next-generation intelligent campus navigation, peer tutoring matching, and academic squad collaboration platform powered by automated scheduling algorithms and institutional knowledge preservation.",
                    status="ACTIVE",
                    priority="HIGH",
                    start_date=start_date,
                    target_end_date=target_end_date,
                    manager_id=manager_user.id,
                    created_by_id=user_pranesh.id if user_pranesh else admin_user.id,
                    is_practice=False
                )
                db.add(project)
                db.flush()
            else:
                project.name = "Campus Connect AI"
                project.status = "ACTIVE"
                project.priority = "HIGH"
                project.start_date = start_date
                project.target_end_date = target_end_date
                db.flush()

            # Ensure all key users are project members
            member_roles = [
                (user_pranesh, "PROJECT_MANAGER" if user_pranesh else None),
                (admin_user, "PROJECT_MANAGER"),
                (manager_user, "PROJECT_MANAGER"),
                (frontend_user, "CONTRIBUTOR"),
                (backend_user, "CONTRIBUTOR"),
                (ai_user, "CONTRIBUTOR"),
            ]
            for u, r in member_roles:
                if u and r:
                    existing_pm = db.query(ProjectMember).filter(
                        ProjectMember.project_id == project.id,
                        ProjectMember.user_id == u.id
                    ).first()
                    if not existing_pm:
                        db.add(ProjectMember(
                            project_id=project.id,
                            user_id=u.id,
                            project_role=r
                        ))

            db.flush()

            # 4. Rich Kanban Tasks across all 5 columns
            tasks_spec = [
                # COMPLETED
                {
                    "title": "Database Schema Design & Migration Setup",
                    "desc": "Define normalized PostgreSQL schema covering users, projects, tasks, memory vault, decisions, and simulations.",
                    "status": "COMPLETED",
                    "priority": "HIGH",
                    "assignee": backend_user,
                    "est": 8.0,
                    "act": 7.5,
                    "labels": '["database", "architecture", "sqlalchemy"]',
                    "order": 0,
                    "evidence": "Completed SQLAlchemy 2.0 declarative models and SQLite/PostgreSQL connection pool setup.",
                    "link": "https://github.com/codealpha/teamflow-ai/commit/db-schema-v1"
                },
                {
                    "title": "Tailwind Design System & High-Contrast Typography",
                    "desc": "Create Tailwind CSS color palette, technical font tokens, card components and Vercel-inspired light UI templates.",
                    "status": "COMPLETED",
                    "priority": "MEDIUM",
                    "assignee": frontend_user,
                    "est": 6.0,
                    "act": 5.5,
                    "labels": '["ui/ux", "frontend", "design-tokens"]',
                    "order": 1,
                    "evidence": "Tailwind configuration customized with brand colors and reusable component library integrated.",
                    "link": "https://github.com/codealpha/teamflow-ai/commit/design-tokens"
                },
                {
                    "title": "OAuth2 & Multi-Factor Campus SSO Integration",
                    "desc": "Integrate campus Shibboleth/SAML and Google OAuth providers with cryptographic JWT bearer tokens.",
                    "status": "COMPLETED",
                    "priority": "HIGH",
                    "assignee": backend_user,
                    "est": 12.0,
                    "act": 11.0,
                    "labels": '["security", "auth", "sso"]',
                    "order": 2,
                    "evidence": "PR #8 merged: tested against campus mock IdP; token refresh rotation verified.",
                    "link": "https://github.com/codealpha/teamflow-ai/pull/8"
                },

                # IN_REVIEW
                {
                    "title": "JWT Authentication & Role-Based Access Control",
                    "desc": "Implement password hashing with bcrypt, JWT token generation, route guard dependencies, and role checks (ADMIN, PM, MEMBER).",
                    "status": "IN_REVIEW",
                    "priority": "HIGH",
                    "assignee": backend_user,
                    "est": 10.0,
                    "act": 9.0,
                    "labels": '["security", "auth", "jwt"]',
                    "order": 0,
                    "evidence": "PR #4 submitted: auth endpoints tested with Pytest; token expiration and refresh flow verified.",
                    "link": "https://github.com/codealpha/teamflow-ai/pull/4"
                },
                {
                    "title": "Fine-Tuning Llama-3 on Course Syllabi & FAQ Embeddings",
                    "desc": "Supervised fine-tuning of Llama-3-8B on 500+ syllabus documents with LoRA adapters for automated student advising.",
                    "status": "IN_REVIEW",
                    "priority": "HIGH",
                    "assignee": ai_user,
                    "est": 18.0,
                    "act": 16.5,
                    "labels": '["ai", "nlp", "llama-3"]',
                    "order": 1,
                    "evidence": "Model evaluation report attached: 94.2% factual precision on 1,200 curriculum test prompts.",
                    "link": "https://huggingface.co/models/campus-connect-llama3-instruct"
                },

                # IN_PROGRESS
                {
                    "title": "FastAPI REST API & WebSocket Real-time Bus",
                    "desc": "Develop async REST routers for tasks, projects, comments, and room-based WebSocket broadcast manager.",
                    "status": "IN_PROGRESS",
                    "priority": "HIGH",
                    "assignee": backend_user,
                    "est": 16.0,
                    "act": 10.0,
                    "labels": '["backend", "websocket", "realtime"]',
                    "order": 0,
                    "evidence": "Core endpoints created; WebSocket connection manager supports personal user queues and project rooms.",
                    "link": "https://github.com/codealpha/teamflow-ai/tree/feature/websocket-layer"
                },
                {
                    "title": "Interactive Kanban Drag-and-Drop Optimization",
                    "desc": "Build visual Kanban board with drag-drop card movements, status transitions, priority badges, and backend persistence.",
                    "status": "IN_PROGRESS",
                    "priority": "MEDIUM",
                    "assignee": frontend_user,
                    "est": 12.0,
                    "act": 7.0,
                    "labels": '["frontend", "kanban", "drag-and-drop"]',
                    "order": 1,
                    "evidence": "Dragging across 5 columns working with immediate visual feedback and API synchronization.",
                    "link": "https://github.com/codealpha/teamflow-ai/tree/feature/kanban-board"
                },
                {
                    "title": "Peer Tutoring Collaborative Whiteboard Canvas",
                    "desc": "Develop interactive drawing canvas with real-time multi-cursor synchronization for mathematics and coding peer study sessions.",
                    "status": "IN_PROGRESS",
                    "priority": "URGENT",
                    "assignee": frontend_user,
                    "est": 20.0,
                    "act": 8.0,
                    "labels": '["collaboration", "canvas", "webrtc"]',
                    "order": 2,
                    "evidence": "Fabric.js canvas wrapper integrated with collaborative multi-cursor presence.",
                    "link": "https://github.com/codealpha/teamflow-ai/pull/12"
                },

                # TODO
                {
                    "title": "Develop Real-Time Recommendation Pipeline",
                    "desc": "Implement candidate matching algorithms based on skill overlap, proficiency weighting, and current workload capacity.",
                    "status": "TODO",
                    "priority": "HIGH",
                    "assignee": ai_user,
                    "est": 14.0,
                    "act": 0.0,
                    "labels": '["ai", "algorithm", "matching"]',
                    "order": 0,
                    "evidence": None,
                    "link": None
                },
                {
                    "title": "Mobile Responsive Polish & Accessibility (a11y)",
                    "desc": "Audit contrast ratios, keyboard navigation, and small screen layout drawers for full mobile usability.",
                    "status": "TODO",
                    "priority": "LOW",
                    "assignee": frontend_user,
                    "est": 8.0,
                    "act": 0.0,
                    "labels": '["frontend", "a11y", "mobile"]',
                    "order": 1,
                    "evidence": None,
                    "link": None
                },
                {
                    "title": "Institutional Analytics & Automated PDF/CSV Exporter",
                    "desc": "Develop C-level printable executive reports and tabular data exports covering project health, velocity, and burn rate.",
                    "status": "TODO",
                    "priority": "MEDIUM",
                    "assignee": user_pranesh or manager_user,
                    "est": 10.0,
                    "act": 0.0,
                    "labels": '["analytics", "reporting", "pdf"]',
                    "order": 2,
                    "evidence": None,
                    "link": None
                },
                {
                    "title": "Automated What-If Risk Simulation Engine",
                    "desc": "Implement Monte Carlo scheduling simulator to predict milestone slippage under team member turnover.",
                    "status": "TODO",
                    "priority": "HIGH",
                    "assignee": manager_user,
                    "est": 12.0,
                    "act": 0.0,
                    "labels": '["ai", "simulator", "risk"]',
                    "order": 3,
                    "evidence": None,
                    "link": None
                },

                # BLOCKED
                {
                    "title": "High-Throughput Vector DB Integration (Pinecone/Milvus)",
                    "desc": "Integrate embedding vector store for semantic similarity search across campus student queries and study squads.",
                    "status": "BLOCKED",
                    "priority": "HIGH",
                    "assignee": ai_user,
                    "est": 16.0,
                    "act": 2.0,
                    "labels": '["ai", "vector-db", "infrastructure"]',
                    "order": 0,
                    "evidence": "Blocked waiting for API credentials from Campus IT Cloud Infrastructure committee.",
                    "link": None
                },
                {
                    "title": "Automated Exam Proctoring Telemetry Pipeline",
                    "desc": "Continuous background monitoring of network latency and active session integrity during remote assessments.",
                    "status": "BLOCKED",
                    "priority": "MEDIUM",
                    "assignee": backend_user,
                    "est": 14.0,
                    "act": 1.0,
                    "labels": '["telemetry", "security", "webrtc"]',
                    "order": 1,
                    "evidence": "Awaiting legal signoff on student privacy data processing addendum (FERPA DPA).",
                    "link": None
                }
            ]

            created_tasks_dict = {}
            for t_data in tasks_spec:
                task = db.query(Task).filter(
                    Task.project_id == project.id,
                    Task.title == t_data["title"]
                ).first()

                if not task:
                    task = Task(
                        project_id=project.id,
                        title=t_data["title"],
                        description=t_data["desc"],
                        status=t_data["status"],
                        priority=t_data["priority"],
                        assignee_id=t_data["assignee"].id if t_data["assignee"] else None,
                        creator_id=manager_user.id,
                        due_date=now + timedelta(days=7),
                        estimated_hours=t_data["est"],
                        actual_hours=t_data["act"],
                        labels=t_data["labels"],
                        order_index=t_data["order"],
                        evidence_notes=t_data["evidence"],
                        evidence_link=t_data["link"]
                    )
                    db.add(task)
                    db.flush()
                else:
                    task.status = t_data["status"]
                    task.priority = t_data["priority"]
                    task.estimated_hours = t_data["est"]
                    task.actual_hours = t_data["act"]
                    task.labels = t_data["labels"]
                    task.evidence_notes = t_data["evidence"]
                    task.evidence_link = t_data["link"]
                    db.flush()

                created_tasks_dict[t_data["title"]] = task

            # 5. Task Dependencies
            def add_dep(t_title, dep_title):
                t = created_tasks_dict.get(t_title)
                dep = created_tasks_dict.get(dep_title)
                if t and dep:
                    existing = db.query(TaskDependency).filter(
                        TaskDependency.task_id == t.id,
                        TaskDependency.depends_on_task_id == dep.id
                    ).first()
                    if not existing:
                        db.add(TaskDependency(
                            task_id=t.id,
                            depends_on_task_id=dep.id,
                            dependency_type="FINISH_TO_START"
                        ))

            add_dep("JWT Authentication & Role-Based Access Control", "Database Schema Design & Migration Setup")
            add_dep("FastAPI REST API & WebSocket Real-time Bus", "JWT Authentication & Role-Based Access Control")
            add_dep("Interactive Kanban Drag-and-Drop Optimization", "Tailwind Design System & High-Contrast Typography")
            add_dep("High-Throughput Vector DB Integration (Pinecone/Milvus)", "Develop Real-Time Recommendation Pipeline")
            add_dep("Peer Tutoring Collaborative Whiteboard Canvas", "FastAPI REST API & WebSocket Real-time Bus")

            # 6. Task Comments
            kanban_task = created_tasks_dict.get("Interactive Kanban Drag-and-Drop Optimization")
            if kanban_task:
                existing_c = db.query(TaskComment).filter(TaskComment.task_id == kanban_task.id).first()
                if not existing_c:
                    db.add(TaskComment(
                        task_id=kanban_task.id,
                        user_id=frontend_user.id,
                        content="Initial board scaffolding complete with 5 status columns. Working on optimistic UI update during drag-drop."
                    ))
                    db.add(TaskComment(
                        task_id=kanban_task.id,
                        user_id=manager_user.id,
                        content="Great progress David. Please ensure the backend /move API endpoint is triggered to persist column order."
                    ))

            # 7. Seed ProjectRequirement for Hybrid AI Team Formation
            req = db.query(ProjectRequirement).filter(ProjectRequirement.project_id == project.id).first()
            if not req:
                req = ProjectRequirement(
                    project_id=project.id,
                    required_skills=json.dumps([
                        {"name": "React", "proficiency": 4, "category": "Frontend"},
                        {"name": "FastAPI", "proficiency": 5, "category": "Backend"},
                        {"name": "PyTorch", "proficiency": 4, "category": "AI/ML"},
                        {"name": "PostgreSQL", "proficiency": 4, "category": "Database"},
                        {"name": "Docker", "proficiency": 4, "category": "DevOps"},
                        {"name": "TypeScript", "proficiency": 4, "category": "Frontend"},
                    ]),
                    preferred_experience_level="SENIOR",
                    required_team_size=5,
                    project_duration_weeks=12,
                    required_roles=json.dumps(["AI Systems Architect", "Full Stack Engineer", "MLOps Specialist", "UX Designer", "Database Architect"]),
                    weekly_time_commitment=35,
                    weights=json.dumps({"technical_skills": 0.35, "experience": 0.20, "availability": 0.20, "previous_projects": 0.15, "collaboration": 0.10})
                )
                db.add(req)
                db.flush()

            # 8. Seed External Candidates attached to workspace
            external_candidates_data = [
                {
                    "full_name": "Dr. Elena Rostova",
                    "email": "elena.rostova@stanford.alumni.edu",
                    "headline": "Staff AI Researcher & Transformer Optimization Specialist | ex-Stanford AI Lab",
                    "source": "GITHUB",
                    "github_username": "elena-rostova",
                    "linkedin_url": "https://linkedin.com/in/elena-rostova-ai",
                    "skills": json.dumps([
                        {"skill_name": "PyTorch", "proficiency": 5, "years_experience": 6.0},
                        {"skill_name": "FastAPI", "proficiency": 4, "years_experience": 4.0},
                        {"skill_name": "Python", "proficiency": 5, "years_experience": 7.0},
                        {"skill_name": "Docker", "proficiency": 4, "years_experience": 3.0}
                    ]),
                    "years_experience": 6.5,
                    "education": "Ph.D. in Computer Science (NLP & Deep Learning), Stanford University",
                    "previous_projects": "Led development of open-source fine-tuning pipeline for academic multilingual transformers (3.5k GitHub stars).",
                    "availability_hours_per_week": 25,
                    "preferred_roles": "AI Systems Architect, ML Lead",
                    "collaboration_preferences": "Remote, Async, Agile sprints",
                    "notes": "Verified contributor with deep experience in campus student recommendation models.",
                    "consent_given": True
                },
                {
                    "full_name": "Marcus Vance",
                    "email": "marcus.vance@cloudnative.io",
                    "headline": "Principal Cloud Infrastructure & Kubernetes Architect | AWS Certified Solutions Architect",
                    "source": "LINKEDIN",
                    "github_username": "marcus-vance-cloud",
                    "linkedin_url": "https://linkedin.com/in/marcus-vance-cloud",
                    "skills": json.dumps([
                        {"skill_name": "Docker", "proficiency": 5, "years_experience": 7.0},
                        {"skill_name": "PostgreSQL", "proficiency": 5, "years_experience": 6.0},
                        {"skill_name": "FastAPI", "proficiency": 4, "years_experience": 3.0},
                        {"skill_name": "Python", "proficiency": 4, "years_experience": 5.0}
                    ]),
                    "years_experience": 7.0,
                    "education": "B.S. in Computer Engineering, Georgia Tech",
                    "previous_projects": "Architected multi-tenant Kubernetes clusters processing 40M daily requests with 99.99% uptime.",
                    "availability_hours_per_week": 30,
                    "preferred_roles": "DevOps Specialist, MLOps Engineer",
                    "collaboration_preferences": "Hybrid, Scrum sprints",
                    "notes": "Extensive experience deploying GPU inference clusters and automated blue/green pipelines.",
                    "consent_given": True
                },
                {
                    "full_name": "Priya Patel",
                    "email": "priya.patel@designsystem.tech",
                    "headline": "Staff Frontend Architect & Design Systems Lead | Open Source Contributor",
                    "source": "RESUME",
                    "github_username": "priyapatel-dev",
                    "linkedin_url": "https://linkedin.com/in/priyapatel-ui",
                    "skills": json.dumps([
                        {"skill_name": "React", "proficiency": 5, "years_experience": 6.0},
                        {"skill_name": "TypeScript", "proficiency": 5, "years_experience": 5.0},
                        {"skill_name": "Tailwind CSS", "proficiency": 5, "years_experience": 4.0},
                        {"skill_name": "UI/UX Design", "proficiency": 4, "years_experience": 5.0}
                    ]),
                    "years_experience": 5.5,
                    "education": "M.S. in Human-Computer Interaction, Carnegie Mellon University",
                    "previous_projects": "Core contributor to accessible enterprise design system used by 500+ frontend engineers.",
                    "availability_hours_per_week": 20,
                    "preferred_roles": "Frontend Lead, UX Designer",
                    "collaboration_preferences": "Remote, High-autonomy",
                    "notes": "Expertise in high-contrast technical UI and micro-interactions for learning dashboards.",
                    "consent_given": True
                }
            ]

            external_cand_objs = []
            for c_data in external_candidates_data:
                cand = db.query(ExternalCandidate).filter(
                    ExternalCandidate.workspace_id == ws.id,
                    ExternalCandidate.email == c_data["email"]
                ).first()
                if not cand:
                    cand = ExternalCandidate(
                        workspace_id=ws.id,
                        full_name=c_data["full_name"],
                        email=c_data["email"],
                        headline=c_data["headline"],
                        source=c_data["source"],
                        github_username=c_data["github_username"],
                        linkedin_url=c_data["linkedin_url"],
                        skills=c_data["skills"],
                        years_experience=c_data["years_experience"],
                        education=c_data["education"],
                        previous_projects=c_data["previous_projects"],
                        availability_hours_per_week=c_data["availability_hours_per_week"],
                        preferred_roles=c_data["preferred_roles"],
                        collaboration_preferences=c_data["collaboration_preferences"],
                        notes=c_data["notes"],
                        consent_given=c_data["consent_given"]
                    )
                    db.add(cand)
                    db.flush()
                external_cand_objs.append(cand)

            # 9. Seed Team Invitations
            if external_cand_objs:
                inv_data = [
                    (external_cand_objs[0], "AI Systems Architect", "ACCEPTED"),
                    (external_cand_objs[1], "MLOps Engineer", "PENDING"),
                    (external_cand_objs[2], "Frontend Lead", "PENDING")
                ]
                for cand_obj, role_off, st in inv_data:
                    existing_inv = db.query(TeamInvitation).filter(
                        TeamInvitation.project_id == project.id,
                        TeamInvitation.candidate_email == cand_obj.email
                    ).first()
                    if not existing_inv:
                        import uuid
                        db.add(TeamInvitation(
                            project_id=project.id,
                            invitation_type="EXTERNAL",
                            external_candidate_id=cand_obj.id,
                            candidate_email=cand_obj.email,
                            candidate_name=cand_obj.full_name,
                            role_offered=role_off,
                            status=st,
                            invitation_token=str(uuid.uuid4()),
                            sent_by_id=manager_user.id,
                            notes=f"Candidate evaluated via 5-factor hybrid algorithm. High match compatibility for {role_off}."
                        ))

            # 10. Task Handover
            handover_task = created_tasks_dict.get("FastAPI REST API & WebSocket Real-time Bus")
            if handover_task and backend_user and user_pranesh:
                existing_ho = db.query(TaskHandover).filter(TaskHandover.task_id == handover_task.id).first()
                if not existing_ho:
                    db.add(TaskHandover(
                        task_id=handover_task.id,
                        from_user_id=backend_user.id,
                        to_user_id=user_pranesh.id,
                        status="ACCEPTED",
                        handover_summary="Transferring ownership of the asynchronous WebSocket connection manager and pub/sub room broadcaster. Core endpoints and reconnection heartbeat listeners are fully operational. Next milestone is implementing Redis pub/sub backplane for horizontal multi-instance scaling.",
                        blockers_and_notes="Ensure JWT bearer claims are verified during WebSocket handshake before joining project room."
                    ))

            # 11. Project Memory Vault Entries
            records = [
                {
                    "title": "Architecture: Decoupled Python FastAPI & React SPA",
                    "cat": "ARCHITECTURE_NOTE",
                    "content": "Selected FastAPI for its native async performance, automatic OpenAPI documentation, and Python-native data science capabilities. Connected to React + TypeScript frontend via type-safe REST APIs and WebSockets.",
                    "tags": json.dumps(["architecture", "fastapi", "react"]),
                    "task": created_tasks_dict.get("Database Schema Design & Migration Setup")
                },
                {
                    "title": "Problem & Solution: WebSocket Reconnection Backoff",
                    "cat": "PROBLEM_SOLUTION",
                    "content": "Encountered brief disconnection loops when backend restarted. Solution: Implemented exponential backoff with jitter on the frontend socket listener (1s, 2s, 4s, max 10s) and preserved notification delivery in PostgreSQL.",
                    "tags": json.dumps(["websocket", "reliability", "frontend"]),
                    "task": created_tasks_dict.get("FastAPI REST API & WebSocket Real-time Bus")
                },
                {
                    "title": "Technical Decision: Hybrid Database Strategy",
                    "cat": "TECHNICAL_DECISION",
                    "content": "Utilized SQLAlchemy ORM configured to seamlessly run against SQLite for immediate local developer onboarding and PostgreSQL for production concurrency without changing model code.",
                    "tags": json.dumps(["database", "postgresql", "sqlite"]),
                    "task": None
                },
                {
                    "title": "Institutional Compliance: Student Privacy & Data Anonymization (FERPA)",
                    "cat": "DISCUSSION_SUMMARY",
                    "content": "Campus IT security review concluded with mandatory student PII hashing before passing study logs to external vector indexers. Anonymized hash keys expire every academic semester.",
                    "tags": json.dumps(["compliance", "ferpa", "security"]),
                    "task": None
                },
                {
                    "title": "Milestone: Phase 1 Study Squad Matching MVP Released",
                    "cat": "MILESTONE",
                    "content": "Successfully completed alpha validation of the 5-factor hybrid matching engine across 250 test students with an average squad satisfaction score of 4.8/5.",
                    "tags": json.dumps(["milestone", "mvp", "release"]),
                    "task": None
                }
            ]
            for r in records:
                existing_kr = db.query(KnowledgeRecord).filter(
                    KnowledgeRecord.project_id == project.id,
                    KnowledgeRecord.title == r["title"]
                ).first()
                if not existing_kr:
                    db.add(KnowledgeRecord(
                        project_id=project.id,
                        author_id=admin_user.id,
                        title=r["title"],
                        category=r["cat"],
                        content=r["content"],
                        tags=r["tags"],
                        task_id=r["task"].id if r["task"] else None
                    ))

            # 12. Decision Center & Conflict Detector
            d_fastapi = db.query(ProjectDecision).filter(
                ProjectDecision.project_id == project.id,
                ProjectDecision.title == "Adopt Python FastAPI for Backend Service Layer"
            ).first()
            if not d_fastapi:
                d_fastapi = ProjectDecision(
                    project_id=project.id,
                    author_id=backend_user.id,
                    title="Adopt Python FastAPI for Backend Service Layer",
                    description="Use Python 3 with FastAPI for high-performance async REST endpoints, Pydantic validation, and seamless integration with ML models.",
                    category="BACKEND",
                    status="ACCEPTED",
                    impact_area="Backend Architecture",
                    rationale="Excellent developer velocity, native OpenAPI spec generation, and unified Python ecosystem for AI algorithms.",
                    reviewed_by_id=admin_user.id,
                    reviewed_at=now - timedelta(days=5)
                )
                db.add(d_fastapi)
                db.flush()

            d_node = db.query(ProjectDecision).filter(
                ProjectDecision.project_id == project.id,
                ProjectDecision.title == "Adopt Node.js Express for Primary Backend API"
            ).first()
            if not d_node:
                d_node = ProjectDecision(
                    project_id=project.id,
                    author_id=frontend_user.id,
                    title="Adopt Node.js Express for Primary Backend API",
                    description="Proposed migrating backend endpoints to Node.js Express to unify JavaScript/TypeScript tooling across stack.",
                    category="BACKEND",
                    status="PROPOSED",
                    impact_area="Backend Architecture",
                    rationale="Shared TypeScript interfaces between client and server.",
                )
                db.add(d_node)
                db.flush()

            d_sql = db.query(ProjectDecision).filter(
                ProjectDecision.project_id == project.id,
                ProjectDecision.title == "Standardize on Normalized Relational Models"
            ).first()
            if not d_sql:
                d_sql = ProjectDecision(
                    project_id=project.id,
                    author_id=admin_user.id,
                    title="Standardize on Normalized Relational Models",
                    description="Use PostgreSQL relational tables with explicit foreign keys and cascade rules rather than loose JSON documents.",
                    category="DATABASE",
                    status="ACCEPTED",
                    impact_area="Data Persistence",
                    rationale="Strict data integrity required for tasks, dependencies, and audit trails.",
                    reviewed_by_id=admin_user.id,
                    reviewed_at=now - timedelta(days=8)
                )
                db.add(d_sql)
                db.flush()

            # Architectural Conflict between FastAPI and Node.js
            conf = db.query(DecisionConflict).filter(
                DecisionConflict.project_id == project.id,
                DecisionConflict.decision_a_id == d_fastapi.id,
                DecisionConflict.decision_b_id == d_node.id
            ).first()
            if not conf:
                db.add(DecisionConflict(
                    project_id=project.id,
                    decision_a_id=d_fastapi.id,
                    decision_b_id=d_node.id,
                    conflict_reason="Architectural Incompatibility: Conflicting backend runtime / framework selection (Python FastAPI vs Node.js). Decision #1 and Decision #2 propose mutually exclusive primary web runtimes.",
                    severity="HIGH",
                    status="DETECTED"
                ))

            # 13. What-If Project Simulation
            sim = db.query(Simulation).filter(
                Simulation.project_id == project.id,
                Simulation.name == "Scenario A: Recommendation Pipeline +24h Scope Delay"
            ).first()
            if not sim and created_tasks_dict.get("Develop Real-Time Recommendation Pipeline"):
                tasks_data = [
                    {"id": t.id, "title": t.title, "estimated_hours": t.estimated_hours, "status": t.status, "assignee_id": t.assignee_id}
                    for t in db.query(Task).filter(Task.project_id == project.id).all()
                ]
                deps_data = [
                    {"task_id": d.task_id, "depends_on_task_id": d.depends_on_task_id, "dependency_type": d.dependency_type}
                    for d in db.query(TaskDependency).filter(TaskDependency.task_id.in_([t["id"] for t in tasks_data])).all()
                ]
                sim_params = {"task_id": created_tasks_dict["Develop Real-Time Recommendation Pipeline"].id, "additional_hours": 24.0}
                sim_res = run_what_if_simulation(
                    original_tasks=tasks_data,
                    original_dependencies=deps_data,
                    project_start_date=start_date,
                    project_target_end_date=target_end_date,
                    scenario_type="TASK_DELAY",
                    parameters=sim_params
                )
                db.add(Simulation(
                    project_id=project.id,
                    created_by_id=manager_user.id,
                    name="Scenario A: Recommendation Pipeline +24h Scope Delay",
                    scenario_type="TASK_DELAY",
                    parameters=json.dumps(sim_params),
                    baseline_metrics=json.dumps({
                        "duration_days": sim_res["baseline_duration_days"],
                        "end_date": sim_res["baseline_end_date"],
                        "critical_path": sim_res["critical_path_baseline"]
                    }),
                    simulated_metrics=json.dumps({
                        "duration_days": sim_res["simulated_duration_days"],
                        "end_date": sim_res["simulated_end_date"],
                        "delta_days": sim_res["delta_days"],
                        "deadline_risk": sim_res["deadline_risk"],
                        "critical_path": sim_res["critical_path_simulated"]
                    }),
                    affected_tasks=json.dumps(sim_res["affected_task_ids"]),
                    assumptions=sim_res["assumptions"],
                    is_applied=False
                ))

            # 14. Pre-Generate Saved Reports for Campus Connect AI
            project_dict = {
                "name": project.name,
                "key": project.key,
                "description": project.description,
                "status": project.status,
                "start_date": project.start_date,
                "target_end_date": project.target_end_date,
                "manager": {"full_name": manager_user.full_name} if manager_user else None,
            }
            tasks_list = [
                {
                    "id": t.id,
                    "title": t.title,
                    "status": t.status,
                    "priority": t.priority,
                    "estimated_hours": t.estimated_hours,
                    "assignee_id": t.assignee_id,
                    "created_at": t.created_at,
                    "due_date": t.due_date,
                    "assignee": {"full_name": t.assignee.full_name} if t.assignee else None,
                }
                for t in db.query(Task).filter(Task.project_id == project.id).all()
            ]
            members_list = [
                {
                    "user_id": m.user_id,
                    "project_role": m.project_role,
                    "user": {"full_name": m.user.full_name} if m.user else None
                }
                for m in db.query(ProjectMember).filter(ProjectMember.project_id == project.id).all()
            ]
            decisions_list = [
                {"title": d.title, "description": d.description, "category": d.category, "status": d.status}
                for d in db.query(ProjectDecision).filter(ProjectDecision.project_id == project.id).all()
            ]
            krs_list = [
                {"title": k.title, "category": k.category, "content": k.content}
                for k in db.query(KnowledgeRecord).filter(KnowledgeRecord.project_id == project.id).all()
            ]
            req_dict = {
                "required_skills": req.required_skills if req else "[]",
                "target_team_size": req.required_team_size if req else 5,
                "experience_level": req.preferred_experience_level if req else "SENIOR",
            }

            report_types = ["PROJECT_PERFORMANCE", "TASK_COMPLETION", "TEAM_WORKLOAD", "TEAM_FORMATION"]
            for r_type in report_types:
                existing_rep = db.query(GeneratedReport).filter(
                    GeneratedReport.project_id == project.id,
                    GeneratedReport.report_type == r_type
                ).first()
                if not existing_rep:
                    rep_payload = generate_project_report(
                        project=project_dict,
                        report_type=r_type,
                        tasks=tasks_list,
                        members=members_list,
                        decisions=decisions_list,
                        knowledge_records=krs_list,
                        requirements=req_dict
                    )
                    db.add(GeneratedReport(
                        project_id=project.id,
                        author_id=user_pranesh.id if user_pranesh else admin_user.id,
                        title=f"Campus Connect AI — {r_type.replace('_', ' ').title()} Report",
                        report_type=r_type,
                        content_markdown=rep_payload["content_markdown"],
                        metrics_snapshot=json.dumps(rep_payload["metrics_snapshot"]),
                        export_formats="pdf,csv,markdown,html"
                    ))

            # 15. Activity Logs & Notifications
            db.add(ActivityLog(
                project_id=project.id,
                user_id=manager_user.id,
                action="evaluated_squad",
                entity_type="team",
                entity_id=project.id,
                details=f"Evaluated 5-factor hybrid candidate compatibility for Campus Connect AI"
            ))
            db.add(Notification(
                user_id=user_pranesh.id if user_pranesh else admin_user.id,
                project_id=project.id,
                title="Campus Connect AI Synchronized",
                message="Campus Connect AI is active with live Kanban tasks, Decision conflicts, Memory records, and Hybrid AI Team Formation.",
                type="PROJECT_UPDATE",
                is_read=False,
                link_url=f"/projects/{project.id}"
            ))

        db.commit()
        print("✅ Campus Connect AI successfully configured across all modules with full enterprise visuals!")

    except Exception as e:
        db.rollback()
        print(f"❌ Error during seed: {e}")
        import traceback
        traceback.print_exc()
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    seed_campus_connect_ai()
