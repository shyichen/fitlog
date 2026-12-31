(function () {
  window.FitLog = window.FitLog || {};

  const REGIONS = [
    { key: 'chest', label: '胸' },
    { key: 'shoulder', label: '肩' },
    { key: 'back', label: '背' },
    { key: 'legs', label: '臀腿' },
    { key: 'core', label: '核心' }
  ];

  const MUSCLE_META = {
    // Chest
    upper_chest: { label: '上胸（锁骨头）', region: 'chest' },
    mid_chest: { label: '中胸（胸骨头）', region: 'chest' },
    lower_chest: { label: '下胸（肋骨部）', region: 'chest' },
    serratus: { label: '前锯肌', region: 'chest' },
    triceps: { label: '肱三头肌', region: 'chest' },
    // Shoulder
    front_delt: { label: '三角肌前束', region: 'shoulder' },
    side_delt: { label: '三角肌中束', region: 'shoulder' },
    rear_delt: { label: '三角肌后束', region: 'shoulder' },
    rotator_cuff: { label: '肩袖（冈下/小圆肌）', region: 'shoulder' },
    upper_trap: { label: '上斜方肌', region: 'shoulder' },
    lower_mid_trap: { label: '中下斜方肌', region: 'shoulder' },
    // Back
    lats: { label: '背阔肌', region: 'back' },
    teres: { label: '大圆肌 / 小圆肌', region: 'back' },
    rhomboids: { label: '菱形肌 / 中背', region: 'back' },
    erectors: { label: '竖脊肌（下背）', region: 'back' },
    // Legs & Glutes
    quads: { label: '股四头肌', region: 'legs' },
    adductors: { label: '大腿内收肌', region: 'legs' },
    glute_max: { label: '臀大肌', region: 'legs' },
    glute_med: { label: '臀中肌（髋外展）', region: 'legs' },
    hamstrings: { label: '腘绳肌（大腿后侧）', region: 'legs' },
    calves: { label: '小腿三头肌', region: 'legs' },
    // Core
    rectus_abs: { label: '腹直肌', region: 'core' },
    obliques: { label: '腹内外斜肌', region: 'core' },
    transverse_abs: { label: '深层腹横肌', region: 'core' }
  };

  // Exercise -> primary & secondary muscle targets
  const EXERCISE_MUSCLES = {
    // 背部
    '高位下拉': { region: 'back', primary: ['lats', 'teres'], secondary: ['lower_mid_trap', 'rhomboids'] },
    '单臂高位下拉': { region: 'back', primary: ['lats', 'teres'], secondary: ['lower_mid_trap'] },
    '单臂跪姿高位下拉': { region: 'back', primary: ['lats', 'teres'], secondary: ['lower_mid_trap', 'obliques'] },
    '反手高位下拉': { region: 'back', primary: ['lats'], secondary: ['teres', 'rhomboids'] },
    '辅助引体向上': { region: 'back', primary: ['lats', 'teres'], secondary: ['lower_mid_trap', 'rhomboids'] },
    '引体向上': { region: 'back', primary: ['lats', 'teres'], secondary: ['lower_mid_trap', 'rhomboids'] },
    '坐姿划船': { region: 'back', primary: ['lats', 'rhomboids'], secondary: ['lower_mid_trap', 'rear_delt'] },
    '单臂绳索划船': { region: 'back', primary: ['lats', 'rhomboids'], secondary: ['teres', 'rear_delt'] },
    '胸托/海豹划船': { region: 'back', primary: ['rhomboids', 'lower_mid_trap'], secondary: ['lats', 'rear_delt'] },
    '坐式背肌训练器': { region: 'back', primary: ['rhomboids', 'lats'], secondary: ['lower_mid_trap', 'rear_delt'] },
    '直臂下压': { region: 'back', primary: ['lats'], secondary: ['teres', 'triceps'] },
    '山羊挺身': { region: 'back', primary: ['erectors', 'glute_max'], secondary: ['hamstrings'] },
    '弹力带水平拉断': { region: 'back', primary: ['rhomboids', 'rear_delt'], secondary: ['lower_mid_trap'] },
    // 胸部
    '上斜杠铃卧推': { region: 'chest', primary: ['upper_chest'], secondary: ['front_delt', 'triceps'] },
    '史密斯上斜卧推': { region: 'chest', primary: ['upper_chest'], secondary: ['front_delt', 'triceps'] },
    '上斜哑铃卧推': { region: 'chest', primary: ['upper_chest'], secondary: ['mid_chest', 'front_delt'] },
    '低位绳索上斜夹胸': { region: 'chest', primary: ['upper_chest'], secondary: ['mid_chest', 'front_delt'] },
    '杠铃卧推': { region: 'chest', primary: ['mid_chest'], secondary: ['upper_chest', 'front_delt', 'triceps'] },
    '哑铃卧推': { region: 'chest', primary: ['mid_chest'], secondary: ['upper_chest', 'front_delt', 'triceps'] },
    '坐姿推胸': { region: 'chest', primary: ['mid_chest'], secondary: ['front_delt', 'triceps'] },
    '蝴蝶机夹胸': { region: 'chest', primary: ['mid_chest'], secondary: ['upper_chest', 'lower_chest'] },
    '哑铃飞鸟': { region: 'chest', primary: ['mid_chest'], secondary: ['upper_chest', 'front_delt'] },
    '高位绳索夹胸': { region: 'chest', primary: ['lower_chest'], secondary: ['mid_chest'] },
    '双杠臂屈伸': { region: 'chest', primary: ['lower_chest', 'triceps'], secondary: ['mid_chest', 'front_delt'] },
    '内外俯卧撑': { region: 'chest', primary: ['mid_chest'], secondary: ['triceps', 'serratus'] },
    '俯卧撑内收': { region: 'chest', primary: ['mid_chest', 'triceps'], secondary: ['front_delt'] },
    '释手俯卧撑': { region: 'chest', primary: ['mid_chest'], secondary: ['front_delt', 'triceps'] },
    // 肩部
    '蝴蝶机反向飞鸟': { region: 'shoulder', primary: ['rear_delt'], secondary: ['lower_mid_trap', 'rotator_cuff'] },
    '哑铃向后飞鸟': { region: 'shoulder', primary: ['rear_delt'], secondary: ['lower_mid_trap'] },
    '后束训练': { region: 'shoulder', primary: ['rear_delt'], secondary: ['rotator_cuff'] },
    '器械坐姿推肩': { region: 'shoulder', primary: ['front_delt', 'side_delt'], secondary: ['upper_trap'] },
    '坐姿哑铃推肩': { region: 'shoulder', primary: ['front_delt', 'side_delt'], secondary: ['upper_trap'] },
    '实力推': { region: 'shoulder', primary: ['front_delt', 'side_delt'], secondary: ['upper_trap', 'lower_mid_trap'] },
    '绳索侧平举': { region: 'shoulder', primary: ['side_delt'], secondary: ['upper_trap'] },
    '哑铃侧平举': { region: 'shoulder', primary: ['side_delt'], secondary: ['front_delt'] },
    '单臂扶柱绳索侧平举': { region: 'shoulder', primary: ['side_delt'], secondary: ['upper_trap'] },
    '绳索Y字上举': { region: 'shoulder', primary: ['lower_mid_trap', 'side_delt'], secondary: ['rear_delt', 'rotator_cuff'] },
    '绳索面拉': { region: 'shoulder', primary: ['rear_delt', 'rotator_cuff'], secondary: ['lower_mid_trap'] },
    '侧卧哑铃肩外旋': { region: 'shoulder', primary: ['rotator_cuff'], secondary: ['rear_delt'] },
    '俯卧Y-T-W上举': { region: 'shoulder', primary: ['lower_mid_trap', 'rear_delt'], secondary: ['rotator_cuff'] },
    '哑铃前平举': { region: 'shoulder', primary: ['front_delt'], secondary: ['side_delt'] },
    '哑铃单侧朝前提起': { region: 'shoulder', primary: ['front_delt'], secondary: ['side_delt'] },
    // 臀腿
    '深蹲': { region: 'legs', primary: ['quads', 'glute_max'], secondary: ['adductors', 'hamstrings'] },
    '倒蹬机': { region: 'legs', primary: ['quads', 'glute_max'], secondary: ['adductors', 'hamstrings'] },
    '保加利亚分腿蹲': { region: 'legs', primary: ['quads', 'glute_max'], secondary: ['glute_med', 'adductors'] },
    '罗马尼亚硬拉': { region: 'legs', primary: ['hamstrings', 'glute_max'], secondary: ['adductors'] },
    '单腿罗马尼亚硬拉': { region: 'legs', primary: ['hamstrings', 'glute_med'], secondary: ['glute_max'] },
    '硬拉': { region: 'legs', primary: ['glute_max', 'hamstrings'], secondary: ['quads'] },
    '杠铃/史密斯臀推': { region: 'legs', primary: ['glute_max'], secondary: ['hamstrings', 'glute_med'] },
    '俯卧腿弯举': { region: 'legs', primary: ['hamstrings'], secondary: ['calves'] },
    '坐姿腿屈伸': { region: 'legs', primary: ['quads'], secondary: [] },
    '坐姿髋外展': { region: 'legs', primary: ['glute_med'], secondary: ['glute_max'] },
    '坐姿髋内收': { region: 'legs', primary: ['adductors'], secondary: [] },
    '小腿训练': { region: 'legs', primary: ['calves'], secondary: [] },
    // 核心
    '帕洛夫抗旋推': { region: 'core', primary: ['obliques', 'transverse_abs'], secondary: ['rectus_abs'] },
    '死虫式': { region: 'core', primary: ['transverse_abs', 'rectus_abs'], secondary: ['obliques'] },
    '卷腹': { region: 'core', primary: ['rectus_abs'], secondary: ['obliques'] },
    '悬垂举腿/反向卷腹': { region: 'core', primary: ['rectus_abs', 'transverse_abs'], secondary: ['obliques'] },
    '单侧农夫行走': { region: 'core', primary: ['obliques', 'transverse_abs'], secondary: [] },
    '前锯肌训练': { region: 'core', primary: ['serratus'], secondary: ['obliques'] }
  };

  function getExerciseMuscles(name, fallbackGroup) {
    if (EXERCISE_MUSCLES[name]) return EXERCISE_MUSCLES[name];
    const map = {
      '胸': { region: 'chest', primary: ['mid_chest'], secondary: ['upper_chest'] },
      '肩': { region: 'shoulder', primary: ['side_delt'], secondary: ['front_delt'] },
      '背': { region: 'back', primary: ['lats'], secondary: ['rhomboids'] },
      '腿': { region: 'legs', primary: ['quads'], secondary: ['glute_max'] },
      '核心': { region: 'core', primary: ['rectus_abs'], secondary: ['obliques'] }
    };
    return map[fallbackGroup] || { region: 'chest', primary: [], secondary: [] };
  }

  function clsFor(id, primary, secondary, selectedMuscle) {
    const c = ['anat-m'];
    if (selectedMuscle && id === selectedMuscle) c.push('is-selected');
    else if (primary.includes(id)) c.push('is-primary');
    else if (secondary.includes(id)) c.push('is-secondary');
    return c.join(' ');
  }

  // Detailed anatomical regional SVGs with skeletal landmarks & muscle fiber striations
  function renderRegionSVG(region, options = {}) {
    const primary = options.primary || [];
    const secondary = options.secondary || [];
    const selected = options.selectedMuscle || null;
    const interactive = options.interactive !== false;
    const c = (id) => clsFor(id, primary, secondary, selected);
    const attr = (id) => interactive
      ? `class="${c(id)}" data-muscle-pick="${id}" tabindex="0" role="button" aria-label="${(MUSCLE_META[id] && MUSCLE_META[id].label) || id}"`
      : `class="${c(id)}"`;

    if (region === 'chest') {
      return `
        <svg class="anat-svg" viewBox="0 0 360 250" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="fib-chest" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)">
              <line x1="0" y1="0" x2="0" y2="6" stroke="currentColor" stroke-opacity="0.16" stroke-width="1"/>
            </pattern>
          </defs>
          <!-- Neck & Torso Anatomical Silhouette -->
          <path class="anat-body" d="M148 16 C152 34 146 46 124 52 L72 64 C52 72 42 98 44 134 L50 202 L82 200 L86 138 L94 236 L266 236 L274 138 L278 200 L310 202 L316 134 C318 98 308 72 288 64 L236 52 C214 46 208 34 212 16 Z"/>
          <!-- Clavicles & Sternum Landmarks -->
          <path class="anat-bone" d="M180 56 L180 156 M180 58 C154 56 126 58 98 66 M180 58 C206 56 234 58 262 66"/>
          <!-- Ribcage / Linea Alba subtle lines -->
          <path class="anat-bone" d="M180 156 L180 230 M116 168 C134 176 156 180 180 180 C204 180 226 176 244 168" stroke-dasharray="3 3"/>

          <!-- Front Delts (Left & Right) -->
          <g ${attr('front_delt')}>
            <path d="M98 66 C74 70 58 88 58 114 C68 122 82 118 94 106 C100 94 104 78 98 66 Z"/>
            <path d="M262 66 C286 70 302 88 302 114 C292 122 278 118 266 106 C260 94 256 78 262 66 Z"/>
          </g>

          <!-- Triceps Hint (inner arm) -->
          <g ${attr('triceps')}>
            <path d="M56 120 C48 142 50 170 58 194 L76 192 C78 168 80 144 82 126 C72 128 62 125 56 120 Z"/>
            <path d="M304 120 C312 142 310 170 302 194 L284 192 C282 168 280 144 278 126 C288 128 298 125 304 120 Z"/>
          </g>

          <!-- Upper Chest (Clavicular Head) -->
          <g ${attr('upper_chest')}>
            <path d="M176 62 C152 60 124 63 102 72 C104 86 100 98 94 106 C118 95 148 90 176 92 Z"/>
            <path d="M184 62 C208 60 236 63 258 72 C256 86 260 98 266 106 C242 95 212 90 184 92 Z"/>
            <path class="anat-fiber" d="M170 72 L112 82 M172 82 L106 94 M190 72 L248 82 M188 82 L254 94"/>
          </g>

          <!-- Mid Chest (Sternal Head) -->
          <g ${attr('mid_chest')}>
            <path d="M176 94 C146 92 118 98 94 109 C92 124 98 136 112 140 C138 142 160 138 176 132 Z"/>
            <path d="M184 94 C214 92 242 98 266 109 C268 124 262 136 248 140 C222 142 200 138 184 132 Z"/>
            <path class="anat-fiber" d="M172 106 L104 114 M172 120 L108 128 M188 106 L256 114 M188 120 L252 128"/>
          </g>

          <!-- Lower Chest (Costal / Abdominal Head) -->
          <g ${attr('lower_chest')}>
            <path d="M176 134 C156 140 132 144 108 142 C110 156 130 164 156 160 C168 158 175 150 176 134 Z"/>
            <path d="M184 134 C204 140 228 144 252 142 C250 156 230 164 204 160 C192 158 185 150 184 134 Z"/>
          </g>

          <!-- Serratus Anterior (Rib Fingers) -->
          <g ${attr('serratus')}>
            <path d="M96 148 L114 158 L108 166 L94 158 Z M96 164 L118 174 L112 182 L96 174 Z M98 180 L120 190 L114 198 L98 190 Z"/>
            <path d="M264 148 L246 158 L252 166 L266 158 Z M264 164 L242 174 L248 182 L264 174 Z M262 180 L240 190 L246 198 L262 190 Z"/>
          </g>

          <!-- Clean Callout Labels -->
          <g class="anat-labels">
            <line x1="140" y1="76" x2="54" y2="34"/><text x="48" y="34" text-anchor="end">上胸</text>
            <line x1="224" y1="114" x2="314" y2="50"/><text x="318" y="53">中胸</text>
            <line x1="224" y1="152" x2="314" y2="152"/><text x="318" y="155">下胸</text>
            <line x1="104" y1="176" x2="48" y2="218"/><text x="44" y="221" text-anchor="end">前锯肌</text>
            <line x1="74" y1="90" x2="44" y2="86"/><text x="40" y="89" text-anchor="end">前束</text>
          </g>
        </svg>
      `;
    }

    if (region === 'shoulder') {
      return `
        <svg class="anat-svg" viewBox="0 0 360 250" xmlns="http://www.w3.org/2000/svg">
          <!-- Divider for Dual View: Left = Anterior/Lateral, Right = Posterior/Rotator Cuff -->
          <line x1="180" y1="22" x2="180" y2="232" stroke="var(--border)" stroke-dasharray="3 4"/>
          <text x="90" y="18" text-anchor="middle" class="anat-subhead">前 / 外侧视角</text>
          <text x="270" y="18" text-anchor="middle" class="anat-subhead">后侧与肩袖视角</text>

          <!-- LEFT: Anterior-Lateral Right Shoulder Zoom -->
          <path class="anat-body" d="M126 36 C122 58 112 72 86 80 C56 88 42 114 44 156 L50 226 L98 226 L104 164 L162 168 L162 72 C148 64 146 48 148 36 Z"/>
          <path class="anat-bone" d="M160 84 C132 82 104 84 82 94"/>

          <!-- Upper Trap (Front) -->
          <g ${attr('upper_trap')}>
            <path d="M126 42 C116 62 102 74 82 86 C106 82 132 80 156 80 C146 66 140 54 140 42 Z"/>
          </g>
          <!-- Front Delt -->
          <g ${attr('front_delt')}>
            <path d="M84 96 C98 92 116 96 124 114 C122 136 106 154 88 166 C84 144 82 116 84 96 Z"/>
            <path class="anat-fiber" d="M98 102 L94 154 M110 106 L102 152"/>
          </g>
          <!-- Side Delt -->
          <g ${attr('side_delt')}>
            <path d="M80 94 C60 102 48 124 50 152 C56 168 72 174 86 168 C82 144 80 116 80 94 Z"/>
            <path class="anat-fiber" d="M68 106 L66 160 M58 118 L60 156"/>
          </g>

          <!-- RIGHT: Posterior Shoulder + Scapula + Rotator Cuff Zoom -->
          <path class="anat-body" d="M214 36 C216 54 220 68 200 76 L200 226 L262 226 L266 164 L274 226 L318 226 L322 152 C324 112 308 88 278 80 C252 72 244 58 240 36 Z"/>
          <!-- Spine & Scapular Spine Landmarks -->
          <path class="anat-bone" d="M204 42 L204 224 M222 104 L286 92 M222 104 L232 162 L274 148"/>

          <!-- Upper Trap (Rear) -->
          <g ${attr('upper_trap')}>
            <path d="M208 44 C224 54 246 72 280 86 L222 98 L208 98 Z"/>
          </g>
          <!-- Mid/Lower Trap -->
          <g ${attr('lower_mid_trap')}>
            <path d="M208 102 L242 102 L226 178 L208 192 Z"/>
            <path class="anat-fiber" d="M212 114 L234 110 M212 132 L230 124 M212 154 L224 144"/>
          </g>
          <!-- Rotator Cuff (Infraspinatus / Teres Minor on Scapula) -->
          <g ${attr('rotator_cuff')}>
            <path d="M234 106 L282 98 C282 122 274 142 262 152 L234 156 Z"/>
            <path class="anat-fiber" d="M240 116 L276 108 M240 130 L272 122 M240 144 L264 138"/>
          </g>
          <!-- Rear Delt -->
          <g ${attr('rear_delt')}>
            <path d="M284 94 C306 100 318 122 316 150 C306 164 292 166 280 154 C284 136 286 114 284 94 Z"/>
            <path class="anat-fiber" d="M294 104 L296 150 M306 114 L306 148"/>
          </g>

          <!-- Labels -->
          <g class="anat-labels">
            <line x1="108" y1="126" x2="156" y2="126"/><text x="158" y="129">前束</text>
            <line x1="62" y1="138" x2="24" y2="138"/><text x="20" y="141" text-anchor="end">中束</text>
            <line x1="112" y1="68" x2="54" y2="52"/><text x="50" y="55" text-anchor="end">上斜方</text>
            <line x1="302" y1="126" x2="342" y2="112"/><text x="344" y="115">后束</text>
            <line x1="258" y1="128" x2="336" y2="176"/><text x="338" y="179">肩袖</text>
            <line x1="220" y1="158" x2="218" y2="216"/><text x="224" y="219">中下斜方</text>
          </g>
        </svg>
      `;
    }

    if (region === 'back') {
      return `
        <svg class="anat-svg" viewBox="0 0 360 260" xmlns="http://www.w3.org/2000/svg">
          <!-- Torso Posterior Silhouette -->
          <path class="anat-body" d="M150 14 C154 32 146 46 122 54 L70 66 C48 74 38 100 42 138 L48 190 L78 188 L84 136 L98 242 L262 242 L276 136 L282 188 L312 190 L318 138 C322 100 312 74 290 66 L238 54 C214 46 206 32 210 14 Z"/>
          <!-- Spine & Scapula Outline -->
          <path class="anat-bone" d="M180 28 L180 240" stroke-dasharray="4 3"/>

          <!-- Rear Delts -->
          <g ${attr('rear_delt')}>
            <path d="M90 68 C66 74 52 94 54 120 C66 126 80 120 90 106 C94 94 96 80 90 68 Z"/>
            <path d="M270 68 C294 74 308 94 306 120 C294 126 280 120 270 106 C266 94 264 80 270 68 Z"/>
          </g>

          <!-- Upper Trap (subtle reference) -->
          <g ${attr('upper_trap')}>
            <path d="M154 28 C144 48 122 60 94 68 L176 74 L176 28 Z"/>
            <path d="M206 28 C216 48 238 60 266 68 L184 74 L184 28 Z"/>
          </g>

          <!-- Mid & Lower Trapezius (Diamond Center) -->
          <g ${attr('lower_mid_trap')}>
            <path d="M176 76 L114 78 L142 128 L176 164 Z"/>
            <path d="M184 76 L246 78 L218 128 L184 164 Z"/>
            <path class="anat-fiber" d="M172 90 L130 88 M172 112 L144 106 M172 138 L156 126 M188 90 L230 88 M188 112 L216 106 M188 138 L204 126"/>
          </g>

          <!-- Rhomboids (Mid-back between spine & scapula) -->
          <g ${attr('rhomboids')}>
            <path d="M140 86 L106 94 L112 128 L142 122 Z"/>
            <path d="M220 86 L254 94 L248 128 L218 122 Z"/>
          </g>

          <!-- Teres Major / Minor -->
          <g ${attr('teres')}>
            <path d="M104 98 C92 108 86 122 88 136 L114 130 Z"/>
            <path d="M256 98 C268 108 274 122 272 136 L246 130 Z"/>
          </g>

          <!-- Latissimus Dorsi (Lats Wings) -->
          <g ${attr('lats')}>
            <path d="M88 138 C86 170 98 206 118 228 C142 222 158 202 162 174 L142 134 L114 132 Z"/>
            <path d="M272 138 C274 170 262 206 242 228 C218 222 202 202 198 174 L218 134 L246 132 Z"/>
            <path class="anat-fiber" d="M98 148 L152 178 M102 172 L148 198 M112 196 L140 214 M262 148 L208 178 M258 172 L212 198 M248 196 L220 214"/>
          </g>

          <!-- Erector Spinae (Lower Back) -->
          <g ${attr('erectors')}>
            <path d="M158 174 L176 168 L176 238 L144 238 C146 216 150 194 158 174 Z"/>
            <path d="M202 174 L184 168 L184 238 L216 238 C214 216 210 194 202 174 Z"/>
            <path class="anat-fiber" d="M164 182 L160 232 M196 182 L200 232"/>
          </g>

          <!-- Labels -->
          <g class="anat-labels">
            <line x1="126" y1="106" x2="48" y2="54"/><text x="44" y="57" text-anchor="end">菱形肌</text>
            <line x1="258" y1="118" x2="322" y2="86"/><text x="326" y="89">大圆肌</text>
            <line x1="102" y1="176" x2="44" y2="196"/><text x="40" y="199" text-anchor="end">背阔肌</text>
            <line x1="202" y1="124" x2="322" y2="144"/><text x="326" y="147">中下斜方</text>
            <line x1="196" y1="212" x2="314" y2="226"/><text x="318" y="229">竖脊肌</text>
          </g>
        </svg>
      `;
    }

    if (region === 'legs') {
      return `
        <svg class="anat-svg" viewBox="0 0 360 270" xmlns="http://www.w3.org/2000/svg">
          <line x1="180" y1="22" x2="180" y2="254" stroke="var(--border)" stroke-dasharray="3 4"/>
          <text x="90" y="18" text-anchor="middle" class="anat-subhead">前侧（股四 / 内收）</text>
          <text x="270" y="18" text-anchor="middle" class="anat-subhead">后侧（臀 / 腘绳 / 小腿）</text>

          <!-- LEFT: Anterior Lower Body -->
          <path class="anat-body" d="M52 34 L128 34 L138 92 C142 128 134 162 122 184 L124 252 L98 252 L94 184 L90 122 L86 184 L82 252 L56 252 L58 184 C46 162 38 128 42 92 Z"/>
          <!-- Patella landmarks -->
          <ellipse class="anat-bone" cx="68" cy="176" rx="9" ry="7"/>
          <ellipse class="anat-bone" cx="112" cy="176" rx="9" ry="7"/>

          <!-- Quads (Rectus Femoris + Vastus Lateralis/Medialis) -->
          <g ${attr('quads')}>
            <path d="M50 72 C42 104 44 142 56 168 L78 166 C82 138 80 100 74 72 Z"/>
            <path d="M130 72 C138 104 136 142 124 168 L102 166 C98 138 100 100 106 72 Z"/>
            <path class="anat-fiber" d="M62 80 L64 160 M52 96 L56 158 M118 80 L116 160 M128 96 L124 158"/>
          </g>
          <!-- Adductors (Inner Thigh) -->
          <g ${attr('adductors')}>
            <path d="M76 74 L88 78 L86 148 L78 158 C80 132 80 102 76 74 Z"/>
            <path d="M104 74 L92 78 L94 148 L102 158 C100 132 100 102 104 74 Z"/>
          </g>
          <!-- Calves (Front lateral peek) -->
          <g ${attr('calves')}>
            <path d="M56 190 C50 206 52 224 60 238 L70 238 L72 190 Z"/>
            <path d="M124 190 C130 206 128 224 120 238 L110 238 L108 190 Z"/>
          </g>

          <!-- RIGHT: Posterior Lower Body -->
          <path class="anat-body" d="M232 34 L308 34 L318 92 C322 128 314 162 302 184 L304 252 L278 252 L274 184 L270 122 L266 184 L262 252 L236 252 L238 184 C226 162 218 128 222 92 Z"/>

          <!-- Glute Medius (Upper Outer Hip) -->
          <g ${attr('glute_med')}>
            <path d="M232 42 C224 52 222 66 226 78 C236 68 248 60 264 56 L262 42 Z"/>
            <path d="M308 42 C316 52 318 66 314 78 C304 68 292 60 276 56 L278 42 Z"/>
          </g>
          <!-- Glute Maximus -->
          <g ${attr('glute_max')}>
            <path d="M268 56 C248 58 232 70 226 86 C228 106 244 116 268 110 Z"/>
            <path d="M272 56 C292 58 308 70 314 86 C312 106 296 116 272 110 Z"/>
            <path class="anat-fiber" d="M264 72 L236 86 M264 90 L238 100 M276 72 L304 86 M276 90 L302 100"/>
          </g>
          <!-- Hamstrings -->
          <g ${attr('hamstrings')}>
            <path d="M230 112 C228 138 234 160 244 174 L262 174 C264 152 266 132 266 114 C252 118 240 116 230 112 Z"/>
            <path d="M310 112 C312 138 306 160 296 174 L278 174 C276 152 274 132 274 114 C288 118 300 116 310 112 Z"/>
            <path class="anat-fiber" d="M244 120 L248 168 M256 122 L256 168 M296 120 L292 168 M284 122 L284 168"/>
          </g>
          <!-- Calves (Gastrocnemius / Soleus) -->
          <g ${attr('calves')}>
            <path d="M242 186 C234 202 234 222 246 242 L256 242 C264 222 264 202 258 186 Z"/>
            <path d="M298 186 C306 202 306 222 294 242 L284 242 C276 222 276 202 282 186 Z"/>
            <path class="anat-fiber" d="M250 192 L250 236 M290 192 L290 236"/>
          </g>

          <!-- Labels -->
          <g class="anat-labels">
            <line x1="52" y1="120" x2="18" y2="112"/><text x="15" y="115" text-anchor="end">股四</text>
            <line x1="90" y1="120" x2="152" y2="148"/><text x="154" y="151">内收</text>
            <line x1="312" y1="56" x2="342" y2="48"/><text x="344" y="51">臀中</text>
            <line x1="308" y1="90" x2="342" y2="90"/><text x="344" y="93">臀大</text>
            <line x1="304" y1="146" x2="340" y2="152"/><text x="342" y="155">腘绳肌</text>
            <line x1="298" y1="214" x2="340" y2="220"/><text x="342" y="223">小腿</text>
          </g>
        </svg>
      `;
    }

    // Core region
    return `
      <svg class="anat-svg" viewBox="0 0 360 240" xmlns="http://www.w3.org/2000/svg">
        <path class="anat-body" d="M104 20 L256 20 L264 114 C264 152 252 192 238 224 L122 224 C108 192 96 152 96 114 Z"/>
        <path class="anat-bone" d="M180 28 L180 218 M112 64 C134 74 156 78 180 78 C204 78 226 74 248 64" stroke-dasharray="3 3"/>

        <!-- Serratus -->
        <g ${attr('serratus')}>
          <path d="M102 44 L126 56 L120 66 L100 56 Z M102 64 L130 76 L124 86 L102 76 Z"/>
          <path d="M258 44 L234 56 L240 66 L260 56 Z M258 64 L230 76 L236 86 L258 76 Z"/>
        </g>

        <!-- Deep Transverse Abdominis (corset belt band) -->
        <g ${attr('transverse_abs')}>
          <path d="M126 112 L234 112 L230 162 L130 162 Z" opacity="0.5"/>
        </g>

        <!-- Obliques -->
        <g ${attr('obliques')}>
          <path d="M104 86 L138 92 L140 184 L120 202 C108 172 102 130 104 86 Z"/>
          <path d="M256 86 L222 92 L220 184 L240 202 C252 172 258 130 256 86 Z"/>
          <path class="anat-fiber" d="M110 108 L134 128 M112 138 L134 158 M250 108 L226 128 M248 138 L226 158"/>
        </g>

        <!-- Rectus Abdominis (6-pack segments) -->
        <g ${attr('rectus_abs')}>
          <rect x="146" y="76" width="30" height="28" rx="6"/>
          <rect x="184" y="76" width="30" height="28" rx="6"/>
          <rect x="146" y="109" width="30" height="28" rx="6"/>
          <rect x="184" y="109" width="30" height="28" rx="6"/>
          <rect x="146" y="142" width="30" height="28" rx="6"/>
          <rect x="184" y="142" width="30" height="28" rx="6"/>
          <path d="M148 175 L176 175 L176 212 C164 210 154 202 148 175 Z"/>
          <path d="M184 175 L212 175 C206 202 196 210 184 212 Z"/>
        </g>

        <!-- Labels -->
        <g class="anat-labels">
          <line x1="112" y1="62" x2="54" y2="48"/><text x="50" y="51" text-anchor="end">前锯肌</text>
          <line x1="242" y1="136" x2="306" y2="122"/><text x="310" y="125">腹斜肌</text>
          <line x1="162" y1="122" x2="52" y2="136"/><text x="48" y="139" text-anchor="end">腹直肌</text>
          <line x1="214" y1="158" x2="302" y2="184"/><text x="306" y="187">深层腹横肌</text>
        </g>
      </svg>
    `;
  }

  window.FitLog.Anatomy = {
    REGIONS,
    MUSCLE_META,
    EXERCISE_MUSCLES,
    getExerciseMuscles,
    renderRegionSVG
  };
})();
