import { useEffect, useRef, useState, memo } from 'react';
import { flushSync } from 'react-dom';
import {
  Check,
  Database,
  Download,
  Palette,
  RotateCcw,
  Settings,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { useLanguage } from '@/context/LanguageContext';
import { AppLanguage, applyAppLanguage, getStoredLanguage } from '@/i18n';
import {
  DEFAULT_AVATARS,
  normalizeProfilePhotoURL,
  updateUserProfile,
  uploadProfilePhoto,
} from '@/services/userService';
import {
  deleteUserData,
  resetUserDailyHabits,
  resetUserHabitSets,
  resetUserTaskPresets,
  resetUserTasks,
} from '@/services/accountService';
import { deleteAuthenticatedUser, reauthenticateCurrentUser } from '@/services/authService';
import {
  BackupImportMode,
  exportUserBackupFile,
  importUserBackupFile,
} from '@/services/backupService';
import {
  FontWeightMode,
  LetterSpacingMode,
  applyAppFont,
  applyFontWeightMode,
  applyLetterSpacingMode,
  getStoredFontId,
  getStoredFontWeightMode,
  getStoredLetterSpacingMode,
  preloadAllAppFonts,
} from '@/utils/fontUtils';
import {
  GradientMode,
  applyGradientMode,
  getStoredGradientMode,
  normalizeThemeMode,
  runThemeTransition,
} from '@/utils/gradientUtils';
import {
  SoundTheme,
  applySoundTheme,
  applySoundVolume,
  getStoredSoundTheme,
  getStoredSoundVolume,
  playActionSound,
  playDeleteSound,
  playThemePreviewSound,
} from '@/utils/audio';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { showToast } from '@/components/ui/Toast';
import { useModalTransition } from '@/hooks/useModalTransition';
import { ProfileSection } from './ProfileSection';
import { AppearanceSoundSection } from './AppearanceSoundSection';
import { DataDangerZoneTab } from './DataDangerZoneTab';
import { ImportBackupDialog } from './ImportBackupDialog';
import { DeleteAccountDialog } from './DeleteAccountDialog';

type SettingsTab = 'profile' | 'appearance' | 'data';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DEFAULT_APPEARANCE_SETTINGS: {
  language: AppLanguage;
  selectedFont: string;
  fontWeightMode: FontWeightMode;
  letterSpacingMode: LetterSpacingMode;
  gradientMode: GradientMode;
  soundTheme: SoundTheme;
  soundVolume: number;
} = {
  language: 'th',
  selectedFont: 'ibm_plex_sans_thai',
  fontWeightMode: 'light',
  letterSpacingMode: 'tight',
  gradientMode: 'light-solid',
  soundTheme: 'bubble',
  soundVolume: 75,
};

export const SettingsModal = memo(function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { user, userProfile, refreshUserProfile } = useAuth();
  const { t, pick } = useLanguage();
  const {
    refreshTasks,
    refreshHabits,
    refreshTaskPresets,
    refreshHabitSets,
    refreshCategories,
    refreshAnalytics,
  } = useDataRefresh();

  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');
  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [selectedAvatar, setSelectedAvatar] = useState(userProfile?.photoURL || '');
  const [selectedLanguage, setSelectedLanguage] = useState<AppLanguage>(
    userProfile?.language || getStoredLanguage()
  );
  const [selectedFont, setSelectedFont] = useState(userProfile?.selectedFont || getStoredFontId());
  const [selectedFontWeight, setSelectedFontWeight] = useState<FontWeightMode>(
    userProfile?.fontWeightMode || getStoredFontWeightMode()
  );
  const [selectedLetterSpacing, setSelectedLetterSpacing] = useState<LetterSpacingMode>(
    userProfile?.letterSpacingMode || getStoredLetterSpacingMode()
  );
  const [selectedGradientMode, setSelectedGradientMode] = useState<GradientMode>(
    userProfile?.gradientMode ? normalizeThemeMode(userProfile.gradientMode) : getStoredGradientMode()
  );
  const [selectedSoundTheme, setSelectedSoundTheme] = useState<SoundTheme>(
    userProfile?.soundTheme || getStoredSoundTheme()
  );
  const [selectedSoundVolume, setSelectedSoundVolume] = useState<number>(
    typeof userProfile?.soundVolume === 'number' ? userProfile.soundVolume : getStoredSoundVolume()
  );

  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [importMode, setImportMode] = useState<BackupImportMode>('replace');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [isResetTasksOpen, setIsResetTasksOpen] = useState(false);
  const [isResetHabitsOpen, setIsResetHabitsOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const initialNameRef = useRef<string>(userProfile?.displayName || '');
  const initialAvatarRef = useRef<string>(userProfile?.photoURL || '');
  const initialLanguageRef = useRef<AppLanguage>(userProfile?.language || getStoredLanguage());
  const initialFontRef = useRef<string>(userProfile?.selectedFont || getStoredFontId());
  const initialFontWeightRef = useRef<FontWeightMode>(
    userProfile?.fontWeightMode || getStoredFontWeightMode()
  );
  const initialLetterSpacingRef = useRef<LetterSpacingMode>(
    userProfile?.letterSpacingMode || getStoredLetterSpacingMode()
  );
  const initialGradientModeRef = useRef<GradientMode>(
    userProfile?.gradientMode ? normalizeThemeMode(userProfile.gradientMode) : getStoredGradientMode()
  );
  const initialSoundThemeRef = useRef<SoundTheme>(
    userProfile?.soundTheme || getStoredSoundTheme()
  );
  const initialSoundVolumeRef = useRef<number>(
    typeof userProfile?.soundVolume === 'number' ? userProfile.soundVolume : getStoredSoundVolume()
  );

  useEffect(() => {
    if (!isOpen) return;

    const name =
      userProfile?.displayName || user?.displayName || user?.email?.split('@')[0] || '';
    const avatar = userProfile?.photoURL || user?.photoURL || DEFAULT_AVATARS[0];
    const language = userProfile?.language || getStoredLanguage();
    const font = userProfile?.selectedFont || getStoredFontId();
    const fontWeight = userProfile?.fontWeightMode || getStoredFontWeightMode();
    const letterSpacing = userProfile?.letterSpacingMode || getStoredLetterSpacingMode();
    const gradientMode = userProfile?.gradientMode
      ? normalizeThemeMode(userProfile.gradientMode)
      : getStoredGradientMode();
    const soundTheme = userProfile?.soundTheme || getStoredSoundTheme();
    const soundVolume =
      typeof userProfile?.soundVolume === 'number'
        ? userProfile.soundVolume
        : getStoredSoundVolume();

    initialNameRef.current = name;
    initialAvatarRef.current = avatar;
    initialLanguageRef.current = language;
    initialFontRef.current = font;
    initialFontWeightRef.current = fontWeight;
    initialLetterSpacingRef.current = letterSpacing;
    initialGradientModeRef.current = gradientMode;
    initialSoundThemeRef.current = soundTheme;
    initialSoundVolumeRef.current = soundVolume;

    setDisplayName(name);
    setSelectedAvatar(avatar);
    setSelectedLanguage(language);
    setSelectedFont(font);
    setSelectedFontWeight(fontWeight);
    setSelectedLetterSpacing(letterSpacing);
    setSelectedGradientMode(gradientMode);
    setSelectedSoundTheme(soundTheme);
    setSelectedSoundVolume(soundVolume);
    applyAppLanguage(language, false);
    applyAppFont(font, false);
    applyFontWeightMode(fontWeight, false);
    applyLetterSpacingMode(letterSpacing, false);
    applyGradientMode(gradientMode, false);
    applySoundTheme(soundTheme, false);
    applySoundVolume(soundVolume, false);
    preloadAllAppFonts();

    setActiveTab('appearance');
    setError(null);
    setSuccess(false);
    setIsResetTasksOpen(false);
    setIsResetHabitsOpen(false);
    setIsDeleteDialogOpen(false);
    setIsExportDialogOpen(false);
    setIsImportDialogOpen(false);
    setDeleteConfirmation('');
    setDeletePassword('');
  }, [isOpen, userProfile, user]);

  const { shouldRender, backdropClass, panelClass } = useModalTransition(isOpen);
  if (!shouldRender) return null;

  const googlePhotoURL = user?.photoURL || null;
  const normalizedGooglePhotoURL = normalizeProfilePhotoURL(googlePhotoURL);
  const normalizedSelectedAvatar = normalizeProfilePhotoURL(selectedAvatar);
  const isCustomUpload = Boolean(
    selectedAvatar &&
      !DEFAULT_AVATARS.includes(selectedAvatar) &&
      normalizedSelectedAvatar !== normalizedGooglePhotoURL
  );
  const busy =
    isSaving || isUploading || isDeletingAccount || isExporting || isImporting || isResetting;
  const usesPasswordProvider =
    user?.providerData.some((provider) => provider.providerId === 'password') ?? false;
  const deleteConfirmName = (
    userProfile?.displayName ||
    displayName ||
    user?.email ||
    'DELETE'
  ).trim();

  const hasUnsavedChanges =
    displayName.trim() !== initialNameRef.current.trim() ||
    normalizeProfilePhotoURL(selectedAvatar) !== normalizeProfilePhotoURL(initialAvatarRef.current) ||
    selectedLanguage !== initialLanguageRef.current ||
    selectedFont !== initialFontRef.current ||
    selectedFontWeight !== initialFontWeightRef.current ||
    selectedLetterSpacing !== initialLetterSpacingRef.current ||
    selectedGradientMode !== initialGradientModeRef.current ||
    selectedSoundTheme !== initialSoundThemeRef.current ||
    selectedSoundVolume !== initialSoundVolumeRef.current;

  const handleLanguageSelect = (nextLang: AppLanguage) => {
    setSelectedLanguage(nextLang);
    applyAppLanguage(nextLang, false);
  };

  const handleFontSelect = (fontId: string) => {
    setSelectedFont(fontId);
    applyAppFont(fontId, false);
  };

  const handleFontWeightSelect = (mode: FontWeightMode) => {
    const resolved = applyFontWeightMode(mode, false);
    setSelectedFontWeight(resolved);
  };

  const handleLetterSpacingSelect = (mode: LetterSpacingMode) => {
    const resolved = applyLetterSpacingMode(mode, false);
    setSelectedLetterSpacing(resolved);
  };

  const handleGradientModeSelect = (mode: GradientMode) => {
    if (mode === selectedGradientMode) return;
    runThemeTransition(() => {
      applyGradientMode(mode, false);
      flushSync(() => {
        setSelectedGradientMode(mode);
      });
    });
  };

  const handleSoundThemeSelect = (theme: SoundTheme) => {
    setSelectedSoundTheme(theme);
    applySoundTheme(theme, false);
    playThemePreviewSound(theme);
  };

  const handleSoundVolumeSelect = (volume: number, preview = false) => {
    const resolved = applySoundVolume(volume, false);
    setSelectedSoundVolume(resolved);
    if (preview) {
      playThemePreviewSound(selectedSoundTheme);
    }
  };

  const isAtAppearanceDefaults =
    selectedLanguage === DEFAULT_APPEARANCE_SETTINGS.language &&
    selectedFont === DEFAULT_APPEARANCE_SETTINGS.selectedFont &&
    selectedFontWeight === DEFAULT_APPEARANCE_SETTINGS.fontWeightMode &&
    selectedLetterSpacing === DEFAULT_APPEARANCE_SETTINGS.letterSpacingMode &&
    selectedGradientMode === DEFAULT_APPEARANCE_SETTINGS.gradientMode &&
    selectedSoundTheme === DEFAULT_APPEARANCE_SETTINGS.soundTheme &&
    selectedSoundVolume === DEFAULT_APPEARANCE_SETTINGS.soundVolume;

  const handleResetAppearanceDefaults = () => {
    const d = DEFAULT_APPEARANCE_SETTINGS;
    const themeChanged = selectedGradientMode !== d.gradientMode;
    const applyReset = () => {
      applyAppLanguage(d.language, false);
      applyAppFont(d.selectedFont, false);
      applyFontWeightMode(d.fontWeightMode, false);
      applyLetterSpacingMode(d.letterSpacingMode, false);
      applyGradientMode(d.gradientMode, false);
      applySoundTheme(d.soundTheme, false);
      applySoundVolume(d.soundVolume, false);
      const updateState = () => {
        setSelectedLanguage(d.language);
        setSelectedFont(d.selectedFont);
        setSelectedFontWeight(d.fontWeightMode);
        setSelectedLetterSpacing(d.letterSpacingMode);
        setSelectedGradientMode(d.gradientMode);
        setSelectedSoundTheme(d.soundTheme);
        setSelectedSoundVolume(d.soundVolume);
      };
      if (themeChanged) {
        flushSync(updateState);
      } else {
        updateState();
      }
    };

    if (themeChanged) {
      runThemeTransition(applyReset);
    } else {
      applyReset();
    }
    playThemePreviewSound(d.soundTheme);
  };

  const handleClose = () => {
    if (busy) return;
    const themeChanged = selectedGradientMode !== initialGradientModeRef.current;
    const revertAll = () => {
      applyAppLanguage(initialLanguageRef.current, false);
      applyAppFont(initialFontRef.current, false);
      applyFontWeightMode(initialFontWeightRef.current, false);
      applyLetterSpacingMode(initialLetterSpacingRef.current, false);
      applyGradientMode(initialGradientModeRef.current, false);
      applySoundTheme(initialSoundThemeRef.current, false);
      applySoundVolume(initialSoundVolumeRef.current, false);
    };
    if (themeChanged) {
      runThemeTransition(() => {
        revertAll();
        flushSync(() => {
          onClose();
        });
      });
    } else {
      revertAll();
      onClose();
    }
  };

  const handleUploadFile = async (file: File) => {
    if (!user) return;
    try {
      setIsUploading(true);
      setError(null);
      const downloadURL = await uploadProfilePhoto(user.uid, file);
      setSelectedAvatar(downloadURL);
    } catch (err: any) {
      setError(err.message || 'Failed to upload photo');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    if (!displayName.trim()) {
      setError('Display name cannot be empty');
      return;
    }

    try {
      setIsSaving(true);
      setError(null);
      setSuccess(false);

      await updateUserProfile(user.uid, {
        displayName: displayName.trim(),
        photoURL: normalizeProfilePhotoURL(selectedAvatar),
        language: selectedLanguage,
        selectedFont,
        fontWeightMode: selectedFontWeight,
        letterSpacingMode: selectedLetterSpacing,
        gradientMode: selectedGradientMode,
        soundTheme: selectedSoundTheme,
        soundVolume: selectedSoundVolume,
      });

      initialNameRef.current = displayName.trim();
      initialAvatarRef.current = selectedAvatar;
      initialLanguageRef.current = selectedLanguage;
      initialFontRef.current = selectedFont;
      initialFontWeightRef.current = selectedFontWeight;
      initialLetterSpacingRef.current = selectedLetterSpacing;
      initialGradientModeRef.current = selectedGradientMode;
      initialSoundThemeRef.current = selectedSoundTheme;
      initialSoundVolumeRef.current = selectedSoundVolume;

      applyAppLanguage(selectedLanguage, true);
      applyAppFont(selectedFont, true);
      applyFontWeightMode(selectedFontWeight, true);
      applyLetterSpacingMode(selectedLetterSpacing, true);
      applyGradientMode(selectedGradientMode, true);
      applySoundTheme(selectedSoundTheme, true);
      applySoundVolume(selectedSoundVolume, true);
      playActionSound();
      await refreshUserProfile();
      setSuccess(true);

      setTimeout(() => {
        onClose();
        setSuccess(false);
      }, 750);
    } catch (err) {
      setError('Failed to save settings. Please try again.');
      console.error('Error saving settings:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmExport = async () => {
    if (!user) return;
    try {
      setIsExporting(true);
      setError(null);
      setIsExportDialogOpen(false);
      await exportUserBackupFile(user, userProfile);
      playActionSound();
      showToast(
        pick('Exported JSON backup file successfully!', 'ส่งออกไฟล์สำรอง JSON เรียบร้อยแล้ว'),
        'success'
      );
    } catch (err) {
      console.error('Error exporting backup:', err);
      showToast(pick('Failed to export backup file.', 'ส่งออกไฟล์สำรองไม่สำเร็จ'), 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportFile = async (file: File) => {
    if (!user) return;
    try {
      setIsImporting(true);
      setError(null);

      const result = await importUserBackupFile(user.uid, file, importMode);

      if (
        importMode === 'replace' &&
        (result.importedDisplayName ||
          result.importedPhotoURL ||
          result.importedLanguage ||
          result.importedFont ||
          result.importedFontWeightMode ||
          result.importedLetterSpacingMode ||
          result.importedGradient ||
          result.importedSoundTheme ||
          typeof result.importedSoundVolume === 'number')
      ) {
        let nextLanguage = initialLanguageRef.current;
        let nextFont = initialFontRef.current;
        let nextWeight = initialFontWeightRef.current;
        let nextSpacing = initialLetterSpacingRef.current;
        let nextGradient = initialGradientModeRef.current;
        let nextSoundTheme = initialSoundThemeRef.current;
        let nextSoundVolume = initialSoundVolumeRef.current;

        if (result.importedDisplayName) {
          setDisplayName(result.importedDisplayName);
          initialNameRef.current = result.importedDisplayName;
        }
        if (result.importedPhotoURL) {
          const normalizedPhoto = normalizeProfilePhotoURL(result.importedPhotoURL);
          setSelectedAvatar(normalizedPhoto);
          initialAvatarRef.current = normalizedPhoto;
        }
        if (result.importedLanguage) {
          nextLanguage = result.importedLanguage;
          setSelectedLanguage(nextLanguage);
          initialLanguageRef.current = nextLanguage;
          applyAppLanguage(nextLanguage, true);
        }
        if (result.importedFont) {
          nextFont = result.importedFont;
          setSelectedFont(nextFont);
          initialFontRef.current = nextFont;
          applyAppFont(nextFont, true);
        }
        if (result.importedFontWeightMode) {
          nextWeight = applyFontWeightMode(result.importedFontWeightMode, true);
          setSelectedFontWeight(nextWeight);
          initialFontWeightRef.current = nextWeight;
        }
        if (result.importedLetterSpacingMode) {
          nextSpacing = applyLetterSpacingMode(result.importedLetterSpacingMode, true);
          setSelectedLetterSpacing(nextSpacing);
          initialLetterSpacingRef.current = nextSpacing;
        }
        if (result.importedGradient) {
          nextGradient = applyGradientMode(result.importedGradient, true);
          setSelectedGradientMode(nextGradient);
          initialGradientModeRef.current = nextGradient;
        }
        if (result.importedSoundTheme) {
          nextSoundTheme = applySoundTheme(result.importedSoundTheme, true);
          setSelectedSoundTheme(nextSoundTheme);
          initialSoundThemeRef.current = nextSoundTheme;
        }
        if (typeof result.importedSoundVolume === 'number') {
          nextSoundVolume = applySoundVolume(result.importedSoundVolume, true);
          setSelectedSoundVolume(nextSoundVolume);
          initialSoundVolumeRef.current = nextSoundVolume;
        }
        await updateUserProfile(user.uid, {
          ...(result.importedDisplayName ? { displayName: result.importedDisplayName } : {}),
          ...(result.importedPhotoURL
            ? { photoURL: normalizeProfilePhotoURL(result.importedPhotoURL) }
            : {}),
          language: nextLanguage,
          selectedFont: nextFont,
          fontWeightMode: nextWeight,
          letterSpacingMode: nextSpacing,
          gradientMode: nextGradient,
          soundTheme: nextSoundTheme,
          soundVolume: nextSoundVolume,
        });
        await refreshUserProfile();
      }

      await Promise.all([
        refreshTasks(),
        refreshHabits(),
        refreshTaskPresets(),
        refreshHabitSets(),
        refreshCategories(),
        refreshAnalytics(),
      ]);

      if (importMode === 'merge') {
        const details: string[] = [];
        if (result.tasksAddedCount > 0) details.push(`+${result.tasksAddedCount} ${pick('tasks', 'งาน')}`);
        if (result.tasksUpdatedCount > 0) details.push(`${result.tasksUpdatedCount} ${pick('tasks updated', 'งานอัปเดต')}`);
        if (result.habitsAddedCount > 0) details.push(`+${result.habitsAddedCount} ${pick('habits', 'กิจวัตร')}`);
        if (result.habitsMergedCount > 0) details.push(`${result.habitsMergedCount} ${pick('habits merged', 'กิจวัตรรวมแล้ว')}`);
        const summary = details.length > 0 ? ` (${details.join(', ')})` : '';
        playActionSound();
        showToast(
          pick(`Backup merged successfully!${summary}`, `รวมข้อมูลสำรองเรียบร้อยแล้ว!${summary}`),
          'success'
        );
      } else {
        playActionSound();
        showToast(
          pick('Backup imported successfully!', 'นำเข้าข้อมูลสำรองเรียบร้อยแล้ว!'),
          'success'
        );
      }
      setIsImportDialogOpen(false);
    } catch (err: any) {
      const msg = err.message || pick('Failed to import backup file', 'นำเข้าไฟล์สำรองไม่สำเร็จ');
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsImporting(false);
    }
  };

  const handleResetTasks = async () => {
    if (!user) return;
    try {
      setIsResetting(true);
      await resetUserTasks(user.uid);
      await resetUserTaskPresets(user.uid);
      setIsResetTasksOpen(false);
      refreshTasks();
      refreshTaskPresets();
      refreshAnalytics();
      playDeleteSound();
      showToast(pick('Reset all tasks and periods.', 'ล้างงานและ Period ทั้งหมดเรียบร้อย'), 'success');
    } catch (err) {
      console.error('Error resetting tasks:', err);
      showToast(pick('Failed to reset tasks', 'ล้างข้อมูลงานไม่สำเร็จ'), 'error');
    } finally {
      setIsResetting(false);
    }
  };

  const handleResetHabits = async () => {
    if (!user) return;
    try {
      setIsResetting(true);
      await resetUserDailyHabits(user.uid);
      await resetUserHabitSets(user.uid);
      setIsResetHabitsOpen(false);
      refreshHabits();
      refreshHabitSets();
      refreshAnalytics();
      playDeleteSound();
      showToast(pick('Reset all habits and routines.', 'ล้างกิจวัตรและ Routine ทั้งหมดเรียบร้อย'), 'success');
    } catch (err) {
      console.error('Error resetting habits:', err);
      showToast(pick('Failed to reset habits', 'ล้างข้อมูลกิจวัตรไม่สำเร็จ'), 'error');
    } finally {
      setIsResetting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user || deleteConfirmation.trim() !== deleteConfirmName) return;
    try {
      setIsDeletingAccount(true);
      setError(null);
      await reauthenticateCurrentUser(usesPasswordProvider ? deletePassword : undefined);
      await deleteUserData(user.uid);
      await deleteAuthenticatedUser();
      setIsDeleteDialogOpen(false);
      onClose();
    } catch (err: any) {
      const message =
        err?.code === 'auth/wrong-password' || err?.code === 'auth/invalid-credential'
          ? 'Incorrect password. Your account was not deleted.'
          : err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request'
          ? 'Google verification was cancelled. Your account was not deleted.'
          : err?.message || 'Could not delete the account. Please try again.';
      setError(message);
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const navItems: Array<{
    id: SettingsTab;
    label: string;
    mobileLabel: string;
    description: string;
    icon: typeof User;
    danger?: boolean;
  }> = [
    {
      id: 'appearance',
      label: t.settings.tabAppearance,
      mobileLabel: pick('Appearance', 'หน้าตา'),
      description: pick('Language, font, theme & audio', 'ภาษา ฟอนต์ โทนสี และเสียง'),
      icon: Palette,
    },
    {
      id: 'profile',
      label: t.settings.tabProfile,
      mobileLabel: t.settings.tabProfile,
      description: pick('Display name & avatar', 'ชื่อและรูปโปรไฟล์'),
      icon: User,
    },
    {
      id: 'data',
      label: t.settings.tabData,
      mobileLabel: pick('Data', 'ข้อมูล'),
      description: pick('Backup, reset & danger zone', 'สำรองข้อมูลและจัดการบัญชี'),
      icon: Database,
      danger: true,
    },
  ];

  return (
    <div
      className={`${backdropClass} fixed inset-0 bg-gradient-to-b from-slate-950/45 via-purple-950/30 to-slate-950/45 backdrop-blur-sm flex items-center justify-center z-50 p-2.5 sm:p-4`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) handleClose();
      }}
    >
      <div className={`${panelClass} w-full max-w-3xl max-h-[92dvh] sm:max-h-[86dvh] flex flex-col bg-[#f1e9fa] border border-purple-300/80 rounded-3xl shadow-[0_24px_60px_rgba(59,7,100,0.34)] overflow-hidden`}>
        {/* Hero Header (matches all 3 pages & Deadline Calendar — Inverted Hierarchy in Dark Mode) */}
        <div className="modal-hero-header bg-gradient-to-br from-[#3b0764] via-[#581c87] to-[#701a75] text-white px-4 py-3.5 sm:px-6 sm:py-4 shrink-0 relative overflow-hidden">
          <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-pink-500/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center shrink-0">
                <Settings className="text-amber-300" size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-xl font-black text-white leading-tight truncate">
                    {t.settings.title}
                  </h2>
                  {hasUnsavedChanges && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-400/25 border border-amber-300/45 text-amber-200 text-[10px] font-bold whitespace-nowrap">
                      {pick('Unsaved', 'ยังไม่บันทึก')}
                    </span>
                  )}
                </div>
                <p className="text-[11px] sm:text-xs text-purple-200/85 truncate">
                  {t.settings.subtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              disabled={busy}
              className="h-9 w-9 rounded-xl bg-white/10 hover:bg-white/20 text-purple-100 hover:text-white transition flex items-center justify-center border border-white/15 shrink-0 disabled:opacity-50"
              aria-label="Close settings"
            >
              <X size={18} />
            </button>
          </div>

          {/* Mobile Segmented Tabs (< md) with Sliding Pill */}
          <div className="relative z-10 mt-3 grid grid-cols-3 gap-1 p-1 rounded-2xl bg-black/25 border border-white/15 md:hidden">
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-1 bottom-1 left-1 rounded-xl shadow-sm transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                activeTab === 'data'
                  ? 'bg-rose-500'
                  : 'bg-gradient-to-r from-purple-500 to-pink-500'
              }`}
              style={{
                width: 'calc((100% - 16px) / 3)',
                transform: `translate3d(calc(${Math.max(
                  0,
                  navItems.findIndex((i) => i.id === activeTab)
                )} * (100% + 4px)), 0, 0)`,
              }}
            />
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-sound="switch"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative z-10 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold transition-colors ${
                    isActive
                      ? 'text-white'
                      : 'text-purple-200 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon size={14} />
                  <span className="truncate">{item.mobileLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Workspace: Desktop Left Sidebar + Scrollable Content */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Desktop Left Sidebar */}
          <aside className="hidden md:flex md:flex-col justify-between w-56 shrink-0 bg-white border-r border-purple-200/75 p-3">
            <nav className="space-y-1.5" aria-label="Settings sections">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-sound="switch"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-2xl transition-all flex items-start gap-2.5 border ${
                      isActive
                        ? item.danger
                          ? 'bg-rose-50 border-rose-200 text-rose-800 shadow-2xs'
                          : 'bg-purple-50/90 border-purple-200 text-purple-900 shadow-2xs'
                        : 'bg-transparent border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <div
                      className={`mt-0.5 w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive
                          ? item.danger
                            ? 'bg-rose-500 text-white'
                            : 'bg-purple-600 text-white'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Icon size={14} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold leading-tight truncate">{item.label}</div>
                      <div className="text-[10.5px] text-slate-400 leading-tight mt-0.5 truncate">
                        {item.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>

            {/* Compact Signed-in User Badge */}
            <div className="p-2.5 rounded-2xl bg-purple-50/60 border border-purple-100/90 flex items-center gap-2.5">
              {normalizedSelectedAvatar ? (
                <img
                  src={normalizedSelectedAvatar}
                  alt={displayName || 'User'}
                  className="w-8 h-8 rounded-xl object-cover border border-purple-200 bg-white shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-8 h-8 rounded-xl bg-purple-200 text-purple-800 font-bold text-xs flex items-center justify-center shrink-0">
                  {(displayName || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 truncate">
                  {displayName || 'Account'}
                </p>
                <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
              </div>
            </div>
          </aside>

          {/* Scrollable Content Body */}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4 [will-change:scroll-position] transform-gpu">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs sm:text-sm font-semibold">
                {error}
              </div>
            )}
            {success && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-xs sm:text-sm font-semibold flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{t.settings.saveSuccess}</span>
              </div>
            )}

            {activeTab === 'appearance' && (
              <AppearanceSoundSection
                selectedLanguage={selectedLanguage}
                onSelectLanguage={handleLanguageSelect}
                selectedFont={selectedFont}
                onSelectFont={handleFontSelect}
                selectedFontWeight={selectedFontWeight}
                onSelectFontWeight={handleFontWeightSelect}
                selectedLetterSpacing={selectedLetterSpacing}
                onSelectLetterSpacing={handleLetterSpacingSelect}
                selectedGradientMode={selectedGradientMode}
                onSelectGradientMode={handleGradientModeSelect}
                selectedSoundTheme={selectedSoundTheme}
                onSelectSoundTheme={handleSoundThemeSelect}
                selectedSoundVolume={selectedSoundVolume}
                onSelectSoundVolume={handleSoundVolumeSelect}
                onResetDefaults={handleResetAppearanceDefaults}
                isAtDefaults={isAtAppearanceDefaults}
                disabled={busy}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileSection
                displayName={displayName}
                email={user?.email || ''}
                onDisplayNameChange={setDisplayName}
                googlePhotoURL={googlePhotoURL}
                normalizedSelectedAvatar={normalizedSelectedAvatar}
                isCustomUpload={isCustomUpload}
                isUploading={isUploading}
                onSelectAvatar={setSelectedAvatar}
                onUploadFile={handleUploadFile}
                disabled={busy}
              />
            )}

            {activeTab === 'data' && (
              <DataDangerZoneTab
                disabled={busy}
                isExporting={isExporting}
                onExportClick={() => setIsExportDialogOpen(true)}
                onImportClick={() => {
                  setImportMode('replace');
                  setIsImportDialogOpen(true);
                }}
                onResetTasksClick={() => setIsResetTasksOpen(true)}
                onResetHabitsClick={() => setIsResetHabitsOpen(true)}
                onDeleteAccountClick={() => setIsDeleteDialogOpen(true)}
              />
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5 border-t border-purple-100 bg-white shrink-0">
          {activeTab === 'data' && !hasUnsavedChanges ? (
            <div className="w-full flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                disabled={busy}
                className="min-h-[40px] px-6 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold rounded-xl border border-slate-200 transition disabled:opacity-50"
              >
                {t.common.close}
              </button>
            </div>
          ) : (
            <>
              <span className="hidden sm:inline text-xs text-slate-400 font-medium">
                {hasUnsavedChanges
                  ? pick('Previewing live — click Save to keep changes', 'กำลังแสดงตัวอย่างจริง — กดบันทึกเพื่อเก็บค่า')
                  : pick('All changes saved', 'บันทึกการตั้งค่าแล้ว')}
              </span>
              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={busy}
                  className="flex-1 sm:flex-none min-h-[40px] px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold rounded-xl border border-slate-200 transition disabled:opacity-50"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={busy}
                  className="flex-1 sm:flex-none min-h-[40px] px-6 py-2 bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md shadow-purple-500/25 hover:brightness-105 transition disabled:opacity-50"
                >
                  {isSaving ? t.common.saving : t.common.saveChanges}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Sub-Dialogs */}
      <ConfirmDialog
        isOpen={isResetTasksOpen}
        title={pick('Reset All Tasks?', 'ล้างงานทั้งหมด?')}
        description={pick(
          'This action will delete all completed and pending tasks and reset your periods. This cannot be undone.',
          'การดำเนินการนี้จะลบงานทั้งหมด (ทั้งที่ค้างและเสร็จแล้ว) และรีเซ็ต Period ทั้งหมด ไม่สามารถกู้คืนได้'
        )}
        confirmLabel={pick('Yes, Reset Tasks', 'ยืนยันล้างงาน')}
        loadingLabel={pick('Resetting...', 'กำลังล้าง...')}
        isLoading={isResetting}
        tone="warning"
        icon={<RotateCcw className="h-6 w-6 text-amber-600" />}
        zIndexClass="z-[60]"
        onCancel={() => setIsResetTasksOpen(false)}
        onConfirm={handleResetTasks}
      />

      <ConfirmDialog
        isOpen={isResetHabitsOpen}
        title={pick('Reset All Habits?', 'ล้าง Habit ทั้งหมด?')}
        description={pick(
          'This action will delete all daily habits, completion histories, and routines. This cannot be undone.',
          'การดำเนินการนี้จะลบ Habit ประวัติการทำ และ Routine ทั้งหมด ไม่สามารถกู้คืนได้'
        )}
        confirmLabel={pick('Yes, Reset Habits', 'ยืนยันล้าง Habit')}
        loadingLabel={pick('Resetting...', 'กำลังล้าง...')}
        isLoading={isResetting}
        tone="warning"
        icon={<RotateCcw className="h-6 w-6 text-amber-600" />}
        zIndexClass="z-[60]"
        onCancel={() => setIsResetHabitsOpen(false)}
        onConfirm={handleResetHabits}
      />

      <ConfirmDialog
        isOpen={isExportDialogOpen}
        title={pick('Export Data Backup?', 'ส่งออกไฟล์ Backup?')}
        description={pick(
          'This will download a JSON file containing all your tasks, habits, schedules, categories, periods/routines, and preferences.',
          'ระบบจะดาวน์โหลดไฟล์ JSON ที่มีข้อมูลงาน, Habit, ตารางเวลา, หมวดหมู่, Period/Routine และการตั้งค่าทั้งหมดของคุณ'
        )}
        confirmLabel={pick('Yes, Export', 'ส่งออกเลย')}
        loadingLabel={t.settings.exporting}
        isLoading={isExporting}
        tone="primary"
        icon={<Download className="h-6 w-6 text-purple-600" />}
        zIndexClass="z-[60]"
        onCancel={() => setIsExportDialogOpen(false)}
        onConfirm={handleConfirmExport}
      />

      <ImportBackupDialog
        isOpen={isImportDialogOpen}
        importMode={importMode}
        isImporting={isImporting}
        onImportModeChange={setImportMode}
        onImportFile={handleImportFile}
        onClose={() => setIsImportDialogOpen(false)}
      />

      <DeleteAccountDialog
        isOpen={isDeleteDialogOpen}
        usesPasswordProvider={usesPasswordProvider}
        deleteConfirmName={deleteConfirmName}
        deletePassword={deletePassword}
        deleteConfirmation={deleteConfirmation}
        error={error}
        isDeleting={isDeletingAccount}
        onPasswordChange={setDeletePassword}
        onConfirmationChange={setDeleteConfirmation}
        onCancel={() => {
          setError(null);
          setIsDeleteDialogOpen(false);
        }}
        onConfirm={handleDeleteAccount}
      />
    </div>
  );
});
