import re
from typing import List, Dict, Any, Optional, Set
from app.services.skill_extractor import TECH_LEXICON

EXPERIENCE_TARGETS = {
    "JUNIOR": {"min": 1.0, "optimal": 2.0, "max": 3.0},
    "MID": {"min": 2.5, "optimal": 4.0, "max": 6.0},
    "SENIOR": {"min": 5.0, "optimal": 7.0, "max": 12.0},
    "LEAD": {"min": 8.0, "optimal": 10.0, "max": 20.0},
}

DEFAULT_WEIGHTS = {
    "technical_skills": 0.35,
    "experience": 0.20,
    "availability": 0.20,
    "previous_projects": 0.15,
    "collaboration": 0.10,
}

def normalize_skill(skill: str) -> str:
    """Normalize skill name using TECH_LEXICON canonical names and aliases."""
    s_clean = skill.strip().lower()
    for canonical, meta in TECH_LEXICON.items():
        if s_clean == canonical.lower():
            return canonical
        for alias in meta["aliases"]:
            if s_clean == alias.lower():
                return canonical
    return skill.strip().title()

def calculate_candidate_scores(
    candidate: Dict[str, Any],
    normalized_req_skills: List[str],
    preferred_exp_level: str,
    weekly_commitment: int,
    project_description: str,
    weights: Dict[str, float],
    min_proficiency: int = 2,
    max_workload_threshold: int = 85
) -> Dict[str, Any]:
    """
    Computes explainable 5-factor compatibility scores for an individual candidate.
    """
    # 1. Technical Skills Score (35%)
    cand_skills = candidate.get("skills", [])
    cand_skill_map = {}
    for s in cand_skills:
        sname = normalize_skill(s.get("skill_name", ""))
        cand_skill_map[sname.lower()] = s

    matched_skills: List[str] = []
    missing_skills: List[str] = []
    proficiency_sum = 0

    for req in normalized_req_skills:
        req_norm = req.lower()
        if req_norm in cand_skill_map:
            s_obj = cand_skill_map[req_norm]
            prof = s_obj.get("proficiency", 3)
            matched_skills.append(s_obj.get("skill_name", req))
            proficiency_sum += prof
        else:
            missing_skills.append(req)

    num_req = len(normalized_req_skills) if normalized_req_skills else 1
    skill_coverage_pct = (len(matched_skills) / num_req) * 100.0
    avg_proficiency = (proficiency_sum / len(matched_skills)) if matched_skills else 0.0
    proficiency_score = (avg_proficiency / 5.0) * 100.0
    skills_score = (skill_coverage_pct * 0.70) + (proficiency_score * 0.30)

    # 2. Relevant Experience Score (20%)
    cand_years = float(candidate.get("years_experience", 2.0))
    target = EXPERIENCE_TARGETS.get(preferred_exp_level.upper(), EXPERIENCE_TARGETS["MID"])
    
    if target["min"] <= cand_years <= target["max"]:
        exp_score = 100.0 - (abs(cand_years - target["optimal"]) * 5.0)
    elif cand_years < target["min"]:
        gap = target["min"] - cand_years
        exp_score = max(30.0, 100.0 - (gap * 25.0))
    else:  # Above max
        surplus = cand_years - target["max"]
        exp_score = max(60.0, 100.0 - (surplus * 5.0))
    exp_score = max(0.0, min(100.0, exp_score))

    # 3. Availability & Workload Score (20%)
    avail_hours = int(candidate.get("availability_hours_per_week", 20))
    current_workload = int(candidate.get("current_workload", 40))
    
    # Hours ratio (cap at 100%)
    hours_ratio = min(100.0, (avail_hours / max(1, weekly_commitment)) * 100.0)
    
    # Workload headroom penalty if workload exceeds threshold
    headroom = max(0.0, 100.0 - current_workload)
    if current_workload > max_workload_threshold:
        headroom *= 0.5  # Penalize overloaded operatives
        
    availability_score = (hours_ratio * 0.60) + (headroom * 0.40)
    availability_score = max(0.0, min(100.0, availability_score))

    # 4. Previous Project Relevance Score (15%)
    cand_prev_projects = str(candidate.get("previous_projects", "")).lower()
    combined_desc = project_description.lower()
    
    # Extract meaningful domain keywords
    domain_keywords = ["ai", "machine learning", "fintech", "saas", "cloud", "e-commerce", 
                       "real-time", "mobile", "frontend", "backend", "database", "devops", 
                       "security", "microservices", "scalable", "enterprise", "analytics"]
    
    overlap_count = 0
    relevant_domains = []
    for kw in domain_keywords:
        if kw in combined_desc and kw in cand_prev_projects:
            overlap_count += 1
            relevant_domains.append(kw.upper())

    # Completed project bonus for internal candidates
    completed_projects_count = candidate.get("completed_projects_count", 0)
    project_score = min(100.0, (overlap_count * 25.0) + (completed_projects_count * 15.0) + 40.0)

    # 5. Collaboration Fit Score (10%)
    cand_collab = str(candidate.get("collaboration_preferences", "Remote, Agile")).lower()
    collab_styles = ["remote", "agile", "async", "sprint", "pair programming", "cross-functional"]
    collab_matches = [c for c in collab_styles if c in cand_collab]
    collab_score = min(100.0, 50.0 + (len(collab_matches) * 15.0))

    # Composite Overall Compatibility Score
    w_skills = weights.get("technical_skills", DEFAULT_WEIGHTS["technical_skills"])
    w_exp = weights.get("experience", DEFAULT_WEIGHTS["experience"])
    w_avail = weights.get("availability", DEFAULT_WEIGHTS["availability"])
    w_proj = weights.get("previous_projects", DEFAULT_WEIGHTS["previous_projects"])
    w_collab = weights.get("collaboration", DEFAULT_WEIGHTS["collaboration"])

    # Normalize weights sum
    total_w = w_skills + w_exp + w_avail + w_proj + w_collab
    if total_w <= 0:
        total_w = 1.0

    overall_score = (
        (skills_score * w_skills) +
        (exp_score * w_exp) +
        (availability_score * w_avail) +
        (project_score * w_proj) +
        (collab_score * w_collab)
    ) / total_w
    overall_score = round(max(0.0, min(100.0, overall_score)), 1)

    # Transparent & Explainable Rationale Construction
    reasons = []
    if matched_skills:
        reasons.append(f"Matches {len(matched_skills)}/{len(normalized_req_skills)} required skills ({', '.join(matched_skills)}) with avg proficiency {avg_proficiency:.1f}/5")
    else:
        reasons.append("No direct overlap with required core tech stack")

    reasons.append(f"{cand_years:.1f} years verified experience ({preferred_exp_level} level alignment: {exp_score:.0f}%)")

    if current_workload > max_workload_threshold:
        reasons.append(f"Elevated workload ({current_workload}%), capacity tight for {weekly_commitment}h/week")
    else:
        reasons.append(f"Capacity available ({avail_hours}h/wk, {current_workload}% current workload)")

    if relevant_domains:
        reasons.append(f"Previous domain experience in {', '.join(relevant_domains)}")

    explanation = ". ".join(reasons) + "."

    cand_name = candidate.get("name") or (candidate.get("user_data", {}).get("full_name") if isinstance(candidate.get("user_data"), dict) else None) or "Candidate"
    cand_email = candidate.get("email") or (candidate.get("user_data", {}).get("email") if isinstance(candidate.get("user_data"), dict) else None) or "candidate@example.com"
    cand_user_id = candidate.get("user_id") or (candidate.get("user_data", {}).get("id") if isinstance(candidate.get("user_data"), dict) else None) or candidate.get("id")

    return {
        "candidate_id": candidate.get("id", 0),
        "candidate_type": candidate.get("candidate_type", "INTERNAL"),
        "source_detail": candidate.get("source_detail", "INTERNAL"),
        "name": cand_name,
        "email": cand_email,
        "headline": candidate.get("headline") or candidate.get("preferred_roles", "Software Engineer"),
        "avatar_url": candidate.get("avatar_url"),
        "user_id": cand_user_id,
        "external_candidate_id": candidate.get("external_candidate_id"),
        "user": candidate.get("user_data"),
        "overall_match_percentage": overall_score,
        "skill_match_percentage": round(skill_coverage_pct, 1),
        "experience_score": round(exp_score, 1),
        "availability_score": round(availability_score, 1),
        "project_relevance_score": round(project_score, 1),
        "collaboration_score": round(collab_score, 1),
        "workload_score": round(headroom, 1),
        "matching_skills": matched_skills,
        "missing_skills": missing_skills,
        "explanation": explanation,
        "recommended_role": candidate.get("preferred_roles", "Software Engineer"),
        "years_experience": cand_years,
        "availability_hours": avail_hours,
        "current_workload": current_workload,
        "consent_given": candidate.get("consent_given", True),
        "is_duplicate": False,
        "duplicate_of_id": None
    }

def run_hybrid_team_matching(
    required_skills: List[str],
    internal_candidates: List[Dict[str, Any]],
    external_candidates: List[Dict[str, Any]],
    target_team_size: int = 3,
    preferred_experience_level: str = "MID",
    weekly_time_commitment: int = 20,
    candidate_source_filter: str = "ALL",  # ALL, INTERNAL, EXTERNAL
    project_description: str = "",
    weights: Optional[Dict[str, float]] = None,
    min_proficiency: int = 2,
    max_workload_threshold: int = 85
) -> Dict[str, Any]:
    """
    Main Hybrid AI Team Formation Engine.
    Combines internal operatives and authorized external candidates,
    deduplicates candidates, scores each on 5 factors, and optimizes
    a balanced multidisciplinary squad.
    """
    active_weights = DEFAULT_WEIGHTS.copy()
    if weights:
        active_weights.update(weights)

    normalized_req_skills = [normalize_skill(s) for s in required_skills if s.strip()]

    # 1. Deduplication Detection
    # Map internal emails and github usernames
    internal_emails = {c["email"].strip().lower(): c["id"] for c in internal_candidates if c.get("email")}
    internal_ghs = {c.get("github_username", "").strip().lower(): c["id"] for c in internal_candidates if c.get("github_username")}

    scored_internal: List[Dict[str, Any]] = []
    for cand in internal_candidates:
        cand_dict = {
            **cand,
            "candidate_type": "INTERNAL",
            "source_detail": "INTERNAL",
            "user_id": cand["id"],
            "external_candidate_id": None
        }
        scored = calculate_candidate_scores(
            cand_dict,
            normalized_req_skills,
            preferred_experience_level,
            weekly_time_commitment,
            project_description,
            active_weights,
            min_proficiency,
            max_workload_threshold
        )
        scored_internal.append(scored)

    scored_external: List[Dict[str, Any]] = []
    for cand in external_candidates:
        ext_email = cand["email"].strip().lower() if cand.get("email") else ""
        ext_gh = cand.get("github_username", "").strip().lower() if cand.get("github_username") else ""
        
        # Check if already present internally
        is_dup = False
        dup_id = None
        if ext_email in internal_emails:
            is_dup = True
            dup_id = internal_emails[ext_email]
        elif ext_gh and ext_gh in internal_ghs:
            is_dup = True
            dup_id = internal_ghs[ext_gh]

        cand_dict = {
            **cand,
            "candidate_type": "EXTERNAL",
            "source_detail": cand.get("source", "MANUAL"),
            "user_id": None,
            "external_candidate_id": cand["id"],
            "user_data": None
        }
        scored = calculate_candidate_scores(
            cand_dict,
            normalized_req_skills,
            preferred_experience_level,
            weekly_time_commitment,
            project_description,
            active_weights,
            min_proficiency,
            max_workload_threshold
        )
        scored["is_duplicate"] = is_dup
        scored["duplicate_of_id"] = dup_id
        scored_external.append(scored)

    # Sort each list by overall score
    scored_internal.sort(key=lambda x: x["overall_match_percentage"], reverse=True)
    scored_external.sort(key=lambda x: x["overall_match_percentage"], reverse=True)

    # 2. Select Candidate Pool according to source filter
    if candidate_source_filter == "INTERNAL":
        candidate_pool = scored_internal
    elif candidate_source_filter == "EXTERNAL":
        candidate_pool = [c for c in scored_external if not c["is_duplicate"]]
    else:  # ALL - Hybrid
        # Deduplicate: exclude external duplicates of internal members
        non_dup_external = [c for c in scored_external if not c["is_duplicate"]]
        candidate_pool = scored_internal + non_dup_external

    candidate_pool.sort(key=lambda x: x["overall_match_percentage"], reverse=True)

    # 3. Smart Team Optimization: Maximize Combined Skill Coverage
    # Greedily pick candidates that cover missing required skills
    selected_squad: List[Dict[str, Any]] = []
    covered_skills: Set[str] = set()
    remaining_pool = list(candidate_pool)

    # First pass: iteratively select the candidate providing the most new skills
    while len(selected_squad) < target_team_size and remaining_pool:
        best_candidate = None
        best_new_coverage = -1
        best_index = -1

        for idx, cand in enumerate(remaining_pool):
            cand_matching = set(s.lower() for s in cand["matching_skills"])
            new_skills = cand_matching - covered_skills
            # Score consideration: combined score + bonus for each new skill covered
            coverage_gain = len(new_skills) * 20.0 + cand["overall_match_percentage"]
            if coverage_gain > best_new_coverage:
                best_new_coverage = coverage_gain
                best_candidate = cand
                best_index = idx

        if best_candidate and best_index >= 0:
            selected_squad.append(best_candidate)
            for s in best_candidate["matching_skills"]:
                covered_skills.add(s.lower())
            remaining_pool.pop(best_index)
        else:
            break

    # 4. Coverage and Missing Skills Analysis
    all_req_set = set(s.lower() for s in normalized_req_skills)
    uncovered_skills = [
        s for s in normalized_req_skills if s.lower() not in covered_skills
    ]

    # Global pool check: does ANY candidate in the pool have the missing skills?
    pool_all_skills = set()
    for c in candidate_pool:
        for s in c.get("matching_skills", []):
            pool_all_skills.add(s.lower())

    critically_uncovered = [
        s for s in normalized_req_skills if s.lower() not in pool_all_skills
    ]

    missing_analysis = {
        "uncovered_by_squad": uncovered_skills,
        "critically_missing_from_all_sources": critically_uncovered,
        "recommended_action": (
            f"All {len(normalized_req_skills)} competencies covered by selected squad."
            if not uncovered_skills else
            f"Squad has {len(uncovered_skills)} uncovered competency gap(s): {', '.join(uncovered_skills)}. " +
            ("Consider importing external candidates specializing in these technologies." if critically_uncovered else "Adjust target team size or include additional specialist members.")
        )
    }

    # 5. Composition Balance Telemetry
    num_internal = sum(1 for m in selected_squad if m["candidate_type"] == "INTERNAL")
    num_external = sum(1 for m in selected_squad if m["candidate_type"] == "EXTERNAL")
    avg_team_exp = (sum(m["years_experience"] for m in selected_squad) / len(selected_squad)) if selected_squad else 0.0

    composition = {
        "total_selected": len(selected_squad),
        "internal_count": num_internal,
        "external_count": num_external,
        "hybrid_ratio": f"{num_internal} Internal : {num_external} External",
        "average_team_experience_years": round(avg_team_exp, 1),
        "role_distribution": [m["recommended_role"] for m in selected_squad]
    }

    # Summary
    source_label = "hybrid (internal + external)" if candidate_source_filter == "ALL" else candidate_source_filter.lower()
    summary = (
        f"Hybrid AI matching evaluated {len(scored_internal)} internal and {len(scored_external)} external professionals. "
        f"Selected optimal squad of {len(selected_squad)} members covering {len(covered_skills)}/{len(normalized_req_skills)} "
        f"required competencies ({num_internal} internal, {num_external} external)."
    )

    return {
        "project_id": 0,  # Router fills this in
        "required_skills": normalized_req_skills,
        "target_team_size": target_team_size,
        "suggested_members": selected_squad,
        "internal_candidates": scored_internal,
        "external_candidates": scored_external,
        "skill_coverage_analysis": {
            "required_skills_count": len(normalized_req_skills),
            "covered_skills_count": len(covered_skills),
            "uncovered_skills": uncovered_skills,
            "is_fully_covered": len(uncovered_skills) == 0,
        },
        "missing_skills_analysis": missing_analysis,
        "composition_balance": composition,
        "explanation_summary": summary
    }
