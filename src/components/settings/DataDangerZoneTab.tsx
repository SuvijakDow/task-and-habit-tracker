import React from 'react';
import { Download, RotateCcw, ShieldAlert, Trash2, Upload } from 'lucide-react';

interface DataDangerZoneTabProps {
  disabled: boolean;
  isExporting: boolean;
  onExportClick: () => void;
  onImportClick: () => void;
  onResetTasksClick: () => void;
  onResetHabitsClick: () => void;
  onDeleteAccountClick: () => void;
}

export const DataDangerZoneTab: React.FC<DataDangerZoneTabProps> = ({
  disabled,
  isExporting,
  onExportClick,
  onImportClick,
  onResetTasksClick,
  onResetHabitsClick,
  onDeleteAccountClick,
}) => {
  return (
    <div className="space-y-4">
      {/* Export / Import Backup JSON */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-purple-200/80 shadow-2xs space-y-3">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
            <Download size={17} />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">Data Backup (JSON)</h3>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Download or restore your tasks, habits, link chips, presets, typography, and theme/sound settings.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onExportClick}
            disabled={disabled}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 text-white font-bold rounded-xl transition-all disabled:opacity-50 text-xs sm:text-sm shadow-xs"
          >
            <Download size={15} />
            <span>{isExporting ? 'Exporting...' : 'Export Backup'}</span>
          </button>

          <button
            type="button"
            onClick={onImportClick}
            disabled={disabled}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 bg-purple-50/70 border border-purple-200 text-purple-800 font-bold rounded-xl hover:bg-purple-100/80 transition-all disabled:opacity-50 text-xs sm:text-sm"
          >
            <Upload size={15} />
            <span>Import Backup</span>
          </button>
        </div>
      </div>

      {/* Module Data Reset */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-amber-200/90 shadow-2xs space-y-3">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <RotateCcw size={17} />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">Module Data Reset</h3>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Clear tasks or habits individually without deleting your account.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onResetTasksClick}
            disabled={disabled}
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-2 bg-amber-50/70 border border-amber-200 text-amber-900 font-bold rounded-xl hover:bg-amber-100/80 transition-all text-xs disabled:opacity-50"
          >
            <RotateCcw size={13} />
            <span>Reset All Tasks</span>
          </button>

          <button
            type="button"
            onClick={onResetHabitsClick}
            disabled={disabled}
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-2 bg-amber-50/70 border border-amber-200 text-amber-900 font-bold rounded-xl hover:bg-amber-100/80 transition-all text-xs disabled:opacity-50"
          >
            <RotateCcw size={13} />
            <span>Reset All Habits</span>
          </button>
        </div>
      </div>

      {/* Account Danger Zone */}
      <div className="p-4 sm:p-5 rounded-2xl bg-rose-50/45 border border-rose-200/90 shadow-2xs space-y-3">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <ShieldAlert size={17} />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-rose-950 text-sm sm:text-base">Account Danger Zone</h3>
            <p className="text-xs text-rose-700/90 mt-0.5 leading-relaxed">
              Permanently remove your profile and all associated tasks, habits, and presets.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDeleteAccountClick}
          disabled={disabled}
          className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs sm:text-sm transition shadow-xs disabled:opacity-50"
        >
          <Trash2 size={15} />
          <span>Delete Account Permanently</span>
        </button>
      </div>
    </div>
  );
};
