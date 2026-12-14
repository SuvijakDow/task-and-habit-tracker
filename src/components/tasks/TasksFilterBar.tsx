import { memo, useEffect, useState } from 'react';
import { AlertTriangle, CalendarClock, ChevronDown, FolderTree, Star } from 'lucide-react';
import { Category } from '@/types';
import { QuickFilter } from '@/utils/taskUtils';
import { useLanguage } from '@/context/LanguageContext';

export interface QuickFilterCounts {
  all: number;
  overdue: number;
  today: number;
  week: number;
  starred: number;
}

interface CategoryFilterDropdownProps {
  categories: Category[];
  categoryFilter: string;
  onCategoryFilterChange: (value: string) => void;
  className?: string;
}

export const CategoryFilterDropdown = memo(function CategoryFilterDropdown({
  categories,
  categoryFilter,
  onCategoryFilterChange,
  className = '',
}: CategoryFilterDropdownProps) {
  const { t, pick } = useLanguage();
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);

  useEffect(() => {
    if (!isCategoryOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.tasks-category-dropdown')) {
        setIsCategoryOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [isCategoryOpen]);

  const selectedCategory = categories.find(
    (c) => c.id === categoryFilter || c.name === categoryFilter
  );

  return (
    <div className={`relative tasks-category-dropdown min-w-0 ${className}`}>
      <button
        type="button"
        data-sound="switch"
        aria-expanded={isCategoryOpen}
        onClick={() => setIsCategoryOpen((prev) => !prev)}
        className={`flex h-9 w-full items-center justify-between rounded-xl px-2.5 sm:px-3 text-xs sm:text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
          selectedCategory
            ? 'bg-purple-100/90 text-purple-900'
            : 'bg-purple-50/80 hover:bg-purple-100/80 text-slate-700'
        }`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2 truncate">
          {selectedCategory ? (
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: selectedCategory.color }}
            />
          ) : (
            <FolderTree className="w-3.5 h-3.5 text-purple-600 shrink-0" />
          )}
          <span className="truncate font-bold">
            {selectedCategory ? selectedCategory.name : t.tasks.allCategories}
          </span>
        </div>
        <ChevronDown
          className={`ml-1.5 h-3.5 w-3.5 text-purple-500 shrink-0 transition-transform duration-200 ${
            isCategoryOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isCategoryOpen && (
        <div className="modal-enter absolute left-0 top-full z-[120] mt-1.5 w-56 max-h-64 overflow-y-auto rounded-2xl border border-purple-200 bg-white py-1.5 shadow-[0_16px_36px_rgba(88,28,135,0.22)]">
          <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {pick('Filter by Category', 'กรองตามหมวดหมู่')}
          </div>
          <button
            type="button"
            data-sound="switch"
            onClick={() => {
              onCategoryFilterChange('all');
              setIsCategoryOpen(false);
            }}
            className={`w-full text-left px-3 py-2 text-xs font-semibold transition-colors flex items-center justify-between hover:bg-purple-50 ${
              categoryFilter === 'all' ? 'bg-purple-50 text-purple-900 font-bold' : 'text-slate-700'
            }`}
          >
            <span>{t.tasks.allCategories}</span>
            {categoryFilter === 'all' && <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />}
          </button>
          {categories.map((cat) => {
            const isSelected = categoryFilter === cat.id || categoryFilter === cat.name;
            return (
              <button
                key={cat.id}
                type="button"
                data-sound="switch"
                onClick={() => {
                  onCategoryFilterChange(cat.id);
                  setIsCategoryOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-xs font-semibold transition-colors flex items-center justify-between gap-2 hover:bg-purple-50 ${
                  isSelected ? 'bg-purple-50 text-purple-900 font-bold' : 'text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="truncate">{cat.name}</span>
                </div>
                {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-purple-600 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});

interface TaskQuickFilterPillsProps {
  quickFilter: QuickFilter;
  onQuickFilterChange: (value: QuickFilter) => void;
  counts?: QuickFilterCounts;
}

export const TaskQuickFilterPills = memo(function TaskQuickFilterPills({
  quickFilter,
  onQuickFilterChange,
  counts,
}: TaskQuickFilterPillsProps) {
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
      <button
        type="button"
        data-sound="switch"
        onClick={() => onQuickFilterChange('all')}
        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition whitespace-nowrap ${
          quickFilter === 'all'
            ? 'bg-purple-600 text-white shadow-2xs'
            : 'text-slate-600 hover:bg-purple-50 hover:text-purple-900'
        }`}
      >
        {t.tasks.filterAll}{counts ? ` (${counts.all})` : ''}
      </button>

      <button
        type="button"
        data-sound="switch"
        onClick={() => onQuickFilterChange(quickFilter === 'overdue' ? 'all' : 'overdue')}
        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition whitespace-nowrap inline-flex items-center gap-1 ${
          quickFilter === 'overdue'
            ? 'bg-rose-500 text-white shadow-2xs'
            : counts && counts.overdue > 0
            ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
            : 'text-slate-500 hover:bg-rose-50 hover:text-rose-700'
        }`}
      >
        <AlertTriangle className="w-3 h-3 shrink-0" />
        <span>{t.tasks.filterOverdue}{counts ? ` (${counts.overdue})` : ''}</span>
      </button>

      <button
        type="button"
        data-sound="switch"
        onClick={() => onQuickFilterChange(quickFilter === 'today' ? 'all' : 'today')}
        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition whitespace-nowrap ${
          quickFilter === 'today'
            ? 'bg-amber-500 text-white shadow-2xs'
            : counts && counts.today > 0
            ? 'bg-amber-50 text-amber-800 hover:bg-amber-100'
            : 'text-slate-500 hover:bg-amber-50 hover:text-amber-800'
        }`}
      >
        {t.tasks.filterToday}{counts ? ` (${counts.today})` : ''}
      </button>

      <button
        type="button"
        data-sound="switch"
        onClick={() => onQuickFilterChange(quickFilter === 'week' ? 'all' : 'week')}
        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition whitespace-nowrap inline-flex items-center gap-1 ${
          quickFilter === 'week'
            ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-2xs'
            : 'text-slate-500 hover:bg-purple-50 hover:text-purple-800'
        }`}
      >
        <CalendarClock className="w-3 h-3 shrink-0" />
        <span>{t.tasks.filter7Days}{counts ? ` (${counts.week})` : ''}</span>
      </button>

      <button
        type="button"
        data-sound="switch"
        onClick={() => onQuickFilterChange(quickFilter === 'starred' ? 'all' : 'starred')}
        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition whitespace-nowrap inline-flex items-center gap-1 ${
          quickFilter === 'starred'
            ? 'bg-amber-400 text-amber-950 shadow-2xs'
            : 'text-slate-500 hover:bg-amber-50 hover:text-amber-800'
        }`}
      >
        <Star
          className={`w-3 h-3 shrink-0 ${
            quickFilter === 'starred' ? 'fill-amber-950 text-amber-950' : 'text-amber-500'
          }`}
        />
        <span>{t.tasks.filterStarred}{counts ? ` (${counts.starred})` : ''}</span>
      </button>
    </div>
  );
});
