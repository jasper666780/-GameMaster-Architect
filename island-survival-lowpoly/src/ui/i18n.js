// Bilingual strings (中文 / English). The original game is Chinese, so Chinese
// is the default when the browser language is Chinese; English otherwise.
const S = {
  zh: {
    title: '荒岛求生', subtitle: '低多边形 3D 生存冒险',
    continue: '继续游戏', newGame: '新游戏', settings: '设置', howTo: '玩法说明', back: '返回',
    resume: '继续', save: '保存游戏', load: '读取存档', quit: '回到标题', confirm: '确定', cancel: '取消', ok: '好的',
    loading: '正在生成岛屿…', tapToStart: '点击开始', paused: '暂停',
    overwrite: '开始新游戏会覆盖现有存档，确定吗？', savedAt: '存档时间：{t}', noSave: '没有存档',
    day: '第 {n} 天', nightFalls: '夜幕降临……危险的动物出现了！', morning: '天亮了，第 {n} 天',
    hp: '生命', hunger: '饥饿', backpack: '背包', craft: '制作', map: '地图', menu: '菜单',
    // items
    wood: '木头', stone: '石头', iron: '铁', coconut: '椰子', raw_meat: '生肉', cooked_meat: '熟肉', carrot: '胡萝卜',
    axe: '斧头', shovel: '铲子', sword: '剑', campfire: '篝火', house: '房屋', houseUp: '升级房屋',
    d_wood: '可以生篝火，也能制作工具、武器和房屋。', d_stone: '海滩上能捡到，也能用铲子从石堆挖。', d_iron: '持续挖石堆有机会获得。',
    d_coconut: '恢复 0.5 饥饿和少量生命。', d_raw_meat: '生吃会损失 0.5 颗心！放进篝火立即烤熟。', d_cooked_meat: '恢复 1.5 饥饿。也能驯服和治疗狗。',
    d_carrot: '3 个可以驯服兔子。也能吃（恢复 0.5 饥饿）。', d_axe: '砍树、攻击动物。耐久 100。', d_shovel: '挖石堆，每次 2 个石头。耐久 100。', d_sword: '最强武器，攻击狼造成 1 颗心伤害。耐久 200。',
    d_campfire: '让危险动物害怕远离。每加 1 个木头燃烧 10 秒，最多 20 个。', d_house: '夜晚在屋里很安全，可以睡觉。最高 5 级。', d_houseUp: '每升 1 级，最大生命 +0.5 颗心。',
    // actions
    chop: '砍树', dig: '挖石头', pickUp: '捡起', addWood: '加木头', cook: '烤肉', sleep: '睡到天亮', upgrade: '升级房屋',
    tame: '驯服（3 个胡萝卜）', feedDog: '喂熟肉 ({n}/3)', healDog: '治疗（熟肉）', findCarrots: '寻找胡萝卜', stopSearch: '停止寻找',
    abandon: '放弃兔子', attack: '攻击', eat: '吃', equip: '装备', unequip: '卸下', drop: '丢弃', place: '放置', use: '使用',
    // messages
    needAxe: '需要斧头才能砍树', needShovel: '石堆必须用铲子挖', backpackFull: '背包满了！', tooDeep: '海水太深了，不能再往前走',
    notEnough: '材料不够', crafted: '制作了 {x}', broke: '{x} 坏掉了！可以重新制作', foundIron: '挖到了铁！', gotItem: '+{n} {x}',
    ate: '吃了{x}', rawHurts: '生肉让你肚子疼……', cooked: '烤好了 {n} 块熟肉', fireOut: '篝火熄灭了', fireFull: '篝火最多储存 20 个木头',
    fireLit: '篝火点燃了', houseBuilt: '房屋建好了！夜晚进屋就安全了', houseUpgraded: '房屋升到了 {n} 级！最大生命 {h} 颗心', houseMax: '房屋已经是最高级（5 级）',
    oneHouse: '岛上只能建一座房屋', cantPlace: '这里不能建造', placeHint: '选择位置后点击放置',
    rabbitTamed: '兔子被驯服了！', dogTamed: '狗被驯服了！它会一直跟着你', dogFed: '狗吃了熟肉（{n}/3）', alreadyRabbit: '一次只能驯服 1 只兔子',
    needCarrots: '需要 3 个胡萝卜', needCooked: '需要熟肉', dogHealed: '狗恢复了 1 颗心', dogFull: '狗的生命是满的', dogDied: '你的狗倒下了……', rabbitDied: '你的兔子死了……',
    abandonQ: '确定要放弃这只兔子吗？', abandoned: '兔子回到了野外', safeHouse: '在房屋里很安全', notNight: '只有晚上才能睡觉', slept: '睡了一个好觉，生命恢复了',
    saved: '游戏已保存', loaded: '存档已读取', autosaved: '自动保存', youDied: '你晕倒了……', respawn: '在海滩醒来', keepItems: '背包里的物品都还在。',
    rabbitFound: '兔子找到了胡萝卜！', rabbitNone: '附近 50 米内没有胡萝卜了', rabbitSearching: '兔子开始寻找胡萝卜', rabbitBack: '兔子跑回你身边',
    starving: '你很饿！快找东西吃', goatAngry: '山羊生气了！', fullHunger: '你不饿', hpFull: '',
    wakeHint1: '探险者渐渐醒了过来……', wakeHint2: '探险者慢慢站了起来……', wakeHint3: '探险者转身面向岛内。',
    // objectives
    goal: '目标', g_chop: '用斧头砍倒一棵椰子树', g_pick: '点击掉落的木头和椰子捡起来', g_stone: '在海滩上捡 3 个石头', g_shovel: '制作一把铲子',
    g_dig: '用铲子挖石堆', g_fire: '天黑前生一堆篝火', g_iron: '收集 3 个铁', g_house: '建造一座房屋', g_tame: '驯服一只兔子或一条狗', g_done: '你已经掌握了荒岛生存！继续探索吧',
    // settings
    language: '语言 Language', volume: '总音量', music: '音乐', sfx: '音效', ambience: '环境声', sensitivity: '镜头灵敏度', invertY: '镜头上下反转',
    quality: '画质', low: '低', medium: '中', high: '高', showFps: '显示帧率', fullscreen: '全屏', on: '开', off: '关',
    // how to
    howDesk: '电脑：WASD 移动 · Shift 奔跑 · 空格 跳跃 · 鼠标拖动 转视角 · 滚轮 缩放 · E/点击 交互 · F/G 其他操作 · 1-0 使用背包物品 · C 制作 · B 背包 · M 地图 · Esc 菜单',
    howTouch: 'iPad：左半屏拖动 = 移动（推到底奔跑）· 右半屏拖动 = 转视角 · 双指捏合 = 缩放 · 点击物体 = 交互 · 右下按钮 = 操作/跳跃',
    howRules: '规则：生命 3 颗心，饥饿 10。每走 400 步饥饿 -1，饥饿为 0 时每 2 秒 -0.25 颗心。背包 10 格，每格一种物品最多 20 个。夜晚会出现狼和野猪，靠近篝火或待在房屋里就安全。死亡后在海滩复活，物品保留。',
    controls: '操作', rules: '规则', inside: '屋内', level: '{n} 级', fuel: '燃料 {s} 秒（{w}/20 木头）', unlit: '已熄灭',
    dog: '狗', rabbit: '兔子', wolf: '狼', boar: '野猪', goat: '山羊', recipe: '配方', have: '拥有',
    durability: '耐久', count: '数量', empty: '空', close: '关闭', craftBtn: '制作', build: '建造', nearHouse: '需要在房屋旁边',
    fps: '帧率', glLostTitle: '画面需要重新加载', glLostText: '浏览器暂时释放了图形资源。进度已经保存，重新加载后点“继续游戏”即可。', reload: '重新加载', needHouse: '需要先建造房屋', maxLevel: '已满级', saveFail: '浏览器不允许保存（隐私模式？）', cloudSave: '已同步到云存档',
  },
  en: {
    title: 'Island Survival', subtitle: 'A low-poly 3D survival adventure',
    continue: 'Continue', newGame: 'New Game', settings: 'Settings', howTo: 'How to Play', back: 'Back',
    resume: 'Resume', save: 'Save Game', load: 'Load Game', quit: 'Quit to Title', confirm: 'OK', cancel: 'Cancel', ok: 'OK',
    loading: 'Generating the island…', tapToStart: 'Tap to start', paused: 'Paused',
    overwrite: 'Starting a new game will overwrite your save. Continue?', savedAt: 'Saved: {t}', noSave: 'No save yet',
    day: 'Day {n}', nightFalls: 'Night falls… dangerous animals are out!', morning: 'Morning has come — Day {n}',
    hp: 'Health', hunger: 'Hunger', backpack: 'Backpack', craft: 'Craft', map: 'Map', menu: 'Menu',
    wood: 'Wood', stone: 'Stone', iron: 'Iron', coconut: 'Coconut', raw_meat: 'Raw Meat', cooked_meat: 'Cooked Meat', carrot: 'Carrot',
    axe: 'Axe', shovel: 'Shovel', sword: 'Sword', campfire: 'Campfire', house: 'House', houseUp: 'Upgrade House',
    d_wood: 'Fuel for campfires; used for tools, weapons and the house.', d_stone: 'Found on beaches, or dug from stone piles with a shovel.', d_iron: 'Sometimes found when digging stone piles.',
    d_coconut: 'Restores 0.5 hunger and a little health.', d_raw_meat: 'Eating it raw costs 0.5 hearts! A campfire cooks it instantly.', d_cooked_meat: 'Restores 1.5 hunger. Also tames and heals dogs.',
    d_carrot: '3 carrots tame a rabbit. Edible too (+0.5 hunger).', d_axe: 'Chops palms and fights animals. 100 uses.', d_shovel: 'Digs stone piles: 2 stones per dig. 100 uses.', d_sword: 'Strongest weapon: 1 heart of damage to wolves. 200 uses.',
    d_campfire: 'Scares dangerous animals away. Each wood burns 10 s, holds up to 20.', d_house: 'Safe from wolves at night; sleep until morning. Up to level 5.', d_houseUp: 'Each level adds +0.5 max hearts.',
    chop: 'Chop', dig: 'Dig', pickUp: 'Pick up', addWood: 'Add wood', cook: 'Cook meat', sleep: 'Sleep till dawn', upgrade: 'Upgrade house',
    tame: 'Tame (3 carrots)', feedDog: 'Feed meat ({n}/3)', healDog: 'Heal (cooked meat)', findCarrots: 'Find carrots', stopSearch: 'Stop searching',
    abandon: 'Abandon rabbit', attack: 'Attack', eat: 'Eat', equip: 'Equip', unequip: 'Unequip', drop: 'Drop', place: 'Place', use: 'Use',
    needAxe: 'You need an axe to chop trees', needShovel: 'Stone piles need a shovel', backpackFull: 'Backpack is full!', tooDeep: 'The sea is too deep to go further',
    notEnough: 'Not enough materials', crafted: 'Crafted {x}', broke: 'Your {x} broke! Craft a new one', foundIron: 'You found iron!', gotItem: '+{n} {x}',
    ate: 'Ate {x}', rawHurts: 'Raw meat upsets your stomach…', cooked: 'Cooked {n} meat', fireOut: 'The campfire went out', fireFull: 'A campfire holds at most 20 wood',
    fireLit: 'Campfire lit', houseBuilt: 'House built! You are safe inside at night', houseUpgraded: 'House upgraded to level {n}! Max health {h} hearts', houseMax: 'The house is already max level (5)',
    oneHouse: 'You can only build one house', cantPlace: "Can't build here", placeHint: 'Choose a spot, then press Place',
    rabbitTamed: 'The rabbit is tamed!', dogTamed: 'The dog is tamed! It will follow you everywhere', dogFed: 'The dog ate the meat ({n}/3)', alreadyRabbit: 'You can only tame one rabbit at a time',
    needCarrots: 'You need 3 carrots', needCooked: 'You need cooked meat', dogHealed: 'Your dog recovered 1 heart', dogFull: 'Your dog is at full health', dogDied: 'Your dog has fallen…', rabbitDied: 'Your rabbit died…',
    abandonQ: 'Are you sure you want to abandon this rabbit?', abandoned: 'The rabbit returned to the wild', safeHouse: 'You are safe inside the house', notNight: 'You can only sleep at night', slept: 'You slept well and feel restored',
    saved: 'Game saved', loaded: 'Save loaded', autosaved: 'Autosaved', youDied: 'You fainted…', respawn: 'Wake up on the beach', keepItems: 'Everything in your backpack is still there.',
    rabbitFound: 'Your rabbit found a carrot!', rabbitNone: 'No carrots within 50 m', rabbitSearching: 'Your rabbit starts looking for carrots', rabbitBack: 'Your rabbit runs back to you',
    starving: "You're starving! Find food", goatAngry: 'The goat is angry!', fullHunger: "You're not hungry", hpFull: '',
    wakeHint1: 'The explorer slowly wakes up…', wakeHint2: 'The explorer gets back on their feet…', wakeHint3: 'The explorer turns to face the island.',
    goal: 'Goal', g_chop: 'Chop down a coconut palm with your axe', g_pick: 'Tap the dropped wood and coconut to pick them up', g_stone: 'Pick up 3 stones on the beach', g_shovel: 'Craft a shovel',
    g_dig: 'Dig a stone pile with the shovel', g_fire: 'Build a campfire before night', g_iron: 'Collect 3 iron', g_house: 'Build a house', g_tame: 'Tame a rabbit or a dog', g_done: 'You have mastered island survival! Keep exploring',
    language: 'Language 语言', volume: 'Master volume', music: 'Music', sfx: 'Sound effects', ambience: 'Ambience', sensitivity: 'Camera sensitivity', invertY: 'Invert camera Y',
    quality: 'Graphics', low: 'Low', medium: 'Medium', high: 'High', showFps: 'Show FPS', fullscreen: 'Fullscreen', on: 'On', off: 'Off',
    howDesk: 'Desktop: WASD move · Shift run · Space jump · drag mouse to look · wheel zoom · E / click interact · F / G other actions · 1-0 use backpack slot · C craft · B backpack · M map · Esc menu',
    howTouch: 'iPad: drag on the left half to move (push fully to run) · drag on the right half to look · pinch to zoom · tap objects to interact · bottom-right buttons for actions and jump',
    howRules: 'Rules: 3 hearts of health and 10 hunger. Hunger drops by 1 every 400 steps; at 0 you lose 0.25 hearts every 2 s. The backpack has 10 slots, one item type per slot, up to 20 each. Wolves and boars roam at night — stay near a campfire or inside your house. If you faint you wake on the beach with your items.',
    controls: 'Controls', rules: 'Rules', inside: 'Inside', level: 'Level {n}', fuel: 'Fuel {s} s ({w}/20 wood)', unlit: 'Out',
    dog: 'Dog', rabbit: 'Rabbit', wolf: 'Wolf', boar: 'Boar', goat: 'Goat', recipe: 'Recipe', have: 'Have',
    durability: 'Durability', count: 'Count', empty: 'Empty', close: 'Close', craftBtn: 'Craft', build: 'Build', nearHouse: 'Stand next to your house',
    fps: 'FPS', glLostTitle: 'Graphics need a reload', glLostText: 'The browser released the graphics memory. Your progress is saved: reload and press Continue.', reload: 'Reload', needHouse: 'Build a house first', maxLevel: 'Max level', saveFail: 'This browser blocks saving (private mode?)', cloudSave: 'Synced to cloud save',
  },
};

// ---- strings added by the full upgrade ----
Object.assign(S.zh, {
  hide: '兽皮', herb: '草药', banana: '香蕉', berries: '浆果', raw_fish: '生鱼', cooked_fish: '烤鱼', stew: '炖菜', fish_stew: '鱼汤', salve: '草药膏',
  iron_axe: '铁斧', pickaxe: '镐', spear: '长矛', torch: '火把', armor: '皮甲', bigpack: '大背包', chest: '储物箱', fence: '木栅栏', tiki: '提基火炬',
  d_iron: '用铲子挖石堆或用镐敲开矿石有机会获得。带锈色纹路的矿石含铁更多。', d_axe: '砍树、攻击动物。耐久 100。',
  d_hide: '山羊和野猪会掉落，狼有一半几率。用来做皮甲和大背包。', d_herb: '长在遗迹和石阵附近。3 株可以做草药膏。',
  d_banana: '香蕉林里能摘到。恢复 1 饥饿。', d_berries: '浆果丛上摘，恢复 0.5 饥饿和 0.25 颗心。',
  d_raw_fish: '用长矛在浅水叉鱼获得。生吃会肚子疼，放进篝火烤熟。', d_cooked_fish: '恢复 1.5 饥饿和 0.5 颗心。',
  d_stew: '锅里用生肉 + 胡萝卜 + 椰子炖成。恢复 4 饥饿和 1 颗心。', d_fish_stew: '锅里用生鱼 + 香蕉 + 浆果煮成。恢复 3.5 饥饿和 1.5 颗心。',
  d_salve: '治疗 1.5 颗心，不占饥饿。', d_iron_axe: '砍树快一倍，攻击狼 0.75 颗心。耐久 250。', d_pickaxe: '敲开矿石获得石头，有几率得到铁。耐久 120。',
  d_spear: '在浅水叉鱼，也是不错的武器（攻击距离更远）。耐久 120。', d_torch: '拿在手上照亮夜晚，狼不敢靠近。夜里会慢慢烧完。',
  d_armor: '放在背包里就生效：每次受到攻击少损失 0.25 颗心。耐久 40。', d_bigpack: '背包从 10 格扩大到 15 格。',
  d_chest: '放在营地里储存 10 格物品。', d_fence: '3 米长的栅栏，能挡住动物。可以连续放置。', d_tiki: '一直燃烧的火炬，照亮营地，5 米内的野兽会害怕。',
  cat_tools: '工具', cat_weapons: '武器', cat_survival: '生存', cat_build: '建造',
  gather: '采摘', mine: '采矿', mineIron: '采铁矿', chopTree: '砍大树', spearFish: '叉鱼', openCache: '打开宝箱', openChest: '打开储物箱',
  dismantle: '拆除', hangPot: '挂上铁锅（1 铁 + 2 石头）', cookStew: '炖煮',
  needPickaxe: '需要一把镐才能采矿', needSpear: '需要一把长矛', needPot: '挂锅需要 1 个铁和 2 个石头', needIngredients: '食材不够',
  potHung: '铁锅挂好了！现在可以炖菜', stewDone: '做好了 {x}！', fishCaught: '叉到一条鱼！', fishMissed: '鱼跑掉了……',
  cacheFound: '找到了宝藏！', chestFull: '储物箱满了', chestNotEmpty: '先把储物箱清空才能拆除', built: '建好了 {x}',
  bigpackDone: '背包扩大到 {n} 格！', haveIt: '已经拥有', fullHp: '生命是满的', tooFar: '再往外就是茫茫大海了，回去吧',
  swimHint: '你在游泳！游泳更消耗体力，也不能使用工具', discovered: '已发现地点 {n}/{m}',
  lm_ruins: '古代遗迹', lm_grove: '香蕉林', lm_lookout: '瞭望塔', lm_stones: '远古石阵', lm_quarry: '废弃采石场', lm_arch: '海蚀石拱',
  lm_wreck: '沉船海滩', lm_isletE: '东方小岛', lm_isletW: '西方小岛', lm_isletN: '北方小岛',
  g_mine: '制作一把镐，敲开一块矿石', g_explore: '探索岛屿：发现 3 个地点（看地图）', g_stew: '在篝火上挂锅，炖一锅菜',
  chestTitle: '储物箱', yourPack: '你的背包', tapToMove: '点击物品在背包和储物箱之间移动',
  slot: '存档 {n}', emptySlot: '空存档位', chooseSlot: '选择存档位', overwriteSlot: '覆盖存档 {n}？之前的进度会丢失。', latest: '最近',
  slotDay: '第 {d} 天 · {h} 颗心', statDays: '生存天数', statKills: '击败野兽', statCrafted: '制作物品', statFound: '发现地点',
  legendYou: '你', legendHouse: '房屋', legendFire: '篝火', legendLandmark: '已发现地点', legendUnknown: '未探索的地点', legendPet: '宠物', legendCache: '宝箱',
  explored: '已探索 {p}%', gear: '装备', armorOn: '皮甲已生效', slots: '{n} 格', secGeneral: '通用', secAudio: '声音', secControls: '操作', secGraphics: '画面',
  cooking: '烹饪', fishHere: '浅水里有鱼',
});
Object.assign(S.en, {
  hide: 'Hide', herb: 'Herb', banana: 'Banana', berries: 'Berries', raw_fish: 'Raw Fish', cooked_fish: 'Grilled Fish', stew: 'Stew', fish_stew: 'Fish Soup', salve: 'Herbal Salve',
  iron_axe: 'Iron Axe', pickaxe: 'Pickaxe', spear: 'Spear', torch: 'Torch', armor: 'Hide Armor', bigpack: 'Big Backpack', chest: 'Storage Chest', fence: 'Wooden Fence', tiki: 'Tiki Torch',
  d_iron: 'Dig stone piles with a shovel or break boulders with a pickaxe. Rust-streaked boulders hold more iron.', d_axe: 'Chops trees and fights animals. 100 uses.',
  d_hide: 'Dropped by goats and boars, and by wolves half the time. Used for armor and the big backpack.', d_herb: 'Grows around the ruins and the standing stones. 3 make a salve.',
  d_banana: 'Picked in the banana grove. Restores 1 hunger.', d_berries: 'Picked from berry bushes. Restores 0.5 hunger and 0.25 hearts.',
  d_raw_fish: 'Speared in the shallows. Raw fish upsets your stomach — grill it on a campfire.', d_cooked_fish: 'Restores 1.5 hunger and 0.5 hearts.',
  d_stew: 'Raw meat + carrot + coconut in a pot. Restores 4 hunger and 1 heart.', d_fish_stew: 'Raw fish + banana + berries in a pot. Restores 3.5 hunger and 1.5 hearts.',
  d_salve: 'Heals 1.5 hearts without using hunger.', d_iron_axe: 'Chops twice as fast; 0.75 hearts of damage to wolves. 250 uses.', d_pickaxe: 'Breaks boulders for stone, with a chance of iron. 120 uses.',
  d_spear: 'Spears fish in the shallows; also a long-reach weapon. 120 uses.', d_torch: 'Lights up the night and keeps wolves at a distance. Burns down slowly at night.',
  d_armor: 'Works from your backpack: every attack hurts 0.25 hearts less. 40 hits.', d_bigpack: 'Expands your backpack from 10 to 15 slots.',
  d_chest: 'Stores 10 slots of items at your camp.', d_fence: 'A 3 m fence section that blocks animals. Place several in a row.', d_tiki: 'An ever-burning torch that lights your camp and scares beasts within 5 m.',
  cat_tools: 'Tools', cat_weapons: 'Weapons', cat_survival: 'Survival', cat_build: 'Build',
  gather: 'Pick', mine: 'Mine', mineIron: 'Mine iron ore', chopTree: 'Chop big tree', spearFish: 'Spear fish', openCache: 'Open treasure', openChest: 'Open chest',
  dismantle: 'Dismantle', hangPot: 'Hang pot (1 iron + 2 stone)', cookStew: 'Cook',
  needPickaxe: 'You need a pickaxe to mine', needSpear: 'You need a spear', needPot: 'A pot needs 1 iron and 2 stone', needIngredients: 'Missing ingredients',
  potHung: 'The pot is hung! You can cook stews now', stewDone: '{x} is ready!', fishCaught: 'You speared a fish!', fishMissed: 'The fish got away…',
  cacheFound: 'You found treasure!', chestFull: 'The chest is full', chestNotEmpty: 'Empty the chest before dismantling it', built: 'Built a {x}',
  bigpackDone: 'Your backpack now has {n} slots!', haveIt: 'Already owned', fullHp: 'Your health is full', tooFar: 'Only open ocean lies beyond — turn back',
  swimHint: "You're swimming! It's tiring and you can't use tools", discovered: 'Places discovered {n}/{m}',
  lm_ruins: 'Ancient Ruins', lm_grove: 'Banana Grove', lm_lookout: 'Lookout Tower', lm_stones: 'Standing Stones', lm_quarry: 'Old Quarry', lm_arch: 'Sea Arch',
  lm_wreck: 'Shipwreck Beach', lm_isletE: 'East Islet', lm_isletW: 'West Islet', lm_isletN: 'North Islet',
  g_mine: 'Craft a pickaxe and break a boulder', g_explore: 'Explore: discover 3 places (check the map)', g_stew: 'Hang a pot on a campfire and cook a stew',
  chestTitle: 'Storage Chest', yourPack: 'Your backpack', tapToMove: 'Tap an item to move it between your backpack and the chest',
  slot: 'Slot {n}', emptySlot: 'Empty slot', chooseSlot: 'Choose a save slot', overwriteSlot: 'Overwrite slot {n}? Its progress will be lost.', latest: 'Latest',
  slotDay: 'Day {d} · {h} hearts', statDays: 'Days survived', statKills: 'Beasts defeated', statCrafted: 'Items crafted', statFound: 'Places found',
  legendYou: 'You', legendHouse: 'House', legendFire: 'Campfire', legendLandmark: 'Discovered place', legendUnknown: 'Unexplored place', legendPet: 'Pet', legendCache: 'Treasure',
  explored: 'Explored {p}%', gear: 'Gear', armorOn: 'Hide armor active', slots: '{n} slots', secGeneral: 'General', secAudio: 'Sound', secControls: 'Controls', secGraphics: 'Graphics',
  cooking: 'Cooking', fishHere: 'Fish in the shallows',
});
S.zh.howRules = '规则：生命 3 颗心，饥饿 10。每走 400 步饥饿 -1（游泳消耗加倍），饥饿为 0 时每 2 秒 -0.25 颗心。背包 10 格（大背包 15 格），每格一种物品最多 20 个。夜晚会出现狼和野猪：狼会绕圈伺机扑咬，野猪会先刨地再冲锋——侧身躲开！靠近篝火、提基火炬，或手持火把会让它们保持距离，待在房屋里最安全。死亡后在海滩复活，物品保留。';
S.en.howRules = 'Rules: 3 hearts of health and 10 hunger. Hunger drops by 1 every 400 steps (swimming costs double); at 0 you lose 0.25 hearts every 2 s. The backpack has 10 slots (15 with the big backpack), one item type per slot, up to 20 each. Wolves and boars roam at night: wolves circle and lunge, boars paw the ground and then charge — step aside! Campfires, tiki torches and a torch in your hand keep them back; your house is safest. If you faint you wake on the beach with your items.';

let lang = 'zh';
try {
  const stored = localStorage.getItem('isl-lang');
  lang = stored || ((navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en');
} catch (_) {
  lang = (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

// Modules register their own strings as { key: [english, chinese] }.
export function addStrings(map) {
  for (const [k, v] of Object.entries(map)) {
    if (!Array.isArray(v)) continue;
    S.en[k] = v[0];
    S.zh[k] = v[1] ?? v[0];
  }
}

export function getLang() { return lang; }
export function setLang(l) {
  lang = l === 'en' ? 'en' : 'zh';
  try { localStorage.setItem('isl-lang', lang); } catch (_) { /* ignore */ }
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
}
export function t(key, params) {
  let s = (S[lang] && S[lang][key]) ?? S.en[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.replace('{' + k + '}', v);
  return s;
}
