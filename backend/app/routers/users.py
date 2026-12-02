from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.models import User, UserSkill, Project
from app.schemas.schemas import UserOut, UserUpdate, UserSkillCreate, UserSkillOut
from app.dependencies import get_current_user

router = APIRouter(prefix="/users", tags=["Users"])

@router.get("", response_model=List[UserOut])
def get_users(
    search: Optional[str] = None,
    role: Optional[str] = None,
    project_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(User).filter(User.is_active == True)

    include_my_sandbox = False
    if project_id:
        proj = db.query(Project).filter(Project.id == project_id).first()
        if proj and (proj.is_sandbox or proj.is_practice) and proj.created_by_id == current_user.id:
            include_my_sandbox = True

    if include_my_sandbox:
        query = query.filter(
            (User.is_sandbox == False) |
            ((User.is_sandbox == True) & (User.sandbox_owner_id == current_user.id))
        )
    else:
        query = query.filter(User.is_sandbox == False)

    if search:
        query = query.filter(
            (User.full_name.ilike(f"%{search}%")) |
            (User.email.ilike(f"%{search}%")) |
            (User.username.ilike(f"%{search}%"))
        )
    if role:
        query = query.filter(User.role == role)
    return query.all()

@router.put("/me/profile", response_model=UserOut)
def update_my_profile(
    profile_in: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Updates the authenticated operative's professional profile details.
    """
    update_data = profile_in.dict(exclude_unset=True)
    for field, val in update_data.items():
        if hasattr(current_user, field) and val is not None:
            setattr(current_user, field, val)

    db.commit()
    db.refresh(current_user)
    return current_user

@router.get("/{user_id}", response_model=UserOut)
def get_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

# User Skills (Innovation 3)
@router.get("/{user_id}/skills", response_model=List[UserSkillOut])
def get_user_skills(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return db.query(UserSkill).filter(UserSkill.user_id == user_id).all()

@router.post("/me/skills", response_model=UserSkillOut)
def add_my_skill(
    skill_in: UserSkillCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    existing = db.query(UserSkill).filter(
        UserSkill.user_id == current_user.id,
        UserSkill.skill_name.ilike(skill_in.skill_name)
    ).first()

    if existing:
        existing.proficiency = skill_in.proficiency
        existing.years_experience = skill_in.years_experience
        existing.availability_hours_per_week = skill_in.availability_hours_per_week
        existing.current_workload = skill_in.current_workload
        existing.preferred_roles = skill_in.preferred_roles
        db.commit()
        db.refresh(existing)
        return existing

    new_skill = UserSkill(
        user_id=current_user.id,
        skill_name=skill_in.skill_name,
        proficiency=skill_in.proficiency,
        years_experience=skill_in.years_experience,
        availability_hours_per_week=skill_in.availability_hours_per_week,
        current_workload=skill_in.current_workload,
        preferred_roles=skill_in.preferred_roles
    )
    db.add(new_skill)
    db.commit()
    db.refresh(new_skill)
    return new_skill

@router.delete("/me/skills/{skill_id}")
def delete_my_skill(
    skill_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    skill = db.query(UserSkill).filter(
        UserSkill.id == skill_id,
        UserSkill.user_id == current_user.id
    ).first()
    if not skill:
        raise HTTPException(status_code=404, detail="Skill entry not found")
    db.delete(skill)
    db.commit()
    return {"message": "Skill deleted successfully"}

