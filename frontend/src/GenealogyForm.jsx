import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  FaPlus,
  FaTrash,
  FaArrowLeft,
  FaEye,
  FaSave,
  FaTimes,
  FaEdit,
} from "react-icons/fa";
import {
  createGenealogy,
  createPerson,
  getGenealogy,
  getGenealogyTree,
  deletePerson as deletePersonAPI,
  batchUpdatePersons,
} from "./api";
import { batchUpdateManager } from "./utils/batchUpdate";
import useGenealogyStore from "./store/genealogyStore";
import "./GenealogyForm.css";

function GenealogyForm() {
  const navigate = useNavigate();
  const { genealogyId } = useParams();
  const isEditMode = !!genealogyId;
  const [loading, setLoading] = useState(isEditMode);
  const [genealogyData, setGenealogyData] = useState({
    name: "",
    description: "",
  });
  const [persons, setPersons] = useState([]);
  const [nextId, setNextId] = useState(1);
  const [showChildModal, setShowChildModal] = useState(false);
  const [currentParentId, setCurrentParentId] = useState(null);
  const [saving, setSaving] = useState(false);
  const updateTimeoutsRef = useRef(new Map()); // Track debounce timeouts per person

  // Use Zustand store for view stack
  const {
    viewStack,
    navigateToPerson,
    navigateBack,
    setDraftPerson,
    clearDraftPerson,
    clearAllDrafts,
    getPendingDraftCount,
    isDirty,
  } = useGenealogyStore();
  const [childFormData, setChildFormData] = useState({
    name: "",
    spouse_name: "",
    birth_date: "",
    death_date: "",
    birth_place: "",
    death_place: "",
    description: "",
  });

  useEffect(() => {
    if (isEditMode && genealogyId) {
      loadGenealogyData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [genealogyId, isEditMode]);

  useEffect(() => {
    // Setup batch update callback
    batchUpdateManager.setUpdateCallback(async (updates) => {
      if (updates.length === 0) return;
      setSaving(true);
      try {
        await batchUpdatePersons(updates);
        // Clear drafts after successful save
        updates.forEach(([personId]) => {
          clearDraftPerson(personId);
        });
      } catch (error) {
        console.error("Batch update failed:", error);
        throw error;
      } finally {
        setSaving(false);
      }
    });

    // Cleanup on unmount
    return () => {
      batchUpdateManager.clear();
    };
  }, [clearDraftPerson]);

  const loadGenealogyData = async () => {
    try {
      setLoading(true);
      const [genealogy, personsData] = await Promise.all([
        getGenealogy(parseInt(genealogyId)),
        getGenealogyTree(parseInt(genealogyId)),
      ]);

      setGenealogyData({
        name: genealogy.name,
        description: genealogy.description || "",
      });

      // Convert persons data to form format
      const formPersons = personsData.map((person) => ({
        id: person.id,
        name: person.name,
        spouse_name: person.spouse_name || "",
        birth_date: person.birth_date || "",
        death_date: person.death_date || "",
        birth_place: person.birth_place || "",
        death_place: person.death_place || "",
        description: person.description || "",
        parent_id: person.parent_id,
        children: [],
      }));

      setPersons(formPersons);
      // Set nextId to be higher than any existing person ID
      const maxId =
        formPersons.length > 0
          ? Math.max(
              ...formPersons.map((p) =>
                typeof p.id === "string"
                  ? parseInt(p.id.replace("temp-", "")) || 0
                  : p.id
              )
            )
          : 0;
      setNextId(maxId + 1);
    } catch (error) {
      console.error("Error loading genealogy:", error);
      alert("Failed to load genealogy. Please try again.");
      navigate("/genealogies");
    } finally {
      setLoading(false);
    }
  };

  const handleGenealogyChange = (e) => {
    setGenealogyData({
      ...genealogyData,
      [e.target.name]: e.target.value,
    });
  };

  const getCurrentViewPerson = () => {
    if (viewStack.length === 0) return null;
    const personId = viewStack[viewStack.length - 1];
    return persons.find(
      (p) =>
        p.id === personId ||
        (typeof p.id === "number" &&
          typeof personId === "number" &&
          p.id === personId)
    );
  };

  const [editingPersonId, setEditingPersonId] = useState(null);

  const openChildModal = (parentId) => {
    setCurrentParentId(parentId);
    setEditingPersonId(null);
    setChildFormData({
      name: "",
      spouse_name: "",
      birth_date: "",
      death_date: "",
      birth_place: "",
      death_place: "",
      description: "",
    });
    setShowChildModal(true);
  };

  // const openEditModal = (person) => {
  //   setCurrentParentId(person.parent_id);
  //   setEditingPersonId(person.id);
  //   setChildFormData({
  //     name: person.name || "",
  //     spouse_name: person.spouse_name || "",
  //     birth_date: person.birth_date || "",
  //     death_date: person.death_date || "",
  //     birth_place: person.birth_place || "",
  //     death_place: person.death_place || "",
  //     description: person.description || "",
  //   });
  //   setShowChildModal(true);
  // };

  const closeChildModal = () => {
    setShowChildModal(false);
    setCurrentParentId(null);
    setEditingPersonId(null);
    setChildFormData({
      name: "",
      spouse_name: "",
      birth_date: "",
      death_date: "",
      birth_place: "",
      death_place: "",
      description: "",
    });
  };

  const handleChildFormChange = (e) => {
    setChildFormData({
      ...childFormData,
      [e.target.name]: e.target.value,
    });
  };

  const addChild = async () => {
    if (!childFormData.name.trim()) {
      alert("Child name is required");
      return;
    }

    // If editing, update existing person
    if (editingPersonId) {
      const updatedPersons = persons.map((person) =>
        person.id === editingPersonId
          ? {
              ...person,
              name: childFormData.name.trim(),
              spouse_name: childFormData.spouse_name,
              birth_date: childFormData.birth_date,
              death_date: childFormData.death_date,
              birth_place: childFormData.birth_place,
              death_place: childFormData.death_place,
              description: childFormData.description,
            }
          : person
      );
      setPersons(updatedPersons);

      // If editing existing genealogy, use batch update manager
      if (isEditMode && typeof editingPersonId === "number") {
        const person = updatedPersons.find((p) => p.id === editingPersonId);
        if (person) {
          const cleanValue = (val) =>
            val === "" || val === null || val === undefined ? null : val;
          const draftData = {
            name: person.name.trim(),
            spouse_name: cleanValue(person.spouse_name),
            birth_date: cleanValue(person.birth_date),
            death_date: cleanValue(person.death_date),
            birth_place: cleanValue(person.birth_place),
            death_place: cleanValue(person.death_place),
            description: cleanValue(person.description),
            parent_id: person.parent_id,
            genealogy_id: parseInt(genealogyId),
          };

          setDraftPerson(editingPersonId, draftData);
          batchUpdateManager.addUpdate(editingPersonId, draftData);
        }
      }
      closeChildModal();
      return;
    }

    if (isEditMode) {
      // Save directly to backend for existing genealogy
      try {
        const cleanValue = (val) =>
          val === "" || val === null || val === undefined ? null : val;
        const personData = {
          name: childFormData.name.trim(),
          spouse_name: cleanValue(childFormData.spouse_name),
          birth_date: cleanValue(childFormData.birth_date),
          death_date: cleanValue(childFormData.death_date),
          birth_place: cleanValue(childFormData.birth_place),
          death_place: cleanValue(childFormData.death_place),
          description: cleanValue(childFormData.description),
          parent_id: currentParentId,
          genealogy_id: parseInt(genealogyId),
        };

        const createdPerson = await createPerson(personData);
        setPersons([
          ...persons,
          {
            id: createdPerson.id,
            name: createdPerson.name,
            spouse_name: createdPerson.spouse_name || "",
            birth_date: createdPerson.birth_date || "",
            death_date: createdPerson.death_date || "",
            birth_place: createdPerson.birth_place || "",
            death_place: createdPerson.death_place || "",
            description: createdPerson.description || "",
            parent_id: createdPerson.parent_id,
            children: [],
          },
        ]);
        closeChildModal();
      } catch (error) {
        console.error("Error adding child:", error);
        alert("Failed to add child. Please try again.");
      }
    } else {
      // For new genealogy, use temp IDs
      const newPerson = {
        id: `temp-${nextId}`,
        name: childFormData.name,
        spouse_name: childFormData.spouse_name,
        birth_date: childFormData.birth_date,
        death_date: childFormData.death_date,
        birth_place: childFormData.birth_place,
        death_place: childFormData.death_place,
        description: childFormData.description,
        parent_id: currentParentId,
        children: [],
      };
      setPersons([...persons, newPerson]);
      setNextId(nextId + 1);
      closeChildModal();
    }
  };

  const updatePerson = (id, field, value) => {
    const updatedPersons = persons.map((person) =>
      person.id === id ? { ...person, [field]: value } : person
    );
    setPersons(updatedPersons);

    // If editing existing genealogy, use batch update manager
    if (isEditMode && typeof id === "number") {
      const person = updatedPersons.find((p) => p.id === id);
      if (person) {
        // Clear existing timeout for this person
        const existingTimeout = updateTimeoutsRef.current.get(id);
        if (existingTimeout) {
          clearTimeout(existingTimeout);
        }

        // Store in draft state
        const cleanValue = (val) =>
          val === "" || val === null || val === undefined ? null : val;
        const draftData = {
          name: person.name.trim(),
          spouse_name: cleanValue(person.spouse_name),
          birth_date: cleanValue(person.birth_date),
          death_date: cleanValue(person.death_date),
          birth_place: cleanValue(person.birth_place),
          death_place: cleanValue(person.death_place),
          description: cleanValue(person.description),
          parent_id: person.parent_id,
          genealogy_id: parseInt(genealogyId),
        };

        setDraftPerson(id, draftData);

        // Add to batch update manager (it handles debouncing)
        batchUpdateManager.addUpdate(id, draftData);
      }
    }
  };

  const handleSaveDrafts = async () => {
    await batchUpdateManager.flush();
    clearAllDrafts();
  };

  const deletePerson = async (id) => {
    if (isEditMode && typeof id === "number") {
      // Delete from backend
      try {
        await deletePersonAPI(id);
        // Remove person and all their children recursively from state
        const removePersonAndChildren = (personId) => {
          const children = persons.filter((p) => p.parent_id === personId);
          children.forEach((child) => {
            removePersonAndChildren(child.id);
          });
          setPersons((prevPersons) =>
            prevPersons.filter((p) => p.id !== personId)
          );
        };
        removePersonAndChildren(id);
      } catch (error) {
        console.error("Error deleting person:", error);
        alert("Failed to delete person. Please try again.");
      }
    } else {
      // Remove person and all their children recursively (for new genealogy)
      const removePersonAndChildren = (personId) => {
        const children = persons.filter((p) => p.parent_id === personId);
        children.forEach((child) => {
          removePersonAndChildren(child.id);
        });
        setPersons((prevPersons) =>
          prevPersons.filter((p) => p.id !== personId)
        );
      };
      removePersonAndChildren(id);
    }
  };

  const getDirectChildren = (parentId) => {
    return persons.filter((p) => p.parent_id === parentId);
  };

  const getGenerations = (parentId) => {
    const generations = [];
    let currentGen = getDirectChildren(parentId);
    let level = 0;

    while (currentGen.length > 0) {
      generations.push({ level, persons: currentGen });
      // Get children of current generation
      const nextGen = [];
      currentGen.forEach((person) => {
        const children = getDirectChildren(person.id);
        nextGen.push(...children);
      });
      currentGen = nextGen;
      level++;
    }

    return generations;
  };

  const renderPersonCard = (
    person,
    isClickable = true,
    showEditDelete = false
  ) => {
    const children = getDirectChildren(person.id);

    return (
      <div key={person.id} className="person-card">
        <div className="person-card-header">
          <div className="person-name-row">
            <h4 className="person-name">
              {person.name || `Person ${person.id}`}
            </h4>
            {showEditDelete && (
              <div className="person-name-actions">
                <button
                  type="button"
                  className="edit-person-icon-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateToPerson(person.id);
                  }}
                  title="View/Edit"
                >
                  <FaEdit />
                </button>
                <button
                  type="button"
                  className="delete-person-icon-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (
                      window.confirm(
                        `Are you sure you want to delete ${
                          person.name || "this person"
                        }?`
                      )
                    ) {
                      deletePerson(person.id);
                    }
                  }}
                  title="Delete"
                >
                  <FaTrash />
                </button>
              </div>
            )}
          </div>
          {person.spouse_name && (
            <div className="person-spouse">Spouse: {person.spouse_name}</div>
          )}
        </div>
        <div className="person-card-info">
          {person.birth_date && <div>Born: {person.birth_date}</div>}
          {person.death_date && <div>Died: {person.death_date}</div>}
          {children.length > 0 && (
            <div className="children-count">
              {children.length} child{children.length !== 1 ? "ren" : ""}
            </div>
          )}
        </div>
        <div className="person-card-actions">
          {isClickable && children.length > 0 && (
            <button
              type="button"
              className="view-children-btn"
              onClick={() => navigateToPerson(person.id)}
            >
              View Children ({children.length})
            </button>
          )}
          {isEditMode && typeof person.id === "number" && (
            <button
              type="button"
              className="view-tree-btn"
              onClick={() => {
                const personId = person.id;
                navigate(`/tree/${genealogyId}?personId=${personId}`);
              }}
              title="View Tree"
            >
              <FaEye /> View Tree
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderPersonDetail = (person) => {
    return (
      <div className="person-detail-card">
        <div className="person-detail-header">
          <h2>{person.name || `Person ${person.id}`}</h2>
          <div className="person-detail-actions">
            <button
              type="button"
              className="add-child-detail-btn"
              onClick={() => openChildModal(person.id)}
              title="Add Child"
            >
              <FaPlus /> Add Child
            </button>
            {isEditMode && typeof person.id === "number" && (
              <button
                type="button"
                className="view-tree-detail-btn"
                onClick={() => {
                  const personId = person.id;
                  navigate(`/tree/${genealogyId}?personId=${personId}`);
                }}
                title="View Tree"
              >
                <FaEye /> View Tree
              </button>
            )}
            <button
              type="button"
              className="delete-person-btn"
              onClick={() => {
                deletePerson(person.id);
                if (viewStack.includes(person.id)) {
                  navigateBack();
                }
              }}
              title="Delete"
            >
              <FaTrash />
            </button>
          </div>
        </div>

        <div className="person-detail-fields">
          <div className="form-row">
            <div className="form-field">
              <label>Name *</label>
              <input
                type="text"
                value={person.name}
                onChange={(e) =>
                  updatePerson(person.id, "name", e.target.value)
                }
                placeholder="Enter name"
                required
              />
            </div>
            <div className="form-field">
              <label>Spouse Name</label>
              <input
                type="text"
                value={person.spouse_name || ""}
                onChange={(e) =>
                  updatePerson(person.id, "spouse_name", e.target.value)
                }
                placeholder="Enter spouse name"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-field">
              <label>Birth Date</label>
              <input
                type="date"
                value={person.birth_date || ""}
                onChange={(e) =>
                  updatePerson(person.id, "birth_date", e.target.value)
                }
              />
            </div>
            <div className="form-field">
              <label>Death Date</label>
              <input
                type="date"
                value={person.death_date || ""}
                onChange={(e) =>
                  updatePerson(person.id, "death_date", e.target.value)
                }
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-field">
              <label>Birth Place</label>
              <input
                type="text"
                value={person.birth_place || ""}
                onChange={(e) =>
                  updatePerson(person.id, "birth_place", e.target.value)
                }
                placeholder="Enter birth place"
              />
            </div>
            <div className="form-field">
              <label>Death Place</label>
              <input
                type="text"
                value={person.death_place || ""}
                onChange={(e) =>
                  updatePerson(person.id, "death_place", e.target.value)
                }
                placeholder="Enter death place"
              />
            </div>
          </div>

          <div className="form-field">
            <label>Description</label>
            <textarea
              value={person.description || ""}
              onChange={(e) =>
                updatePerson(person.id, "description", e.target.value)
              }
              placeholder="Enter description"
              rows="2"
            />
          </div>
        </div>
      </div>
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!genealogyData.name.trim()) {
      alert("Genealogy name is required");
      return;
    }

    const rootAncestors = persons.filter((p) => p.parent_id === null);
    if (rootAncestors.length === 0) {
      alert("Please add at least one root ancestor");
      return;
    }

    // Validate all persons have names
    const personsWithoutNames = persons.filter((p) => !p.name.trim());
    if (personsWithoutNames.length > 0) {
      alert("All persons must have a name");
      return;
    }

    try {
      // First create the genealogy
      const genealogy = await createGenealogy(genealogyData);
      console.log("Genealogy created:", genealogy);

      // Create a map to track temp IDs to real IDs
      const idMap = new Map();

      // Helper function to clean empty strings to null
      const cleanValue = (value) => {
        if (value === "" || value === null || value === undefined) {
          return null;
        }
        return value;
      };

      // Helper function to create a person and all their descendants
      const createPersonWithDescendants = async (person, realParentId) => {
        const personData = {
          name: person.name.trim(),
          spouse_name: cleanValue(person.spouse_name),
          birth_date: cleanValue(person.birth_date),
          death_date: cleanValue(person.death_date),
          birth_place: cleanValue(person.birth_place),
          death_place: cleanValue(person.death_place),
          description: cleanValue(person.description),
          parent_id: realParentId,
          genealogy_id: genealogy.id,
        };

        console.log("Creating person:", personData);
        const createdPerson = await createPerson(personData);
        console.log("Person created:", createdPerson);
        idMap.set(person.id, createdPerson.id);

        // Find and create all children
        const children = persons.filter((p) => p.parent_id === person.id);
        for (const child of children) {
          await createPersonWithDescendants(child, createdPerson.id);
        }

        return createdPerson;
      };

      // Create root ancestors first
      for (const root of rootAncestors) {
        await createPersonWithDescendants(root, null);
      }

      alert("Genealogy created successfully!");
      navigate("/genealogies");
    } catch (error) {
      console.error("Error creating genealogy:", error);
      const errorMessage =
        error.response?.data?.detail || error.message || "Unknown error";
      alert(`Failed to create genealogy: ${errorMessage}`);
    }
  };

  if (loading) {
    return (
      <div className="genealogy-form-container">
        <div className="loading-container">Loading genealogy...</div>
      </div>
    );
  }

  return (
    <div className="genealogy-form-container">
      <div className="genealogy-form-header">
        <button className="back-btn" onClick={() => navigate("/genealogies")}>
          <FaArrowLeft /> Back to Genealogies
        </button>
        <h1>{isEditMode ? "Edit Genealogy" : "Create New Genealogy"}</h1>
        <div className="modal-header-actions">
          <button
            type="button"
            className="icon-btn-modal cancel-icon-btn"
            onClick={() => navigate("/genealogies")}
            title="Cancel"
          >
            <FaTimes />
          </button>
          {!isEditMode && (
            <button
              type="submit"
              form="genealogy-form"
              className="icon-btn-modal save-icon-btn"
              title="Create Genealogy"
            >
              <FaSave />
            </button>
          )}
        </div>
      </div>

      <form
        id="genealogy-form"
        onSubmit={handleSubmit}
        className="genealogy-form"
      >
        <div className="genealogy-info-section">
          <h2>Genealogy Information</h2>
          <div className="form-field">
            <label htmlFor="genealogy-name">Genealogy Name *</label>
            <input
              type="text"
              id="genealogy-name"
              name="name"
              value={genealogyData.name}
              onChange={handleGenealogyChange}
              placeholder="e.g., Smith Family Tree"
              required
              disabled={isEditMode}
            />
            {isEditMode && (
              <small style={{ color: "#718096", fontSize: "12px" }}>
                Name cannot be changed
              </small>
            )}
          </div>
          <div className="form-field">
            <label htmlFor="genealogy-description">Description</label>
            <textarea
              id="genealogy-description"
              name="description"
              value={genealogyData.description}
              onChange={handleGenealogyChange}
              placeholder="Optional description of this genealogy"
              rows="3"
              disabled={isEditMode}
            />
            {isEditMode && (
              <small style={{ color: "#718096", fontSize: "12px" }}>
                Description cannot be changed
              </small>
            )}
          </div>
        </div>

        <div className="persons-section">
          <div className="section-header">
            <div className="section-header-left">
              {viewStack.length > 0 && (
                <button
                  type="button"
                  className="back-btn-small"
                  onClick={navigateBack}
                  title="Go back"
                >
                  <FaArrowLeft />
                </button>
              )}
            </div>
            <div className="section-title-group">
              <h2>
                {getCurrentViewPerson()
                  ? `${getCurrentViewPerson().name || "Person"}'s Children`
                  : "Family Members"}
              </h2>
              {isEditMode && isDirty && (
                <span
                  className="draft-indicator"
                  title={`${getPendingDraftCount()} unsaved changes`}
                >
                  {getPendingDraftCount()} unsaved
                </span>
              )}
            </div>
            <div className="section-header-actions">
              {isEditMode && isDirty && (
                <button
                  type="button"
                  className="save-drafts-btn"
                  onClick={handleSaveDrafts}
                  disabled={saving}
                  title="Save all pending changes"
                >
                  <FaSave /> {saving ? "Saving..." : "Save Changes"}
                </button>
              )}
              {!getCurrentViewPerson() && (
                <button
                  type="button"
                  className="add-root-btn"
                  onClick={() => {
                    openChildModal(null);
                  }}
                >
                  <FaPlus /> Add Root Ancestor
                </button>
              )}
            </div>
          </div>

          {(() => {
            const currentViewPerson = getCurrentViewPerson();
            const rootAncestors = persons.filter((p) => p.parent_id === null);

            if (persons.length === 0) {
              return (
                <div className="empty-persons">
                  <p>
                    No family members added yet. Click "Add Root Ancestor" to
                    get started.
                  </p>
                </div>
              );
            }

            if (currentViewPerson) {
              // Show detail view of current person and ONLY their direct children
              const directChildren = getDirectChildren(currentViewPerson.id);

              return (
                <div className="person-view-container">
                  {renderPersonDetail(currentViewPerson)}

                  {directChildren.length > 0 ? (
                    <div className="generations-container">
                      <h3>Direct Children ({directChildren.length})</h3>
                      <div className="generation-row">
                        {directChildren.map((child) =>
                          renderPersonCard(child, true, true)
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="empty-children">
                      <p>
                        No children added yet. Click "Add Child" to add
                        children.
                      </p>
                    </div>
                  )}
                </div>
              );
            } else {
              // Root view - show all root ancestors with their generations
              return (
                <div className="root-ancestors-container">
                  {rootAncestors.map((root) => {
                    const generations = getGenerations(root.id);
                    return (
                      <div key={root.id} className="ancestor-branch">
                        {renderPersonDetail(root)}
                        {generations.length > 0 && (
                          <div className="generations-container">
                            {generations.map((gen) => (
                              <div
                                key={gen.level}
                                className="generation-section"
                              >
                                <h3>Generation {gen.level + 1}</h3>
                                <div className="generation-row">
                                  {gen.persons.map((person) =>
                                    renderPersonCard(person, true, true)
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            }
          })()}
        </div>
      </form>

      {/* Child Modal */}
      {showChildModal && (
        <div className="modal-overlay" onClick={closeChildModal}>
          <div
            className="modal-content modal-content-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>{editingPersonId ? "Edit Child" : "Add Child"}</h2>
              <div className="modal-header-actions">
                <button
                  type="button"
                  className="icon-btn-modal cancel-icon-btn"
                  onClick={closeChildModal}
                  title="Cancel"
                >
                  <FaTimes />
                </button>
                <button
                  type="button"
                  className="icon-btn-modal save-icon-btn"
                  onClick={addChild}
                  title={editingPersonId ? "Save Changes" : "Add Child"}
                >
                  <FaSave />
                </button>
              </div>
            </div>
            <div className="modal-body">
              <div className="form-field">
                <label>Name *</label>
                <input
                  type="text"
                  name="name"
                  value={childFormData.name}
                  onChange={handleChildFormChange}
                  placeholder="Enter child name"
                  required
                />
              </div>
              <div className="form-row">
                <div className="form-field">
                  <label>Spouse Name</label>
                  <input
                    type="text"
                    name="spouse_name"
                    value={childFormData.spouse_name}
                    onChange={handleChildFormChange}
                    placeholder="Enter spouse name"
                  />
                </div>
                <div className="form-field">
                  <label>Birth Date</label>
                  <input
                    type="date"
                    name="birth_date"
                    value={childFormData.birth_date}
                    onChange={handleChildFormChange}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-field">
                  <label>Death Date</label>
                  <input
                    type="date"
                    name="death_date"
                    value={childFormData.death_date}
                    onChange={handleChildFormChange}
                  />
                </div>
                <div className="form-field">
                  <label>Birth Place</label>
                  <input
                    type="text"
                    name="birth_place"
                    value={childFormData.birth_place}
                    onChange={handleChildFormChange}
                    placeholder="Enter birth place"
                  />
                </div>
              </div>
              <div className="form-field">
                <label>Death Place</label>
                <input
                  type="text"
                  name="death_place"
                  value={childFormData.death_place}
                  onChange={handleChildFormChange}
                  placeholder="Enter death place"
                />
              </div>
              <div className="form-field">
                <label>Description</label>
                <textarea
                  name="description"
                  value={childFormData.description}
                  onChange={handleChildFormChange}
                  placeholder="Enter description"
                  rows="3"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default GenealogyForm;
