import {
  doc,
  getDoc,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { User as FirebaseUser } from 'firebase/auth';
import { db } from '@/config/firebase';
import {
  getStoredFontId,
  getStoredFontWeightMode,
  getStoredLetterSpacingMode,
} from '@/utils/fontUtils';
import { getStoredGradientMode, normalizeThemeMode } from '@/utils/gradientUtils';
import { getStoredSoundTheme, getStoredSoundVolume } from '@/utils/audio';
import { getStoredLanguage } from '@/i18n';
import { UserProfile } from '@/types';
import { ensureDefaultCategories } from '@/services/categoryService';
import { DEFAULT_AVATARS } from '@/constants/avatars';

export { AVATAR_PACKS, DEFAULT_AVATARS } from '@/constants/avatars';

const USERS_COLLECTION = 'users';

/**
 * Normalize avatar URL so provider images (especially Google) are more reliable.
 */
export const normalizeProfilePhotoURL = (photoURL?: string | null): string => {
  if (!photoURL) return '';

  const trimmed = photoURL.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }

  // Google profile URLs often include =s96-c; request a larger stable size.
  if (trimmed.includes('googleusercontent.com')) {
    return trimmed
      .replace(/^http:\/\//i, 'https://')
      .replace(/=s\d+(-c)?$/i, '=s256-c');
  }

  return trimmed.replace(/^http:\/\//i, 'https://');
};

/**
 * Get a user profile from Firestore
 */
export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  try {
    const docRef = doc(db, USERS_COLLECTION, uid);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) {
      return null;
    }

    const data = docSnap.data();
    return {
      uid: docSnap.id,
      email: data.email || '',
      displayName: data.displayName || '',
      photoURL: data.photoURL || '',
      selectedFont: data.selectedFont || undefined,
      fontWeightMode: data.fontWeightMode || undefined,
      letterSpacingMode: data.letterSpacingMode || undefined,
      gradientMode: data.gradientMode ? normalizeThemeMode(data.gradientMode) : undefined,
      soundTheme: data.soundTheme || undefined,
      soundVolume: typeof data.soundVolume === 'number' ? data.soundVolume : undefined,
      language: data.language === 'th' || data.language === 'en' ? data.language : undefined,
      createdAt: data.createdAt?.toDate?.() || new Date(),
      updatedAt: data.updatedAt?.toDate?.() || new Date(),
    };
  } catch (error) {
    console.error('Error getting user profile:', error);
    throw error;
  }
};

/**
 * Create a new user profile in Firestore
 */
export const createUserProfile = async (
  uid: string,
  data: {
    email: string;
    displayName: string;
    photoURL: string;
    selectedFont?: string;
    gradientMode?: 'light-solid' | 'light-gradient' | 'dark-solid' | 'dark-gradient';
  }
): Promise<UserProfile> => {
  try {
    const docRef = doc(db, USERS_COLLECTION, uid);
    const now = Timestamp.now();
    const language = getStoredLanguage();
    const selectedFont = data.selectedFont || getStoredFontId();
    const fontWeightMode = getStoredFontWeightMode();
    const letterSpacingMode = getStoredLetterSpacingMode();
    const gradientMode = normalizeThemeMode(data.gradientMode || getStoredGradientMode());
    const soundTheme = getStoredSoundTheme();
    const soundVolume = getStoredSoundVolume();

    await setDoc(docRef, {
      email: data.email,
      displayName: data.displayName,
      photoURL: data.photoURL,
      language,
      selectedFont,
      fontWeightMode,
      letterSpacingMode,
      gradientMode,
      soundTheme,
      soundVolume,
      createdAt: now,
      updatedAt: now,
    });

    return {
      uid,
      email: data.email,
      displayName: data.displayName,
      photoURL: data.photoURL,
      language,
      selectedFont,
      fontWeightMode,
      letterSpacingMode,
      gradientMode,
      soundTheme,
      soundVolume,
      createdAt: now.toDate(),
      updatedAt: now.toDate(),
    };
  } catch (error) {
    console.error('Error creating user profile:', error);
    throw error;
  }
};

/**
 * Update (or create) a user profile in Firestore.
 * Uses merge to work even if the document doesn't exist yet.
 */
export const updateUserProfile = async (
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      'displayName' | 'photoURL' | 'selectedFont' | 'fontWeightMode' | 'letterSpacingMode' | 'gradientMode' | 'soundTheme' | 'soundVolume' | 'language'
    >
  >
): Promise<void> => {
  try {
    const docRef = doc(db, USERS_COLLECTION, uid);
    await setDoc(docRef, {
      ...updates,
      updatedAt: Timestamp.now(),
    }, { merge: true });
  } catch (error) {
    console.error('Error updating user profile:', error);
    throw error;
  }
};

/**
 * Process a profile photo: resize to 200×200, compress to JPEG,
 * and return a base64 data URL that can be stored directly in Firestore.
 * No Firebase Storage needed — avoids CORS issues entirely.
 */
export const uploadProfilePhoto = async (
  _uid: string,
  file: File
): Promise<string> => {
  // Validate file type
  if (!file.type.startsWith('image/')) {
    throw new Error('File must be an image');
  }

  // Validate file size (max 5MB raw input)
  const MAX_SIZE = 5 * 1024 * 1024;
  if (file.size > MAX_SIZE) {
    throw new Error('Image must be smaller than 5MB');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const SIZE = 200;
          canvas.width = SIZE;
          canvas.height = SIZE;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Could not create canvas context'));
            return;
          }

          // Center-crop: use the largest square from the source
          const minDim = Math.min(img.width, img.height);
          const sx = (img.width - minDim) / 2;
          const sy = (img.height - minDim) / 2;

          ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, SIZE, SIZE);

          // Compress to JPEG at 80% quality (~15-30KB for 200×200)
          const dataURL = canvas.toDataURL('image/jpeg', 0.8);
          resolve(dataURL);
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
};

/**
 * Ensure a user profile exists in Firestore.
 * Called on every auth state change — if the doc doesn't exist yet (first login),
 * it creates one using data from Firebase Auth.
 * Google users get their Google photo; email users get a random DiceBear avatar.
 */
export const ensureUserProfile = async (
  firebaseUser: FirebaseUser
): Promise<UserProfile> => {
  const syncDefaultCategories = async () => {
    try {
      await ensureDefaultCategories(firebaseUser.uid);
    } catch (error) {
      // Categories should not block sign-in/profile initialization.
      console.error('Error syncing default categories:', error);
    }
  };

  try {
    const existing = await getUserProfile(firebaseUser.uid);
    if (existing) {
      await syncDefaultCategories();
      return existing;
    }

    // First-time login — pick the right avatar
    const photoURL =
      firebaseUser.photoURL ||
      DEFAULT_AVATARS[Math.floor(Math.random() * DEFAULT_AVATARS.length)];

    const profile = await createUserProfile(firebaseUser.uid, {
      email: firebaseUser.email || '',
      displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
      photoURL,
    });

    await syncDefaultCategories();

    return profile;
  } catch (error) {
    console.error('Error ensuring user profile:', error);
    throw error;
  }
};
