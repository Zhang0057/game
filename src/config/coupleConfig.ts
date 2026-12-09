export const coupleConfig = {
  title: '致我们的 8 月 4 日',
  subtitle: '小涛 & 小杨的像素物语',
  anniversary: { month: 8, day: 4, label: '08.04' },
  characters: {
    xiaotao: {
      name: '小涛',
      role: '男主人公',
      heightPx: 31,
      hair: ['#14161F', '#24232B', '#46444F'],
      skin: ['#C98F70', '#E8B995', '#F6D3B2'],
      daily: ['#24242B', '#8B8583', '#AAA19A'],
      campus: ['#F4EEE3', '#52627A', '#8E515C'],
    },
    xiaoyang: {
      name: '小杨',
      role: '女主人公',
      heightPx: 29,
      hair: ['#221B24', '#38272D', '#68464B'],
      skin: ['#D5987D', '#F0C3A6', '#FAD9BD'],
      daily: ['#292A38', '#F0E9DE', '#B8B8C6'],
      campus: ['#F4EEE3', '#738BA3', '#C78F99'],
    },
  },
  art: {
    portraitMode: 'drawn' as 'drawn' | 'photo',
    spriteRoot: './assets/art/',
  },
} as const;

export type CharacterId = keyof typeof coupleConfig.characters;
export type OutfitId = 'campus' | 'daily';
