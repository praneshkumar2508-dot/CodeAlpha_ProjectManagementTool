from enum import Enum

class SystemRole(str, Enum):
    ADMIN = "ADMIN"
    PROJECT_MANAGER = "PROJECT_MANAGER"
    TEAM_MEMBER = "TEAM_MEMBER"

class ProjectRole(str, Enum):
    MANAGER = "MANAGER"
    LEAD = "LEAD"
    CONTRIBUTOR = "CONTRIBUTOR"
    VIEWER = "VIEWER"

def can_manage_project(user_role: str, project_role: str = None) -> bool:
    if user_role == SystemRole.ADMIN:
        return True
    if user_role == SystemRole.PROJECT_MANAGER and (project_role in [ProjectRole.MANAGER, ProjectRole.LEAD] or project_role is None):
        return True
    return project_role in [ProjectRole.MANAGER, ProjectRole.LEAD]

def can_edit_task(user_id: int, user_role: str, task_assignee_id: int = None, project_role: str = None) -> bool:
    if user_role == SystemRole.ADMIN:
        return True
    if user_role == SystemRole.PROJECT_MANAGER and project_role in [ProjectRole.MANAGER, ProjectRole.LEAD]:
        return True
    if task_assignee_id and task_assignee_id == user_id:
        return True
    return False

