export const achievementSources = ['manual','quests','bosses','records'] as const;
export const achievementCategories = ['warrior','mystic','developer','rockstar','sovereign','discipline','personal'] as const;
export const achievementRarities = ['common','rare','epic','legendary'] as const;

export type AchievementDefinition = {
  id: string;
  title: string;
  description: string;
  category: typeof achievementCategories[number];
  rarity: typeof achievementRarities[number];
  source: typeof achievementSources[number];
  goal: number;
};

export type PersonalAchievement = AchievementDefinition & {
  progress: number;
  earnedAt: string | null;
  archivedAt: string | null;
};
