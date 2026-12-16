import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  runTransaction,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/config/firebase';
import { TaskPreset, sortByCreationAndOrder } from '@/types';
import { DEFAULT_PRESET_COLOR, DEFAULT_PRESET_NAME } from '@/constants/defaults';

const TASK_PRESETS_COLLECTION = 'taskPresets';
const USERS_COLLECTION = 'users';

const mapDocToTaskPreset = (docId: string, data: Record<string, any>): TaskPreset => ({
  id: docId,
  ...(data as Omit<TaskPreset, 'id' | 'createdAt' | 'updatedAt'>),
  createdAt: data.createdAt?.toDate?.() || new Date(),
  updatedAt: data.updatedAt?.toDate?.() || new Date(),
});

const ensureDefaultTaskPreset = async (userId: string, presets: TaskPreset[]): Promise<string> => {
  const activeOrFirst = presets.find((preset) => preset.isActive) || presets[0];
  if (presets.length > 0 && activeOrFirst) {
    return activeOrFirst.id;
  }

  const userRef = doc(db, USERS_COLLECTION, userId);
  const newPresetRef = doc(collection(db, TASK_PRESETS_COLLECTION));

  return runTransaction(db, async (transaction) => {
    const userSnapshot = await transaction.get(userRef);
    const savedPresetId = userSnapshot.data()?.defaultTaskPresetId;
    if (typeof savedPresetId === 'string' && savedPresetId) {
      const savedPreset = await transaction.get(doc(db, TASK_PRESETS_COLLECTION, savedPresetId));
      if (savedPreset.exists()) return savedPresetId;
    }

    const defaultPresetId = newPresetRef.id;
    transaction.set(newPresetRef, {
      userId,
      name: DEFAULT_PRESET_NAME,
      color: DEFAULT_PRESET_COLOR,
      isActive: true,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    transaction.set(
      userRef,
      {
        defaultTaskPresetId: defaultPresetId,
        updatedAt: Timestamp.now(),
      },
      { merge: true }
    );
    return defaultPresetId;
  });
};

export const getUserTaskPresets = async (userId: string): Promise<TaskPreset[]> => {
  const q = query(collection(db, TASK_PRESETS_COLLECTION), where('userId', '==', userId));
  const snapshot = await getDocs(q);

  let presets = snapshot.docs.map((d) => mapDocToTaskPreset(d.id, d.data()));

  if (presets.length === 0) {
    await ensureDefaultTaskPreset(userId, []);
    const updatedSnapshot = await getDocs(q);
    presets = updatedSnapshot.docs.map((d) => mapDocToTaskPreset(d.id, d.data()));
  }

  // Deduplicate presets by name if duplicates exist
  const uniquePresetsMap = new Map<string, TaskPreset>();
  const duplicatesToDelete: TaskPreset[] = [];

  for (const preset of presets) {
    const key = preset.name.trim().toLowerCase();
    if (!uniquePresetsMap.has(key)) {
      uniquePresetsMap.set(key, preset);
    } else {
      const existing = uniquePresetsMap.get(key)!;
      if (preset.isActive && !existing.isActive) {
        duplicatesToDelete.push(existing);
        uniquePresetsMap.set(key, preset);
      } else {
        duplicatesToDelete.push(preset);
      }
    }
  }

  if (duplicatesToDelete.length > 0) {
    const keepPresetId = Array.from(uniquePresetsMap.values())[0]?.id;
    if (keepPresetId) {
      await Promise.all(
        duplicatesToDelete.map(async (duplicate) => {
          const tasksSnapshot = await getDocs(
            query(
              collection(db, 'tasks'),
              where('userId', '==', userId),
              where('setId', '==', duplicate.id)
            )
          );
          await Promise.all(
            tasksSnapshot.docs.map((taskDoc) =>
              updateDoc(taskDoc.ref, {
                setId: keepPresetId,
                updatedAt: Timestamp.now(),
              })
            )
          );
          await deleteDoc(doc(db, TASK_PRESETS_COLLECTION, duplicate.id));
        })
      );
    }
    return sortByCreationAndOrder(Array.from(uniquePresetsMap.values()));
  }

  return sortByCreationAndOrder(presets);
};

export const createTaskPreset = async (
  userId: string,
  name: string,
  color = DEFAULT_PRESET_COLOR,
  isActive = false,
  order?: number
): Promise<TaskPreset> => {
  const payload: Record<string, any> = {
    userId,
    name,
    color,
    isActive: Boolean(isActive),
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  };
  if (typeof order === 'number' && Number.isFinite(order)) {
    payload.order = order;
  }

  const presetDoc = await addDoc(collection(db, TASK_PRESETS_COLLECTION), payload);

  return {
    id: presetDoc.id,
    userId,
    name,
    color,
    isActive: Boolean(isActive),
    ...(typeof order === 'number' && Number.isFinite(order) ? { order } : {}),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
};

export const updateTaskPreset = async (
  presetId: string,
  updates: Partial<Pick<TaskPreset, 'name' | 'color' | 'isActive' | 'order'>>
): Promise<void> => {
  await updateDoc(doc(db, TASK_PRESETS_COLLECTION, presetId), {
    ...updates,
    updatedAt: Timestamp.now(),
  });
};

export const reorderTaskPresets = async (orderedIds: string[]): Promise<void> => {
  if (orderedIds.length === 0) return;
  const batch = writeBatch(db);
  const now = Timestamp.now();
  orderedIds.forEach((id, index) => {
    batch.update(doc(db, TASK_PRESETS_COLLECTION, id), {
      order: index,
      updatedAt: now,
    });
  });
  await batch.commit();
};

export const setActiveTaskPreset = async (userId: string, presetId: string): Promise<void> => {
  const presets = await getUserTaskPresets(userId);
  await Promise.all(
    presets
      .filter((preset) => preset.isActive !== (preset.id === presetId))
      .map((preset) =>
        updateDoc(doc(db, TASK_PRESETS_COLLECTION, preset.id), {
          isActive: preset.id === presetId,
          updatedAt: Timestamp.now(),
        })
      )
  );
};

export const deleteTaskPreset = async (presetId: string): Promise<void> => {
  await deleteDoc(doc(db, TASK_PRESETS_COLLECTION, presetId));
};
