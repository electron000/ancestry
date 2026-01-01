from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_
from typing import List, Dict, Any, Optional
from datetime import datetime
import re
import models
import schemas
from database import engine, get_db

app = FastAPI(title="Ancestry Tracking API")

# In-memory history storage (in production, use Redis or database)
history_store: Dict[str, List[Dict[str, Any]]] = {}

@app.on_event("startup")
async def startup_event():
    # Create database tables
    models.Base.metadata.create_all(bind=engine)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- SEARCH ENDPOINT (FIXED) ---
@app.get("/search")
def search_global(
    query: str = None, 
    year_from: int = None, 
    year_to: int = None, 
    location: str = None, 
    db: Session = Depends(get_db)
):
    """
    Search endpoint matching the React frontend GET request.
    """
    if not query and not location and not year_from and not year_to:
        return []

    # Start with a base query joining Person and Genealogy
    sql_query = db.query(models.Person, models.Genealogy).join(
        models.Genealogy, models.Person.genealogy_id == models.Genealogy.id
    )

    # Apply filters based on what the user typed
    if query:
        search_term = f"%{query}%"
        sql_query = sql_query.filter(
            or_(
                models.Person.name.ilike(search_term),
                models.Person.description.ilike(search_term),
                models.Genealogy.name.ilike(search_term)
            )
        )
    
    if location:
        loc_term = f"%{location}%"
        sql_query = sql_query.filter(
            or_(
                models.Person.birth_place.ilike(loc_term),
                models.Person.death_place.ilike(loc_term)
            )
        )

    if year_from:
        sql_query = sql_query.filter(models.Person.birth_date >= f"{year_from}-01-01")
    
    if year_to:
        sql_query = sql_query.filter(models.Person.birth_date <= f"{year_to}-12-31")

    # Limit results to prevent overwhelming the frontend
    results = sql_query.limit(50).all()

    # Format the results to match exactly what GenealogyList.jsx expects
    formatted_results = []
    for person, genealogy in results:
        formatted_results.append({
            "person_id": person.id,
            "person_name": person.name,
            "genealogy_id": genealogy.id,
            "genealogy_name": genealogy.name,
            "spouse_name": person.spouse_name,
            "birth_date": person.birth_date,
            "birth_place": person.birth_place,
            "death_date": person.death_date,
            "death_place": person.death_place
        })
    
    return formatted_results

@app.post("/persons", response_model=schemas.PersonResponse)
def create_person(person: schemas.PersonCreate, session_id: Optional[str] = Query(None), db: Session = Depends(get_db)):
    try:
        # Clean empty strings to None
        person_data = person.model_dump()
        for key, value in person_data.items():
            if value == "":
                person_data[key] = None
        
        db_person = models.Person(**person_data)
        db.add(db_person)
        db.commit()
        db.refresh(db_person)
        
        # Add to history if session_id provided
        if session_id:
            if session_id not in history_store:
                history_store[session_id] = []
            history_store[session_id].append({
                "type": "add",
                "person_id": db_person.id,
                "person_data": {
                    "id": db_person.id,
                    "name": db_person.name,
                    "spouse_name": db_person.spouse_name,
                    "birth_date": db_person.birth_date,
                    "death_date": db_person.death_date,
                    "birth_place": db_person.birth_place,
                    "death_place": db_person.death_place,
                    "description": db_person.description,
                    "parent_id": db_person.parent_id,
                }
            })
        
        return db_person
    except Exception as e:
        db.rollback()
        print(f"Error creating person: {str(e)}")
        raise HTTPException(status_code=400, detail=f"Error creating person: {str(e)}")

@app.post("/persons/batch-update", response_model=schemas.BatchUpdateResponse)
def batch_update_persons(batch_request: schemas.BatchUpdateRequest, db: Session = Depends(get_db)):
    """Batch update multiple persons"""
    updated_count = 0
    errors = []
    
    for update_item in batch_request.updates:
        try:
            person = db.query(models.Person).filter(models.Person.id == update_item.person_id).first()
            if not person:
                errors.append({"person_id": update_item.person_id, "error": "Person not found"})
                continue
            
            # Update fields
            update_data = update_item.model_dump(exclude={'person_id'}, exclude_none=True)
            for key, value in update_data.items():
                if value == "":
                    value = None
                setattr(person, key, value)
            
            updated_count += 1
        except Exception as e:
            errors.append({"person_id": update_item.person_id, "error": str(e)})
    
    db.commit()
    return {"updated_count": updated_count, "errors": errors}

@app.get("/persons", response_model=List[schemas.PersonResponse])
def get_persons(db: Session = Depends(get_db)):
    persons = db.query(models.Person).all()
    return persons

@app.get("/tree", response_model=List[schemas.PersonResponse])
def get_tree(db: Session = Depends(get_db)):
    """
    Returns all persons in a flat list format suitable for frontend transformation.
    The parent_id field indicates relationships.
    """
    persons = db.query(models.Person).all()
    return persons

@app.get("/persons/{person_id}", response_model=schemas.PersonResponse)
def get_person(person_id: int, db: Session = Depends(get_db)):
    person = db.query(models.Person).filter(models.Person.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Person not found")
    return person

@app.put("/persons/{person_id}", response_model=schemas.PersonResponse)
def update_person(person_id: int, person: schemas.PersonCreate, session_id: Optional[str] = Query(None), db: Session = Depends(get_db)):
    db_person = db.query(models.Person).filter(models.Person.id == person_id).first()
    if not db_person:
        raise HTTPException(status_code=404, detail="Person not found")
    
    # Store old data for history
    old_data = {
        "id": db_person.id,
        "name": db_person.name,
        "spouse_name": db_person.spouse_name,
        "birth_date": db_person.birth_date,
        "death_date": db_person.death_date,
        "birth_place": db_person.birth_place,
        "death_place": db_person.death_place,
        "description": db_person.description,
        "parent_id": db_person.parent_id,
    }
    
    for key, value in person.model_dump().items():
        setattr(db_person, key, value)
    
    db.commit()
    db.refresh(db_person)
    
    # Add to history if session_id provided
    if session_id:
        if session_id not in history_store:
            history_store[session_id] = []
        history_store[session_id].append({
            "type": "update",
            "person_id": person_id,
            "old_data": old_data,
            "new_data": person.model_dump()
        })
    
    return db_person

def delete_person_recursive(person_id: int, db: Session, deleted_persons: list = None):
    """
    Recursively delete a person and all their descendants.
    Returns list of all deleted person IDs.
    """
    if deleted_persons is None:
        deleted_persons = []
    
    # Find all direct children of this person
    children = db.query(models.Person).filter(models.Person.parent_id == person_id).all()
    
    # Recursively delete all children first
    for child in children:
        delete_person_recursive(child.id, db, deleted_persons)
    
    # Now delete the person itself
    db_person = db.query(models.Person).filter(models.Person.id == person_id).first()
    if db_person:
        deleted_persons.append({
            "id": db_person.id,
            "name": db_person.name,
            "spouse_name": db_person.spouse_name,
            "birth_date": db_person.birth_date,
            "death_date": db_person.death_date,
            "birth_place": db_person.birth_place,
            "death_place": db_person.death_place,
            "description": db_person.description,
            "parent_id": db_person.parent_id,
        })
        db.delete(db_person)
    
    return deleted_persons

@app.delete("/persons/{person_id}")
def delete_person(person_id: int, session_id: Optional[str] = Query(None), db: Session = Depends(get_db)):
    db_person = db.query(models.Person).filter(models.Person.id == person_id).first()
    if not db_person:
        raise HTTPException(status_code=404, detail="Person not found")
    
    # Store original person data for history
    person_data = {
        "id": db_person.id,
        "name": db_person.name,
        "spouse_name": db_person.spouse_name,
        "birth_date": db_person.birth_date,
        "death_date": db_person.death_date,
        "birth_place": db_person.birth_place,
        "death_place": db_person.death_place,
        "description": db_person.description,
        "parent_id": db_person.parent_id,
    }
    
    # Recursively delete person and all descendants
    deleted_persons = delete_person_recursive(person_id, db)
    db.commit()
    
    # Add to history if session_id provided
    if session_id:
        if session_id not in history_store:
            history_store[session_id] = []
        # Add all deleted persons to history
        for deleted_person in deleted_persons:
            history_store[session_id].append({
                "type": "delete",
                "person_id": deleted_person["id"],
                "person_data": deleted_person
            })
    
    deleted_count = len(deleted_persons)
    return {
        "message": f"Person and {deleted_count - 1} descendant(s) deleted successfully" if deleted_count > 1 else "Person deleted successfully",
        "deleted_count": deleted_count
    }

@app.get("/history/{session_id}")
def get_history(session_id: str):
    """Get history for a session"""
    return {"history": history_store.get(session_id, [])}

@app.post("/history/{session_id}/clear")
def clear_history(session_id: str):
    """Clear history for a session"""
    if session_id in history_store:
        history_store[session_id] = []
    return {"message": "History cleared"}

@app.get("/genealogies", response_model=List[schemas.GenealogyResponse])
def get_genealogies(db: Session = Depends(get_db)):
    """Get all genealogies"""
    genealogies = db.query(models.Genealogy).order_by(models.Genealogy.updated_at.desc()).all()
    return genealogies

@app.get("/genealogies/{genealogy_id}", response_model=schemas.GenealogyResponse)
def get_genealogy(genealogy_id: int, db: Session = Depends(get_db)):
    """Get a specific genealogy"""
    genealogy = db.query(models.Genealogy).filter(models.Genealogy.id == genealogy_id).first()
    if not genealogy:
        raise HTTPException(status_code=404, detail="Genealogy not found")
    return genealogy

@app.post("/genealogies", response_model=schemas.GenealogyResponse)
def create_genealogy(genealogy: schemas.GenealogyCreate, db: Session = Depends(get_db)):
    """Create a new genealogy"""
    try:
        genealogy_data = genealogy.model_dump()
        # Clean empty strings to None
        if genealogy_data.get("description") == "":
            genealogy_data["description"] = None
            
        db_genealogy = models.Genealogy(**genealogy_data)
        db.add(db_genealogy)
        db.commit()
        db.refresh(db_genealogy)
        return db_genealogy
    except Exception as e:
        db.rollback()
        print(f"Error creating genealogy: {str(e)}")
        raise HTTPException(status_code=400, detail=f"Error creating genealogy: {str(e)}")

@app.post("/genealogies/{genealogy_id}/save")
def save_genealogy(genealogy_id: int, db: Session = Depends(get_db)):
    """Save current persons to a genealogy"""
    genealogy = db.query(models.Genealogy).filter(models.Genealogy.id == genealogy_id).first()
    if not genealogy:
        raise HTTPException(status_code=404, detail="Genealogy not found")
    
    # Get all persons and associate them with this genealogy
    persons = db.query(models.Person).filter(models.Person.genealogy_id.is_(None)).all()
    for person in persons:
        person.genealogy_id = genealogy_id
    
    genealogy.updated_at = datetime.utcnow()
    db.commit()
    return {"message": f"Genealogy saved with {len(persons)} persons"}

@app.post("/genealogies/save-new")
def save_new_genealogy(genealogy: schemas.GenealogyCreate, db: Session = Depends(get_db)):
    """Create a new genealogy and save current persons to it"""
    # Create genealogy
    db_genealogy = models.Genealogy(**genealogy.model_dump())
    db.add(db_genealogy)
    db.flush()  # Get the ID without committing
    
    # Get all persons without genealogy_id and associate them
    persons = db.query(models.Person).filter(models.Person.genealogy_id.is_(None)).all()
    for person in persons:
        person.genealogy_id = db_genealogy.id
    
    db.commit()
    db.refresh(db_genealogy)
    return {"message": f"Genealogy '{genealogy.name}' saved with {len(persons)} persons", "genealogy": db_genealogy}

@app.get("/genealogies/{genealogy_id}/tree", response_model=List[schemas.PersonResponse])
def get_genealogy_tree(genealogy_id: int, db: Session = Depends(get_db)):
    """Get all persons for a specific genealogy"""
    persons = db.query(models.Person).filter(models.Person.genealogy_id == genealogy_id).all()
    return persons

@app.delete("/genealogies/{genealogy_id}")
def delete_genealogy(genealogy_id: int, db: Session = Depends(get_db)):
    """Delete a genealogy and all its persons"""
    genealogy = db.query(models.Genealogy).filter(models.Genealogy.id == genealogy_id).first()
    if not genealogy:
        raise HTTPException(status_code=404, detail="Genealogy not found")
    
    db.delete(genealogy)
    db.commit()
    return {"message": "Genealogy deleted successfully"}

# @app.post("/search/global", response_model=List[schemas.GlobalSearchResult])
# def global_search(search_request: schemas.GlobalSearchRequest, db: Session = Depends(get_db)):
#     """
#     Global search across persons and genealogies with filters.
#     """
#     # Start with a query joining Person and Genealogy
#     query = db.query(
#         models.Person,
#         models.Genealogy
#     ).join(
#         models.Genealogy,
#         models.Person.genealogy_id == models.Genealogy.id
#     )
    
#     # Apply query filter (search in person name or genealogy name)
#     if search_request.query:
#         search_term = f"%{search_request.query}%"
#         query = query.filter(
#             or_(
#                 models.Person.name.ilike(search_term),
#                 models.Genealogy.name.ilike(search_term)
#             )
#         )
    
#     # Apply location filter (birth_place or death_place)
#     if search_request.location:
#         location_term = f"%{search_request.location}%"
#         query = query.filter(
#             or_(
#                 models.Person.birth_place.ilike(location_term),
#                 models.Person.death_place.ilike(location_term)
#             )
#         )
    
#     # Get all results first to filter by year
#     results = query.all()
    
#     # Filter by year range if provided
#     filtered_results = []
#     for person, genealogy in results:
#         # Parse year from birth_date string
#         birth_year = None
#         if person.birth_date:
#             # Try to extract year from various date formats
#             year_match = re.search(r'\b(19|20)\d{2}\b', person.birth_date)
#             if year_match:
#                 birth_year = int(year_match.group())
        
#         # Apply year filters
#         if search_request.year_from is not None:
#             if birth_year is None or birth_year < search_request.year_from:
#                 continue
        
#         if search_request.year_to is not None:
#             if birth_year is None or birth_year > search_request.year_to:
#                 continue
        
#         filtered_results.append({
#             "person_id": person.id,
#             "person_name": person.name,
#             "spouse_name": person.spouse_name,
#             "birth_date": person.birth_date,
#             "death_date": person.death_date,
#             "birth_place": person.birth_place,
#             "death_place": person.death_place,
#             "genealogy_id": genealogy.id,
#             "genealogy_name": genealogy.name
#         })
    
#     return filtered_results

@app.get("/")
def root():
    return {"message": "Ancestry Tracking API is running"}

