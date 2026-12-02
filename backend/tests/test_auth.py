import pytest
import uuid
from app.models.models import User
from app.schemas.schemas import UserCreate, UserLogin, UserUpdate
from app.routers.auth import register, login_json, get_me, update_me
from app.security.jwt import decode_access_token

def test_user_registration_and_login_flow(db_session):
    unique_suffix = uuid.uuid4().hex[:6]
    test_email = f"user_{unique_suffix}@teamflow.ai"
    test_username = f"user_{unique_suffix}"

    user_in = UserCreate(
        email=test_email,
        username=test_username,
        full_name="Test Developer",
        password="securepassword123",
        role="TEAM_MEMBER",
        department="Engineering",
        bio="Test developer bio"
    )

    # 1. Register user
    reg_response = register(user_in=user_in, db=db_session)
    assert reg_response["access_token"]
    assert reg_response["user"].email == test_email
    assert reg_response["user"].role == "TEAM_MEMBER"

    token_payload = decode_access_token(reg_response["access_token"])
    assert token_payload is not None
    assert int(token_payload["sub"]) == reg_response["user"].id

    # 2. Login user
    login_in = UserLogin(email=test_email, password="securepassword123")
    login_response = login_json(creds=login_in, db=db_session)
    assert login_response["access_token"]
    assert login_response["user"].username == test_username

    # 3. Get profile
    current_user = login_response["user"]
    me_user = get_me(current_user=current_user)
    assert me_user.full_name == "Test Developer"

    # 4. Update profile
    update_in = UserUpdate(bio="Updated bio information", department="AI Systems")
    updated_user = update_me(user_update=update_in, current_user=current_user, db=db_session)
    assert updated_user.bio == "Updated bio information"
    assert updated_user.department == "AI Systems"
