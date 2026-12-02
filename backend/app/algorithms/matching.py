from typing import List, Dict, Any, Optional
from app.algorithms.hybrid_matching import run_hybrid_team_matching

def match_team_members(
    required_skills: List[str],
    candidates: List[Dict[str, Any]],
    target_team_size: int = 3,
    min_proficiency: int = 1,
    max_workload_threshold: int = 85,
    external_candidates: Optional[List[Dict[str, Any]]] = None,
    preferred_experience_level: str = "MID",
    weekly_time_commitment: int = 20,
    project_description: str = "",
    weights: Optional[Dict[str, float]] = None
) -> Dict[str, Any]:
    """
    Backwards-compatible adapter for Hybrid AI Team Formation engine.
    """
    res = run_hybrid_team_matching(
        required_skills=required_skills,
        internal_candidates=candidates,
        external_candidates=external_candidates or [],
        target_team_size=target_team_size,
        preferred_experience_level=preferred_experience_level,
        weekly_time_commitment=weekly_time_commitment,
        candidate_source_filter="ALL",
        project_description=project_description,
        weights=weights,
        min_proficiency=min_proficiency,
        max_workload_threshold=max_workload_threshold
    )
    return res
    normalized_req_skills = [s.strip().lower() for s in required_skills if s.strip()]
    ranked_candidates = []

    for cand in candidates:
        user_skills = cand.get("skills", [])
        # Map user skill names to their skill object
        skill_dict = {
            s.get("skill_name", "").strip().lower(): s
            for s in user_skills
        }

        matched_skills = []
        missing_skills = []
        proficiency_sum = 0

        for req in normalized_req_skills:
            if req in skill_dict:
                prof = skill_dict[req].get("proficiency", 1)
                matched_skills.append(skill_dict[req].get("skill_name", req))
                proficiency_sum += prof
            else:
                missing_skills.append(req.capitalize())

        # Skill coverage percentage
        num_req = len(normalized_req_skills) if normalized_req_skills else 1
        skill_coverage_pct = (len(matched_skills) / num_req) * 100.0

        # Proficiency percentage (avg prof out of 5)
        avg_proficiency = (proficiency_sum / len(matched_skills)) if matched_skills else 0.0
        proficiency_pct = (avg_proficiency / 5.0) * 100.0

        # Workload and availability
        current_workload = cand.get("current_workload", 50)
        avail_hours = cand.get("availability_hours_per_week", 20)
        
        # Penalize if workload exceeds threshold
        workload_score = max(0.0, (100.0 - current_workload))
        availability_score = min(100.0, (avail_hours / 40.0) * 100.0)

        # Composite overall score
        # 50% Skill Match, 20% Proficiency, 15% Workload headroom, 15% Availability
        overall_score = (
            (skill_coverage_pct * 0.50) +
            (proficiency_pct * 0.20) +
            (workload_score * 0.15) +
            (availability_score * 0.15)
        )
        overall_score = round(max(0.0, min(100.0, overall_score)), 1)

        # Generate clear explainability rationale
        reasons = []
        if matched_skills:
            reasons.append(f"Matches {len(matched_skills)}/{len(normalized_req_skills)} required skills ({', '.join(matched_skills)}) with average proficiency {avg_proficiency:.1f}/5")
        else:
            reasons.append("No direct skill matches from specified criteria")
        
        if current_workload > max_workload_threshold:
            reasons.append(f"High current workload ({current_workload}%), may experience scheduling constraints")
        else:
            reasons.append(f"Healthy workload balance ({current_workload}%, {avail_hours}h/week availability)")

        explanation = ". ".join(reasons) + "."

        # Recommend role
        preferred = cand.get("preferred_roles", "Developer")
        ranked_candidates.append({
            "user_id": cand["id"],
            "user": cand["user_data"],
            "overall_match_percentage": overall_score,
            "skill_match_percentage": round(skill_coverage_pct, 1),
            "availability_score": round(availability_score, 1),
            "workload_score": round(workload_score, 1),
            "matching_skills": matched_skills,
            "missing_skills": missing_skills,
            "explanation": explanation,
            "recommended_role": preferred
        })

    # Sort descending by overall match percentage
    ranked_candidates.sort(key=lambda x: x["overall_match_percentage"], reverse=True)

    # Analyze total skill coverage of top candidates
    selected_for_team = ranked_candidates[:target_team_size]
    covered_skills_set = set()
    for m in selected_for_team:
        for s in m["matching_skills"]:
            covered_skills_set.add(s.lower())

    uncovered_overall = [
        s.capitalize() for s in normalized_req_skills if s not in covered_skills_set
    ]

    coverage_summary = {
        "required_skills_count": len(normalized_req_skills),
        "covered_skills_count": len(covered_skills_set),
        "uncovered_skills": uncovered_overall,
        "is_fully_covered": len(uncovered_overall) == 0,
    }

    return {
        "suggested_members": ranked_candidates,
        "skill_coverage_analysis": coverage_summary,
        "explanation_summary": f"Identified {len(ranked_candidates)} potential candidates. The top {min(len(selected_for_team), target_team_size)} members cover {len(covered_skills_set)}/{len(normalized_req_skills)} required competencies."
    }

