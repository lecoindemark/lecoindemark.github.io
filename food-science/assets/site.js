/* Food Science atlas. All reading material and all search records are local. */
(() => {
  "use strict";

  const normalize = (value) => String(value ?? "").normalize("NFKC").toLowerCase().trim();
  const words = (value) => normalize(value).split(/[\s,，、;；·/]+/u).filter(Boolean);
  const numberNames = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"];

  function chapterQuery(query) {
    const number = "(0?[1-9]|1[0-2]|十二|十一|十|[一二三四五六七八九])";
    const explicit = new RegExp("(?:第\\s*" + number + "\\s*[章节]|(?:chapter|module|ch\\.?)\\s*" + number + "(?=\\s|$))", "i");
    const numbered = explicit.exec(query) || new RegExp("^" + number + "(?=\\s|$)").exec(query);
    if (!numbered) return { number: null, terms: words(query) };
    const token = numbered[1] || numbered[2];
    const index = Number(token) || numberNames.indexOf(token);
    return { number: index, terms: words(query.replace(numbered[0], " ")) };
  }

  function recordChapter(record) {
    const chapter = normalize(record.chapter);
    const match = /(?:^|[^0-9])(0?[1-9]|1[0-2])(?=$|[^0-9])/.exec(chapter);
    if (match) return Number(match[1]);
    const named = chapterQuery(chapter);
    if (named.number) return named.number;
    const path = String(record.url).split(/[?#]/)[0];
    const slug = /(?:^|\/)(?:ch(?:apter)?[-_]?)?(0?[1-9]|1[0-2])(?:[-_.\/]|$)/i.exec(path);
    return slug ? Number(slug[1]) : null;
  }

  function localLink(value) {
    if (typeof value !== "string" || !value.trim()) return null;
    try {
      const target = new URL(value, document.baseURI);
      if (!["http:", "https:", "file:"].includes(target.protocol)) return null;
      if (target.protocol !== location.protocol || target.host !== location.host) return null;
      return target.href;
    } catch {
      return null;
    }
  }

  function excerpt(text, terms) {
    const limit = 80;
    if (text.length <= limit) return text;
    const haystack = normalize(text);
    const positions = terms.map((term) => haystack.indexOf(term)).filter((index) => index >= 0);
    const start = Math.max(0, (positions.length ? Math.min(...positions) : 0) - 16);
    return (start ? "…" : "") + text.slice(start, start + limit) + (start + limit < text.length ? "…" : "");
  }

  function mountSearch() {
    const input = document.querySelector("#atlas-search");
    const results = document.querySelector("#search-results");
    const data = document.querySelector("#search-data");
    if (!input || !results || !data) return;
    let records = [];
    let available = true;
    try {
      const parsed = JSON.parse(data.textContent);
      if (!Array.isArray(parsed)) throw new Error("Invalid index");
      records = parsed.filter((item) => item && typeof item.title === "string" && localLink(item.url))
        .map((item) => ({
          title: item.title, detail: String(item.detail ?? ""), chapter: String(item.chapter ?? ""),
          url: localLink(item.url), number: recordChapter(item),
          name: normalize(item.title), description: normalize(item.detail), section: normalize(item.chapter)
        }));
    } catch {
      available = false;
    }

    function render() {
      results.replaceChildren();
      const query = normalize(input.value);
      results.hidden = !query;
      if (!query) return;
      const status = document.createElement("p");
      status.className = "search-status";
      status.setAttribute("role", "status");
      results.append(status);
      if (!available) {
        status.textContent = "搜索索引未能读取。可从十二章目录或术语索引继续浏览。";
        return;
      }
      const { number, terms } = chapterQuery(query);
      const ranked = [];
      for (const item of records) {
        if (number !== null && item.number !== number) continue;
        if (!terms.length && number === null) continue;
        const fields = [item.name, item.section, item.description];
        if (!terms.every((term) => fields.some((field) => field.includes(term)))) continue;
        let score = item.name === query ? 30 : 0;
        for (const term of terms) {
          if (item.name === term) score += 12;
          else if (item.name.startsWith(term)) score += 8;
          else if (item.name.includes(term)) score += 6;
          if (item.section.includes(term)) score += 3;
          if (item.description.includes(term)) score += 1;
        }
        ranked.push({ item, score });
      }
      ranked.sort((left, right) => right.score - left.score);
      if (ranked.length === 0) {
        status.textContent = "没有找到匹配内容。可换一个术语、英文名或章节号。";
        return;
      }
      status.textContent = ranked.length > 12
        ? "找到 " + ranked.length + " 项，显示最相关的 12 项。"
        : "找到 " + ranked.length + " 项。";
      const list = document.createElement("ul");
      list.className = "search-list";
      for (const { item } of ranked.slice(0, 12)) {
        const li = document.createElement("li");
        const link = document.createElement("a");
        link.className = "search-hit";
        link.href = item.url;
        const title = document.createElement("strong");
        title.textContent = item.title;
        link.append(title);
        if (item.chapter) {
          const chapter = document.createElement("small");
          chapter.textContent = item.chapter;
          link.append(chapter);
        }
        if (item.detail) {
          const description = document.createElement("span");
          description.textContent = excerpt(item.detail, terms);
          link.append(description);
        }
        li.append(link);
        list.append(li);
      }
      results.append(list);
    }
    onSearchInput(input, render);
    render();
  }

  function onSearchInput(input, render) {
    input.addEventListener("input", (event) => { if (!event.isComposing) render(); });
    input.addEventListener("compositionend", render);
    input.addEventListener("search", render);
  }

  const defaultValues = {
    salt: { meat: 500, rate: 1 },
    heat: { ratio: 2 },
    coffee: { dose: 20, beverage: 300, tds: 1.30 },
    triangle: { n: 12, k: 8 }
  };

  function readNumber(root, key, label, options = {}) {
    const field = root.querySelector('[data-var="' + key + '"]');
    if (!field) throw new Error("此练习缺少“" + label + "”输入项。");
    const value = normalize(field.value);
    if (!value) throw new Error("请填写" + label + "。");
    const number = Number(value);
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) || !Number.isFinite(number)) {
      throw new Error(label + "需要有效数字。");
    }
    if (options.integer && !Number.isInteger(number)) throw new Error(label + "需要整数。");
    if (options.positive && number <= 0) throw new Error(label + "必须大于 0。");
    const min = field.min ? Math.max(options.min ?? -Infinity, Number(field.min)) : options.min;
    const max = field.max ? Math.min(options.max ?? Infinity, Number(field.max)) : options.max;
    if (min !== undefined && number < min) throw new Error(label + "不能低于 " + min + "。");
    if (max !== undefined && number > max) throw new Error(label + "不能超过 " + max + "。");
    return number;
  }

  function displayNumber(number, digits = 3) {
    if (!Number.isFinite(number)) throw new Error("超出本练习可计算的范围，请调整输入。");
    if (number !== 0 && Math.abs(number) < 10 ** -digits) return number.toExponential(2);
    return new Intl.NumberFormat("zh-CN", { maximumFractionDigits: digits }).format(number);
  }

  function logAdd(a, b) {
    if (a === -Infinity) return b;
    const high = Math.max(a, b), low = Math.min(a, b);
    return high + Math.log1p(Math.exp(low - high));
  }

  function triangleProbability(n, k) {
    if (k === 0) return "1";
    // P(0) = (2/3)^n and P(x+1)/P(x) = (n-x)/(2(x+1)).
    // Summing logs keeps very small upper tails representable.
    let logP = n * Math.log(2 / 3);
    let logTail = -Infinity;
    for (let x = 0; x <= n; x++) {
      if (x >= k) logTail = logAdd(logTail, logP);
      if (x < n) logP += Math.log(n - x) - Math.log(2 * (x + 1));
    }
    if (logTail < Math.log(0.00001)) {
      const exponent = Math.floor(logTail / Math.LN10);
      const coefficient = Math.exp(logTail - exponent * Math.LN10);
      return coefficient.toFixed(3) + " × 10^(" + exponent + ")";
    }
    const p = Math.min(1, Math.exp(logTail));
    return p >= 0.999995 ? "> 0.99999" : p.toFixed(5);
  }

  function calculate(root, type) {
    const read = (key, label, options) => readNumber(root, key, label, options);
    if (type === "salt") {
      const meat = read("meat", "原肉质量", { positive: true });
      const rate = read("rate", "撒盐比例", { min: 0, max: 100 });
      return "干撒盐 " + displayNumber(meat * (rate / 100)) + " g。分母是 " + displayNumber(meat)
        + " g 原肉，按原肉质量的 " + displayNumber(rate) + "% 计算。";
    }
    if (type === "heat") {
      const ratio = read("ratio", "厚度比", { positive: true });
      return "特征传热时间约为原来的 " + displayNumber(ratio ** 2)
        + " 倍。适用于相同形状和热物性、相似边界条件下的尺度比较；食品安全仍需按实测中心温度和经验证的工艺判断。";
    }
    if (type === "coffee") {
      const dose = read("dose", "干粉质量", { positive: true });
      const drink = read("beverage", "实际饮液质量", { positive: true });
      const tds = read("tds", "TDS 百分数", { min: 0, max: 100 });
      const solids = drink * (tds / 100);
      if (solids > dose + dose * 1e-12) throw new Error("杯中溶质超过干粉质量，请核对 TDS 百分数与质量单位。");
      return "杯中回收率 EY 约 " + displayNumber(solids / dose * 100) + "%，饮液中约含 "
        + displayNumber(solids) + " g 可溶固体。按出杯质量计算，粉渣中滞留的饮液另计。";
    }
    const n = read("n", "独立评委数", { integer: true, min: 1, max: 10000 });
    const k = read("k", "答对人数", { integer: true, min: 0 });
    if (k > n) throw new Error("答对人数不能多于独立评委数。");
    const p = triangleProbability(n, k);
    return "纯猜条件下，" + n + " 人中至少 " + k + " 人答对的单侧概率 p "
      + (p.startsWith(">") ? p : "≈ " + p) + "。假设每人独立判断一次，猜中概率为 1/3。";
  }

  function mountCalculators() {
    for (const root of document.querySelectorAll("[data-calc]")) {
      const type = root.dataset.calc;
      const output = root.querySelector("[data-result]");
      if (!output || !Object.hasOwn(defaultValues, type)) continue;
      for (const field of root.querySelectorAll("input[data-var]")) {
        if (!field.hasAttribute("value") && field.value === "" && Object.hasOwn(defaultValues[type], field.dataset.var)) {
          field.value = String(defaultValues[type][field.dataset.var]);
        }
      }
      output.setAttribute("aria-live", "polite");
      function update() {
        try {
          output.textContent = calculate(root, type);
          output.removeAttribute("data-error");
        } catch (error) {
          output.textContent = error.message;
          output.setAttribute("data-error", "");
        }
      }
      root.addEventListener("input", update);
      root.addEventListener("change", update);
      root.addEventListener("submit", (event) => { event.preventDefault(); update(); });
      update();
    }
  }

  function mountReader() {
    const folds = [...document.querySelectorAll("details.chapter-fold")];
    if (!folds.length) return;
    const controls = document.querySelector(".reader-controls");
    const button = controls.querySelector("button");
    button.setAttribute("aria-controls", folds.map(fold => fold.parentElement.id).join(" "));
    const compact = window.matchMedia("(max-width: 48rem)");
    let printState;

    function setButton() {
      const allOpen = folds.every(fold => fold.open);
      button.textContent = allOpen ? "收起各节" : "展开全文";
    }
    function reveal(hash) {
      let name;
      try { name = decodeURIComponent(hash.slice(1)); } catch { return; }
      const target = document.getElementById(name);
      if (!target) return;
      const section = target.closest(".reader-unit");
      if (section) section.querySelector(".chapter-fold").open = true;
      for (let ancestor = target; ancestor; ancestor = ancestor.parentElement) {
        if (ancestor.tagName === "DETAILS") ancestor.open = true;
      }
      return target;
    }
    function visitHash() {
      if (!location.hash) return;
      const target = reveal(location.hash);
      if (target) requestAnimationFrame(() => target.scrollIntoView({block:"start"}));
    }
    function layout() {
      for (const fold of folds) {
        fold.open = !compact.matches || fold.contains(document.activeElement);
      }
      visitHash();
      setButton();
    }
    button.addEventListener("click", () => {
      const expand = !folds.every(fold => fold.open);
      for (const fold of folds) fold.open = expand;
      setButton();
    });
    for (const fold of folds) fold.addEventListener("toggle", setButton);
    document.addEventListener("click", event => {
      const link = event.target.closest?.('a[href^="#"]');
      if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const menu = link.closest(".mobile-contents");
      if (menu) menu.open = false;
      reveal(link.hash);
    });
    compact.addEventListener("change", layout);
    window.addEventListener("hashchange", visitHash);
    window.addEventListener("beforeprint", () => {
      if (printState) return;
      printState = [...document.querySelectorAll("details")].map(el => [el, el.open]);
      for (const [el] of printState) el.open = true;
    });
    window.addEventListener("afterprint", () => {
      for (const [el, open] of printState || []) el.open = open;
      printState = undefined;
    });
    controls.hidden = false;
    layout();
  }

  function mountTableScroll() {
    const tables = [...document.querySelectorAll(".table-scroll")];
    if (!tables.length || document.body.classList.contains("book")) return;
    function describe(wrapper) {
      const scrollable = wrapper.clientWidth > 0 && wrapper.scrollWidth > wrapper.clientWidth + 2;
      wrapper.toggleAttribute("data-scroll", scrollable);
      if (scrollable) {
        wrapper.tabIndex = 0;
        wrapper.setAttribute("role", "region");
        wrapper.setAttribute("aria-label", wrapper.querySelector("caption").textContent + "，可左右滚动");
      } else {
        wrapper.removeAttribute("tabindex");
        wrapper.removeAttribute("role");
        wrapper.removeAttribute("aria-label");
      }
    }
    tables.forEach(describe);
    if ("ResizeObserver" in window) {
      const observer = new ResizeObserver(entries => entries.forEach(entry => describe(entry.target)));
      tables.forEach(table => observer.observe(table));
    } else {
      window.addEventListener("resize", () => tables.forEach(describe));
      document.addEventListener("toggle", () => tables.forEach(describe), true);
    }
  }

  function mountChapterNav() {
    const links = Array.from(document.querySelectorAll('.side a[href^="#"]'));
    const lessons = Array.from(document.querySelectorAll("article .lesson[id]"));
    if (!links.length || !lessons.length) return;
    const nav = new Map();
    for (const link of links) {
      let target = link.hash.slice(1);
      try { target = decodeURIComponent(target); } catch { continue; }
      if (!nav.has(target)) nav.set(target, []);
      nav.get(target).push(link);
    }
    const tracked = lessons.filter((lesson) => nav.has(lesson.id));
    if (!tracked.length) return;
    let observer, current, queued = false;
    const at = () => Math.min(120, Math.round(window.innerHeight * 0.22));
    function refresh() {
      let next = tracked[0];
      const line = at() + 1;
      for (const lesson of tracked) {
        if (lesson.getBoundingClientRect().top > line) break;
        next = lesson;
      }
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) next = tracked[tracked.length - 1];
      if (current === next.id) return;
      current = next.id;
      for (const link of links) link.removeAttribute("aria-current");
      for (const link of nav.get(current)) link.setAttribute("aria-current", "location");
    }
    function schedule() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; refresh(); });
    }
    function observe() {
      if (observer) observer.disconnect();
      const bottom = Math.max(0, window.innerHeight - at() - 2);
      observer = new IntersectionObserver(schedule, { rootMargin: "-" + at() + "px 0px -" + bottom + "px 0px" });
      for (const lesson of tracked) observer.observe(lesson);
      schedule();
    }
    if ("IntersectionObserver" in window) {
      observe();
      window.addEventListener("resize", observe);
    } else {
      window.addEventListener("scroll", schedule, { passive: true });
      window.addEventListener("resize", schedule);
    }
    window.addEventListener("hashchange", schedule);
    window.addEventListener("pageshow", schedule);
    refresh();
  }

  function mountTerms() {
    const input = document.querySelector(".term-search");
    if (!input) return;
    const terms = Array.from(document.querySelectorAll(".index-term[data-words]"), (element) => ({
      element, searchable: normalize(element.dataset.words + " " + element.textContent)
    }));
    const groups = Array.from(document.querySelectorAll(".term-group"));
    const count = document.querySelector(".term-count");
    if (count) count.setAttribute("aria-live", "polite");
    function render() {
      const query = words(input.value);
      let matches = 0;
      for (const { element, searchable } of terms) {
        element.hidden = !query.every((term) => searchable.includes(term));
        if (!element.hidden) matches++;
      }
      for (const group of groups) group.hidden = !group.querySelector(".index-term[data-words]:not([hidden])");
      if (count) count.textContent = matches ? (query.length ? "匹配 " : "共 ") + matches + " 个术语。"
        : "没有匹配的术语。请换一个中文词或英文名。";
    }
    onSearchInput(input, render);
    render();
  }

  function mountProgress() {
    const buttons = Array.from(document.querySelectorAll("button[data-progress]"));
    const labels = Array.from(document.querySelectorAll("[data-read-indicator]"));
    if (!buttons.length && !labels.length) return;
    const prefix = "food-science-atlas.read.v1.";
    const memory = new Map();
    let available = true;
    function read(id) {
      if (available) {
        try { return localStorage.getItem(prefix + id) === "1"; }
        catch { available = false; }
      }
      return memory.get(id) || false;
    }
    function write(id, isRead) {
      memory.set(id, isRead);
      if (!available) return;
      try {
        if (isRead) localStorage.setItem(prefix + id, "1");
        else localStorage.removeItem(prefix + id);
      } catch { available = false; }
    }
    function render() {
      for (const button of buttons) {
        const isRead = read(button.dataset.progress);
        button.setAttribute("aria-pressed", String(isRead));
        button.textContent = isRead ? "已读 · 撤销标记" : "标记本章已读";
        if (!available) button.title = "浏览器未提供持久存储，标记仅在当前页面有效。";
      }
      for (const label of labels) {
        const isRead = read(label.dataset.readIndicator);
        label.textContent = isRead ? "已读" : "";
        label.hidden = !isRead;
      }
    }
    for (const button of buttons) {
      if (!button.hasAttribute("type")) button.type = "button";
      button.addEventListener("click", () => { write(button.dataset.progress, !read(button.dataset.progress)); render(); });
    }
    window.addEventListener("storage", (event) => { if (event.key === null || event.key.startsWith(prefix)) render(); });
    window.addEventListener("pageshow", render);
    render();
  }

  function init() {
    mountSearch();
    mountCalculators();
    mountReader();
    mountTableScroll();
    mountChapterNav();
    mountTerms();
    mountProgress();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
