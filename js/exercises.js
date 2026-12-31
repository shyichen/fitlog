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

  window.FitLog.Exercises = {
    CATEGORIES,
    CATEGORY_ORDER,
    SPORTS,
    CANONICAL_RULES,
    DEFAULT_TEMPLATES,
    normalizeExercise,
    classifySession,
    getSessionCategories
  };
})();
