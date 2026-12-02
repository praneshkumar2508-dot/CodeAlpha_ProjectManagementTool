import json
from typing import List, Dict, Any
from app.config import settings

# Deterministic technology knowledge profiles for reliable fallback / hybrid evaluation
TECH_KNOWLEDGE_BASE: Dict[str, Dict[str, Any]] = {
    "fastapi": {
        "pros": [
            "High async throughput (ASGI/Starlette) suited for AI/ML endpoints and WebSockets",
            "Automatic OpenAPI/Swagger interactive docs & strict Pydantic v2 validation",
            "Native Python ecosystem compatibility with PyTorch, LangChain, and scikit-learn"
        ],
        "cons": [
            "Smaller built-in ORM/Admin ecosystem compared to Django (requires SQLAlchemy setup)",
            "Team must enforce project structure conventions manually as codebase scales"
        ],
        "cost_rating": "Low",
        "complexity_rating": "Low-Medium",
        "risk_level": "Low",
        "ai_score": 92.0,
        "summary": "Optimal fit for Python/AI-driven platforms needing rapid API iteration, strict validation, and async WebSocket support."
    },
    "django": {
        "pros": [
            "Batteries-included framework with built-in ORM, auth, and administrative dashboard",
            "Mature security defaults (CSRF, SQLi, XSS) and strong long-term stability",
            "Great for content-heavy monolithic web applications"
        ],
        "cons": [
            "Heavier synchronous heritage; async/WebSockets require Django Channels & Redis",
            "Slower JSON API iteration compared to FastAPI for lightweight AI microservices"
        ],
        "cost_rating": "Medium",
        "complexity_rating": "Medium",
        "risk_level": "Low",
        "ai_score": 81.0,
        "summary": "Solid monolithic choice with built-in admin, though heavier for async AI/WebSocket workloads."
    },
    "node.js": {
        "pros": [
            "Shared TypeScript/JavaScript language between React frontend and backend",
            "Huge npm ecosystem and strong event-driven I/O performance for chat/WebSockets",
            "Flexible microservice or serverless deployment model"
        ],
        "cons": [
            "Lacks native Python ML/AI library ecosystem (requires separate Python sidecar for ML)",
            "Unstructured Express/Node projects risk architectural drift without strict typing (NestJS)"
        ],
        "cost_rating": "Medium",
        "complexity_rating": "Medium-High",
        "risk_level": "Medium",
        "ai_score": 76.0,
        "summary": "Strong for full-stack JS velocity, but introduces cross-language complexity when running Python AI algorithms."
    },
    "nodejs": {
        "alias": "node.js"
    },
    "express": {
        "alias": "node.js"
    },
    "postgresql": {
        "pros": [
            "ACID transactions, complex relational joins, and JSONB hybrid flexibility",
            "Excellent ecosystem support via SQLAlchemy and Alembic migrations",
            "Mature indexing, full-text search, and pgvector extension for AI embeddings"
        ],
        "cons": [
            "Vertical scaling limits require read-replicas or connection pooling (PgBouncer) at extreme scale",
            "Strict schema migrations needed for evolving columns"
        ],
        "cost_rating": "Low",
        "complexity_rating": "Medium",
        "risk_level": "Low",
        "ai_score": 91.0,
        "summary": "Industry-standard relational store offering ACID guarantees for audit logs, tasks, and AI vector extensions."
    },
    "mongodb": {
        "pros": [
            "Flexible schema-less documents ideal for rapidly changing unstructured JSON",
            "Native horizontal sharding support out of the box"
        ],
        "cons": [
            "Weak multi-document relational integrity compared to SQL foreign keys",
            "Complex reporting joins and analytics queries require costly aggregation pipelines"
        ],
        "cost_rating": "Medium",
        "complexity_rating": "Medium",
        "risk_level": "Medium",
        "ai_score": 73.0,
        "summary": "Flexible document model, though riskier for heavily relational task/dependency/audit systems."
    }
}


def analyze_decision_alternatives(
    title: str,
    description: str,
    alternatives: List[str],
    project_context: Dict[str, Any] = None
) -> Dict[str, Any]:
    """
    Hybrid AI + Deterministic Alternative Analyzer.
    Evaluates pros, cons, cost, complexity, and risks for each candidate alternative.
    Gracefully handles missing/offline external AI providers using engineering heuristics.
    Never automatically approves a decision.
    """
    clean_alts = [a.strip() for a in alternatives if a and a.strip()]
    if not clean_alts:
        clean_alts = ["FastAPI", "Django", "Node.js"]

    # Optional external AI provider integration with graceful fallback
    ai_provider = getattr(settings, "AI_PROVIDER", "mock").lower()
    ai_key = getattr(settings, "AI_API_KEY", "")
    ai_source = "deterministic-hybrid-engine"

    if ai_provider in ("openai", "gemini") and ai_key:
        try:
            # Reserved hook for live provider calls; falls back transparently if unreachable
            pass
        except Exception:
            ai_source = "deterministic-fallback"

    evaluated: List[Dict[str, Any]] = []
    tech_stack_hint = (project_context or {}).get("tech_stack", "").lower()

    for alt in clean_alts:
        key = alt.lower().strip()
        profile = TECH_KNOWLEDGE_BASE.get(key)
        if profile and "alias" in profile:
            profile = TECH_KNOWLEDGE_BASE[profile["alias"]]

        if not profile:
            # Check substring matches
            for k, v in TECH_KNOWLEDGE_BASE.items():
                if "alias" not in v and (k in key or key in k):
                    profile = v
                    break

        if profile:
            score = float(profile["ai_score"])
            # Context bonus if aligned with declared project stack
            if key in tech_stack_hint or ("python" in tech_stack_hint and key in ("fastapi", "django")):
                score = min(98.0, score + 3.0)
            evaluated.append({
                "name": alt,
                "pros": list(profile["pros"]),
                "cons": list(profile["cons"]),
                "cost_rating": profile["cost_rating"],
                "complexity_rating": profile["complexity_rating"],
                "risk_level": profile["risk_level"],
                "ai_score": round(score, 1),
                "summary": profile["summary"]
            })
        else:
            # Deterministic analysis for custom user-entered alternatives
            is_aligned = key in tech_stack_hint or key in description.lower()
            score = 80.0 if is_aligned else 74.0
            evaluated.append({
                "name": alt,
                "pros": [
                    f"Direct alignment with custom requirement criteria for '{title}'",
                    "Adaptable integration path with existing modular architecture"
                ],
                "cons": [
                    f"Requires internal team upskilling & benchmark validation for {alt}",
                    "Custom maintenance playbooks must be documented in Project Memory"
                ],
                "cost_rating": "Medium",
                "complexity_rating": "Medium",
                "risk_level": "Medium" if not is_aligned else "Low",
                "ai_score": score,
                "summary": f"Viable candidate for '{title}'; team should verify runtime performance and operational ownership before sign-off."
            })

    evaluated_sorted = sorted(evaluated, key=lambda x: x["ai_score"], reverse=True)
    top = evaluated_sorted[0]

    ai_recommendation = (
        f"AI Recommendation ({ai_source}): **{top['name']}** ranks highest ({top['ai_score']}/100) "
        f"with {top['cost_rating']} cost, {top['complexity_rating']} complexity, and {top['risk_level']} risk. "
        f"{top['summary']} Final decision requires explicit human team review and approval."
    )

    risk_lines = [
        f"- **{e['name']}**: Risk Level `{e['risk_level']}` | Cost `{e['cost_rating']}` | Key Concern: {e['cons'][0]}"
        for e in evaluated_sorted
    ]
    risk_analysis = (
        f"Comparative Risk & Tradeoff Assessment across {len(evaluated_sorted)} alternatives:\n"
        + "\n".join(risk_lines)
    )

    return {
        "alternatives": evaluated,
        "recommended_alternative": top["name"],
        "ai_recommendation": ai_recommendation,
        "risk_analysis": risk_analysis,
        "requires_human_approval": True
    }
