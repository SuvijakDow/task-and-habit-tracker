import React from 'react';
import {
  CalendarDays,
  Check,
  Eye,
  Globe,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  APP_FONTS,
  DEFAULT_FONT_WEIGHT_MODE,
  DEFAULT_LETTER_SPACING_MODE,
  FONT_WEIGHT_OPTIONS,
  FontWeightMode,
  LETTER_SPACING_OPTIONS,
  LetterSpacingMode,
} from '@/utils/fontUtils';
import { GradientMode } from '@/utils/gradientUtils';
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
  disabled: boolean;
}

export const AppearanceSoundSection: React.FC<AppearanceSoundSectionProps> = ({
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
  disabled,
}) => {
  const { t, isThai, pick } = useLanguage();
  const activeFont = APP_FONTS.find((f) => f.id === selectedFont) || APP_FONTS[0];
  const isCustomTypography =
    selectedFontWeight !== DEFAULT_FONT_WEIGHT_MODE ||
    selectedLetterSpacing !== DEFAULT_LETTER_SPACING_MODE;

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
      {/* Live Preview Specimen Stage (Non-interactive, top of Appearance & Sound) */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-purple-50/70 border-2 border-dashed border-purple-300/80 space-y-2.5">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="text-[11px] font-bold text-purple-800 uppercase tracking-wider flex items-center gap-1.5 min-w-0">
            <Eye className="w-3.5 h-3.5 text-purple-600 shrink-0" />
            <span className="truncate">
              {t.settings.livePreview} · {activeFont.name}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="px-2 py-0.5 rounded-full bg-white/90 border border-purple-200/90 text-[10px] font-semibold text-slate-500 whitespace-nowrap select-none">
              {pick('Preview only', 'ตัวอย่างเท่านั้น')}
            </span>
            {isCustomTypography && (
              <button
                type="button"
                data-sound="switch"
                disabled={disabled}
                onClick={() => {
                  onSelectFontWeight(DEFAULT_FONT_WEIGHT_MODE);
                  onSelectLetterSpacing(DEFAULT_LETTER_SPACING_MODE);
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white hover:bg-purple-100 text-purple-700 border border-purple-200/90 text-[10px] font-bold transition whitespace-nowrap"
              >
                <RotateCcw className="w-2.5 h-2.5 shrink-0" />
                <span>{t.settings.resetTuning}</span>
              </button>
            )}
          </div>
        </div>

        {/* Non-interactive specimen card */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none cursor-default relative overflow-hidden p-3 rounded-xl bg-white/95 border border-purple-200/75 shadow-sm flex items-start gap-2.5"
        >
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-purple-400/80" />
          <span className="mt-0.5 ml-1 w-[18px] h-[18px] rounded-md bg-purple-50 border border-purple-300/80 shrink-0 flex items-center justify-center">
            <Check className="w-3 h-3 text-purple-400/70" />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug truncate">
              Dig Lo | ฝึกออกแบบวงจรโดยใช้ ASM Chart
            </p>
            <p className="text-xs text-slate-500 leading-snug truncate">
              ทบทวนสไลด์และทำแบบฝึกหัดท้ายบท
            </p>
            <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
              <span className="px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-purple-100/80 text-purple-800 border border-purple-200/80">
                Education
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CalendarDays className="w-3 h-3" />
                <span>{isThai ? '31 ธ.ค. · อีก 17 วัน' : '31 Dec · 17d left'}</span>
              </span>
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

      {/* Color Style */}
      <div className="p-4 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-purple-600" />
            <span>{t.settings.colorStyle}</span>
          </span>
          <span className="text-[11px] text-slate-400 font-medium">{t.settings.themeMode}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            data-sound="switch"
            onClick={() => onSelectGradientMode('solid')}
            disabled={disabled}
            className={`flex flex-col text-left p-3 rounded-xl border transition-all cursor-pointer ${
              selectedGradientMode === 'solid'
                ? 'bg-purple-50/80 border-purple-500 ring-2 ring-purple-500/20 shadow-2xs'
                : 'bg-slate-50/50 border-purple-100/90 hover:border-purple-300 hover:bg-white'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5 w-full mb-0.5">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-purple-600 border border-purple-400 shrink-0" />
                <span className="text-xs sm:text-sm font-bold text-slate-900">
                  {t.settings.solidColor}
                </span>
              </div>
              {selectedGradientMode === 'solid' && (
                <span className="h-4 w-4 bg-purple-600 rounded-full flex items-center justify-center shrink-0">
                  <Check className="w-2.5 h-2.5 text-white" />
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 leading-tight truncate w-full">
              {t.settings.solidColorDesc}
            </p>
          </button>

          <button
            type="button"
            data-sound="switch"
            onClick={() => onSelectGradientMode('gradient')}
            disabled={disabled}
            className={`flex flex-col text-left p-3 rounded-xl border transition-all cursor-pointer ${
              selectedGradientMode === 'gradient'
                ? 'bg-purple-50/80 border-purple-500 ring-2 ring-purple-500/20 shadow-2xs'
                : 'bg-slate-50/50 border-purple-100/90 hover:border-purple-300 hover:bg-white'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5 w-full mb-0.5">
              <div className="flex items-center gap-2">
                <div
                  className="w-4 h-4 rounded-full shrink-0"
                  style={{
                    backgroundImage: 'linear-gradient(to right, #9333ea, #ec4899, #fbbf24)',
                  }}
                />
                <span className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-pink-500" />
                  {t.settings.gradientTheme}
                </span>
              </div>
              {selectedGradientMode === 'gradient' && (
                <span className="h-4 w-4 bg-purple-600 rounded-full flex items-center justify-center shrink-0">
                  <Check className="w-2.5 h-2.5 text-white" />
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 leading-tight truncate w-full">
              {t.settings.gradientThemeDesc}
            </p>
          </button>
        </div>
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
};
