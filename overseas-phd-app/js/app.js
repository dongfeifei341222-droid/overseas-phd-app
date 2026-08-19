/**
 * 全球学位通 - 主逻辑
 */

// ===== 全局状态 =====
const App = {
  currentPage: 'list',
  currentDetailId: null,
  profile: loadProfile(),
  favorites: loadFavorites(),
  matchResults: null,
  filters: { country: 'all', tier: 'all', search: '' },
  projFilters: { degreeLevel: 'phd', fundingType: 'all', field: 'all' },
  projects: [],  // 从 DataManager 加载
};

// 资助类型映射（用于卡片标签和图标显示）
const FUNDING_TYPE_MAP = {
  job:           { icon: '💼', label: '岗位制全薪', short: '岗位制' },
  fellowship:    { icon: '🎓', label: '全额奖学金', short: '全额奖' },
  ta_ra:         { icon: '📚', label: 'TA/RA助研助教', short: 'TA/RA' },
  compete:       { icon: '🏆', label: '竞争性奖学金', short: '竞争性' },
  tuition_waiver:{ icon: '💸', label: '学费减免', short: '学费减免' },
  self:          { icon: '💰', label: '自费/无奖学金', short: '自费' },
};

// 研究领域分组（用于动态生成筛选chips）
const FIELD_GROUPS = [
  { label: '💻 计算机/信息', fields: ['计算机科学','人工智能','机器学习','计算机视觉','软件工程','数据科学','信息系统','人机交互','量子计算'] },
  { label: '⚙️ 工程技术', fields: ['电子工程','计算机工程','机械工程','力学','土木工程','化学工程','海事工程','航空航天工程','材料科学','生物医学工程','环境工程','机器人'] },
  { label: '🔬 自然科学', fields: ['数学','统计学','物理学','化学','生物学','地球科学'] },
  { label: '🧬 生命科学/医学', fields: ['医学','药学','公共卫生','兽医学','神经科学','农学'] },
  { label: '📊 商科/经管', fields: ['商科','经济学','金融学','管理学','会计学','市场营销'] },
  { label: '🌐 社科', fields: ['社会科学','社会学','政治学','心理学','教育学','法学'] },
  { label: '📖 人文', fields: ['人文学科','历史学','文学','语言学','哲学','艺术学','建筑学'] },
  { label: '🔀 交叉', fields: ['交叉学科'] },
];

// ===== 本地存储 =====
function loadProfile() {
  try { return JSON.parse(localStorage.getItem('phd_profile')) || null; } catch(e) { return null; }
}
function saveProfile(p) { localStorage.setItem('phd_profile', JSON.stringify(p)); App.profile = p; }
function loadFavorites() {
  try { return JSON.parse(localStorage.getItem('phd_favorites')) || []; } catch(e) { return []; }
}
function saveFavorites() { localStorage.setItem('phd_favorites', JSON.stringify(App.favorites)); }

// ===== 工具函数 =====
function $(sel) { return document.querySelector(sel); }
function $$(sel) { return document.querySelectorAll(sel); }
function showToast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2000);
}
function getUniById(id) { return UNIVERSITY_DATA.find(u => u.id === id); }
function getLogoText(shortName) {
  // 取前2个字母
  return shortName.substring(0, 2).toUpperCase();
}

// ===== 页面路由 =====
function navigateTo(page, param) {
  if (page === 'detail') {
    App.currentDetailId = param;
    renderDetail(param);
    $('#page-detail').classList.add('active');
    $('#page-detail').classList.add('slide-in');
    setTimeout(() => $('#page-detail').classList.remove('slide-in'), 300);
  }
}
function navigateBack() {
  $('#page-detail').classList.remove('active');
}
function switchTab(tab) {
  App.currentPage = tab;
  $$('.tab-page').forEach(p => p.classList.remove('active'));
  $('#page-' + tab).classList.add('active');
  $$('.tab-item').forEach(t => t.classList.remove('active'));
  $('#tab-' + tab).classList.add('active');
  if (tab === 'projects') renderProjects();
  if (tab === 'profile') renderProfile();
}

// ===== 院校库列表渲染 =====
function getFilteredUnis() {
  let list = [...UNIVERSITY_DATA];
  // 国家筛选
  if (App.filters.country !== 'all') {
    list = list.filter(u => u.country === App.filters.country);
  }
  // 档次筛选
  if (App.filters.tier !== 'all') {
    switch(App.filters.tier) {
      case 'top10': list = list.filter(u => u.qs2025 <= 10); break;
      case 'top30': list = list.filter(u => u.qs2025 <= 30); break;
      case 'top50': list = list.filter(u => u.qs2025 <= 50); break;
      case 'ivy': list = list.filter(u => u.tier.includes('常春藤') || u.tier.includes('G5')); break;
      case 'public': list = list.filter(u => u.type === '公立'); break;
    }
  }
  // 搜索
  if (App.filters.search) {
    const q = App.filters.search.toLowerCase();
    list = list.filter(u =>
      u.nameCn.includes(App.filters.search) ||
      u.nameEn.toLowerCase().includes(q) ||
      u.shortName.toLowerCase().includes(q) ||
      u.phdFields.some(f => f.includes(App.filters.search))
    );
  }
  // 按QS排名排序
  list.sort((a, b) => a.qs2025 - b.qs2025);
  return list;
}

function renderList() {
  const list = getFilteredUnis();
  const container = $('#uni-list');
  if (list.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div><div class="empty-text">没有找到匹配的院校<br>试试调整筛选条件</div></div>`;
    return;
  }
  container.innerHTML = list.map(u => `
    <div class="uni-card fade-in" onclick="navigateTo('detail','${u.id}')">
      <div class="uni-card-header">
        <div class="uni-logo" style="background:${u.color}">${getLogoText(u.shortName)}</div>
        <div class="uni-info">
          <div class="uni-name-cn">${u.nameCn}</div>
          <div class="uni-name-en">${u.shortName} · ${u.country}</div>
          <div class="uni-location">${u.city}</div>
        </div>
      </div>
      <div class="rank-badges">
        <span class="rank-badge qs"><span class="rank-label">QS</span>#${u.qs2025}</span>
        <span class="rank-badge the"><span class="rank-label">THE</span>#${u.the2025}</span>
        <span class="rank-badge usnews"><span class="rank-label">USN</span>#${u.usnews}</span>
      </div>
      <div class="uni-tags">
        ${u.funding.includes('全') || u.funding.includes('岗位') ? '<span class="tag funding">' + u.funding + '</span>' : '<span class="tag default">' + u.funding + '</span>'}
        ${u.tags.map(t => `<span class="tag default">${t}</span>`).join('')}
      </div>
    </div>
  `).join('');
  $('#list-count').textContent = list.length;
}

// ===== 筛选器交互 =====
function setupFilters() {
  // 国家筛选
  $('#filter-country').addEventListener('click', e => {
    if (e.target.classList.contains('chip')) {
      $$('#filter-country .chip').forEach(c => c.classList.remove('active'));
      e.target.classList.add('active');
      App.filters.country = e.target.dataset.value;
      renderList();
    }
  });
  // 档次筛选
  $('#filter-tier').addEventListener('click', e => {
    if (e.target.classList.contains('chip')) {
      $$('#filter-tier .chip').forEach(c => c.classList.remove('active'));
      e.target.classList.add('active');
      App.filters.tier = e.target.dataset.value;
      renderList();
    }
  });
  // 搜索
  $('#search-input').addEventListener('input', e => {
    App.filters.search = e.target.value.trim();
    renderList();
  });
}

// ===== 院校详情渲染 =====
function renderDetail(id) {
  const u = getUniById(id);
  if (!u) return;
  $('#detail-title').textContent = u.shortName;

  // 计算排名条宽度（排名越小条越长，#1=100%，#100=20%）
  const rankWidth = (rank) => Math.max(15, Math.min(100, 100 - (rank - 1) * 0.8));

  const isFav = App.favorites.includes(id);

  $('#detail-content').innerHTML = `
    <!-- Hero -->
    <div class="detail-hero" style="--uni-color:${u.color}; background: linear-gradient(135deg, ${u.color}, ${shadeColor(u.color, -25)})">
      <div class="hero-short">${getLogoText(u.shortName)}</div>
      <div class="hero-name-cn">${u.nameCn}</div>
      <div class="hero-name-en">${u.nameEn}</div>
      <div class="hero-meta">
        <span>📍 ${u.city}</span>
        <span>🏫 ${u.type}</span>
        <span>⭐ ${u.tier}</span>
      </div>
    </div>

    <!-- 简介 -->
    <div class="detail-section fade-in">
      <div class="detail-section-title"><span class="icon">📖</span>学校简介</div>
      <div class="detail-desc">${u.desc}</div>
    </div>

    <!-- 排名对比 -->
    <div class="detail-section fade-in">
      <div class="detail-section-title"><span class="icon">🏆</span>世界排名</div>
      <div class="rank-compare">
        <div class="rank-row">
          <span class="rank-source">QS 2025</span>
          <div class="rank-bar-bg"><div class="rank-bar-fill qs" style="width:${rankWidth(u.qs2025)}%">#${u.qs2025}</div></div>
        </div>
        <div class="rank-row">
          <span class="rank-source">THE 2025</span>
          <div class="rank-bar-bg"><div class="rank-bar-fill the" style="width:${rankWidth(u.the2025)}%">#${u.the2025}</div></div>
        </div>
        <div class="rank-row">
          <span class="rank-source">US News</span>
          <div class="rank-bar-bg"><div class="rank-bar-fill usnews" style="width:${rankWidth(u.usnews)}%">#${u.usnews}</div></div>
        </div>
      </div>
    </div>

    <!-- PhD领域 -->
    <div class="detail-section fade-in">
      <div class="detail-section-title"><span class="icon">🔬</span>PhD开设领域</div>
      <div class="field-tags">
        ${u.phdFields.map(f => `<span class="field-tag">${f}</span>`).join('')}
      </div>
    </div>

    <!-- 申请要求清单 -->
    <div class="detail-section fade-in">
      <div class="detail-section-title"><span class="icon">📋</span>申请要求清单</div>
      <div class="req-list">
        <div class="req-item">
          <div class="req-icon gpa">📊</div>
          <div class="req-content">
            <div class="req-label">GPA要求</div>
            <div class="req-value">${u.req.gpa}+ / 4.0</div>
            <div class="req-note">${u.req.gpaNote}</div>
          </div>
        </div>
        <div class="req-item">
          <div class="req-icon lang">🌐</div>
          <div class="req-content">
            <div class="req-label">语言成绩</div>
            <div class="req-value">TOEFL ${u.req.toefl}+ / IELTS ${u.req.ielts}+</div>
            <div class="req-note">TOEFL: ${u.req.toeflNote}<br>IELTS: ${u.req.ieltsNote}</div>
          </div>
        </div>
        <div class="req-item">
          <div class="req-icon gre">📝</div>
          <div class="req-content">
            <div class="req-label">GRE要求</div>
            <div class="req-value">${u.req.gre}</div>
            <div class="req-note">${u.req.greNote}</div>
          </div>
        </div>
        <div class="req-item">
          <div class="req-icon research">🔬</div>
          <div class="req-content">
            <div class="req-label">科研要求</div>
            <div class="req-value">${u.req.research}</div>
          </div>
        </div>
        <div class="req-item">
          <div class="req-icon rec">✉️</div>
          <div class="req-content">
            <div class="req-label">推荐信</div>
            <div class="req-value">${u.req.recLetter}封</div>
            <div class="req-note">${u.req.recNote}</div>
          </div>
        </div>
        <div class="req-item">
          <div class="req-icon sop">📄</div>
          <div class="req-content">
            <div class="req-label">个人陈述</div>
            <div class="req-value">${u.req.sop}</div>
            <div class="req-note">${u.req.sopNote}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 奖学金与资助 -->
    <div class="detail-section fade-in">
      <div class="detail-section-title"><span class="icon">💰</span>奖学金与资助</div>
      <div class="funding-card">
        <div class="funding-title">🎓 ${u.funding}</div>
        <div class="funding-detail">${u.fundingDetail}</div>
      </div>
    </div>

    <!-- 申请信息 -->
    <div class="detail-section fade-in">
      <div class="detail-section-title"><span class="icon">📅</span>申请信息</div>
      <div class="info-row"><span class="info-label">申请截止</span><span class="info-value">${u.deadline}</span></div>
      <div class="info-row"><span class="info-label">录取率</span><span class="info-value">${u.admitRate}</span></div>
    </div>

    <!-- 申请建议 -->
    <div class="detail-section fade-in">
      <div class="detail-section-title"><span class="icon">💡</span>申请建议</div>
      <div class="tips-card">
        <div class="tips-title">✏️ 跨学科申请提示</div>
        <div class="tips-content">${u.tips}</div>
      </div>
    </div>

    <!-- 操作按钮 -->
    <div style="display:flex; gap:10px; margin-bottom:20px;">
      <a href="${u.website}" target="_blank" class="website-btn" style="flex:1;">🔗 访问官网</a>
      <button class="website-btn" style="flex:1; ${isFav ? 'background:#E03131;' : 'background:#868E96;'}" onclick="toggleFav('${u.id}')">
        ${isFav ? '❤️ 已收藏' : '🤍 收藏'}
      </button>
    </div>

    <div style="text-align:center; padding:8px 0 20px; font-size:11px; color:#adb5bd;">
      数据基于2024-2025年公开榜单与各校官网信息整理<br>仅供参考，请以官网最新信息为准
    </div>
  `;
  $('#detail-content').scrollTop = 0;
}

function toggleFav(id) {
  const idx = App.favorites.indexOf(id);
  if (idx >= 0) {
    App.favorites.splice(idx, 1);
    showToast('已取消收藏');
  } else {
    App.favorites.push(id);
    showToast('已加入收藏');
  }
  saveFavorites();
  renderDetail(id); // 重新渲染详情页更新按钮
}

// ===== 颜色工具 =====
function shadeColor(color, percent) {
  let R = parseInt(color.substring(1,3),16);
  let G = parseInt(color.substring(3,5),16);
  let B = parseInt(color.substring(5,7),16);
  R = Math.max(0, Math.min(255, R + (R * percent / 100)));
  G = Math.max(0, Math.min(255, G + (G * percent / 100)));
  B = Math.max(0, Math.min(255, B + (B * percent / 100)));
  return "#" + Math.round(R).toString(16).padStart(2,'0') + Math.round(G).toString(16).padStart(2,'0') + Math.round(B).toString(16).padStart(2,'0');
}

// ===== 院校声望数据库（补充 UNIVERSITY_DATA 之外的机构排名信息）=====
const INST_REPUTATION = {
  // 比利时
  'KU Leuven': { qs: 63, the: 45, tier: '欧洲顶尖研究型大学', note: '比利时第一，IMEC微电子研究中心所在地，欧洲理工强校' },
  // 荷兰
  'Leiden University': { qs: 141, the: 77, tier: '欧洲顶尖研究型大学', note: '荷兰最古老的大学，天文、法学、医学强校' },
  'Eindhoven University of Technology (TU/e)': { qs: 136, the: 168, tier: '欧洲顶尖理工', note: '荷兰理工四杰之一，与ASML紧密合作' },
  'University of Groningen': { qs: 159, the: 79, tier: '世界Top200名校', note: '荷兰第二古老大学，能源研究突出' },
  // 葡萄牙
  'Instituto Superior Tecnico (IST)': { qs: null, the: null, tier: '葡萄牙顶尖理工', note: '葡萄牙最顶尖的工程学院，信息技术和航空航天见长' },
  'Instituto Superior Tecnico (IST-ID)': { qs: null, the: null, tier: '葡萄牙顶尖理工', note: '葡萄牙最顶尖的工程学院' },
  // 奥地利
  'Graz University of Technology (TU Graz)': { qs: 380, the: null, tier: '奥地利顶尖理工', note: '奥地利第二大技术大学，汽车工程和信息学见长' },
  'Johannes Kepler University (JKU)': { qs: 472, the: null, tier: '奥地利知名大学', note: '以人工智能和量子计算研究闻名' },
  // 英国
  'University of Southampton': { qs: 80, the: 97, tier: '世界Top100名校', note: '英国罗素集团，电子工程和计算机全英顶尖' },
  'Durham University': { qs: 89, the: 161, tier: '世界Top100名校', note: '英国罗素集团，物理学和天文学强校' },
  'University of Bristol': { qs: 54, the: 78, tier: '世界Top60名校', note: '英国罗素集团，工程和理学顶尖' },
  'Cardiff University': { qs: 186, the: 190, tier: '世界Top200名校', note: '英国罗素集团，新闻学和医学见长' },
  'Newcastle University': { qs: 129, the: 168, tier: '世界Top150名校', note: '英国罗素集团，医学和可持续发展研究突出' },
  'University of York': { qs: 184, the: 147, tier: '世界Top200名校', note: '英国罗素集团，考古学和心理学见长' },
  'Lancaster University': { qs: 141, the: 155, tier: '世界Top150名校', note: '英国顶尖大学，管理学和语言学全英前列' },
  'Queen Mary University of London': { qs: 120, the: 110, tier: '世界Top150名校', note: '英国罗素集团，医学和法学强校' },
  'University of Birmingham': { qs: 80, the: 91, tier: '世界Top100名校', note: '英国罗素集团，工科和商科见长' },
  'University of Dundee': { qs: 418, the: 201, tier: '世界Top500名校', note: '苏格兰顶尖大学，生命科学和医学研究突出' },
  'Brunel University of London': { qs: 342, the: null, tier: '世界Top400名校', note: '伦敦名校，工程设计和商科见长' },
  'University of Reading': { qs: 172, the: 201, tier: '世界Top200名校', note: '英国顶尖大学，气象学和农学全英第一' },
  'University of Surrey': { qs: 285, the: 201, tier: '世界Top300名校', note: '英国名校，通信工程和酒店管理见长' },
  'Aston University': { qs: 423, the: 251, tier: '世界Top500名校', note: '英国名校，商科和工程专业突出' },
  'Bangor University': { qs: 474, the: 301, tier: '世界Top500名校', note: '威尔士名校，海洋科学和心理学见长' },
  'SOAS University of London': { qs: 508, the: 401, tier: '世界知名大学', note: '伦敦大学亚非学院，区域研究和人类学全球顶尖' },
  'University of Huddersfield': { qs: null, the: 401, tier: '英国新兴大学', note: '教育学和音乐专业突出' },
  'Sheffield Hallam University': { qs: null, the: null, tier: '英国应用型大学', note: '设计、工程和教育为优势专业' },
  // 加拿大
  'Dalhousie University': { qs: 275, the: 301, tier: '世界Top300名校', note: '加拿大U15研究型大学联盟成员，海洋科学和医学突出' },
  // 新西兰
  'Victoria University of Wellington': { qs: 244, the: 401, tier: '世界Top300名校', note: '新西兰首都大学，法学和创意写作见长' },
  'University of Canterbury': { qs: 261, the: 401, tier: '世界Top300名校', note: '新西兰名校，工程和林业突出' },
  // 澳大利亚
  'Curtin University': { qs: 174, the: 201, tier: '世界Top200名校', note: '澳大利亚名校，采矿工程全球前列' },
  // 中国香港
  'The Hong Kong University of Science and Technology (HKUST)': { qs: 47, the: 64, tier: '世界Top50名校', note: '亚洲顶尖，商科和工程全球知名' },
  'The Hong Kong University of Science and Technology': { qs: 47, the: 64, tier: '世界Top50名校', note: '亚洲顶尖，商科和工程全球知名' },
  'Hong Kong Baptist University (HKBU)': { qs: 252, the: 501, tier: '世界Top300名校', note: '香港名校，传媒和中医学见长' },
  'Hong Kong Baptist University': { qs: 252, the: 501, tier: '世界Top300名校', note: '香港名校，传媒和中医学见长' },
  'Hong Kong Baptist University (HKBU) School of Business': { qs: 252, the: 501, tier: '世界Top300名校', note: '香港浸会大学商学院，AACSB认证' },
  // 沙特阿拉伯
  'King Abdullah University of Science and Technology': { qs: null, the: null, tier: '中东顶尖研究型大学', note: 'KAUST，资金充裕，师资顶尖，国际化学术环境' },
  // 芬兰
  'Tampere University': { qs: 462, the: 351, tier: '世界Top500名校', note: '芬兰名校，信息技术和人机交互研究突出' },
  'Hanken School of Economics': { qs: null, the: 401, tier: '北欧知名商学院', note: '芬兰顶尖商学院，AACSB认证' },
  // 爱沙尼亚
  'University of Tartu, Institute of Molecular and Cell Biology': { qs: 358, the: null, tier: '世界Top400名校', note: '爱沙尼亚最古老大学，分子生物学研究活跃' },
  // 挪威
  'University of Bergen': { qs: 291, the: 201, tier: '世界Top300名校', note: '挪威顶尖大学，海洋研究和气候研究突出' },
  // 波兰
  'University of Warsaw': { qs: 258, the: 601, tier: '世界Top300名校', note: '波兰最大且最知名的大学' },
  'University of Wroclaw': { qs: 359, the: 601, tier: '世界Top400名校', note: '波兰名校，物理和天文研究传统深厚' },
  'Maria Curie-Sklodowska University': { qs: null, the: null, tier: '波兰知名大学', note: '以居里夫人命名，人文社科和理学并重' },
  // 瑞典
  'Lulea University of Technology': { qs: 391, the: 351, tier: '世界Top400名校', note: '瑞典理工名校，采矿和冶金工程突出' },
  // 爱尔兰
  'Maynooth University': { qs: null, the: 501, tier: '爱尔兰国立大学', note: '爱尔兰最年轻的国立大学，计算机和心理学见长' },
  // 美国
  'Illinois Institute of Technology': { qs: 489, the: 351, tier: '世界Top500名校', note: '芝加哥名校，工程和建筑专业突出' },
  'Heriot-Watt University Dubai': { qs: 256, the: 351, tier: '世界Top300名校', note: '赫瑞瓦特大学迪拜校区，石油工程和精算见长' },
  // 土耳其
  'Eastern Mediterranean University': { qs: null, the: null, tier: '北塞浦路斯最大大学', note: '国际化学术环境，工程和旅游管理专业' },
  // 西班牙
  'Universidade de Aveiro': { qs: 359, the: null, tier: '世界Top400名校', note: '葡萄牙名校，材料科学和环境工程突出' },
  'Nova School of Business and Economics': { qs: null, the: null, tier: '葡萄牙顶尖商学院', note: '三皇冠认证商学院，金融和管理学见长' },
  // 意大利
  'ISM University of Management and Economics': { qs: null, the: null, tier: '立陶宛顶尖商学院', note: '波罗的海地区知名商学院' },
  'EADA Business School': { qs: null, the: null, tier: '西班牙知名商学院', note: '巴塞罗那商学院，企业培训项目见长' },
  // 研究机构
  'CNRS - Institut des Sciences Analytiques et de Physico-Chimie (IPREM)': { qs: null, the: null, tier: '法国国家科研中心', note: 'CNRS是欧洲最大的基础研究机构，分析化学领域研究' },
  'CNRS - Laboratoire de Physique de l': { qs: null, the: null, tier: '法国国家科研中心', note: 'CNRS旗下物理实验室，凝聚态物理研究' },
  'CNRS - Institut de Chimie Moleculaire de Reims': { qs: null, the: null, tier: '法国国家科研中心', note: 'CNRS旗下分子化学研究所' },
  'LNEC': { qs: null, the: null, tier: '葡萄牙国家实验室', note: '葡萄牙国家土木工程实验室，基础设施研究权威' },
  'Centro de Computacao Grafica (CCG)': { qs: null, the: null, tier: '葡萄牙研究机构', note: '计算机图形和可视化研究中心' },
  'Leibniz-Institute for Plant Genetics and Crop Plant Research (IPK)': { qs: null, the: null, tier: '德国莱布尼茨学会', note: '德国顶级植物遗传研究机构，莱布尼茨学会成员' },
  'CCMAR - Centre of Marine Sciences, University of Algarve': { qs: null, the: null, tier: '葡萄牙海洋研究中心', note: '阿尔加维大学海洋科学中心，海洋生物学研究' },
  'Fundacion Investigacion Biomedica del Hospital de la Princesa': { qs: null, the: null, tier: '西班牙生物医学研究机构', note: '马德里公主医院生物医学研究基金会' },
  'Institute of Construction and Architecture, SAS': { qs: null, the: null, tier: '斯洛伐克科学院', note: '斯洛伐克科学院建筑与结构研究所' },
  'Ghent University (with RWTH Aachen University)': { qs: 169, the: 115, tier: '世界Top200名校', note: '根特大学与亚琛工业大学联合项目，两校均为欧洲顶尖理工' },
  'Ghent University, Faculty of Bioscience Engineering': { qs: 169, the: 115, tier: '世界Top200名校', note: '根特大学生物科学工程学院，农业和环境科学顶尖' },
  'University of A Coruna (UDC NAVANTIA Joint Research Centre)': { qs: null, the: null, tier: '西班牙研究机构', note: '拉科鲁尼亚大学与纳凡提亚造船厂联合研究中心' },
  'Vall d': { qs: null, the: null, tier: '西班牙医学研究所', note: '巴塞罗那瓦尔德希布伦研究所，医学研究机构' },
  'University of Veterinary Medicine Vienna': { qs: null, the: null, tier: '奥地利兽医顶尖学府', note: '维也纳兽医大学，欧洲历史最悠久的兽医院校之一' },
  'Free University of Bozen-Bolzano (with University of Trento)': { qs: null, the: 351, tier: '意大利知名大学', note: '博尔扎诺自由大学与特伦托大学联合项目' },
  'Free University of Bozen-Bolzano / University of Trento': { qs: null, the: 351, tier: '意大利知名大学', note: '博尔扎诺自由大学与特伦托大学联合项目' },
  'School for International Training (SIT)': { qs: null, the: null, tier: '美国国际教育机构', note: 'SIT，全球知名的国际教育组织' },
};

// 获取机构声望信息
function getInstitutionReputation(institutionEn, institutionCn) {
  // 1. 先查 UNIVERSITY_DATA
  const uniMatch = UNIVERSITY_DATA.find(u =>
    u.nameEn === institutionEn ||
    u.nameCn === institutionCn ||
    u.shortName === institutionEn ||
    institutionEn.includes(u.shortName) ||
    institutionEn.includes(u.nameEn)
  );
  if (uniMatch) {
    return {
      qs: uniMatch.qs2025,
      the: uniMatch.the2025,
      usnews: uniMatch.usnews,
      tier: uniMatch.tier,
      note: uniMatch.desc,
      matched: true
    };
  }
  // 2. 查 INST_REPUTATION
  if (INST_REPUTATION[institutionEn]) {
    return { ...INST_REPUTATION[institutionEn], usnews: null, matched: true };
  }
  // 3. 模糊匹配
  for (const [key, val] of Object.entries(INST_REPUTATION)) {
    if (institutionEn.includes(key) || key.includes(institutionEn)) {
      return { ...val, usnews: null, matched: true };
    }
  }
  // 4. 未找到
  return { qs: null, the: null, usnews: null, tier: '研究机构/院校', note: '该机构排名信息暂未收录，建议查看项目原文了解详情', matched: false };
}

// 按资助类型生成标准申请要求
function getProjectRequirements(p) {
  const ft = p.fundingType;
  const field = p.field;
  const isMaster = p.degreeLevel === 'master';

  // 基础要求模板
  const templates = {
    job: {
      degree: '相关领域硕士学历（部分职位接受优秀本科生）',
      language: '英语流利（通常需IELTS 6.5+/TOEFL 90+，非英语国家可能需当地语言）',
      research: '有与课题相关的研究经历，能展示具体技术能力',
      documents: 'CV + 动机信（Cover Letter）+ 2-3封推荐信 + 学位成绩单',
      notes: '岗位制类似求职申请，需针对具体课题展示匹配度。获得后即为大学正式员工，享受工资和福利。'
    },
    fellowship: isMaster ? {
      degree: '本科学历（部分项目要求相关学科背景）',
      language: 'IELTS 6.5+/TOEFL 90+（部分顶尖项目要求7.0+/100+）',
      research: '有学术潜力，优秀者有科研经历更佳',
      documents: '在线申请表 + 成绩单 + 个人陈述（SOP）+ 2封推荐信',
      notes: '全额奖学金硕士竞争激烈，建议提前准备申请材料并关注截止日期。'
    } : {
      degree: '本科或硕士学历（视项目要求）',
      language: 'IELTS 6.5+/TOEFL 90+（部分顶尖项目要求7.0+/100+）',
      research: '有科研经历，优秀者有论文发表更佳',
      documents: '在线申请表 + 成绩单 + 个人陈述（SOP）+ 2-3封推荐信 + 研究计划书',
      notes: '全额奖学金竞争激烈，建议提前联系潜在导师并精心准备研究计划。'
    },
    compete: isMaster ? {
      degree: '本科学历（部分项目接受专科+工作经验）',
      language: 'IELTS 6.0+/TOEFL 80+',
      research: '有相关实习或项目经历者优先',
      documents: '学校标准申请材料 + 奖学金申请文书 + 推荐信',
      notes: '竞争性奖学金需单独申请，截止日期通常早于普通申请。建议同时申请多个奖学金。'
    } : {
      degree: '本科或硕士学历',
      language: 'IELTS 6.5+/TOEFL 85+',
      research: '有科研经历者优先',
      documents: '学校标准申请材料 + 奖学金申请文书 + 推荐信',
      notes: '竞争性奖学金需单独申请，截止日期通常早于普通申请。建议同时申请多个奖学金。'
    },
    ta_ra: {
      degree: '已被PhD项目录取或在读',
      language: '英语流利（教学助理需更高口语要求）',
      research: '具备助教/助研所需的专业技能',
      documents: 'TA/RA申请表 + 推荐信 + 相关技能证明',
      notes: 'TA/RA通常在入学后申请，通过教学或科研工作获得学费减免和生活津贴。'
    },
    tuition_waiver: isMaster ? {
      degree: '本科学历，符合学校硕士录取要求',
      language: 'IELTS 6.0+/TOEFL 80+',
      research: '满足院系基本要求',
      documents: '学校标准硕士申请材料',
      notes: '学费减免不含生活费，需自行解决生活资助。欧洲公立大学学费本就较低。'
    } : {
      degree: '符合学校PhD录取要求',
      language: 'IELTS 6.0+/TOEFL 80+',
      research: '满足院系基本要求',
      documents: '学校标准PhD申请材料',
      notes: '学费减免不含生活费，需自行解决生活资助（可申请RA/TA补充）。'
    },
    self: isMaster ? {
      degree: '本科学历，符合学校硕士录取要求',
      language: 'IELTS 6.0+/TOEFL 80+',
      research: '有基本学习能力，部分项目需相关背景',
      documents: '学校标准硕士申请材料 + 个人陈述',
      notes: '需自行承担全部学费和生活费。建议优先寻找有奖学金的项目，或选择学费较低的国家（如德国、比利时）。'
    } : {
      degree: '符合学校PhD录取要求',
      language: 'IELTS 6.0+/TOEFL 80+',
      research: '有基本研究能力，需找到愿意接收的导师',
      documents: '学校标准PhD申请材料 + 导师同意函',
      notes: '需自行承担全部学费和生活费。建议优先寻找有资助的项目，或在入学后争取RA/TA。'
    }
  };

  const base = templates[ft] || templates.compete;

  // 领域特殊要求
  const fieldNotes = {
    '计算机科学': '需展示编程能力和项目经验，可能需提交代码作品集',
    '人工智能': '需有机器学习/深度学习基础，了解主流框架',
    '医学': '部分临床方向需有行医执照或临床经历',
    '兽医学': '需有兽医相关学位和执业经历',
    '法学': '部分项目要求LSAT或当地法律背景',
    '建筑学': '通常需提交作品集',
    '艺术学': '需提交作品集或创作陈述',
    '心理学': '部分方向需有临床心理学背景',
  };

  const extraNote = fieldNotes[field] || '';

  return {
    ...base,
    extraNote
  };
}

// ===== PhD项目/职位渲染 =====
function getFilteredProjects() {
  let list = [...App.projects];
  if (App.projFilters.degreeLevel !== 'all') {
    list = list.filter(p => p.degreeLevel === App.projFilters.degreeLevel);
  }
  if (App.projFilters.fundingType !== 'all') {
    list = list.filter(p => p.fundingType === App.projFilters.fundingType);
  }
  if (App.projFilters.field !== 'all') {
    list = list.filter(p => p.field === App.projFilters.field || (p.fieldDetail && p.fieldDetail.includes(App.projFilters.field)));
  }
  // 有截止日期的按紧急程度排序，无截止日期的排后面
  list.sort((a, b) => {
    return new Date(a.deadline || '2099-12-31') - new Date(b.deadline || '2099-12-31');
  });
  return list;
}

function renderProjects() {
  const list = getFilteredProjects();
  const container = $('#project-list');

  // 紧急截止提示
  const urgent = App.projects.filter(p => {
    const u = getDeadlineUrgency(p.deadline);
    return u === 'urgent';
  });
  const noticeEl = $('#proj-urgent-notice');
  if (urgent.length > 0) {
    noticeEl.innerHTML = `
      <div style="background:linear-gradient(135deg,#FFF5F5,#FFE3E3); border-radius:10px; padding:10px 14px; margin-bottom:10px; border-left:3px solid #E03131;">
        <div style="font-size:12px; color:#E03131; font-weight:600;">⚠️ ${urgent.length}个项目即将截止！</div>
        <div style="font-size:11px; color:#C92A2A; margin-top:2px;">${urgent.map(p => p.titleCn).slice(0,2).join('、')}${urgent.length > 2 ? '等' : ''}</div>
      </div>`;
  } else {
    noticeEl.innerHTML = '';
  }

  if (list.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div><div class="empty-text">没有找到匹配的项目<br>试试调整筛选条件</div></div>`;
    $('#proj-count').textContent = 0;
    return;
  }

  container.innerHTML = list.map(p => renderProjectCard(p)).join('');
  $('#proj-count').textContent = list.length;
}

function renderProjectCard(p) {
  const urgency = getDeadlineUrgency(p.deadline);
  const urgencyColors = {
    urgent: { bg: '#FFF5F5', text: '#E03131', label: '🔴 紧急' },
    soon: { bg: '#FFF9DB', text: '#B8810C', label: '🟡 即将截止' },
    normal: { bg: '#E6FCF5', text: '#0B7A5B', label: '🟢 正常' },
    unknown: { bg: '#F5F5F5', text: '#868E96', label: '滚动招生' },
    expired: { bg: '#F5F5F5', text: '#868E96', label: '已截止' },
  };
  const uc = urgencyColors[urgency] || urgencyColors.unknown;
  const ftMap = FUNDING_TYPE_MAP[p.fundingType] || FUNDING_TYPE_MAP.compete;
  const degreeIcon = p.degreeLevel === 'master' ? '📜' : '🎓';
  const degreeLabel = p.degreeLevel === 'master' ? '硕士' : 'PhD';

  return `
    <div class="proj-card fade-in" onclick="navigateToProject('${p.id}')">
      <div class="proj-card-header">
        <div class="proj-type-badge ${p.fundingType}">${ftMap.icon}</div>
        <div class="proj-info">
          <div class="proj-title">${degreeIcon} ${p.titleCn}</div>
          <div class="proj-title-en">${p.title}</div>
        </div>
      </div>
      <div class="proj-meta">
        <span class="proj-meta-item">🏫 ${p.institutionCn}</span>
        <span class="proj-meta-item">📍 ${p.country} · ${p.city}</span>
      </div>
      <div class="proj-field-tags">
        <span class="proj-field-tag">${p.field}</span>
        <span class="proj-field-tag">${p.fieldDetail}</span>
      </div>
      <div class="proj-bottom">
        <div class="proj-deadline" style="background:${uc.bg}; color:${uc.text};">
          ${uc.label} ${p.deadlineText}
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <span style="background:#E7EFFF; color:#3B5BDB; padding:2px 8px; border-radius:6px; font-size:10px; font-weight:600;">${degreeLabel}</span>
          <span class="proj-type ${p.fundingType}">${ftMap.short}</span>
        </div>
      </div>
      <div class="proj-desc">${p.desc}</div>
      <div class="proj-source">点击查看详情 →</div>
    </div>
  `;
}

function setupProjectFilters() {
  // 动态生成研究领域chips（按分组）
  const fieldChipsContainer = $('#proj-field-chips');
  let chipsHtml = '<span class="chip active" data-value="all">全部</span>';
  FIELD_GROUPS.forEach(group => {
    chipsHtml += `<div class="field-group-label">${group.label}</div>`;
    group.fields.forEach(f => {
      chipsHtml += `<span class="chip" data-value="${f}">${f}</span>`;
    });
  });
  fieldChipsContainer.innerHTML = chipsHtml;

  // 资助类型筛选
  $('#proj-filter-type').addEventListener('click', e => {
    if (e.target.classList.contains('chip')) {
      $$('#proj-filter-type .chip').forEach(c => c.classList.remove('active'));
      e.target.classList.add('active');
      App.projFilters.fundingType = e.target.dataset.value;
      renderProjects();
    }
  });
  // 领域筛选
  $('#proj-filter-field').addEventListener('click', e => {
    if (e.target.classList.contains('chip')) {
      $$('#proj-filter-field .chip').forEach(c => c.classList.remove('active'));
      e.target.classList.add('active');
      App.projFilters.field = e.target.dataset.value;
      renderProjects();
    }
  });
}

// ===== 项目详情页渲染 =====
function navigateToProject(projectId) {
  const p = App.projects.find(x => x.id === projectId);
  if (!p) return;
  App.currentDetailId = projectId;
  App.detailMode = 'project';
  renderProjectDetail(p);
  const detailPage = $('#page-detail');
  detailPage.style.display = 'flex';
  detailPage.classList.add('slide-in');
  detailPage.querySelector('.content').scrollTop = 0;
  setTimeout(() => detailPage.classList.remove('slide-in'), 300);
}

function renderProjectDetail(p) {
  const ftMap = FUNDING_TYPE_MAP[p.fundingType] || FUNDING_TYPE_MAP.compete;
  const urgency = getDeadlineUrgency(p.deadline);
  const urgencyInfo = {
    urgent: { color: '#E03131', label: '⚠️ 紧急', desc: '截止日期临近，请尽快申请！' },
    soon: { color: '#B8810C', label: '🟡 即将截止', desc: '截止日期不足一个月，抓紧准备' },
    normal: { color: '#0B7A5B', label: '🟢 时间充裕', desc: '截止日期尚远，可以充分准备' },
    unknown: { color: '#868E96', label: '📝 滚动招生', desc: '未设固定截止日期，建议尽早申请' },
    expired: { color: '#868E96', label: '🚫 已截止', desc: '该职位申请已截止，可关注类似项目' },
  };
  const ui = urgencyInfo[urgency] || urgencyInfo.unknown;
  const degreeIcon = p.degreeLevel === 'master' ? '📜' : '🎓';
  const degreeLabel = p.degreeLevel === 'master' ? '硕士项目' : 'PhD博士';

  // 获取机构声望
  const rep = getInstitutionReputation(p.institution, p.institutionCn);

  // 获取申请要求
  const reqs = getProjectRequirements(p);

  // 声望等级颜色
  let repColor = '#868E96';
  let repBg = '#F8F9FA';
  if (rep.qs && rep.qs <= 50) { repColor = '#3B5BDB'; repBg = '#E7EFFF'; }
  else if (rep.qs && rep.qs <= 100) { repColor = '#0B7A5B'; repBg = '#E6FCF5'; }
  else if (rep.qs && rep.qs <= 200) { repColor = '#B8810C'; repBg = '#FFF9DB'; }
  else if (rep.qs && rep.qs <= 400) { repColor = '#E8590C'; repBg = '#FFF4E6'; }

  $('#detail-title').textContent = p.institutionCn || '项目详情';

  $('#detail-content').innerHTML = `
    <!-- Hero -->
    <div class="detail-hero" style="background: linear-gradient(135deg, ${p.degreeLevel === 'master' ? '#6741D9, #845ef7' : '#3B5BDB, #5C7CFA'});">
      <div class="hero-short">${degreeIcon}</div>
      <div class="hero-name-cn">${p.titleCn}</div>
      <div class="hero-name-en">${p.title}</div>
      <div class="hero-meta">
        <span>${degreeIcon} ${degreeLabel}</span>
        <span>🏫 ${p.institutionCn}</span>
        <span>📍 ${p.country} · ${p.city}</span>
      </div>
    </div>

    <!-- 截止日期（学生最关心） -->
    <div class="detail-section fade-in" style="border-left:4px solid ${ui.color};">
      <div class="detail-section-title"><span class="icon">⏰</span>截止日期</div>
      <div style="display:flex; align-items:center; gap:12px;">
        <div style="flex:1;">
          <div style="font-size:22px; font-weight:800; color:${ui.color};">${p.deadlineText || '未设定'}</div>
          <div style="font-size:12px; color:#868E96; margin-top:4px;">${ui.desc}</div>
        </div>
        <div style="background:${ui.color}; color:#fff; padding:8px 14px; border-radius:10px; font-size:13px; font-weight:700; white-space:nowrap;">
          ${ui.label}
        </div>
      </div>
      ${p.deadline ? `<div style="font-size:11px; color:#adb5bd; margin-top:8px;">具体日期：${p.deadline}</div>` : ''}
    </div>

    <!-- 项目方声望 -->
    <div class="detail-section fade-in">
      <div class="detail-section-title"><span class="icon">🏫</span>项目方声望</div>
      <div style="display:flex; align-items:center; gap:10px; margin-bottom:10px;">
        <div style="width:48px; height:48px; border-radius:12px; background:${repBg}; display:flex; align-items:center; justify-content:center; font-size:22px; flex-shrink:0;">
          🎓
        </div>
        <div style="flex:1;">
          <div style="font-size:15px; font-weight:700; color:#1A1A2E;">${p.institutionCn}</div>
          <div style="font-size:11px; color:#868E96;">${p.institution}</div>
        </div>
        <div style="background:${repBg}; color:${repColor}; padding:6px 12px; border-radius:8px; font-size:12px; font-weight:700; text-align:center; white-space:nowrap;">
          ${rep.tier}
        </div>
      </div>
      ${rep.qs ? `
        <div class="rank-badges" style="margin-bottom:8px;">
          <span class="rank-badge qs"><span class="rank-label">QS</span>#${rep.qs}</span>
          ${rep.the ? `<span class="rank-badge the"><span class="rank-label">THE</span>#${rep.the}</span>` : ''}
          ${rep.usnews ? `<span class="rank-badge usnews"><span class="rank-label">USN</span>#${rep.usnews}</span>` : ''}
        </div>
      ` : ''}
      <div style="font-size:12px; color:#495057; line-height:1.6; background:#F8F9FA; border-radius:8px; padding:10px;">
        ${rep.note}
      </div>
    </div>

    <!-- 资助信息 -->
    <div class="detail-section fade-in">
      <div class="detail-section-title"><span class="icon">💰</span>资助信息</div>
      <div style="display:flex; align-items:center; gap:10px; margin-bottom:8px;">
        <span class="proj-type ${p.fundingType}" style="font-size:12px; padding:4px 12px;">${ftMap.icon} ${ftMap.label}</span>
      </div>
      <div style="font-size:13px; color:#0B7A5B; font-weight:600; line-height:1.5;">${p.funding}</div>
    </div>

    <!-- 申请要求（学生最关心） -->
    <div class="detail-section fade-in">
      <div class="detail-section-title"><span class="icon">📋</span>申请要求</div>
      <div class="req-list">
        <div class="req-item">
          <div class="req-icon" style="background:#E7EFFF;">🎓</div>
          <div class="req-content">
            <div class="req-label">学历要求</div>
            <div class="req-value">${reqs.degree}</div>
          </div>
        </div>
        <div class="req-item">
          <div class="req-icon" style="background:#FFF4E6;">🌐</div>
          <div class="req-content">
            <div class="req-label">语言要求</div>
            <div class="req-value">${reqs.language}</div>
          </div>
        </div>
        <div class="req-item">
          <div class="req-icon" style="background:#F3D9FA;">🔬</div>
          <div class="req-content">
            <div class="req-label">研究背景</div>
            <div class="req-value">${reqs.research}</div>
            ${reqs.extraNote ? `<div class="req-note">${reqs.extraNote}</div>` : ''}
          </div>
        </div>
        <div class="req-item">
          <div class="req-icon" style="background:#FFF9DB;">📄</div>
          <div class="req-content">
            <div class="req-label">申请材料</div>
            <div class="req-value">${reqs.documents}</div>
          </div>
        </div>
      </div>
      <div class="tips-card" style="margin-top:10px;">
        <div class="tips-title">💡 申请提示</div>
        <div class="tips-content">${reqs.notes}</div>
      </div>
    </div>

    <!-- 研究领域 -->
    <div class="detail-section fade-in">
      <div class="detail-section-title"><span class="icon">🔬</span>研究领域</div>
      <div class="field-tags">
        <span class="field-tag" style="background:#E7EFFF; color:#3B5BDB; border-color:#3B5BDB;">${p.field}</span>
        <span class="field-tag">${p.fieldDetail}</span>
      </div>
    </div>

    <!-- 项目简介 -->
    <div class="detail-section fade-in">
      <div class="detail-section-title"><span class="icon">📖</span>项目简介</div>
      <div class="detail-desc">${p.desc}</div>
      ${p.posted ? `<div style="font-size:11px; color:#adb5bd; margin-top:8px;">发布日期：${p.posted} · 数据来源：${p.source}</div>` : ''}
    </div>

    <!-- 查看原文按钮 -->
    <a href="${p.link}" target="_blank" class="website-btn" style="background:linear-gradient(135deg,#0B7A5B,#12B886);">
      🔗 查看原文申请
    </a>

    <div style="text-align:center; padding:4px 0 20px; font-size:11px; color:#adb5bd;">
      点击按钮跳转至原始招聘页面<br>建议以原文信息为准
    </div>
  `;
}

// ===== 学位层次切换 =====
function setDegreeMode(mode) {
  App.projFilters.degreeLevel = mode;
  // 更新按钮激活状态
  $$('.degree-toggle-btn').forEach(b => b.classList.remove('active'));
  const btn = $(`#degree-btn-${mode}`);
  if (btn) btn.classList.add('active');
  // 切换主题
  const pageProjects = $('#page-projects');
  pageProjects.classList.remove('theme-phd', 'theme-master');
  if (mode === 'phd') pageProjects.classList.add('theme-phd');
  else if (mode === 'master') pageProjects.classList.add('theme-master');
  // 重新渲染
  renderProjects();
}

// ===== 自动刷新（后台静默，每日一次） =====
async function autoRefreshProjects() {
  const statusEl = $('#proj-refresh-status');
  if (statusEl) {
    statusEl.textContent = '🔄 后台自动刷新中...';
    statusEl.style.color = '#1971C2';
  }

  try {
    const result = await DataManager.refresh((msg) => {
      if (statusEl) statusEl.textContent = '🔄 ' + msg;
    });
    
    App.projects = DataManager.loadProjects();
    renderProjects();
    updateDegreeCounts();
    
    if (statusEl) {
      if (result.success) {
        statusEl.textContent = `✅ 自动刷新完成 · ${DataManager.getLastUpdateText()}`;
        statusEl.style.color = '#adb5bd';
      } else {
        statusEl.textContent = `💾 已缓存 ${result.total} 个项目 · ${DataManager.getLastUpdateText()}`;
        statusEl.style.color = '#adb5bd';
      }
    }
  } catch (e) {
    if (statusEl) {
      statusEl.textContent = `💾 已缓存数据 · ${DataManager.getLastUpdateText()}`;
      statusEl.style.color = '#adb5bd';
    }
  }
}

function updateDegreeCounts() {
  const all = App.projects.length;
  const phd = App.projects.filter(p => p.degreeLevel === 'phd').length;
  const master = App.projects.filter(p => p.degreeLevel === 'master').length;
  const elAll = $('#degree-count-all');
  const elPhd = $('#degree-count-phd');
  const elMaster = $('#degree-count-master');
  if (elAll) elAll.textContent = all;
  if (elPhd) elPhd.textContent = phd;
  if (elMaster) elMaster.textContent = master;
}

function updateLastUpdateDisplay() {
  const el = $('#proj-refresh-status');
  if (el) {
    const stats = DataManager.getStats();
    el.textContent = `💾 已缓存 ${stats.total} 个项目 · ${stats.lastUpdate}`;
    el.style.color = '#adb5bd';
  }
}

// ===== 智能匹配引擎 =====
function calculateMatch(profile, uni) {
  const reasons = [];
  let langScore = 0, gpaScore = 0, researchScore = 0, greScore = 70;

  // 1. 语言成绩评估
  if (profile.langType === 'toefl') {
    const req = uni.req.toefl;
    const diff = profile.langScore - req;
    if (diff >= 10) { langScore = 100; reasons.push({type:'pass', text:`TOEFL ${profile.langScore}远超要求(${req})`}); }
    else if (diff >= 5) { langScore = 85; reasons.push({type:'pass', text:`TOEFL ${profile.langScore}高于要求(${req})`}); }
    else if (diff >= 0) { langScore = 70; reasons.push({type:'pass', text:`TOEFL ${profile.langScore}刚好达标(${req})`}); }
    else if (diff >= -5) { langScore = 35; reasons.push({type:'warn', text:`TOEFL ${profile.langScore}略低于要求(${req})`}); }
    else { langScore = 15; reasons.push({type:'fail', text:`TOEFL ${profile.langScore}未达要求(${req})`}); }
  } else if (profile.langType === 'ielts') {
    const req = uni.req.ielts;
    const diff = profile.langScore - req;
    if (diff >= 1.0) { langScore = 100; reasons.push({type:'pass', text:`IELTS ${profile.langScore}远超要求(${req})`}); }
    else if (diff >= 0.5) { langScore = 85; reasons.push({type:'pass', text:`IELTS ${profile.langScore}高于要求(${req})`}); }
    else if (diff >= 0) { langScore = 70; reasons.push({type:'pass', text:`IELTS ${profile.langScore}刚好达标(${req})`}); }
    else if (diff >= -0.5) { langScore = 35; reasons.push({type:'warn', text:`IELTS ${profile.langScore}略低于要求(${req})`}); }
    else { langScore = 15; reasons.push({type:'fail', text:`IELTS ${profile.langScore}未达要求(${req})`}); }
  } else {
    langScore = 50;
    reasons.push({type:'warn', text:'未提供语言成绩，无法精确评估'});
  }

  // 2. GPA评估
  const gpaDiff = profile.gpa - uni.req.gpa;
  if (gpaDiff >= 0.3) { gpaScore = 100; reasons.push({type:'pass', text:`GPA ${profile.gpa}显著高于要求(${uni.req.gpa})`}); }
  else if (gpaDiff >= 0.1) { gpaScore = 88; reasons.push({type:'pass', text:`GPA ${profile.gpa}高于要求(${uni.req.gpa})`}); }
  else if (gpaDiff >= 0) { gpaScore = 75; reasons.push({type:'pass', text:`GPA ${profile.gpa}达到要求(${uni.req.gpa})`}); }
  else if (gpaDiff >= -0.2) { gpaScore = 50; reasons.push({type:'warn', text:`GPA ${profile.gpa}略低于要求(${uni.req.gpa})`}); }
  else if (gpaDiff >= -0.4) { gpaScore = 30; reasons.push({type:'warn', text:`GPA ${profile.gpa}低于要求(${uni.req.gpa})`}); }
  else { gpaScore = 12; reasons.push({type:'fail', text:`GPA ${profile.gpa}明显低于要求(${uni.req.gpa})`}); }

  // 3. 科研经历评估
  // researchLevel: 4=有顶级论文, 3=有论文发表, 2=丰富科研经历, 1=基本科研经历, 0=较少
  const researchLabels = ['科研经历较少', '有基本科研经历', '有丰富科研经历（无论文）', '有论文发表', '有顶级会议/期刊论文'];
  switch(profile.researchLevel) {
    case 4: researchScore = 100; reasons.push({type:'pass', text:'拥有顶级论文，科研实力突出'}); break;
    case 3: researchScore = 85; reasons.push({type:'pass', text:'有论文发表，科研基础扎实'}); break;
    case 2: researchScore = 62; reasons.push({type:'warn', text:'有科研经历但无论文，建议加强'}); break;
    case 1: researchScore = 42; reasons.push({type:'warn', text:'科研经历偏少，名校申请有劣势'}); break;
    default: researchScore = 22; reasons.push({type:'fail', text:'科研经历不足，PhD申请竞争力低'}); break;
  }

  // 4. GRE评估
  if (profile.gre && profile.gre >= 320) {
    greScore = 95;
  } else if (profile.gre && profile.gre >= 310) {
    greScore = 75;
  } else if (!profile.gre) {
    greScore = 65;
  } else {
    greScore = 45;
  }

  // 综合匹配度（加权）
  const total = Math.round(langScore * 0.25 + gpaScore * 0.35 + researchScore * 0.30 + greScore * 0.10);

  // 分档
  let category;
  if (total >= 80) category = 'safety';
  else if (total >= 62) category = 'match';
  else if (total >= 40) category = 'reach';
  else category = 'unfit';

  return { total, category, langScore, gpaScore, researchScore, reasons };
}

function runMatch() {
  // 收集表单数据
  const profile = {
    degree: $('#m-degree').value,
    gpa: parseFloat($('#m-gpa').value),
    major: $('#m-major').value.trim(),
    langType: $('#m-lang-type').value,
    langScore: parseFloat($('#m-lang-score').value) || 0,
    gre: parseInt($('#m-gre').value) || null,
    researchLevel: parseInt($('input[name="research"]')?.value || 0),
    researchDetail: $('#m-research-detail').value.trim(),
    countries: Array.from($$('#m-countries input:checked')).map(c => c.value),
    field: $('#m-field').value,
  };

  // 验证必填项
  if (!profile.gpa || profile.gpa < 0 || profile.gpa > 4.0) {
    showToast('请输入有效的GPA（0-4.0）');
    return;
  }
  if (!profile.langScore || profile.langScore <= 0) {
    showToast('请输入语言成绩');
    return;
  }
  if (profile.langType === 'toefl' && (profile.langScore < 0 || profile.langScore > 120)) {
    showToast('TOEFL成绩应在0-120之间');
    return;
  }
  if (profile.langType === 'ielts' && (profile.langScore < 0 || profile.langScore > 9)) {
    showToast('IELTS成绩应在0-9之间');
    return;
  }

  // 保存档案
  saveProfile(profile);

  // 显示加载
  $('#loading-overlay').classList.add('show');

  // 模拟分析延迟
  setTimeout(() => {
    // 计算匹配
    let candidates = [...UNIVERSITY_DATA];
    // 国家筛选
    if (profile.countries.length > 0) {
      candidates = candidates.filter(u => profile.countries.includes(u.country));
    }
    // 研究方向筛选（如果选了方向，只保留开设该领域的学校）
    if (profile.field) {
      candidates = candidates.filter(u => u.phdFields.some(f => f.includes(profile.field) || profile.field.includes(f)));
    }

    // 计算匹配度
    const results = candidates.map(u => {
      const match = calculateMatch(profile, u);
      return { uni: u, ...match };
    }).filter(r => r.category !== 'unfit') // 排除不匹配的
      .sort((a, b) => b.total - a.total);

    App.matchResults = { profile, results };
    $('#loading-overlay').classList.remove('show');
    renderMatchResults(results);
  }, 1200);
}

function renderMatchResults(results) {
  const reach = results.filter(r => r.category === 'reach');
  const match = results.filter(r => r.category === 'match');
  const safety = results.filter(r => r.category === 'safety');

  $('#match-form-area').style.display = 'none';
  $('#match-result-area').style.display = 'block';

  const categoryNames = { reach: '冲刺校', match: '匹配校', safety: '保底校' };
  const categoryIcons = { reach: '🔥', match: '✅', safety: '🛡️' };

  $('#match-result-area').innerHTML = `
    <div class="match-result-summary fade-in">
      <div class="summary-title">📊 智能匹配结果</div>
      <div class="summary-stats">
        <div class="stat-item"><div class="stat-num" style="color:#FFB084">${reach.length}</div><div class="stat-label">冲刺校</div></div>
        <div class="stat-item"><div class="stat-num" style="color:#96F2A0">${match.length}</div><div class="stat-label">匹配校</div></div>
        <div class="stat-item"><div class="stat-num" style="color:#A5D8FF">${safety.length}</div><div class="stat-label">保底校</div></div>
      </div>
    </div>
    ${renderMatchCategory('reach', reach)}
    ${renderMatchCategory('match', match)}
    ${renderMatchCategory('safety', safety)}
    <button class="match-btn" style="background:linear-gradient(135deg,#868E96,#adb5bd); margin-top:4px;" onclick="resetMatchForm()">← 重新填写</button>
    <div style="height:20px;"></div>
  `;
}

function renderMatchCategory(cat, list) {
  if (list.length === 0) return '';
  const icons = { reach: '🔥', match: '✅', safety: '🛡️' };
  const names = { reach: '冲刺校', match: '匹配校', safety: '保底校' };
  const descs = {
    reach: '录取有一定难度，值得冲刺',
    match: '与你的背景较为匹配，录取希望较大',
    safety: '录取把握较大，作为保底选择'
  };
  return `
    <div class="match-category fade-in">
      <div class="match-category-header ${cat}">${icons[cat]} ${names[cat]} <span style="font-size:11px;font-weight:400;color:#adb5bd;margin-left:4px;">${descs[cat]}</span></div>
      ${list.map(r => renderMatchCard(r, cat)).join('')}
    </div>
  `;
}

function renderMatchCard(r, cat) {
  const u = r.uni;
  return `
    <div class="match-card ${cat} fade-in" onclick="navigateTo('detail','${u.id}')">
      <div class="match-card-header">
        <div class="uni-logo" style="background:${u.color}">${getLogoText(u.shortName)}</div>
        <div class="match-info">
          <div class="match-name">${u.nameCn}</div>
          <div class="match-rank">${u.shortName} · QS #${u.qs2025} · ${u.country}</div>
        </div>
      </div>
      <div class="match-meter">
        <span class="meter-label">匹配度</span>
        <div class="meter-bar"><div class="meter-fill ${cat}" style="width:${r.total}%"></div></div>
        <span class="meter-value">${r.total}%</span>
      </div>
      <div class="match-reasons">
        ${r.reasons.map(reason => `
          <div class="match-reason">
            <span class="reason-dot ${reason.type}"></span>
            <span>${reason.text}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function resetMatchForm() {
  $('#match-form-area').style.display = 'block';
  $('#match-result-area').style.display = 'none';
}

// ===== 匹配表单初始化 =====
function initMatchForm() {
  // 语言类型切换
  $('#m-lang-type').addEventListener('change', e => {
    const label = $('#m-lang-score-label');
    const input = $('#m-lang-score');
    if (e.target.value === 'toefl') {
      label.textContent = 'TOEFL成绩';
      input.placeholder = '如 105';
      input.max = 120;
    } else {
      label.textContent = 'IELTS成绩';
      input.placeholder = '如 7.5';
      input.max = 9;
    }
  });

  // 如果有已保存的档案，预填
  if (App.profile) {
    const p = App.profile;
    if (p.degree) $('#m-degree').value = p.degree;
    if (p.gpa) $('#m-gpa').value = p.gpa;
    if (p.major) $('#m-major').value = p.major;
    if (p.langType) { $('#m-lang-type').value = p.langType; $('#m-lang-type').dispatchEvent(new Event('change')); }
    if (p.langScore) $('#m-lang-score').value = p.langScore;
    if (p.gre) $('#m-gre').value = p.gre;
    if (p.researchLevel !== undefined) {
      const hidden = document.querySelector('input[name="research"]');
      if (hidden) hidden.value = p.researchLevel;
      const btns = document.querySelectorAll('#page-match .radio-group .radio-btn');
      btns.forEach((b, i) => { b.classList.toggle('active', i === p.researchLevel); });
    }
    if (p.researchDetail) $('#m-research-detail').value = p.researchDetail;
    if (p.field) $('#m-field').value = p.field;
    if (p.countries) {
      p.countries.forEach(c => {
        const cb = document.querySelector(`#m-countries input[value="${c}"]`);
        if (cb) cb.checked = true;
      });
    }
  }
}

// ===== 个人中心 =====
function renderProfile() {
  const p = App.profile;
  const container = $('#profile-content');

  // 个人信息卡
  let profileHtml = '';
  if (p) {
    const researchLabels = ['科研经历较少', '有基本科研经历', '有丰富科研经历（无论文）', '有论文发表', '有顶级会议/期刊论文'];
    profileHtml = `
      <div class="profile-header fade-in">
        <div class="profile-avatar">🎓</div>
        <div class="profile-name">${p.major || '跨学科'} 申请者</div>
        <div class="profile-sub">${p.degree === 'master' ? '硕士研究生' : '本科生'} · GPA ${p.gpa} · ${p.langType === 'toefl' ? 'TOEFL ' + p.langScore : 'IELTS ' + p.langScore}</div>
      </div>
      <div class="detail-section fade-in">
        <div class="detail-section-title"><span class="icon">📝</span>我的档案</div>
        <div class="info-row"><span class="info-label">当前学历</span><span class="info-value">${p.degree === 'master' ? '硕士研究生' : '本科生'}</span></div>
        <div class="info-row"><span class="info-label">GPA</span><span class="info-value">${p.gpa} / 4.0</span></div>
        <div class="info-row"><span class="info-label">专业背景</span><span class="info-value">${p.major || '未填写'}</span></div>
        <div class="info-row"><span class="info-label">语言成绩</span><span class="info-value">${p.langType === 'toefl' ? 'TOEFL ' + p.langScore : 'IELTS ' + p.langScore}</span></div>
        <div class="info-row"><span class="info-label">GRE成绩</span><span class="info-value">${p.gre || '未填写'}</span></div>
        <div class="info-row"><span class="info-label">科研水平</span><span class="info-value">${researchLabels[p.researchLevel] || '未填写'}</span></div>
        <div class="info-row"><span class="info-label">目标方向</span><span class="info-value">${p.field || '未填写'}</span></div>
        <div class="info-row"><span class="info-label">目标国家</span><span class="info-value">${p.countries?.join('、') || '不限'}</span></div>
      </div>
      <button class="match-btn" style="background:linear-gradient(135deg,#3B5BDB,#5C7CFA);" onclick="switchTab('match')">🔄 重新智能匹配</button>
    `;
  } else {
    profileHtml = `
      <div class="profile-header fade-in">
        <div class="profile-avatar">🎓</div>
        <div class="profile-name">未填写档案</div>
        <div class="profile-sub">完成个人档案后可智能匹配院校</div>
      </div>
      <button class="match-btn" style="background:linear-gradient(135deg,#3B5BDB,#5C7FA);" onclick="switchTab('match')">📝 去填写档案</button>
    `;
  }

  // 收藏列表
  let favHtml = '';
  if (App.favorites.length > 0) {
    const favUnis = App.favorites.map(id => getUniById(id)).filter(u => u);
    favHtml = `
      <div class="detail-section fade-in" style="margin-top:14px;">
        <div class="detail-section-title"><span class="icon">❤️</span>我的收藏 (${favUnis.length})</div>
        ${favUnis.map(u => `
          <div class="fav-card" onclick="navigateTo('detail','${u.id}')">
            <div class="uni-logo" style="background:${u.color}">${getLogoText(u.shortName)}</div>
            <div class="fav-info">
              <div class="fav-name">${u.nameCn}</div>
              <div class="fav-rank">QS #${u.qs2025} · ${u.country}</div>
            </div>
            <span style="color:#E03131;font-size:20px;">❤️</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  // 匹配历史
  let historyHtml = '';
  if (App.matchResults && App.matchResults.results.length > 0) {
    historyHtml = `
      <div class="detail-section fade-in" style="margin-top:14px;">
        <div class="detail-section-title"><span class="icon">📊</span>最近匹配结果</div>
        <div style="font-size:12px;color:#868E96;margin-bottom:8px;">共匹配到 ${App.matchResults.results.length} 所院校</div>
        ${App.matchResults.results.slice(0, 5).map(r => `
          <div class="fav-card" onclick="navigateTo('detail','${r.uni.id}')">
            <div class="uni-logo" style="background:${r.uni.color}">${getLogoText(r.uni.shortName)}</div>
            <div class="fav-info">
              <div class="fav-name">${r.uni.nameCn}</div>
              <div class="fav-rank">匹配度 ${r.total}% · ${r.category === 'reach' ? '冲刺' : r.category === 'match' ? '匹配' : '保底'}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  // 关于
  const aboutHtml = `
    <div class="detail-section fade-in" style="margin-top:14px;">
      <div class="detail-section-title"><span class="icon">ℹ️</span>关于本应用</div>
      <div class="detail-desc" style="font-size:12px;">
        全球学位通聚合全球顶尖大学的PhD博士和硕士项目信息，用中文呈现排名与申请要求，并提供基于个人背景的智能匹配推荐。<br><br>
        <span style="color:#adb5bd;">数据来源：QS/THE/USNews 2024-2025排名、各校研究生院官网。排名与要求信息仅供参考，请以各校官网最新信息为准。</span>
      </div>
    </div>
  `;

  container.innerHTML = profileHtml + favHtml + historyHtml + aboutHtml;
}

// ===== 初始化 =====
function init() {
  // 从本地存储加载项目数据
  App.projects = DataManager.loadProjects();

  // 时间
  function updateTime() {
    const now = new Date();
    const h = String(now.getHours()).padStart(2,'0');
    const m = String(now.getMinutes()).padStart(2,'0');
    const timeStr = h + ':' + m;
    $('#status-time').textContent = timeStr;
    const detailTime = $('#status-time-detail');
    if (detailTime) detailTime.textContent = timeStr;
  }
  updateTime();
  setInterval(updateTime, 30000);

  // 渲染首页统计
  const statEl = $('#home-stat-projects');
  if (statEl && App.projects.length > 0) {
    statEl.textContent = App.projects.length + '+';
  }
  setupProjectFilters();

  // 应用初始学位主题（默认博士蓝色）
  $('#page-projects').classList.add('theme-phd');

  // 初始化匹配表单
  initMatchForm();

  // tab点击
  $('#tab-list').addEventListener('click', () => switchTab('list'));
  $('#tab-projects').addEventListener('click', () => switchTab('projects'));
  $('#tab-match').addEventListener('click', () => switchTab('match'));
  $('#tab-profile').addEventListener('click', () => switchTab('profile'));

  // 返回按钮
  $('#detail-back').addEventListener('click', navigateBack);

  // 匹配按钮
  $('#match-btn').addEventListener('click', runMatch);

  // 显示上次更新时间 + 学位计数
  updateLastUpdateDisplay();
  updateDegreeCounts();

  // 后台自动刷新（每日一次，静默执行）
  if (DataManager.needsRefresh()) {
    autoRefreshProjects();
  }

  // 渲染个人中心
  renderProfile();
}

document.addEventListener('DOMContentLoaded', init);
