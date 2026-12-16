import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/config/firebase';
import { Category, sortByCreationAndOrder } from '@/types';
import { DEFAULT_CATEGORIES, PASTEL_CATEGORY_COLORS } from '@/constants/colors';
import { isValidHexColor } from '@/utils/colorUtils';

export { PASTEL_CATEGORY_COLORS };

const CATEGORIES_COLLECTION = 'categories';
const TASKS_COLLECTION = 'tasks';

// Simple in-memory lock to prevent duplicate default category creation
const categoryCreationLocks = new Map<string, Promise<void>>();

const normalizeCategoryName = (value: string): string => value.trim();

const normalizeCategoryColor = (value: string): string => {
  return isValidHexColor(value) ? value.toUpperCase() : PASTEL_CATEGORY_COLORS[0];
};

export const createCategory = async (
  userId: string,
  data: { name: string; color: string; order?: number }
): Promise<Category> => {
  try {
    const name = normalizeCategoryName(data.name);
    if (!name) {
      throw new Error('Category name is required');
    }

    const now = Timestamp.now();
    const color = normalizeCategoryColor(data.color);
    const payload: Record<string, any> = {
      userId,
      name,
      color,
      createdAt: now,
      updatedAt: now,
    };
    if (typeof data.order === 'number' && Number.isFinite(data.order)) {
      payload.order = data.order;
    }

    const docRef = await addDoc(collection(db, CATEGORIES_COLLECTION), payload);

    return {
      id: docRef.id,
      userId,
      name,
      color,
      ...(typeof data.order === 'number' && Number.isFinite(data.order)
        ? { order: data.order }
        : {}),
      createdAt: now.toDate(),
      updatedAt: now.toDate(),
    };
  } catch (error) {
    console.error('Error creating category:', error);
    throw error;
  }
};

export const reorderCategories = async (orderedIds: string[]): Promise<void> => {
  if (orderedIds.length === 0) return;
  const batch = writeBatch(db);
  const now = Timestamp.now();
  orderedIds.forEach((id, index) => {
    batch.update(doc(db, CATEGORIES_COLLECTION, id), {
      order: index,
      updatedAt: now,
    });
  });
  await batch.commit();
};

export const getUserCategories = async (userId: string): Promise<Category[]> => {
  try {
    const q = query(collection(db, CATEGORIES_COLLECTION), where('userId', '==', userId));
    const querySnapshot = await getDocs(q);

    const categories = querySnapshot.docs.map((categoryDoc) => {
      const category = categoryDoc.data();
      return {
        id: categoryDoc.id,
        userId: category.userId,
        name: category.name || 'Category',
        color: normalizeCategoryColor(category.color || ''),
        ...(typeof category.order === 'number' && Number.isFinite(category.order)
          ? { order: category.order }
          : {}),
        createdAt: category.createdAt?.toDate?.() || new Date(),
        updatedAt: category.updatedAt?.toDate?.() || new Date(),
      } as Category;
    });

    return sortByCreationAndOrder(categories);
  } catch (error) {
    console.error('Error getting user categories:', error);
    throw error;
  }
};

export const ensureDefaultCategories = async (userId: string): Promise<void> => {
  const existingLock = categoryCreationLocks.get(userId);
  if (existingLock) {
    await existingLock;
    return;
  }

  const creationPromise = (async () => {
    try {
      const now = Timestamp.now();
      await Promise.all(
        DEFAULT_CATEGORIES.map(async (category, idx) => {
          const categoryQuery = query(
            collection(db, CATEGORIES_COLLECTION),
            where('userId', '==', userId),
            where('name', '==', category.name)
          );
          const existingCategory = await getDocs(categoryQuery);

          if (existingCategory.empty) {
            await addDoc(collection(db, CATEGORIES_COLLECTION), {
              userId,
              name: category.name,
              color: category.color,
              order: idx,
              createdAt: now,
              updatedAt: now,
            });
          }
        })
      );
    } catch (error) {
      console.error('Error ensuring default categories:', error);
    } finally {
      categoryCreationLocks.delete(userId);
    }
  })();

  categoryCreationLocks.set(userId, creationPromise);
  await creationPromise;
};

export const deleteCategoryAndReassignTasks = async (
  userId: string,
  params: {
    categoryId: string;
    categoryName: string;
    fallbackCategoryId: string;
  }
): Promise<void> => {
  try {
    if (params.categoryId === params.fallbackCategoryId) {
      throw new Error('Fallback category must be different from deleted category');
    }

    const [tasksByCategoryId, tasksByCategoryName] = await Promise.all([
      getDocs(
        query(
          collection(db, TASKS_COLLECTION),
          where('userId', '==', userId),
          where('category', '==', params.categoryId)
        )
      ),
      getDocs(
        query(
          collection(db, TASKS_COLLECTION),
          where('userId', '==', userId),
          where('category', '==', params.categoryName)
        )
      ),
    ]);

    const batch = writeBatch(db);
    const now = Timestamp.now();
    const taskDocMap = new Map<string, (typeof tasksByCategoryId.docs)[number]['ref']>();

    tasksByCategoryId.docs.forEach((taskDoc) => taskDocMap.set(taskDoc.id, taskDoc.ref));
    tasksByCategoryName.docs.forEach((taskDoc) => taskDocMap.set(taskDoc.id, taskDoc.ref));

    taskDocMap.forEach((taskRef) => {
      batch.update(taskRef, {
        category: params.fallbackCategoryId,
        updatedAt: now,
      });
    });

    batch.delete(doc(db, CATEGORIES_COLLECTION, params.categoryId));
    await batch.commit();
  } catch (error) {
    console.error('Error deleting category and reassigning tasks:', error);
    throw error;
  }
};

export const updateCategory = async (
  userId: string,
  params: {
    categoryId: string;
    previousName: string;
    name: string;
    color: string;
  }
): Promise<void> => {
  try {
    const name = normalizeCategoryName(params.name);
    if (!name) {
      throw new Error('Category name is required');
    }

    const color = normalizeCategoryColor(params.color);
    const categoryRef = doc(db, CATEGORIES_COLLECTION, params.categoryId);

    const legacyTasks = await getDocs(
      query(
        collection(db, TASKS_COLLECTION),
        where('userId', '==', userId),
        where('category', '==', params.previousName)
      )
    );

    const batch = writeBatch(db);
    const now = Timestamp.now();

    batch.update(categoryRef, { name, color, updatedAt: now });

    legacyTasks.docs.forEach((taskDoc) => {
      batch.update(taskDoc.ref, {
        category: params.categoryId,
        updatedAt: now,
      });
    });

    await batch.commit();
  } catch (error) {
    console.error('Error updating category:', error);
    throw error;
  }
};
