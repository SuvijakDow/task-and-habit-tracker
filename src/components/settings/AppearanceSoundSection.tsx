import React from 'react';
import {
  CalendarDays,
  Check,
  Eye,
  Globe,
  Moon,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  APP_FONTS,
  FONT_WEIGHT_OPTIONS,
  FontWeightMode,
  LETTER_SPACING_OPTIONS,
  LetterSpacingMode,
} from '@/utils/fontUtils';
import { GradientMode, composeThemeMode, parseThemeMode } from '@/utils/gradientUtils';
import { SOUND_THEMES, SoundTheme } from '@/utils/audio';
import { AppLanguage } from '@/i18n';
import { useLanguage } from '@/context/LanguageContext';

interface AppearanceSoundSectionProps {
  selectedLanguage: AppLanguage;
  onSelectLanguage: (lang: AppLanguage) => void;
  selectedFont: string;
  onSelectFont: (fontId: string) => void;
  selectedFontWeight: FontWeightMode;
  onSelectFontWeight: (mode: FontWeightMode) => void;
  selectedLetterSpacing: LetterSpacingMode;
  onSelectLetterSpacing: (mode: LetterSpacingMode) => void;
  selectedGradientMode: GradientMode;
  onSelectGradientMode: (mode: GradientMode) => void;
  selectedSoundTheme: SoundTheme;
  onSelectSoundTheme: (theme: SoundTheme) => void;
  selectedSoundVolume: number;
  onSelectSoundVolume: (volume: number, preview?: boolean) => void;
  onResetDefaults: () => void;
  isAtDefaults: boolean;
  disabled: boolean;
}

export const AppearanceSoundSection: React.FC<AppearanceSoundSectionProps> = React.memo(({
  selectedLanguage,
  onSelectLanguage,
  selectedFont,
  onSelectFont,
  selectedFontWeight,
  onSelectFontWeight,
  selectedLetterSpacing,
  onSelectLetterSpacing,
  selectedGradientMode,
  onSelectGradientMode,
  selectedSoundTheme,
  onSelectSoundTheme,
  selectedSoundVolume,
  onSelectSoundVolume,
  onResetDefaults,
  isAtDefaults,
  disabled,
}) => {
  const { t, isThai, pick } = useLanguage();
  const activeFont = APP_FONTS.find((f) => f.id === selectedFont) || APP_FONTS[0];
  const { colorScheme, gradientEnabled } = parseThemeMode(selectedGradientMode);
  const activeThemeBadge = isThai
    ? `${colorScheme === 'dark' ? 'มืด' : 'สว่าง'} · ${gradientEnabled ? 'ไล่สี' : 'สีเรียบ'}`
    : `${colorScheme === 'dark' ? 'Dark' : 'Light'} · ${gradientEnabled ? 'Gradient' : 'Solid'}`;

  const weightLabels: Record<FontWeightMode, { label: string; hint: string }> = {
    light: { label: t.settings.weightLight, hint: t.settings.weightLightHint },
    balanced: { label: t.settings.weightBalanced, hint: t.settings.weightBalancedHint },
    bold: { label: t.settings.weightBold, hint: t.settings.weightBoldHint },
  };

  const spacingLabels: Record<LetterSpacingMode, string> = {
    tight: t.settings.spacingTight,
    normal: t.settings.spacingNormal,
    relaxed: t.settings.spacingRelaxed,
    wide: t.settings.spacingWide,
  };

  const soundDescriptions: Record<SoundTheme, string> = {
    bubble: t.settings.soundBubbleDesc,
    crisp: t.settings.soundCrispDesc,
    arcade: t.settings.soundArcadeDesc,
    off: t.settings.soundOffDesc,
  };

  return (
    <div className="space-y-4">
      {/* Live Preview Specimen Stage (Non-interactive, reflects all 4 themes + typography) */}
      <div className="p-3 sm:p-3.5 rounded-2xl bg-purple-50/70 border-2 border-dashed border-purple-300/80 space-y-2.5">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="text-[11px] font-bold text-purple-800 uppercase tracking-wider flex items-center gap-1.5 min-w-0">
            <Eye className="w-3.5 h-3.5 text-purple-600 shrink-0" />
            <span className="truncate">
              {t.settings.livePreview} · {activeFont.name}
            </span>
          </div>
          <button
            type="button"
            data-sound="switch"
            disabled={disabled || isAtDefaults}
            onClick={onResetDefaults}
            title={pick(
              'Reset to default settings (Thai · IBM Plex · Light/Tight · Light Solid · Soft Bubble 75%)',
              'รีเซ็ตเป็นค่าเริ่มต้น (ไทย · IBM Plex · บางสุด/ชิดสุด · สว่างสีเรียบ · Soft Bubble กลาง)'
            )}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white hover:bg-purple-100 text-purple-700 border border-purple-200/90 text-[10px] font-bold transition whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-2.5 h-2.5 shrink-0" />
            <span>{t.settings.resetTuning}</span>
          </button>
        </div>

        {/* Non-interactive Mini-App Preview Stage (shows Canvas + Inverted Header + Card + Gradient/Solid) */}
        <div
          aria-hidden="true"
          className="theme-preview-locked pointer-events-none select-none cursor-default rounded-xl overflow-hidden border transition-all"
          style={
            colorScheme === 'dark'
              ? gradientEnabled
                ? {
                    backgroundImage:
                      'radial-gradient(110% 95% at 8% 0%, rgba(139, 92, 246, 0.28), transparent 58%), radial-gradient(95% 95% at 95% 100%, rgba(217, 70, 239, 0.18), transparent 56%), linear-gradient(145deg, #1d192d 0%, #26203c 100%)',
                    borderColor: 'rgba(196, 181, 253, 0.28)',
                  }
                : {
                    backgroundColor: '#1c192b',
                    borderColor: 'rgba(196, 181, 253, 0.24)',
                  }
              : gradientEnabled
              ? {
                  backgroundImage:
                    'linear-gradient(135deg, #f2d5ec 0%, #e6d7f5 50%, #d8e5fb 100%)',
                  borderColor: 'rgba(139, 92, 246, 0.28)',
                }
              : {
                  backgroundColor: '#e6d7f5',
                  borderColor: 'rgba(124, 58, 237, 0.24)',
                }
          }
        >
          {/* Mini Header Strip (Light -> #1E1B3A deep violet | Dark -> #241F36 muted slate-violet) */}
          <div
            className="theme-preview-locked px-2.5 py-1.5 flex items-center justify-between gap-2 border-b"
            style={
              colorScheme === 'dark'
                ? gradientEnabled
                  ? {
                      backgroundImage: 'linear-gradient(90deg, #241f36, #31294d, #241f36)',
                      borderBottomColor: 'rgba(196, 181, 253, 0.22)',
                    }
                  : {
                      backgroundColor: '#241f36',
                      borderBottomColor: 'rgba(196, 181, 253, 0.18)',
                    }
                : gradientEnabled
                ? {
                    backgroundImage: 'linear-gradient(90deg, #1e1b3a, #2e2156, #1e1b3a)',
                    borderBottomColor: 'rgba(167, 139, 250, 0.28)',
                  }
                : {
                    backgroundColor: '#1e1b3a',
                    borderBottomColor: 'rgba(167, 139, 250, 0.22)',
                  }
            }
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="theme-preview-locked px-2 py-0.5 rounded-md text-[9.5px] font-bold text-white shadow-sm"
                style={
                  gradientEnabled
                    ? { backgroundImage: 'linear-gradient(90deg, #9333ea, #ec4899)' }
                    : { backgroundColor: '#7c3aed' }
                }
              >
                {t.nav.tasks}
              </span>
              <span
                className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-md"
                style={{
                  color: colorScheme === 'dark' ? '#ddd6fe' : 'rgba(221, 214, 254, 0.9)',
                }}
              >
                {t.nav.habitsShort}
              </span>
            </div>

            <span
              className="theme-preview-locked px-2 py-0.5 rounded-md text-[9.5px] font-extrabold text-white shrink-0"
              style={
                gradientEnabled
                  ? { backgroundImage: 'linear-gradient(90deg, #ec4899, #f43f5e)' }
                  : { backgroundColor: '#db2777' }
              }
            >
              + {t.common.add}
            </span>
          </div>

          {/* Inner Specimen Task Card over Canvas */}
          <div className="p-2.5">
            <div className="glass-card relative overflow-hidden p-2.5 sm:p-3 rounded-xl border border-purple-200/75 space-y-2">
              <div
                className="theme-preview-locked absolute left-0 top-0 bottom-0 w-1"
                style={
                  gradientEnabled
                    ? { backgroundImage: 'linear-gradient(to bottom, #9333ea, #ec4899)' }
                    : { backgroundColor: '#7c3aed' }
                }
              />
              <div className="flex items-start gap-2 pl-1">
                <span className="mt-0.5 w-[18px] h-[18px] rounded-md bg-purple-50 border border-purple-300/80 shrink-0 flex items-center justify-center">
                  <Check className="w-3 h-3 text-purple-400/80" />
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug truncate">
                    Dig Lo | ฝึกออกแบบวงจรโดยใช้ ASM Chart
                  </p>
                  <p className="text-xs text-slate-500 leading-snug truncate">
                    ทบทวนสไลด์และทำแบบฝึกหัดท้ายบท
                  </p>
                </div>
              </div>

              <div className="pl-1 sm:pl-7 space-y-1.5">
                <div className="flex items-center gap-1 sm:gap-1.5 flex-nowrap overflow-hidden">
                  <span className="px-1.5 sm:px-2 py-0.5 rounded-md text-[9.5px] sm:text-[10px] font-bold bg-purple-100/80 text-purple-800 border border-purple-200/80 whitespace-nowrap shrink-0">
                    Education
                  </span>
                  <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0.5 rounded-md text-[9.5px] sm:text-[10px] font-bold bg-amber-100/80 text-amber-800 border border-amber-300/80 whitespace-nowrap shrink-0">
                    <CalendarDays className="w-2.5 h-2.5 shrink-0" />
                    <span>{isThai ? 'ครบกำหนดวันนี้' : 'Due Today'}</span>
                  </span>
                  <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0.5 rounded-md text-[9.5px] sm:text-[10px] font-bold bg-emerald-100/80 text-emerald-800 border border-emerald-200/80 whitespace-nowrap shrink-0">
                    <Check className="w-2.5 h-2.5 shrink-0" />
                    <span>{isThai ? 'เสร็จแล้ว' : 'Done'}</span>
                  </span>
                </div>

                {/* Mini Progress Bar (demonstrates Gradient vs Solid fill clearly) */}
                <div className="flex items-center gap-2 pt-0.5">
                  <div className="flex-1 h-1.5 rounded-full bg-purple-100 overflow-hidden">
                    <div
                      className="theme-preview-locked h-full rounded-full w-[68%]"
                      style={
                        gradientEnabled
                          ? {
                              backgroundImage:
                                'linear-gradient(90deg, #7c3aed, #d946ef, #ec4899)',
                            }
                          : { backgroundColor: '#7c3aed' }
                      }
                    />
                  </div>
                  <span className="text-[10px] font-extrabold text-purple-700 tabular-nums leading-none">
                    68%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Language Selector */}
      <div className="p-4 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-purple-600" />
            <span>{t.settings.languageTitle}</span>
          </span>
          <span className="text-[11px] text-slate-400 font-medium">{t.settings.languageHint}</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: 'en' as AppLanguage, label: 'English', sub: 'Default · EN' },
              { id: 'th' as AppLanguage, label: 'ภาษาไทย', sub: 'ไทยผสมคำสากล · TH' },
            ] as const
          ).map((item) => {
            const isSelected = selectedLanguage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-sound="switch"
                disabled={disabled}
                onClick={() => onSelectLanguage(item.id)}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-purple-50/90 border-purple-500 ring-2 ring-purple-500/20 shadow-2xs'
                    : 'bg-slate-50/60 border-purple-100 hover:border-purple-300 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {item.label}
                  </span>
                  {isSelected && (
                    <span className="h-4 w-4 bg-purple-600 rounded-full flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 text-white" />
                    </span>
                  )}
                </div>
                <p className="text-[10.5px] text-slate-500 mt-0.5 leading-tight truncate">
                  {item.sub}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Typography Tuning: Font Weight + Letter Spacing */}
      <div className="p-4 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-purple-600" />
            <span>{t.settings.typographyTuning}</span>
          </span>
          <span className="text-[11px] text-slate-400 font-medium">{t.settings.thaiOptimized}</span>
        </div>

        {/* Weight Selector */}
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-slate-600 block">{t.settings.fontWeight}</span>
          <div className="grid grid-cols-3 gap-2">
            {FONT_WEIGHT_OPTIONS.map((opt) => {
              const isSelected = selectedFontWeight === opt.id;
              const localized = weightLabels[opt.id];
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-sound="switch"
                  disabled={disabled}
                  onClick={() => onSelectFontWeight(opt.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'bg-purple-50/90 border-purple-500 ring-2 ring-purple-500/20 shadow-2xs'
                      : 'bg-slate-50/60 border-purple-100 hover:border-purple-300 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {localized.label}
                    </span>
                    {isSelected && (
                      <span className="w-3.5 h-3.5 rounded-full bg-purple-600 text-white flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] sm:text-[10.5px] text-slate-500 mt-0.5 leading-tight truncate">
                    {localized.hint}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Letter Spacing Selector */}
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-slate-600 block">
            {t.settings.letterSpacing}
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {LETTER_SPACING_OPTIONS.map((opt) => {
              const isSelected = selectedLetterSpacing === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-sound="switch"
                  disabled={disabled}
                  onClick={() => onSelectLetterSpacing(opt.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'bg-purple-50/90 border-purple-500 ring-2 ring-purple-500/20 shadow-2xs'
                      : 'bg-slate-50/60 border-purple-100 hover:border-purple-300 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {spacingLabels[opt.id]}
                    </span>
                    {isSelected && (
                      <span className="w-3.5 h-3.5 rounded-full bg-purple-600 text-white flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] sm:text-[10.5px] text-slate-500 mt-0.5 leading-tight truncate">
                    {opt.hint}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Website Font Picker */}
      <div className="p-4 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Type className="w-3.5 h-3.5 text-purple-600" />
            <span>{t.settings.websiteFont}</span>
          </label>
          <span className="text-[11px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-100">
            {t.settings.thaiEnglish}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {APP_FONTS.map((font) => {
            const isSelected = selectedFont === font.id;
            return (
              <button
                key={font.id}
                type="button"
                data-sound="switch"
                onClick={() => onSelectFont(font.id)}
                disabled={disabled}
                className={`flex flex-col text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-purple-50/80 border-purple-500 ring-2 ring-purple-500/20 shadow-2xs'
                    : 'bg-slate-50/50 border-purple-100/90 hover:border-purple-300 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-1 w-full mb-1">
                  <span
                    className="text-xs font-bold text-slate-900 truncate"
                    style={{ fontFamily: font.fontFamily }}
                  >
                    {font.name}{' '}
                    <span className="text-[11px] font-normal text-slate-500">
                      ({font.nameThai})
                    </span>
                  </span>
                  {isSelected && (
                    <span className="h-4 w-4 bg-purple-600 rounded-full flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 text-white" />
                    </span>
                  )}
                </div>
                <p
                  className="text-[11px] text-slate-600 leading-snug line-clamp-1"
                  style={{ fontFamily: font.fontFamily }}
                >
                  {font.previewText}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Color Theme Selector (2x2 Matrix: Light / Dark + Gradient On / Off) */}
      <div className="p-4 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-purple-600" />
            <span>{t.settings.colorStyle}</span>
          </span>
          <span className="text-[11px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-100 whitespace-nowrap">
            {activeThemeBadge}
          </span>
        </div>

        {/* Light / Dark Mode Cards (Mini previews dynamically reflect Gradient ON/OFF) */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* Light Mode */}
          <button
            type="button"
            data-sound="switch"
            onClick={() => onSelectGradientMode(composeThemeMode('light', gradientEnabled))}
            disabled={disabled}
            className={`flex flex-col text-left p-2.5 rounded-xl border transition-colors cursor-pointer gap-2 ${
              colorScheme === 'light'
                ? 'bg-purple-50/80 border-purple-500 ring-2 ring-purple-500/20 shadow-sm'
                : 'bg-slate-50/50 border-purple-100/90 hover:border-purple-300 hover:bg-white'
            }`}
          >
            <div
              aria-hidden="true"
              className="theme-preview-locked w-full h-12 rounded-lg p-1.5 flex items-center gap-1.5 border"
              style={
                gradientEnabled
                  ? {
                      backgroundImage:
                        'linear-gradient(135deg, #f2d5ec 0%, #e6d7f5 50%, #d8e5fb 100%)',
                      borderColor: 'rgba(139, 92, 246, 0.28)',
                    }
                  : {
                      backgroundColor: '#e6d7f5',
                      borderColor: 'rgba(124, 58, 237, 0.24)',
                    }
              }
            >
              <div
                className="theme-preview-locked flex-1 h-full rounded-md px-2 py-1 flex flex-col justify-between border relative overflow-hidden"
                style={{
                  backgroundColor: gradientEnabled ? 'rgba(255, 255, 255, 0.84)' : '#ffffff',
                  borderColor: gradientEnabled
                    ? 'rgba(255, 255, 255, 0.92)'
                    : 'rgba(124, 58, 237, 0.18)',
                }}
              >
                <div
                  className="theme-preview-locked absolute left-0 top-0 bottom-0 w-1"
                  style={
                    gradientEnabled
                      ? { backgroundImage: 'linear-gradient(to bottom, #9333ea, #ec4899)' }
                      : { backgroundColor: '#7c3aed' }
                  }
                />
                <div
                  className="pl-1 h-1.5 w-3/4 rounded-full"
                  style={{ backgroundColor: '#1e1b4b' }}
                />
                <div className="pl-1 flex items-center gap-1">
                  <span className="h-1.5 w-4 rounded-full" style={{ backgroundColor: '#10b981' }} />
                  <span className="h-1.5 w-4 rounded-full" style={{ backgroundColor: '#f59e0b' }} />
                </div>
              </div>
            </div>

            <div className="w-full min-w-0">
              <div className="flex items-center justify-between gap-1.5 w-full mb-0.5">
                <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5 truncate">
                  <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="truncate">{t.settings.lightTheme}</span>
                </span>
                {colorScheme === 'light' && (
                  <span className="h-4 w-4 bg-purple-600 rounded-full flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 text-white" />
                  </span>
                )}
              </div>
              <p className="text-[10.5px] text-slate-500 leading-tight truncate w-full">
                {t.settings.lightThemeDesc}
              </p>
            </div>
          </button>

          {/* Dark Mode */}
          <button
            type="button"
            data-sound="switch"
            onClick={() => onSelectGradientMode(composeThemeMode('dark', gradientEnabled))}
            disabled={disabled}
            className={`flex flex-col text-left p-2.5 rounded-xl border transition-colors cursor-pointer gap-2 ${
              colorScheme === 'dark'
                ? 'bg-purple-50/80 border-purple-500 ring-2 ring-purple-500/20 shadow-sm'
                : 'bg-slate-50/50 border-purple-100/90 hover:border-purple-300 hover:bg-white'
            }`}
          >
            <div
              aria-hidden="true"
              className="theme-preview-locked w-full h-12 rounded-lg p-1.5 flex items-center gap-1.5 border"
              style={
                gradientEnabled
                  ? {
                      backgroundImage:
                        'radial-gradient(circle at 12% 10%, rgba(139,92,246,0.36), transparent 55%), radial-gradient(circle at 90% 90%, rgba(217,70,239,0.22), transparent 55%), linear-gradient(135deg, #1d192d 0%, #26203c 100%)',
                      borderColor: 'rgba(196, 181, 253, 0.3)',
                    }
                  : {
                      backgroundColor: '#1c192b',
                      borderColor: 'rgba(196, 181, 253, 0.26)',
                    }
              }
            >
              <div
                className="theme-preview-locked flex-1 h-full rounded-md px-2 py-1 flex flex-col justify-between border relative overflow-hidden"
                style={{
                  backgroundColor: gradientEnabled ? 'rgba(40, 35, 60, 0.9)' : '#262238',
                  borderColor: 'rgba(196, 181, 253, 0.28)',
                }}
              >
                <div
                  className="theme-preview-locked absolute left-0 top-0 bottom-0 w-1"
                  style={
                    gradientEnabled
                      ? { backgroundImage: 'linear-gradient(to bottom, #a78bfa, #f472b6)' }
                      : { backgroundColor: '#8b5cf6' }
                  }
                />
                <div
                  className="pl-1 h-1.5 w-3/4 rounded-full"
                  style={{ backgroundColor: '#ede9fe' }}
                />
                <div className="pl-1 flex items-center gap-1">
                  <span className="h-1.5 w-4 rounded-full" style={{ backgroundColor: '#34d399' }} />
                  <span className="h-1.5 w-4 rounded-full" style={{ backgroundColor: '#fbbf24' }} />
                </div>
              </div>
            </div>

            <div className="w-full min-w-0">
              <div className="flex items-center justify-between gap-1.5 w-full mb-0.5">
                <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5 truncate">
                  <Moon className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                  <span className="truncate">{t.settings.darkTheme}</span>
                </span>
                {colorScheme === 'dark' && (
                  <span className="h-4 w-4 bg-purple-600 rounded-full flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 text-white" />
                  </span>
                )}
              </div>
              <p className="text-[10.5px] text-slate-500 leading-tight truncate w-full">
                {t.settings.darkThemeDesc}
              </p>
            </div>
          </button>
        </div>

        {/* Independent Gradient On / Off Switch */}
        <button
          type="button"
          role="switch"
          aria-checked={gradientEnabled}
          data-sound="switch"
          disabled={disabled}
          onClick={() => onSelectGradientMode(composeThemeMode(colorScheme, !gradientEnabled))}
          className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border transition-colors text-left cursor-pointer ${
            gradientEnabled
              ? 'bg-purple-50/80 border-purple-400/80'
              : 'bg-slate-50/70 border-purple-100/90 hover:border-purple-300'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="theme-preview-locked w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-white shadow-sm"
              style={
                gradientEnabled
                  ? { backgroundImage: 'linear-gradient(135deg, #9333ea, #ec4899)' }
                  : { backgroundColor: '#7c3aed' }
              }
            >
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">
                {t.settings.gradientEffect}
              </div>
              <div className="text-[10.5px] text-slate-500 truncate">
                {gradientEnabled ? t.settings.gradientOnDesc : t.settings.gradientOffDesc}
              </div>
            </div>
          </div>

          <span
            aria-hidden="true"
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              gradientEnabled ? 'bg-purple-600' : 'bg-slate-300'
            }`}
          >
            <span
              className={`theme-preview-locked inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
                gradientEnabled ? 'translate-x-[18px]' : 'translate-x-[3px]'
              }`}
            />
          </span>
        </button>
      </div>

      {/* Sound Effects */}
      <div className="p-4 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            {selectedSoundTheme === 'off' ? (
              <VolumeX className="w-3.5 h-3.5 text-purple-600" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-purple-600" />
            )}
            <span>{t.settings.soundEffects}</span>
          </span>
          <span className="text-[11px] text-slate-400 font-medium">{t.settings.tapToPreview}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {SOUND_THEMES.map((sound) => {
            const isSelected = selectedSoundTheme === sound.id;
            return (
              <button
                key={sound.id}
                type="button"
                data-sound="none"
                onClick={() => onSelectSoundTheme(sound.id)}
                disabled={disabled}
                className={`flex flex-col text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-purple-50/80 border-purple-500 ring-2 ring-purple-500/20 shadow-2xs'
                    : 'bg-slate-50/50 border-purple-100/90 hover:border-purple-300 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 w-full mb-0.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      {sound.name}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border shrink-0 ${
                        sound.id === 'off'
                          ? 'bg-slate-100 text-slate-600 border-slate-200'
                          : 'bg-purple-50 text-purple-700 border-purple-200/80'
                      }`}
                    >
                      {sound.badge}
                    </span>
                  </div>
                  {isSelected && (
                    <span className="h-4 w-4 bg-purple-600 rounded-full flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 text-white" />
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 leading-tight truncate w-full">
                  {soundDescriptions[sound.id]}
                </p>
              </button>
            );
          })}
        </div>

        {selectedSoundTheme !== 'off' && (
          <div className="pt-2.5 border-t border-purple-100 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="settings-sound-volume"
                className="text-xs font-bold text-slate-700 flex items-center gap-1.5"
              >
                <span>{t.settings.volume}</span>
                <span className="px-1.5 py-0.5 rounded-md bg-purple-50 border border-purple-200/80 text-[11px] font-bold text-purple-700 tabular-nums">
                  {selectedSoundVolume}%
                </span>
              </label>

              <div className="flex items-center gap-1">
                {[
                  { label: t.settings.volSoft, value: 40 },
                  { label: t.settings.volMedium, value: 75 },
                  { label: t.settings.volLoud, value: 100 },
                ].map((preset) => {
                  const isActive = Math.abs(selectedSoundVolume - preset.value) <= 5;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      data-sound="none"
                      disabled={disabled}
                      onClick={() => onSelectSoundVolume(preset.value, true)}
                      className={`px-2 py-0.5 rounded-lg text-[10.5px] font-bold border transition ${
                        isActive
                          ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                          : 'bg-white text-purple-700 border-purple-200 hover:bg-purple-50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Volume2 className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <input
                id="settings-sound-volume"
                type="range"
                min={10}
                max={100}
                step={5}
                value={selectedSoundVolume}
                disabled={disabled}
                onChange={(e) => onSelectSoundVolume(Number(e.target.value), false)}
                onPointerUp={(e) =>
                  onSelectSoundVolume(Number((e.target as HTMLInputElement).value), true)
                }
                onKeyUp={(e) =>
                  onSelectSoundVolume(Number((e.target as HTMLInputElement).value), true)
                }
                className="flex-1 h-2 rounded-full accent-purple-600 cursor-pointer bg-purple-100"
              />
              <Volume2 className="w-4 h-4 text-purple-700 shrink-0" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
