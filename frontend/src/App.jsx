import React, { useCallback, useEffect, useState, useRef } from "react";
import { Routes, Route, useNavigate, useParams } from "react-router-dom";
import {
  FaUndo,
  FaRedo,
  FaSave,
  FaSync,
  FaEdit,
  FaTimes,
} from "react-icons/fa";
import useGenealogyStore from "./store/genealogyStore";
import ReactFlow, {
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  useReactFlow,
  ReactFlowProvider,
} from "reactflow";
import "reactflow/dist/style.css";
import PersonNode from "./PersonNode";
import GenealogyList from "./GenealogyList";
import GenealogyForm from "./GenealogyForm";
import {
  getTree,
  createPerson,
  updatePerson,
  deletePerson,
  getGenealogyTree,
  saveNewGenealogy,
} from "./api";
import "./App.css";

const nodeTypes = {
  personNode: PersonNode,
};

// Component to handle fitView only on initial load
function FitViewHelper({ initialLoad }) {
  const { fitView } = useReactFlow();

  useEffect(() => {
    // Only fitView on initial load
    if (initialLoad) {
      setTimeout(() => {
        fitView({ padding: 0.2, duration: 400 });
      }, 100);
    }
  }, [initialLoad, fitView]); // Only depend on initialLoad flag

  return null;
}

// Auto-layout algorithm for top-to-bottom tree
function calculateLayout(
  persons,
  onAddChild,
  onRefresh,
  onUpdatePerson,
  onDeletePerson,
  focusPersonId = null
) {
  if (persons.length === 0) {
    return { nodes: [], edges: [] };
  }

  // Build a map for quick lookup
  const personMap = new Map();
  persons.forEach((person) => {
    personMap.set(person.id, { ...person, children: [] });
  });

  // If focusPersonId is provided, filter to show that person's tree with ancestors
  let filteredPersons = persons;
  let rootNodes = [];

  if (focusPersonId) {
    const focusId = parseInt(focusPersonId);
    const focusPerson = personMap.get(focusId);

    if (focusPerson) {
      // If the focus person is a root ancestor (parent_id is null), show complete genealogy
      // This means show ALL persons in the genealogy, not just this root's descendants
      if (focusPerson.parent_id === null) {
        // For root ancestors, show the complete genealogy (all persons)
        // Don't filter - show everything
        filteredPersons = persons;
        // personMap is already built with all persons, no need to rebuild
        // rootNodes will be set below in the normal flow
      } else {
        // For non-root persons, show their tree with ancestors and all descendants
        // Collect all descendants recursively
        const descendants = new Set([focusId]);
        const collectDescendants = (personId) => {
          personMap.forEach((person) => {
            if (person.parent_id === personId) {
              descendants.add(person.id);
              collectDescendants(person.id);
            }
          });
        };
        collectDescendants(focusId);

        // Collect all ancestors (linear parent chain up to root)
        const ancestors = new Set();
        let currentPerson = focusPerson;
        while (currentPerson && currentPerson.parent_id !== null) {
          const parentId = currentPerson.parent_id;
          ancestors.add(parentId);
          currentPerson = personMap.get(parentId);
          if (!currentPerson) break;
        }

        // Combine focus person, descendants, and ancestors
        const relevantIds = new Set([...descendants, ...ancestors, focusId]);
        filteredPersons = persons.filter((p) => relevantIds.has(p.id));

        // Rebuild personMap with filtered persons
        personMap.clear();
        filteredPersons.forEach((person) => {
          personMap.set(person.id, { ...person, children: [] });
        });

        // Find the root ancestor in the chain
        let rootAncestor = focusPerson;
        while (rootAncestor && rootAncestor.parent_id !== null) {
          const parent = personMap.get(rootAncestor.parent_id);
          if (parent) {
            rootAncestor = parent;
          } else {
            break;
          }
        }
        rootNodes = [rootAncestor];
      }
    }
  }

  // Build parent-child relationships
  if (rootNodes.length === 0) {
    personMap.forEach((person) => {
      if (person.parent_id === null) {
        rootNodes.push(person);
      } else {
        const parent = personMap.get(person.parent_id);
        if (parent) {
          parent.children.push(person);
        }
      }
    });
  } else {
    personMap.forEach((person) => {
      if (person.parent_id !== null) {
        const parent = personMap.get(person.parent_id);
        if (parent) {
          parent.children.push(person);
        }
      }
    });
  }

  // Calculate positions using a simple hierarchical layout
  const nodes = [];
  const edges = [];
  const parentChildMap = new Map(); // Store parent-child relationships
  const HORIZONTAL_SPACING = 250;
  const VERTICAL_SPACING = 200;

  // Helper function to calculate the width needed for a subtree
  function calculateSubtreeWidth(person) {
    if (person.children.length === 0) {
      return HORIZONTAL_SPACING;
    }
    let totalWidth = 0;
    person.children.forEach((child) => {
      totalWidth += calculateSubtreeWidth(child);
    });
    return Math.max(totalWidth, person.children.length * HORIZONTAL_SPACING);
  }

  // Recursive function to position nodes
  function positionNode(person, x, y) {
    const nodeId = person.id.toString();

    nodes.push({
      id: nodeId,
      type: "personNode",
      position: { x, y },
      draggable: true,
      data: {
        label: person.name,
        spouse: person.spouse_name || null,
        details: {
          birth_date: person.birth_date,
          death_date: person.death_date,
          birth_place: person.birth_place,
          death_place: person.death_place,
          description: person.description,
        },
        onAddChild: onAddChild,
        onRefresh: onRefresh,
        onUpdatePerson: onUpdatePerson,
        onDeletePerson: onDeletePerson,
        personId: person.id,
        personData: person,
      },
    });

    // Store parent-child relationship
    if (person.parent_id !== null) {
      const parentId = person.parent_id.toString();
      if (!parentChildMap.has(parentId)) {
        parentChildMap.set(parentId, []);
      }
      parentChildMap.get(parentId).push(nodeId);
    }

    // Add edge from parent if exists
    if (person.parent_id !== null) {
      edges.push({
        id: `e${person.parent_id}-${person.id}`,
        source: person.parent_id.toString(),
        target: nodeId,
        type: "smoothstep",
        style: { stroke: "#333", strokeWidth: 1.5 },
      });
    }

    // Position children
    if (person.children.length > 0) {
      const childY = y + VERTICAL_SPACING;
      let currentX = x;

      // Calculate total width needed for all children
      const totalChildrenWidth = person.children.reduce((sum, child) => {
        return sum + calculateSubtreeWidth(child);
      }, 0);

      // Start positioning from the left
      currentX =
        x -
        totalChildrenWidth / 2 +
        calculateSubtreeWidth(person.children[0]) / 2;

      person.children.forEach((child) => {
        const childWidth = calculateSubtreeWidth(child);
        positionNode(child, currentX, childY);
        currentX += childWidth;
      });
    }
  }

  // Calculate center position for all root nodes
  if (rootNodes.length > 0) {
    const totalRootWidth = rootNodes.reduce((sum, root) => {
      return sum + calculateSubtreeWidth(root);
    }, 0);

    let currentX = -totalRootWidth / 2;

    rootNodes.forEach((root) => {
      const rootWidth = calculateSubtreeWidth(root);
      positionNode(root, currentX + rootWidth / 2, 0);
      currentX += rootWidth;
    });
  } else {
    // If no root nodes, position all nodes (orphaned data)
    personMap.forEach((person) => {
      if (!nodes.find((n) => n.id === person.id.toString())) {
        positionNode(person, 0, 0);
      }
    });
  }

  // Center all nodes by finding the bounding box and adjusting
  if (nodes.length > 0) {
    const minX = Math.min(...nodes.map((n) => n.position.x));
    const maxX = Math.max(...nodes.map((n) => n.position.x));
    const centerX = (minX + maxX) / 2;

    // Shift all nodes to center around x=0
    nodes.forEach((node) => {
      node.position.x -= centerX;
    });
  }

  return { nodes, edges, parentChildMap };
}

function TreeView() {
  const { genealogyId } = useParams();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(window.location.search);
  const personIdParam = searchParams.get("personId");
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [loading, setLoading] = useState(true);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [initialLoad, setInitialLoad] = useState(true);
  const [saveFormData, setSaveFormData] = useState({
    name: "",
    description: "",
  });
  const parentChildMapRef = useRef(new Map()); // Map of parentId -> [childIds]
  const nodePositionsRef = useRef(new Map()); // Track previous positions for drag calculation

  const loadTreeDataRef = useRef(null);

  // Use Zustand store for history
  const { addToHistory, undo, redo, canUndo, canRedo, history, historyIndex } =
    useGenealogyStore();

  const handleAddChild = useCallback(
    async (personData) => {
      try {
        // Add genealogy_id if viewing an existing genealogy
        const personDataWithGenealogy = genealogyId
          ? { ...personData, genealogy_id: parseInt(genealogyId) }
          : personData;

        const newPerson = await createPerson(personDataWithGenealogy);
        // Add to history
        addToHistory({
          type: "add",
          personId: newPerson.id,
          personData: newPerson,
        });
        if (loadTreeDataRef.current) {
          await loadTreeDataRef.current();
        }
      } catch (error) {
        console.error("Error adding child:", error);
        throw error;
      }
    },
    [addToHistory, genealogyId]
  );

  const handleUpdatePerson = useCallback(
    async (personId, personData) => {
      try {
        // Get current person data before update - use correct API based on genealogyId
        const persons = genealogyId
          ? await getGenealogyTree(parseInt(genealogyId))
          : await getTree();
        const currentPerson = persons.find((p) => p.id === personId);

        // Add genealogy_id if viewing an existing genealogy
        const personDataWithGenealogy = genealogyId
          ? { ...personData, genealogy_id: parseInt(genealogyId) }
          : personData;

        await updatePerson(personId, personDataWithGenealogy);

        // Add to history
        if (currentPerson) {
          addToHistory({
            type: "update",
            personId: personId,
            oldData: currentPerson,
            newData: personDataWithGenealogy,
          });
        }

        if (loadTreeDataRef.current) {
          await loadTreeDataRef.current();
        }
      } catch (error) {
        console.error("Error updating person:", error);
        throw error;
      }
    },
    [addToHistory, genealogyId]
  );

  const handleDeletePerson = useCallback(
    async (personId) => {
      try {
        // Get person data before deletion - use correct API based on genealogyId
        const persons = genealogyId
          ? await getGenealogyTree(parseInt(genealogyId))
          : await getTree();
        const personToDelete = persons.find((p) => p.id === personId);

        await deletePerson(personId);

        // Add to history
        if (personToDelete) {
          addToHistory({
            type: "delete",
            personId: personId,
            personData: personToDelete,
          });
        }

        if (loadTreeDataRef.current) {
          await loadTreeDataRef.current();
        }
      } catch (error) {
        console.error("Error deleting person:", error);
        throw error;
      }
    },
    [addToHistory, genealogyId]
  );

  const loadTreeData = useCallback(async () => {
    try {
      setLoading(true);
      const persons = genealogyId
        ? await getGenealogyTree(parseInt(genealogyId))
        : await getTree();

      const {
        nodes: layoutNodes,
        edges: layoutEdges,
        parentChildMap,
      } = calculateLayout(
        persons,
        handleAddChild,
        loadTreeDataRef.current,
        handleUpdatePerson,
        handleDeletePerson,
        personIdParam
      );

      // Store parent-child relationships
      parentChildMapRef.current = parentChildMap;

      // Store initial positions
      nodePositionsRef.current = new Map();
      layoutNodes.forEach((node) => {
        nodePositionsRef.current.set(node.id, {
          x: node.position.x,
          y: node.position.y,
        });
      });

      setNodes(layoutNodes);
      setEdges(layoutEdges);
    } catch (error) {
      console.error("Error loading tree data:", error);
      alert("Failed to load tree data. Make sure the backend is running.");
    } finally {
      setLoading(false);
    }
  }, [
    setNodes,
    setEdges,
    handleAddChild,
    handleUpdatePerson,
    handleDeletePerson,
    personIdParam,
    genealogyId,
  ]);

  // Store the latest loadTreeData in ref
  useEffect(() => {
    loadTreeDataRef.current = loadTreeData;
  }, [loadTreeData]);

  // Reset initialLoad when genealogyId changes
  useEffect(() => {
    setInitialLoad(true);
  }, [genealogyId]);

  useEffect(() => {
    loadTreeData().then(() => {
      // Mark initial load as complete after data loads
      setInitialLoad(false);
    });
  }, [loadTreeData]);

  const handleSaveGenealogy = async (e) => {
    e.preventDefault();
    if (!saveFormData.name.trim()) {
      alert("Genealogy name is required");
      return;
    }

    try {
      await saveNewGenealogy(saveFormData);
      setShowSaveModal(false);
      setSaveFormData({ name: "", description: "" });
      alert("Genealogy saved successfully!");
      navigate("/genealogies");
    } catch (error) {
      console.error("Error saving genealogy:", error);
      alert("Failed to save genealogy. Please try again.");
    }
  };

  const handleSaveFormChange = (e) => {
    setSaveFormData({
      ...saveFormData,
      [e.target.name]: e.target.value,
    });
  };

  // Get summary of changes from history (only active operations, not undone ones)
  const getChangesSummary = () => {
    const added = [];
    const updated = [];
    const deleted = [];

    // Only consider operations up to historyIndex (active operations)
    const activeHistory = history.slice(0, historyIndex + 1);

    activeHistory.forEach((operation) => {
      if (operation.type === "add") {
        const name =
          operation.personData?.name || `Person ${operation.personId}`;
        if (!added.includes(name)) {
          added.push(name);
        }
      } else if (operation.type === "update") {
        const name =
          operation.personData?.name ||
          operation.newData?.name ||
          `Person ${operation.personId}`;
        if (!updated.includes(name)) {
          updated.push(name);
        }
      } else if (operation.type === "delete") {
        const name =
          operation.personData?.name || `Person ${operation.personId}`;
        if (!deleted.includes(name)) {
          deleted.push(name);
        }
      }
    });

    return { added, updated, deleted };
  };

  // Handle update button click
  const handleUpdateClick = () => {
    const changes = getChangesSummary();
    const hasChanges =
      changes.added.length > 0 ||
      changes.updated.length > 0 ||
      changes.deleted.length > 0;

    if (!hasChanges) {
      // No changes, navigate directly to list
      navigate("/genealogies");
    } else {
      // Show update modal with changes
      setShowUpdateModal(true);
    }
  };

  // Handle update confirmation
  const handleUpdateConfirm = () => {
    setShowUpdateModal(false);
    // Changes are already saved via the history system
    // Just navigate back to list
    navigate("/genealogies");
  };

  const onConnect = useCallback(
    (params) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  const onNodeClick = useCallback((event, node) => {
    // Node click handled by three-dot menu in PersonNode
  }, []);

  const onPaneClick = useCallback(() => {
    // Pane click - no action needed
  }, []);

  // Get all descendant node IDs recursively
  const getAllDescendants = useCallback((nodeId) => {
    const descendants = [];
    const children = parentChildMapRef.current.get(nodeId) || [];

    children.forEach((childId) => {
      descendants.push(childId);
      // Recursively get descendants of children
      descendants.push(...getAllDescendants(childId));
    });

    return descendants;
  }, []);

  // Store current nodes in ref for access in callbacks
  const nodesRef = useRef(nodes);
  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  // Track initial drag positions
  const dragStartPositionsRef = useRef(new Map());

  // Handle node drag to move children with parent
  const handleNodesChange = useCallback(
    (changes) => {
      // First, apply the changes normally
      onNodesChange(changes);

      // Then check for position changes and update children
      const positionChanges = changes.filter(
        (change) => change.type === "position" && change.dragging !== false
      );

      if (positionChanges.length > 0) {
        setNodes((currentNodes) => {
          const updatedNodes = currentNodes.map((n) => ({
            ...n,
            position: { ...n.position },
          }));
          let hasChanges = false;

          positionChanges.forEach((change) => {
            const nodeId = change.id;
            const node = updatedNodes.find((n) => n.id === nodeId);

            if (node && change.position) {
              // Store initial position when drag starts
              if (
                change.dragging &&
                !dragStartPositionsRef.current.has(nodeId)
              ) {
                dragStartPositionsRef.current.set(nodeId, { ...node.position });
              }

              // Get the initial position (when drag started)
              const startPos = dragStartPositionsRef.current.get(nodeId);
              if (!startPos) return; // Skip if we don't have start position

              const newPos = change.position;

              // Calculate offset from the start position
              const offsetX = newPos.x - startPos.x;
              const offsetY = newPos.y - startPos.y;

              // Only move children if there's actual movement
              if (Math.abs(offsetX) > 0.1 || Math.abs(offsetY) > 0.1) {
                // Get all descendants
                const descendants = getAllDescendants(nodeId);

                // Update all descendant positions
                descendants.forEach((descendantId) => {
                  const descendantNode = updatedNodes.find(
                    (n) => n.id === descendantId
                  );
                  if (descendantNode) {
                    // Store descendant's initial position when parent drag starts
                    if (!dragStartPositionsRef.current.has(descendantId)) {
                      dragStartPositionsRef.current.set(descendantId, {
                        ...descendantNode.position,
                      });
                    }

                    const descStartPos =
                      dragStartPositionsRef.current.get(descendantId);
                    if (descStartPos) {
                      descendantNode.position = {
                        x: descStartPos.x + offsetX,
                        y: descStartPos.y + offsetY,
                      };
                      hasChanges = true;
                    }
                  }
                });
              }

              // Clear start positions when drag ends
              if (!change.dragging) {
                dragStartPositionsRef.current.delete(nodeId);
                const descendants = getAllDescendants(nodeId);
                descendants.forEach((descId) => {
                  dragStartPositionsRef.current.delete(descId);
                });
              }
            }
          });

          return hasChanges ? updatedNodes : currentNodes;
        });
      }
    },
    [getAllDescendants, onNodesChange, setNodes]
  );

  const handleUndo = useCallback(async () => {
    const state = useGenealogyStore.getState();
    if (!state.canUndo || state.historyIndex < 0) return;

    const operation = state.history[state.historyIndex];

    try {
      if (operation.type === "add") {
        // Undo add = delete
        await deletePerson(operation.personId);
      } else if (operation.type === "delete") {
        // Undo delete = restore person
        await createPerson(operation.personData);
      } else if (operation.type === "update") {
        // Undo update = restore old data
        await updatePerson(operation.personId, operation.oldData);
      }

      undo();

      if (loadTreeDataRef.current) {
        await loadTreeDataRef.current();
      }
    } catch (error) {
      console.error("Error undoing operation:", error);
      alert("Failed to undo operation. Please try again.");
    }
  }, [undo]);

  const handleRedo = useCallback(async () => {
    const state = useGenealogyStore.getState();
    if (!state.canRedo || state.historyIndex >= state.history.length - 1)
      return;

    const operation = state.history[state.historyIndex + 1];

    try {
      if (operation.type === "add") {
        // Redo add = add again
        await createPerson(operation.personData);
      } else if (operation.type === "delete") {
        // Redo delete = delete again
        await deletePerson(operation.personId);
      } else if (operation.type === "update") {
        // Redo update = apply new data again
        await updatePerson(operation.personId, operation.newData);
      }

      redo();

      if (loadTreeDataRef.current) {
        await loadTreeDataRef.current();
      }
    } catch (error) {
      console.error("Error redoing operation:", error);
      alert("Failed to redo operation. Please try again.");
    }
  }, [redo]);

  // Keyboard shortcuts for undo/redo
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        if (canUndo) handleUndo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key === "y" || (e.key === "z" && e.shiftKey))
      ) {
        e.preventDefault();
        if (canRedo) handleRedo();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canUndo, canRedo, handleUndo, handleRedo]);

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner">Loading family tree...</div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <div className="app-header">
        <h1>Ancestry Tree</h1>
        <div className="header-buttons">
          <button
            onClick={loadTreeData}
            className="icon-btn refresh-btn"
            title="Refresh"
          >
            <FaSync />
          </button>
          <button
            onClick={handleUndo}
            className="icon-btn undo-btn"
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
          >
            <FaUndo />
          </button>
          <button
            onClick={handleRedo}
            className="icon-btn redo-btn"
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
          >
            <FaRedo />
          </button>
          {genealogyId ? (
            <button
              onClick={handleUpdateClick}
              className="icon-btn update-btn"
              title="Update Genealogy"
            >
              <FaEdit />
            </button>
          ) : (
            <button
              onClick={() => setShowSaveModal(true)}
              className="icon-btn save-btn"
              title="Save Genealogy"
            >
              <FaSave />
            </button>
          )}
        </div>
      </div>
      <div className="flow-container">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={handleNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          onPaneClick={onPaneClick}
          nodeTypes={nodeTypes}
          minZoom={0.1}
          maxZoom={2}
          nodesDraggable={true}
        >
          <FitViewHelper initialLoad={initialLoad} />
          <Controls />
          <MiniMap />
          <Background variant="dots" gap={12} size={1} />
        </ReactFlow>
      </div>

      {showSaveModal && (
        <div className="modal-overlay" onClick={() => setShowSaveModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Save Genealogy</h2>
              <div className="modal-header-actions">
                <button
                  type="button"
                  className="icon-btn-modal cancel-icon-btn"
                  onClick={() => setShowSaveModal(false)}
                  title="Cancel"
                >
                  <FaTimes />
                </button>
                <button
                  type="submit"
                  form="save-genealogy-form"
                  className="icon-btn-modal save-icon-btn"
                  title="Save Genealogy"
                >
                  <FaSave />
                </button>
              </div>
            </div>
            <form
              id="save-genealogy-form"
              onSubmit={handleSaveGenealogy}
              className="person-form"
            >
              <div className="form-group">
                <label htmlFor="save-name">Genealogy Name *</label>
                <input
                  type="text"
                  id="save-name"
                  name="name"
                  value={saveFormData.name}
                  onChange={handleSaveFormChange}
                  placeholder="e.g., Smith Family Tree"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="save-description">Description</label>
                <textarea
                  id="save-description"
                  name="description"
                  value={saveFormData.description}
                  onChange={handleSaveFormChange}
                  placeholder="Optional description of this genealogy"
                  rows="3"
                />
              </div>
            </form>
          </div>
        </div>
      )}

      {showUpdateModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowUpdateModal(false)}
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Update Summary</h2>
              <div className="modal-header-actions">
                <button
                  type="button"
                  className="icon-btn-modal cancel-icon-btn"
                  onClick={() => setShowUpdateModal(false)}
                  title="Cancel"
                >
                  <FaTimes />
                </button>
                <button
                  type="button"
                  className="icon-btn-modal save-icon-btn"
                  onClick={handleUpdateConfirm}
                  title="Continue"
                >
                  <FaSave />
                </button>
              </div>
            </div>
            <div className="update-summary">
              {(() => {
                const changes = getChangesSummary();
                const hasChanges =
                  changes.added.length > 0 ||
                  changes.updated.length > 0 ||
                  changes.deleted.length > 0;

                if (!hasChanges) {
                  return <p>No changes to display.</p>;
                }

                return (
                  <div className="changes-list">
                    {changes.added.length > 0 && (
                      <div className="change-section">
                        <h3>Added:</h3>
                        <ul>
                          {changes.added.map((name, index) => (
                            <li key={index}>{name}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {changes.updated.length > 0 && (
                      <div className="change-section">
                        <h3>Updated:</h3>
                        <ul>
                          {changes.updated.map((name, index) => (
                            <li key={index}>{name}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {changes.deleted.length > 0 && (
                      <div className="change-section">
                        <h3>Deleted:</h3>
                        <ul>
                          {changes.deleted.map((name, index) => (
                            <li key={index}>{name}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<GenealogyList />} />
      <Route path="/genealogies" element={<GenealogyList />} />
      <Route path="/genealogy/new" element={<GenealogyForm />} />
      <Route path="/genealogy/edit/:genealogyId" element={<GenealogyForm />} />
      <Route
        path="/tree"
        element={
          <ReactFlowProvider>
            <TreeView />
          </ReactFlowProvider>
        }
      />
      <Route
        path="/tree/:genealogyId"
        element={
          <ReactFlowProvider>
            <TreeView />
          </ReactFlowProvider>
        }
      />
    </Routes>
  );
}

export default App;
