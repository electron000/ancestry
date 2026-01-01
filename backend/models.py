from sqlalchemy import Column, Integer, String, Text, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base

class Person(Base):
    __tablename__ = "persons"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    spouse_name = Column(String, nullable=True)
    birth_date = Column(String, nullable=True)
    death_date = Column(String, nullable=True)
    birth_place = Column(String, nullable=True)
    death_place = Column(String, nullable=True)
    description = Column(Text, nullable=True)
    parent_id = Column(Integer, ForeignKey("persons.id"), nullable=True)
    genealogy_id = Column(Integer, ForeignKey("genealogies.id"), nullable=True)

    # Relationship for children with cascade delete
    children = relationship("Person", backref="parent", remote_side=[id], cascade="all, delete")

class Genealogy(Base):
    __tablename__ = "genealogies"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationship to persons
    persons = relationship("Person", backref="genealogy", cascade="all, delete")

