import { useEffect, useMemo, useRef, useState, memo } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowUp, Check, Pencil, Pipette, Plus, Tags, Trash2, X } from 'lucide-react';
import { Category, Task, sortByCreationAndOrder } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { getUserTasks } from '@/services/taskService';
import {
  createCategory,
  deleteCategoryAndReassignTasks,
  getUserCategories,
  PASTEL_CATEGORY_COLORS,
  reorderCategories,
  updateCategory,
} from '@/services/categoryService';
import { DEFAULT_TASK_CATEGORY_NAME } from '@/constants/defaults';
import { getCategoryErrorMessage } from '@/utils/categoryUtils';
import { getReadableCategoryTextColor, hexToRgba } from '@/utils/colorUtils';
import { playActionSound, playDeleteSound } from '@/utils/audio';
import { showToast } from '@/components/ui/Toast';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import { useLanguage } from '@/context/LanguageContext';
import { useModalTransition } from '@/hooks/useModalTransition';

interface CategoriesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCategoriesUpdated?: () => void;
}

const CATEGORY_SWATCH_COLORS = [
  ...PASTEL_CATEGORY_COLORS,
  '#FCA5A5', // coral rose
  '#5EEAD4', // mint teal
] as const;

const getSwatchIconColor = (hex: string): string => {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#0f172a';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? '#0f172a' : '#ffffff';
};

export const CategoriesModal = memo(function CategoriesModal({
  isOpen,
  onClose,
  onCategoriesUpdated,
}: CategoriesModalProps) {
  const { user } = useAuth();
  const { t, pick } = useLanguage();
  const [categories, setCategories] = useState<Category[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);
  const [savingCategoryId, setSavingCategoryId] = useState<string | null>(null);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    category: Category;
    fallbackId: string;
  } | null>(null);
  const [formData, setFormData] = useState<{ name: string; color: string }>({
    name: '',
    color: PASTEL_CATEGORY_COLORS[0],
  });
  const [editFormData, setEditFormData] = useState<{ name: string; color: string }>({
    name: '',
    color: PASTEL_CATEGORY_COLORS[0],
  });
  const categoryNameInputRef = useRef<HTMLInputElement>(null);

  const busy = isSubmitting || Boolean(deletingCategoryId) || Boolean(savingCategoryId);

  const loadData = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const [userCategories, userTasks] = await Promise.all([
        getUserCategories(user.uid),
        getUserTasks(user.uid),
      ]);
      setCategories(userCategories);
      setTasks(userTasks);
      setError(null);
    } catch (err) {
      setError(getCategoryErrorMessage(err));
      console.error('Error loading category manager data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && user) {
      setEditingCategoryId(null);
      setDeleteTarget(null);
      setError(null);
      loadData();
    }
  }, [isOpen, user]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || busy) return;
      if (deleteTarget) {
        setDeleteTarget(null);
      } else if (editingCategoryId) {
        setEditingCategoryId(null);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, busy, deleteTarget, editingCategoryId, onClose]);

  const taskStatsByCategory = useMemo(() => {
    const map = new Map<string, { total: number; pending: number; completed: number }>();
    const bump = (key: string, isCompleted: boolean) => {
      const current = map.get(key) || { total: 0, pending: 0, completed: 0 };
      current.total += 1;
      if (isCompleted) current.completed += 1;
      else current.pending += 1;
      map.set(key, current);
    };
    tasks.forEach((task) => {
      bump(task.category, Boolean(task.isCompleted));
    });
    return map;
  }, [tasks]);

  const getCategoryStats = (category: Category) => {
    const byId = taskStatsByCategory.get(category.id);
    const byName =
      category.name !== category.id ? taskStatsByCategory.get(category.name) : undefined;
    return {
      total: (byId?.total || 0) + (byName?.total || 0),
      pending: (byId?.pending || 0) + (byName?.pending || 0),
      completed: (byId?.completed || 0) + (byName?.completed || 0),
    };
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const name = formData.name.trim();
    if (!name) {
      setError(pick('Enter a category name.', 'กรุณาใส่ชื่อหมวดหมู่'));
      categoryNameInputRef.current?.focus();
      return;
    }

    const duplicate = categories.some(
      (category) => category.name.toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      setError(pick('A category with this name already exists.', 'มีหมวดหมู่ชื่อนี้อยู่แล้ว'));
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      const maxOrder = categories.reduce(
        (max, c, idx) => Math.max(max, typeof c.order === 'number' ? c.order : idx),
        -1
      );
      const createdCategory = await createCategory(user.uid, {
        name,
        color: formData.color,
        order: maxOrder + 1,
      });

      setCategories((prev) => sortByCreationAndOrder([...prev, createdCategory]));
      const nextColorIndex =
        (CATEGORY_SWATCH_COLORS.findIndex(
          (c) => c.toUpperCase() === formData.color.toUpperCase()
        ) +
          1) %
        CATEGORY_SWATCH_COLORS.length;
      setFormData({ name: '', color: CATEGORY_SWATCH_COLORS[nextColorIndex] });
      playActionSound();
      showToast(pick(`Added category "${name}"`, `เพิ่มหมวดหมู่ "${name}" แล้ว`), 'success');
      if (onCategoriesUpdated) onCategoriesUpdated();
    } catch (err) {
      setError(getCategoryErrorMessage(err));
      console.error('Error creating category:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteCategory = (categoryToDelete: Category) => {
    if (categories.length <= 1) {
      setError(pick('Keep at least one category.', 'ต้องมีหมวดหมู่อย่างน้อย 1 รายการ'));
      return;
    }

    const fallbackCategory =
      categories.find(
        (category) =>
          category.name === DEFAULT_TASK_CATEGORY_NAME && category.id !== categoryToDelete.id
      ) || categories.find((category) => category.id !== categoryToDelete.id);

    if (!fallbackCategory) {
      setError(
        pick(
          'No fallback category is available. Create another category and try again.',
          'ไม่พบหมวดหมู่ปลายทาง กรุณาสร้างหมวดหมู่อื่นก่อน'
        )
      );
      return;
    }

    setDeleteTarget({
      category: categoryToDelete,
      fallbackId: fallbackCategory.id,
    });
    setError(null);
  };

  const handleConfirmDeleteCategory = async () => {
    if (!user || !deleteTarget) return;
    const targetFallback = categories.find((c) => c.id === deleteTarget.fallbackId);
    if (!targetFallback) return;

    try {
      setDeletingCategoryId(deleteTarget.category.id);
      setError(null);

      await deleteCategoryAndReassignTasks(user.uid, {
        categoryId: deleteTarget.category.id,
        categoryName: deleteTarget.category.name,
        fallbackCategoryId: targetFallback.id,
      });

      setCategories((prev) =>
        prev.filter((category) => category.id !== deleteTarget.category.id)
      );
      setTasks((prev) =>
        prev.map((task) =>
          task.category === deleteTarget.category.id ||
          task.category === deleteTarget.category.name
            ? { ...task, category: targetFallback.id }
            : task
        )
      );
      if (editingCategoryId === deleteTarget.category.id) {
        setEditingCategoryId(null);
      }
      playDeleteSound();
      showToast(
        pick(
          `Deleted "${deleteTarget.category.name}"`,
          `ลบหมวดหมู่ "${deleteTarget.category.name}" แล้ว`
        ),
        'info'
      );
      if (onCategoriesUpdated) onCategoriesUpdated();
    } catch (err) {
      setError(getCategoryErrorMessage(err));
      console.error('Error deleting category:', err);
    } finally {
      setDeletingCategoryId(null);
      setDeleteTarget(null);
    }
  };

  const handleStartEdit = (category: Category) => {
    if (editingCategoryId === category.id) {
      setEditingCategoryId(null);
      return;
    }
    setEditingCategoryId(category.id);
    setEditFormData({
      name: category.name,
      color: category.color,
    });
    setError(null);
  };

  const handleCancelEdit = () => {
    setEditingCategoryId(null);
    setEditFormData({ name: '', color: PASTEL_CATEGORY_COLORS[0] });
  };

  const handleSaveEdit = async (category: Category) => {
    if (!user) return;

    const name = editFormData.name.trim();
    if (!name) {
      setError(pick('Enter a category name.', 'กรุณาใส่ชื่อหมวดหมู่'));
      return;
    }

    const duplicate = categories.some(
      (item) => item.id !== category.id && item.name.toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      setError(pick('A category with this name already exists.', 'มีหมวดหมู่ชื่อนี้อยู่แล้ว'));
      return;
    }

    try {
      setSavingCategoryId(category.id);
      setError(null);

      await updateCategory(user.uid, {
        categoryId: category.id,
        previousName: category.name,
        name,
        color: editFormData.color,
      });

      setCategories((prev) =>
        sortByCreationAndOrder(
          prev.map((item) =>
            item.id === category.id
              ? { ...item, name, color: editFormData.color.toUpperCase() }
              : item
          )
        )
      );

      setTasks((prev) =>
        prev.map((task) =>
          task.category === category.name ? { ...task, category: category.id } : task
        )
      );

      handleCancelEdit();
      playActionSound();
      showToast(pick(`Updated "${name}"`, `บันทึกหมวดหมู่ "${name}" แล้ว`), 'success');
      if (onCategoriesUpdated) onCategoriesUpdated();
    } catch (err) {
      setError(getCategoryErrorMessage(err));
      console.error('Error updating category:', err);
    } finally {
      setSavingCategoryId(null);
    }
  };

  const handleMoveCategory = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= categories.length) return;
    const previous = categories;
    const nextList = [...categories];
    const temp = nextList[index];
    nextList[index] = nextList[targetIndex];
    nextList[targetIndex] = temp;
    const withOrder = nextList.map((c, idx) => ({ ...c, order: idx }));

    setCategories(withOrder);
    try {
      await reorderCategories(withOrder.map((c) => c.id));
      if (onCategoriesUpdated) onCategoriesUpdated();
    } catch (err) {
      console.error('Error reordering categories:', err);
      setCategories(previous);
      showToast(pick('Could not save category order.', 'บันทึกลำดับหมวดหมู่ไม่สำเร็จ'), 'error');
    }
  };

  const { shouldRender, backdropClass, panelClass } = useModalTransition(isOpen);
  if (!shouldRender) return null;

  const isCustomNewColor = !CATEGORY_SWATCH_COLORS.some(
    (c) => c.toUpperCase() === formData.color.toUpperCase()
  );
  const isCustomEditColor = !CATEGORY_SWATCH_COLORS.some(
    (c) => c.toUpperCase() === editFormData.color.toUpperCase()
  );
  const deleteTargetStats = deleteTarget ? getCategoryStats(deleteTarget.category) : null;
  const fallbackOptions = deleteTarget
    ? categories.filter((c) => c.id !== deleteTarget.category.id)
    : [];

  return createPortal(
    <div
      className={`${backdropClass} fixed inset-0 bg-gradient-to-b from-slate-950/45 via-purple-950/30 to-slate-950/45 backdrop-blur-sm flex items-center justify-center z-[9999] p-2.5 sm:p-4`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy && !deleteTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={pick('Manage Categories', 'จัดการหมวดหมู่')}
        className={`${panelClass} w-full max-w-xl max-h-[90dvh] sm:max-h-[85dvh] flex flex-col bg-[#f1e9fa] border border-purple-300/80 rounded-3xl shadow-[0_24px_60px_rgba(59,7,100,0.34)] overflow-hidden`}
      >
        {/* Unified Modal Hero Header (matches Settings & Deadline Calendar across all 4 themes) */}
        <div className="modal-hero-header bg-gradient-to-br from-[#3b0764] via-[#581c87] to-[#701a75] text-white px-4 py-3.5 sm:px-5 sm:py-4 shrink-0 relative overflow-hidden">
          <div className="absolute -right-10 -bottom-10 w-36 h-36 bg-pink-500/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center shrink-0">
                <Tags className="text-amber-300" size={18} />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-xl font-black text-white leading-tight truncate">
                  {pick('Manage Categories', 'จัดการหมวดหมู่')}
                </h2>
                <p className="text-[11px] sm:text-xs text-purple-200/85 truncate">
                  {pick('Organize tasks into clear color groups', 'จัดกลุ่มงานด้วยสีให้แยกแยะง่ายขึ้น')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="h-9 w-9 rounded-xl bg-white/10 hover:bg-white/20 text-purple-100 hover:text-white transition flex items-center justify-center border border-white/15 shrink-0 disabled:opacity-50"
              aria-label={t.common.close}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs sm:text-sm font-semibold">
              {error}
            </div>
          )}

          {/* Compact Create Category Card with Live Pill Preview */}
          <form
            onSubmit={handleCreateCategory}
            className="p-3.5 sm:p-4 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider shrink-0">
                {pick('Add New Category', 'เพิ่มหมวดหมู่ใหม่')}
              </span>
              {/* True-to-life Task Category Badge Preview (matches TaskItem 1:1) */}
              <span
                className="inline-flex items-center text-[11px] sm:text-xs font-bold px-2 py-0.5 rounded-lg border max-w-[180px] transition-colors"
                style={{
                  backgroundColor: hexToRgba(formData.color, 0.24),
                  borderColor: hexToRgba(formData.color, 0.58),
                  color: getReadableCategoryTextColor(formData.color),
                }}
              >
                <span className="truncate">
                  {formData.name.trim() || pick('Preview', 'ตัวอย่างป้าย')}
                </span>
              </span>
            </div>

            {/* Single-row Name Input + Add Button */}
            <div className="flex items-center gap-2">
              <input
                id="new-category-name"
                ref={categoryNameInputRef}
                type="text"
                value={formData.name}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, name: e.target.value }));
                  if (error) setError(null);
                }}
                placeholder={pick('Category name...', 'พิมพ์ชื่อหมวดหมู่...')}
                className="flex-1 min-w-0 h-10 px-3 text-xs sm:text-sm border border-purple-200/90 rounded-xl focus:ring-2 focus:ring-purple-400/50 focus:border-purple-400 focus:outline-none bg-slate-50/70 text-slate-900 placeholder:text-slate-400"
                disabled={busy}
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 sm:px-4 text-xs sm:text-sm rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white font-bold shadow-sm shadow-purple-500/25 hover:brightness-105 disabled:opacity-50 transition whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>{isSubmitting ? t.common.adding : t.common.add}</span>
              </button>
            </div>

            {/* Swatches + Custom Color Picker (Always 1 crisp row on Mobile & Desktop) */}
            <div className="grid grid-cols-11 gap-1.5 sm:gap-2 items-center max-w-[390px] py-0.5">
              {CATEGORY_SWATCH_COLORS.map((color) => {
                const isSelected = formData.color.toUpperCase() === color.toUpperCase();
                return (
                  <button
                    key={color}
                    type="button"
                    data-sound="switch"
                    onClick={() => setFormData((prev) => ({ ...prev, color }))}
                    className={`w-full max-w-[28px] aspect-square mx-auto rounded-full flex items-center justify-center transition-transform ${
                      isSelected
                        ? 'ring-2 ring-purple-600 ring-offset-1 scale-105'
                        : 'hover:scale-110 border border-black/10'
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`Select color ${color}`}
                    disabled={busy}
                  >
                    {isSelected && (
                      <Check
                        className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[3]"
                        style={{ color: getSwatchIconColor(color) }}
                      />
                    )}
                  </button>
                );
              })}

              {/* Custom Color Picker */}
              <label
                title={pick('Custom color', 'เลือกสีเอง')}
                className={`w-full max-w-[28px] aspect-square mx-auto rounded-full flex items-center justify-center cursor-pointer transition-transform border ${
                  isCustomNewColor
                    ? 'ring-2 ring-purple-600 ring-offset-1 scale-105 border-transparent'
                    : 'bg-slate-100 border-purple-200 text-slate-600 hover:scale-110'
                }`}
                style={isCustomNewColor ? { backgroundColor: formData.color } : undefined}
              >
                <Pipette
                  className="w-3 h-3 sm:w-3.5 sm:h-3.5"
                  style={
                    isCustomNewColor ? { color: getSwatchIconColor(formData.color) } : undefined
                  }
                />
                <input
                  type="color"
                  value={formData.color}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, color: e.target.value.toUpperCase() }))
                  }
                  disabled={busy}
                  className="sr-only"
                  aria-label={pick('Custom category color', 'เลือกสีหมวดหมู่เอง')}
                />
              </label>
            </div>
          </form>

          {/* Categories List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <span>{pick('Your Categories', 'หมวดหมู่ของคุณ')}</span>
                {!loading && (
                  <span className="px-1.5 py-0.5 rounded-full bg-purple-100/90 text-purple-700 text-[10px] font-extrabold tabular-nums">
                    {categories.length}
                  </span>
                )}
              </span>
              {!loading && (
                <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {pick(`${tasks.length} total tasks`, `รวมทั้งหมด ${tasks.length} งาน`)}
                </span>
              )}
            </div>

            {loading ? (
              <div className="py-10 text-center text-slate-500 text-xs sm:text-sm">
                <div className="w-6 h-6 border-2 border-purple-200 border-t-purple-600 rounded-full animate-spin mx-auto mb-2" />
                {pick('Loading categories...', 'กำลังโหลดหมวดหมู่...')}
              </div>
            ) : categories.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white border border-purple-200/80 text-center text-slate-500 text-xs sm:text-sm">
                {pick('No categories found.', 'ยังไม่มีหมวดหมู่')}
              </div>
            ) : (
              <div className="space-y-2">
                {categories.map((category, index) => {
                  const stats = getCategoryStats(category);
                  const isEditing = editingCategoryId === category.id;
                  const completionPct =
                    stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

                  return (
                    <div
                      key={category.id}
                      className={`relative overflow-hidden rounded-2xl bg-white border pl-3.5 pr-3 py-2.5 shadow-2xs transition-colors ${
                        isEditing
                          ? 'border-purple-400 ring-2 ring-purple-500/15'
                          : 'border-purple-200/75 hover:border-purple-300'
                      }`}
                    >
                      {/* Real Left Category Accent Bar (matches TaskItem cards) */}
                      <div
                        className="absolute left-0 top-0 bottom-0 w-1.5"
                        style={{ backgroundColor: isEditing ? editFormData.color : category.color }}
                      />

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          {categories.length > 1 && (
                            <div className="flex flex-col gap-0.5 shrink-0">
                              <button
                                type="button"
                                data-sound="switch"
                                disabled={busy || index === 0}
                                onClick={() => handleMoveCategory(index, -1)}
                                title={pick('Move up', 'เลื่อนขึ้น')}
                                aria-label={pick('Move up', 'เลื่อนขึ้น')}
                                className="h-5 w-6 rounded-md text-slate-400 hover:text-purple-700 hover:bg-purple-100/80 disabled:opacity-25 disabled:hover:bg-transparent flex items-center justify-center transition"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                data-sound="switch"
                                disabled={busy || index === categories.length - 1}
                                onClick={() => handleMoveCategory(index, 1)}
                                title={pick('Move down', 'เลื่อนลง')}
                                aria-label={pick('Move down', 'เลื่อนลง')}
                                className="h-5 w-6 rounded-md text-slate-400 hover:text-purple-700 hover:bg-purple-100/80 disabled:opacity-25 disabled:hover:bg-transparent flex items-center justify-center transition"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="inline-flex items-center text-[11px] sm:text-xs font-bold px-2 py-0.5 rounded-lg border truncate"
                                style={{
                                  backgroundColor: hexToRgba(category.color, 0.24),
                                  borderColor: hexToRgba(category.color, 0.58),
                                  color: getReadableCategoryTextColor(category.color),
                                }}
                              >
                                {category.name}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 mt-1">
                              {stats.total === 0 ? (
                                <span className="text-[11px] text-slate-400">
                                  {pick('No tasks yet', 'ยังไม่มีงาน')}
                                </span>
                              ) : stats.pending === 0 ? (
                                <span className="text-[11px] font-semibold text-emerald-600 tabular-nums">
                                  {pick(
                                    `All ${stats.total} done`,
                                    `เสร็จครบ ${stats.total} งาน`
                                  )}
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-500 tabular-nums">
                                  {pick(
                                    `${stats.pending} pending · ${stats.total} total`,
                                    `ค้าง ${stats.pending} · ทั้งหมด ${stats.total} งาน`
                                  )}
                                </span>
                              )}

                              {stats.total > 0 && (
                                <div className="hidden sm:block flex-1 max-w-[90px] h-1.5 rounded-full bg-purple-100 overflow-hidden">
                                  <div
                                    className="h-full rounded-full transition-all"
                                    style={{
                                      width: `${completionPct}%`,
                                      backgroundColor: category.color,
                                    }}
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Clean Icon Actions */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            data-sound="switch"
                            onClick={() => handleStartEdit(category)}
                            disabled={busy}
                            title={t.common.edit}
                            aria-label={`${t.common.edit} ${category.name}`}
                            className={`h-8 w-8 rounded-xl flex items-center justify-center transition-colors disabled:opacity-40 ${
                              isEditing
                                ? 'bg-purple-100 text-purple-700'
                                : 'text-slate-400 hover:text-purple-700 hover:bg-purple-50'
                            }`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            data-sound="delete"
                            onClick={() => handleDeleteCategory(category)}
                            disabled={categories.length <= 1 || busy}
                            title={
                              categories.length <= 1
                                ? pick('Keep at least 1 category', 'ต้องมีอย่างน้อย 1 หมวดหมู่')
                                : t.common.delete
                            }
                            aria-label={`${t.common.delete} ${category.name}`}
                            className="h-8 w-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Inline Edit Panel */}
                      <SmoothCollapse isOpen={isEditing} unmountOnExit durationMs={220}>
                        <div className="mt-3 pt-3 border-t border-purple-100 space-y-2.5">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={editFormData.name}
                              onChange={(e) =>
                                setEditFormData((prev) => ({ ...prev, name: e.target.value }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveEdit(category);
                                }
                              }}
                              placeholder={pick('Category name', 'ชื่อหมวดหมู่')}
                              className="flex-1 min-w-0 h-9 px-3 text-xs sm:text-sm border border-purple-200 rounded-xl focus:ring-2 focus:ring-purple-400/50 focus:border-purple-400 outline-none bg-slate-50/70 text-slate-900"
                              disabled={Boolean(savingCategoryId)}
                              autoFocus
                            />
                            <span
                              className="hidden sm:inline-flex items-center text-[11px] sm:text-xs font-bold px-2 py-0.5 rounded-lg border max-w-[140px] shrink-0"
                              style={{
                                backgroundColor: hexToRgba(editFormData.color, 0.24),
                                borderColor: hexToRgba(editFormData.color, 0.58),
                                color: getReadableCategoryTextColor(editFormData.color),
                              }}
                            >
                              <span className="truncate">
                                {editFormData.name.trim() || category.name}
                              </span>
                            </span>
                          </div>

                          <div className="space-y-2.5">
                            <div className="grid grid-cols-11 gap-1.5 sm:gap-2 items-center max-w-[360px] py-0.5">
                              {CATEGORY_SWATCH_COLORS.map((color) => {
                                const isSelected =
                                  editFormData.color.toUpperCase() === color.toUpperCase();
                                return (
                                  <button
                                    key={color}
                                    type="button"
                                    data-sound="switch"
                                    onClick={() =>
                                      setEditFormData((prev) => ({ ...prev, color }))
                                    }
                                    className={`w-full max-w-[26px] aspect-square mx-auto rounded-full flex items-center justify-center transition-transform ${
                                      isSelected
                                        ? 'ring-2 ring-purple-600 ring-offset-1 scale-105'
                                        : 'hover:scale-110 border border-black/10'
                                    }`}
                                    style={{ backgroundColor: color }}
                                    aria-label={`Select color ${color}`}
                                    disabled={Boolean(savingCategoryId)}
                                  >
                                    {isSelected && (
                                      <Check
                                        className="w-3 h-3 stroke-[3]"
                                        style={{ color: getSwatchIconColor(color) }}
                                      />
                                    )}
                                  </button>
                                );
                              })}

                              <label
                                title={pick('Custom color', 'เลือกสีเอง')}
                                className={`w-full max-w-[26px] aspect-square mx-auto rounded-full flex items-center justify-center cursor-pointer transition-transform border ${
                                  isCustomEditColor
                                    ? 'ring-2 ring-purple-600 ring-offset-1 scale-105 border-transparent'
                                    : 'bg-slate-100 border-purple-200 text-slate-600 hover:scale-110'
                                }`}
                                style={
                                  isCustomEditColor
                                    ? { backgroundColor: editFormData.color }
                                    : undefined
                                }
                              >
                                <Pipette
                                  className="w-3 h-3"
                                  style={
                                    isCustomEditColor
                                      ? { color: getSwatchIconColor(editFormData.color) }
                                      : undefined
                                  }
                                />
                                <input
                                  type="color"
                                  value={editFormData.color}
                                  onChange={(e) =>
                                    setEditFormData((prev) => ({
                                      ...prev,
                                      color: e.target.value.toUpperCase(),
                                    }))
                                  }
                                  disabled={Boolean(savingCategoryId)}
                                  className="sr-only"
                                  aria-label={pick('Custom category color', 'เลือกสีหมวดหมู่เอง')}
                                />
                              </label>
                            </div>

                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={handleCancelEdit}
                                disabled={Boolean(savingCategoryId)}
                                className="px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200 transition-colors"
                              >
                                {t.common.cancel}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(category)}
                                disabled={Boolean(savingCategoryId)}
                                className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-50 transition-colors"
                              >
                                {savingCategoryId === category.id ? t.common.saving : t.common.save}
                              </button>
                            </div>
                          </div>
                        </div>
                      </SmoothCollapse>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Delete & Reassign Confirmation Dialog */}
        {deleteTarget &&
          createPortal(
            <div
              className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center z-[10000] p-4"
              onClick={(e) => {
                if (e.target === e.currentTarget && !deletingCategoryId) setDeleteTarget(null);
              }}
            >
              <div className="modal-enter max-w-sm w-full rounded-2xl border border-rose-200 bg-white p-5 shadow-2xl space-y-4">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                    <Trash2 className="h-5 w-5 text-rose-600" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900">
                      {pick('Delete Category?', 'ลบหมวดหมู่นี้ไหม?')}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                      {deleteTargetStats && deleteTargetStats.total > 0
                        ? pick(
                            `"${deleteTarget.category.name}" has ${deleteTargetStats.total} task(s). Choose where to move them:`,
                            `หมวดหมู่ "${deleteTarget.category.name}" มีงานอยู่ ${deleteTargetStats.total} รายการ กรุณาเลือกหมวดหมู่ปลายทางสำหรับย้ายงาน:`
                          )
                        : pick(
                            `Delete empty category "${deleteTarget.category.name}"?`,
                            `ยืนยันลบหมวดหมู่ "${deleteTarget.category.name}" (ไม่มีงานค้าง) ใช่ไหม?`
                          )}
                    </p>
                  </div>
                </div>

                {deleteTargetStats && deleteTargetStats.total > 0 && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="reassign-category-select"
                      className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block"
                    >
                      {pick('Move tasks to', 'ย้ายงานทั้งหมดไปที่')}
                    </label>
                    <CustomSelect
                      id="reassign-category-select"
                      value={deleteTarget.fallbackId}
                      onChange={(val) =>
                        setDeleteTarget((prev) => (prev ? { ...prev, fallbackId: val } : null))
                      }
                      disabled={Boolean(deletingCategoryId)}
                      sheetTitle={pick('Move tasks to', 'ย้ายงานทั้งหมดไปที่')}
                      options={fallbackOptions.map((opt) => ({
                        value: opt.id,
                        label: opt.name,
                        color: opt.color || '#C4B5FD',
                      }))}
                    />
                  </div>
                )}

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(null)}
                    disabled={Boolean(deletingCategoryId)}
                    className="flex-1 h-10 px-3 text-xs sm:text-sm text-slate-700 bg-slate-100 border border-slate-200 hover:bg-slate-200 font-bold rounded-xl transition-colors"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeleteCategory}
                    disabled={Boolean(deletingCategoryId)}
                    className="flex-1 h-10 px-3 text-xs sm:text-sm bg-gradient-to-r from-rose-600 to-red-600 hover:brightness-105 text-white font-bold rounded-xl shadow-sm transition disabled:opacity-50"
                  >
                    {deletingCategoryId ? t.common.deleting : t.common.delete}
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}
      </div>
    </div>,
    document.body
  );
});
