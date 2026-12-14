// Everyone you can meet: Port Haven's shopkeepers and officials, the
// survivors who might move to your island, and a few people out on the other
// islands. Each has a look (colours for the shared character rig), a job, a
// personality with their own lines, things they love as gifts and what they
// can tell you about the archipelago.
import { addStrings } from '../ui/i18n.js';

// role: the job a settler can do on your island (see game/settlement.js)
export const ROLES = ['farmer', 'rancher', 'fisher', 'woodcutter', 'miner', 'builder', 'cook', 'medic', 'guard', 'scholar'];

const look = (shirt, vest, pants, hair, skin, hatStyle, hat) => ({ shirt, shirtD: shade(shirt), shirtL: shade(shirt, 1.15), vest, vestD: shade(vest), pants, pantsD: shade(pants), hair, hairL: shade(hair, 1.2), skin, skinD: shade(skin), hatStyle, hat: hat || 0xd8b77a, hatD: shade(hat || 0xd8b77a) });
function shade(c, k = 0.82) {
  const r = Math.min(255, ((c >> 16) & 255) * k), g = Math.min(255, ((c >> 8) & 255) * k), b = Math.min(255, (c & 255) * k);
  return (r << 16) | (g << 8) | b;
}

export const PEOPLE = {
  // ---------------- Port Haven ----------------
  odile: { lot: 'harbour', job: 'harbourmaster', shop: 'harbour', look: look(0x2a4a6a, 0x1a2a3a, 0x2a2a30, 0xd8d8d0, 0xc8946a, 'cap', 0x1a2a3a), likes: ['smoked_fish', 'rope', 'pearl'], rumour: 'swamp' },
  mara: { lot: 'store', job: 'merchant', shop: 'store', look: look(0xd8402a, 0xf0c860, 0x5a4a3a, 0x3a2010, 0xf0c09a, 'bun'), likes: ['gold', 'amber', 'berry_jam'], rumour: 'desert' },
  tomas: { lot: 'market', job: 'farmer', shop: 'market', look: look(0x6a9a3a, 0xc8a060, 0x4a5a6a, 0x5a4030, 0xb07a4a, 'hat', 0xe8d090), likes: ['pumpkin', 'golden_seed', 'compost'], rumour: 'jungle' },
  lena: { lot: 'inn', job: 'cook', shop: 'inn', look: look(0xfaf6ee, 0xe8402a, 0x3a3a40, 0xc8702a, 0xf4cfa8, 'bun'), likes: ['fire_pepper', 'cocoa', 'seafood_platter'], rumour: 'volcanic' },
  ines: { lot: 'clinic', job: 'doctor', shop: 'clinic', look: look(0xf4f8fa, 0x6ab0c8, 0x5a6a7a, 0x1a1a1a, 0xd8a07a, 'none'), likes: ['herb', 'moonflower', 'antidote'], rumour: 'frozen' },
  rafi: { lot: 'workshop', job: 'mechanic', shop: 'workshop', look: look(0x4a6a8a, 0x3a3a40, 0x3a3a40, 0x1a1208, 0x9a6a4a, 'cap', 0xe8a020), likes: ['gears', 'scrap', 'copper'], rumour: 'volcanic' },
  okafor: { lot: 'institute', job: 'scientist', shop: 'institute', look: look(0xe8e0d0, 0x8a6a4a, 0x4a4a50, 0x1a1a1a, 0x6a4028, 'none'), likes: ['crystal', 'relic', 'ancient_coin'], rumour: 'ancient' },
  bruno: { lot: 'guild', job: 'builder', shop: 'guild', look: look(0xe8a020, 0x6a5a3a, 0x3a4a6a, 0x8a5a30, 0xe0a882, 'cap', 0xf0c040), likes: ['plank', 'brick', 'iron'], rumour: 'jungle' },
  sela: { lot: 'hall', job: 'mayor', shop: null, look: look(0x6a3a8a, 0xf0e8d8, 0x2a2a30, 0x2a1a10, 0x8a5a3a, 'none'), likes: ['pearl', 'gold', 'feast'], rumour: 'swamp' },
  // ---------------- survivors looking for a new home (recruitable) ----------------
  juno: { recruit: 'farmer', spot: [-8, 34], look: look(0x8aba4a, 0xa07a4a, 0x5a4a3a, 0xe8c060, 0xf4cfa8, 'hat', 0xe8d090), likes: ['carrot', 'potato'], ask: { potato: 3 } },
  piet: { recruit: 'rancher', spot: [22, 12], look: look(0xb05a3a, 0x6a4a2a, 0x3a3a40, 0x6a4a2a, 0xe0a882, 'hat', 0x8a5a30), likes: ['hay', 'carrot'], ask: { hide: 2 } },
  kai: { recruit: 'fisher', spot: [6, 66], look: look(0x2f9bb8, 0xf0e8d8, 0x3a4a5a, 0x1a1a1a, 0x9a6a4a, 'cap', 0x2f6f9a), likes: ['raw_fish', 'smoked_fish'], ask: { raw_fish: 4 } },
  bram: { recruit: 'woodcutter', spot: [-34, 28], look: look(0xa0302a, 0x4a3a2a, 0x3a3a40, 0x8a5a2a, 0xe8b48a, 'none'), likes: ['wood', 'cooked_meat'], ask: { cooked_meat: 2 } },
  yara: { recruit: 'miner', spot: [34, -10], look: look(0x6a6a70, 0x8a6a3a, 0x4a4a50, 0x2a1a10, 0xb07a4a, 'cap', 0xf0c040), likes: ['iron', 'copper'], ask: { iron: 3 } },
  nico: { recruit: 'builder', spot: [20, -18], look: look(0xe8c020, 0x5a5a60, 0x3a4a6a, 0x3a2010, 0xf0c09a, 'cap', 0xe8a020), likes: ['plank', 'stone'], ask: { stone: 10 } },
  ama: { recruit: 'cook', spot: [9, 30], look: look(0xf08a5a, 0xfaf6ee, 0x5a3a2a, 0x1a1a1a, 0x7a4a2a, 'bun'), likes: ['banana', 'stew'], ask: { coconut: 3 } },
  sol: { recruit: 'medic', spot: [-20, 44], look: look(0xa8d8e8, 0xf4f8fa, 0x4a5a6a, 0xc8a060, 0xf4cfa8, 'none'), likes: ['herb', 'salve'], ask: { herb: 4 } },
  rex: { recruit: 'guard', spot: [-4, -20], look: look(0x5a6a3a, 0x8a7a5a, 0x3a3a30, 0x2a2a2a, 0xc8946a, 'none'), likes: ['cooked_meat', 'spear'], ask: { hide: 3 } },
  elif: { recruit: 'scholar', spot: [-22, 0], look: look(0x5a4a8a, 0xd8c8a8, 0x3a3a40, 0x4a2a1a, 0xe8b48a, 'bun'), likes: ['ancient_coin', 'feather'], ask: { feather: 2, ancient_coin: 1 } },
  // ---------------- out on the islands ----------------
  rhea: { island: 'swamp', site: 'sw_village', job: 'hermit', look: look(0x6a7a3a, 0x8a6a3a, 0x4a4a30, 0xd8d8d0, 0xa07050, 'hat', 0x8a7a4a), likes: ['salt', 'medicine'] },
  wen: { island: 'jungle', site: 'jg_camp', job: 'lostFisher', quest: true, look: look(0x2f6f9a, 0xf0e8d8, 0x3a4a5a, 0x3a2a1a, 0xd8a07a, 'cap', 0x2f6f9a), likes: ['cooked_fish'] },
};
// generic townsfolk walking the streets (random looks)
export const TOWNSFOLK = 6;

addStrings({
  // names & jobs
  n_odile: ['Captain Odile', '奥黛尔船长'], n_mara: ['Mara', '玛拉'], n_tomas: ['Tomás', '托马斯'], n_lena: ['Lena', '莉娜'], n_ines: ['Dr. Inés', '伊内丝医生'],
  n_rafi: ['Rafi', '拉菲'], n_okafor: ['Dr. Okafor', '奥卡福博士'], n_bruno: ['Bruno', '布鲁诺'], n_sela: ['Mayor Sela', '塞拉市长'],
  n_juno: ['Juno', '朱诺'], n_piet: ['Piet', '皮特'], n_kai: ['Kai', '凯'], n_bram: ['Bram', '布拉姆'], n_yara: ['Yara', '雅拉'], n_nico: ['Nico', '尼可'],
  n_ama: ['Ama', '阿玛'], n_sol: ['Sol', '索尔'], n_rex: ['Rex', '雷克斯'], n_elif: ['Elif', '埃莉芙'], n_rhea: ['Old Rhea', '瑞娅婆婆'], n_wen: ['Wen', '阿文'], n_townsfolk: ['Townsperson', '镇民'],
  j_harbourmaster: ['Harbourmaster', '港务长'], j_merchant: ['General store', '杂货店主'], j_farmer: ['Market farmer', '集市农夫'], j_cook: ['Cook, The Salty Gull', '海鸥餐馆厨师'],
  j_doctor: ['Town doctor', '镇医生'], j_mechanic: ['Mechanic', '机械师'], j_scientist: ['Scientist, Haven Institute', '港湾研究所科学家'], j_builder: ['Builders\' guild', '建筑工会'],
  j_mayor: ['Mayor of Port Haven', '港湾城市长'], j_hermit: ['Swamp hermit', '沼泽隐士'], j_lostFisher: ['Lost fisherman', '失踪的渔夫'], j_townsfolk: ['Resident', '居民'],
  r_farmer: ['Farmer', '农夫'], r_rancher: ['Rancher', '牧场主'], r_fisher: ['Fisher', '渔夫'], r_woodcutter: ['Woodcutter', '伐木工'], r_miner: ['Miner', '矿工'],
  r_builder: ['Builder', '建筑工'], r_cook: ['Cook', '厨师'], r_medic: ['Medic', '医护'], r_guard: ['Guard', '守卫'], r_scholar: ['Scholar', '学者'],
  // first meetings
  hi_odile: ['A castaway in a home-made boat? Ha! Welcome to Port Haven. I keep this harbour running — boats, charts, and work for anyone who can row.', '一个坐着自制船的漂流者？哈！欢迎来到港湾城。我管这个港口——船、海图，还有给会划船的人的活儿。'],
  hi_mara: ['Fresh face! Mara\'s General — if it\'s useful, I sell it, and if you found it, I\'ll buy it. Fair prices, mostly.', '新面孔！玛拉杂货铺——有用的我都卖，你找到的我都收。价格公道，大多数时候。'],
  hi_tomas: ['Ah, hello friend. Seeds, saplings, a goat or two. Everything grows if you are patient.', '啊，你好朋友。种子、树苗、一两只山羊。只要有耐心，什么都能长。'],
  hi_lena: ['You look starved! Sit, sit — The Salty Gull feeds everyone. Bring me good ingredients and I\'ll teach you a thing or two.', '你看起来饿坏了！坐，坐——海鸥餐馆谁都管饱。给我带好食材，我教你几手。'],
  hi_ines: ['You\'ve been living rough, I can tell. Come to me if you\'re hurt, poisoned or feverish. And please, eat something green.', '看得出你一直过得很艰苦。受伤、中毒或发烧就来找我。还有，拜托吃点绿色的东西。'],
  hi_rafi: ['Whoa, did you build that raft yourself? Respect. I fix engines, gears and anything that clanks. Bring scrap, get parts.', '哇，那木筏是你自己造的？佩服。我修引擎、齿轮和一切会咣当响的东西。拿废料来换零件。'],
  hi_okafor: ['Remarkable! You survived alone on the outer isles? I study the old civilisation out there. I would love to hear what you have seen.', '了不起！你独自在外岛活下来了？我研究那里的古文明，很想听听你的见闻。'],
  hi_bruno: ['Hands like those have built things. Good. The guild sells materials and plans — and if you ever want to build a real town, talk to me.', '这双手造过东西。很好。工会出售材料和图纸——如果你想建一座真正的小镇，来找我。'],
  hi_sela: ['Welcome to Port Haven. We are a small town, but we look after our own. Help us, and you will always have a home here.', '欢迎来到港湾城。我们是个小镇，但会照顾自己人。帮助我们，这里永远有你的家。'],
  hi_recruit: ['I lost everything in the storms. I\'m looking for somewhere to start over.', '我在风暴中失去了一切。我在找一个重新开始的地方。'],
  hi_rhea: ['Visitors in the mire? Hmph. Sit down before the crocodiles notice you.', '沼泽里来客人了？哼。在鳄鱼注意到你之前坐下吧。'],
  hi_wen: ['A boat! Oh, thank the tides! I\'ve been stuck here since my skiff broke on the reef.', '有船！哦，感谢潮汐！自从我的小艇在礁石上撞坏后，我就被困在这里了。'],
  hi_townsfolk: ['Lovely day in Haven, isn\'t it?', '港湾城天气真好，不是吗？'],
  // small talk (3 per person + recruits share a pool)
  ch_odile_0: ['The sea gives and the sea takes. Mostly takes.', '大海给予，大海索取。大多是索取。'], ch_odile_1: ['Storm season comes in autumn. Keep your hull patched.', '秋天是风暴季。把船体补好。'], ch_odile_2: ['A good captain checks the chart twice and the sky three times.', '好船长看两次海图，看三次天空。'],
  ch_mara_0: ['Stock changes every morning. Early birds get the good tools!', '货每天早上都换。早起的鸟儿有好工具！'], ch_mara_1: ['Gold from the desert isle sells very well, just saying.', '烈日岛的黄金很好卖，我只是说说。'], ch_mara_2: ['My grandmother ran this shop. Her grandmother too. Probably.', '这店是我祖母开的。她的祖母也是。大概吧。'],
  ch_tomas_0: ['Water your crops every day and they grow twice as fast.', '每天浇水，庄稼长得快一倍。'], ch_tomas_1: ['Rotate your fields: corn after beans, never corn after corn.', '轮作：豆后种玉米，别连种玉米。'], ch_tomas_2: ['Some seeds only sprout in their season. Patience.', '有些种子只在特定季节发芽。要耐心。'],
  ch_lena_0: ['Salt and smoke keep food for weeks. Raw fish lasts a day.', '盐和烟熏能让食物保存数周。生鱼只能放一天。'], ch_lena_1: ['A hot meal before a cold night is worth more than a coat.', '冷夜前一顿热饭比一件外套更值。'], ch_lena_2: ['Try new mixes in your pot — you might invent a recipe!', '在锅里试试新搭配——说不定能发明菜谱！'],
  ch_ines_0: ['Dirty wounds get infected. Bandage them quickly.', '伤口脏了会感染。尽快包扎。'], ch_ines_1: ['Swamp water and snake bites: always carry an antidote.', '沼泽水和蛇咬：随身带解毒剂。'], ch_ines_2: ['Sleep in a real bed. Your body notices.', '睡在真正的床上。身体会感觉到的。'],
  ch_rafi_0: ['Gears from scrap, scrap from wrecks. It\'s the circle of life.', '废料变齿轮，沉船出废料。这就是生命的循环。'], ch_rafi_1: ['With a mask and fins you can dive to the coral reefs.', '有了面罩和脚蹼，你就能潜到珊瑚礁。'], ch_rafi_2: ['A clipper with steel ribs could reach the volcano. Just saying.', '钢骨架的快帆船能到火山。只是说说。'],
  ch_okafor_0: ['The Meridian expedition vanished twenty years ago. Their journals must still be out there.', '子午线探险队二十年前失踪了。他们的日志一定还在某处。'], ch_okafor_1: ['Three keys — sun, moon and tide. The old texts are very clear about that.', '三把钥匙——太阳、月亮和潮汐。古籍写得很清楚。'], ch_okafor_2: ['Bring me samples and I can research better tools for you.', '给我带样本来，我可以为你研究更好的工具。'],
  ch_bruno_0: ['A house is good. A town is better. A town needs people.', '房子好。小镇更好。小镇需要人。'], ch_bruno_1: ['Planks from logs, bricks from clay. Everything starts with dirt.', '木板来自原木，砖来自黏土。一切都始于泥土。'], ch_bruno_2: ['Build a workshop and a farm before you build a statue of yourself.', '先建工坊和农场，再给自己立雕像。'],
  ch_sela_0: ['Port Haven needs trade with the outer islands. You could be our link.', '港湾城需要和外岛贸易。你可以成为我们的纽带。'], ch_sela_1: ['Many lost their homes in last year\'s storms. Some may want a fresh start.', '很多人在去年的风暴中失去了家园。有些人也许想重新开始。'], ch_sela_2: ['Help the town and the town helps you. That is how Haven works.', '帮助小镇，小镇也会帮你。港湾城就是这样运转的。'],
  ch_recruit_0: ['Do you really live out there alone?', '你真的一个人住在那边？'], ch_recruit_1: ['I\'m good with my hands. I just need a chance.', '我手很巧，只需要一个机会。'], ch_recruit_2: ['The apartments here are so crowded…', '这里的公寓太挤了……'],
  ch_rhea_0: ['The temple in the desert opens for whoever brings the sun at noon.', '沙漠的神庙只为正午带来太阳的人打开。'], ch_rhea_1: ['The frozen shrine only listens under the moon.', '冰冻神殿只在月光下聆听。'], ch_rhea_2: ['The tide key sleeps in the drowned shrine. Bring air.', '潮汐钥匙沉睡在淹没的神殿里。带上空气。'],
  ch_wen_0: ['Please, take me back to Port Haven!', '求你，带我回港湾城！'], ch_wen_1: ['There are panthers in this jungle at night.', '这片丛林晚上有豹子。'], ch_wen_2: ['I\'ve been eating mushrooms for a week.', '我吃了一个星期的蘑菇了。'],
  ch_townsfolk_0: ['The inn rents rooms if you need a bed.', '如果需要床，旅店可以租房间。'], ch_townsfolk_1: ['The harbourmaster always has work for sailors.', '港务长总有活儿给水手。'], ch_townsfolk_2: ['Dr. Okafor pays well for old coins.', '奥卡福博士收古钱币出价很高。'], ch_townsfolk_3: ['Shops close at ten. The Salty Gull never closes.', '商店十点关门。海鸥餐馆从不打烊。'],
  // rumours
  rum_swamp: ['There\'s a hermit on Mire Isle, south-west. Bring antidotes — the water is foul.', '西南方的泥沼岛上住着一个隐士。带上解毒剂——那里的水很脏。'],
  rum_desert: ['Prospectors say there\'s gold on Sunscorch Isle, south-east. And a temple nobody can open.', '淘金者说东南方的烈日岛有黄金，还有一座没人能打开的神庙。'],
  rum_jungle: ['Verdant Isle, west of your home, is full of cocoa and copper.', '你家西边的翠林岛到处是可可和铜矿。'],
  rum_volcanic: ['Emberpeak, far to the east, smokes day and night. Only a clipper can brave those waters.', '遥远东方的余烬峰日夜冒烟。只有快帆船能闯过那片海域。'],
  rum_frozen: ['Frostfang Isle lies far to the north. Bring a warm coat.', '霜牙岛在遥远的北方。带件暖和的外套。'],
  rum_ancient: ['The Isle of Echoes… the old civilisation\'s heart. Ships that go there need a strong hull.', '回声岛……古文明的中心。去那里的船需要坚固的船体。'],
  rumour_swamp: ['A hermit lives on a muddy isle to the south-west.', '西南方泥泞的小岛上住着一位隐士。'], rumour_desert: ['Gold and a sealed temple to the south-east.', '东南方有黄金和一座封闭的神庙。'],
  rumour_jungle: ['A jungle isle to the west.', '西边有座丛林岛。'], rumour_volcanic: ['A smoking mountain far to the east.', '遥远东方有座冒烟的山。'],
  rumour_frozen: ['A frozen isle far to the north.', '遥远北方有座冰岛。'], rumour_ancient: ['The heart of the old civilisation.', '古文明的中心。'],
});
