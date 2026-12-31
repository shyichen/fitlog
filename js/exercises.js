(function () {
  window.FitLog = window.FitLog || {};

  const CATEGORIES = {
    fitness: { key: 'fitness', label: '健身', dotClass: 'dot-fitness', badgeClass: 'badge-fitness', barClass: 'fitness' },
    badminton: { key: 'badminton', label: '羽毛球', dotClass: 'dot-badminton', badgeClass: 'badge-badminton', barClass: 'badminton' },
    swim: { key: 'swim', label: '游泳', dotClass: 'dot-swim', badgeClass: 'badge-swim', barClass: 'swim' },
    run: { key: 'run', label: '跑步', dotClass: 'dot-run', badgeClass: 'badge-run', barClass: 'run' },
    other_cardio: { key: 'other_cardio', label: '其他有氧', dotClass: 'dot-other-cardio', badgeClass: 'badge-other-cardio', barClass: 'other-cardio' }
  };

  const CATEGORY_ORDER = ['fitness', 'badminton', 'swim', 'run', 'other_cardio'];

  const SPORTS = [
    { key: '羽毛球', label: '羽毛球', category: 'badminton', defaultMin: 60 },
    { key: '游泳', label: '游泳', category: 'swim', defaultMin: 45, countable: true },
    { key: '跑步', label: '跑步', category: 'run', defaultMin: 30 },
    { key: '骑行', label: '骑行', category: 'other_cardio', defaultMin: 45 },
    { key: '爬楼', label: '爬楼', category: 'other_cardio', defaultMin: 30 },
    { key: '有氧爬坡', label: '有氧爬坡', category: 'other_cardio', defaultMin: 25 },
    { key: '网球', label: '网球', category: 'other_cardio', defaultMin: 60 }
  ];

  // Canonical exercise normalization dictionary tailored to the 55-week history
  const CANONICAL_RULES = [
    { canonical: '蝴蝶机反向飞鸟', group: '肩', patterns: ['蝴蝶机反向飞鸟', '反向蝴蝶机飞鸟', '反向蝴蝶机', '反向蝴蝶飞鸟', '反向飞鸟', '三角肌后束'] },
    { canonical: '蝴蝶机夹胸', group: '胸', patterns: ['蝴蝶机夹胸', '坐姿夹胸', '器械夹胸'] },
    { canonical: '器械坐姿推肩', group: '肩', patterns: ['器械坐姿推肩', '坐姿器械推肩', '坐姿推肩器械', '坐姿肩推训练器', '坐姿肩推器', '肩部推举训练器', '肩推训练器', '器械推肩', '坐姿推肩'] },
    { canonical: '坐姿哑铃推肩', group: '肩', patterns: ['坐姿哑铃推肩', '坐姿哑铃推举', '哑铃坐姿推肩', '哑铃推肩', '哑铃肩推'] },
    { canonical: '绳索侧平举', group: '肩', patterns: ['双侧绳索侧平举', '绳索侧平举'] },
    { canonical: '哑铃侧平举', group: '肩', patterns: ['站姿哑铃侧平举', '哑铃单侧侧平举', '哑铃侧平举', '站姿侧平举', '站姿哑铃飞鸟', '站立哑铃飞鸟', '站姿飞鸟'] },
    { canonical: '绳索Y字上举', group: '肩', patterns: ['绳索Y字上举', 'Y字上举'] },
    { canonical: '绳索面拉', group: '肩', patterns: ['站姿绳索面拉', '绳索面拉'] },
    { canonical: '实力推', group: '肩', patterns: ['实力推'] },
    { canonical: '单臂高位下拉', group: '背', patterns: ['单臂高位下拉', '单手下拉', '单侧器械下拉', '滑轮机单侧斜角下拉'] },
    { canonical: '反手高位下拉', group: '背', patterns: ['反手高位下拉'] },
    { canonical: '高位下拉', group: '背', patterns: ['高位下拉', '器械高位下拉', '长杆高位下拉', '宽距高位下拉', 'v把高位下拉', '中距高位下拉', '中距离高位下拉'] },
    { canonical: '辅助引体向上', group: '背', patterns: ['辅助引体向上', '弹力带辅助引体向上'] },
    { canonical: '引体向上', group: '背', patterns: ['引体向上'] },
    { canonical: '单臂绳索划船', group: '背', patterns: ['单臂绳索划船', '单侧坐姿划船', '单侧划船', '单手划船'] },
    { canonical: '胸托/海豹划船', group: '背', patterns: ['胸托划船', '海豹划船'] },
    { canonical: '坐姿划船', group: '背', patterns: ['坐姿V把划船', 'V把划船', '窄距对握坐姿划船', '坐姿窄距对握划船', '坐姿窄握绳索划船', '坐姿窄距划船', '低位窄距划船', '窄距划船', '中距坐姿划船', '中距划船', '中距离划船', '中距反手划船', '反手中距划船', '开肘坐姿划船', '宽距划船', '对握划船', '坐姿划船', '低拉训练器'] },
    { canonical: '坐式背肌训练器', group: '背', patterns: ['坐式背肌训练器', '坐姿背肌训练器', '坐姿背肌训练', '背肌训练器'] },
    { canonical: '直臂下压', group: '背', patterns: ['直臂下压'] },
    { canonical: '山羊挺身', group: '背', patterns: ['山羊挺身', '山羊俯身'] },
    { canonical: '史密斯上斜卧推', group: '胸', patterns: ['史密斯上斜卧推', '上斜史密斯卧推', '上斜史密斯推胸'] },
    { canonical: '上斜哑铃卧推', group: '胸', patterns: ['上斜哑铃卧推'] },
    { canonical: '上斜杠铃卧推', group: '胸', patterns: ['上斜杠铃卧推', '杠铃上斜卧推', '杠铃斜上卧推', '斜上杠铃卧推', '杠铃上斜推胸', '上斜卧推', '上斜推胸'] },
    { canonical: '杠铃卧推', group: '胸', patterns: ['杠铃卧推', '平板卧推', '杠铃推胸', '卧推'] },
    { canonical: '哑铃卧推', group: '胸', patterns: ['哑铃卧推', '哑铃地面卧推', '哑铃钻石推举'] },
    { canonical: '坐姿推胸', group: '胸', patterns: ['坐姿器械推胸', '坐式胸肌推举训练器', '坐姿推胸'] },
    { canonical: '双杠臂屈伸', group: '胸', patterns: ['辅助双杠臂屈伸', '双杠臂屈伸'] },
    { canonical: '高位绳索夹胸', group: '胸', patterns: ['高位绳索夹胸', '绳索单侧下夹胸', '绳索下拉夹胸', '高位下拉夹胸', '下胸训练'] },
    { canonical: '深蹲', group: '腿', patterns: ['史密斯深蹲', '深蹲'] },
    { canonical: '罗马尼亚硬拉', group: '腿', patterns: ['哑铃罗马尼亚硬拉', '罗马尼亚硬拉'] },
    { canonical: '硬拉', group: '腿', patterns: ['硬拉'] },
    { canonical: '保加利亚分腿蹲', group: '腿', patterns: ['史密斯保加利亚分腿蹲', '保加利亚分腿蹲', '保加利亚单腿蹲', '双边保加利亚蹲', '保加利亚深蹲', '保加利亚蹲'] },
    { canonical: '倒蹬机', group: '腿', patterns: ['倒蹬机', '倒蹬'] },
    { canonical: '俯卧腿弯举', group: '腿', patterns: ['俯卧腿弯举', '俯卧腿弯曲', '俯卧腿屈伸', '俯身腿屈伸', '坐姿腿弯举', '腿部外弯机'] },
    { canonical: '坐姿腿屈伸', group: '腿', patterns: ['坐姿腿屈伸', '坐姿腿伸展', '腿伸展'] },
    { canonical: '坐姿髋外展', group: '腿', patterns: ['坐姿髋外展', '髋外展'] },
    { canonical: '坐姿髋内收', group: '腿', patterns: ['坐姿髋内收', '髋内收'] },
    { canonical: '小腿训练', group: '腿', patterns: ['小腿提拉训练', '小腿训练'] },
    { canonical: '帕洛夫抗旋推', group: '核心', patterns: ['帕洛夫抗旋推', '帕洛夫抗旋转', '帕洛夫抗旋'] },
    { canonical: '卷腹', group: '核心', patterns: ['双杠卷腹', '站姿卷腹', '器械卷腹', '坐式腹肌训练器'] },
    { canonical: '死虫式', group: '核心', patterns: ['死虫式'] },
    { canonical: '前锯肌训练', group: '核心', patterns: ['前锯肌训练'] }
  ];

  // Default Phase 2 A/B/C/D templates extracted from the user's 8-week plan
  const DEFAULT_TEMPLATES = [
    {
      id: 'tpl-a',
      code: 'A',
      name: '上胸＋背阔＋肩胛',
      tags: ['胸', '背', '肩'],
      warmups: ['Wall Slide（靠墙滑手）1×10', 'Push-up Plus（俯卧撑加肩胛前伸）1×10–12'],
      exercises: [
        { name: '上斜哑铃卧推', sets: 3, target: '6–10' },
        { name: '单臂高位下拉', sets: 3, target: '8–12/侧，右先' },
        { name: '胸托/海豹划船', sets: 3, target: '8–12' },
        { name: '绳索侧平举', sets: 3, target: '12–20' },
        { name: '绳索Y字上举', sets: 2, target: '12–15' }
      ]
    },
    {
      id: 'tpl-b',
      code: 'B',
      name: '腿＋核心',
      tags: ['腿', '核心'],
      warmups: [],
      exercises: [
        { name: '深蹲', sets: 3, target: '6–8' },
        { name: '罗马尼亚硬拉', sets: 3, target: '8–10' },
        { name: '保加利亚分腿蹲', sets: 2, target: '8–10/侧' },
        { name: '俯卧腿弯举', sets: 2, target: '10–15' },
        { name: '死虫式', sets: 3, target: '8–10/侧' }
      ]
    },
    {
      id: 'tpl-c',
      code: 'C',
      name: '肩宽＋中背＋上胸',
      tags: ['肩', '背', '胸'],
      warmups: ['Wall Slide（靠墙滑手）1×10', 'Push-up Plus（俯卧撑加肩胛前伸）1×10'],
      exercises: [
        { name: '史密斯上斜卧推', sets: 3, target: '8–12' },
        { name: '辅助引体向上', sets: 3, target: '6–10' },
        { name: '单臂绳索划船', sets: 3, target: '8–12/侧，右先' },
        { name: '哑铃侧平举', sets: 3, target: '12–20' },
        { name: '蝴蝶机反向飞鸟', sets: 3, target: '12–20' }
      ]
    },
    {
      id: 'tpl-d',
      code: 'D',
      name: '腿后侧＋核心',
      tags: ['腿', '核心'],
      warmups: [],
      exercises: [
        { name: '倒蹬机', sets: 3, target: '8–12' },
        { name: '罗马尼亚硬拉', sets: 3, target: '8–12（或臀推）' },
        { name: '坐姿腿屈伸', sets: 3, target: '10–15' },
        { name: '俯卧腿弯举', sets: 3, target: '10–15' },
        { name: '帕洛夫抗旋推', sets: 3, target: '10–15/侧' }
      ]
    }
  ];

  function normalizeExercise(rawName, sessionTitle) {
    const clean = (rawName || '').trim();
    if (!clean) return { canonical: '', group: '其他' };

    // Context-aware disambiguation for 哑铃飞鸟 (shoulder days => lateral raise, chest days => chest fly)
    if (/^(哑铃飞鸟)$/.test(clean)) {
      if (sessionTitle && /胸/.test(sessionTitle) && !/肩/.test(sessionTitle)) {
        return { canonical: '哑铃飞鸟', group: '胸' };
      }
      return { canonical: '哑铃侧平举', group: '肩' };
    }

    const lower = clean.toLowerCase();
    for (const rule of CANONICAL_RULES) {
      for (const pat of rule.patterns) {
        if (lower.includes(pat.toLowerCase())) {
          return { canonical: rule.canonical, group: rule.group };
        }
      }
    }

    // Fallback group heuristic
    if (/胸|卧推|夹胸|俯卧撑|臂屈伸/.test(clean)) return { canonical: clean, group: '胸' };
    if (/肩|飞鸟|侧平举|前平举|后束|面拉|推举|实力推/.test(clean)) return { canonical: clean, group: '肩' };
    if (/背|下拉|划船|引体|山羊|直臂/.test(clean)) return { canonical: clean, group: '背' };
    if (/腿|蹲|硬拉|倒蹬|髋|臀|小腿/.test(clean)) return { canonical: clean, group: '腿' };
    if (/腹|核心|死虫|帕洛夫|前锯肌/.test(clean)) return { canonical: clean, group: '核心' };
    if (/游泳|羽毛球|跑步|骑行|骑车|爬楼|爬坡|网球|开合跳|纵跳|有氧/.test(clean)) {
      return { canonical: clean, group: '有氧' };
    }
    return { canonical: clean, group: '其他' };
  }

  function classifySession(title, exercises) {
    const t = (title || '').trim();
    const tags = new Set();
    const catSet = new Set();

    if (/^(A|B|C|D)\+?$/i.test(t)) {
      const code = t[0].toUpperCase();
      if (code === 'A' || code === 'C') { tags.add('胸'); tags.add('背'); tags.add('肩'); }
      if (code === 'B' || code === 'D') { tags.add('腿'); tags.add('核心'); }
      catSet.add('fitness');
    }
    if (/胸/.test(t)) { tags.add('胸'); catSet.add('fitness'); }
    if (/肩/.test(t)) { tags.add('肩'); catSet.add('fitness'); }
    if (/背/.test(t)) { tags.add('背'); catSet.add('fitness'); }
    if (/腿|臀/.test(t)) { tags.add('腿'); catSet.add('fitness'); }
    if (/上肢/.test(t)) { tags.add('上肢'); catSet.add('fitness'); }
    if (/下肢/.test(t)) { tags.add('腿'); catSet.add('fitness'); }
    if (/全身|综合|上下肢|私教|团课|健身|力量/.test(t)) { tags.add('全身'); catSet.add('fitness'); }

    if (/羽毛球/.test(t)) { tags.add('羽毛球'); catSet.add('badminton'); }
    if (/游泳/.test(t)) { tags.add('游泳'); catSet.add('swim'); }
    if (/跑步/.test(t)) { tags.add('跑步'); catSet.add('run'); }
    if (/骑行|骑车/.test(t)) { tags.add('骑行'); catSet.add('other_cardio'); }
    if (/网球/.test(t)) { tags.add('网球'); catSet.add('other_cardio'); }
    if (/爬坡|爬楼|有氧/.test(t)) { tags.add('其他有氧'); catSet.add('other_cardio'); }

    // Inspect exercises for granular cardio & fitness classification
    let matchedSpecificCardio = catSet.has('badminton') || catSet.has('swim') || catSet.has('run');

    for (const ex of (exercises || [])) {
      if (ex.isWarmup) continue;
      const name = ex.rawName || ex.canonicalName || '';
      if (/游泳/.test(name)) {
        tags.add('游泳');
        catSet.add('swim');
        matchedSpecificCardio = true;
      } else if (/羽毛球/.test(name)) {
        tags.add('羽毛球');
        catSet.add('badminton');
        matchedSpecificCardio = true;
      } else if (/跑步/.test(name)) {
        tags.add('跑步');
        catSet.add('run');
        matchedSpecificCardio = true;
      } else if (/骑行|骑车|爬楼|爬坡|网球|开合跳|垂直纵跳|有氧/.test(name) || ex.group === '有氧') {
        if (/骑行|骑车/.test(name)) tags.add('骑行');
        else if (/爬楼/.test(name)) tags.add('爬楼');
        else tags.add('其他有氧');
        catSet.add('other_cardio');
      } else if (['胸', '肩', '背', '腿', '核心'].includes(ex.group)) {
        catSet.add('fitness');
        if (tags.size === 0) tags.add(ex.group);
      }
    }

    // If titled "减脂" without matching swim/badminton/run/other_cardio explicitly, classify as other_cardio
    if (/减脂/.test(t) && !matchedSpecificCardio && !catSet.has('other_cardio')) {
      tags.add('其他有氧');
      catSet.add('other_cardio');
    }

    if (catSet.size === 0) {
      catSet.add('fitness');
    }

    const categories = CATEGORY_ORDER.filter((c) => catSet.has(c));
    const hasFitness = catSet.has('fitness');
    const hasAnyCardio = categories.some((c) => c !== 'fitness');

    let type = 'fitness';
    if (hasFitness && hasAnyCardio) type = 'mixed';
    else if (!hasFitness && hasAnyCardio) type = categories[0];
    else type = 'fitness';

    return {
      type,
      primaryCategory: categories[0],
      categories,
      tags: Array.from(tags)
    };
  }

  function getSessionCategories(session) {
    if (session && Array.isArray(session.categories) && session.categories.length) {
      return CATEGORY_ORDER.filter((c) => session.categories.includes(c));
    }
    const info = classifySession(session && session.title, session && session.exercises);
    return info.categories;
  }

  // Authoritative concise form cues synthesized from NSCA, ExRx, Squat University, Jeff Nippard & RP
  const AUTHORITATIVE_TIPS = {
    // 背部
    '高位下拉': '大腿顶稳挡板对抗；顶部允许肩胛微上回旋拉长背阔，启动先沉肩再垂直带肘向骨盆方向下拉，躯干微后倾15°不晃动。',
    '单臂高位下拉': '单侧先练弱侧（右侧）；顶部充分向上伸展拉长背阔，下拉时先沉肩、肘贴躯干向同侧髋部拉，避免躯干侧倒借力。',
    '反手高位下拉': '半握（无拇指环握）减前臂代偿；挺胸微后倾10-15°（避免前倾压肩），肘贴身体下到底，回收保持肩胛控制不耸肩。',
    '坐姿划船': '双脚踩稳、核心收紧保持躯干稳定（不大幅前后摇晃借力）；拉向肚脐偏背阔、拉向上腹开肘偏中下斜方与菱形肌，慢放控离心。',
    '单臂绳索划船': '双脚稳定抗旋转，先做右侧；拉动时手肘贴近躯干向髋侧后拉，末端肩胛自然微收不耸肩，慢放充分前伸拉长背阔。',
    '胸托/海豹划船': '胸部紧贴靠垫锁定下背零代偿；启动先收沉肩胛再带肘后拉，顶部停顿1秒挤压中背，下放保持肩部受控不彻底松垮。',
    '坐式背肌训练器': '胸垫调至贴合上胸、下沉肩胛；向后拉至肘与躯干齐平即停顿挤压中背，避免过度后仰或借惯性猛拉。',
    '辅助引体向上': '握距略宽于肩，先做肩胛下沉（肩远离耳朵），挺胸把上胸拉向横杆，下放控制2秒至手臂接近伸直。',
    '引体向上': '启动先沉肩收紧核心并拢双腿防摆动，肘部向下内收带动上胸靠杆，慢放全程受控不耸肩甩动。',
    '直臂下压': '微屈髋前倾、肘微屈固定角度不变；沉肩用背阔发力将绳索/直杆弧线压至大腿前侧，回放至头顶上方充分拉长。',
    '山羊挺身': '垫高低于髋折痕，全程脊柱中立收核心；下放屈髋感受臀腿后侧拉伸，夹臀发力起身至身体成直线即可，切忌过度反弓腰。',
    // 胸部
    '上斜杠铃卧推': '凳角调至30°（避免超45°前束代偿）；肩胛后缩下沉贴凳，小臂垂直地面，杠铃下放至锁骨下缘上胸处，肘角约45-60°。',
    '史密斯上斜卧推': '30°上斜凳对准轨道使杠下落在上胸锁骨下方；沉肩挺胸、手腕中立不折腕，底部轻触不借力反弹，稳推向上。',
    '上斜哑铃卧推': '15-30°低上斜最利上胸且护肩；肘内收约45°缓慢下放至胸部充分拉伸，推起时向中线微聚但不碰撞哑铃。',
    '杠铃卧推': '头、上背、臀、双脚五点稳触，肩胛后缩下沉挺胸；肘内收约45-60°下放至胸骨下缘，脚蹬地稳推，臀部不离凳。',
    '哑铃卧推': '沉肩收肩胛、手腕垂直小臂；大臂与躯干呈约45°缓慢下放至深拉伸，推起保持胸肌主导张力，顶峰不锁死肘关节。',
    '坐姿推胸': '调高座椅使把手对准胸中下部；头背紧贴靠垫、沉肩挺胸推出，全程保持肘低于肩防肩峰撞击，慢放至拉伸位。',
    '蝴蝶机夹胸': '把手对准胸中下部，肩胛后缩贴紧靠背、肘微屈固定角度；大臂呈环抱弧线向中线夹紧，大重量结束时单侧依次归位护肩。',
    '高位绳索夹胸': '弓步稳站、躯干微前倾，肘微屈固定；沿下胸纤维走向斜向下前环抱夹拢至腹前停顿1秒，回放不过度超伸肩前侧。',
    '双杠臂屈伸': '身体略前倾、手肘微外展约30-45°偏胸肌；沉肩下放至大臂与地面平行（肩舒适深度），推起时保持沉肩不耸肩。',
    '哑铃飞鸟': '微屈肘固定角度，沉肩挺胸沿宽弧线缓慢展开至胸大肌舒适拉伸（肘不远低于肩平面），靠大臂内收夹胸回位。',
    '内外俯卧撑': '核心绷紧使头肩髋踝成直线、不塌腰；肘向后斜约45°下放，推起顶部可轻微前推肩胛激活前锯肌。',
    '俯卧撑内收': '双手略窄于肩、大臂夹紧躯干，核心绷紧不塌腰；缓慢下放至胸近地面，发力推起时感受胸肌内侧与三头协同发力。',
    '释手俯卧撑': '全程保持平板核心刚性，胸部完整落垫后双手短暂离地再稳推起，避免起身时腰部先抬起“蠕动”。',
    // 肩部
    '蝴蝶机反向飞鸟': '对握顺肩峰、正手略偏上背；胸贴靠垫、肩胛保持稳定不过度夹背，肘微屈向两侧偏后画弧扫出孤立后束，控速回放。',
    '器械坐姿推肩': '座椅调至把手齐耳或下巴高度，沉肩收核心贴背；沿肩胛骨平面向上稳推至顶峰不锁死，慢放保持中前束持续张力。',
    '坐姿哑铃推肩': '靠背略斜约75-80°更护肩，肘部微前移至肩胛平面（约前倾30°）；收紧肋骨不顶腰，垂直推起至头顶微聚不碰铃。',
    '实力推': '站姿夹臀收紧肋骨与核心防折腰；杠铃从锁骨前垂直上推，过脸后顺势微前移头部使杠停在耳垂正上方成直线。',
    '绳索侧平举': '滑轮调至最低位、侧身站稳，肘微屈固定；由肘部引导斜向前外约30°平举至与肩齐平，躯干不侧倾借力，慢放保张力。',
    '哑铃侧平举': '微屈肘、手臂沿肩胛平面（斜前约30°）抬至与肩齐平；全程沉肩不耸上斜方，想象将哑铃向远处“甩推”而非向上提。',
    '绳索Y字上举': '低位双交叉绳索、沉肩收核心；双臂呈45°Y字斜前上举至头顶斜上方，拇指朝后外旋，专注下斜方与肩胛稳定控制。',
    '绳索面拉': '滑轮与眼同高、对握（拇指朝后）拉向眉心/额头；末端肘高外展并做“双二头”式肩外旋停顿1秒，切忌塌肩或身体后倒。',
    '哑铃前平举': '核心收紧不晃腰，单/双侧沿肩胛平面（微斜外约30°）平稳举至视线齐平停顿1秒，慢放控制离心。',
    '哑铃单侧朝前提起': '沉肩收核心，单侧沿肩胛平面举至视线齐平停顿1秒，慢放不借躯干后仰代偿。',
    '哑铃向后飞鸟': '俯身约45-60°保持背部平直收核心，微屈肘向两侧偏后展臂至与背齐平，肩胛不过度夹紧，专注三角肌后束。',
    '后束训练': '采用轻量高次数（12-20次），保持肩胛稳定不耸肩，大臂向斜后外侧伸展并控制离心。',
    // 腿部
    '深蹲': '吸气入腹360°撑紧腹压（Bracing）并下压肋骨防腰酸；屈髋屈膝同步下蹲、膝盖顺脚尖方向，避免底部腰椎反卷（骨盆眨眼）。',
    '罗马尼亚硬拉': '微屈膝固定角度，背阔夹紧使重物紧贴大腿；纯粹向后推臀折髋，一旦髋不再后移即夹臀起身，切忌弯腰代偿。',
    '硬拉': '杠铃贴近胫骨正对足中，吸气撑腹、沉肩夹背阔消除杠铃间隙；双脚蹬地与展髋同步发力，全程保持脊柱中立不弓背。',
    '保加利亚分腿蹲': '双脚横向保持髋宽（像铁轨而非走钢丝），80-90%发力在前腿；躯干直立偏股四、微前倾折髋偏臀部，后脚仅作平衡支撑。',
    '倒蹬机': '腰臀全程死贴靠垫绝不离垫卷尾骨；脚放略低偏股四、略高偏臀后侧，膝顺脚尖下放，顶部绝不超伸锁死膝关节。',
    '俯卧腿弯举': '核心收紧让骨盆紧压垫面不抬臀（防下背代偿）；勾脚或自然脚踝均可（勾脚防小腿抽筋），控制离心慢放，全程保持张力。',
    '坐姿腿屈伸': '转轴对齐膝关节中心，臀背紧贴靠垫；发力伸膝至顶部停顿1秒挤压股四头肌，慢放2-3秒避免弹震冲击膝盖。',
    '坐姿髋外展': '保持核心稳定、微前倾更能拉长臀大肌上部，双膝控制外展并在顶峰停顿1秒，缓慢收回不让配重相撞。',
    '坐姿髋内收': '背贴靠垫核心稳定，舒适幅度打开拉伸内收肌，平稳夹拢停顿1秒，全程避免猛力冲击腹股沟。',
    '小腿训练': '前脚掌稳踏台面、脚跟充分下沉在底部停顿1-2秒（拉长位刺激关键），再高提至顶峰停顿，避免利用跟腱弹性快速弹跳。',
    // 核心
    '帕洛夫抗旋推': '绳索齐胸、双脚略宽于肩微屈膝，收紧腹部与臀部；双手沿胸中线直推向前停顿2秒抵抗侧面旋转力，肩不耸不歪。',
    '死虫式': '仰卧将下背紧压贴地消除腰缝；呼气时对侧手脚缓慢下放，一旦腰部开始拱起立刻停止下放并收回，专注深层核心抗伸展。',
    '卷腹': '避免双手抱头猛拉颈部；想象把下肋骨卷向骨盆方向使脊柱逐节弯曲，吐气顶峰挤压腹直肌1秒，慢放保张力。',
    '前锯肌训练': '手臂伸直前推使肩胛骨沿肋骨向前包裹滑行（肩胛前伸），全程保持沉肩不耸上斜方，专注腋下肋侧发力感。'
  };

  // Curated recommended exercises tailored to the user's 55-week profile & Phase-2 goals
  const RECOMMENDED_EXERCISES = [
    {
      name: '杠铃/史密斯臀推',
      group: '腿',
      reason: '你的第二阶段 D 计划中已列入但尚未实练；无脊柱纵向压力，高效强化臀大肌并分担深蹲腰部负荷。',
      tip: '上背肩胛下缘靠稳长凳、下巴微收目视前方；发力蹬地顶髋至躯干与地面平行，顶峰夹臀停顿1秒，全程保持肋骨下压不顶腰。'
    },
    {
      name: '侧卧哑铃肩外旋',
      group: '肩',
      reason: '高频羽毛球与游泳选手的护肩基石；EMG 证实高效激活冈下肌/小圆肌，强化肩袖并改善右肩胛稳定。',
      tip: '侧卧、上侧肘贴紧肋部（可夹毛巾）屈肘90°，用极轻重量缓慢将前臂向上外旋至舒适上限，慢放3秒，肩胛保持稳定不翻身。'
    },
    {
      name: '俯卧Y-T-W上举',
      group: '肩',
      reason: '针对改善圆肩与右肩胛控制；精准激活中下斜方肌与菱形肌，且几乎不触发上斜方代偿。',
      tip: '俯卧于30°上斜凳或垫上，拇指朝上、轻重量依次做 Y（45°斜上）/ T（水平外展）/ W（屈肘外旋），每组顶端停顿1-2秒沉肩收胛。'
    },
    {
      name: '弹力带水平拉断',
      group: '背',
      reason: '改善圆肩与练胸/肩前热身的黄金动作，2组即可快速唤醒菱形肌、中斜方与肩后束。',
      tip: '双手与肩同宽平举弹力带，沉肩挺胸、手肘微屈固定，向两侧平稳拉开至带轻触胸部，挤压肩胛1秒后控速回放。'
    },
    {
      name: '低位绳索上斜夹胸',
      group: '胸',
      reason: '顺应上胸锁骨纤维走向，补足上斜卧推后的顶峰孤立收缩，进一步加强上胸厚度。',
      tip: '滑轮放最低、微弓步沉肩挺胸；肘微屈固定，沿斜向上轨迹从体侧环抱夹至锁骨/胸上缘正前方，顶峰挤压1秒慢放。'
    },
    {
      name: '单臂扶柱绳索侧平举',
      group: '肩',
      reason: '将滑轮调至手腕高度并在拉长位保持恒定张力，打造肩宽效率高于传统哑铃侧平举。',
      tip: '单手扶架身体微向外倾15°，滑轮与手腕齐高，肘微屈引导手臂沿肩胛平面抬至与肩平，底部慢放至大腿前侧充分拉长中束。'
    },
    {
      name: '单臂跪姿高位下拉',
      group: '背',
      reason: '单侧发力更易纠偏右肩胛代偿，跪姿减少下肢借力，让背阔肌纤维走向更贴合拉力线。',
      tip: '高位单手柄、半跪或双跪稳住核心，优先从右侧起手；先沉肩再将手肘贴身拉向同侧髋部，顶部充分伸展拉长背阔。'
    },
    {
      name: '单腿罗马尼亚硬拉',
      group: '腿',
      reason: '强化单侧髋关节稳定与腘绳肌，直接提升羽毛球急停变向稳定性，且对下背非常友好。',
      tip: '支撑腿微屈膝，对侧手持哑铃（或空手扶架辅助平衡）；保持骨盆水平不翻髋向后折髋，后腿随躯干成直线延伸，夹臀起身。'
    },
    {
      name: '悬垂举腿/反向卷腹',
      group: '核心',
      reason: '主动训练骨盆后倾与下腹控制，直接配合改善深蹲底部“骨盆眨眼”引发的腰部酸痛。',
      tip: '重点不是抬腿而是“卷起骨盆”：呼气主动将骨盆向肋骨方向卷起使下背离垫（或悬垂屈膝卷髋），慢放控制不靠惯性甩腿。'
    },
    {
      name: '单侧农夫行走',
      group: '核心',
      reason: '极高性价比的功能性稳定动作，同时强化深层核心抗侧屈、肩胛下沉稳定与羽毛球握力。',
      tip: '单手持较重哑铃/壶铃，挺胸沉肩、收紧肋骨与臀部保持双肩完全水平不向负重侧歪斜，小步稳走20-30米后换手。'
    }
  ];

  // "邪修版" ultra-vivid mind-muscle gym cues (still safe, instant sensation)
  const XIE_TIPS = {
    // 背部
    '高位下拉': '手只是两把铁钩别瞎抓死，想象两只胳肢窝里各夹着个大橘子，拿手肘往下死命把橘子汁挤爆！放回去时别当甩手掌柜把肩膀耸到耳朵边。',
    '单臂高位下拉': '先练不太听话的右侧；想象把单边手肘往同侧屁股兜里插，身子别像不倒翁似的往旁边倒着借力。',
    '反手高位下拉': '大拇指别绕过去（半握省得小臂先废），胸挺起来微微往后仰着拉，别弯着腰当虾米往前探，手肘擦着肋骨往死里往下捅。',
    '坐姿划船': '屁股焊死在凳子上别当划龙舟前后狂晃！拉到肚脐练背阔，拉到胸口把肘张开练厚中背，放回去时慢点别让铁片咣当砸。',
    '单臂绳索划船': '像启动老式割草机一样，但身子纹丝不动，拿手肘贴着腰往屁股后面捅，到顶定住半秒感受后背挤出褶子。',
    '胸托/海豹划船': '胸口死死压在垫子上，腰想偷懒借力都没门；想象后背中间夹着根铅笔，用两只手肘往后拽把铅笔夹断。',
    '坐式背肌训练器': '胸贴死垫子、肩膀压低，拿手肘往后顶到和身体齐平就停一下，别靠猛甩后背充大头。',
    '辅助引体向上': '上拉前先“沉肩”把脖子拔长，想象不是手把身子拽上去，而是拿胸口去撞横杆，下来慢放 2 秒别自由落体。',
    '引体向上': '双腿夹紧绷直别在空中蹬自行车，先压低肩膀再拿手肘往肋骨两侧狠砸，胸去贴杆。',
    '直臂下压': '胳膊微弯焊死别当三头肌下压狂弯肘！想象拿手臂当两把大扇子，把空气从头顶狠狠扇到大腿根。',
    '山羊挺身': '垫子卡在胯下面，下去时屁股往后撅感受大腿后侧拉紧，起来靠屁股夹紧顶直就行，千万别反弓成一只大虾米把腰干废。',
    '弹力带水平拉断': '像要把弹力带当场撕成两半一样往两边拽，肩膀死死压低，贴到胸口停 1 秒，圆肩瞬间原地打开。',
    // 胸部
    '上斜杠铃卧推': '凳子别调太陡不然全练到肩膀去了！沉肩把胸挺高，想象双脚踩地把后背钉在凳子上，杠铃落到锁骨下面一点再狠狠推起。',
    '史密斯上斜卧推': '凳子挪好位置让杠正好落到上胸，手腕立直别往后折成天鹅颈，下来轻点胸别砸胸反弹。',
    '上斜哑铃卧推': '低上斜 15-30° 最香！下来像要被胸撑爆一样拉深，推上去别把俩哑铃敲得当当响，想象两个大臂往中间夹。',
    '低位绳索上斜夹胸': '像端着一个超级大的脸盆斜着往锁骨前面抱，手臂别乱弯，顶峰拿上胸把两只大臂往一块挤 1 秒。',
    '杠铃卧推': '肩膀往后往下塞进屁股兜，大臂别跟身体成 90° 十字架（伤肩），夹角像箭头似的 45-60°，屁股死贴凳子别起桥太离谱。',
    '哑铃卧推': '想象两只手在把天花板撑开，沉肩挺胸慢慢落到底拉满，推上去时手肘别彻底锁死偷懒。',
    '坐姿推胸': '椅子调好让把手正对胸中下部，背死贴靠垫，手肘永远低于肩膀往前推，专心拿胸把大臂挤向中间。',
    '蝴蝶机夹胸': '想象去抱一棵大树，不是拿手掌拍苍蝇，而是拿两个胳膊肘在胸前互相靠近！大重量做完一只手一只手慢慢放，千万别双撒手把肩扯伤。',
    '高位绳索夹胸': '像在身前抱个大西瓜往小肚子前面狠狠一夹，停 1 秒挤爆下胸，放回去别让绳子把胳膊拽到后背去。',
    '双杠臂屈伸': '身子稍微往前趴一点更能炸胸！肩膀压低别缩脖子当乌龟，下到大臂平地就行，别硬撑下太深伤肩。',
    '哑铃飞鸟': '像张开翅膀抱大树，手肘角度焊死，靠胸肌把大臂拉回来，别练成卧推。',
    '内外俯卧撑': '身子绷成一块铁板别塌腰，肘别往外撇成大字，推到顶时背稍微往上拱一点还能白嫖前锯肌。',
    '俯卧撑内收': '手肘夹紧肋骨往下落，腰绷直，推起来时想象两只手要把地板往中间搓皱。',
    '释手俯卧撑': '整个人直上直下像升降机，起来时别屁股趴着胸先抬变成海豹蠕动！',
    // 肩部
    '蝴蝶机反向飞鸟': '想象你在挤地铁，用两只胳膊肘往左右斜后方把人轻轻顶开！背别死命往中间夹核桃，不然全让斜方肌抢戏了。',
    '哑铃向后飞鸟': '弯腰把背挺直，像大鸟展翅往斜后方扫出去，用轻重量慢点玩，别跟甩双截棍似的晃。',
    '后束训练': '别贪重！拿轻重量往斜后方扫，满脑子只想着肩膀后侧那块小圆球发烫，绝不耸肩。',
    '器械坐姿推肩': '肩膀别缩到耳朵里，沉住气往上顶，快到顶前留一丝弯度别锁死关节，下放慢点保住烧灼感。',
    '坐姿哑铃推肩': '大臂别死板地摊成一条直线，稍微往脸前方挪一点（约30°）肩膀瞬间舒服十倍，肋骨压住别顶腰。',
    '实力推': '站直夹紧屁股和肚子，把杠直直往天花板怼，杠过鼻子顺势把头往里一钻，杠铃停在头顶正上方最稳。',
    '绳索侧平举': '别想着往上拎包！想象你拿着绳子要把手肘往旁边三米远的墙上甩出去，肩膀死死压低，谁先耸肩谁输。',
    '哑铃侧平举': '想象两手提着水壶要把水泼向斜前方两边的墙角，手肘微微高过手腕，脖子拉长别缩着当耸肩怪。',
    '单臂扶柱绳索侧平举': '一手扒紧架子把身子往外微微挂出去 15°，绳子放手腕高度，从大腿前侧直接拉满启动，肩中束直接炸裂。',
    '绳索Y字上举': '双手交叉抓低位绳，大拇指朝后像摆“胜利 Y 字”斜着举起，脖子放松，专找背中间肩胛骨下面那块酸胀感。',
    '绳索面拉': '像拔河把绳往眉心拉，拉到底摆个健美先生“双二头展示”的骚姿势定住 1 秒，肩外旋到位，圆肩立刻舒坦。',
    '侧卧哑铃肩外旋': '侧躺胳肢窝夹块毛巾，拿个最轻的小哑铃（甚至矿泉水瓶）当雨刮器慢慢往上翻，慢放 3 秒，羽球护肩神器！',
    '俯卧Y-T-W上举': '趴凳上别贪重，空手或 1-2kg 就能让你酸到怀疑人生；全程沉肩大拇指朝上，每个字母顶峰定住 1 秒。',
    '哑铃前平举': '身子站稳别前后荡秋千，稍微斜往外一点抬到跟眼睛平齐定 1 秒，慢慢放。',
    '哑铃单侧朝前提起': '别后仰借力，抬到视线齐平像敬礼一样停 1 秒，专心感受肩前侧发酸。',
    // 臀腿
    '深蹲': '别吸肚子！先往肚子里猛吸一口气把腰腹撑成个硬气球，肋骨往下压，想象屁股后头有把矮板凳要坐上去，起来时双脚像要把地板拧开。',
    '罗马尼亚硬拉': '两手提满菜、屁股直直往后撅去把身后的门顶关上！感觉到屁股蛋和大腿后侧像拉满的橡皮筋绷紧了就立刻顶胯站直，别低头弯腰捡钱。',
    '单腿罗马尼亚硬拉': '单脚站稳像喝水鸟一样前倾折髋，屁股千万别往侧面翻开，拿后腿往墙后踹，对羽球急停稳到起飞。',
    '硬拉': '杠铃贴着迎面骨放，抓紧杠先“夹紧胳肢窝”把杠绷出响声，想象不是手把杠拔起来，而是两只脚狠狠把地球往下踩碎！',
    '保加利亚分腿蹲': '两脚左右留出宽度走铁轨（别走钢丝准晃），后脚只是借个地搭着，80% 力气全压前腿；身直炸大腿前侧，微前倾炸屁股。',
    '杠铃/史密斯臀推': '上背卡稳凳子、下巴微收盯着前方别仰头看天花板！脚跟猛蹬顶胯成一条直线，顶峰把屁股狠狠夹紧 1 秒，腰别瞎反弓。',
    '倒蹬机': '屁股和后腰死死焊在垫子上，下放时尾骨敢卷离垫子就立刻停！顶上去膝盖留一点微弯，千万别彻底蹬直反折膝盖！',
    '俯卧腿弯举': '耻骨和胯死死压进垫子里，屁股敢翘起来一厘米这组就白练！勾不勾脚看小腿抽不抽筋，慢慢放回去别砸铁片。',
    '坐姿腿屈伸': '屁股坐深靠紧，把脚踢平到顶峰硬停 1 秒感受大腿前侧抽筋般紧绷，慢放 2 秒别甩着玩。',
    '坐姿髋外展': '身子稍微往前趴一点，屁股侧面立刻酸爽加倍！往外撑开定 1 秒，慢慢合拢别让配重咣当撞。',
    '坐姿髋内收': '大腿内侧发力平稳往中间夹紧停 1 秒，放开时温柔点别扯着裆。',
    '小腿训练': '前脚掌踩稳，落到最底下时硬停 1-2 秒彻底拉满再踮高！千万别像弹簧似的上下狂抖，那全是跟腱在干活小腿在摸鱼。',
    // 核心
    '帕洛夫抗旋推': '扎稳马步，想象旁边有个熊孩子拿绳子想把你拽歪，你偏要纹丝不动把两只手笔直推出去跟它硬刚 2 秒！',
    '死虫式': '后腰死死压在垫子上连一张纸都塞不进去！对侧手脚慢慢往外伸，只要腰一拱起立刻收回来，别傻傻伸到底。',
    '卷腹': '手别抱头猛掰脖子！想象把胸口最下面的肋骨往裤腰带方向卷过去，吐光气把腹肌挤成一团定 1 秒。',
    '悬垂举腿/反向卷腹': '光甩两条大长腿全是髂腰肌在白忙活！核心是“把屁股和骨盆往上卷离垫子/卷向胸口”，慢放不甩。',
    '单侧农夫行走': '单手拎个大重哑铃，强装手里空无一物一样挺胸走直线，双肩死死端平绝不歪向任何一边！',
    '前锯肌训练': '手臂伸直往前戳，想象拿拳头把墙推远两厘米，肩膀别耸，感受腋下肋骨边上发紧。'
  };

  function getAuthoritativeTip(canonicalName) {
    if (!canonicalName) return '';
    if (AUTHORITATIVE_TIPS[canonicalName]) return AUTHORITATIVE_TIPS[canonicalName];
    const rec = RECOMMENDED_EXERCISES.find((r) => r.name === canonicalName);
    return rec ? rec.tip : '';
  }

  function getXieTip(canonicalName) {
    if (!canonicalName) return '';
    return XIE_TIPS[canonicalName] || '';
  }

  function getTipByStyle(canonicalName, style, customTips) {
    if (!canonicalName) return '';
    if (style === 'xie') {
      return getXieTip(canonicalName) || (customTips && customTips[canonicalName]) || getAuthoritativeTip(canonicalName) || '';
    }
    return (customTips && customTips[canonicalName]) || getAuthoritativeTip(canonicalName) || '';
  }

  window.FitLog.Exercises = {
    CATEGORIES,
    CATEGORY_ORDER,
    SPORTS,
    CANONICAL_RULES,
    DEFAULT_TEMPLATES,
    AUTHORITATIVE_TIPS,
    XIE_TIPS,
    RECOMMENDED_EXERCISES,
    getAuthoritativeTip,
    getXieTip,
    getTipByStyle,
    normalizeExercise,
    classifySession,
    getSessionCategories
  };
})();
