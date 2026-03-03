export const getLocalizedThemeCategory = (category: string, language: string): string => {
  const isEn = language === 'en-US';
  const categoryMap: Record<string, { zh: string; en: string }> = {
    tech: { zh: '科技风', en: 'Tech' },
    nature: { zh: '自然风', en: 'Nature' },
    minimal: { zh: '极简风', en: 'Minimal' },
    vibrant: { zh: '炫彩风', en: 'Vibrant' },
  };
  const entry = categoryMap[category];
  if (!entry) return category;
  return isEn ? entry.en : entry.zh;
};

const THEME_TEXTS: Record<string, { zhName: string; enName: string; zhDesc: string; enDesc: string }> = {
  'tech-blue': { zhName: '科技蓝', enName: 'Tech Blue', zhDesc: '深蓝色科技风格，专业大屏监控首选，具有强烈的科技感和未来感', enDesc: 'Deep blue technology style with a professional, futuristic look for dashboard monitoring.' },
  'dark-green': { zhName: '暗夜绿', enName: 'Night Green', zhDesc: '深绿色科技风格，护眼且具有科技感，适合长时间监控使用', enDesc: 'Deep green tech style that is eye-friendly and suitable for long monitoring sessions.' },
  cyberpunk: { zhName: '赛博朋克', enName: 'Cyberpunk', zhDesc: '紫红色赛博朋克风格，未来科技感十足，充满霓虹灯的炫酷效果', enDesc: 'Magenta cyberpunk style with strong futuristic neon vibes.' },
  'minimal-black': { zhName: '极简黑', enName: 'Minimal Black', zhDesc: '黑白极简科技风格，专业且现代，追求纯粹的视觉体验', enDesc: 'Minimal black-and-white style focused on clean, modern visuals.' },
  'quantum-orange': { zhName: '量子橙', enName: 'Quantum Orange', zhDesc: '橙色科技风格，充满活力和创新感，温暖而富有能量', enDesc: 'Energetic orange tech style with an innovative and warm visual tone.' },
  'neon-tech': { zhName: '霓虹科技', enName: 'Neon Tech', zhDesc: '炫酷的霓虹科技风格，极具未来感的大屏展示，如同置身科幻电影', enDesc: 'Cool neon technology style for sci-fi-like big-screen dashboards.' },
  'deep-ocean': { zhName: '深海蓝', enName: 'Deep Ocean', zhDesc: '深邃的海洋蓝，沉稳专业，适合长时间监控', enDesc: 'Calm, deep ocean blue style for stable long-term monitoring.' },
  'forest-green': { zhName: '森林绿', enName: 'Forest Green', zhDesc: '自然清新的森林绿，舒适护眼，贴近自然', enDesc: 'Fresh forest green with a natural and eye-comfortable appearance.' },
  'magic-purple': { zhName: '魅紫', enName: 'Magic Purple', zhDesc: '神秘优雅的紫色，高贵典雅，独具魅力', enDesc: 'Elegant and mysterious purple theme with a premium feel.' },
  'charcoal-black': { zhName: '炭黑', enName: 'Charcoal Black', zhDesc: '纯粹的炭黑风格，极致简约，专注内容', enDesc: 'Pure charcoal black style emphasizing minimalism and content focus.' },
  amber: { zhName: '琥珀', enName: 'Amber', zhDesc: '温暖的琥珀色，如阳光般温馨，充满活力', enDesc: 'Warm amber style with sunlight-like energy and vitality.' },
  'jade-green': { zhName: '翡翠绿', enName: 'Jade Green', zhDesc: '清新的翡翠绿，如宝石般璀璨，典雅高贵', enDesc: 'Fresh jade green with gemstone-like clarity and elegance.' },
  'starry-purple': { zhName: '星空紫', enName: 'Starry Purple', zhDesc: '璀璨的星空紫，如宇宙般深邃神秘', enDesc: 'Starry purple style inspired by deep and mysterious space.' },
  'aurora-green': { zhName: '极光绿', enName: 'Aurora Green', zhDesc: '梦幻的极光绿，如北极光般绚丽多彩', enDesc: 'Aurora-inspired green with dreamy colorful gradients.' },
  'sakura-pink': { zhName: '樱花粉', enName: 'Sakura Pink', zhDesc: '柔和浪漫的樱花粉，温柔甜美，充满少女心', enDesc: 'Soft romantic sakura pink with a gentle and sweet tone.' },
  'coral-red': { zhName: '珊瑚红', enName: 'Coral Red', zhDesc: '温暖活力的珊瑚红，充满热情与生机', enDesc: 'Warm coral red full of passion and lively energy.' },
  'midnight-blue': { zhName: '午夜蓝', enName: 'Midnight Blue', zhDesc: '深邃宁静的午夜蓝，如深夜星空般沉静', enDesc: 'Deep and calm midnight blue inspired by the night sky.' },
  'mint-green': { zhName: '薄荷绿', enName: 'Mint Green', zhDesc: '清新凉爽的薄荷绿，舒适宜人，提神醒脑', enDesc: 'Refreshing mint green with a clean and soothing look.' },
  'golden-sand': { zhName: '金沙', enName: 'Golden Sand', zhDesc: '温暖明亮的金沙色，沉稳中透着活力', enDesc: 'Bright golden sand style with warmth and balanced energy.' },
  titanium: { zhName: '钛合金', enName: 'Titanium', zhDesc: '冷峻的金属银灰色，科技感十足，硬朗现代', enDesc: 'Cool metallic silver-gray style with a modern industrial feel.' },
  'flame-red': { zhName: '火焰红', enName: 'Flame Red', zhDesc: '热情奔放的火焰红，如烈火般炙热，激情四射', enDesc: 'Bold flame red theme with intense, energetic visual impact.' },
  'glacier-blue': { zhName: '冰川蓝', enName: 'Glacier Blue', zhDesc: '冷峻清澈的冰川蓝，如冰晶般纯净透彻', enDesc: 'Crisp glacier blue style with clear and pure tones.' },
  'twilight-purple': { zhName: '暮光紫', enName: 'Twilight Purple', zhDesc: '浪漫梦幻的暮光紫，如黄昏天际般迷人', enDesc: 'Romantic twilight purple inspired by dusk skies.' },
  'dawn-gold': { zhName: '晨曦金', enName: 'Dawn Gold', zhDesc: '温暖灿烂的晨曦金，如晨光般温馨美好', enDesc: 'Warm dawn gold theme with a bright sunrise atmosphere.' },
  'sunset-orange': { zhName: '日落橙', enName: 'Sunset Orange', zhDesc: '温暖绚丽的日落橙，如黄昏天际般浪漫', enDesc: 'Sunset orange theme with warm and romantic evening tones.' },
  'lavender-purple': { zhName: '薰衣草紫', enName: 'Lavender Purple', zhDesc: '柔和浪漫的薰衣草紫，如普罗旺斯花田般梦幻', enDesc: 'Soft lavender purple with dreamy floral-inspired tones.' },
  'ocean-deep': { zhName: '海洋深蓝', enName: 'Ocean Deep', zhDesc: '深邃神秘的海洋深蓝，如深海般宁静', enDesc: 'Deep ocean blue with calm and mysterious depth.' },
  'metallic-silver': { zhName: '金属银', enName: 'Metallic Silver', zhDesc: '冷峻现代的金属银，科技感与质感并存', enDesc: 'Modern metallic silver combining tech feel and premium texture.' },
  'rose-gold': { zhName: '玫瑰金', enName: 'Rose Gold', zhDesc: '优雅奢华的玫瑰金，温柔中透着高贵', enDesc: 'Elegant rose gold with a soft but luxurious presence.' },
  'polar-night': { zhName: '极夜黑', enName: 'Polar Night', zhDesc: '深邃纯粹的极夜黑，如极地长夜般静谧', enDesc: 'Deep black theme inspired by the quiet polar night.' },
  'dawn-white': { zhName: '晨曦白', enName: 'Dawn White', zhDesc: '清新明亮的晨曦白，如破晓时分般清透', enDesc: 'Crisp dawn white style with a clean and bright atmosphere.' },
  'pure-white': { zhName: '纯白', enName: 'Pure White', zhDesc: '纯净的白色背景，清爽简洁，适合日间使用', enDesc: 'Pure white background theme designed for clean daytime use.' },
};

export const getLocalizedThemeName = (themeId: string, fallback: string, language: string): string => {
  const entry = THEME_TEXTS[themeId];
  if (!entry) return fallback;
  return language === 'en-US' ? entry.enName : entry.zhName;
};

export const getLocalizedThemeDescription = (themeId: string, fallback: string, language: string): string => {
  const entry = THEME_TEXTS[themeId];
  if (!entry) return fallback;
  return language === 'en-US' ? entry.enDesc : entry.zhDesc;
};
