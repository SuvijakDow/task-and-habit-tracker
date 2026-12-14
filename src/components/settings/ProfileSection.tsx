import React, { useRef } from 'react';
import { Check, ImagePlus, Mail, Upload, User } from 'lucide-react';
import { normalizeProfilePhotoURL } from '@/services/userService';
import { useLanguage } from '@/context/LanguageContext';

interface ProfileSectionProps {
  displayName: string;
  email: string;
  onDisplayNameChange: (value: string) => void;
  avatarOptions: string[];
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
  avatarOptions,
  normalizedSelectedAvatar,
  isCustomUpload,
  isUploading,
  onSelectAvatar,
  onUploadFile,
  disabled,
}) => {
  const { t, pick } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      {/* Account Overview Strip */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-50/90 via-pink-50/40 to-white border border-purple-200/80 flex items-center gap-3.5 shadow-2xs">
        <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl border-2 border-purple-400/80 overflow-hidden shadow-sm shrink-0 bg-white">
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

        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold text-slate-900 truncate">
            {displayName.trim() || pick('Your Profile', 'โปรไฟล์ของคุณ')}
          </h3>
          {email && (
            <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5 truncate">
              <Mail className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <span className="truncate">{email}</span>
            </p>
          )}
          <div className="mt-2 flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-purple-200 text-purple-700 font-semibold rounded-xl hover:bg-purple-50 hover:border-purple-300 transition-colors disabled:opacity-50 text-xs shadow-2xs"
            >
              <Upload size={13} />
              <span>{isUploading ? t.settings.uploading : t.settings.uploadPhoto}</span>
            </button>
            {isCustomUpload && (
              <span className="text-[11px] font-semibold text-purple-600 bg-purple-100/80 px-2 py-0.5 rounded-lg">
                {pick('Custom Photo', 'รูปที่อัปโหลด')}
              </span>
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
        </div>
      </div>

      {/* Display Name */}
      <div className="p-4 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-2">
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
          className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50/70 border border-purple-200/80 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-400/40 focus:border-purple-500 disabled:opacity-50 transition-all text-sm font-semibold text-slate-900 placeholder-slate-400"
        />
      </div>

      {/* Default Avatars Grid */}
      <div className="p-4 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            {t.settings.orChooseAvatar}
          </span>
          <span className="text-[11px] text-slate-400 font-medium">
            {pick('JPG, PNG, WebP · Max 5MB', 'JPG, PNG, WebP · สูงสุด 5MB')}
          </span>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-8 gap-2">
          {avatarOptions.map((avatarURL, index) => {
            const normalizedAvatarURL = normalizeProfilePhotoURL(avatarURL);
            const isSelected = normalizedSelectedAvatar === normalizedAvatarURL;

            return (
              <button
                key={index}
                type="button"
                data-sound="switch"
                onClick={() => onSelectAvatar(avatarURL)}
                disabled={disabled}
                className={`relative aspect-square rounded-xl border-2 overflow-hidden transition-all duration-150 disabled:opacity-50 cursor-pointer ${
                  isSelected
                    ? 'border-purple-600 ring-2 ring-purple-500/25 shadow-sm bg-purple-50 scale-[1.03]'
                    : 'border-slate-100 hover:border-purple-300 bg-slate-50/70'
                }`}
                title={`Avatar option ${index + 1}`}
              >
                <img
                  src={normalizedAvatarURL}
                  alt={`Avatar ${index + 1}`}
                  className="w-full h-full object-cover"
                  decoding="async"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
                {isSelected && (
                  <div className="absolute inset-0 bg-purple-900/20 flex items-center justify-center">
                    <div className="h-4 w-4 bg-purple-600 rounded-full flex items-center justify-center ring-1 ring-white">
                      <Check className="w-2.5 h-2.5 text-white" />
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
