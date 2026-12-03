from pydantic import BaseModel, Field


class CatchupRequest(BaseModel):
    from_over: int = Field(ge=0, le=20)
    to_over: int = Field(ge=1, le=20)


class AssistantRequest(BaseModel):
    question: str = Field(min_length=2, max_length=500)


class SimulationControl(BaseModel):
    paused: bool
