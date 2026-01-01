from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime

class PersonBase(BaseModel):
    name: str
    spouse_name: Optional[str] = None
    birth_date: Optional[str] = None
    death_date: Optional[str] = None
    birth_place: Optional[str] = None
    death_place: Optional[str] = None
    description: Optional[str] = None
    parent_id: Optional[int] = None
    genealogy_id: Optional[int] = None

class PersonCreate(PersonBase):
    pass

class PersonResponse(PersonBase):
    id: int

    class Config:
        from_attributes = True

class GenealogyBase(BaseModel):
    name: str
    description: Optional[str] = None

class GenealogyCreate(GenealogyBase):
    pass

class GenealogyResponse(GenealogyBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class BatchUpdateItem(BaseModel):
    person_id: int
    name: Optional[str] = None
    spouse_name: Optional[str] = None
    birth_date: Optional[str] = None
    death_date: Optional[str] = None
    birth_place: Optional[str] = None
    death_place: Optional[str] = None
    description: Optional[str] = None
    parent_id: Optional[int] = None
    genealogy_id: Optional[int] = None

class BatchUpdateRequest(BaseModel):
    updates: List[BatchUpdateItem]

class BatchUpdateResponse(BaseModel):
    updated_count: int
    errors: List[Dict[str, Any]] = []

class GlobalSearchRequest(BaseModel):
    query: Optional[str] = None
    year_from: Optional[int] = None
    year_to: Optional[int] = None
    location: Optional[str] = None

class GlobalSearchResult(BaseModel):
    person_id: int
    person_name: str
    spouse_name: Optional[str] = None
    birth_date: Optional[str] = None
    death_date: Optional[str] = None
    birth_place: Optional[str] = None
    death_place: Optional[str] = None
    genealogy_id: int
    genealogy_name: str

    class Config:
        from_attributes = True

