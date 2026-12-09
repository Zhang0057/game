export type Speaker = 'xiaotao' | 'xiaoyang' | 'narrator';
export type Expression = 'normal' | 'happy' | 'blush' | 'surprised' | 'love' | 'miss';

export interface StoryChoice {
  text: string;
  next: string;
  affection: number;
}

export interface StoryNode {
  id: string;
  scene: 'campus' | 'station' | 'coast' | 'starlight';
  chapter: 1 | 2 | 3 | 4 | 5;
  speaker: Speaker;
  expression?: Expression;
  text: string;
  next?: string;
  dynamicNext?: string[];
  choices?: StoryChoice[];
  minigame?: 'headphones' | 'camera' | 'stars';
  ending?: 'true' | 'sweet' | 'hidden';
}

const node = (value: StoryNode): StoryNode => value;

export const STORY_NODES: StoryNode[] = [
  node({ id: 'campus_start', scene: 'campus', chapter: 1, speaker: 'narrator', text: '放学后的风穿过操场，吹动林荫道的叶子。那天，小涛在自动贩卖机前多买了一瓶冰汽水。', next: 'campus_meet' }),
  node({ id: 'campus_meet', scene: 'campus', chapter: 1, speaker: 'xiaotao', expression: 'normal', text: '小杨，这里太阳晒不到。要一起坐一会儿吗？这瓶汽水……本来就是给你带的。', next: 'campus_reply' }),
  node({ id: 'campus_reply', scene: 'campus', chapter: 1, speaker: 'xiaoyang', expression: 'blush', text: '“本来”就给我带的呀？那你为什么从教学楼一路跟到这里才说？', next: 'campus_choice' }),
  node({ id: 'campus_choice', scene: 'campus', chapter: 1, speaker: 'xiaotao', expression: 'blush', text: '因为有些话，要先借一点勇气才能说出口。', choices: [
    { text: '“因为想和你多走一段路。”', next: 'campus_brave', affection: 10 },
    { text: '“怕你渴了，真的！”', next: 'campus_shy', affection: 6 },
  ] }),
  node({ id: 'campus_brave', scene: 'campus', chapter: 1, speaker: 'xiaoyang', expression: 'love', text: '那……以后也可以一起走。不过你要记得，别总把真心话藏在汽水后面。', next: 'campus_song' }),
  node({ id: 'campus_shy', scene: 'campus', chapter: 1, speaker: 'xiaoyang', expression: 'happy', text: '好啦，我相信你。下次换我给你带。你选的歌，也分我一半吧？', next: 'campus_song' }),
  node({ id: 'campus_song', scene: 'campus', chapter: 1, speaker: 'narrator', text: '同一副耳机，左边是轻快的前奏，右边是藏不住的心跳。跟着节拍轻点三次，让歌单同频。', next: 'campus_headphones' }),
  node({ id: 'campus_headphones', scene: 'campus', chapter: 2, speaker: 'narrator', text: '分享同一副耳机', minigame: 'headphones', next: 'campus_headphones_done' }),
  node({ id: 'campus_headphones_done', scene: 'campus', chapter: 2, speaker: 'xiaoyang', expression: 'happy', text: '这首歌我记住了。以后隔着再远，只要前奏响起来，就像还坐在你身边。', next: 'campus_promise' }),
  node({ id: 'campus_promise', scene: 'campus', chapter: 2, speaker: 'xiaotao', expression: 'love', text: '那就说好了。无论以后在哪座城市，都要把今天分享给对方。', next: 'station_start' }),

  node({ id: 'station_start', scene: 'station', chapter: 3, speaker: 'narrator', text: '后来，两座城市的窗台亮起不同的灯。手机里最常出现的两句话，是“今天也在想你”和“还有几天见面呀？”', next: 'station_calendar' }),
  node({ id: 'station_calendar', scene: 'station', chapter: 3, speaker: 'narrator', text: '日历一页页翻过，终于停在闪闪发光的 8 月 4 日。0804 次列车，正奔向你的方向。', next: 'station_wait' }),
  node({ id: 'station_wait', scene: 'station', chapter: 3, speaker: 'xiaotao', expression: 'miss', text: '花束没有蔫，我也没有迟到。就是……怎么还是觉得等了好久。去班次牌旁等列车进站吧。' }),
  node({ id: 'station_train', scene: 'station', chapter: 3, speaker: 'narrator', text: '晚霞掠过车窗，0804 次列车缓缓进站。车门打开的那一刻，人群忽然都变成了背景。', next: 'station_reunion' }),
  node({ id: 'station_reunion', scene: 'station', chapter: 3, speaker: 'xiaoyang', expression: 'surprised', text: '小涛！我真的下来啦。你别跑那么快——等等，还是跑快一点吧！', next: 'station_hug' }),
  node({ id: 'station_hug', scene: 'station', chapter: 3, speaker: 'xiaotao', expression: 'love', text: '这次不说“还有几天”了。接下来的路，我们一起走。', next: 'station_follow' }),
  node({ id: 'station_follow', scene: 'station', chapter: 3, speaker: 'xiaoyang', expression: 'blush', text: '好呀。你去哪里，我就跟到哪里。第一站，去看海！', next: 'coast_start' }),

  node({ id: 'coast_start', scene: 'coast', chapter: 4, speaker: 'narrator', text: '海风把旅途吹得轻飘飘的。咖啡馆的热气、贝壳的纹路、08·04 的邮戳，都是想装进行李箱的回忆。', next: 'coast_goal' }),
  node({ id: 'coast_goal', scene: 'coast', chapter: 4, speaker: 'xiaoyang', expression: 'happy', text: '我们慢慢逛，收齐三份旅行记忆，再去木栈桥拍一张合照吧。' }),
  node({ id: 'coast_cafe', scene: 'coast', chapter: 4, speaker: 'xiaoyang', expression: 'normal', text: '两杯热饮，一杯少糖，一杯记得帮我吹凉。你怎么连这个都一直记得？', next: 'coast_cafe_answer' }),
  node({ id: 'coast_cafe_answer', scene: 'coast', chapter: 4, speaker: 'xiaotao', expression: 'happy', text: '因为关于你的小事，在我这里都不是小事。' }),
  node({ id: 'coast_shell', scene: 'coast', chapter: 4, speaker: 'xiaotao', expression: 'normal', text: '这枚贝壳像一片很小的海。把它送给你，听见海浪的时候就会想起今天。', next: 'coast_shell_answer' }),
  node({ id: 'coast_shell_answer', scene: 'coast', chapter: 4, speaker: 'xiaoyang', expression: 'love', text: '那我要把它放在最显眼的地方。你送的不是贝壳，是一整片橘子海。' }),
  node({ id: 'coast_mail', scene: 'coast', chapter: 4, speaker: 'narrator', text: '明信片盖上 08·04 的邮戳：“今天一起看了海。下一次，也想和同一个人来。”', next: 'coast_mail_answer' }),
  node({ id: 'coast_mail_answer', scene: 'coast', chapter: 4, speaker: 'xiaoyang', expression: 'blush', text: '这句话我先收藏了。下一次旅行，可不许临时换人。' }),
  node({ id: 'coast_photo_intro', scene: 'coast', chapter: 4, speaker: 'narrator', text: '木栈桥尽头，海面变成温柔的橘色。取景框会随海风轻轻漂移，在两人笑得最亮的瞬间按下快门。', next: 'coast_camera' }),
  node({ id: 'coast_camera', scene: 'coast', chapter: 4, speaker: 'narrator', text: '旅行拍立得抓拍', minigame: 'camera', next: 'coast_photo_done' }),
  node({ id: 'coast_photo_done', scene: 'coast', chapter: 4, speaker: 'xiaoyang', expression: 'happy', text: '咔嚓！这张要放进相册最中间。天黑了以后，我们还有最后一个地方要去，对吧？', next: 'starlight_start' }),

  node({ id: 'starlight_start', scene: 'starlight', chapter: 5, speaker: 'narrator', text: '山顶的串灯一盏盏亮起。校园、车票和海风，都像被收进了今晚的星河。', next: 'starlight_goal' }),
  node({ id: 'starlight_goal', scene: 'starlight', chapter: 5, speaker: 'xiaotao', expression: 'normal', text: '听说接住五颗流星，就能把一个重要的愿望留在 8 月 4 日。小杨，和我一起许个愿吧。' }),
  node({ id: 'starlight_wish', scene: 'starlight', chapter: 5, speaker: 'narrator', text: '接住五颗许愿流星', minigame: 'stars', next: 'starlight_confession' }),
  node({ id: 'starlight_confession', scene: 'starlight', chapter: 5, speaker: 'xiaotao', expression: 'love', text: '小杨，从校园到远方，我喜欢的从来不是某一段风景，而是每一段风景里都有你。', next: 'starlight_letter' }),
  node({ id: 'starlight_letter', scene: 'starlight', chapter: 5, speaker: 'xiaotao', expression: 'blush', text: '以后的 8 月 4 日，也想和你一起过。幸好一直是你，也希望一直是你。', dynamicNext: ['ending_true', 'ending_sweet', 'ending_hidden'] }),

  node({ id: 'ending_true', scene: 'starlight', chapter: 5, speaker: 'narrator', text: '从校园到远方，幸好一直是你', ending: 'true' }),
  node({ id: 'ending_sweet', scene: 'starlight', chapter: 5, speaker: 'narrator', text: '下一站，继续牵手出发', ending: 'sweet' }),
  node({ id: 'ending_hidden', scene: 'starlight', chapter: 5, speaker: 'narrator', text: '8 月 4 日的秘密彩蛋番外', ending: 'hidden' }),
];

export const STORY_BY_ID = Object.fromEntries(STORY_NODES.map((storyNode) => [storyNode.id, storyNode])) as Record<string, StoryNode>;

export const ENDINGS = {
  true: {
    title: '从校园到远方，幸好一直是你',
    badge: 'TRUE END · 星河为证',
    letter: '小杨：\n谢谢你把校园里的那瓶汽水、两座城市之间的等待、海边的那张照片，都变成了我们共同的回忆。\n我喜欢的从来不只是风景，而是回头时，你恰好都在。\n以后的每一个 8 月 4 日，也想牵着你一起过。',
  },
  sweet: {
    title: '下一站，继续牵手出发',
    badge: 'SWEET END · 来日可期',
    letter: '小杨：\n今天不是故事的结尾，而是下一站的起点。\n还想和你去更多地方，吃更多顿饭，听更多次同一首歌。\n每一个平凡日子，都因为身边是你而值得纪念。',
  },
  hidden: {
    title: '8 月 4 日的秘密彩蛋番外',
    badge: 'HIDDEN END · 全部回忆收集',
    letter: '小杨：\n汽水、橘猫、贝壳、明信片，还有你没发现时我偷看你的每一眼，我都记得。\n原来最浪漫的隐藏结局，不是烟花，而是所有小事都有人认真收藏。\n以后也请继续和我一起，把普通的日子过成独家番外。',
  },
} as const;
