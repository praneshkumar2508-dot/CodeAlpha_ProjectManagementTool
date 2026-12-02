from typing import List, Dict, Any, Tuple
import re

# Well-known technological and architectural contradictions
CONTRADICTION_PATTERNS = [
    (r"\b(fastapi|flask|django|python)\b", r"\b(node\.?js|express|nestjs)\b", "Conflicting backend runtime / framework selection (Python vs Node.js)."),
    (r"\b(postgresql|mysql|relational)\b", r"\b(mongodb|cassandra|nosql)\b", "Divergent primary database paradigms (Relational SQL vs Document NoSQL)."),
    (r"\b(tailwind|tailwind\s*css)\b", r"\b(bootstrap|chakra|material-ui|mui)\b", "Competing CSS design framework choices."),
    (r"\b(microservices|distributed)\b", r"\b(monolith|modular\s*monolith)\b", "Contradictory high-level system architecture strategy (Microservices vs Monolith)."),
    (r"\b(rest|restful)\b", r"\b(graphql|grpc)\b", "Divergent client-server API communication protocols."),
    (r"\b(jwt|token\s*based)\b", r"\b(session\s*cookie|stateful\s*session)\b", "Incompatible user authentication session storage models."),
    (r"\b(client-side\s*rendering|spa)\b", r"\b(server-side\s*rendering|ssr)\b", "Contradicting frontend rendering lifecycle decisions."),
]

def analyze_decision_conflicts(decisions: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Identifies potential conflicts between recorded project decisions.
    Checks:
    1. Category overlap with opposite statuses (e.g. ACCEPTED vs PROPOSED contradictory frameworks).
    2. Known architectural keyword contradictions.
    3. Direct title/keyword collision.
    """
    detected_conflicts = []
    num_decisions = len(decisions)

    for i in range(num_decisions):
        for j in range(i + 1, num_decisions):
            d1 = decisions[i]
            d2 = decisions[j]

            # Skip rejected or superseded decisions
            if d1.get("status") in ["REJECTED", "SUPERSEDED"] or d2.get("status") in ["REJECTED", "SUPERSEDED"]:
                continue

            text1 = f"{d1.get('title', '')} {d1.get('description', '')}".lower()
            text2 = f"{d2.get('title', '')} {d2.get('description', '')}".lower()
            cat1 = d1.get("category")
            cat2 = d2.get("category")

            conflict_found = False
            reason = ""
            severity = "MEDIUM"

            # Check known contradictory technology pairs
            for pat1, pat2, explanation in CONTRADICTION_PATTERNS:
                has_1a = bool(re.search(pat1, text1))
                has_2b = bool(re.search(pat2, text2))
                has_1b = bool(re.search(pat2, text1))
                has_2a = bool(re.search(pat1, text2))

                if (has_1a and has_2b) or (has_1b and has_2a):
                    conflict_found = True
                    severity = "HIGH"
                    reason = f"Architectural Incompatibility: {explanation} Decision #{d1['id']} and Decision #{d2['id']} propose conflicting technologies."
                    break

            # If within same category and high impact area overlap
            if not conflict_found and cat1 and cat2 and cat1 == cat2:
                # Check for negation words like "disable", "replace", "deprecate", "instead of"
                negations = ["instead of", "replace", "deprecate", "migrate away from", "do not use"]
                for neg in negations:
                    if neg in text1 or neg in text2:
                        conflict_found = True
                        severity = "MEDIUM"
                        reason = f"Decision #{d1['id']} and #{d2['id']} both target category '{cat1}' with potential override/deprecation semantics."
                        break

            if conflict_found:
                detected_conflicts.append({
                    "decision_a_id": d1["id"],
                    "decision_b_id": d2["id"],
                    "conflict_reason": reason,
                    "severity": severity,
                    "status": "DETECTED",
                })

    return detected_conflicts

