import React, { useState, useEffect, useRef } from "react";
import { Handle, Position } from "reactflow";
import { FaEdit, FaTrash, FaPlus, FaTimes, FaSave } from "react-icons/fa";
import "./PersonNode.css";

function PersonNode({ data, id }) {
  const [showModal, setShowModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    spouse_name: "",
    birth_date: "",
    death_date: "",
    birth_place: "",
    death_place: "",
    description: "",
  });
  const [editFormData, setEditFormData] = useState({
    name: "",
    spouse_name: "",
    birth_date: "",
    death_date: "",
    birth_place: "",
    death_place: "",
    description: "",
  });
  const nodeRef = useRef(null);
  const [showMenu, setShowMenu] = useState(false);

  useEffect(() => {
    if (data.personData) {
      setEditFormData({
        name: data.personData.name || "",
        spouse_name: data.personData.spouse_name || "",
        birth_date: data.personData.birth_date || "",
        death_date: data.personData.death_date || "",
        birth_place: data.personData.birth_place || "",
        death_place: data.personData.death_place || "",
        description: data.personData.description || "",
      });
    }
  }, [data.personData]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (nodeRef.current && !nodeRef.current.contains(event.target)) {
        setShowMenu(false);
      }
    };

    if (showMenu) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showMenu]);

  const handleAddChild = () => {
    setShowModal(true);
  };

  const handleEdit = () => {
    setShowEditModal(true);
  };

  const handleDelete = () => {
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = async () => {
    try {
      await data.onDeletePerson(data.personId);
      setShowDeleteModal(false);
    } catch (error) {
      console.error("Error deleting person:", error);
      alert("Failed to delete person. Please try again.");
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editFormData.name.trim()) {
      alert("Name is required");
      return;
    }

    try {
      await data.onUpdatePerson(data.personId, editFormData);
      setShowEditModal(false);
    } catch (error) {
      console.error("Error updating person:", error);
      alert("Failed to update person. Please try again.");
    }
  };

  const handleEditChange = (e) => {
    setEditFormData({
      ...editFormData,
      [e.target.name]: e.target.value,
    });
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setFormData({
      name: "",
      spouse_name: "",
      birth_date: "",
      death_date: "",
      birth_place: "",
      death_place: "",
      description: "",
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      alert("Name is required");
      return;
    }

    const personData = {
      ...formData,
      parent_id: parseInt(id),
    };

    try {
      await data.onAddChild(personData);
      handleCloseModal();
      // Refresh the tree
      data.onRefresh();
    } catch (error) {
      console.error("Error adding child:", error);
      alert("Failed to add child. Please try again.");
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  // const toggleMenu = (e) => {
  //   e.stopPropagation();
  //   setShowMenu(!showMenu);
  // };

  const handleNodeClick = (e) => {
    e.stopPropagation();
    setShowMenu(!showMenu);
  };

  const handleMenuAction = (action, e) => {
    e.stopPropagation();
    setShowMenu(false);
    if (action === "edit") {
      handleEdit();
    } else if (action === "delete") {
      handleDelete();
    } else if (action === "add") {
      handleAddChild();
    }
  };

  return (
    <>
      <div className="person-node-wrapper" ref={nodeRef}>
        <div className="person-node" onClick={handleNodeClick}>
          <Handle type="target" position={Position.Top} />
          <div className="person-content">
            <div className="person-name">{data.label}</div>
            {data.spouse && (
              <div className="person-spouse">Spouse: {data.spouse}</div>
            )}
            {data.details.birth_date && (
              <div className="person-detail">
                Born: {data.details.birth_date}
              </div>
            )}
          </div>
          <Handle type="source" position={Position.Bottom} />
        </div>

        {showMenu && (
          <div className="node-actions-menu">
            <button
              className="menu-icon-btn add-btn"
              onClick={(e) => handleMenuAction("add", e)}
              title="Add Child"
            >
              <FaPlus />
            </button>
            <button
              className="menu-icon-btn edit-btn"
              onClick={(e) => handleMenuAction("edit", e)}
              title="Edit"
            >
              <FaEdit />
            </button>
            <button
              className="menu-icon-btn delete-btn"
              onClick={(e) => handleMenuAction("delete", e)}
              title="Delete"
            >
              <FaTrash />
            </button>
          </div>
        )}
      </div>

      {showEditModal && (
        <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
          <div
            className="modal-content modal-content-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>Edit {data.label}</h2>
              <div className="modal-header-actions">
                <button
                  type="button"
                  className="icon-btn-modal cancel-icon-btn"
                  onClick={() => setShowEditModal(false)}
                  title="Cancel"
                >
                  <FaTimes />
                </button>
                <button
                  type="submit"
                  form="edit-form"
                  className="icon-btn-modal save-icon-btn"
                  title="Save"
                >
                  <FaSave />
                </button>
              </div>
            </div>
            <form
              id="edit-form"
              onSubmit={handleEditSubmit}
              className="person-form"
            >
              <div className="form-group">
                <label htmlFor="edit-name">Name *</label>
                <input
                  type="text"
                  id="edit-name"
                  name="name"
                  value={editFormData.name}
                  onChange={handleEditChange}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-spouse_name">Spouse Name</label>
                <input
                  type="text"
                  id="edit-spouse_name"
                  name="spouse_name"
                  value={editFormData.spouse_name}
                  onChange={handleEditChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-birth_date">Birth Date</label>
                <input
                  type="date"
                  id="edit-birth_date"
                  name="birth_date"
                  value={editFormData.birth_date}
                  onChange={handleEditChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-death_date">Death Date</label>
                <input
                  type="date"
                  id="edit-death_date"
                  name="death_date"
                  value={editFormData.death_date}
                  onChange={handleEditChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-birth_place">Birth Place</label>
                <input
                  type="text"
                  id="edit-birth_place"
                  name="birth_place"
                  value={editFormData.birth_place}
                  onChange={handleEditChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-death_place">Death Place</label>
                <input
                  type="text"
                  id="edit-death_place"
                  name="death_place"
                  value={editFormData.death_place}
                  onChange={handleEditChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-description">Description</label>
                <textarea
                  id="edit-description"
                  name="description"
                  value={editFormData.description}
                  onChange={handleEditChange}
                  rows="3"
                />
              </div>
            </form>
          </div>
        </div>
      )}

      {showDeleteModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowDeleteModal(false)}
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Delete Person</h2>
              <div className="modal-header-actions">
                <button
                  type="button"
                  className="icon-btn-modal cancel-icon-btn"
                  onClick={() => setShowDeleteModal(false)}
                  title="Cancel"
                >
                  <FaTimes />
                </button>
                <button
                  type="button"
                  className="icon-btn-modal delete-icon-btn"
                  onClick={handleConfirmDelete}
                  title="Delete"
                >
                  <FaTrash />
                </button>
              </div>
            </div>
            <div className="delete-confirm">
              <p>
                Are you sure you want to delete <strong>{data.label}</strong>?
              </p>
              <p className="warning-text">
                This action cannot be undone. All children of this person will
                also be deleted.
              </p>
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={handleCloseModal}>
          <div
            className="modal-content modal-content-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>Add Child to {data.label}</h2>
              <div className="modal-header-actions">
                <button
                  type="button"
                  className="icon-btn-modal cancel-icon-btn"
                  onClick={handleCloseModal}
                  title="Cancel"
                >
                  <FaTimes />
                </button>
                <button
                  type="submit"
                  form="add-child-form"
                  className="icon-btn-modal save-icon-btn"
                  title="Save"
                >
                  <FaSave />
                </button>
              </div>
            </div>
            <form
              id="add-child-form"
              onSubmit={handleSubmit}
              className="person-form"
            >
              <div className="form-group">
                <label htmlFor="name">Name *</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="spouse_name">Spouse Name</label>
                <input
                  type="text"
                  id="spouse_name"
                  name="spouse_name"
                  value={formData.spouse_name}
                  onChange={handleChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="birth_date">Birth Date</label>
                <input
                  type="date"
                  id="birth_date"
                  name="birth_date"
                  value={formData.birth_date}
                  onChange={handleChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="death_date">Death Date</label>
                <input
                  type="date"
                  id="death_date"
                  name="death_date"
                  value={formData.death_date}
                  onChange={handleChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="birth_place">Birth Place</label>
                <input
                  type="text"
                  id="birth_place"
                  name="birth_place"
                  value={formData.birth_place}
                  onChange={handleChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="death_place">Death Place</label>
                <input
                  type="text"
                  id="death_place"
                  name="death_place"
                  value={formData.death_place}
                  onChange={handleChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="description">Description</label>
                <textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  rows="3"
                />
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default PersonNode;
