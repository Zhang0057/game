import type { SceneId } from '../scenes/definitions';

export const coupleConfig = {
  title: '致我们的 8 月 4 日',
  subtitle: '小涛 & 小杨的像素物语',
  anniversary: { month: 8, day: 4, label: '08.04' },
  characters: {
    xiaotao: {
      name: '小涛', role: '男主人公', heightPx: 31,
      hair: ['#14161F', '#24232B', '#46444F'],
      skin: ['#C98F70', '#E8B995', '#F6D3B2'],
      daily: ['#24242B', '#8B8583', '#AAA19A'],
      campus: ['#F4EEE3', '#52627A', '#8E515C'],
    },
    xiaoyang: {
      name: '小杨', role: '女主人公', heightPx: 29,
      hair: ['#221B24', '#38272D', '#68464B'],
      skin: ['#D5987D', '#F0C3A6', '#FAD9BD'],
      daily: ['#292A38', '#F0E9DE', '#B8B8C6'],
      campus: ['#F4EEE3', '#738BA3', '#C78F99'],
    },
  },
  art: { portraitMode: 'drawn' as 'drawn' | 'photo', spriteRoot: './assets/art/' },
} as const;

export type CharacterId = keyof typeof coupleConfig.characters;
export type OutfitId = 'campus' | 'daily';
export type MemoryId = SceneId;

// 修改回忆标题和相册短句即可，不必改动绘制或存档代码。
export const MEMORIES: Record<MemoryId, { title: string; detail: string; color: string }> = {
  campus: { title: '盛夏毕业季', detail: '同一副耳机里，藏着那个夏天的心跳', color: '#d9949f' },
  beijing: { title: '北京的红墙与晚风', detail: '糖葫芦很甜，并肩走过的胡同更长', color: '#bd776b' },
  tianjin: { title: '海河与天津之眼', detail: '摩天轮慢慢转，心愿被夜色认真听见', color: '#79749e' },
  qingdao: { title: '青岛的橘子海', detail: '把海风、咖啡香和 08·04 邮戳装进口袋', color: '#77aeb6' },
  xian: { title: '长安的万家灯火', detail: '古城墙下，约定一起变成更好的自己', color: '#ba8c65' },
  station: { title: '0804 次的奔赴与底气', detail: '各自努力的日子，都在通往彼此', color: '#d68d6c' },
  starlight: { title: '8 月 4 日的星河', detail: '从盛夏到远方，一直是彼此的底气', color: '#66749e' },
};

// 每座城市都有独立轮播闲聊；点击跟随中的小杨或靠近按 A 均可触发。
export const FOLLOW_CHATS: Record<Exclude<SceneId, 'campus'>, string[]> = {
  beijing: ['走慢一点嘛，红墙拍照超级出片！', '鸽子刚刚也回头看我们了。', '下一串糖葫芦，还是一人一半。', '大学的第一次远行，幸好身边是你。'],
  tianjin: ['海河的风把头发吹乱啦，不许笑。', '煎饼果子要不要加香菜？我听你的。', '摩天轮转到最高处时，要再许一次愿。', '今晚的灯很漂亮，你也是。'],
  qingdao: ['鞋带松了要告诉我，我们慢慢走。', '贝壳里真的会有海浪的声音吗？', '明信片寄给未来的我们，好不好？', '橘子海很好看，我想多看一会儿，也想多看你一眼。'],
  xian: ['灯笼亮起来的时候，像走进了长安。', '桂花糕给你留最后一口。', '以后各自再忙，也要记得好好吃饭。', '一起变更好，是我们认真的约定。'],
  station: ['这次不用数着日历等见面了。', '累了就靠一会儿，我一直都在。', '你努力的样子，也给了我很多勇气。', '0804 次列车到了，我们也到了彼此身边。'],
  starlight: ['今晚的星星，像我们一路收藏的小事。', '不管下一站去哪，都别忘了带上我。', '你不需要一直很厉害，累了也可以和我说。', '8 月 4 日快乐，以后也一起加油吧。'],
};

export const STAR_MEMORIES = [
  '盛夏高中毕业，同一副耳机里的蝉鸣',
  '北京的红墙与糖葫芦，开启我们的远方',
  '天津的海河晚风，摩天轮下的心愿',
  '青岛的橘子海栈桥，装满海风的明信片',
  '西安的古城墙灯火，许下并肩成长的约定',
  '毕业后各自奋斗，却永远是彼此的底气 · 8 月 4 日快乐',
];
