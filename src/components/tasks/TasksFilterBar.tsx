import { memo, useEffect, useState } from 'react';
import { AlertTriangle, CalendarClock, ChevronDown, FolderTree, Search, Star, X } from 'lucide-react';
import { Category } from '@/types';
import { QuickFilter } from '@/utils/taskUtils';

export interface QuickFilterCounts {
  all: number;
  overdue: number;
  today: number;
  week: number;
  starred: number;
}

interface TasksFilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  categoryFilter: string;
  onCategoryFilterChange: (value: string) => void;
  quickFilter: QuickFilter;
  onQuickFilterChange: (value: QuickFilter) => void;
  categories: Category[];
  counts?: QuickFilterCounts;
  embedded?: boolean;
  className?: string;
}

export const TasksFilterBar = memo(function TasksFilterBar({
  searchQuery,
  onSearchChange,
  categoryFilter,
  onCategoryFilterChange,
  quickFilter,
  onQuickFilterChange,
  categories,
  counts,
  embedded = false,
  className = '',
}: TasksFilterBarProps) {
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

  const hasActiveFilters =
    Boolean(searchQuery.trim()) || categoryFilter !== 'all' || quickFilter !== 'all';

  const content = (
    <div className="flex flex-col gap-2">
      {/* Quick Filter Pills Row */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          data-sound="switch"
          onClick={() => onQuickFilterChange('all')}
          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition whitespace-nowrap ${
            quickFilter === 'all'
              ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
              : 'bg-white text-slate-600 border-purple-200/80 hover:bg-purple-50'
          }`}
        >
          All{counts ? ` (${counts.all})` : ''}
        </button>

        <button
          type="button"
          data-sound="switch"
          onClick={() => onQuickFilterChange(quickFilter === 'overdue' ? 'all' : 'overdue')}
          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition whitespace-nowrap inline-flex items-center gap-1 ${
            quickFilter === 'overdue'
              ? 'bg-rose-500 text-white border-rose-500 shadow-2xs'
              : counts && counts.overdue > 0
              ? 'bg-rose-50/75 text-rose-700 border-rose-200/90 hover:bg-rose-100/80'
              : 'bg-white text-slate-600 border-purple-200/80 hover:bg-rose-50'
          }`}
        >
          <AlertTriangle className="w-3 h-3 shrink-0" />
          <span>Overdue{counts ? ` (${counts.overdue})` : ''}</span>
        </button>

        <button
          type="button"
          data-sound="switch"
          onClick={() => onQuickFilterChange(quickFilter === 'today' ? 'all' : 'today')}
          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition whitespace-nowrap ${
            quickFilter === 'today'
              ? 'bg-amber-500 text-white border-amber-500 shadow-2xs'
              : counts && counts.today > 0
              ? 'bg-amber-50/80 text-amber-800 border-amber-200/90 hover:bg-amber-100/80'
              : 'bg-white text-slate-600 border-purple-200/80 hover:bg-amber-50'
          }`}
        >
          Today{counts ? ` (${counts.today})` : ''}
        </button>

        <button
          type="button"
          data-sound="switch"
          onClick={() => onQuickFilterChange(quickFilter === 'week' ? 'all' : 'week')}
          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition whitespace-nowrap inline-flex items-center gap-1 ${
            quickFilter === 'week'
              ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white border-transparent shadow-2xs'
              : 'bg-white text-slate-600 border-purple-200/80 hover:bg-purple-50'
          }`}
        >
          <CalendarClock className="w-3 h-3 shrink-0" />
          <span>7 Days{counts ? ` (${counts.week})` : ''}</span>
        </button>

        <button
          type="button"
          data-sound="switch"
          onClick={() => onQuickFilterChange(quickFilter === 'starred' ? 'all' : 'starred')}
          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition whitespace-nowrap inline-flex items-center gap-1 ${
            quickFilter === 'starred'
              ? 'bg-amber-400 text-amber-950 border-amber-400 shadow-2xs'
              : 'bg-white text-slate-600 border-purple-200/80 hover:bg-amber-50'
          }`}
        >
          <Star
            className={`w-3 h-3 shrink-0 ${
              quickFilter === 'starred' ? 'fill-amber-950 text-amber-950' : 'text-amber-500'
            }`}
          />
          <span>Starred{counts ? ` (${counts.starred})` : ''}</span>
        </button>
      </div>

      {/* Category Custom Dropdown + Search Input */}
      <div className="flex flex-col sm:flex-row gap-2">
        {/* Custom Category Dropdown */}
        <div className="relative tasks-category-dropdown sm:w-48 shrink-0">
          <button
            type="button"
            data-sound="switch"
            aria-expanded={isCategoryOpen}
            onClick={() => setIsCategoryOpen((prev) => !prev)}
            className="flex min-h-[36px] w-full items-center justify-between rounded-xl border border-purple-200 bg-white px-3 py-1.5 text-xs sm:text-sm font-semibold text-gray-900 shadow-2xs transition-all hover:border-purple-400 focus:outline-none"
          >
            <div className="flex items-center gap-2 truncate">
              {selectedCategory ? (
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: selectedCategory.color }}
                />
              ) : (
                <FolderTree className="w-3.5 h-3.5 text-purple-600 shrink-0" />
              )}
              <span className="truncate font-bold">
                {selectedCategory ? selectedCategory.name : 'All Categories'}
              </span>
            </div>
            <ChevronDown
              className={`ml-1.5 h-3.5 w-3.5 text-purple-500 shrink-0 transition-transform duration-200 ${
                isCategoryOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isCategoryOpen && (
            <div className="modal-enter absolute left-0 top-full z-[110] mt-1.5 w-56 max-h-64 overflow-y-auto rounded-xl border-2 border-purple-300 bg-white py-1.5 shadow-[0_16px_36px_rgba(120,87,255,0.3)]">
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Filter by Category
              </div>
              <button
                type="button"
                data-sound="switch"
                onClick={() => {
                  onCategoryFilterChange('all');
                  setIsCategoryOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-xs font-semibold transition flex items-center justify-between hover:bg-purple-50 ${
                  categoryFilter === 'all'
                    ? 'bg-purple-50 text-purple-800 font-bold'
                    : 'text-gray-700'
                }`}
              >
                <span>All Categories</span>
                {categoryFilter === 'all' && (
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
                )}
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
                    className={`w-full text-left px-3 py-2 text-xs font-semibold transition flex items-center justify-between gap-2 hover:bg-purple-50 ${
                      isSelected ? 'bg-purple-50 text-purple-900 font-bold' : 'text-gray-700'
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

        {/* Search Input */}
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-purple-600 pointer-events-none" />
          <input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search tasks, subtasks, links, or notes..."
            className="w-full min-h-[36px] pr-8 rounded-xl border border-purple-200 bg-white text-xs sm:text-sm text-gray-700 placeholder:text-gray-400 shadow-2xs focus:border-purple-400 focus:outline-none transition-all"
            style={{ paddingLeft: '2.1rem' }}
          />
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onCategoryFilterChange('all');
                onQuickFilterChange('all');
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-purple-600 transition-colors p-1 rounded-lg"
              title="Reset search & filters"
              aria-label="Reset search & filters"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return <div className={className}>{content}</div>;
  }

  return <div className={`glass-card p-2.5 sm:p-3 ${className}`}>{content}</div>;
});

export default TasksFilterBar;
