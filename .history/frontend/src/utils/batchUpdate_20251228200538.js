/**
 * Batch Update Manager
 * Collects multiple update operations and sends them in batches
 */

class BatchUpdateManager {
  constructor(batchSize = 10, debounceMs = 1000) {
    this.pendingUpdates = new Map(); // personId -> updateData
    this.batchSize = batchSize;
    this.debounceMs = debounceMs;
    this.timeoutId = null;
    this.updateCallback = null;
  }

  setUpdateCallback(callback) {
    this.updateCallback = callback;
  }

  addUpdate(personId, updateData) {
    // Merge with existing pending update for this person
    const existing = this.pendingUpdates.get(personId);
    if (existing) {
      this.pendingUpdates.set(personId, { ...existing, ...updateData });
    } else {
      this.pendingUpdates.set(personId, updateData);
    }

    // Clear existing timeout
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
    }

    // If batch is full, send immediately
    if (this.pendingUpdates.size >= this.batchSize) {
      this.flush();
    } else {
      // Otherwise, debounce
      this.timeoutId = setTimeout(() => {
        this.flush();
      }, this.debounceMs);
    }
  }

  async flush() {
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }

    if (this.pendingUpdates.size === 0) {
      return;
    }

    const updates = Array.from(this.pendingUpdates.entries());
    this.pendingUpdates.clear();

    if (this.updateCallback) {
      try {
        await this.updateCallback(updates);
      } catch (error) {
        console.error('Error in batch update:', error);
        // Re-add failed updates
        updates.forEach(([personId, data]) => {
          this.pendingUpdates.set(personId, data);
        });
        throw error;
      }
    }
  }

  clear() {
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
    this.pendingUpdates.clear();
  }

  getPendingCount() {
    return this.pendingUpdates.size;
  }
}

// Singleton instance
export const batchUpdateManager = new BatchUpdateManager(10, 1000);

