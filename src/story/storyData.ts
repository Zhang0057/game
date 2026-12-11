import type { SceneId } from '../scenes/definitions';

export type Speaker = 'xiaotao' | 'xiaoyang' | 'narrator';
export type Expression = 'normal' | 'happy' | 'blush' | 'surprised' | 'love' | 'miss';
type ChapterId = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export interface StoryChoice { text: string; next: string; affection: number }
export interface StoryNode {
  id: string;
  scene: SceneId;
  chapter: ChapterId;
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
const line = (scene: SceneId, chapter: ChapterId, id: string, speaker: Speaker, text: string, next?: string, expression?: Expression): StoryNode => node({ id, scene, chapter, speaker, text, next, ...(expression ? { expression } : {}) });

// 所有可改写的对白集中在这里。每个探索点的入口也在 validate 与真实通关测试中逐一检查。
export const STORY_NODES: StoryNode[] = [
  line('campus', 1, 'campus_start', 'narrator', '毕业的盛夏，操场边的树叶被晒得发亮。黑板报上写着：毕业快乐，08·04。', 'campus_evening'),
  line('campus', 1, 'campus_evening', 'narrator', '最后一次穿校服的午后，小涛握着一瓶冰汽水，在林荫道旁等到了小杨。', 'campus_meet'),
  line('campus', 1, 'campus_meet', 'xiaotao', '小杨，这里不晒。要一起坐一会儿吗？这瓶汽水……是特意给你留的。', 'campus_reply', 'normal'),
  line('campus', 1, 'campus_reply', 'xiaoyang', '特意给我留的呀？那你在贩卖机前站那么久，是在练习怎么开口吗？', 'campus_college', 'blush'),
  line('campus', 1, 'campus_college', 'xiaotao', '是在想，去了不同的大学以后，还能不能经常见到你。', 'campus_dream', 'normal'),
  line('campus', 1, 'campus_dream', 'xiaoyang', '能呀。北京的红墙、天津的摩天轮、青岛的海、西安的城墙，我们都可以去看。', 'campus_soda', 'happy'),
  line('campus', 1, 'campus_soda', 'xiaotao', '那先把今天过完。汽水给你，我还有个藏了很久的问题。', 'campus_choice', 'blush'),
  node({ id: 'campus_choice', scene: 'campus', chapter: 1, speaker: 'xiaotao', expression: 'blush', text: '毕业以后，我还能陪你走很远吗？', choices: [
    { text: '“我想把以后的风景，都慢慢讲给你听。”', next: 'campus_brave', affection: 5 },
    { text: '“先……先拉个勾，不许突然忘了我。”', next: 'campus_shy', affection: 1 },
  ] }),
  line('campus', 1, 'campus_brave', 'xiaoyang', '当然能。你讲得慢一点也没关系，我会认真听，还会帮你记住。', 'campus_song', 'love'),
  line('campus', 1, 'campus_shy', 'xiaoyang', '拉勾就算数啦。以后想我了就直说，不用躲在一瓶汽水后面。', 'campus_song', 'happy'),
  line('campus', 1, 'campus_song', 'narrator', '小涛分出一半耳机。左边是轻快的前奏，右边是藏不住的心跳。', 'campus_headphones'),
  node({ id: 'campus_headphones', scene: 'campus', chapter: 1, speaker: 'narrator', text: '分享同一副耳机 · 节拍同频', minigame: 'headphones', next: 'campus_headphones_done' }),
  line('campus', 1, 'campus_headphones_done', 'xiaoyang', '这首歌我记住了。以后在不同的地方听见，也会想起今天吹过操场的风。', 'campus_promise', 'happy'),
  line('campus', 1, 'campus_promise', 'xiaotao', '大学要一起去好多地方。第一站就去北京，好不好？', 'campus_answer', 'love'),
  line('campus', 1, 'campus_answer', 'xiaoyang', '好呀。不是随口说说的那种，是要真的一起收拾行李。', 'campus_depart', 'happy'),
  line('campus', 1, 'campus_depart', 'narrator', '拍立得《盛夏毕业季》收好了。我们的远方，从一张去北京的票开始。', 'beijing_start'),

  line('beijing', 2, 'beijing_start', 'narrator', '大学的第一次并肩远行，来到了北京。红墙把夕阳染得温暖，胡同里飘着糖香。', 'beijing_follow'),
  line('beijing', 2, 'beijing_follow', 'xiaoyang', '从现在开始，我跟着你走。走累了我可会轻轻拉你的衣角。', 'beijing_goal', 'happy'),
  line('beijing', 2, 'beijing_goal', 'xiaotao', '先尝糖葫芦，再去老树下看鸽子，最后到红墙前留下我们的第一张旅行合照。'),
  line('beijing', 2, 'beijing_snack_1', 'xiaoyang', '一人一串太不公平了，你这颗看起来比较甜。来，分我一半。', 'beijing_snack_2', 'happy'),
  line('beijing', 2, 'beijing_snack_2', 'xiaotao', '明明每颗都差不多。不过你说甜，那这一颗就一定最甜。'),
  line('beijing', 2, 'beijing_tree_1', 'narrator', '老树落下斑驳的影子，一群鸽子从青砖路上扑啦啦飞起。', 'beijing_tree_2'),
  line('beijing', 2, 'beijing_tree_2', 'xiaoyang', '以前总觉得旅行要去很远。原来和你一起慢慢走，就已经很有旅行的感觉了。', undefined, 'normal'),
  line('beijing', 2, 'beijing_wall_1', 'narrator', '红墙被落日照得温柔，两个人的影子在墙角悄悄靠近。', 'beijing_wall_2'),
  line('beijing', 2, 'beijing_wall_2', 'xiaoyang', '这张照片如果只有风景，好像少了点什么。小涛，你站近一点嘛。', 'beijing_wall_choice', 'blush'),
  node({ id: 'beijing_wall_choice', scene: 'beijing', chapter: 2, speaker: 'xiaotao', expression: 'blush', text: '红墙下，你想怎么留住这一刻？', choices: [
    { text: '轻轻牵住她的手：“这样就不怕走散了。”', next: 'beijing_wall_hand', affection: 5 },
    { text: '把最后一颗糖葫芦递给她：“先补充体力。”', next: 'beijing_wall_sweet', affection: 1 },
  ] }),
  line('beijing', 2, 'beijing_wall_hand', 'xiaoyang', '那就不许突然松开。胡同弯弯绕绕，你要负责把我带回身边。', 'beijing_wall_photo', 'love'),
  line('beijing', 2, 'beijing_wall_sweet', 'xiaoyang', '你就记得吃呀？……不过最甜这颗留给我，勉强算你很会照顾人。', 'beijing_wall_photo', 'happy'),
  line('beijing', 2, 'beijing_wall_photo', 'narrator', '快门按下，红墙、晚风和两个人没藏好的笑，都留在《北京的红墙与晚风》里。', 'beijing_wall_promise'),
  line('beijing', 2, 'beijing_wall_promise', 'xiaotao', '下一站天津。听说那里的夜色，会把摩天轮装进河里面。', 'beijing_depart', 'happy'),
  line('beijing', 2, 'beijing_depart', 'xiaoyang', '那就出发。你负责看路，我负责把今天的快乐一直带到下一站。', 'tianjin_start', 'happy'),

  line('tianjin', 3, 'tianjin_start', 'narrator', '海河把晚霞揉碎在水里，远处的天津之眼一圈圈亮起暖光。', 'tianjin_river'),
  line('tianjin', 3, 'tianjin_river', 'xiaotao', '北京是温暖的红墙，天津像一首慢慢唱的歌。我们先去吃点热的吧。', 'tianjin_goal', 'normal'),
  line('tianjin', 3, 'tianjin_goal', 'xiaoyang', '双蛋煎饼果子、洋楼街角的小曲，再到河边看摩天轮，一个都不能少。', undefined, 'happy'),
  line('tianjin', 3, 'tianjin_food_1', 'xiaoyang', '双蛋、少辣，香菜葱花你决定。……等等，你怎么把我的那份也记住了？', 'tianjin_food_2', 'surprised'),
  line('tianjin', 3, 'tianjin_food_2', 'xiaotao', '因为你每次都会挑出来给我。热乎乎的，先吹一吹，别急着咬。'),
  line('tianjin', 3, 'tianjin_music_1', 'narrator', '小洋楼的窗亮着灯，街角的小曲慢慢飘过来，两个人没有说话，却都停下了脚步。', 'tianjin_music_2'),
  line('tianjin', 3, 'tianjin_music_2', 'xiaoyang', '这样的晚上很适合记住。不是轰轰烈烈，是回头的时候，你刚好在我旁边。', undefined, 'normal'),
  line('tianjin', 3, 'tianjin_wheel_1', 'narrator', '天津之眼的灯映在海河里，像一枚慢慢转动的、发光的愿望。', 'tianjin_wheel_2'),
  line('tianjin', 3, 'tianjin_wheel_2', 'xiaoyang', '听说在最高点许愿很容易实现。我们也留一个只放在天津夜色里的心愿吧。', 'tianjin_wheel_choice', 'love'),
  node({ id: 'tianjin_wheel_choice', scene: 'tianjin', chapter: 3, speaker: 'xiaotao', expression: 'normal', text: '你会把什么心愿留在这片夜色里？', choices: [
    { text: '“希望我们能分享快乐，也能接住彼此的辛苦。”', next: 'tianjin_wheel_high', affection: 5 },
    { text: '“希望下一次买煎饼，老板记得别放太辣。”', next: 'tianjin_wheel_low', affection: 1 },
  ] }),
  line('tianjin', 3, 'tianjin_wheel_high', 'xiaoyang', '那说好了。你不用总装得很厉害，累了也可以放心告诉我。', 'tianjin_wheel_photo', 'love'),
  line('tianjin', 3, 'tianjin_wheel_low', 'xiaoyang', '这个愿望也很实际！但你要顺便许一个，以后还陪我来看夜景。', 'tianjin_wheel_photo', 'happy'),
  line('tianjin', 3, 'tianjin_wheel_photo', 'narrator', '《海河与天津之眼》多了一张照片：河水摇晃着灯影，两个人并肩许着愿。', 'tianjin_wheel_promise'),
  line('tianjin', 3, 'tianjin_wheel_promise', 'xiaotao', '听说青岛的风有海的味道。下一站，我们去看橘子海。', 'tianjin_depart', 'happy'),
  line('tianjin', 3, 'tianjin_depart', 'xiaoyang', '要把海边的明信片寄给未来的我们，提醒以后的我们别忘了今天。', 'qingdao_start', 'normal'),

  line('qingdao', 4, 'qingdao_start', 'narrator', '红瓦屋顶后面是明亮的海，栈桥一直伸向远方，咖啡香和海风在街角相遇。', 'qingdao_street'),
  line('qingdao', 4, 'qingdao_street', 'xiaotao', '这次不用赶。我们把咖啡、贝壳和明信片都收好，再慢慢走到栈桥尽头。', 'qingdao_goal', 'normal'),
  line('qingdao', 4, 'qingdao_goal', 'xiaoyang', '等三份回忆收齐，海也会变成橘子色。那时候拍照，一定很好看。', undefined, 'happy'),
  line('qingdao', 4, 'qingdao_cafe_start', 'xiaoyang', '今天想喝一杯被你记住口味的。小涛，你来帮我选吧。', 'qingdao_cafe_choice', 'normal'),
  node({ id: 'qingdao_cafe_choice', scene: 'qingdao', chapter: 4, speaker: 'xiaotao', expression: 'normal', text: '海风有点凉，给小杨点哪一杯？', choices: [
    { text: '热拿铁，少糖，先替她吹凉一点', next: 'qingdao_cafe_sweet', affection: 5 },
    { text: '和自己一样的冰美式，挑战新口味', next: 'qingdao_cafe_warm', affection: 1 },
  ] }),
  line('qingdao', 4, 'qingdao_cafe_sweet', 'xiaoyang', '就是我想喝的那杯。你不是会猜心思，是一直有把我放在心上。', 'qingdao_cafe_end', 'love'),
  line('qingdao', 4, 'qingdao_cafe_warm', 'xiaoyang', '好苦！……但和你一起尝新口味也不错。下一口换你的热可可。', 'qingdao_cafe_end', 'surprised'),
  line('qingdao', 4, 'qingdao_cafe_end', 'narrator', '杯子里的热气慢慢上升，窗外有云经过。平凡的下午茶也有了纪念意义。'),
  line('qingdao', 4, 'qingdao_shell_1', 'xiaotao', '这枚贝壳的纹路像很小的海。送给你，想我的时候就把今天拿出来看看。', 'qingdao_shell_2', 'normal'),
  line('qingdao', 4, 'qingdao_shell_2', 'xiaoyang', '那我把它放在最显眼的地方。这样忙碌的日子里，也能想到这片海。', undefined, 'love'),
  line('qingdao', 4, 'qingdao_mail_1', 'narrator', '明信片盖上 08·04 的邮戳：“未来的我们，也要记得一起吹过青岛的风。”', 'qingdao_mail_2'),
  line('qingdao', 4, 'qingdao_mail_2', 'xiaoyang', '收信人写我们两个人。寄到哪里不重要，重要的是以后还一起拆。', undefined, 'blush'),
  line('qingdao', 4, 'qingdao_photo_intro_1', 'narrator', '栈桥尽头，海面慢慢变成橘子色。两个人靠在一起，海鸥刚好飞过。', 'qingdao_photo_intro_2'),
  line('qingdao', 4, 'qingdao_photo_intro_2', 'xiaoyang', '别只拍海啦。把小涛举相机的样子，也一起装进我们的旅行里。', 'qingdao_camera', 'happy'),
  node({ id: 'qingdao_camera', scene: 'qingdao', chapter: 4, speaker: 'narrator', text: '咔嚓！橘子海拍立得抓拍', minigame: 'camera', next: 'qingdao_photo_done_1' }),
  line('qingdao', 4, 'qingdao_photo_done_1', 'xiaoyang', '这张笑得像两个小孩子。要放进相册最显眼的那一页。', 'qingdao_photo_done_2', 'happy'),
  line('qingdao', 4, 'qingdao_photo_done_2', 'xiaotao', '下一站西安。大学快走到尾声了，我还有些很重要的话想和你慢慢聊。', 'xian_start', 'normal'),

  line('xian', 5, 'xian_start', 'narrator', '长安的夜色落在古城墙上。灯笼一盏盏亮起，夜市热气把晚风变得香甜。', 'xian_lanterns'),
  line('xian', 5, 'xian_lanterns', 'xiaoyang', '从北京到西安，原来我们已经一起走了这么远。', 'xian_goal', 'normal'),
  line('xian', 5, 'xian_goal', 'xiaotao', '先吃点东西，再走过灯笼长廊。今晚想在城墙上，认真聊聊毕业以后。'),
  line('xian', 5, 'xian_food_1', 'xiaoyang', '肉夹馍一人一半，桂花糕也一人一半。这样每种味道都能尝到。', 'xian_food_2', 'happy'),
  line('xian', 5, 'xian_food_2', 'xiaotao', '最后一口桂花糕给你。以后忙起来，也要记得像今天这样好好吃饭。'),
  line('xian', 5, 'xian_lantern_1', 'narrator', '灯笼轻轻摇晃。两个人说起北京那颗糖葫芦，也说起青岛那杯苦咖啡。', 'xian_lantern_2'),
  line('xian', 5, 'xian_lantern_2', 'xiaoyang', '原来记住一座城市，不是因为景点有多少，而是因为那里有我们说过的话。', undefined, 'normal'),
  line('xian', 5, 'xian_wall_1', 'narrator', '站在古城墙上，远处万家灯火依次亮起。大学的旅行快要写下句号了。', 'xian_wall_2'),
  line('xian', 5, 'xian_wall_2', 'xiaoyang', '毕业后可能会有不同的方向，也会很忙。想到这个，我有一点紧张。', 'xian_wall_choice', 'miss'),
  node({ id: 'xian_wall_choice', scene: 'xian', chapter: 5, speaker: 'xiaotao', expression: 'normal', text: '面对各自努力的日子，你最想和小杨约定什么？', choices: [
    { text: '“一起变更好，也永远可以做彼此休息的地方。”', next: 'xian_wall_high', affection: 5 },
    { text: '“先努力不熬夜，谁加班晚谁就发个表情。”', next: 'xian_wall_low', affection: 1 },
  ] }),
  line('xian', 5, 'xian_wall_high', 'xiaoyang', '好。不是谁拖着谁往前走，是我们都有自己的光，也照亮对方。', 'xian_wall_photo', 'love'),
  line('xian', 5, 'xian_wall_low', 'xiaoyang', '一言为定。不过难过的时候不能只发表情，要真的告诉我。', 'xian_wall_photo', 'happy'),
  line('xian', 5, 'xian_wall_photo', 'narrator', '《长安的万家灯火》留住的不只是夜景，还有两个年轻人认真约定未来的样子。', 'xian_wall_promise'),
  line('xian', 5, 'xian_wall_promise', 'xiaotao', '各自奋斗的日子要来了。等我拿着花去见你，就在 8 月 4 日。', 'xian_depart', 'normal'),
  line('xian', 5, 'xian_depart', 'xiaoyang', '我会带着这段时间的成长去见你。我们都不用着急，一步一步来。', 'station_start', 'normal'),

  line('station', 6, 'station_start', 'narrator', '毕业后，两座城市的灯常常亮到很晚。忙碌不同，牵挂却始终相同。', 'station_work_1'),
  line('station', 6, 'station_work_1', 'xiaotao', '今天也忙到很晚吗？别硬撑，先喝口水。看到你消息，我就又有精神了。', 'station_reply_1', 'miss'),
  line('station', 6, 'station_reply_1', 'xiaoyang', '刚把今天的事情做完。你也辛苦啦。我们都在悄悄变优秀呀。', 'station_work_2', 'normal'),
  line('station', 6, 'station_work_2', 'xiaotao', '还有三天。票我一直放在最显眼的地方，花也已经选好了。', 'station_reply_2', 'happy'),
  line('station', 6, 'station_reply_2', 'xiaoyang', '那我负责带着满满的想念来。8 月 4 日，你只要在站台等我就好。', 'station_calendar', 'love'),
  line('station', 6, 'station_calendar', 'narrator', '8 月 1 日、2 日、3 日……日历终于停在 8 月 4 日。0804 次列车，即将到站。', 'station_wait'),
  line('station', 6, 'station_wait', 'xiaotao', '花束没有蔫，我也没有迟到。去班次牌旁等一等吧，这一次真的快见到了。', undefined, 'miss'),
  line('station', 6, 'station_train_1', 'narrator', '晚霞掠过车窗，0804 次列车缓缓进站。熟悉的身影拖着行李跑下车。', 'station_train_2'),
  line('station', 6, 'station_train_2', 'xiaoyang', '小涛！我看到你了！别站在那里发呆呀——', 'station_reunion', 'surprised'),
  line('station', 6, 'station_reunion', 'xiaotao', '这次不说“还有几天”了。小杨，欢迎来到我身边。', 'station_hug', 'love'),
  line('station', 6, 'station_hug', 'xiaoyang', '我很好，就是比想象中更想你。你先别说话，让我好好抱一会儿。', 'station_gift', 'blush'),
  line('station', 6, 'station_gift', 'narrator', '花束终于送到小杨手里。那些各自撑住的夜晚，都在这个拥抱里有了答案。', 'station_choice'),
  node({ id: 'station_choice', scene: 'station', chapter: 6, speaker: 'xiaotao', expression: 'blush', text: '久别重逢，你最想先对小杨说哪一句？', choices: [
    { text: '“你一直是我的底气，以后也一起加油。”', next: 'station_high', affection: 5 },
    { text: '“行李给我，先带你去吃顿好的。”', next: 'station_low', affection: 1 },
  ] }),
  line('station', 6, 'station_high', 'xiaoyang', '你也是我的底气。我不怕日子难一点，只怕开心和难过都没人分享。', 'station_promise', 'love'),
  line('station', 6, 'station_low', 'xiaoyang', '果然最懂我！不过吃完也要记得抱抱我，这个可不能省略。', 'station_promise', 'happy'),
  line('station', 6, 'station_promise', 'xiaotao', '今晚带你去山顶看星星。把这一路的愿望，再认真许一次。', 'station_promise_2', 'normal'),
  line('station', 6, 'station_promise_2', 'xiaoyang', '走吧。毕业不是分开，是学会带着彼此的鼓励继续向前。', 'starlight_start', 'happy'),

  line('starlight', 7, 'starlight_start', 'narrator', '山顶的串灯一盏盏亮起。校园、四座城市和站台，都像被收进了今晚的星河。', 'starlight_goal'),
  line('starlight', 7, 'starlight_goal', 'xiaotao', '去露台中央吧。听说接住六颗流星，就能把一路走过的回忆重新看一遍。', undefined, 'normal'),
  line('starlight', 7, 'starlight_wish_intro', 'xiaoyang', '每一颗都有一段我们的故事吗？那我一定要认真接住。', 'starlight_wish', 'love'),
  node({ id: 'starlight_wish', scene: 'starlight', chapter: 7, speaker: 'narrator', text: '接住 8 月 4 日的六颗许愿流星', minigame: 'stars', next: 'starlight_confession_1' }),
  line('starlight', 7, 'starlight_confession_1', 'xiaotao', '小杨，从盛夏校园到今天，我喜欢的不是某一座城市，而是每段风景里都有你。', 'starlight_confession_2', 'love'),
  line('starlight', 7, 'starlight_confession_2', 'xiaotao', '以后我们可能还是会忙、会累，会有各自要努力的事情。但你永远不用一个人扛。', 'starlight_letter_1', 'normal'),
  line('starlight', 7, 'starlight_letter_1', 'xiaotao', '我想和你一起变成更好的人，也想在你累的时候，给你一个不用逞强的地方。', 'starlight_letter_2', 'blush'),
  line('starlight', 7, 'starlight_letter_2', 'xiaotao', '8 月 4 日快乐。幸好一直是你，也希望往后的每一天，我们都能互相鼓励。', 'starlight_choice', 'love'),
  node({ id: 'starlight_choice', scene: 'starlight', chapter: 7, speaker: 'xiaoyang', expression: 'blush', text: '小杨望着烟花，轻声说出自己的回应。', choices: [
    { text: '“那说好了，一起努力，也一直在一起。”', next: 'starlight_high', affection: 5 },
    { text: '“以后每个纪念日，你都要陪在我身边。”', next: 'starlight_low', affection: 1 },
  ] }),
  line('starlight', 7, 'starlight_high', 'xiaoyang', '不是因为你替我挡住了所有风雨，而是因为每次回头，你都愿意听我说。', 'starlight_future', 'love'),
  line('starlight', 7, 'starlight_low', 'xiaoyang', '不只是纪念日哦。普通的日子也要一起吃饭、散步，分享那些很小的事。', 'starlight_future', 'happy'),
  line('starlight', 7, 'starlight_future', 'narrator', '两个人并肩望着夜空，手里捧着同一颗像素爱心。未来很远，但此刻很确定。', 'starlight_last'),
  node({ id: 'starlight_last', scene: 'starlight', chapter: 7, speaker: 'xiaoyang', expression: 'love', text: '小涛，接下来的路也请多指教。我们一起，把普通的日子过成喜欢的样子。', dynamicNext: ['ending_true', 'ending_sweet', 'ending_hidden'] }),

  node({ id: 'ending_true', scene: 'starlight', chapter: 7, speaker: 'narrator', text: '从校园到远方，幸好一直是你', ending: 'true' }),
  node({ id: 'ending_sweet', scene: 'starlight', chapter: 7, speaker: 'narrator', text: '下一站，继续牵手出发', ending: 'sweet' }),
  node({ id: 'ending_hidden', scene: 'starlight', chapter: 7, speaker: 'narrator', text: '8 月 4 日的秘密彩蛋番外', ending: 'hidden' }),
];


export const STORY_BY_ID = Object.fromEntries(STORY_NODES.map((storyNode) => [storyNode.id, storyNode])) as Record<string, StoryNode>;
export const ENDINGS = {
  true: {
    title: '从校园到远方，幸好一直是你', badge: 'TRUE END · 星河为证',
    letter: '小杨：\n谢谢你把盛夏、四城和站台，都变成了我们的回忆。\n往后的日子，一起努力，也一起休息。\n每一个 8 月 4 日，都想和你认真庆祝。',
  },
  sweet: {
    title: '下一站，继续牵手出发', badge: 'SWEET END · 来日可期',
    letter: '小杨：\n今天不是故事的结尾，而是下一站的起点。\n想和你去更多地方，也想过好每个普通日子。\n累了就回头，我会一直在你身边。',
  },
  hidden: {
    title: '8 月 4 日的秘密彩蛋番外', badge: 'HIDDEN END · 全部回忆收集',
    letter: '小杨：\n汽水、橘猫、糖葫芦和每一张车票，我都记得。\n最浪漫的隐藏结局，是小事也有人认真收藏。\n以后也请一起，把平凡日子过成独家番外。',
  },
} as const;
