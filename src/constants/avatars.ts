export type AvatarPackId = 'mascots' | 'characters' | 'minimal';

export interface AvatarItem {
  id: string;
  label: string;
  url: string;
}

export interface AvatarPack {
  id: AvatarPackId;
  labelEn: string;
  labelTh: string;
  items: AvatarItem[];
}

const svgToDataUri = (svg: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}`;

const MASCOT_AVATARS: AvatarItem[] = [
  {
    id: 'mochi-cat',
    label: 'Mochi Cat',
    url: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#EDE9FE"/>
        <path d="M23 49 L25 22 L45 36 Z" fill="#FFFFFF" stroke="#E2D9FA" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M77 49 L75 22 L55 36 Z" fill="#FFFFFF" stroke="#E2D9FA" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M28 43 L29 29 L40 37 Z" fill="#FBCFE8"/>
        <path d="M72 43 L71 29 L60 37 Z" fill="#FBCFE8"/>
        <ellipse cx="50" cy="58" rx="30" ry="25" fill="#FFFFFF"/>
        <circle cx="38.5" cy="56" r="3.4" fill="#3B2D4D"/>
        <circle cx="61.5" cy="56" r="3.4" fill="#3B2D4D"/>
        <circle cx="37.4" cy="54.8" r="1.1" fill="#FFFFFF"/>
        <circle cx="60.4" cy="54.8" r="1.1" fill="#FFFFFF"/>
        <ellipse cx="30.5" cy="62" rx="4.6" ry="2.6" fill="#F9A8D4" opacity="0.7"/>
        <ellipse cx="69.5" cy="62" rx="4.6" ry="2.6" fill="#F9A8D4" opacity="0.7"/>
        <path d="M44.5 62.5 Q47.2 66 50 62.5 Q52.8 66 55.5 62.5" fill="none" stroke="#3B2D4D" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `),
  },
  {
    id: 'honey-bear',
    label: 'Honey Bear',
    url: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#FEF3C7"/>
        <circle cx="27" cy="34" r="11" fill="#D4A373"/>
        <circle cx="73" cy="34" r="11" fill="#D4A373"/>
        <circle cx="27" cy="34" r="5.8" fill="#FAEDCD"/>
        <circle cx="73" cy="34" r="5.8" fill="#FAEDCD"/>
        <circle cx="50" cy="56" r="28" fill="#D4A373"/>
        <ellipse cx="50" cy="64" rx="12.5" ry="9.5" fill="#FFFBEB"/>
        <circle cx="38" cy="52" r="3.2" fill="#3B2D4D"/>
        <circle cx="62" cy="52" r="3.2" fill="#3B2D4D"/>
        <circle cx="37" cy="50.9" r="1" fill="#FFFFFF"/>
        <circle cx="61" cy="50.9" r="1" fill="#FFFFFF"/>
        <ellipse cx="30" cy="59" rx="4.5" ry="2.5" fill="#FCA5A5" opacity="0.55"/>
        <ellipse cx="70" cy="59" rx="4.5" ry="2.5" fill="#FCA5A5" opacity="0.55"/>
        <ellipse cx="50" cy="60.5" rx="4.2" ry="2.8" fill="#4A3525"/>
        <path d="M46 66 Q50 69.5 54 66" fill="none" stroke="#4A3525" stroke-width="2.2" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'peach-bunny',
    label: 'Peach Bunny',
    url: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#FCE7F3"/>
        <ellipse cx="37" cy="29" rx="8.2" ry="18.5" fill="#FFFFFF"/>
        <ellipse cx="63" cy="29" rx="8.2" ry="18.5" fill="#FFFFFF"/>
        <ellipse cx="37" cy="30" rx="4.2" ry="11.5" fill="#F9A8D4" opacity="0.75"/>
        <ellipse cx="63" cy="30" rx="4.2" ry="11.5" fill="#F9A8D4" opacity="0.75"/>
        <ellipse cx="50" cy="61" rx="28" ry="23.5" fill="#FFFFFF"/>
        <circle cx="39" cy="59" r="3.2" fill="#3B2D4D"/>
        <circle cx="61" cy="59" r="3.2" fill="#3B2D4D"/>
        <circle cx="38" cy="57.9" r="1.1" fill="#FFFFFF"/>
        <circle cx="60" cy="57.9" r="1.1" fill="#FFFFFF"/>
        <ellipse cx="31.5" cy="65" rx="4.5" ry="2.6" fill="#F9A8D4" opacity="0.7"/>
        <ellipse cx="68.5" cy="65" rx="4.5" ry="2.6" fill="#F9A8D4" opacity="0.7"/>
        <path d="M47.8 63.2 L52.2 63.2 L50 65.8 Z" fill="#F472B6"/>
        <path d="M46 68 Q50 71 54 68" fill="none" stroke="#3B2D4D" stroke-width="2.1" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'shiba-pup',
    label: 'Shiba',
    url: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#FFEDD5"/>
        <path d="M23 48 L25 22 L44 35 Z" fill="#F2A359" stroke-linejoin="round"/>
        <path d="M77 48 L75 22 L56 35 Z" fill="#F2A359" stroke-linejoin="round"/>
        <path d="M28 43 L29 29 L39 36 Z" fill="#FDE68A"/>
        <path d="M72 43 L71 29 L61 36 Z" fill="#FDE68A"/>
        <ellipse cx="50" cy="57" rx="30" ry="25" fill="#F2A359"/>
        <path d="M22 61 Q36 53 50 58 Q64 53 78 61 Q74 82 50 82 Q26 82 22 61 Z" fill="#FFFBEB"/>
        <ellipse cx="40" cy="46.5" rx="3.2" ry="2" fill="#FFFBEB"/>
        <ellipse cx="60" cy="46.5" rx="3.2" ry="2" fill="#FFFBEB"/>
        <circle cx="38.5" cy="54.5" r="3.1" fill="#3B2D4D"/>
        <circle cx="61.5" cy="54.5" r="3.1" fill="#3B2D4D"/>
        <circle cx="37.5" cy="53.5" r="1" fill="#FFFFFF"/>
        <circle cx="60.5" cy="53.5" r="1" fill="#FFFFFF"/>
        <ellipse cx="30" cy="62" rx="4.2" ry="2.4" fill="#FCA5A5" opacity="0.65"/>
        <ellipse cx="70" cy="62" rx="4.2" ry="2.4" fill="#FCA5A5" opacity="0.65"/>
        <ellipse cx="50" cy="60.5" rx="3.6" ry="2.5" fill="#3B2D4D"/>
        <path d="M45.5 65.5 Q50 69 54.5 65.5" fill="none" stroke="#3B2D4D" stroke-width="2.1" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'mochi-panda',
    label: 'Mochi Panda',
    url: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#DCFCE7"/>
        <circle cx="27" cy="34" r="10.5" fill="#3F3A4F"/>
        <circle cx="73" cy="34" r="10.5" fill="#3F3A4F"/>
        <ellipse cx="50" cy="57" rx="29" ry="25" fill="#FFFFFF"/>
        <ellipse cx="38" cy="56" rx="7.2" ry="5.6" transform="rotate(-16 38 56)" fill="#3F3A4F"/>
        <ellipse cx="62" cy="56" rx="7.2" ry="5.6" transform="rotate(16 62 56)" fill="#3F3A4F"/>
        <circle cx="38.5" cy="55.5" r="2.2" fill="#FFFFFF"/>
        <circle cx="61.5" cy="55.5" r="2.2" fill="#FFFFFF"/>
        <ellipse cx="29" cy="64" rx="4.2" ry="2.4" fill="#F9A8D4" opacity="0.7"/>
        <ellipse cx="71" cy="64" rx="4.2" ry="2.4" fill="#F9A8D4" opacity="0.7"/>
        <ellipse cx="50" cy="62" rx="3.8" ry="2.4" fill="#3F3A4F"/>
        <path d="M46 66.5 Q50 70 54 66.5" fill="none" stroke="#3F3A4F" stroke-width="2.1" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'matcha-frog',
    label: 'Matcha Frog',
    url: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#E0F2FE"/>
        <circle cx="34" cy="39" r="11.5" fill="#86EFAC"/>
        <circle cx="66" cy="39" r="11.5" fill="#86EFAC"/>
        <ellipse cx="50" cy="59" rx="31" ry="23.5" fill="#86EFAC"/>
        <circle cx="34" cy="39" r="6" fill="#FFFFFF"/>
        <circle cx="66" cy="39" r="6" fill="#FFFFFF"/>
        <circle cx="34.5" cy="39" r="3.2" fill="#3B2D4D"/>
        <circle cx="66.5" cy="39" r="3.2" fill="#3B2D4D"/>
        <circle cx="33.4" cy="37.8" r="1.1" fill="#FFFFFF"/>
        <circle cx="65.4" cy="37.8" r="1.1" fill="#FFFFFF"/>
        <ellipse cx="29" cy="61" rx="5" ry="2.8" fill="#F9A8D4" opacity="0.75"/>
        <ellipse cx="71" cy="61" rx="5" ry="2.8" fill="#F9A8D4" opacity="0.75"/>
        <path d="M40 61 Q50 69 60 61" fill="none" stroke="#3B2D4D" stroke-width="2.4" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'cloud-ghost',
    label: 'Cloud Ghost',
    url: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#F3E8FF"/>
        <path d="M77 20 L78.8 24.5 L83.5 26.2 L78.8 27.9 L77 32.5 L75.2 27.9 L70.5 26.2 L75.2 24.5 Z" fill="#FACC15"/>
        <path d="M26 78 L26 48 A24 24 0 0 1 74 48 L74 78 Q68 72 62 78 Q56 84 50 78 Q44 72 38 78 Q32 84 26 78 Z" fill="#FFFFFF"/>
        <circle cx="40.5" cy="52" r="3.3" fill="#3B2D4D"/>
        <circle cx="59.5" cy="52" r="3.3" fill="#3B2D4D"/>
        <circle cx="39.5" cy="50.9" r="1.1" fill="#FFFFFF"/>
        <circle cx="58.5" cy="50.9" r="1.1" fill="#FFFFFF"/>
        <ellipse cx="33.5" cy="58" rx="4.2" ry="2.4" fill="#F9A8D4" opacity="0.72"/>
        <ellipse cx="66.5" cy="58" rx="4.2" ry="2.4" fill="#F9A8D4" opacity="0.72"/>
        <path d="M46 58.5 Q50 62.5 54 58.5" fill="none" stroke="#3B2D4D" stroke-width="2.3" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'butter-star',
    label: 'Starry',
    url: svgToDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#E0E7FF"/>
        <path d="M50 17 L59.8 36.8 L81.6 40 L65.8 55.3 L69.5 77 L50 66.8 L30.5 77 L34.2 55.3 L18.4 40 L40.2 36.8 Z" fill="#FDE047" stroke="#FDE047" stroke-width="7" stroke-linejoin="round"/>
        <circle cx="41.5" cy="50.5" r="3.1" fill="#3B2D4D"/>
        <circle cx="58.5" cy="50.5" r="3.1" fill="#3B2D4D"/>
        <circle cx="40.5" cy="49.5" r="1" fill="#FFFFFF"/>
        <circle cx="57.5" cy="49.5" r="1" fill="#FFFFFF"/>
        <ellipse cx="35.5" cy="56" rx="4" ry="2.3" fill="#FB7185" opacity="0.55"/>
        <ellipse cx="64.5" cy="56" rx="4" ry="2.3" fill="#FB7185" opacity="0.55"/>
        <path d="M46.5 56 Q50 59.5 53.5 56" fill="none" stroke="#3B2D4D" stroke-width="2.2" stroke-linecap="round"/>
      </svg>
    `),
  },
];

const CHARACTER_AVATARS: AvatarItem[] = [
  {
    id: 'mini-mochi',
    label: 'Mochi',
    url: 'https://api.dicebear.com/9.x/miniavs/svg?seed=Mochi&backgroundColor=ede9fe',
  },
  {
    id: 'mini-luna',
    label: 'Luna',
    url: 'https://api.dicebear.com/9.x/miniavs/svg?seed=Luna&backgroundColor=fce7f3',
  },
  {
    id: 'mini-sora',
    label: 'Sora',
    url: 'https://api.dicebear.com/9.x/miniavs/svg?seed=Sora&backgroundColor=e0f2fe',
  },
  {
    id: 'mini-peko',
    label: 'Peko',
    url: 'https://api.dicebear.com/9.x/miniavs/svg?seed=Peko&backgroundColor=dcfce7',
  },
  {
    id: 'lorelei-nana',
    label: 'Nana',
    url: 'https://api.dicebear.com/9.x/lorelei/svg?seed=Nana&backgroundColor=fef3c7',
  },
  {
    id: 'lorelei-hana',
    label: 'Hana',
    url: 'https://api.dicebear.com/9.x/lorelei/svg?seed=Hana&backgroundColor=ede9fe',
  },
  {
    id: 'lorelei-kira',
    label: 'Kira',
    url: 'https://api.dicebear.com/9.x/lorelei/svg?seed=Kira&backgroundColor=fce7f3',
  },
  {
    id: 'lorelei-yuki',
    label: 'Yuki',
    url: 'https://api.dicebear.com/9.x/lorelei/svg?seed=Yuki&backgroundColor=e0f2fe',
  },
];

const MINIMAL_ART_AVATARS: AvatarItem[] = [
  {
    id: 'notion-cloud',
    label: 'Cloud',
    url: 'https://api.dicebear.com/9.x/notionists-neutral/svg?seed=Cloud&backgroundColor=ede9fe',
  },
  {
    id: 'notion-peach',
    label: 'Peach',
    url: 'https://api.dicebear.com/9.x/notionists-neutral/svg?seed=Peach&backgroundColor=fce7f3',
  },
  {
    id: 'notion-mint',
    label: 'Mint',
    url: 'https://api.dicebear.com/9.x/notionists-neutral/svg?seed=Mint&backgroundColor=dcfce7',
  },
  {
    id: 'notion-sunny',
    label: 'Sunny',
    url: 'https://api.dicebear.com/9.x/notionists-neutral/svg?seed=Sunny&backgroundColor=fef3c7',
  },
  {
    id: 'bot-boba',
    label: 'Boba',
    url: 'https://api.dicebear.com/9.x/bottts-neutral/svg?seed=Boba&backgroundColor=ede9fe',
  },
  {
    id: 'bot-kiko',
    label: 'Kiko',
    url: 'https://api.dicebear.com/9.x/bottts-neutral/svg?seed=Kiko&backgroundColor=fce7f3',
  },
  {
    id: 'bot-pip',
    label: 'Pip',
    url: 'https://api.dicebear.com/9.x/bottts-neutral/svg?seed=Pip&backgroundColor=e0f2fe',
  },
  {
    id: 'bot-milo',
    label: 'Milo',
    url: 'https://api.dicebear.com/9.x/bottts-neutral/svg?seed=Milo&backgroundColor=dcfce7',
  },
];

export const AVATAR_PACKS: AvatarPack[] = [
  {
    id: 'mascots',
    labelEn: 'Cute Mascots',
    labelTh: 'สัตว์น่ารัก',
    items: MASCOT_AVATARS,
  },
  {
    id: 'characters',
    labelEn: 'Characters',
    labelTh: 'คาแรกเตอร์',
    items: CHARACTER_AVATARS,
  },
  {
    id: 'minimal',
    labelEn: 'Minimal Art',
    labelTh: 'มินิมอล',
    items: MINIMAL_ART_AVATARS,
  },
];

export const DEFAULT_AVATARS: string[] = AVATAR_PACKS.flatMap((pack) =>
  pack.items.map((item) => item.url)
);
