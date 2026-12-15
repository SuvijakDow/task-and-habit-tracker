import React, { useMemo, useRef, useState } from 'react';
import { Check, ImagePlus, Mail, Shuffle, Sparkles, Upload, User } from 'lucide-react';
import { AVATAR_PACKS, DEFAULT_AVATARS, normalizeProfilePhotoURL } from '@/services/userService';
import { AvatarPackId } from '@/constants/avatars';
import { useLanguage } from '@/context/LanguageContext';

interface ProfileSectionProps {
  displayName: string;
  email: string;
  onDisplayNameChange: (value: string) => void;
  googlePhotoURL?: string | null;
  normalizedSelectedAvatar: string;
  isCustomUpload: boolean;
  isUploading: boolean;
  onSelectAvatar: (url: string) => void;
  onUploadFile: (file: File) => void;
  disabled: boolean;
}

export const ProfileSection: React.FC<ProfileSectionProps> = ({
  displayName,
  email,
  onDisplayNameChange,
  googlePhotoURL,
  normalizedSelectedAvatar,
  isCustomUpload,
  isUploading,
  onSelectAvatar,
  onUploadFile,
  disabled,
}) => {
  const { t, pick } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const initialPackId = useMemo<AvatarPackId>(() => {
    const matched = AVATAR_PACKS.find((pack) =>
      pack.items.some(
        (item) => normalizeProfilePhotoURL(item.url) === normalizedSelectedAvatar
      )
    );
    return matched?.id || 'mascots';
  }, [normalizedSelectedAvatar]);

  const [activePackId, setActivePackId] = useState<AvatarPackId>(initialPackId);

  const activePack =
    AVATAR_PACKS.find((pack) => pack.id === activePackId) || AVATAR_PACKS[0];
  const normalizedGooglePhoto = normalizeProfilePhotoURL(googlePhotoURL);
  const isGooglePhotoSelected =
    Boolean(normalizedGooglePhoto) && normalizedSelectedAvatar === normalizedGooglePhoto;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleShuffleAvatar = () => {
    const candidates = DEFAULT_AVATARS.filter(
      (url) => normalizeProfilePhotoURL(url) !== normalizedSelectedAvatar
    );
    const pool = candidates.length > 0 ? candidates : DEFAULT_AVATARS;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    onSelectAvatar(picked);

    const matchedPack = AVATAR_PACKS.find((pack) =>
      pack.items.some((item) => item.url === picked)
    );
    if (matchedPack) {
      setActivePackId(matchedPack.id);
    }
  };

  return (
    <div className="space-y-4">
      {/* Unified Profile Identity & Display Name Card */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-3.5">
        <div className="flex items-center gap-3.5">
          {/* Circular Avatar matching Navbar */}
          <div className="relative shrink-0">
            <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-full p-[2.5px] bg-gradient-to-tr from-purple-500 via-fuchsia-500 to-amber-300 shadow-sm">
              <div className="w-full h-full rounded-full overflow-hidden bg-white border-2 border-white">
                {normalizedSelectedAvatar ? (
                  <img
                    src={normalizedSelectedAvatar}
                    alt="Current avatar"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full bg-purple-100 flex items-center justify-center">
                    <ImagePlus className="text-purple-400" size={22} />
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {displayName.trim() || pick('Your Profile', 'โปรไฟล์ของคุณ')}
              </h3>
              {isCustomUpload && (
                <span className="text-[10px] font-bold text-purple-700 bg-purple-100/80 px-2 py-0.5 rounded-full shrink-0">
                  {pick('Custom', 'อัปโหลด')}
                </span>
              )}
            </div>
            {email && (
              <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5 truncate">
                <Mail className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                <span className="truncate">{email}</span>
              </p>
            )}
            <p className="text-[10.5px] text-slate-400 mt-1 truncate">
              {pick('JPG, PNG, WebP · Max 5MB', 'รองรับ JPG, PNG, WebP · สูงสุด 5MB')}
            </p>
          </div>
        </div>

        {/* Full-Width Single-Row Avatar Actions (Zero awkward orphan wrap on mobile) */}
        <div
          className={`grid gap-2 ${normalizedGooglePhoto ? 'grid-cols-3' : 'grid-cols-2'}`}
        >
          <button
            type="button"
            data-sound="switch"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            className="h-9 px-2 sm:px-3 inline-flex items-center justify-center gap-1.5 bg-purple-50/90 border border-purple-200/90 text-purple-700 font-bold rounded-xl hover:bg-purple-100/80 hover:border-purple-300 transition-colors disabled:opacity-50 text-[11px] sm:text-xs whitespace-nowrap min-w-0"
          >
            <Upload size={13} className="shrink-0" />
            <span className="truncate">
              {isUploading ? t.settings.uploading : pick('Upload', 'อัปโหลด')}
            </span>
          </button>

          <button
            type="button"
            data-sound="switch"
            onClick={handleShuffleAvatar}
            disabled={disabled}
            className="h-9 px-2 sm:px-3 inline-flex items-center justify-center gap-1.5 bg-slate-50 border border-purple-200/80 text-slate-700 font-bold rounded-xl hover:bg-purple-50 hover:text-purple-700 hover:border-purple-300 transition-colors disabled:opacity-50 text-[11px] sm:text-xs whitespace-nowrap min-w-0"
          >
            <Shuffle size={13} className="shrink-0" />
            <span className="truncate">{pick('Random', 'สุ่มอวตาร')}</span>
          </button>

          {normalizedGooglePhoto && (
            <button
              type="button"
              data-sound="switch"
              onClick={() => onSelectAvatar(normalizedGooglePhoto)}
              disabled={disabled}
              className={`h-9 px-2 sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-xl border text-[11px] sm:text-xs font-bold transition-colors disabled:opacity-50 whitespace-nowrap min-w-0 ${
                isGooglePhotoSelected
                  ? 'bg-purple-600 text-white border-transparent shadow-2xs'
                  : 'bg-slate-50 border-purple-200/80 text-slate-700 hover:border-purple-300 hover:bg-purple-50'
              }`}
            >
              <img
                src={normalizedGooglePhoto}
                alt="Google account avatar"
                className="w-4 h-4 rounded-full object-cover bg-white shrink-0"
                referrerPolicy="no-referrer"
              />
              <span className="truncate">{pick('Google', 'Google')}</span>
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Upload profile photo"
        />

        {/* Display Name Input (Integrated cleanly inside the same card) */}
        <div className="pt-3.5 border-t border-purple-100/80 space-y-1.5">
          <label
            htmlFor="settings-displayName"
            className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider"
          >
            <User className="w-3.5 h-3.5 text-purple-600" />
            <span>{t.settings.displayName}</span>
          </label>
          <input
            id="settings-displayName"
            type="text"
            value={displayName}
            onChange={(e) => onDisplayNameChange(e.target.value)}
            placeholder={t.auth.yourName}
            disabled={disabled}
            className="w-full h-10 sm:h-11 px-3.5 bg-slate-50/70 border border-purple-200/80 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-400/35 focus:border-purple-500 disabled:opacity-50 transition-colors text-sm font-semibold text-slate-900 placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* Cute Minimal Preset Avatars Studio */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
            <span>{pick('Cute Minimal Avatars', 'อวตารมินิมอล')}</span>
          </span>

          {/* Style Pack Selector Pills with Sliding Indicator */}
          <div className="relative w-full sm:w-auto grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100/90 border border-purple-100/80">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-lg bg-purple-600 shadow-2xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{
                width: 'calc((100% - 16px) / 3)',
                transform: `translate3d(calc(${Math.max(
                  0,
                  AVATAR_PACKS.findIndex((p) => p.id === activePack.id)
                )} * (100% + 4px)), 0, 0)`,
              }}
            />
            {AVATAR_PACKS.map((pack) => {
              const isActive = pack.id === activePack.id;
              return (
                <button
                  key={pack.id}
                  type="button"
                  data-sound="switch"
                  onClick={() => setActivePackId(pack.id)}
                  className={`relative z-10 px-2.5 py-1.5 sm:py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap text-center ${
                    isActive
                      ? 'text-white'
                      : 'text-slate-600 hover:text-purple-700'
                  }`}
                >
                  {pick(pack.labelEn, pack.labelTh)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean 4x2 (Mobile) / 8x1 (Desktop) Circular Avatar Row */}
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5 sm:gap-2">
          {activePack.items.map((avatar) => {
            const normalizedAvatarURL = normalizeProfilePhotoURL(avatar.url);
            const isSelected = normalizedSelectedAvatar === normalizedAvatarURL;

            return (
              <button
                key={avatar.id}
                type="button"
                data-sound="switch"
                onClick={() => onSelectAvatar(avatar.url)}
                disabled={disabled}
                className={`group relative aspect-square rounded-full transition-transform duration-150 disabled:opacity-50 cursor-pointer ${
                  isSelected
                    ? 'ring-2 ring-purple-600 ring-offset-2 scale-105'
                    : 'ring-1 ring-purple-200/70 hover:ring-purple-400 hover:scale-105'
                }`}
                title={avatar.label}
                aria-label={avatar.label}
              >
                <div className="w-full h-full rounded-full overflow-hidden bg-slate-50">
                  <img
                    src={normalizedAvatarURL}
                    alt={avatar.label}
                    className="w-full h-full object-cover"
                    decoding="async"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                </div>
                {isSelected && (
                  <span className="absolute -bottom-0.5 -right-0.5 h-4 w-4 bg-purple-600 rounded-full flex items-center justify-center ring-2 ring-white shadow-xs">
                    <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
