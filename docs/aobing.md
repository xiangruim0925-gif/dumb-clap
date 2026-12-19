# 敖饼与海汐

敖饼是掌控潮汐的白金海龙。金色珊瑚角和白色颈鳍保留了参考图的轮廓，鬃毛和卷尾化成层层海浪。对战时，水龙从敖饼口中飞出，夺回能量时会有一颗发光的水珠回到身边。

![敖饼用海汐攻击防御中的熊战士](aobing-duel.png)

## 海汐怎么用

敖饼开局有 1 点能量。第四个按钮（F）是海汐，无法使用破防。海汐每次消耗 1 点能量，可以连续使用。

| 对手出招 | 本回合结果 |
| --- | --- |
| 防御 | 对方失去 1 点生命，可以直接击败剩 1 血的对手。 |
| 蓄能或超时自动蓄能 | 本次蓄到的 1 点能量归敖饼，刚好抵消消耗。双方原有能量和生命都不变。 |
| 普攻 | 双方各消耗 1 点能量，生命不变。 |
| 蜂刺或破防 | 敖饼失去 1 点生命，海汐消耗照扣。 |
| 海汐 | 双方各消耗 1 点能量，生命不变。 |

对手连续防御时，可交替蓄能和海汐。猜到对方准备蓄能时，普攻能直接造成伤害，海汐能压住对方的能量。海汐可以抵消普攻，但仍输给蜂刺和破防，尤其要防范开局就能出蜂刺的蜂王。

## 素材和实现

三张游戏素材用内置 ImageGen 生成。正面参考用户提供的海龙形象，背面参考正面图。两套动作均按待机、蓄能、防御、攻击的顺序排列。首行两格，次行两格。

| 文件 | 用途 |
| --- | --- |
| [aobing.png](../assets/aobing.png) | 正面动作、头像和选人画面 |
| [aobing-back.png](../assets/aobing-back.png) | 玩家左下方的背面动作 |
| [tide-art.png](../assets/tide-art.png) | 海汐图标和浪头纹理 |

[场景绘制](../src/arena.js)用 Canvas 绘制水环、浪花、尾迹和回流水珠。[音效](../src/audio.js)合成浪声和夺能提示音。各端通过[同一套规则](../src/duel.js)结算和重建回放。

<details>
<summary>ImageGen 生成提示词</summary>

### 正面动作

Use case: stylized-concept. Asset type: one production-ready SQUARE transparent game sprite atlas, 2 by 2 equal square cells. FOUR isolated full body action poses of one identical original WATER ELEMENTAL SEA DRAGON for an exuberant Western fantasy arena game. Image 1 is the user's creature design inspiration. Keep the elegant long S-shaped marine serpent silhouette with a high, proud dragon head, curling tail coiled beneath the neck, ivory face, gleaming gold branching coral crown, white layered mane, luminous blue eyes and gilded fins. Make water the hero of the design: thick flowing mane turns into a brilliant turquoise breaking ocean wave with crisp foam tips, deep cobalt to aquamarine translucent water scales, rippling caustic glints, floating clear water droplets close to the body, a curled powerful fishtail made of blue surf. A few chunky gold armor accents and a large glowing sea-blue gem at the throat. No humanoid anatomy, no legs, no arms. Expressive and formidable, still beautiful and appealing. Hand-painted high-end 3D game illustration, chunky bevels, superb bold silhouette, strong navy shadows, dramatic bright highlights and gold rim light, readable at small sizes.
Every pose shows the same dragon IN THREE-QUARTER FRONT VIEW FACING LEFT toward the viewer's left, snout on left, tail on right. Top left: neutral poised idle with face clearly visible. Top right: gathering energy, inclines head down over a compact bright orb of water suspended under chin between two swept fins. Bottom left: defensive posture with lowered head guarded by big folded blue crest fins and tail curving up like a shield. Bottom right: dynamic lunging strike stretching neck forward LEFT with jaws wide open, water gathers in its mouth. No emitted beam. Each full dragon is centered in its own square quadrant, comparable scale, each completely inside its quadrant with ample clear margins on ALL sides. Leave distinct wide EMPTY vertical and horizontal gutters along center axes. Real transparent background everywhere between the figures, no borders/grid, no labels, no UI, no floor, no background, no splash outside the figure, no cast shadow or external glow. Exactly four separate sprites.

### 背面动作

Use case: stylized-concept. New game artwork, a BACK-VIEW counterpart of the exact fantasy sea dragon character sheet in Image 1. Square PNG with true transparent background. Exactly four fully isolated sprites of the SAME majestic sea dragon in a 2x2 grid as in Image 1, one in each square quadrant, ample empty gutters and safe margins. IMPORTANT: in every cell turn this character away from us. We see its BACK and NEAR SIDE, facing diagonally toward the upper RIGHT corner of the game scene. Camera slightly elevated behind the dragon, over its shoulder like a rear player character facing an opponent in the distance. See the back of the crown and head, a little right-facing snout at screen right, streaming turquoise water mane cascading down the back to the LEFT, deep blue scales streaked by refracted light, graceful gold-edged dorsal fins, elegant coiled tail with breaking white surf in foreground lower LEFT. Hide the chest, belly, and throat jewel. Majestic slim coiled S-curve water serpent, branching golden coral antlers, layered ivory-white fins. No legs, no human arms. Match the original high-contrast painterly 3D game rendering and richly colored ocean palette.
TOP LEFT: standing tall idle back view. TOP RIGHT: bowing head and curling fins forward to gather a glowing pearl of water just to the right of the head, back toward us. BOTTOM LEFT: folded up protective, tail lifted, big dorsal fins and water mane shielding like a wave, from behind. BOTTOM RIGHT: lunges diagonally RIGHT with open jaws, a small luminous water orb in the mouth, side-back view. No beams, no floor, no shadows, no labels, no borders. All four sprites occupy their own separate quadrants with enough transparent padding so nothing touches another sprite or the canvas edges. No backdrop.

### 海汐图标

Use case: stylized-concept. Asset type: a premium square fantasy game ability icon for the power of the incoming ocean tide. Full bleed. A single bold luminous ocean wave curls like the profile of a roaring sea dragon, sparkling white foam along its crest, turquoise and rich cobalt water, a glinting sun-gold crescent fin on the crest, a small glowing pearl in the curl. Very dark navy blue corners, intense contrast, bright white highlights and chunky painterly faceted volumes, polished, saturated, dramatic Western fantasy video game ability art, legible at only 48 pixels. No text, no interface, no frame, no square border, no landscape, no people, no lettering. The wave itself is the emblem.

</details>
