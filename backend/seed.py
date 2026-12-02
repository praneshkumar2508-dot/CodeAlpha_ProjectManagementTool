import sys
import os
import json
from datetime import datetime, timedelta

# Ensure backend root is in python path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.database import SessionLocal, engine, Base
from app.models.models import (
    User, Workspace, WorkspaceMember, Project, ProjectMember, Task,
    TaskDependency, TaskComment, Notification, ActivityLog, UserSkill,
    KnowledgeRecord, TaskHandover, ProjectDecision, DecisionConflict, Simulation, GeneratedReport
)
from app.security.passwords import get_password_hash
from app.algorithms.scheduling import run_what_if_simulation
from app.algorithms.conflict_detector import analyze_decision_conflicts

def seed_database():
    print("🌱 Initializing database schema...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # Check if already seeded
        if db.query(User).filter(User.email == "admin@teamflow.ai").first():
            print("Database already contains seed data. Skipping re-seed.")
            return

        print("Creating users...")
        users_data = [
            {
                "email": "admin@teamflow.ai",
                "username": "alexrivera",
                "full_name": "Alex Rivera",
                "role": "ADMIN",
                "department": "Engineering Leadership",
                "bio": "Lead Architect & Workspace Admin. Passionate about scalable systems and agile product delivery.",
                "avatar_url": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
            },
            {
                "email": "manager@teamflow.ai",
                "username": "sarahchen",
                "full_name": "Sarah Chen",
                "role": "PROJECT_MANAGER",
                "department": "Product Management",
                "bio": "Senior Technical Project Manager focusing on campus innovations and cross-functional teams.",
                "avatar_url": "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80",
            },
            {
                "email": "frontend@teamflow.ai",
                "username": "davidkim",
                "full_name": "David Kim",
                "role": "TEAM_MEMBER",
                "department": "Frontend Engineering",
                "bio": "Frontend specialist focused on React, TypeScript, responsive UX, and design systems.",
                "avatar_url": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
            },
            {
                "email": "backend@teamflow.ai",
                "username": "mayapatel",
                "full_name": "Maya Patel",
                "role": "TEAM_MEMBER",
                "department": "Backend & Cloud",
                "bio": "Backend developer passionate about Python, FastAPI, high-performance APIs and PostgreSQL.",
                "avatar_url": "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80",
            },
            {
                "email": "ai_eng@teamflow.ai",
                "username": "leotorres",
                "full_name": "Leo Torres",
                "role": "TEAM_MEMBER",
                "department": "Machine Learning",
                "bio": "AI Researcher building semantic search, recommendation algorithms, and ML pipelines.",
                "avatar_url": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
            },
        ]

        created_users = {}
        for u in users_data:
            user = User(
                email=u["email"],
                username=u["username"],
                full_name=u["full_name"],
                hashed_password=get_password_hash("password123"),
                role=u["role"],
                department=u["department"],
                bio=u["bio"],
                avatar_url=u["avatar_url"],
                has_seen_onboarding=True,
                is_active=True,
            )
            db.add(user)
            db.flush()
            created_users[u["email"]] = user

        print("Configuring user skills for Smart Team Formation...")
        skills_matrix = {
            "admin@teamflow.ai": [
                {"name": "System Architecture", "prof": 5, "years": 8.0, "workload": 35, "avail": 25, "role": "Solutions Architect"},
                {"name": "Python", "prof": 4, "years": 6.0, "workload": 35, "avail": 25, "role": "Lead Engineer"},
                {"name": "PostgreSQL", "prof": 4, "years": 5.0, "workload": 35, "avail": 25, "role": "Database Architect"},
            ],
            "manager@teamflow.ai": [
                {"name": "Agile Project Management", "prof": 5, "years": 6.0, "workload": 45, "avail": 30, "role": "Project Manager"},
                {"name": "Scrum", "prof": 5, "years": 5.0, "workload": 45, "avail": 30, "role": "Scrum Master"},
                {"name": "Risk Analysis", "prof": 4, "years": 4.0, "workload": 45, "avail": 30, "role": "Product Lead"},
            ],
            "frontend@teamflow.ai": [
                {"name": "React", "prof": 5, "years": 4.0, "workload": 50, "avail": 30, "role": "Frontend Lead"},
                {"name": "TypeScript", "prof": 5, "years": 3.5, "workload": 50, "avail": 30, "role": "Frontend Engineer"},
                {"name": "Tailwind CSS", "prof": 5, "years": 3.0, "workload": 50, "avail": 30, "role": "UI Developer"},
                {"name": "UI/UX Design", "prof": 4, "years": 2.5, "workload": 50, "avail": 30, "role": "UI Designer"},
            ],
            "backend@teamflow.ai": [
                {"name": "Python", "prof": 5, "years": 4.5, "workload": 55, "avail": 25, "role": "Backend Lead"},
                {"name": "FastAPI", "prof": 5, "years": 3.0, "workload": 55, "avail": 25, "role": "API Engineer"},
                {"name": "PostgreSQL", "prof": 4, "years": 3.5, "workload": 55, "avail": 25, "role": "Backend Engineer"},
                {"name": "Docker", "prof": 4, "years": 2.5, "workload": 55, "avail": 25, "role": "DevOps Engineer"},
            ],
            "ai_eng@teamflow.ai": [
                {"name": "Machine Learning", "prof": 5, "years": 4.0, "workload": 40, "avail": 35, "role": "ML Engineer"},
                {"name": "Python", "prof": 5, "years": 4.0, "workload": 40, "avail": 35, "role": "AI Developer"},
                {"name": "PyTorch", "prof": 4, "years": 3.0, "workload": 40, "avail": 35, "role": "Model Researcher"},
                {"name": "FastAPI", "prof": 3, "years": 1.5, "workload": 40, "avail": 35, "role": "MLOps Engineer"},
            ],
        }

        for email, s_list in skills_matrix.items():
            user = created_users[email]
            for s in s_list:
                db.add(UserSkill(
                    user_id=user.id,
                    skill_name=s["name"],
                    proficiency=s["prof"],
                    years_experience=s["years"],
                    current_workload=s["workload"],
                    availability_hours_per_week=s["avail"],
                    preferred_roles=s["role"]
                ))

        print("Creating workspace...")
        workspace = Workspace(
            name="Campus Connect Innovation Hub",
            slug="campus-connect",
            description="Central collaborative workspace for AI-powered student services, smart campus tools, and cross-functional teams.",
            owner_id=created_users["admin@teamflow.ai"].id
        )
        db.add(workspace)
        db.flush()

        for user in created_users.values():
            db.add(WorkspaceMember(
                workspace_id=workspace.id,
                user_id=user.id,
                role=user.role
            ))

        print("Creating Campus Connect AI project...")
        start_date = datetime.utcnow() - timedelta(days=14)
        target_end_date = datetime.utcnow() + timedelta(days=30)

        project = Project(
            workspace_id=workspace.id,
            name="Campus Connect AI",
            key="CCAI",
            description="An intelligent collaborative campus navigation, peer tutoring matching, and academic collaboration platform powered by automated scheduling algorithms and knowledge preservation.",
            status="ACTIVE",
            priority="HIGH",
            start_date=start_date,
            target_end_date=target_end_date,
            manager_id=created_users["manager@teamflow.ai"].id,
            created_by_id=created_users["admin@teamflow.ai"].id
        )
        db.add(project)
        db.flush()

        # Add project members
        roles = {
            "admin@teamflow.ai": "MANAGER",
            "manager@teamflow.ai": "MANAGER",
            "frontend@teamflow.ai": "CONTRIBUTOR",
            "backend@teamflow.ai": "CONTRIBUTOR",
            "ai_eng@teamflow.ai": "CONTRIBUTOR",
        }
        for email, r in roles.items():
            db.add(ProjectMember(
                project_id=project.id,
                user_id=created_users[email].id,
                project_role=r
            ))

        print("Creating tasks across Kanban columns...")
        tasks_spec = [
            # COMPLETED
            {
                "title": "Database Schema Design & Migration Setup",
                "desc": "Define normalized PostgreSQL schema covering users, projects, tasks, memory vault, decisions, and simulations.",
                "status": "COMPLETED",
                "priority": "HIGH",
                "assignee": "backend@teamflow.ai",
                "est": 8.0,
                "act": 7.5,
                "labels": '["database", "architecture", "backend"]',
                "order": 0,
                "evidence": "Completed SQLAlchemy 2.0 declarative models and SQLite/PostgreSQL connection pool setup.",
                "link": "https://github.com/codealpha/teamflow-ai/commit/db-schema-v1"
            },
            {
                "title": "UI Design System & Color Tokens",
                "desc": "Create Tailwind CSS color palette (Navy, Indigo, Violet, Surface), typography hierarchy, card components and layout templates.",
                "status": "COMPLETED",
                "priority": "MEDIUM",
                "assignee": "frontend@teamflow.ai",
                "est": 6.0,
                "act": 5.5,
                "labels": '["ui/ux", "frontend", "design-tokens"]',
                "order": 1,
                "evidence": "Tailwind configuration customized with brand colors and reusable component library integrated.",
                "link": "https://github.com/codealpha/teamflow-ai/commit/design-tokens"
            },
            # IN_REVIEW
            {
                "title": "JWT Authentication & Role-Based Access Control",
                "desc": "Implement password hashing with bcrypt, JWT token generation, route guard dependencies, and role checks (ADMIN, PM, MEMBER).",
                "status": "IN_REVIEW",
                "priority": "HIGH",
                "assignee": "backend@teamflow.ai",
                "est": 10.0,
                "act": 9.0,
                "labels": '["security", "auth", "jwt"]',
                "order": 0,
                "evidence": "PR #4 submitted: auth endpoints tested with Pytest; token expiration and refresh flow verified.",
                "link": "https://github.com/codealpha/teamflow-ai/pull/4"
            },
            # IN_PROGRESS
            {
                "title": "FastAPI REST API & WebSocket Infrastructure",
                "desc": "Develop async REST routers for tasks, projects, comments, and room-based WebSocket broadcast manager.",
                "status": "IN_PROGRESS",
                "priority": "HIGH",
                "assignee": "backend@teamflow.ai",
                "est": 16.0,
                "act": 10.0,
                "labels": '["backend", "websocket", "realtime"]',
                "order": 0,
                "evidence": "Core endpoints created; WebSocket connection manager supports personal user queues and project broadcast rooms.",
                "link": "https://github.com/codealpha/teamflow-ai/tree/feature/websocket-layer"
            },
            {
                "title": "Kanban Drag-and-Drop Implementation",
                "desc": "Build visual Kanban board with drag-drop card movements, status transitions, priority badges, and backend persistence.",
                "status": "IN_PROGRESS",
                "priority": "MEDIUM",
                "assignee": "frontend@teamflow.ai",
                "est": 12.0,
                "act": 7.0,
                "labels": '["frontend", "kanban", "drag-and-drop"]',
                "order": 1,
                "evidence": "Dragging across 5 columns working with immediate visual feedback and API synchronization.",
                "link": "https://github.com/codealpha/teamflow-ai/tree/feature/kanban-board"
            },
            # TODO
            {
                "title": "Develop Real-Time Recommendation Pipeline",
                "desc": "Implement candidate matching algorithms based on skill overlap, proficiency weighting, and current workload capacity.",
                "status": "TODO",
                "priority": "HIGH",
                "assignee": "ai_eng@teamflow.ai",
                "est": 14.0,
                "act": 0.0,
                "labels": '["ai", "algorithm", "team-formation"]',
                "order": 0,
                "evidence": None,
                "link": None
            },
            {
                "title": "Mobile Responsive Polish & Accessibility",
                "desc": "Audit contrast ratios, keyboard navigation, and small screen layout drawers for full mobile usability.",
                "status": "TODO",
                "priority": "LOW",
                "assignee": "frontend@teamflow.ai",
                "est": 8.0,
                "act": 0.0,
                "labels": '["frontend", "a11y", "mobile"]',
                "order": 1,
                "evidence": None,
                "link": None
            },
            # BLOCKED
            {
                "title": "High-Throughput Vector DB Integration",
                "desc": "Integrate embedding vector store for semantic similarity search across campus student queries.",
                "status": "BLOCKED",
                "priority": "HIGH",
                "assignee": "ai_eng@teamflow.ai",
                "est": 16.0,
                "act": 2.0,
                "labels": '["ai", "vector-db", "infrastructure"]',
                "order": 0,
                "evidence": "Blocked waiting for the completion of the Real-Time Recommendation Pipeline and Cloud API credentials.",
                "link": None
            },
        ]

        created_tasks = {}
        for t in tasks_spec:
            task = Task(
                project_id=project.id,
                title=t["title"],
                description=t["desc"],
                status=t["status"],
                priority=t["priority"],
                assignee_id=created_users[t["assignee"]].id if t["assignee"] else None,
                creator_id=created_users["manager@teamflow.ai"].id,
                due_date=datetime.utcnow() + timedelta(days=7),
                estimated_hours=t["est"],
                actual_hours=t["act"],
                labels=t["labels"],
                order_index=t["order"],
                evidence_notes=t["evidence"],
                evidence_link=t["link"]
            )
            db.add(task)
            db.flush()
            created_tasks[t["title"]] = task

        print("Setting up task dependencies...")
        # 1. JWT Auth depends on Database Schema
        db.add(TaskDependency(
            task_id=created_tasks["JWT Authentication & Role-Based Access Control"].id,
            depends_on_task_id=created_tasks["Database Schema Design & Migration Setup"].id,
            dependency_type="FINISH_TO_START"
        ))
        # 2. FastAPI REST API depends on JWT Auth
        db.add(TaskDependency(
            task_id=created_tasks["FastAPI REST API & WebSocket Infrastructure"].id,
            depends_on_task_id=created_tasks["JWT Authentication & Role-Based Access Control"].id,
            dependency_type="FINISH_TO_START"
        ))
        # 3. Kanban Board depends on UI Design System
        db.add(TaskDependency(
            task_id=created_tasks["Kanban Drag-and-Drop Implementation"].id,
            depends_on_task_id=created_tasks["UI Design System & Color Tokens"].id,
            dependency_type="FINISH_TO_START"
        ))
        # 4. Vector DB is dependent upon Recommendation Pipeline (explaining its BLOCKED state)
        db.add(TaskDependency(
            task_id=created_tasks["High-Throughput Vector DB Integration"].id,
            depends_on_task_id=created_tasks["Develop Real-Time Recommendation Pipeline"].id,
            dependency_type="FINISH_TO_START"
        ))

        print("Adding comments...")
        kanban_task = created_tasks["Kanban Drag-and-Drop Implementation"]
        db.add(TaskComment(
            task_id=kanban_task.id,
            user_id=created_users["frontend@teamflow.ai"].id,
            content="Initial board scaffolding complete with 5 status columns. Working on optimistic UI update during drag-drop."
        ))
        db.add(TaskComment(
            task_id=kanban_task.id,
            user_id=created_users["manager@teamflow.ai"].id,
            content="Great progress David. Please ensure the backend /move API endpoint is triggered to persist column order."
        ))

        print("Creating Innovation 1: Project Memory Vault entries...")
        records = [
            {
                "title": "Architecture: Decoupled Python FastAPI & React SPA",
                "cat": "ARCHITECTURE_NOTE",
                "content": "Selected FastAPI for its native async performance, automatic OpenAPI documentation, and Python-native data science capabilities. Connected to React + TypeScript frontend via type-safe REST APIs and WebSockets.",
                "tags": '["architecture", "fastapi", "react"]',
                "task": created_tasks["Database Schema Design & Migration Setup"].id
            },
            {
                "title": "Problem & Solution: WebSocket Reconnection Backoff",
                "cat": "PROBLEM_SOLUTION",
                "content": "Encountered brief disconnection loops when backend restarted. Solution: Implemented exponential backoff with jitter on the frontend socket listener (1s, 2s, 4s, max 10s) and preserved notification delivery in PostgreSQL.",
                "tags": '["websocket", "reliability", "frontend"]',
                "task": created_tasks["FastAPI REST API & WebSocket Infrastructure"].id
            },
            {
                "title": "Technical Decision: Hybrid Database Strategy",
                "cat": "TECHNICAL_DECISION",
                "content": "Utilized SQLAlchemy ORM configured to seamlessly run against SQLite for immediate local developer onboarding and PostgreSQL for production concurrency without changing model code.",
                "tags": '["database", "postgresql", "sqlite"]',
                "task": None
            }
        ]
        for r in records:
            db.add(KnowledgeRecord(
                project_id=project.id,
                author_id=created_users["admin@teamflow.ai"].id,
                title=r["title"],
                category=r["cat"],
                content=r["content"],
                tags=r["tags"],
                task_id=r["task"]
            ))

        print("Creating Innovation 4: Decision Center entries (including conflict)...")
        decision_fastapi = ProjectDecision(
            project_id=project.id,
            author_id=created_users["backend@teamflow.ai"].id,
            title="Adopt Python FastAPI for Backend Service Layer",
            description="Use Python 3 with FastAPI for high-performance async REST endpoints, Pydantic validation, and seamless integration with ML models.",
            category="BACKEND",
            status="ACCEPTED",
            impact_area="Backend Architecture",
            rationale="Excellent developer velocity, native OpenAPI spec generation, and unified Python ecosystem for AI algorithms.",
            reviewed_by_id=created_users["admin@teamflow.ai"].id,
            reviewed_at=datetime.utcnow() - timedelta(days=5)
        )
        db.add(decision_fastapi)
        db.flush()

        # Contradicting decision deliberately created for testing the Conflict Detector
        decision_node = ProjectDecision(
            project_id=project.id,
            author_id=created_users["frontend@teamflow.ai"].id,
            title="Adopt Node.js Express for Primary Backend API",
            description="Proposed migrating backend endpoints to Node.js Express to unify JavaScript/TypeScript tooling across stack.",
            category="BACKEND",
            status="PROPOSED",
            impact_area="Backend Architecture",
            rationale="Shared TypeScript interfaces between client and server.",
        )
        db.add(decision_node)
        db.flush()

        decision_sql = ProjectDecision(
            project_id=project.id,
            author_id=created_users["admin@teamflow.ai"].id,
            title="Standardize on Normalized Relational Models",
            description="Use PostgreSQL relational tables with explicit foreign keys and cascade rules rather than loose JSON documents.",
            category="DATABASE",
            status="ACCEPTED",
            impact_area="Data Persistence",
            rationale="Strict data integrity required for tasks, dependencies, and audit trails.",
            reviewed_by_id=created_users["admin@teamflow.ai"].id,
            reviewed_at=datetime.utcnow() - timedelta(days=8)
        )
        db.add(decision_sql)
        db.flush()

        # Record the conflict between FastAPI and Node.js
        db.add(DecisionConflict(
            project_id=project.id,
            decision_a_id=decision_fastapi.id,
            decision_b_id=decision_node.id,
            conflict_reason="Architectural Incompatibility: Conflicting backend runtime / framework selection (Python FastAPI vs Node.js). Decision #1 and Decision #2 propose conflicting technologies.",
            severity="HIGH",
            status="DETECTED"
        ))

        print("Creating Innovation 2: What-If Simulation example...")
        tasks_data = [
            {"id": t.id, "title": t.title, "estimated_hours": t.estimated_hours, "status": t.status, "assignee_id": t.assignee_id}
            for t in db.query(Task).filter(Task.project_id == project.id).all()
        ]
        deps_data = [
            {"task_id": d.task_id, "depends_on_task_id": d.depends_on_task_id, "dependency_type": d.dependency_type}
            for d in db.query(TaskDependency).all()
        ]

        sim_params = {"task_id": created_tasks["Develop Real-Time Recommendation Pipeline"].id, "additional_hours": 24.0}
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
            created_by_id=created_users["manager@teamflow.ai"].id,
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

        print("Creating sample notifications...")
        db.add(Notification(
            user_id=created_users["manager@teamflow.ai"].id,
            project_id=project.id,
            title="Architectural Conflict Detected",
            message="Conflict detected between Python FastAPI decision and Node.js Express proposal. Manager review requested.",
            type="CONFLICT",
            is_read=False,
            link_url=f"/decisions?projectId={project.id}"
        ))
        db.add(Notification(
            user_id=created_users["frontend@teamflow.ai"].id,
            project_id=project.id,
            title="Task Assignment",
            message="You are assigned to 'Kanban Drag-and-Drop Implementation'",
            type="TASK_ASSIGNED",
            is_read=True,
            link_url=f"/projects/{project.id}?taskId={created_tasks['Kanban Drag-and-Drop Implementation'].id}"
        ))

        print("Recording initial activity logs...")
        db.add(ActivityLog(
            project_id=project.id,
            user_id=created_users["admin@teamflow.ai"].id,
            action="created_project",
            entity_type="project",
            entity_id=project.id,
            details=f"Initialized Campus Connect AI project in workspace {workspace.name}"
        ))
        db.add(ActivityLog(
            project_id=project.id,
            user_id=created_users["backend@teamflow.ai"].id,
            action="completed_task",
            entity_type="task",
            entity_id=created_tasks["Database Schema Design & Migration Setup"].id,
            details="Completed Database Schema Design & Migration Setup"
        ))

        db.commit()
        print("✅ Database successfully seeded with Campus Connect AI project and demo data!")

    except Exception as e:
        db.rollback()
        print(f"❌ Error during seed: {e}")
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()

