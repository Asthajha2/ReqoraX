from pydantic import BaseModel, EmailStr, Field, ConfigDict
from typing import Any

class SignupIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

class UserOut(BaseModel):
    id: str
    name: str
    email: EmailStr
    position: str = ""
    bio: str = ""
    avatar_data: str | None = None
    pin_enabled: bool = False
    model_config = ConfigDict(from_attributes=True)

class AuthOut(BaseModel):
    token: str
    user: UserOut

class AnalyseIn(BaseModel):
    text: str = Field(min_length=1, max_length=4000)

class ReconcileIn(BaseModel):
    reply: str = Field(min_length=1, max_length=10000)

class ReviewSaveIn(BaseModel):
    review: dict[str, Any]
    outs: dict[str, Any] = Field(default_factory=dict)
    dirty: dict[str, Any] = Field(default_factory=dict)
    draft: str = ""
    replyDraft: str = ""
