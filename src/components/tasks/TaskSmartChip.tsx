import React from 'react';
import { TaskLinkChip } from '@/types';
import {
  ChevronDown,
  Link,
  ExternalLink,
  FileText,
  Code2,
  Paperclip,
  Video,
  BookOpen,
  Globe,
  FolderGit2,
} from 'lucide-react';

export interface TaskSmartChipProps {
  chip?: TaskLinkChip;
  className?: string;
  /** Always render as a sleek icon-only chip (e.g. inside compact sidebar cards). */
  compact?: boolean;
  /** On mobile (< sm), render as a sleek icon-only chip to keep card meta rows ultra-clean. */
  compactOnMobile?: boolean;
}

const GithubIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
    <path d="M9 18c-4.51 2-5-2-7-2" />
  </svg>
);

const FigmaIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 5.5A3.5 3.5 0 0 1 8.5 2H12v7H8.5A3.5 3.5 0 0 1 5 5.5z" />
    <path d="M12 2h3.5a3.5 3.5 0 1 1 0 7H12V2z" />
    <path d="M12 12.5a3.5 3.5 0 1 1 7 0 3.5 3.5 0 1 1-7 0z" />
    <path d="M5 19.5A3.5 3.5 0 0 1 8.5 16H12v3.5a3.5 3.5 0 1 1-7 0z" />
    <path d="M5 12.5A3.5 3.5 0 0 1 8.5 9H12v7H8.5A3.5 3.5 0 0 1 5 12.5z" />
  </svg>
);

export const renderChipIcon = (iconName?: string, className = 'w-3.5 h-3.5') => {
  switch (iconName) {
    case 'github':
      return <GithubIcon className={className} />;
    case 'drive':
      return <FolderGit2 className={className} />;
    case 'document':
      return <FileText className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'video':
      return <Video className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'figma':
      return <FigmaIcon className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'link':
    default:
      return <Link className={className} />;
  }
};

export const CHIP_ICON_OPTIONS = [
  { id: 'link', label: 'Link', icon: Link },
  { id: 'github', label: 'GitHub', icon: GithubIcon },
  { id: 'drive', label: 'Drive / Doc', icon: FolderGit2 },
  { id: 'document', label: 'Document', icon: FileText },
  { id: 'code', label: 'Code', icon: Code2 },
  { id: 'video', label: 'Video', icon: Video },
  { id: 'book', label: 'Book / Study', icon: BookOpen },
  { id: 'figma', label: 'Figma', icon: FigmaIcon },
  { id: 'globe', label: 'Website', icon: Globe },
];

export const autoDetectLinkChip = (rawUrl: string): { icon: string; suggestedLabel: string } => {
  const url = rawUrl.trim().toLowerCase();
  if (!url) return { icon: 'link', suggestedLabel: '' };

  if (url.includes('github.com')) {
    const parts = rawUrl.split('github.com/')[1]?.split('/').filter(Boolean) || [];
    const repoName = parts[1] || parts[0] || 'GitHub Repo';
    return { icon: 'github', suggestedLabel: repoName };
  }

  if (url.includes('drive.google.com') || url.includes('docs.google.com')) {
    return { icon: 'drive', suggestedLabel: 'Google Drive Doc' };
  }

  if (url.includes('figma.com')) {
    return { icon: 'figma', suggestedLabel: 'Figma File' };
  }

  if (url.includes('youtube.com') || url.includes('youtu.be') || url.includes('vimeo.com')) {
    return { icon: 'video', suggestedLabel: 'Video Link' };
  }

  if (url.includes('notion.so') || url.includes('notion.site')) {
    return { icon: 'document', suggestedLabel: 'Notion Doc' };
  }

  try {
    const parsed = new URL(url.startsWith('http') ? url : `https://${url}`);
    const host = parsed.hostname.replace(/^www\./, '');
    return { icon: 'globe', suggestedLabel: host };
  } catch {
    return { icon: 'link', suggestedLabel: 'Web Link' };
  }
};

export const TaskSmartChip: React.FC<TaskSmartChipProps> = ({
  chip,
  className = '',
  compact = false,
  compactOnMobile = false,
}) => {
  if (!chip || !chip.url || !chip.url.trim()) return null;

  let formattedUrl = chip.url.trim();
  if (!/^https?:\/\//i.test(formattedUrl)) {
    formattedUrl = `https://${formattedUrl}`;
  }

  const displayLabel =
    chip.label?.trim() ||
    formattedUrl.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] ||
    'Link';

  const labelVisibilityClass = compact
    ? 'hidden'
    : compactOnMobile
    ? 'hidden sm:inline'
    : '';
  const externalVisibilityClass = compact
    ? 'hidden'
    : compactOnMobile
    ? 'hidden sm:inline-block'
    : '';

  return (
    <a
      href={formattedUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      aria-label={displayLabel}
      className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 ${
        compact
          ? 'px-1.5 shrink-0'
          : compactOnMobile
          ? 'px-1.5 sm:px-2 shrink-0 sm:shrink'
          : 'px-2 shrink'
      } py-0.5 rounded-md text-[10px] sm:text-xs font-semibold bg-purple-100/90 text-purple-900 border border-purple-200/90 hover:bg-purple-200 hover:text-purple-950 hover:border-purple-300 hover:shadow-2xs transition-colors duration-150 group max-w-full min-w-0 overflow-hidden ${className}`}
      title={`${displayLabel} — ${formattedUrl}`}
    >
      <span className="shrink-0 text-purple-600 group-hover:scale-110 transition-transform">
        {renderChipIcon(chip.icon, 'w-3 h-3 sm:w-3.5 sm:h-3.5')}
      </span>
      <span className={`${labelVisibilityClass} truncate min-w-0 font-medium`}>
        {displayLabel}
      </span>
      <ExternalLink
        className={`${externalVisibilityClass} w-2.5 h-2.5 sm:w-3 sm:h-3 text-purple-400 group-hover:text-purple-600 shrink-0 opacity-70 group-hover:opacity-100 transition-opacity`}
      />
    </a>
  );
};

export interface LinkChipsRowProps {
  chips: TaskLinkChip[];
  mode?: 'responsive' | 'compact';
  isExpanded: boolean;
  onToggleExpand: () => void;
  chipClassName?: string;
}

/**
 * Clean Style-A multi-link renderer for card meta rows:
 * - 1 link: compact icon on mobile/compact, full chip on desktop (1-tap open).
 * - 2+ links: compact `[📎 N ⌄]` pill on mobile/compact; `[Primary Chip ↗] [+N ⌄]` on desktop.
 */
export const LinkChipsRow: React.FC<LinkChipsRowProps> = ({
  chips,
  mode = 'responsive',
  isExpanded,
  onToggleExpand,
  chipClassName = '',
}) => {
  if (!chips || chips.length === 0) return null;

  const primaryChip = chips[0];
  const extraCount = chips.length - 1;

  if (chips.length === 1) {
    if (mode === 'compact') {
      if (isExpanded) return null;
      return (
        <TaskSmartChip
          chip={primaryChip}
          compact
          className={`!py-0.5 !rounded-lg ${chipClassName}`}
        />
      );
    }

    return (
      <TaskSmartChip
        chip={primaryChip}
        compactOnMobile
        className={`!text-[10.5px] sm:!text-xs !py-0.5 !rounded-lg sm:max-w-[240px] ${
          isExpanded ? 'hidden sm:inline-flex' : ''
        } ${chipClassName}`}
      />
    );
  }

  // 2+ links
  if (mode === 'compact') {
    return (
      <button
        type="button"
        data-sound="switch"
        onClick={(e) => {
          e.stopPropagation();
          onToggleExpand();
        }}
        aria-expanded={isExpanded}
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg border text-[10.5px] font-bold transition shrink-0 cursor-pointer ${
          isExpanded
            ? 'bg-purple-200/90 border-purple-400 text-purple-950'
            : 'bg-purple-100/90 border-purple-200/90 text-purple-800 hover:bg-purple-200/80'
        }`}
      >
        <Paperclip className="w-3 h-3 text-purple-600 shrink-0" />
        <span>{chips.length}</span>
        <ChevronDown
          className={`w-3 h-3 text-purple-600 transition-transform duration-200 ${
            isExpanded ? 'rotate-180' : ''
          }`}
        />
      </button>
    );
  }

  // Responsive Style A: Mobile `[📎 N ⌄]` | Desktop `[Primary Chip ↗] [+N ⌄]`
  return (
    <>
      <button
        type="button"
        data-sound="switch"
        onClick={(e) => {
          e.stopPropagation();
          onToggleExpand();
        }}
        aria-expanded={isExpanded}
        className={`sm:hidden inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg border text-[10.5px] font-bold transition shrink-0 cursor-pointer ${
          isExpanded
            ? 'bg-purple-200/90 border-purple-400 text-purple-950'
            : 'bg-purple-100/90 border-purple-200/90 text-purple-800 hover:bg-purple-200/80'
        }`}
      >
        <Paperclip className="w-3 h-3 text-purple-600 shrink-0" />
        <span>{chips.length}</span>
        <ChevronDown
          className={`w-3 h-3 text-purple-600 transition-transform duration-200 ${
            isExpanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      <TaskSmartChip
        chip={primaryChip}
        className={`hidden sm:inline-flex !text-xs !py-0.5 !rounded-lg sm:max-w-[220px] ${chipClassName}`}
      />

      <button
        type="button"
        data-sound="switch"
        onClick={(e) => {
          e.stopPropagation();
          onToggleExpand();
        }}
        aria-expanded={isExpanded}
        className={`hidden sm:inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg border text-xs font-bold transition shrink-0 cursor-pointer ${
          isExpanded
            ? 'bg-purple-200/90 border-purple-400 text-purple-950'
            : 'bg-purple-50 border-purple-200/90 text-purple-700 hover:bg-purple-100'
        }`}
      >
        <span>+{extraCount}</span>
        <ChevronDown
          className={`w-3 h-3 transition-transform duration-200 ${
            isExpanded ? 'rotate-180' : ''
          }`}
        />
      </button>
    </>
  );
};
