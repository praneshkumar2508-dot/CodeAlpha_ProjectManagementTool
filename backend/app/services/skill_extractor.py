import re
from typing import List, Dict, Any, Tuple

# Comprehensive Technology Knowledge Base
TECH_LEXICON = {
    # Frontend
    "React": {"category": "Frontend", "aliases": ["react", "react.js", "reactjs"], "role": "Frontend Engineer"},
    "Vue.js": {"category": "Frontend", "aliases": ["vue", "vue.js", "vuejs", "vue3"], "role": "Frontend Engineer"},
    "Angular": {"category": "Frontend", "aliases": ["angular", "angularjs", "angular 2+"], "role": "Frontend Engineer"},
    "Next.js": {"category": "Frontend", "aliases": ["next.js", "nextjs", "next"], "role": "Full Stack Engineer"},
    "TypeScript": {"category": "Frontend/Language", "aliases": ["typescript", "ts"], "role": "Frontend Engineer"},
    "JavaScript": {"category": "Frontend/Language", "aliases": ["javascript", "js", "es6"], "role": "Frontend Engineer"},
    "Tailwind CSS": {"category": "Frontend", "aliases": ["tailwind", "tailwindcss", "tailwind-css"], "role": "UI/UX Designer"},
    "HTML5/CSS3": {"category": "Frontend", "aliases": ["html", "html5", "css", "css3", "sass", "scss"], "role": "Frontend Engineer"},
    "Redux": {"category": "Frontend", "aliases": ["redux", "redux toolkit", "rtk"], "role": "Frontend Engineer"},
    
    # Backend
    "Python": {"category": "Backend/Language", "aliases": ["python", "python3", "py"], "role": "Backend Engineer"},
    "FastAPI": {"category": "Backend", "aliases": ["fastapi", "fast-api"], "role": "Backend Engineer"},
    "Django": {"category": "Backend", "aliases": ["django", "django-rest-framework", "drf"], "role": "Backend Engineer"},
    "Flask": {"category": "Backend", "aliases": ["flask"], "role": "Backend Engineer"},
    "Node.js": {"category": "Backend", "aliases": ["node", "nodejs", "node.js"], "role": "Backend Engineer"},
    "Express.js": {"category": "Backend", "aliases": ["express", "expressjs", "express.js"], "role": "Backend Engineer"},
    "Go": {"category": "Backend/Language", "aliases": ["go", "golang"], "role": "Backend Engineer"},
    "Rust": {"category": "Backend/Language", "aliases": ["rust", "rustlang"], "role": "Systems Engineer"},
    "Java": {"category": "Backend/Language", "aliases": ["java", "spring", "spring boot", "springboot"], "role": "Enterprise Backend Engineer"},
    "C# / .NET": {"category": "Backend/Language", "aliases": ["c#", ".net", "dotnet", "asp.net"], "role": "Backend Engineer"},
    "GraphQL": {"category": "API", "aliases": ["graphql", "apollo"], "role": "Backend Engineer"},
    "RESTful APIs": {"category": "API", "aliases": ["rest", "restful", "rest api", "openapi", "swagger"], "role": "Backend Engineer"},
    
    # Database
    "PostgreSQL": {"category": "Database", "aliases": ["postgres", "postgresql", "psql"], "role": "Database Architect"},
    "MySQL": {"category": "Database", "aliases": ["mysql", "mariadb"], "role": "Database Architect"},
    "MongoDB": {"category": "Database", "aliases": ["mongodb", "mongo"], "role": "Backend Engineer"},
    "Redis": {"category": "Database/Cache", "aliases": ["redis", "memcached"], "role": "Backend Engineer"},
    "SQLite": {"category": "Database", "aliases": ["sqlite", "sqlite3"], "role": "Backend Engineer"},
    "Elasticsearch": {"category": "Database/Search", "aliases": ["elasticsearch", "elastic search", "opensearch"], "role": "Search/Data Engineer"},
    
    # DevOps & Cloud
    "Docker": {"category": "DevOps", "aliases": ["docker", "container", "containers"], "role": "DevOps Engineer"},
    "Kubernetes": {"category": "DevOps", "aliases": ["kubernetes", "k8s"], "role": "DevOps Engineer"},
    "AWS": {"category": "Cloud", "aliases": ["aws", "amazon web services", "ec2", "s3", "lambda"], "role": "Cloud Architect"},
    "Google Cloud": {"category": "Cloud", "aliases": ["gcp", "google cloud", "google cloud platform"], "role": "Cloud Architect"},
    "Azure": {"category": "Cloud", "aliases": ["azure", "microsoft azure"], "role": "Cloud Architect"},
    "CI/CD": {"category": "DevOps", "aliases": ["ci/cd", "github actions", "gitlab ci", "jenkins", "pipeline"], "role": "DevOps Engineer"},
    "Linux": {"category": "Infrastructure", "aliases": ["linux", "ubuntu", "debian", "bash"], "role": "Systems Engineer"},
    
    # Mobile
    "React Native": {"category": "Mobile", "aliases": ["react native", "react-native"], "role": "Mobile Developer"},
    "Flutter": {"category": "Mobile", "aliases": ["flutter", "dart"], "role": "Mobile Developer"},
    "Swift / iOS": {"category": "Mobile", "aliases": ["swift", "ios", "swiftui"], "role": "iOS Developer"},
    "Kotlin / Android": {"category": "Mobile", "aliases": ["kotlin", "android", "jetpack compose"], "role": "Android Developer"},
    
    # AI / Machine Learning
    "Machine Learning": {"category": "AI/ML", "aliases": ["machine learning", "ml", "ai", "artificial intelligence"], "role": "AI/ML Engineer"},
    "PyTorch": {"category": "AI/ML", "aliases": ["pytorch", "torch"], "role": "ML Engineer"},
    "TensorFlow": {"category": "AI/ML", "aliases": ["tensorflow", "keras"], "role": "ML Engineer"},
    "NLP / LLMs": {"category": "AI/ML", "aliases": ["nlp", "natural language processing", "llm", "llms", "langchain", "transformers", "openai"], "role": "AI Engineer"},
    
    # Design & QA
    "UI/UX Design": {"category": "Design", "aliases": ["ui", "ux", "ui/ux", "user interface", "user experience", "figma"], "role": "Product Designer"},
    "Testing / QA": {"category": "QA", "aliases": ["testing", "qa", "jest", "pytest", "cypress", "playwright", "vitest", "unit test"], "role": "QA Engineer"},
}

def extract_skills_from_text(description: str, project_name: str = "") -> Dict[str, Any]:
    """
    Analyzes project title and description to extract required technical skills,
    recommend complementary roles, and calculate recommended team size.
    """
    combined_text = f"{project_name} {description}".lower()
    
    extracted: List[Dict[str, Any]] = []
    found_skills_names = set()
    suggested_roles = set()
    
    for skill_name, meta in TECH_LEXICON.items():
        matched = False
        confidence = 0.8
        
        # Exact alias match check
        for alias in meta["aliases"]:
            # Use word boundaries so 'go' doesn't match 'good' or 'algorithm'
            pattern = r'\b' + re.escape(alias) + r'\b'
            matches = re.findall(pattern, combined_text)
            if matches:
                matched = True
                if len(matches) > 1 or alias == skill_name.lower():
                    confidence = 0.95
                elif len(alias) <= 3:
                    confidence = 0.85
                break
                
        if matched and skill_name not in found_skills_names:
            found_skills_names.add(skill_name)
            suggested_roles.add(meta["role"])
            extracted.append({
                "name": skill_name,
                "category": meta["category"],
                "confidence": round(confidence, 2)
            })

    # Fallback default if very short description
    if not extracted:
        extracted = [
            {"name": "React", "category": "Frontend", "confidence": 0.85},
            {"name": "FastAPI", "category": "Backend", "confidence": 0.85},
            {"name": "PostgreSQL", "category": "Database", "confidence": 0.80},
        ]
        suggested_roles.update(["Frontend Engineer", "Backend Engineer", "Full Stack Developer"])

    # Determine recommended team size based on skills breadth and description length
    num_skills = len(extracted)
    if num_skills <= 2:
        recommended_team_size = 2
    elif num_skills <= 4:
        recommended_team_size = 3
    elif num_skills <= 6:
        recommended_team_size = 4
    else:
        recommended_team_size = min(6, max(3, num_skills // 2))

    # Determine experience level
    senior_keywords = ["scale", "architecture", "security", "high throughput", "distributed", "enterprise", "lead", "mission critical"]
    junior_keywords = ["prototype", "mvp", "landing page", "simple", "proof of concept", "hackathon"]
    
    exp_level = "MID"
    if any(k in combined_text for k in senior_keywords):
        exp_level = "SENIOR"
    elif any(k in combined_text for k in junior_keywords) and not any(k in combined_text for k in senior_keywords):
        exp_level = "JUNIOR"

    # Always ensure at least 2 roles
    if len(suggested_roles) < 2:
        suggested_roles.add("Full Stack Engineer")
        suggested_roles.add("QA Engineer")

    return {
        "extracted_skills": extracted,
        "suggested_roles": sorted(list(suggested_roles)),
        "suggested_team_size": recommended_team_size,
        "suggested_experience_level": exp_level
    }
