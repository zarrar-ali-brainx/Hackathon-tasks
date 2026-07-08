import { storageService } from '@/storage/StorageService';
import { undoSnapshotSchema, type UndoSnapshot } from '@/schemas/undo';
import { STORAGE_KEYS } from '@/shared/constants';

class UndoRepository {
  async get(): Promise<UndoSnapshot | null> {
    return storageService.get(STORAGE_KEYS.UNDO, undoSnapshotSchema);
  }

  async save(snapshot: UndoSnapshot): Promise<void> {
    await storageService.set(STORAGE_KEYS.UNDO, snapshot, undoSnapshotSchema);
  }

  async clear(): Promise<void> {
    await storageService.remove(STORAGE_KEYS.UNDO);
  }
}

export const undoRepository = new UndoRepository();
