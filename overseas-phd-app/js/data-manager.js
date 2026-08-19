/**
 * 数据管理器 — 本地存储 + EURAXESS 实时爬取
 * 
 * 功能：
 * 1. 将 PhD 项目数据持久化到 localStorage，刷新不丢失
 * 2. 内置 EURAXESS RSS 爬取器，一键拉取最新真实职位
 * 3. 自动去重合并，保留已有数据
 */

const DataManager = {
  STORAGE_KEY: 'phd_projects_cache_v4',
  LAST_UPDATE_KEY: 'phd_projects_last_update_v4',
  CORS_PROXY: 'https://api.allorigins.win/raw?url=',
  
  // EURAXESS 学科 ID 映射
  EURAXESS_DISCIPLINES: {
    '计算机科学': 38, '人工智能': 38, '电子工程': 38, '数据科学': 38,
    '化学': 164, '生物学': 47, '物理学': 441,
    '医学': 501, '兽医学': 502, '农学': 47,
    '工程': 313, '力学': 313, '机械工程': 313, '土木工程': 313,
    '材料科学': 313, '化学工程': 313, '环境工程': 313,
    '地球科学': 313, '航空航天工程': 313,
    '社会科学': 441, '心理学': 441, '教育学': 441,
    '人文学科': 441, '法学': 441, '经济学': 441,
  },

  // ===== 加载数据 =====
  loadProjects() {
    try {
      const cached = localStorage.getItem(this.STORAGE_KEY);
      if (cached) {
        const data = JSON.parse(cached);
        if (Array.isArray(data) && data.length > 0) {
          return data;
        }
      }
    } catch (e) {
      console.warn('缓存读取失败，使用种子数据', e);
    }
    // 首次使用：写入种子数据
    const seed = [...PHD_PROJECTS];
    this.saveProjects(seed);
    return seed;
  },

  // ===== 保存数据 =====
  saveProjects(projects) {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(projects));
      localStorage.setItem(this.LAST_UPDATE_KEY, new Date().toISOString());
    } catch (e) {
      console.error('保存失败（可能存储已满）:', e);
      // 尝试清理后重存
      try {
        localStorage.removeItem(this.STORAGE_KEY);
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(projects));
        localStorage.setItem(this.LAST_UPDATE_KEY, new Date().toISOString());
      } catch (e2) {
        console.error('重存仍失败:', e2);
      }
    }
  },

  // ===== 获取上次更新时间 =====
  getLastUpdate() {
    try {
      return localStorage.getItem(this.LAST_UPDATE_KEY);
    } catch (e) {
      return null;
    }
  },

  getLastUpdateText() {
    const last = this.getLastUpdate();
    if (!last) return '从未更新';
    const diff = Date.now() - new Date(last).getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const mins = Math.floor(diff / (1000 * 60));
    if (mins < 1) return '刚刚更新';
    if (mins < 60) return `${mins}分钟前更新`;
    if (hours < 24) return `${hours}小时前更新`;
    const days = Math.floor(hours / 24);
    return `${days}天前更新`;
  },

  // ===== 判断是否需要刷新 =====
  needsRefresh() {
    const last = this.getLastUpdate();
    if (!last) return true;
    const hoursSince = (Date.now() - new Date(last).getTime()) / (1000 * 60 * 60);
    return hoursSince > 24;  // 每日自动刷新一次
  },

  // ===== EURAXESS RSS 爬取 =====
  async scrapeEURAXESS(disciplineIds, onProgress) {
    const allResults = [];
    const disciplines = disciplineIds || [38, 313, 164, 47, 501, 441];
    
    for (let i = 0; i < disciplines.length; i++) {
      const discId = disciplines[i];
      if (onProgress) onProgress(`抓取中 (${i + 1}/${disciplines.length})...`);
      
      const targetUrl = `https://euraxess.ec.europa.eu/jobs/search/rss?position=1&discipline[]=${discId}`;
      const proxyUrl = this.CORS_PROXY + encodeURIComponent(targetUrl);
      
      try {
        const response = await fetch(proxyUrl, { signal: AbortSignal.timeout(15000) });
        if (!response.ok) continue;
        const xmlText = await response.text();
        const projects = this.parseRSS(xmlText, discId);
        allResults.push(...projects);
      } catch (e) {
        console.warn(`学科 ${discId} 抓取失败:`, e.message);
        continue; // 跳过失败的学科，继续抓其他的
      }
    }
    
    return allResults;
  },

  // ===== 解析 RSS XML =====
  parseRSS(xmlText, discId) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'text/xml');
    const items = doc.querySelectorAll('item');
    const projects = [];
    const discFieldMap = {
      38: '计算机科学', 313: '工程', 164: '化学',
      47: '生物学', 501: '医学', 441: '物理学',
    };
    const field = discFieldMap[discId] || '交叉学科';
    
    items.forEach((item, idx) => {
      const title = item.querySelector('title')?.textContent?.trim() || '';
      const link = item.querySelector('link')?.textContent?.trim() || '';
      const descHtml = item.querySelector('description')?.textContent?.trim() || '';
      const pubDate = item.querySelector('pubDate')?.textContent?.trim() || '';
      
      // 只保留 PhD 相关的
      const lowerTitle = title.toLowerCase();
      const lowerDesc = descHtml.toLowerCase();
      if (!lowerTitle.includes('phd') && !lowerTitle.includes('doctoral') 
          && !lowerDesc.includes('phd') && !lowerDesc.includes('doctoral')) return;
      
      // 提取 ID
      const idMatch = link.match(/\/jobs\/(\d+)/);
      const id = idMatch ? `eur-${idMatch[1]}` : `eur-rss-${discId}-${idx}`;
      
      // 从描述中提取机构名
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = descHtml;
      const descText = tempDiv.textContent || '';
      
      // 提取机构（通常在描述开头）
      const instMatch = descText.match(/([A-Z][A-Za-z\s&,-]+(?:University|Institute|Centre|Center|School|College|Hospital|Foundation|Society|Council|Organization|Agency|Lab|Laboratory))/);
      const institution = instMatch ? instMatch[1].trim() : '欧洲研究机构';
      
      // 提取截止日期
      const deadlineMatch = descText.match(/(\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})/i);
      let deadline = null;
      let deadlineText = '详见原文';
      if (deadlineMatch) {
        const d = new Date(deadlineMatch[1]);
        if (!isNaN(d.getTime())) {
          deadline = d.toISOString().split('T')[0];
          deadlineText = deadlineMatch[1];
        }
      }
      
      // 提取国家
      const countryMatch = descText.match(/\b(Germany|France|Italy|Spain|Netherlands|Belgium|Sweden|Denmark|Finland|Norway|Austria|Switzerland|Ireland|Portugal|Greece|Poland|Czech|Hungary|Estonia|Latvia|Lithuania|Slovenia|Croatia|Romania|Bulgaria|Slovakia|Luxembourg|Cyprus|Malta|Iceland|United Kingdom|Israel|Turkey|Norway)\b/i);
      const countryMap = {
        'Germany': '德国', 'France': '法国', 'Italy': '意大利', 'Spain': '西班牙',
        'Netherlands': '荷兰', 'Belgium': '比利时', 'Sweden': '瑞典', 'Denmark': '丹麦',
        'Finland': '芬兰', 'Norway': '挪威', 'Austria': '奥地利', 'Switzerland': '瑞士',
        'Ireland': '爱尔兰', 'Portugal': '葡萄牙', 'Greece': '希腊', 'Poland': '波兰',
        'Czech': '捷克', 'Hungary': '匈牙利', 'Estonia': '爱沙尼亚', 'Latvia': '拉脱维亚',
        'Lithuania': '立陶宛', 'Slovenia': '斯洛文尼亚', 'Croatia': '克罗地亚',
        'Romania': '罗马尼亚', 'Bulgaria': '保加利亚', 'Slovakia': '斯洛伐克',
        'Luxembourg': '卢森堡', 'Cyprus': '塞浦路斯', 'Malta': '马耳他',
        'Iceland': '冰岛', 'United Kingdom': '英国', 'Israel': '以色列', 'Turkey': '土耳其',
      };
      const country = countryMatch ? (countryMap[countryMatch[1]] || countryMatch[1]) : '欧洲';
      
      // 判断资助类型
      let fundingType = 'job';
      if (lowerDesc.includes('fellowship') || lowerDesc.includes('fully funded')) fundingType = 'fellowship';
      else if (lowerDesc.includes('no funding') || lowerDesc.includes('self-funded')) fundingType = 'self';
      
      // 清理描述
      const cleanDesc = descText.substring(0, 250).trim() + '...';
      
      projects.push({
        id,
        title,
        titleCn: title.replace(/^PhD\s+(student\s+)?(position\s+)?(in\s+)?/i, '博士职位：'),
        institution,
        institutionCn: institution,
        country,
        city: '',
        field,
        fieldDetail: 'EURAXESS 实时抓取',
        type: 'position',
        fundingType,
        degreeLevel: 'phd',
        deadline,
        deadlineText,
        posted: pubDate ? new Date(pubDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        funding: fundingType === 'job' ? '岗位制全薪（EURAXESS）' 
               : fundingType === 'fellowship' ? '全额奖学金（EURAXESS）'
               : '详见原文',
        desc: cleanDesc,
        link,
        source: 'EURAXESS'
      });
    });
    
    return projects;
  },

  // ===== 合并去重 =====
  mergeProjects(newProjects, existingProjects) {
    const existingIds = new Set(existingProjects.map(p => p.id));
    const merged = [...existingProjects];
    let newCount = 0;
    
    newProjects.forEach(p => {
      if (!existingIds.has(p.id)) {
        merged.unshift(p);
        newCount++;
      }
    });
    
    return { projects: merged, newCount };
  },

  // ===== 一键刷新 =====
  async refresh(onProgress) {
    if (onProgress) onProgress('正在连接 EURAXESS...');
    
    const newProjects = await this.scrapeEURAXESS(null, onProgress);
    
    if (newProjects.length === 0) {
      if (onProgress) onProgress('未抓取到新职位（网络可能受限）');
      return { projects: this.loadProjects(), newCount: 0, total: this.loadProjects().length, success: false };
    }
    
    if (onProgress) onProgress(`抓取到 ${newProjects.length} 个职位，正在合并...`);
    
    const existing = this.loadProjects();
    const { projects, newCount } = this.mergeProjects(newProjects, existing);
    
    this.saveProjects(projects);
    if (onProgress) onProgress(`完成！新增 ${newCount} 个职位`);
    
    return { projects, newCount, total: projects.length, success: true };
  },

  // ===== 重置为种子数据 =====
  reset() {
    localStorage.removeItem(this.STORAGE_KEY);
    localStorage.removeItem(this.LAST_UPDATE_KEY);
    const seed = [...PHD_PROJECTS];
    this.saveProjects(seed);
    return seed;
  },

  // ===== 获取统计 =====
  getStats() {
    const projects = this.loadProjects();
    const byField = {};
    const byFundingType = {};
    const bySource = {};
    
    projects.forEach(p => {
      byField[p.field] = (byField[p.field] || 0) + 1;
      byFundingType[p.fundingType] = (byFundingType[p.fundingType] || 0) + 1;
      bySource[p.source] = (bySource[p.source] || 0) + 1;
    });
    
    return {
      total: projects.length,
      byField,
      byFundingType,
      bySource,
      lastUpdate: this.getLastUpdateText(),
    };
  },
};
