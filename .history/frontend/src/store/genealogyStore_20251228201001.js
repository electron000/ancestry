/**
 * Zustand Store for Genealogy State Management
 * Manages view stack, history, and draft state
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

const useGenealogyStore = create(
  devtools(
    (set, get) => ({
      // View Stack for navigation
      viewStack: [],
      
      // History for undo/redo
      history: [],
      historyIndex: -1,
      canUndo: false,
      canRedo: false,
      
      // Draft state for unsaved changes (using object instead of Map for Zustand compatibility)
      draftPersons: {}, // personId -> draftData
      isDirty: false,
      
      // Navigation actions
      navigateToPerson: (personId) => {
        set((state) => ({
          viewStack: [...state.viewStack, personId],
        }));
      },
      
      navigateBack: () => {
        set((state) => {
          if (state.viewStack.length > 0) {
            return {
              viewStack: state.viewStack.slice(0, -1),
            };
          }
          return state;
        });
      },
      
      resetViewStack: () => {
        set({ viewStack: [] });
      },
      
      // History actions
      addToHistory: (operation) => {
        set((state) => {
          const newHistory = state.history.slice(0, state.historyIndex + 1);
          newHistory.push(operation);
          return {
            history: newHistory,
            historyIndex: newHistory.length - 1,
            canUndo: newHistory.length > 0,
            canRedo: false,
          };
        });
      },
      
      undo: () => {
        set((state) => {
          if (state.historyIndex >= 0) {
            return {
              historyIndex: state.historyIndex - 1,
              canUndo: state.historyIndex - 1 >= 0,
              canRedo: true,
            };
          }
          return state;
        });
      },
      
      redo: () => {
        set((state) => {
          if (state.historyIndex < state.history.length - 1) {
            return {
              historyIndex: state.historyIndex + 1,
              canUndo: true,
              canRedo: state.historyIndex + 1 < state.history.length - 1,
            };
          }
          return state;
        });
      },
      
      clearHistory: () => {
        set({
          history: [],
          historyIndex: -1,
          canUndo: false,
          canRedo: false,
        });
      },
      
      // Draft management
      setDraftPerson: (personId, draftData) => {
        set((state) => {
          const existing = state.draftPersons[personId];
          const newDrafts = {
            ...state.draftPersons,
            [personId]: existing ? { ...existing, ...draftData } : draftData,
          };
          return {
            draftPersons: newDrafts,
            isDirty: true,
          };
        });
      },
      
      clearDraftPerson: (personId) => {
        set((state) => {
          const newDrafts = { ...state.draftPersons };
          delete newDrafts[personId];
          return {
            draftPersons: newDrafts,
            isDirty: Object.keys(newDrafts).length > 0,
          };
        });
      },
      
      clearAllDrafts: () => {
        set({
          draftPersons: {},
          isDirty: false,
        });
      },
      
      getDraftPerson: (personId) => {
        return get().draftPersons[personId];
      },
      
      getPendingDraftCount: () => {
        return Object.keys(get().draftPersons).length;
      },
    }),
    { name: 'GenealogyStore' }
  )
);

export default useGenealogyStore;

