const { Plugin, BasesView, setIcon, Keymap } = require("obsidian");

const VIEW_TYPE = "viscerium-unit-cards";

const UNIT_SCALES_PATH = "System/Unit Scales.md";

const CLASS_ICONS = {
  infantry: "shield",
  cavalry: "shield-plus",
  artillery: "crosshair",
  vehicle: "truck",
  aircraft: "plane",
  vessel: "ship",
  creature: "paw-print",
  construct: "bot",
  installation: "landmark",
  myrkild: "biohazard",
};

const ENGAGEMENT_ICONS = {
  melee: "swords",
  ranged: "crosshair",
  hybrid: "scan-line",
  support: "heart-pulse",
  mixed: "shuffle",
  "non-combat": "circle-off",
};

const ROLE_ICONS = {
  frontline: "shield",
  shock: "chevrons-up",
  assault: "swords",
  "fire-support": "crosshair",
  skirmish: "footprints",
  reconnaissance: "binoculars",
  infiltration: "eye-off",
  hunter: "target",
  defence: "shield-check",
  siege: "bomb",
  command: "crown",
  transport: "truck",
  engineering: "wrench",
  logistics: "package",
  support: "life-buoy",
};

function clean(value) {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(clean).filter(Boolean);
  return String(value).trim();
}

function list(value) {
  if (Array.isArray(value)) return value.map(clean).filter(Boolean);
  if (value === null || value === undefined || value === "") return [];
  if (typeof value === "string" && value.includes(",")) {
    return value.split(",").map((v) => v.trim()).filter(Boolean);
  }
  return [clean(value)].filter(Boolean);
}

function slug(value) {
  return clean(value).toLowerCase().replace(/\s+/g, "-").replace(/_/g, "-");
}

function humanize(value) {
  const text = clean(value).replace(/[-_]+/g, " ");
  if (!text) return "";
  return text.replace(/\b\w/g, (m) => m.toUpperCase());
}

function scaleLevel(scales, key, raw) {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const value = slug(raw);
  if (!value) return null;
  return scales[key].groups.flatMap(group => group.levels).find(level => String(level.value) === value) || null;
}

function validScales(scales) {
  return ["scale", "formation", "threat", "protection", "mobility"].every(key =>
    Array.isArray(scales?.[key]?.groups) && scales[key].groups.length > 0
    && scales[key].groups.every(group => Array.isArray(group?.levels) && group.levels.length > 0));
}

function addNumeral(parent, value, glyphs) {
  const text = String(value ?? "?");
  const path = glyphs?.[text];
  if (!path) {
    parent.setText(text);
    return;
  }
  const doc = parent.ownerDocument;
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [name, attr] of Object.entries({ viewBox: "0 0 24 24", width: "1.15em", height: "1.4em", fill: "none", stroke: "currentColor", "stroke-width": "1.7", "stroke-linecap": "square", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" })) svg.setAttribute(name, attr);
  const shape = doc.createElementNS("http://www.w3.org/2000/svg", "path");
  shape.setAttribute("d", path);
  svg.appendChild(shape);
  parent.setAttr("aria-label", text);
  parent.setAttr("role", "img");
  parent.setAttr("title", text);
  parent.appendChild(svg);
}

function icon(parent, name, cls = "") {
  const el = parent.createSpan({ cls });
  try {
    setIcon(el, name);
  } catch (_) {
    el.setText("•");
  }
  return el;
}

function resolveImage(app, value, contextFile) {
  if (!value) return null;
  if (Array.isArray(value)) return value.length ? resolveImage(app, value[0], contextFile) : null;

  if (typeof value === "object" && typeof value.toString === "function") {
    const str = value.toString();
    if (str && str !== "[object Object]") return resolveImage(app, str, contextFile);
  }

  if (typeof value !== "string") return null;
  const str = value.trim();
  if (!str) return null;
  if (/^https?:\/\//i.test(str)) return str;

  const wiki = str.match(/^!?\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]$/);
  const md = str.match(/^!\[[^\]]*\]\(([^)]+)\)$/);
  const linkpath = wiki ? wiki[1] : md ? md[1] : str;
  if (/^https?:\/\//i.test(linkpath)) return linkpath;

  const file = app.metadataCache.getFirstLinkpathDest(linkpath, contextFile.path);
  return file ? app.vault.getResourcePath(file) : null;
}

function resolveProfile(frontmatter, file, scales) {
  frontmatter = RC.profileFields(frontmatter);
  const scope = slug(frontmatter.profile_scope) || "profile";
  const unitClass = slug(frontmatter.unit_class);
  const role = slug(frontmatter.primary_role);
  const engagement = slug(frontmatter.engagement);
  const threatLevel = scaleLevel(scales, "threat", frontmatter.threat_rating);
  return {
    title: clean(frontmatter.title || frontmatter.unit_name || file.basename),
    era: clean(frontmatter.era),
    faction: list(frontmatter.faction),
    scope,
    composition: RC.formatComposition(frontmatter.composition),
    physicalScale: clean(frontmatter.physical_scale),
    formationScale: clean(frontmatter.formation_scale),
    unitClass,
    engagement,
    role,
    traits: list(frontmatter.traits),
    threat: threatLevel?.value ?? null,
    threatLevel,
    protection: scaleLevel(scales, "protection", frontmatter.protection),
    mobility: scaleLevel(scales, "mobility", frontmatter.mobility),
    physicalLevel: scaleLevel(scales, "scale", frontmatter.physical_scale),
    formationLevel: scaleLevel(scales, "formation", frontmatter.formation_scale),
    disposition: clean(frontmatter.disposition),
    intelligence: clean(frontmatter.intelligence),
    description: clean(frontmatter.description),
    image: frontmatter.image || frontmatter.headerImage || null,
    species: clean(frontmatter.myrkild_species || frontmatter.species),
    origin: clean(frontmatter.origin),
    subtype: clean(frontmatter.subtype),
    strain: clean(frontmatter.strain),
  };
}

class VisceriumUnitCardsView extends BasesView {
  constructor(controller, containerEl) {
    super(controller);
    this.type = VIEW_TYPE;
    this.containerEl = containerEl;
    this.hoverPopover = null;
  }

  onload() {
    this.registerEvent(this.app.metadataCache.on("changed", file => {
      if ((file.path === UNIT_SCALES_PATH || (this.type !== VIEW_TYPE && (REFERENCE_PATHS.includes(file.path)||file.path===INTENTION_PATH))) && this.data) this.onDataUpdated();
    }));
  }

  onDataUpdated() {
    this.containerEl.empty();
    const scales = this.app.metadataCache.getCache(UNIT_SCALES_PATH)?.frontmatter?.scales;
    if (!validScales(scales)) {
      this.containerEl.createDiv({ text: "UNIT scales unavailable. Check System/Unit Scales.md and reload the Base." });
      return;
    }

    const cardSize = Number(this.config.get("cardSize")) || 320;
    const density = String(this.config.get("density") || "detailed");
    const root = this.containerEl.createDiv({ cls: `viscerium-unit-cards-root is-${density}` });
    root.style.setProperty("--vuc-card-width", `${cardSize}px`);

    const groups = this.data.groupedData || [];
    for (const group of groups) {
      const hasKey = typeof group.hasKey === "function" && group.hasKey();
      let grid = root;

      if (hasKey) {
        const groupEl = root.createDiv({ cls: "vuc-group" });
        const heading = groupEl.createDiv({ cls: "vuc-group-heading" });
        heading.setText(group.key?.toString() || "Uncategorised");
        grid = groupEl.createDiv({ cls: "vuc-card-grid" });
      } else if (!root.querySelector(":scope > .vuc-card-grid")) {
        grid = root.createDiv({ cls: "vuc-card-grid" });
      } else {
        grid = root.querySelector(":scope > .vuc-card-grid");
      }

      for (const entry of group.entries || []) {
        this.renderCard(grid, entry, density, scales);
      }
    }
  }

  renderCard(parent, entry, density, scales) {
    const file = entry.file;
    if (!file) return;

    const cache = this.app.metadataCache.getFileCache(file);
    const fm = cache?.frontmatter || {};
    const data = resolveProfile(fm, file, scales);
    const threatColor = data.threatLevel?.color || scales.threat.groups[0]?.levels?.[0]?.color || "currentColor";

    const card = parent.createDiv({ cls: "vuc-card" });
    card.style.setProperty("--vuc-threat-color", threatColor);
    card.dataset.scope = data.scope;
    card.dataset.era = slug(data.era);
    card.dataset.threat = data.threat === null ? "unknown" : String(data.threat);

    this.renderHeader(card, data);
    this.renderArt(card, data, file);
    this.renderIdentity(card, data);
    this.renderBody(card, data, density);
    this.renderStats(card, data, scales);
    this.bindCardNavigation(card, file, data.title);
  }

  renderHeader(card, data) {
    const header = card.createDiv({ cls: "vuc-header" });
    const title = header.createDiv({ cls: "vuc-title" });
    title.setText(data.title);
    const scope = header.createDiv({ cls: "vuc-scope" });
    icon(scope, data.scope === "unit" ? "users-round" : data.scope === "entity" ? "circle-dot" : "badge", "vuc-scope-icon");
    scope.createSpan({ text: data.scope === "profile" ? "PROFILE" : data.scope.toUpperCase() });

    const eraBar = card.createDiv({ cls: "vuc-era-bar" });
    const eraLeft = eraBar.createDiv({ cls: "vuc-era" });
    icon(eraLeft, "hexagon", "vuc-era-icon");
    eraLeft.createSpan({ text: data.era || "UNASSIGNED" });
    const context = data.faction.length ? data.faction.join(" · ") : data.species || data.origin;
    if (context) eraBar.createDiv({ cls: "vuc-era-context", text: context });
  }

  renderArt(card, data, file) {
    const art = card.createDiv({ cls: "vuc-art" });
    const imageUrl = resolveImage(this.app, data.image, file);
    if (imageUrl) {
      const img = art.createEl("img", { cls: "vuc-art-image", attr: { src: imageUrl, alt: "" } });
      img.setAttr("loading", "lazy");
    } else {
      art.addClass("is-placeholder");
      icon(art, data.unitClass === "myrkild" ? "biohazard" : "image", "vuc-art-placeholder-icon");
      art.createDiv({ cls: "vuc-art-placeholder-label", text: data.era || "VISCERIUM" });
    }
  }

  renderIdentity(card, data) {
    const identity = card.createDiv({ cls: "vuc-identity-strip" });
    this.addIdentity(identity, CLASS_ICONS[data.unitClass] || "badge", humanize(data.unitClass || "Profile"));
    if (data.engagement) this.addIdentity(identity, ENGAGEMENT_ICONS[data.engagement] || "swords", humanize(data.engagement));
    if (data.role) this.addIdentity(identity, ROLE_ICONS[data.role] || "target", humanize(data.role));
  }

  renderBody(card, data, density) {
    const body = card.createDiv({ cls: "vuc-body" });

    const details = body.createDiv({ cls: "vuc-details" });
    if ((data.scope === "unit" || data.scope === "entity") && data.composition) this.addDetail(details, "users-round", "Composition", data.composition, "vuc-composition");
    if (data.scope === "unit" && data.formationLevel) {
      this.addDetail(details, "layers-3", "Formation", data.formationLevel.label);
    }
    if (data.scope === "entity" && data.physicalLevel) {
      this.addDetail(details, "ruler", "Scale", data.physicalLevel.label);
    }

    const meta = [data.origin, data.strain, data.subtype].filter(Boolean);
    if (meta.length) {
      const metaRow = body.createDiv({ cls: "vuc-meta" });
      for (const item of meta.slice(0, 3)) metaRow.createSpan({ cls: "vuc-meta-chip", text: item });
    }

    if (data.traits.length) {
      const traits = body.createDiv({ cls: "vuc-traits" });
      for (const trait of data.traits.slice(0, density === "compact" ? 3 : 5)) {
        const chip = traits.createSpan({ cls: "vuc-trait" });
        icon(chip, "diamond", "vuc-trait-icon");
        chip.createSpan({ text: humanize(trait) });
      }
    }

    if (density !== "compact" && data.description) {
      body.createDiv({ cls: "vuc-description", text: data.description });
    }
  }

  renderStats(card, data, scales) {
    const stats = card.createDiv({ cls: "vuc-stats" });
    this.addThreat(stats, data.threatLevel, scales.threat.label, scales.pentadic);
    this.addStat(stats, "shield", scales.protection.label, data.protection, scales.pentadic);
    this.addStat(stats, "chevrons-right", scales.mobility.label, data.mobility, scales.pentadic);
  }

  bindCardNavigation(card, file, title) {
    card.setAttr("tabindex", "0");
    card.setAttr("role", "link");
    card.setAttr("aria-label", `Open ${title}`);

    card.addEventListener("click", (event) => {
      const target = event.target;
      if (target instanceof Element && target.closest("a, button")) return;
      const newTab = Keymap.isModEvent(event);
      void this.app.workspace.openLinkText(file.path, "", newTab);
    });

    card.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      void this.app.workspace.openLinkText(file.path, "", false);
    });

    card.addEventListener("mouseover", (event) => {
      this.app.workspace.trigger("hover-link", {
        event,
        source: "bases",
        hoverParent: this,
        targetEl: card,
        linktext: file.path,
      });
    });
  }

  addIdentity(parent, iconName, text) {
    const item = parent.createDiv({ cls: "vuc-identity" });
    icon(item, iconName, "vuc-identity-icon");
    item.createSpan({ text });
  }

  addDetail(parent, iconName, label, value, extraClass = "") {
    const row = parent.createDiv({ cls: ["vuc-detail",extraClass].filter(Boolean).join(" ") });
    icon(row, iconName, "vuc-detail-icon");
    row.createSpan({ cls: "vuc-detail-label", text: label });
    row.createSpan({ cls: "vuc-detail-value", text: value });
  }

  addThreat(parent, threat, label, glyphs) {
    const stat = parent.createDiv({ cls: "vuc-stat is-threat" });
    const top = stat.createDiv({ cls: "vuc-stat-label" });
    icon(top, "skull", "vuc-stat-icon");
    top.createSpan({ text: label });
    addNumeral(stat.createDiv({ cls: "vuc-threat-badge" }), threat?.numeral, glyphs);
    if (threat) stat.createDiv({ cls: "vuc-stat-raw", text: threat.label });
  }

  addStat(parent, iconName, label, level, glyphs) {
    const stat = parent.createDiv({ cls: "vuc-stat" });
    const top = stat.createDiv({ cls: "vuc-stat-label" });
    icon(top, iconName, "vuc-stat-icon");
    top.createSpan({ text: label });
    addNumeral(stat.createDiv({ cls: "vuc-stat-value" }), level?.numeral, glyphs);
    if (level) stat.createDiv({ cls: "vuc-stat-raw", text: level.label });
  }
}


const MATRIX_TYPE = "viscerium-unit-matrix";
const ASSESS_TYPE = "viscerium-threat-assessor";
// BEGIN ROSTER CORE
function rosterCore(registry={},scales={}){
  const UNKNOWN="unclassified", NA="not-applicable";
  const TIERS=(registry.tiers||[]).map(x=>x.id);
  const ROLES=(registry.roles||[]).map(x=>x.id);
  const ALIASES=registry.role_aliases||{};
  const AXES={unit_tier:"Tier",primary_role:"Role",threat_rating:"Threat",era:"Era",faction:"Faction / species",myrkild_species:"Myrkild species",physical_scale:"Physical scale",formation_scale:"Formation scale",unit_class:"Class",profile_scope:"Scope",engagement:"Engagement",origin:"Origin",target_specialisation:"Target specialisation",traits:"Traits",subtype:"Variant",natural_host:"Natural host",rarity:"Rarity",morphotype:"Morphotype",protection:"Protection",mobility:"Mobility"};
  const key=v=>typeof v==="string"?v.trim().toLowerCase().replace(/[ _]+/g,"-"):typeof v==="number"&&Number.isFinite(v)?String(v):"";
  const values=v=>(Array.isArray(v)?v:typeof v==="string"?v.split(","):[v]).map(key).filter(x=>x&&x!=="unknown"&&x!=="unassigned");
  function profileFields(p){
    return {...p,
      unit_class:p.unit_class||(key(p.type)==="myrkild-unit"?"myrkild":null),
      primary_role:p.primary_role||p.role||null
    };
  }
  function role(v){const k=key(v);if(k===NA)return NA;const r=Object.prototype.hasOwnProperty.call(ALIASES,k)?ALIASES[k]:k;return ROLES.includes(r)?r:UNKNOWN;}
  function scopeMismatch(p,axis){
    const scope=key(p.profile_scope);
    return (axis==="physical_scale"&&scope==="unit")||(axis==="formation_scale"&&scope==="entity");
  }
  function threatKey(value){
    if(key(value)===NA)return NA;
    const n=rating(value);
    return n===null?UNKNOWN:String(n);
  }
  function axesFor(p,axis,secondary=false,orders={}){
    p=profileFields(p);
    if(scopeMismatch(p,axis))return [NA];
    let vals;
    if(axis==="primary_role") vals=[role(p.primary_role||p.role),...(secondary?values(p.secondary_roles).map(role):[])];
    else if(axis==="faction") vals=values(p.faction).some(v=>v!==UNKNOWN&&v!==NA)?values(p.faction):values(p.myrkild_species);
    else if(axis==="threat_rating") vals=[threatKey(p.threat_rating)];
    else if(axis==="unit_tier") vals=values(p.unit_tier).map(v=>Object.hasOwn(registry.tier_aliases||{},v)?registry.tier_aliases[v]:v);
    else if(axis==="target_specialisation") {
      vals=values(p.target_specialisation);
      if(!vals.length) vals=values(p.traits).filter(v=>Object.hasOwn(registry.trait_targets||{},v)).map(v=>registry.trait_targets[v]);
    }
    else vals=values(p[axis]);
    if(orders[axis]) vals=vals.map(v=>orders[axis].includes(v)||v===NA?v:UNKNOWN);
    return [...new Set(vals.length?vals:[UNKNOWN])];
  }
  function buildMatrix(profiles,{rowAxis="unit_tier",colAxis="primary_role",secondary=false,orders={},filters={},search=""}={}){
    if(!Object.prototype.hasOwnProperty.call(AXES,rowAxis)||!Object.prototype.hasOwnProperty.call(AXES,colAxis)||rowAxis===colAxis) throw Error("Choose two different supported axes.");
    orders={unit_tier:TIERS,primary_role:ROLES,era:["citadel","smog","nearsight","entropy"],profile_scope:["entity","unit"],...orders};
    const unique=[...new Map(profiles.filter(p=>typeof p.path==="string"&&p.path).map(p=>[p.path,p])).values()];
    const query=typeof search==="string"?search.trim().toLowerCase():"";
    const included=unique.filter(p=>Object.entries(filters).every(([axis,v])=>!v||axesFor(p,axis,secondary,orders).includes(v))&&(!query||[p.title,p.unit_name,p.path,formatComposition(p.composition)].some(v=>typeof v==="string"&&v.toLowerCase().includes(query))));
    const keys=axis=>{
      const observed=new Set(included.flatMap(p=>axesFor(p,axis,secondary,orders)));
      const fixed=orders[axis]||[];
      return [...new Set([...fixed,...[...observed].filter(v=>v!==UNKNOWN&&!fixed.includes(v)).sort(),UNKNOWN])];
    };
    const rows=keys(rowAxis),columns=keys(colAxis);
    const cells=Object.fromEntries(rows.map(r=>[r,Object.fromEntries(columns.map(c=>[c,[]]))]));
    for(const p of included) for(const r of axesFor(p,rowAxis,secondary,orders)) for(const c of axesFor(p,colAxis,secondary,orders)) cells[r][c].push(p);
    const occupied=rows.reduce((n,r)=>n+columns.filter(c=>cells[r][c].length).length,0);
    const classifiedOccupied=rows.filter(r=>r!==UNKNOWN&&r!==NA).reduce((n,r)=>n+columns.filter(c=>c!==UNKNOWN&&c!==NA&&cells[r][c].length).length,0);
    const unresolved=included.filter(p=>[rowAxis,colAxis].some(a=>axesFor(p,a,secondary,orders).includes(UNKNOWN))).length;
    const inapplicable=included.filter(p=>[rowAxis,colAxis].some(a=>axesFor(p,a,secondary,orders).includes(NA))).length;
    return {rows,columns,cells,profiles:included.length,occupied,classifiedOccupied,unresolved,inapplicable};
  }
  // Group adjacent levels by the severity labels defined in Unit Scales.
  const BANDS=[];
  for(const group of scales.threat?.groups||[]) for(const level of group.levels||[]){
    const n=rating(level.value);
    if(n===null)continue;
    const previous=BANDS[BANDS.length-1];
    if(previous&&previous.severity===level.label&&n===previous.max+1){
      previous.max=n;previous.label+=" / "+group.definition;
    }else BANDS.push({id:String(n),severity:level.label,label:level.label+": "+group.definition,min:n,max:n});
  }
  function rating(v){if(typeof v==="number"&&Number.isInteger(v)&&v>=0&&v<=10)return v;if(typeof v==="string"&&/^(?:[0-9]|10)$/.test(v.trim()))return Number(v);return null;}
  function referenceRating(reference,era,scope){
    if(!reference||key(reference.era)!==key(era)||key(reference.profile_scope)!==key(scope))return null;
    return rating(reference.threat_rating);
  }
  function assessThreat({era,scope,reference=null,relation="reassess",response="",confirmed=false}={}){
    const fail=reason=>({status:"review",min:null,max:null,reason});
    if(!["citadel","smog","nearsight","entropy"].includes(key(era))||!["entity","unit"].includes(key(scope)))return fail("Choose a known era and profile scope.");
    if(!["unchanged","retained","reassess"].includes(relation))return fail("Choose how the reference relates to the profile.");
    const band=BANDS.find(b=>b.id===response);
    const base=referenceRating(reference,era,scope);
    if(!confirmed)return fail("Confirm the response assessment from the lore first.");
    if(relation==="unchanged"||relation==="retained"){
      if(base===null)return fail("A known reference in the same era and scope is required.");
      if(relation==="unchanged")return band?fail("An unchanged response cannot also select a changed response."):({status:"suggested",min:base,max:base,reason:"Confirmed equivalent response to the selected reference."});
      if(!band)return fail("Assess the additional response required by the changed capabilities.");
      if(band.min===0&&base>0)return fail("A retained combat threat cannot become noncombatant; reassess the whole profile.");
      return {status:"suggested",min:Math.max(base,band.min),max:Math.max(base,band.max),reason:"Highest justified response; no additive trait or era bonus. Combined effects still require review."};
    }
    if(!band)return fail("Assess the whole profile against the established response anchors.");
    return {status:"suggested",min:band.min,max:band.max,reason:"Whole-profile response assessment; reference rating not inherited."};
  }

  const REFERENCES=Array.isArray(registry.references)?registry.references:[];
  function validRegistry(r){
    if(!r||typeof r!=="object"||!Array.isArray(r.references)||!Array.isArray(r.roles)||!Array.isArray(r.tiers))return false;
    for(const xs of [r.roles,r.tiers]){
      if(!xs.length||xs.some(x=>!x||typeof x.id!=="string"||key(x.id)!==x.id||[UNKNOWN,NA,"__proto__","constructor","prototype"].includes(x.id)||typeof x.label!=="string"||!x.label.trim())||new Set(xs.map(x=>x.id)).size!==xs.length)return false;
    }
    const aliasesValid=(m,ids)=>m&&typeof m==="object"&&!Array.isArray(m)&&Object.entries(m).every(([k,v])=>key(k)===k&&ids.includes(v));
    if(!aliasesValid(r.role_aliases,r.roles.map(x=>x.id))||!aliasesValid(r.tier_aliases,r.tiers.map(x=>x.id)))return false;
    if(!r.trait_targets||typeof r.trait_targets!=="object"||Array.isArray(r.trait_targets)||Object.entries(r.trait_targets).some(([k,v])=>key(k)!==k||typeof v!=="string"||!v||key(v)!==v))return false;
    return r.references.every(x=>x&&typeof x.id==="string"&&x.id&&key(x.id)===x.id&&typeof x.title==="string"&&x.title.trim()&&["entity","unit"].includes(key(x.profile_scope))&&(!x.era||["citadel","smog","nearsight","entropy"].includes(key(x.era)))&&(x.threat_rating==null||rating(x.threat_rating)!==null)&&(!x.host_aliases||Array.isArray(x.host_aliases)&&x.host_aliases.every(a=>typeof a==="string")))&&new Set(r.references.map(x=>x.id)).size===r.references.length;
  }
  function referencesFor(target){
    const scope=key(target.profile_scope),era=key(target.era);
    if(!["citadel","smog","nearsight","entropy"].includes(era)||!["entity","unit"].includes(scope))return [];
    return REFERENCES.filter(r=>key(r.profile_scope)===scope&&(!r.era||key(r.era)===era)).map(r=>({...r,path:"@"+r.id,era,profile_scope:scope}));
  }
  function hostReference(target,refs){
    const h=key(target.natural_host);
    if(!h||key(target.profile_scope)!=="entity")return "";
    const matches=refs.filter(r=>values(r.host_aliases).includes(h));
    return matches.length===1?matches[0].path:"";
  }
  function suggestFields({target,reference,confirmed=false,orders={}}={}){
    const result={};
    if(!confirmed||!target||!reference||!key(target.era)||key(target.era)!==key(reference.era)||!["entity","unit"].includes(key(target.profile_scope))||key(target.profile_scope)!==key(reference.profile_scope))return result;
    const fields=key(target.profile_scope)==="entity"?["physical_scale","protection","mobility"]:["formation_scale","protection","mobility"];
    for(const field of fields){
      const raw=key(target[field]),candidate=key(reference[field]);
      if((!raw||raw==="unknown"||raw==="unassigned"||raw==="unclassified")&&orders[field]?.includes(candidate))result[field]=candidate;
    }
    return result;
  }

  // Intentions belong to a roster, never to a dummy unit or inferred empty cell.
  function validIntentions(rows){
    if(!Array.isArray(rows))return false;
    const seen=new Set();
    return rows.every(x=>{
      if(!x||!["citadel","smog","nearsight","entropy"].includes(key(x.era))||typeof x.faction!=="string"||!key(x.faction)||[UNKNOWN,NA,"unknown","unassigned"].includes(key(x.faction))||!TIERS.includes(x.tier)||!ROLES.includes(x.role)||!["planned","intentional-absence"].includes(x.status)||typeof x.reason!=="string"||!x.reason.trim())return false;
      const id=JSON.stringify([key(x.era),key(x.faction),x.tier,x.role]);
      if(seen.has(id))return false;
      seen.add(id);return true;
    });
  }
  function rosterIntentions(rows,era,faction){
    if(!validIntentions(rows))return [];
    return rows.filter(x=>key(x.era)===key(era)&&key(x.faction)===key(faction));
  }
  function cellState(profiles,intention,{restricted=false}={}){
    if(profiles.length){
      if(intention?.status==="intentional-absence")return "conflict";
      if(intention?.status==="planned")return "planned-present";
      return "represented";
    }
    // A narrowed result set cannot demonstrate absence across the whole roster.
    if(restricted)return "filtered";
    return intention?.status||"undetermined";
  }
  function compareRosters(profiles,{era,factions,orders={},intentions=[],restricted=false,filters={}}={}){
    const e=key(era), fs=[...new Set((factions||[]).map(key).filter(Boolean))];
    if(!["citadel","smog","nearsight","entropy"].includes(e)||fs.length!==2||fs.some(f=>[UNKNOWN,NA,"unknown","unassigned"].includes(f)))return null;
    if(!validIntentions(intentions))return null;
    return fs.map(f=>{
      const matrix=buildMatrix(profiles,{rowAxis:"unit_tier",colAxis:"primary_role",orders,filters:{...filters,era:e,faction:f}});
      const notes=rosterIntentions(intentions,e,f);
      const states=Object.fromEntries(TIERS.map(t=>[t,Object.fromEntries(ROLES.map(r=>{
        const intention=notes.find(n=>n.tier===t&&n.role===r);
        const profiles=matrix.cells[t][r];
        return [r,{profiles,intention,state:cellState(profiles,intention,{restricted})}];
      }))]));
      const matched=new Map(Object.values(matrix.cells).flatMap(row=>Object.values(row).flat()).map(p=>[p.path,p]));
      const statuses=new Map();
      for(const p of matched.values()){
        const status=values(p.status)[0]||UNKNOWN;
        statuses.set(status,(statuses.get(status)||0)+1);
      }
      return {faction:f,matrix,states,statuses:[...statuses].sort(([a],[b])=>a.localeCompare(b))};
    });
  }

  function formatComposition(value){
    return (Array.isArray(value)?value:[value]).filter(v=>typeof v==="string").map(v=>v.trim()).filter(Boolean).join("; ");
  }
  return {profileFields,validIntentions,rosterIntentions,cellState,compareRosters,formatComposition,UNKNOWN,NA,TIERS,ROLES,AXES,BANDS,REFERENCES,key,values,role,axesFor,buildMatrix,rating,assessThreat,suggestFields,validRegistry,referencesFor,hostReference};
}
// END ROSTER CORE
const RC = rosterCore();
const INTENTION_PATH="Drafts/Framework/Unit Profiles/Roster Intentions.md";
const REFERENCE_PATHS=["System/Reference Profiles.md","Drafts/Framework/Unit Profiles/Reference Profiles.md"];
function readRegistry(view){
  const shared=REFERENCE_PATHS[0];
  const sharedExists=!!view.app.vault.getAbstractFileByPath(shared);
  const path=sharedExists?shared:REFERENCE_PATHS[1];
  const registry=view.app.metadataCache.getCache(path)?.frontmatter?.classification_registry;
  return {path,registry:RC.validRegistry(registry)?registry:null};
}
function matrixProfiles(view) {
  const profiles = new Map();
  for (const group of view.data?.groupedData || []) for (const entry of group.entries || []) {
    const file = entry.file;
    if (!file) continue;
    const fm = view.app.metadataCache.getFileCache(file)?.frontmatter || {};
    profiles.set(file.path, RC.profileFields({ ...fm, path: file.path, title: clean(fm.title || fm.unit_name || file.basename), entry }));
  }
  return [...profiles.values()];
}
function matrixOrders(scales) {
  const pairs = { threat_rating: "threat", physical_scale: "scale", formation_scale: "formation", protection: "protection", mobility: "mobility" };
  return Object.fromEntries(Object.entries(pairs).map(([axis,k])=>[axis,scales[k].groups.flatMap(g=>g.levels.map(l=>RC.key(l.value)))]));
}
function axisLabel(axis,value,scales,registry={}) {
  if (value === RC.UNKNOWN) return "Unclassified";
  if (value === RC.NA) return "Not applicable";
  if (axis === "threat_rating") {
    const l=scaleLevel(scales,"threat",value);
    return l ? value+" · "+l.label : value;
  }
  if (axis === "era") return value.toUpperCase();
  const controlled=axis==="unit_tier"?registry.tiers:axis==="primary_role"?registry.roles:null;
  if(controlled)return controlled.find(x=>x.id===value)?.label||humanize(value);
  const scaleKey={physical_scale:"scale",formation_scale:"formation",protection:"protection",mobility:"mobility"}[axis];
  if(scaleKey)return scaleLevel(scales,scaleKey,value)?.label||humanize(value);
  return humanize(value);
}
function labelledSelect(parent,label,options,value,onChange) {
  const wrap=parent.createEl("label",{cls:"vum-control"});
  wrap.createSpan({text:label});
  const select=wrap.createEl("select");
  for (const [v,name] of options) select.createEl("option",{attr:{value:v},text:name});
  select.value=options.some(([v])=>v===value)?value:options[0]?.[0]||"";
  select.addEventListener("change",()=>onChange(select.value));
  return select;
}
function profileLink(parent,p,view) {
  const button=parent.createEl("button",{cls:"vum-link",text:p.title,attr:{type:"button",title:p.path}});
  button.addEventListener("click",event=>void view.app.workspace.openLinkText(p.path,"",Keymap.isModEvent(event)));
}
class VisceriumMatrixView extends VisceriumUnitCardsView {
  constructor(controller,containerEl) {
    super(controller,containerEl);
    this.type=MATRIX_TYPE;
    this.filters={};
    this.search="";
  }
  onDataUpdated() {
    this.containerEl.empty();
    const scales=this.app.metadataCache.getCache(UNIT_SCALES_PATH)?.frontmatter?.scales;
    if(!validScales(scales)){this.containerEl.createDiv({text:"UNIT scales unavailable. Check System/Unit Scales.md."});return;}
    const {registry,path}=readRegistry(this);
    if(!registry){this.containerEl.createDiv({text:"Classification registry unavailable or invalid: "+path});return;}
    const RC=rosterCore(registry,scales);
    const profiles=matrixProfiles(this),orders=matrixOrders(scales);
    const root=this.containerEl.createDiv({cls:"vum-root"});
    const toolbar=root.createDiv({cls:"vum-toolbar"});
    const rowAxis=String(this.config.get("rowAxis")||"unit_tier"),colAxis=String(this.config.get("colAxis")||"primary_role");
    const secondary=String(this.config.get("roleMode")||"primary")==="all";
    const mode=String(this.config.get("matrixMode")||"compact");
    for(const axis of ["era","faction","profile_scope","unit_class","engagement","traits"]){
      const available=[...new Set(profiles.flatMap(p=>RC.axesFor(p,axis,false,orders)))].sort();
      if(this.filters[axis]&&!available.includes(this.filters[axis]))delete this.filters[axis];
      labelledSelect(toolbar,RC.AXES[axis],[["","All"],...available.map(v=>[v,axisLabel(axis,v,scales,registry)])],this.filters[axis]||"",v=>{this.filters[axis]=v;render();});
    }
    const searchLabel=toolbar.createEl("label",{cls:"vum-control"});
    searchLabel.createSpan({text:"Find profile"});
    const searchInput=searchLabel.createEl("input",{attr:{type:"search",placeholder:"Name or composition","aria-label":"Find profile"}});
    searchInput.value=this.search;
    searchInput.addEventListener("input",()=>{this.search=searchInput.value;render();});
    const clear=toolbar.createEl("button",{text:"Reset filters",attr:{type:"button"}});
    clear.addEventListener("click",()=>{this.filters={};this.search="";this.onDataUpdated();});
    const output=root.createDiv({cls:"vum-output"});
    const render=()=>{
      output.empty();
      if(rowAxis===colAxis||!Object.hasOwn(RC.AXES,rowAxis)||!Object.hasOwn(RC.AXES,colAxis)){output.createDiv({text:"Choose two different axes in view settings."});return;}
      const m=RC.buildMatrix(profiles,{rowAxis,colAxis,secondary,orders,filters:this.filters,search:this.search});
      output.createDiv({cls:"vum-summary",text:m.profiles+" distinct profiles · "+m.classifiedOccupied+" classified occupied cells · "+m.unresolved+" profiles with unresolved axes · "+m.inapplicable+" with inapplicable axes. Counts measure coverage, not strength."});
      if(!m.profiles)output.createDiv({cls:"vum-summary",text:"No matching profiles. Change filters or check the Base source."});
      const scroll=output.createDiv({cls:"vum-scroll",attr:{tabindex:"0","aria-label":"Scrollable roster matrix"}});
      const table=scroll.createEl("table",{cls:"vum-table"});
      const tr=table.createEl("thead").createEl("tr");
      tr.createEl("th",{text:RC.AXES[rowAxis]+" / "+RC.AXES[colAxis],attr:{scope:"col"}});
      for(const c of m.columns)tr.createEl("th",{text:axisLabel(colAxis,c,scales,registry),attr:{scope:"col"}});
      const tbody=table.createEl("tbody");
      for(const r of m.rows){
        const row=tbody.createEl("tr");
        row.createEl("th",{text:axisLabel(rowAxis,r,scales,registry),attr:{scope:"row"}});
        for(const c of m.columns){
          const ps=m.cells[r][c];
          const cell=row.createEl("td",{cls:ps.length?"vum-filled":"vum-empty"});
          if(!ps.length){cell.setText("—");continue;}
          if(mode==="coverage"){
            const detail=cell.createEl("details");
            detail.createEl("summary",{text:String(ps.length),attr:{"aria-label":ps.length+" profiles; expand to view"}});
            for(const p of ps)profileLink(detail,p,this);
          }else if(mode==="cards"){
            const grid=cell.createDiv({cls:"viscerium-unit-cards-root is-compact vum-cards"});
            for(const p of ps)this.renderCard(grid,p.entry,"compact",scales);
          }else for(const p of ps)profileLink(cell,p,this);
        }
      }
      output.createDiv({cls:"vum-summary",text:"Empty = no matching profiles. Unclassified = missing or unresolved metadata. Multi-value cells are not additive."});
    };
    render();
  }
}
class VisceriumThreatView extends VisceriumUnitCardsView {
  constructor(controller,containerEl){super(controller,containerEl);this.type=ASSESS_TYPE;this.targetPath="";}
  onDataUpdated(){
    this.containerEl.empty();
    const scales=this.app.metadataCache.getCache(UNIT_SCALES_PATH)?.frontmatter?.scales;
    if(!validScales(scales)){this.containerEl.createDiv({text:"UNIT scales unavailable."});return;}
    const {registry,path}=readRegistry(this);
    if(!registry){this.containerEl.createDiv({text:"Classification registry unavailable or invalid: "+path});return;}
    const RC=rosterCore(registry,scales);
    if(RC.BANDS.flatMap(b=>Array.from({length:b.max-b.min+1},(_,i)=>b.min+i)).join(",")!=="0,1,2,3,4,5,6,7,8,9,10"){this.containerEl.createDiv({text:"Threat scale must preserve the existing ordered 0–10 levels for this pilot."});return;}
    const profiles=matrixProfiles(this).sort((a,b)=>a.title.localeCompare(b.title));
    const root=this.containerEl.createDiv({cls:"vum-root"});
    root.createDiv({cls:"vum-summary",text:"Experimental, read-only assessor. Select a reference or assess the whole profile. No changes are saved."});
    const options=profiles.map(p=>[p.path,p.title+" · "+(p.era||"Unknown")+" · "+(p.profile_scope||"Unknown")]);
    if(!options.length){root.createDiv({text:"No matching profiles."});return;}
    const select=labelledSelect(root,"Profile",options,this.targetPath,v=>{this.targetPath=v;render();});
    this.targetPath=select.value;
    const panel=root.createDiv({cls:"vum-assessor"});
    const render=()=>{
      panel.empty();
      const target=profiles.find(p=>p.path===this.targetPath);
      if(!target)return;
      profileLink(panel,target,this);
      panel.createDiv({text:"Represented scope: "+(clean(target.profile_scope)||"Not recorded")});
      panel.createDiv({text:"Composition: "+(RC.formatComposition(target.composition)||"Not recorded")});
      panel.createDiv({text:"Existing traits: "+(list(target.traits).join(", ")||"Not recorded")});
      const scope=RC.key(target.profile_scope),era=RC.key(target.era);
      const anchors=RC.referencesFor(target);
      const proposed=RC.hostReference(target,anchors);
      if(target.natural_host)panel.createDiv({cls:"vum-summary",text:"Natural host: "+clean(target.natural_host)+(proposed?" · reference suggested; confirm applicability.":" · no unambiguous reference match.")});
      if(target.member_profile){
        const raw=list(target.member_profile)[0]||"";
        const link=raw.replace(/^\[\[|\]\]$/g,"").split("|")[0].split("#")[0];
        const member=this.app.metadataCache.getFirstLinkpathDest(link,target.path);
        if(member)profileLink(panel,{path:member.path,title:"Member profile: "+member.basename},this);
        else panel.createDiv({cls:"vum-summary",text:"Member profile: "+raw+" (unresolved)"});
        panel.createDiv({cls:"vum-summary",text:"Member threat is not formation threat; assess the represented group separately."});
      }
      const refs=[...anchors,...profiles.filter(p=>p.path!==target.path&&RC.key(p.era)===era&&RC.key(p.profile_scope)===scope )];
      const reference=labelledSelect(panel,"Reference (same era / scope)",[["","None"],...refs.map(p=>[p.path,p.title+" · "+(RC.rating(p.threat_rating)===null?"descriptor reference":p.threat_rating)])],proposed,()=>update());
      const relation=labelledSelect(panel,"Comparison",[["reassess","Assess whole profile"],["unchanged","Equivalent response"],["retained","Baseline retained; additional capability"]],"reassess",()=>update());
      const response=labelledSelect(panel,"Required response",[["","Not assessed"],...RC.BANDS.map(b=>[b.id,b.label])],"",()=>update());
      const label=panel.createEl("label",{cls:"vum-confirm"});
      const confirm=label.createEl("input",{attr:{type:"checkbox"}});
      label.createSpan({text:"Confirmed from lore, including combined effects and era-appropriate counterplay"});
      confirm.addEventListener("change",()=>show());
      const inheritance=panel.createEl("label",{cls:"vum-confirm"});
      const same=inheritance.createEl("input",{attr:{type:"checkbox"}});
      inheritance.createSpan({text:"Reference size, protection and mobility still apply unchanged (optional)"});
      same.addEventListener("change",()=>show());
      const result=panel.createDiv({cls:"vum-result"});
      const update=()=>{confirm.checked=false;same.checked=false;show();};
      const showReference=ref=>{
        if(ref.source)result.createDiv({cls:"vum-summary",text:"Reference source: "+ref.source});
        if(ref.evidence)result.createDiv({cls:"vum-summary",text:ref.evidence});
        if(ref.reference_kind==="game-archetype")result.createDiv({cls:"vum-summary",text:"Game comparison only. Confirm applicability to VISCERIUM; no imported threat or performance ratings."});
        if(ref.primary_role)result.createDiv({cls:"vum-summary",text:"Reference role: "+humanize(ref.primary_role)+" (comparison only)"});
        if(list(ref.traits).length)result.createDiv({cls:"vum-summary",text:"Reference traits: "+list(ref.traits).join(", ")+" (comparison only)"});
        const suggested=RC.suggestFields({target,reference:ref,confirmed:same.checked,orders:matrixOrders(scales)});
        for(const [axis,v] of Object.entries(suggested))result.createDiv({text:"Suggested missing "+RC.AXES[axis]+": "+axisLabel(axis,v,scales,registry)});
        if(same.checked&&!Object.keys(suggested).length)result.createDiv({cls:"vum-summary",text:"No missing descriptors can safely be inherited from this reference."});
        for(const axis of ["physical_scale","formation_scale","protection","mobility","unit_class","engagement"]){
          result.createDiv({cls:"vum-summary",text:RC.AXES[axis]+": reference "+(clean(ref[axis])||"unknown")+" / profile "+(clean(target[axis])||"unknown")});
        }
      };
      const show=()=>{
        result.empty();
        const ref=refs.find(p=>p.path===reference.value);
        response.disabled=relation.value==="unchanged";
        const assessment=RC.assessThreat({era,scope,reference:ref,relation:relation.value,response:response.disabled?"":response.value,confirmed:confirm.checked});
        const format=n=>axisLabel("threat_rating",String(n),scales);
        result.createDiv({text:assessment.status==="suggested"?"Suggested: "+format(assessment.min)+(assessment.max!==assessment.min?" – "+format(assessment.max):""):"Review required"});
        result.createDiv({cls:"vum-summary",text:assessment.reason});
        const existing=RC.rating(target.threat_rating);
        result.createDiv({text:"Authored rating: "+(existing===null?"Unclassified":format(existing))});
        if(existing!==null&&assessment.status==="suggested"&&(existing<assessment.min||existing>assessment.max))result.createDiv({text:"Discrepancy — review evidence, not the scale."});
        if(ref)showReference(ref);
        result.createDiv({cls:"vum-summary",text:"Traits, irradiation, size and later era never automatically add threat. Tier and role are authored independently."});
      };
      show();
    };
    render();
  }
}


const COMPARISON_TYPE="viscerium-roster-comparison";
function readIntentions(view,core){
  if(!view.app.vault.getAbstractFileByPath(INTENTION_PATH))return [];
  const fm=view.app.metadataCache.getCache(INTENTION_PATH)?.frontmatter;
  return fm&&core.validIntentions(fm.roster_intentions)?fm.roster_intentions:null;
}
class VisceriumComparisonView extends VisceriumUnitCardsView {
  constructor(controller,containerEl){
    super(controller,containerEl);this.type=COMPARISON_TYPE;
    this.selection={era:"",left:"",right:""};
  }
  renderComparisonCell(td,cell){
    if(cell.profiles.length){
      const details=td.createEl("details");
      details.createEl("summary",{text:String(cell.profiles.length)+" profiles"});
      for(const p of cell.profiles)profileLink(details,p,this);
    }else td.createDiv({text:"—"});
    if(cell.intention){
      const label=cell.intention.status==="planned"?"Planned":"Intentional absence";
      td.createDiv({cls:"vum-intention-label",text:cell.state==="conflict"?"Review conflict · "+label:label});
      td.createDiv({cls:"vum-summary",text:cell.intention.reason});
    }
  }
  onDataUpdated(){
    this.containerEl.empty();
    const scales=this.app.metadataCache.getCache(UNIT_SCALES_PATH)?.frontmatter?.scales;
    const {registry,path}=readRegistry(this);
    if(!validScales(scales)||!registry){this.containerEl.createDiv({text:"Check Unit Scales and "+path});return;}
    const core=rosterCore(registry,scales),profiles=matrixProfiles(this),orders=matrixOrders(scales);
    const intentions=readIntentions(this,core);
    const root=this.containerEl.createDiv({cls:"vum-root"});
    root.createDiv({cls:"vum-summary",text:"Compare two rosters in one era. Counts represent profiles, not members, strength or balance. Only profiles returned by this Base are counted."});
    if(intentions===null){root.createDiv({text:"Roster Intentions.md is missing or invalid. Repair the configuration before comparing."});return;}
    if(this.app.vault.getAbstractFileByPath(INTENTION_PATH))profileLink(root,{title:"Edit roster intentions",path:INTENTION_PATH},this);
    const toolbar=root.createDiv({cls:"vum-toolbar"});
    const output=root.createDiv({cls:"vum-output"});
    const eraOptions=[["","Choose era"],...["citadel","smog","nearsight","entropy"].map(e=>[e,e.toUpperCase()])];
    labelledSelect(toolbar,"Era",eraOptions,this.selection.era,v=>{this.selection={era:v,left:"",right:""};this.onDataUpdated();});
    const factions=[...new Set([...profiles.filter(p=>core.key(p.era)===this.selection.era).flatMap(p=>core.axesFor(p,"faction")), ...intentions.filter(n=>core.key(n.era)===this.selection.era).map(n=>core.key(n.faction))])].filter(v=>![core.UNKNOWN,core.NA,"unknown","unassigned"].includes(v)).sort();
    const opts=[["","Choose roster"],...factions.map(f=>[f,humanize(f)])];
    for(const [k,label] of [["left","Roster A"],["right","Roster B"]]){
      if(!factions.includes(this.selection[k]))this.selection[k]="";
      labelledSelect(toolbar,label,opts,this.selection[k],v=>{this.selection[k]=v;render();});
    }
    const render=()=>{
      output.empty();
      // Base filters may hide profiles. Always label empty cells as source-limited;
      // intentions are explicit authored notes, never proof of actual absence.
      const result=core.compareRosters(profiles,{era:this.selection.era,factions:[this.selection.left,this.selection.right],orders,intentions,restricted:true,filters:{profile_scope:String(this.config.get("comparisonScope")||""),status:String(this.config.get("comparisonStatus")||"")}});
      if(!this.selection.era||!this.selection.left||!this.selection.right||!result){output.createDiv({text:"Choose one era and two different rosters."});return;}
      const layout=output.createDiv({cls:"vum-compare"});
      for(const item of result){
        const pane=layout.createDiv({cls:"vum-compare-pane"});
        pane.createEl("h4",{text:humanize(item.faction)});
        pane.createDiv({cls:"vum-summary",text:item.matrix.profiles+" profiles · "+item.matrix.classifiedOccupied+" classified cells · "+item.matrix.unresolved+" unresolved profiles"});
        if(item.statuses.length)pane.createDiv({cls:"vum-summary",text:item.statuses.map(([status,count])=>humanize(status)+": "+count).join(" · ")});
        const scroll=pane.createDiv({cls:"vum-scroll",attr:{tabindex:"0","aria-label":humanize(item.faction)+" roster"}});
        const table=scroll.createEl("table",{cls:"vum-table"});
        const header=table.createEl("thead").createEl("tr");
        header.createEl("th",{text:"Tier / role",attr:{scope:"col"}});
        for(const role of core.ROLES)header.createEl("th",{text:axisLabel("primary_role",role,scales,registry),attr:{scope:"col"}});
        const body=table.createEl("tbody");
        for(const tier of core.TIERS){
          const row=body.createEl("tr");
          row.createEl("th",{text:axisLabel("unit_tier",tier,scales,registry),attr:{scope:"row"}});
          for(const role of core.ROLES){
            const cell=item.states[tier][role];
            const td=row.createEl("td",{cls:"vum-state-"+cell.state});
            this.renderComparisonCell(td,cell);
          }
        }
        const unresolved=new Map();
        for(const r of item.matrix.rows)for(const c of item.matrix.columns){
          if([r,c].some(v=>v===core.UNKNOWN||v===core.NA))for(const p of item.matrix.cells[r][c])unresolved.set(p.path,p);
        }
        if(unresolved.size){
          const detail=pane.createEl("details");
          detail.createEl("summary",{text:unresolved.size+" profiles outside classified cells"});
          for(const p of unresolved.values())profileLink(detail,p,this);
        }
      }
      output.createDiv({cls:"vum-summary",text:"— = no matching profile in this Base. An intention is an authored design decision, not proof of completeness. Planned entries with matching profiles remain planned until reviewed. Conflicts need review; nothing is automatically rewritten."});
    };
    render();
  }
}

module.exports = class VisceriumUnitCardsPlugin extends Plugin {
  async onload() {

    this.registerBasesView(COMPARISON_TYPE,{
      name:"VISCERIUM Roster Comparison",icon:"columns-2",
      factory:(controller,containerEl)=>new VisceriumComparisonView(controller,containerEl),
      options:()=>[
        {key:"comparisonScope",displayName:"Scope",type:"dropdown",default:"",options:{"":"All",entity:"Entities",unit:"Formations"}},
        {key:"comparisonStatus",displayName:"Publication status",type:"dropdown",default:"",options:{"":"All",published:"Published",draft:"Draft",unclassified:"Unassigned"}}
      ],
    });
    this.registerBasesView(MATRIX_TYPE, {
      name: "VISCERIUM Matrix", icon: "table",
      factory: (controller, containerEl) => new VisceriumMatrixView(controller, containerEl),
      options: () => [
        {key:"rowAxis",displayName:"Rows",type:"dropdown",default:"unit_tier",options:RC.AXES},
        {key:"colAxis",displayName:"Columns",type:"dropdown",default:"primary_role",options:RC.AXES},
        {key:"matrixMode",displayName:"Cell display",type:"dropdown",default:"compact",options:{compact:"Names",coverage:"Counts",cards:"Cards"}},
        {key:"roleMode",displayName:"Role coverage",type:"dropdown",default:"primary",options:{primary:"Primary only",all:"Include secondary roles"}}
      ],
    });
    this.registerBasesView(ASSESS_TYPE, {
      name:"VISCERIUM Threat Assessor",icon:"shield",
      factory:(controller,containerEl)=>new VisceriumThreatView(controller,containerEl),
      options:()=>[],
    });
    this.registerBasesView(VIEW_TYPE, {
      name: "VISCERIUM Cards",
      icon: "layout-grid",
      factory: (controller, containerEl) => new VisceriumUnitCardsView(controller, containerEl),
      options: () => [
        {
          key: "cardSize",
          displayName: "Card width",
          type: "slider",
          default: 320,
          min: 240,
          max: 420,
          step: 10,
        },
        {
          key: "density",
          displayName: "Card detail",
          type: "dropdown",
          default: "detailed",
          options: { compact: "Compact", detailed: "Detailed" },
        },
      ],
    });
  }
};
