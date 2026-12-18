const { ItemView, Modal, Notice, Plugin, Setting, SuggestModal, TFile, getFrontMatterInfo, normalizePath, parseYaml, stringifyYaml } = require('obsidian');

const HISTORICAL_ERAS = ['CITADEL', 'SMOG', 'NEARSIGHT', 'ENTROPY'];
const ERA_VALUES = [...HISTORICAL_ERAS, 'Universal'];
// Dossier fields use the same frontmatter keys as Bases and the public Codex.
const DOSSIER_FIELDS = {
  character: [['Faction', 'faction', 'faction'], ['Location', 'location', 'location'], ['Species', 'species', 'species'], ['Occupation', 'occupation']],
  faction: [['Leader', 'leader', 'character'], ['Capital', 'capital', 'location'], ['Government', 'government'], ['Territory', 'territory']],
  location: [['Faction', 'faction', 'faction'], ['Region', 'region'], ['Kind', 'location_kind'], ['Population', 'population_band']],
};
const RELATIONSHIP_TYPES = ['allies', 'rivals', 'member-of', 'leader-of', 'located-in', 'parent-of', 'reports-to', 'owned-by', 'capital-of'];
const ENTITY_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const REVIEW_START = '<!-- era-edition-review:start -->';
const REVIEW_END = '<!-- era-edition-review:end -->';

const IMPORT_REVIEW_VIEW = 'viscerium-import-review';
const NOTE_CONTEXT_VIEW = 'viscerium-note-context';
const LORE_GALLERY_VIEW = 'viscerium-lore-gallery';
const IMPORT_REVIEW_START = '<!-- worldanvil-migration-review:start -->';
const IMPORT_REVIEW_END = '<!-- worldanvil-migration-review:end -->';
const WORLDANVIL_BASE_PATH = 'System/Bases/World Anvil Import.base';
const WORLDANVIL_GUIDE_PATH = 'Drafts/Inbox/World Anvil Migration Review.md';

const WORLD_BUILDING_ACTIONS = Object.freeze([
  {
    label: 'Location',
    hint: 'Place, settlement, region, route, wilderness, or site',
    commandId: 'templater-obsidian:create-Templates/Lore/New Location.md',
  },
  {
    label: 'Event',
    hint: 'Canonical historical event or period',
    commandId: 'templater-obsidian:create-Templates/Lore/New Event.md',
  },
  {
    label: 'Technology',
    hint: 'Lore item with the technology subtype already selected',
    commandId: 'templater-obsidian:create-Templates/Lore/New Technology.md',
  },
  {
    label: 'Other lore',
    hint: 'Character, faction, species, culture, belief, language, item, or general article',
    commandId: 'templater-obsidian:create-Templates/Lore/New Lore Entity.md',
  },
]);

const CREATE_ACTIONS = Object.freeze([
  {
    label: 'Worldbuilding',
    hint: 'Location, event, technology, or other Lore',
    value: 'worldbuilding',
  },
  {
    label: 'Story entity',
    hint: 'Fauna, flora, fungi, or item',
    commandId: 'templater-obsidian:create-Templates/Databases/New Story Entity.md',
  },
  {
    label: 'Myrkild unit',
    hint: 'Structured Myrkild unit',
    commandId: 'templater-obsidian:create-Templates/Databases/New Myrkild Unit.md',
  },
  {
    label: 'Map',
    hint: 'Atlas source map and authoring note',
    commandId: 'templater-obsidian:create-Templates/Publishing/New Map.md',
  },
  {
    label: 'Timeline',
    hint: 'Canonical Lore timeline view',
    commandId: 'templater-obsidian:create-Templates/Timelines/New Timeline.md',
  },
  {
    label: 'Story timeline',
    hint: 'Open the active StoryLine project timeline',
    commandId: 'viscerium-timelines:open-storyline-project-timeline',
  },
  {
    label: 'Today',
    hint: "Open or create today's Chronicle note",
    commandId: 'journal-bases:open-current-daily',
  },
  {
    label: 'Week',
    hint: "Open or create this week's Chronicle review",
    commandId: 'journal-bases:open-current-weekly',
  },
  {
    label: 'Month',
    hint: "Open or create this month's Chronicle review",
    commandId: 'journal-bases:open-current-monthly',
  },
]);

const TIER1_TITLES = new Set([
  'About VISCERIUM', 'Introduction to VISCERIUM', 'ERAS', 'CITADEL', 'SMOG', 'NEARSIGHT', 'ENTROPY',
  'Degel', 'Errack', 'Resonance', 'Myrkild', 'Naranor',
]);
const TIER2_TITLES = new Set([
  'Okse Dominion', 'Krass Dominion', 'Kingdom of Askalia', 'Republic of Askalia', 'Kingdom of Satol',
  'Aquillan Seas Trade Union', 'Trans-Continental Socialist Confederation', 'Imperium Coalition',
  '7 Zeniths of Virtue', 'The Sevenfold Blight', 'The Endless war', 'Galdyr  Galdrvyr', 'Abberath',
  'The Hollowed', 'Rifts, Hellmouths of the Myrkild', 'Cavea stations', 'Pathfinder', 'Juggernauts',
  'GARMIR', 'AESIR Mk.II', 'The Vodr', 'Dr.Adrastus Delroy', 'Evaxi, Nadir of Envy',
  'Hennan, Nadir of Sloth', 'Xateal, Nadir of Greed', 'Krathan, Nadir of Wrath', 'Sletair, Nadir of Lust',
  'Boleth, Nadir of Gluttony', 'Vanaer, Nadir of Pride', 'Toriel, Zenith of Charity',
  'Ephemera, Zenith of Temperance', 'Alisian, Zenith of Humility', 'Jurel, Zenith of Chastity',
  'Azelain, Zenith of Patience', 'Mithael, Zenith of Kindness', 'Sorath, Zenith of Diligence',
]);
const TIER3_SOURCE_TYPES = new Set([
  'Condition', 'Ethnicity', 'Formation', 'Law', 'Material', 'MilitaryConflict', 'Organization', 'Plot',
  'Profession', 'Species', 'Technology',
]);

const ISSUE_ORDER = [
  'existing-codex-match', 'duplicate-title', 'needs-type-review', 'legacy-type-review', 'multi-era-review',
  'needs-era', 'relationship-review', 'unresolved-legacy-links', 'missing-inline-assets',
];

const ISSUE_GUIDANCE = {
  'existing-codex-match': {
    label: 'Compare with current Codex note',
    detail: 'Open the current same-title note beside this import and keep the current Codex note authoritative.',
    tone: 'danger',
  },
  'duplicate-title': {
    label: 'Decide whether duplicate titles are the same subject',
    detail: 'Read both imported records, then merge or disambiguate rather than guessing.',
    tone: 'danger',
  },
  'needs-type-review': {
    label: 'Choose the final Codex type',
    detail: 'Read the article, then classify the legacy Species entry into an existing VISCERIUM workflow.',
    tone: 'warning',
  },
  'legacy-type-review': {
    label: 'Choose the final Codex structure',
    detail: 'Decide whether the legacy World Anvil type belongs in an existing Codex type or stays a general article.',
    tone: 'warning',
  },
  'multi-era-review': {
    label: 'Decide continuity and create era editions',
    detail: 'This import spans more than one era. Decide whether it is one continuity family, then follow the era-edition workflow before collapsing it to one scalar era.',
    tone: 'warning',
  },
  'needs-era': {
    label: 'Set the era / Universal scope',
    detail: 'Use the controlled era command only when chronology is established. Do not invent an answer to clear the queue.',
    tone: 'warning',
  },
  'relationship-review': {
    label: 'Review meaningful relationships',
    detail: 'Promote only continuity-significant leadership, membership, ownership or succession facts into structured relationships.',
    tone: 'warning',
  },
  'unresolved-legacy-links': {
    label: 'Resolve remaining World Anvil links',
    detail: 'Replace a legacy link only when the intended current target is certain.',
    tone: 'reference',
  },
  'missing-inline-assets': {
    label: 'Resolve legacy artwork references',
    detail: 'Find a lawful replacement in Assets, replace the reference, or remove it when reuse is not appropriate.',
    tone: 'neutral',
  },
};

const TASK_ISSUE_PATTERNS = [
  [/^Classify this legacy World Anvil Species entry/i, 'needs-type-review'],
  [/^Decide whether legacy World Anvil type/i, 'legacy-type-review'],
  [/^Place this import in the correct VISCERIUM era/i, 'needs-era'],
  [/^Disambiguate this imported/i, 'duplicate-title'],
  [/^Reconcile this legacy import with the existing Codex note/i, 'existing-codex-match'],
  [/^Review the imported leadership\/membership\/succession data/i, 'relationship-review'],
  [/^Resolve the remaining legacy World Anvil links/i, 'unresolved-legacy-links'],
  [/^Resolve legacy inline image references/i, 'missing-inline-assets'],
];

function slugify(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'entity';
}

function normaliseEra(value) {
  if (typeof value !== 'string') return undefined;
  const key = value.trim().toLowerCase();
  return ERA_VALUES.find((era) => era.toLowerCase() === key);
}

function normaliseLinkTarget(value) {
  return String(value ?? '')
    .trim()
    .replace(/^\[\[/, '')
    .replace(/\]\]$/, '')
    .split('|', 1)[0]
    .split('#', 1)[0]
    .replace(/^Vault\//i, '')
    .replace(/\.md$/i, '')
    .replace(/^\/+/, '')
    .toLowerCase();
}

function reviewBlock(sourceEra, targetEra) {
  return `${REVIEW_START}\n## Era edition review\n\n- [ ] Review inherited ${sourceEra} content and update facts, language, relationships, population/distribution data, technology and assumptions for ${targetEra}.\n- [ ] Remove details that should not be known or relevant in ${targetEra}; add only established ${targetEra} material.\n${REVIEW_END}`;
}

function taskIssueKey(text) {
  for (const [pattern, issue] of TASK_ISSUE_PATTERNS) if (pattern.test(text)) return issue;
  return null;
}

function parseImportReview(markdown) {
  const text = String(markdown ?? '');
  const start = text.indexOf(IMPORT_REVIEW_START);
  const end = text.indexOf(IMPORT_REVIEW_END, start + IMPORT_REVIEW_START.length);
  if (start === -1 || end === -1) return { tasks: [], start: -1, end: -1 };
  const block = text.slice(start + IMPORT_REVIEW_START.length, end);
  const tasks = [];
  const re = /^- \[([ xX])\] (.+)$/gm;
  let match;
  while ((match = re.exec(block))) {
    tasks.push({
      index: tasks.length,
      checked: match[1].toLowerCase() === 'x',
      text: match[2].trim(),
      issue: taskIssueKey(match[2].trim()),
    });
  }
  return { tasks, start, end };
}

function setImportReviewTask(markdown, taskIndex, checked) {
  const text = String(markdown ?? '');
  const parsed = parseImportReview(text);
  if (parsed.start === -1 || taskIndex < 0 || taskIndex >= parsed.tasks.length) return text;
  const blockStart = parsed.start + IMPORT_REVIEW_START.length;
  const block = text.slice(blockStart, parsed.end);
  let seen = -1;
  const updatedBlock = block.replace(/^- \[([ xX])\] (.+)$/gm, (whole, mark, taskText) => {
    seen += 1;
    if (seen !== taskIndex) return whole;
    return `- [${checked ? 'x' : ' '}] ${taskText}`;
  });
  return `${text.slice(0, blockStart)}${updatedBlock}${text.slice(parsed.end)}`;
}

function priorityFor(frontmatter, file) {
  const title = String(frontmatter.title ?? file?.basename ?? '').trim();
  const sourceType = String(frontmatter.import_source_type ?? '').trim();
  const rank = TIER1_TITLES.has(title) ? 1 : TIER2_TITLES.has(title) ? 2 : TIER3_SOURCE_TYPES.has(sourceType) ? 3 : 4;
  const labels = {
    1: 'Tier 1 · Setting spine',
    2: 'Tier 2 · Era anchor',
    3: 'Tier 3 · Connective depth',
    4: 'Tier 4 · Defer',
  };
  const reasons = {
    1: 'Explains or unlocks VISCERIUM as a whole. Review before expanding the archive.',
    2: 'Major era, faction, threat, or through-line anchor. Build the vertical slices next.',
    3: 'Useful connective world depth. Review after the spine and anchors are coherent.',
    4: 'Peripheral, narrow, or indulgent material. Defer unless it blocks a higher-tier note.',
  };
  return { rank, label: labels[rank], reason: reasons[rank] };
}

function issuesFor(frontmatter) {
  const raw = frontmatter.import_issues;
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  if (raw === null || raw === undefined || raw === '') return [];
  return [String(raw)];
}

function eraCount(frontmatter) {
  if (Array.isArray(frontmatter.eras) && frontmatter.eras.filter(Boolean).length) return frontmatter.eras.filter(Boolean).length;
  return frontmatter.era ? 1 : 0;
}

function firstIssue(frontmatter, tasks) {
  const mapped = new Set(tasks.filter((task) => task.issue).map((task) => task.issue));
  const unchecked = new Set(tasks.filter((task) => !task.checked && task.issue).map((task) => task.issue));
  const metadata = new Set(issuesFor(frontmatter));
  for (const issue of ISSUE_ORDER) {
    if (issue === 'multi-era-review') {
      if (eraCount(frontmatter) > 1) return issue;
      continue;
    }
    if (unchecked.has(issue)) return issue;
    if (!mapped.has(issue) && metadata.has(issue)) return issue;
  }
  return null;
}

function sameIssueSet(left, right) {
  if (left.length !== right.length) return false;
  const rightSet = new Set(right);
  return left.every((issue) => rightSet.has(issue));
}

function mirrorImportIssues(markdown) {
  const tasks = parseImportReview(markdown).tasks.filter((task) => task.issue);
  if (!tasks.length) return markdown;
  const info = getFrontMatterInfo(markdown);
  if (!info.exists) return markdown;
  const frontmatter = parseYaml(info.frontmatter);
  if (!frontmatter || typeof frontmatter !== 'object' || Array.isArray(frontmatter)) return markdown;
  const current = issuesFor(frontmatter);
  const next = new Set(current);
  for (const { issue, checked } of tasks) {
    if (checked) next.delete(issue);
    else next.add(issue);
  }
  const nextList = [...next];
  if (sameIssueSet(current, nextList)) return markdown;
  frontmatter.import_issues = nextList;
  const prefix = markdown.startsWith('\ufeff') ? '\ufeff' : '';
  return `${prefix}---\n${stringifyYaml(frontmatter)}---\n${markdown.slice(info.contentStart)}`;
}

class ChoiceModal extends SuggestModal {
  constructor(app, options, placeholder) {
    super(app);
    this.options = options;
    this.selectedValue = null;
    this.setPlaceholder(placeholder);
  }
  getSuggestions(query) {
    const needle = query.trim().toLowerCase();
    return this.options.filter((option) => option.label.toLowerCase().includes(needle));
  }
  renderSuggestion(option, el) {
    el.createEl('div', { text: option.label });
    if (option.hint) el.createEl('small', { text: option.hint });
  }
  selectSuggestion(option, event) {
    this.selectedValue = option.value;
    super.selectSuggestion(option, event);
  }
  onChooseSuggestion(option) {
    this.selectedValue = option.value;
  }
  choose() {
    this.selectedValue = null;
    return new Promise((resolve) => {
      this.resolve = resolve;
      this.open();
    });
  }
  onClose() {
    super.onClose();
    const resolve = this.resolve;
    const value = this.selectedValue;
    this.resolve = null;
    this.selectedValue = null;
    resolve?.(value);
  }
}

class TextPromptModal extends Modal {
  constructor(app, { title, label, value = '', placeholder = '', validate }) {
    super(app);
    this.modalTitle = title;
    this.label = label;
    this.value = value;
    this.placeholder = placeholder;
    this.validate = validate;
  }
  onOpen() {
    this.setTitle(this.modalTitle);
    let input;
    new Setting(this.contentEl)
      .setName(this.label)
      .addText((text) => {
        input = text;
        text.setValue(this.value).setPlaceholder(this.placeholder);
        text.inputEl.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            this.submit(input.getValue());
          }
        });
      });
    new Setting(this.contentEl)
      .addButton((button) => button.setButtonText('Save').setCta().onClick(() => this.submit(input.getValue())))
      .addButton((button) => button.setButtonText('Cancel').onClick(() => this.close()));
    setTimeout(() => input?.inputEl?.focus(), 0);
  }
  submit(value) {
    const cleaned = String(value ?? '').trim();
    const problem = this.validate?.(cleaned);
    if (problem) {
      new Notice(problem, 8000);
      return;
    }
    const resolve = this.resolve;
    this.resolve = null;
    resolve?.(cleaned);
    this.close();
  }
  prompt() {
    return new Promise((resolve) => {
      this.resolve = resolve;
      this.open();
    });
  }
  onClose() {
    this.contentEl.empty();
    this.resolve?.(null);
    this.resolve = null;
  }
}

function semanticRelations(frontmatter) {
  const groups = frontmatter.relationships;
  if (!groups || typeof groups !== 'object' || Array.isArray(groups)) return [];
  return Object.entries(groups).flatMap(([kind, values]) => {
    const list = Array.isArray(values) ? values : [values];
    return list.map((entry) => {
      const target = typeof entry === 'string' ? entry : entry?.target ?? entry?.to ?? entry?.ref ?? entry?.article ?? entry?.title;
      return typeof target === 'string' && target.trim() ? { kind, entry, target: target.trim() } : null;
    }).filter(Boolean);
  });
}

function displayFact(value) {
  if (Array.isArray(value)) return value.map(displayFact).filter(Boolean).join(', ');
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_match, path, alias) => alias || path.split('/').pop()).trim();
}

class NoteContextView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.file = null;
  }

  getViewType() { return NOTE_CONTEXT_VIEW; }
  getDisplayText() { return this.file ? `Connected context · ${this.plugin.titleFor(this.file)}` : 'Connected context'; }
  getIcon() { return 'network'; }

  async onOpen() { await this.refresh(); }

  async setFile(file) {
    this.file = file;
    await this.refresh();
  }

  stateItems(frontmatter) {
    return [
      ['Type', frontmatter.type],
      ['Era', frontmatter.era],
      ['Status', frontmatter.status],
      ['State', frontmatter.development_level],
    ]
      .map(([label, value]) => [label, String(value ?? '').trim()])
      .filter(([, value]) => Boolean(value));
  }

  section(root, label, title) {
    const section = root.createDiv({ cls: 'vc-note-context-module' });
    section.createEl('div', { text: label, cls: 'vc-note-context-section-label' });
    if (title) section.createEl('strong', { text: title, cls: 'vc-note-context-module-title' });
    return section;
  }

  addLink(section, item) {
    const button = section.createEl('button', { cls: 'vc-note-context-link' });
    button.createSpan({ text: item.label });
    button.createSpan({ text: item.kind, cls: 'vc-note-context-link-kind' });
    this.registerDomEvent(button, 'click', () => {
      void this.app.workspace.openLinkText(item.target, this.file.path);
    });
  }

  renderDossier(root, frontmatter, type) {
    if (!DOSSIER_FIELDS[type]) return;
    const dossier = root.createDiv({ cls: 'vc-dossier' });
    const hero = dossier.createDiv({ cls: 'vc-dossier-hero' });
    const imageFile = this.plugin.dossierImageFile(this.file, frontmatter.image);
    if (imageFile) {
      const image = hero.createEl('img', {
        cls: 'vc-dossier-art',
        attr: { src: this.app.vault.getResourcePath(imageFile), alt: String(frontmatter.alt || this.plugin.titleFor(this.file)) },
      });
      image.loading = 'lazy';
    } else {
      hero.createDiv({ cls: 'vc-dossier-art vc-dossier-empty', text: 'NO ARTWORK' });
    }
    const summary = hero.createDiv({ cls: 'vc-dossier-summary' });
    summary.createDiv({ cls: 'vc-dossier-kind', text: type });
    summary.createEl('p', { text: String(frontmatter.description || 'Add a description in the note to identify this subject.'), cls: 'vc-dossier-description' });
    const era = summary.createEl('button', { cls: 'vc-dossier-era', text: String(frontmatter.era || 'Set era') });
    era.setAttribute('aria-label', 'Edit historical era');
    this.registerDomEvent(era, 'click', () => void this.plugin.setControlledEra(this.file));

    const facts = dossier.createDiv({ cls: 'vc-dossier-facts' });
    for (const [label, field, referenceType] of DOSSIER_FIELDS[type]) {
      const fact = facts.createEl('button', { cls: 'vc-dossier-fact' });
      fact.createSpan({ text: label, cls: 'vc-dossier-label' });
      fact.createSpan({ text: displayFact(frontmatter[field]) || 'Add', cls: 'vc-dossier-value' });
      fact.setAttribute('aria-label', `Edit ${label}`);
      this.registerDomEvent(fact, 'click', () => void this.plugin.editDossierFact(this.file, field, referenceType));
    }

    const tagSection = dossier.createDiv({ cls: 'vc-dossier-tags' });
    const tagHeader = tagSection.createDiv({ cls: 'vc-dossier-row' });
    tagHeader.createSpan({ cls: 'vc-note-context-section-label', text: 'TAGS' });
    const editTags = tagHeader.createEl('button', { text: 'Edit tags' });
    this.registerDomEvent(editTags, 'click', () => void this.plugin.editDossierTags(this.file));
    const tagList = tagSection.createDiv({ cls: 'vc-dossier-tag-list' });
    const tags = Array.isArray(frontmatter.tags) ? frontmatter.tags : frontmatter.tags ? [frontmatter.tags] : [];
    for (const tag of tags) tagList.createSpan({ text: `#${String(tag).replace(/^#/, '')}`, cls: 'vc-dossier-tag' });
    if (!tags.length) tagList.createSpan({ text: 'No tags', cls: 'vc-note-context-muted' });

    const edges = semanticRelations(frontmatter);
    const network = dossier.createDiv({ cls: 'vc-dossier-network' });
    network.createDiv({ cls: 'vc-note-context-section-label', text: 'RELATIONSHIP NETWORK' });
    network.createDiv({ cls: 'vc-dossier-node', text: this.plugin.titleFor(this.file) });
    const links = network.createDiv({ cls: 'vc-dossier-edges' });
    for (const relation of edges) {
      const edge = links.createDiv({ cls: 'vc-dossier-edge' });
      const target = edge.createEl('button', { cls: 'vc-dossier-target' });
      target.createSpan({ text: displayFact(relation.target) });
      target.createSpan({ text: relation.kind, cls: 'vc-dossier-label' });
      target.setAttribute('aria-label', `Open ${displayFact(relation.target)} (${relation.kind})`);
      this.registerDomEvent(target, 'click', () => void this.app.workspace.openLinkText(relation.target.replace(/^\[\[/, '').replace(/\]\]$/, '').split('|')[0], this.file.path));
      const remove = edge.createEl('button', { cls: 'vc-dossier-remove', text: '×' });
      remove.setAttribute('aria-label', `Remove ${relation.kind} relationship to ${displayFact(relation.target)}`);
      this.registerDomEvent(remove, 'click', () => void this.plugin.removeSemanticRelationship(this.file, relation.kind, relation.entry));
    }
    if (!edges.length) links.createSpan({ cls: 'vc-note-context-muted', text: 'No structured relationships yet.' });
    const add = network.createEl('button', { cls: 'vc-dossier-add', text: '+ Add relationship' });
    this.registerDomEvent(add, 'click', () => void this.plugin.addSemanticRelationship(this.file));
  }

  async renderTypeContext(root, frontmatter, type) {
    if (type === 'location') {
      const mapId = String(frontmatter.map?.id ?? '').trim();
      const atlas = this.section(root, 'ATLAS', mapId || 'No Atlas linked');
      if (mapId) {
        const placed = await this.plugin.hasAtlasMarker(this.file, mapId);
        atlas.createEl('p', {
          text: placed
            ? 'This location is placed on the linked Atlas. The article keeps the map preview beside the prose.'
            : 'The Atlas is linked, but this location still needs a marker.',
        });
      } else {
        atlas.createEl('p', { text: 'Link an Atlas only when spatial placement helps navigation or continuity.' });
      }
      const button = atlas.createEl('button', { text: mapId ? 'Open Atlas placement' : 'Choose Atlas' });
      this.registerDomEvent(button, 'click', () => void this.plugin.placeActiveLocationOnAtlas(this.file));
      return;
    }

    if (type === 'event') {
      const chronology = this.section(root, 'CHRONOLOGY', this.plugin.calendarDateLabel(frontmatter.calendarDate) || 'No canonical date');
      chronology.createEl('p', {
        text: frontmatter.calendarDate
          ? 'calendarDate remains the single source for calendar and timeline placement.'
          : 'Set calendarDate when this event belongs on the canonical chronology.',
      });
      const button = chronology.createEl('button', { text: 'Open chronology' });
      this.registerDomEvent(button, 'click', () => void this.plugin.reviewActiveEventChronology(this.file));
    }
  }

  renderNextAction(root, next) {
    const nextBox = root.createDiv({ cls: 'vc-note-context-next' });
    nextBox.createEl('div', { text: 'NEXT', cls: 'vc-note-context-section-label' });
    nextBox.createEl('strong', { text: next.label });
    nextBox.createEl('p', { text: next.detail });

    const actions = {
      atlas: ['Open Atlas placement', () => this.plugin.placeActiveLocationOnAtlas(this.file)],
      era: ['Set historical era', async () => {
        await this.plugin.setControlledEra(this.file);
        await this.refresh();
      }],
      chronology: ['Review chronology', () => this.plugin.reviewActiveEventChronology(this.file)],
    };
    const action = actions[next.action];
    if (!action) return;
    const button = nextBox.createEl('button', { text: action[0] });
    this.registerDomEvent(button, 'click', () => void action[1]());
  }

  async refresh() {
    const root = this.contentEl;
    root.empty();
    root.addClass('vc-note-context');

    if (!(this.file instanceof TFile)) {
      root.createEl('p', {
        text: 'Open a Lore or Draft note to see its connected context.',
        cls: 'vc-note-context-empty',
      });
      return;
    }

    const frontmatter = this.plugin.frontmatter(this.file);
    const type = String(frontmatter.type ?? '').trim().toLowerCase();
    const header = root.createDiv({ cls: 'vc-note-context-header' });
    header.createEl('div', { text: 'CONNECTED CONTEXT', cls: 'vc-note-context-kicker' });
    header.createEl('h4', { text: this.plugin.titleFor(this.file) });

    const states = this.stateItems(frontmatter);
    if (states.length) {
      const state = header.createDiv({ cls: 'vc-note-context-state' });
      for (const [label, value] of states) state.createSpan({ text: `${label}: ${value}` });
    }

    this.renderDossier(root, frontmatter, type);
    await this.renderTypeContext(root, frontmatter, type);

    const connections = this.plugin.contextLinks(this.file)
      .filter((link) => !DOSSIER_FIELDS[type] || link.kind === 'Related');
    if (connections.length) {
      const related = this.section(root, 'RELATIONSHIPS', `${connections.length} connected`);
      const list = related.createDiv({ cls: 'vc-note-context-links' });
      for (const item of connections.slice(0, 12)) this.addLink(list, item);
      if (connections.length > 12) related.createEl('p', { text: `+${connections.length - 12} more structured links`, cls: 'vc-note-context-muted' });
    }

    const backlinks = this.plugin.backlinksFor(this.file);
    if (backlinks.length) {
      const references = this.section(root, 'REFERENCES', `${backlinks.length} backlink${backlinks.length === 1 ? '' : 's'}`);
      const list = references.createDiv({ cls: 'vc-note-context-links' });
      for (const item of backlinks.slice(0, 8)) this.addLink(list, { ...item, kind: 'Backlink' });
      if (backlinks.length > 8) references.createEl('p', { text: `+${backlinks.length - 8} more backlinks`, cls: 'vc-note-context-muted' });
    }

    const connect = root.createDiv({ cls: 'vc-note-context-connect' });
    const connectButton = connect.createEl('button', { text: '+ Connect related article' });
    this.registerDomEvent(connectButton, 'click', () => void this.plugin.connectRelatedNote(this.file));

    this.renderNextAction(root, await this.plugin.noteNextAction(this.file));

    const source = root.createDiv({ cls: 'vc-note-context-source' });
    source.createSpan({ text: this.file.path.startsWith('Lore/') ? 'Canonical Lore' : 'Working draft' });
    source.createEl('code', { text: this.file.path });
  }
}

class LoreGalleryView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.filters = { era: '', type: '', faction: '' };
  }

  getViewType() { return LORE_GALLERY_VIEW; }
  getDisplayText() { return 'Visual Lore'; }
  getIcon() { return 'image'; }

  async onOpen() { await this.refresh(); }

  options(entries, field) {
    return [...new Set(entries.flatMap((entry) => Array.isArray(entry[field]) ? entry[field] : [entry[field]]).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b));
  }

  addFilter(root, label, field, values) {
    const control = root.createEl('label', { cls: 'vc-lore-gallery-filter' });
    control.createSpan({ text: label });
    const select = control.createEl('select', { attr: { 'aria-label': `Filter visual lore by ${label.toLowerCase()}` } });
    select.createEl('option', { text: `All ${label.toLowerCase()}s`, value: '' });
    for (const value of values) select.createEl('option', { text: value, value });
    select.value = this.filters[field];
    this.registerDomEvent(select, 'change', () => {
      this.filters[field] = select.value;
      void this.refresh();
    });
  }

  async refresh() {
    const root = this.contentEl;
    root.empty();
    root.addClass('vc-lore-gallery');

    const entries = this.plugin.visualLoreEntries();
    for (const [filter, field] of [['era', 'eras'], ['type', 'type'], ['faction', 'factions']]) {
      if (this.filters[filter] && !this.options(entries, field).includes(this.filters[filter])) this.filters[filter] = '';
    }
    const header = root.createDiv({ cls: 'vc-lore-gallery-header' });
    header.createEl('h4', { text: 'Visual Lore' });
    header.createEl('p', { text: 'Published Lore with resolved artwork. Open a card to continue reading or editing.' });

    const filters = root.createDiv({ cls: 'vc-lore-gallery-filters' });
    this.addFilter(filters, 'Era', 'era', this.options(entries, 'eras'));
    this.addFilter(filters, 'Type', 'type', this.options(entries, 'type'));
    this.addFilter(filters, 'Faction', 'faction', this.options(entries, 'factions'));

    const visible = entries.filter((entry) => (
      (!this.filters.era || entry.eras.includes(this.filters.era))
      && (!this.filters.type || entry.type === this.filters.type)
      && (!this.filters.faction || entry.factions.includes(this.filters.faction))
    ));
    root.createEl('p', { cls: 'vc-lore-gallery-count', text: `${visible.length} illustrated ${visible.length === 1 ? 'article' : 'articles'}` });

    if (!visible.length) {
      root.createEl('p', { cls: 'vc-lore-gallery-empty', text: 'No published Lore matches these filters.' });
      return;
    }

    const cards = root.createDiv({ cls: 'vc-lore-gallery-cards' });
    for (const entry of visible) {
      const card = cards.createEl('button', { cls: 'vc-lore-gallery-card' });
      const image = card.createEl('img', {
        cls: 'vc-lore-gallery-art',
        attr: { src: this.app.vault.getResourcePath(entry.image), alt: entry.alt },
      });
      image.loading = 'lazy';
      const copy = card.createDiv({ cls: 'vc-lore-gallery-copy' });
      copy.createEl('strong', { text: entry.title });
      copy.createEl('span', { cls: 'vc-lore-gallery-meta', text: [entry.type, ...entry.eras, ...entry.factions].filter(Boolean).join(' · ') });
      if (entry.description) copy.createEl('p', { text: entry.description });
      this.registerDomEvent(card, 'click', () => void this.plugin.openLoreGalleryEntry(entry.file));
    }
  }
}

class ImportReviewView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.file = null;
  }

  getViewType() { return IMPORT_REVIEW_VIEW; }
  getDisplayText() { return this.file ? `Import review · ${this.plugin.titleFor(this.file)}` : 'Import review'; }
  getIcon() { return 'list-checks'; }

  async onOpen() { await this.refresh(); }

  async setFile(file) {
    this.file = file;
    await this.refresh();
  }

  async refresh() {
    const root = this.contentEl;
    root.empty();
    root.addClass('vc-import-review');
    if (!(this.file instanceof TFile)) {
      root.createEl('p', { text: 'Open a World Anvil import to see its review context.', cls: 'vc-import-review-empty' });
      return;
    }

    const markdown = await this.app.vault.cachedRead(this.file);
    const parsed = parseImportReview(markdown);
    const frontmatter = this.plugin.frontmatter(this.file);
    const tier = priorityFor(frontmatter, this.file);
    const title = this.plugin.titleFor(this.file);
    const structuralOpen = eraCount(frontmatter) > 1 ? 1 : 0;
    const completed = parsed.tasks.filter((task) => task.checked).length;
    const open = parsed.tasks.filter((task) => !task.checked).length + structuralOpen;
    const total = parsed.tasks.length + structuralOpen;
    const nextIssue = firstIssue(frontmatter, parsed.tasks);
    const nextGuidance = nextIssue ? ISSUE_GUIDANCE[nextIssue] : null;
    const currentMatch = this.plugin.findCurrentCodexMatch(this.file);

    const header = root.createDiv({ cls: 'vc-import-review-header' });
    header.createEl('div', { text: 'WORLD ANVIL IMPORT', cls: 'vc-import-review-kicker' });
    header.createEl('h4', { text: title });
    header.createEl('div', { text: tier.label, cls: `vc-import-review-tier vc-import-review-tier-${tier.rank}` });
    header.createEl('p', { text: tier.reason, cls: 'vc-import-review-reason' });

    const progress = root.createDiv({ cls: 'vc-import-review-progress' });
    progress.createSpan({ text: total ? `${completed}/${total} resolved` : 'No generated review tasks' });
    progress.createSpan({ text: open ? `${open} open` : 'Review complete', cls: open ? 'is-open' : 'is-complete' });

    if (nextGuidance && open) {
      const next = root.createDiv({ cls: `vc-import-review-next is-${nextGuidance.tone}` });
      next.createEl('div', { text: 'NEXT', cls: 'vc-import-review-section-label' });
      next.createEl('strong', { text: nextGuidance.label });
      next.createEl('p', { text: nextGuidance.detail });
      if (nextIssue === 'existing-codex-match') {
        const compare = next.createEl('button', { text: currentMatch ? `Open ${this.plugin.titleFor(currentMatch)} side-by-side` : 'No current same-title note found' });
        compare.disabled = !currentMatch;
        if (currentMatch) this.registerDomEvent(compare, 'click', () => void this.plugin.openComparison(this.file, currentMatch));
      }
      if (nextIssue === 'needs-era') {
        const era = next.createEl('button', { text: 'Set controlled era / Universal scope' });
        this.registerDomEvent(era, 'click', async () => {
          await this.plugin.setControlledEra(this.file);
          await this.refresh();
        });
      }
      if (nextIssue === 'multi-era-review') {
        const guide = next.createEl('button', { text: 'Open era-edition workflow guide' });
        this.registerDomEvent(guide, 'click', () => void this.plugin.openWorkspaceFile('System/SOPs/Era Edition Workflow SOP.md', this.file));
      }
    }

    const taskSection = root.createDiv({ cls: 'vc-import-review-tasks' });
    taskSection.createEl('div', { text: 'REMAINING REVIEW', cls: 'vc-import-review-section-label' });
    if (!parsed.tasks.length && !structuralOpen) {
      taskSection.createEl('p', { text: 'This import has no generated checklist. Use the migration guide if manual review is still required.' });
    } else {
      for (const task of parsed.tasks) {
        const label = taskSection.createEl('label', { cls: `vc-import-review-task${task.checked ? ' is-done' : ''}` });
        const checkbox = label.createEl('input', { type: 'checkbox' });
        checkbox.checked = task.checked;
        label.createSpan({ text: task.text });
        this.registerDomEvent(checkbox, 'change', async () => {
          checkbox.disabled = true;
          try {
            await this.plugin.toggleImportReviewTask(this.file, task.index, checkbox.checked);
          } finally {
            await this.refresh();
          }
        });
      }
      if (structuralOpen) {
        const structural = taskSection.createDiv({ cls: 'vc-import-review-task is-structural' });
        structural.createSpan({ text: '◆', cls: 'vc-import-review-task-marker' });
        structural.createSpan({ text: 'Resolve multi-era continuity into deliberate historical editions. This clears when the working import has one scalar era.' });
      }
    }

    if (total && open === 0) {
      const done = root.createDiv({ cls: 'vc-import-review-complete' });
      done.createEl('strong', { text: '✓ Review complete' });
      done.createEl('p', { text: 'No file was moved, deleted, published or made canonical. Choose the destination deliberately, then continue the queue.' });
      if (currentMatch) {
        const compare = done.createEl('button', { text: `Open ${this.plugin.titleFor(currentMatch)} side-by-side` });
        this.registerDomEvent(compare, 'click', () => void this.plugin.openComparison(this.file, currentMatch));
      }
    }

    const utility = root.createDiv({ cls: 'vc-import-review-utility' });
    const guide = utility.createEl('button', { text: 'Migration guide' });
    const board = utility.createEl('button', { text: 'Review first' });
    this.registerDomEvent(guide, 'click', () => void this.plugin.openWorkspaceFile(WORLDANVIL_GUIDE_PATH, this.file));
    this.registerDomEvent(board, 'click', () => void this.plugin.openWorkspaceFile(WORLDANVIL_BASE_PATH, this.file));

    const nav = root.createDiv({ cls: 'vc-import-review-nav' });
    const previous = nav.createEl('button', { text: '← Previous' });
    const next = nav.createEl('button', { text: 'Next →' });
    const neighbours = await this.plugin.reviewNeighbours(this.file);
    previous.disabled = !neighbours.previous;
    next.disabled = !neighbours.next;
    if (neighbours.previous) this.registerDomEvent(previous, 'click', () => void this.plugin.openImportInMain(neighbours.previous, this.file));
    if (neighbours.next) this.registerDomEvent(next, 'click', () => void this.plugin.openImportInMain(neighbours.next, this.file));
  }
}

module.exports = class VisceriumCreatorToolsPlugin extends Plugin {
  async onload() {
    this.registerView(IMPORT_REVIEW_VIEW, (leaf) => new ImportReviewView(leaf, this));
    this.registerView(NOTE_CONTEXT_VIEW, (leaf) => new NoteContextView(leaf, this));
    this.registerView(LORE_GALLERY_VIEW, (leaf) => new LoreGalleryView(leaf, this));
    this.suspendImportContext = false;
    this.syncingImportIssues = new Set();

    this.addCommand({
      id: 'create',
      name: 'Create...',
      callback: () => void this.openCreate(),
    });
    this.addCommand({
      id: 'open-active-note-context',
      name: 'Open connected context',
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!this.isCreatorNote(file)) return false;
        if (!checking) void this.showNoteContext(file, true);
        return true;
      },
    });
    this.addCommand({
      id: 'open-visual-lore-browser',
      name: 'Open visual lore browser',
      callback: () => void this.showVisualLoreBrowser(),
    });
    this.addCommand({
      id: 'connect-related-note',
      name: 'Connect related article...',
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!this.isCreatorNote(file)) return false;
        if (!checking) void this.connectRelatedNote(file);
        return true;
      },
    });
    this.addCommand({
      id: 'place-active-location-on-atlas',
      name: 'Place active location on Atlas...',
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!(file instanceof TFile) || file.extension !== 'md') return false;
        if (String(this.frontmatter(file).type ?? '').toLowerCase() !== 'location') return false;
        if (!checking) void this.placeActiveLocationOnAtlas(file);
        return true;
      },
    });
    this.addCommand({
      id: 'review-active-event-chronology',
      name: 'Review active event chronology...',
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!(file instanceof TFile) || file.extension !== 'md') return false;
        if (String(this.frontmatter(file).type ?? '').toLowerCase() !== 'event') return false;
        if (!checking) void this.reviewActiveEventChronology(file);
        return true;
      },
    });
    this.addCommand({
      id: 'set-controlled-era',
      name: 'Set controlled era / Universal scope',
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!(file instanceof TFile) || file.extension !== 'md') return false;
        if (!checking) void this.setControlledEra(file);
        return true;
      },
    });
    this.addCommand({
      id: 'set-continuity-entity-id',
      name: 'Set continuity entity ID',
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!(file instanceof TFile) || file.extension !== 'md') return false;
        if (!checking) void this.setEntityId(file);
        return true;
      },
    });
    this.addCommand({
      id: 'create-era-edition',
      name: 'Create era edition from current note',
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!(file instanceof TFile) || file.extension !== 'md') return false;
        if (!checking) void this.createEraEdition(file);
        return true;
      },
    });
    this.addCommand({
      id: 'open-worldanvil-import-review',
      name: 'Open World Anvil import review context',
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!this.isWorldAnvilImport(file)) return false;
        if (!checking) void this.showImportReview(file, true);
        return true;
      },
    });

    this.app.workspace.onLayoutReady(() => {
      this.registerEvent(this.app.workspace.on('file-open', (file) => void this.handleActiveFile(file)));
      this.registerEvent(this.app.vault.on('modify', (file) => void this.handleModifiedFile(file)));
      this.registerEvent(this.app.metadataCache.on('changed', (file) => {
        void this.refreshNoteContext(file);
        this.refreshVisualLoreBrowser(file);
      }));
      this.registerEvent(this.app.vault.on('create', (file) => this.refreshVisualLoreBrowser(file)));
      this.registerEvent(this.app.vault.on('delete', (file) => this.refreshVisualLoreBrowser(file)));
      this.registerEvent(this.app.vault.on('rename', (file, oldPath) => this.refreshVisualLoreBrowser(file, oldPath)));
      void this.handleActiveFile(this.app.workspace.getActiveFile());
    });
  }

  async openCreate() {
    const hasCommand = (action) => Boolean(this.app.commands?.commands?.[action.commandId]);
    const worldbuildingAvailable = WORLD_BUILDING_ACTIONS.some(hasCommand);
    const available = CREATE_ACTIONS.filter((action) => (
      action.value === 'worldbuilding' ? worldbuildingAvailable : hasCommand(action)
    ));
    if (!available.length) {
      new Notice('No VISCERIUM creation commands are available. Check the required plugins.', 8000);
      return;
    }

    const selection = await new ChoiceModal(
      this.app,
      available.map((action) => ({ label: action.label, hint: action.hint, value: action.value ?? action.commandId })),
      'What are you creating?',
    ).choose();
    if (!selection) return;
    if (selection === 'worldbuilding') {
      await this.openWorldbuildingCreate();
      return;
    }
    this.app.commands.executeCommandById(selection);
  }

  async openWorldbuildingCreate() {
    const available = WORLD_BUILDING_ACTIONS.filter((action) => Boolean(this.app.commands?.commands?.[action.commandId]));
    if (!available.length) {
      new Notice('No VISCERIUM worldbuilding commands are available. Check Templater.', 8000);
      return;
    }

    const commandId = await new ChoiceModal(
      this.app,
      available.map((action) => ({ label: action.label, hint: action.hint, value: action.commandId })),
      'What kind of worldbuilding?',
    ).choose();
    if (!commandId) return;
    this.app.commands.executeCommandById(commandId);
  }

  frontmatter(file) {
    return this.app.metadataCache.getFileCache(file)?.frontmatter ?? {};
  }

  isCreatorNote(file) {
    if (!(file instanceof TFile) || file.extension !== 'md' || this.isWorldAnvilImport(file)) return false;
    if (!/^(Lore|Drafts)\//.test(file.path)) return false;
    if (/^(Drafts\/WorldAnvil Import|Drafts\/Inbox\/World Anvil Migration Review)/.test(file.path)) return false;
    return Boolean(String(this.frontmatter(file).type ?? '').trim());
  }

  async hasAtlasMarker(file, mapId) {
    const mapRecord = this.app.vault.getMarkdownFiles()
      .map((mapFile) => ({ file: mapFile, frontmatter: this.frontmatter(mapFile) }))
      .find(({ frontmatter }) => (
        String(frontmatter.type ?? '').toLowerCase() === 'map'
        && String(frontmatter.mapId ?? '').trim() === mapId
      ));
    const markerPath = String(mapRecord?.frontmatter?.mapMarkers ?? '').trim();
    if (!markerPath || !await this.app.vault.adapter.exists(markerPath)) return false;

    try {
      const sidecar = JSON.parse(await this.app.vault.adapter.read(markerPath));
      const sourceKey = normaliseLinkTarget(file.path);
      const titleKey = normaliseLinkTarget(this.frontmatter(file).title ?? file.basename);
      return (Array.isArray(sidecar.markers) ? sidecar.markers : []).some((marker) => {
        const link = normaliseLinkTarget(marker?.link);
        return link && (
          link === sourceKey
          || link === titleKey
          || sourceKey.endsWith(`/${link}`)
          || link.endsWith(`/${sourceKey}`)
        );
      });
    } catch (error) {
      console.warn('VISCERIUM Creator Tools could not read Atlas marker data.', error);
      return false;
    }
  }

  async noteNextAction(file) {
    const frontmatter = this.frontmatter(file);
    const description = String(frontmatter.description ?? '').trim();
    const type = String(frontmatter.type ?? '').trim().toLowerCase();
    const status = String(frontmatter.status ?? '').trim().toLowerCase();
    const development = String(frontmatter.development_level ?? '').trim().toLowerCase();

    if (!description) {
      return {
        label: 'Write the one-line identity',
        detail: 'State what this is and why it is worth remembering. Keep the description short enough to remain useful in lists and search.',
      };
    }

    if (type === 'event') {
      const eventEra = normaliseEra(frontmatter.era);
      const calendarDate = frontmatter.calendarDate;
      const hasCalendarYear = calendarDate && typeof calendarDate === 'object' && calendarDate.year != null;

      if (!eventEra || eventEra === 'Universal') {
        return {
          label: 'Set the historical era',
          detail: 'Events use one controlled historical era before timeline placement.',
          action: 'era',
        };
      }

      if (!hasCalendarYear) {
        return {
          label: 'Add canonical chronology',
          detail: 'Set calendarDate when the event belongs on the canonical timeline. Use calendarEndDate only for a genuine period.',
          action: 'chronology',
        };
      }
    }

    if (type === 'location' && file.path.startsWith('Lore/')) {
      const mapId = String(frontmatter.map?.id ?? '').trim();
      const hasMarker = mapId ? await this.hasAtlasMarker(file, mapId) : false;
      if (!mapId || !hasMarker) {
        return {
          label: mapId ? 'Place this location on its Atlas' : 'Decide whether this belongs on an Atlas',
          detail: mapId
            ? 'The Atlas target is set, but no linked marker exists yet. Open the map and place the marker with TTRPG Tools - Maps.'
            : 'If spatial placement matters, choose a canonical map and place the linked marker with TTRPG Tools - Maps.',
          action: 'atlas',
        };
      }
    }

    if (development === 'stub' || status === 'draft') {
      return {
        label: 'Develop one useful section',
        detail: 'Add the next fact that changes a creator decision. Stop when the note is usable instead of filling every possible field.',
      };
    }

    return {
      label: 'Continue only when something changed',
      detail: 'This note has no mechanical next step. Revise it when canon, context, or presentation needs to change.',
    };
  }

  async showNoteContext(file, reveal = true) {
    if (!this.isCreatorNote(file)) return;
    let leaf = this.app.workspace.getLeavesOfType(NOTE_CONTEXT_VIEW)[0];
    if (!leaf) {
      leaf = this.app.workspace.getRightLeaf(false);
      if (!leaf) return;
      await leaf.setViewState({ type: NOTE_CONTEXT_VIEW, active: true });
    }
    if (reveal) await this.app.workspace.revealLeaf(leaf);
    if (leaf.view instanceof NoteContextView) await leaf.view.setFile(file);
  }

  calendarDateLabel(value) {
    if (!value || typeof value !== 'object') return '';
    const year = value.year == null ? '' : String(value.year);
    const month = String(value.month ?? '').trim();
    const day = value.day == null ? '' : String(value.day);
    const date = [day, month, year].filter(Boolean).join(' ');
    const calendar = String(value.calendar ?? '').trim();
    return [date, calendar].filter(Boolean).join(' · ');
  }

  dossierImageFile(file, raw) {
    const path = String(raw ?? '').trim().replace(/^\[\[/, '').replace(/\]\]$/, '').split('|')[0];
    if (!path) return null;
    const image = this.app.vault.getAbstractFileByPath(path)
      ?? this.app.metadataCache.getFirstLinkpathDest(path, file.path)
      ?? this.app.vault.getFiles().find((asset) => asset.path.startsWith('Assets/') && asset.name === path);
    return image instanceof TFile && /\.(?:png|jpe?g|webp|gif|avif|svg)$/i.test(image.path) ? image : null;
  }

  refreshVisualLoreBrowser(file, oldPath = '') {
    if (![file?.path, oldPath].some((path) => path?.startsWith('Lore/') || path?.startsWith('Assets/'))) return;
    for (const leaf of this.app.workspace.getLeavesOfType(LORE_GALLERY_VIEW)) {
      if (leaf.view instanceof LoreGalleryView) void leaf.view.refresh();
    }
  }

  visualLoreEntries() {
    return this.app.vault.getMarkdownFiles()
      .filter((file) => file.path.startsWith('Lore/'))
      .map((file) => ({ file, frontmatter: this.frontmatter(file) }))
      .filter(({ frontmatter }) => frontmatter.status === 'published')
      .map(({ file, frontmatter }) => ({
        file,
        image: this.dossierImageFile(file, frontmatter.image),
        title: this.titleFor(file),
        description: String(frontmatter.description ?? '').trim(),
        alt: String(frontmatter.alt || this.titleFor(file)),
        eras: (Array.isArray(frontmatter.era) ? frontmatter.era : [frontmatter.era])
          .map((era) => String(era ?? '').trim())
          .filter(Boolean),
        type: String(frontmatter.type ?? '').trim(),
        factions: (Array.isArray(frontmatter.faction) ? frontmatter.faction : [frontmatter.faction])
          .map(displayFact)
          .filter(Boolean),
      }))
      .filter((entry) => entry.image && entry.title)
      .sort((a, b) => a.title.localeCompare(b.title));
  }

  async showVisualLoreBrowser() {
    let leaf = this.app.workspace.getLeavesOfType(LORE_GALLERY_VIEW)[0];
    if (!leaf) {
      leaf = this.app.workspace.getLeaf('tab');
      if (!leaf) return;
      await leaf.setViewState({ type: LORE_GALLERY_VIEW, active: true });
    }
    await this.app.workspace.revealLeaf(leaf);
    if (leaf.view instanceof LoreGalleryView) await leaf.view.refresh();
  }

  async openLoreGalleryEntry(file) {
    const leaf = this.app.workspace.getLeaf('tab');
    await leaf.openFile(file);
    this.app.workspace.setActiveLeaf(leaf, { focus: true });
  }

  async editDossierFact(file, field, referenceType) {
    const raw = this.frontmatter(file)[field];
    if (raw != null && typeof raw !== 'string' && typeof raw !== 'number') {
      new Notice('This property contains structured values. Edit it in the note properties instead.', 8000);
      return;
    }
    let value;
    if (referenceType) {
      const published = file.path.startsWith('Lore/') && this.frontmatter(file).status === 'published';
      const matches = this.app.vault.getMarkdownFiles().filter((candidate) => (
        this.isCreatorNote(candidate)
        && String(this.frontmatter(candidate).type).toLowerCase() === referenceType
        && (!published || (candidate.path.startsWith('Lore/') && this.frontmatter(candidate).status === 'published'))
      ));
      const selection = await new ChoiceModal(this.app, [
        { label: 'Clear value', value: '' },
        ...matches.map((candidate) => ({
          label: this.titleFor(candidate),
          hint: [this.frontmatter(candidate).era, candidate.path].filter(Boolean).join(' · '),
          value: candidate.path,
        })),
      ], `Choose ${field}`).choose();
      if (selection === null) return;
      const selected = this.app.vault.getAbstractFileByPath(selection);
      value = selected instanceof TFile ? this.titleFor(selected) : '';
    } else if (field === 'location_kind') {
      value = await new ChoiceModal(this.app, [
        { label: 'Clear kind', value: '' },
        ...['region', 'settlement', 'wilderness', 'route', 'site'].map((kind) => ({ label: kind, value: kind })),
      ], 'Location kind').choose();
    } else {
      value = await new TextPromptModal(this.app, {
        title: `Edit ${field}`,
        label: field,
        value: String(raw ?? ''),
      }).prompt();
    }
    if (value === null) return;
    await this.app.fileManager.processFrontMatter(file, (data) => {
      if (value) data[field] = value;
      else delete data[field];
    });
    await this.refreshNoteContext(file);
  }

  async editDossierTags(file) {
    const raw = this.frontmatter(file).tags;
    const tags = Array.isArray(raw) ? raw : raw ? [raw] : [];
    const value = await new TextPromptModal(this.app, {
      title: 'Edit tags',
      label: 'Comma-separated tags',
      value: tags.map(String).join(', '),
      validate: (text) => text.split(',').some((tag) => /\s/.test(tag.trim()) || /[\[\]#]/.test(tag.trim().replace(/^#/, '')))
        ? 'Use comma-separated Obsidian tags without spaces or brackets.' : '',
    }).prompt();
    if (value === null) return;
    const updated = [...new Set(value.split(',').map((tag) => tag.trim().replace(/^#/, '')).filter(Boolean))];
    await this.app.fileManager.processFrontMatter(file, (data) => { data.tags = updated; });
    await this.refreshNoteContext(file);
  }

  async addSemanticRelationship(file) {
    const current = this.frontmatter(file).relationships;
    const existing = current && typeof current === 'object' && !Array.isArray(current) ? Object.keys(current) : [];
    let kind = await new ChoiceModal(this.app, [
      ...[...new Set([...RELATIONSHIP_TYPES, ...existing])].map((value) => ({ label: value, value })),
      { label: 'Other relationship type...', value: '__custom__' },
    ], 'Relationship type').choose();
    if (kind === null) return;
    if (kind === '__custom__') {
      kind = await new TextPromptModal(this.app, {
        title: 'Relationship type',
        label: 'Short kebab-case type',
        validate: (value) => /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value)
          ? '' : 'Use lowercase kebab-case, e.g. founded-by.',
      }).prompt();
    }
    if (!kind) return;
    const published = file.path.startsWith('Lore/') && this.frontmatter(file).status === 'published';
    const targets = this.app.vault.getMarkdownFiles()
      .filter((candidate) => this.isCreatorNote(candidate) && candidate.path !== file.path)
      .filter((candidate) => !published || (candidate.path.startsWith('Lore/') && this.frontmatter(candidate).status === 'published'))
      .sort((a, b) => this.titleFor(a).localeCompare(this.titleFor(b)));
    const path = await new ChoiceModal(this.app, targets.map((candidate) => ({
      label: this.titleFor(candidate),
      hint: [this.frontmatter(candidate).era, candidate.path].filter(Boolean).join(' · '),
      value: candidate.path,
    })), 'Connect to which article?').choose();
    if (!path) return;
    const target = this.app.vault.getAbstractFileByPath(path);
    if (!(target instanceof TFile)) return;
    const link = `[[${target.path.replace(/\.md$/, '')}|${this.titleFor(target)}]]`;
    let duplicate = false;
    await this.app.fileManager.processFrontMatter(file, (data) => {
      const groups = data.relationships && typeof data.relationships === 'object' && !Array.isArray(data.relationships)
        ? data.relationships : {};
      const entries = Array.isArray(groups[kind]) ? groups[kind] : groups[kind] ? [groups[kind]] : [];
      duplicate = entries.some((entry) => {
        const raw = typeof entry === 'string' ? entry : entry?.target ?? entry?.to ?? entry?.ref ?? entry?.article ?? entry?.title;
        const normal = normaliseLinkTarget(raw);
        const resolved = this.app.metadataCache.getFirstLinkpathDest(normal, file.path);
        return resolved?.path === target.path || normal === normaliseLinkTarget(target.path);
      });
      if (duplicate) return;
      groups[kind] = [...entries, link];
      data.relationships = groups;
    });
    if (duplicate) new Notice('This relationship already exists.');
    await this.refreshNoteContext(file);
  }

  async removeSemanticRelationship(file, kind, expected) {
    await this.app.fileManager.processFrontMatter(file, (data) => {
      const groups = data.relationships;
      if (!groups || typeof groups !== 'object' || Array.isArray(groups)) return;
      const entries = Array.isArray(groups[kind]) ? [...groups[kind]] : [groups[kind]];
      const index = entries.findIndex((entry) => JSON.stringify(entry) === JSON.stringify(expected));
      if (index === -1) return;
      entries.splice(index, 1);
      if (entries.length) groups[kind] = entries;
      else delete groups[kind];
    });
    await this.refreshNoteContext(file);
  }

  contextLinks(file) {
    const frontmatter = this.frontmatter(file);
    const items = [];
    const seen = new Set();
    const add = (kind, value) => {
      for (const entry of Array.isArray(value) ? value : [value]) {
        if (entry === null || entry === undefined || entry === '') continue;
        const raw = typeof entry === 'object' ? entry.target : entry;
        if (!raw) continue;
        const text = String(raw).trim();
        const inner = text.replace(/^\[\[/, '').replace(/\]\]$/, '');
        const [target, alias] = inner.split('|', 2);
        const normalized = normaliseLinkTarget(target);
        if (!normalized || normalized === normaliseLinkTarget(file.path) || seen.has(normalized)) continue;
        seen.add(normalized);
        items.push({
          kind,
          target,
          label: String(alias ?? target).split('/').pop(),
        });
      }
    };

    add('Region', frontmatter.region);
    add('Faction', frontmatter.faction);
    add('Location', frontmatter.location);
    add('Participant', frontmatter.participants);
    add('Leader', frontmatter.leader);
    add('Capital', frontmatter.capital);
    add('Territory', frontmatter.territory);
    add('Species', frontmatter.species);
    add('Related', frontmatter.related);

    const relationships = frontmatter.relationships;
    if (relationships && typeof relationships === 'object' && !Array.isArray(relationships)) {
      for (const [kind, value] of Object.entries(relationships)) add(kind, value);
    }
    return items;
  }

  backlinksFor(file) {
    const resolved = this.app.metadataCache.resolvedLinks ?? {};
    const result = [];
    for (const [sourcePath, targets] of Object.entries(resolved)) {
      if (!targets?.[file.path]) continue;
      const source = this.app.vault.getAbstractFileByPath(sourcePath);
      if (!source || source.extension !== 'md') continue;
      result.push({
        target: source.path,
        label: this.titleFor(source),
        count: targets[file.path],
      });
    }
    return result.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }

  async connectRelatedNote(file) {
    const candidates = this.app.vault.getMarkdownFiles()
      .filter((candidate) => candidate.path !== file.path && /^(Lore|Drafts)\//.test(candidate.path))
      .filter((candidate) => !this.isWorldAnvilImport(candidate))
      .map((candidate) => ({
        file: candidate,
        title: this.titleFor(candidate),
      }))
      .filter(({ title }) => title)
      .sort((a, b) => a.title.localeCompare(b.title));

    const path = await new ChoiceModal(
      this.app,
      candidates.map(({ file: candidate, title }) => ({
        label: title,
        hint: candidate.path,
        value: candidate.path,
      })),
      'Connect which article?',
    ).choose();
    if (!path) return;

    const target = this.app.vault.getAbstractFileByPath(normalizePath(path));
    if (!(target instanceof TFile)) return;
    const title = this.titleFor(target);
    const link = `[[${target.path}|${title}]]`;
    await this.app.fileManager.processFrontMatter(file, (data) => {
      const current = Array.isArray(data.related) ? data.related : data.related ? [data.related] : [];
      if (current.some((entry) => normaliseLinkTarget(entry) === normaliseLinkTarget(target.path))) return;
      data.related = [...current, link];
    });
    new Notice(`Connected ${title}.`);
    await this.refreshNoteContext(file);
  }

  async refreshNoteContext(file) {
    const leaf = this.app.workspace.getLeavesOfType(NOTE_CONTEXT_VIEW)[0];
    if (!leaf || !(leaf.view instanceof NoteContextView)) return;
    if (leaf.view.file?.path !== file?.path) return;
    await leaf.view.refresh();
  }

  atlasMapsFor(locationFile) {
    const locationEra = normaliseEra(this.frontmatter(locationFile).era);
    return this.app.vault.getMarkdownFiles()
      .filter((file) => file.path.startsWith('Lore/'))
      .map((file) => ({ file, frontmatter: this.frontmatter(file) }))
      .filter(({ frontmatter }) => String(frontmatter.type ?? '').toLowerCase() === 'map' && String(frontmatter.mapId ?? '').trim())
      .sort((a, b) => {
        const aEra = normaliseEra(a.frontmatter.era);
        const bEra = normaliseEra(b.frontmatter.era);
        const aMatch = locationEra && aEra === locationEra ? 0 : 1;
        const bMatch = locationEra && bEra === locationEra ? 0 : 1;
        return aMatch - bMatch || this.titleFor(a.file).localeCompare(this.titleFor(b.file));
      });
  }

  async placeActiveLocationOnAtlas(locationFile) {
    if (!locationFile.path.startsWith('Lore/')) {
      new Notice('Atlas placement waits until this location has a stable Lore path. Keep developing the draft, then place it after promotion to Lore.', 9000);
      return;
    }

    const maps = this.atlasMapsFor(locationFile);
    if (!maps.length) {
      new Notice('No canonical Atlas map with a mapId is available. Create or finish a map first.', 8000);
      return;
    }

    const chosenPath = await new ChoiceModal(
      this.app,
      maps.map(({ file, frontmatter }) => ({
        label: this.titleFor(file),
        hint: [String(frontmatter.era ?? '').trim(), String(frontmatter.mapId ?? '').trim()].filter(Boolean).join(' · '),
        value: file.path,
      })),
      'Place this location on which map?',
    ).choose();
    if (!chosenPath) return;

    const mapFile = this.app.vault.getAbstractFileByPath(normalizePath(chosenPath));
    if (!(mapFile instanceof TFile)) {
      new Notice('The selected Atlas map could not be opened.', 7000);
      return;
    }

    const mapId = String(this.frontmatter(mapFile).mapId ?? '').trim();
    await this.app.fileManager.processFrontMatter(locationFile, (data) => {
      const existingMap = data.map && typeof data.map === 'object' && !Array.isArray(data.map) ? data.map : {};
      data.map = { ...existingMap, id: mapId };
    });

    const locationLeaf = this.markdownLeafFor(locationFile) ?? this.app.workspace.getLeaf(false);
    this.app.workspace.setActiveLeaf(locationLeaf, { focus: false });
    const mapLeaf = this.app.workspace.getLeaf('split', 'vertical');
    await mapLeaf.setViewState({
      type: 'markdown',
      state: {
        file: mapFile.path,
        mode: 'preview',
        source: false,
      },
      active: true,
    });
    this.app.workspace.setActiveLeaf(mapLeaf, { focus: true });

    const mapSource = await this.app.vault.cachedRead(mapFile);
    if (!/^```zoommap\s*$/m.test(mapSource)) {
      new Notice('Map opened beside the location. Add its authoring map first with TTRPG Tools - Maps: Insert new map..., then place the linked marker.', 10000);
      return;
    }

    new Notice(`Map target set to ${mapId}. Shift-click the position or use Add marker here, then link the marker to ${locationFile.path} and save it.`, 12000);
  }

  async reviewActiveEventChronology(eventFile) {
    const frontmatter = this.frontmatter(eventFile);
    const era = normaliseEra(frontmatter.era);
    if (!era) {
      new Notice('Set the event\'s controlled historical era first, then review its chronology.', 8000);
      return;
    }
    if (era === 'Universal') {
      new Notice('Universal is not a chronological era for dated events. Set a historical era before timeline placement.', 9000);
      return;
    }

    const eraFile = this.app.vault.getAbstractFileByPath(normalizePath(`Lore/Eras/${era}.md`));
    if (!(eraFile instanceof TFile)) {
      new Notice(`Could not find the canonical ${era} era timeline note.`, 8000);
      return;
    }

    const eventLeaf = this.markdownLeafFor(eventFile) ?? this.app.workspace.getLeaf(false);
    this.app.workspace.setActiveLeaf(eventLeaf, { focus: false });
    const timelineLeaf = this.app.workspace.getLeaf('split', 'vertical');
    await timelineLeaf.openFile(eraFile);
    this.app.workspace.setActiveLeaf(eventLeaf, { focus: true });

    const date = frontmatter.calendarDate;
    const hasStartDate = date && typeof date === 'object' && date.year != null;
    if (!hasStartDate) {
      new Notice(`${era} timeline opened beside the event. Set calendarDate on the event; it is the sole canonical start date. Use calendarEndDate only for a genuine period.`, 12000);
      return;
    }

    if (!eventFile.path.startsWith('Lore/')) {
      new Notice(`${era} timeline opened. This event has calendarDate, but Drafts are not canonical timeline input. Promote it to Lore when the event is ready.`, 11000);
      return;
    }

    new Notice(`${era} timeline opened beside the event. Its calendarDate controls canonical placement. Use VISCERIUM Timelines: Refresh compiled timelines if you need to force a refresh.`, 11000);
  }

  titleFor(file) {
    return String(this.frontmatter(file).title ?? file?.basename ?? '').trim();
  }

  isWorldAnvilImport(file) {
    if (!(file instanceof TFile) || file.extension !== 'md') return false;
    const frontmatter = this.frontmatter(file);
    return file.path.startsWith('Drafts/') && (
      String(frontmatter.import_source ?? '').toLowerCase() === 'worldanvil'
      || file.path.startsWith('Drafts/WorldAnvil Import/')
    );
  }

  async hasOpenImportReview(file) {
    if (!this.isWorldAnvilImport(file)) return false;
    const parsed = parseImportReview(await this.app.vault.cachedRead(file));
    return parsed.tasks.some((task) => !task.checked) || eraCount(this.frontmatter(file)) > 1;
  }

  async handleActiveFile(file) {
    if (this.suspendImportContext) return;

    const noteContextLeaf = this.app.workspace.getLeavesOfType(NOTE_CONTEXT_VIEW)[0];
    if (noteContextLeaf?.view instanceof NoteContextView) {
      await noteContextLeaf.view.setFile(this.isCreatorNote(file) ? file : null);
    }

    if (await this.hasOpenImportReview(file)) {
      await this.showImportReview(file, true);
      return;
    }
    const leaves = this.app.workspace.getLeavesOfType(IMPORT_REVIEW_VIEW);
    const visibleFile = leaves.find((leaf) => leaf.view instanceof ImportReviewView)?.view?.file;
    if (visibleFile?.path === file?.path && this.isWorldAnvilImport(file)) return;
    for (const leaf of leaves) leaf.detach();
  }

  async handleModifiedFile(file) {
    if (!this.isWorldAnvilImport(file)) return;
    await this.syncImportIssueMirror(file);
    const leaf = this.app.workspace.getLeavesOfType(IMPORT_REVIEW_VIEW)[0];
    if (!leaf) return;
    await this.app.workspace.revealLeaf(leaf);
    if (leaf.view instanceof ImportReviewView && leaf.view.file?.path === file.path) await leaf.view.refresh();
  }

  async showImportReview(file, reveal = true) {
    let leaf = this.app.workspace.getLeavesOfType(IMPORT_REVIEW_VIEW)[0];
    if (!leaf) {
      leaf = this.app.workspace.getRightLeaf(false);
      if (!leaf) return;
      await leaf.setViewState({ type: IMPORT_REVIEW_VIEW, active: true });
    }
    if (reveal) await this.app.workspace.revealLeaf(leaf);
    if (leaf.view instanceof ImportReviewView) await leaf.view.setFile(file);
  }

  markdownLeafFor(file) {
    return this.app.workspace.getLeavesOfType('markdown').find((leaf) => leaf.view?.file?.path === file?.path) ?? null;
  }

  async openImportInMain(file, sourceFile) {
    const leaf = this.markdownLeafFor(sourceFile) ?? this.app.workspace.getLeaf(false);
    this.suspendImportContext = true;
    try {
      await leaf.openFile(file);
      this.app.workspace.setActiveLeaf(leaf, { focus: true });
    } finally {
      this.suspendImportContext = false;
    }
    await this.handleActiveFile(file);
  }

  async openWorkspaceFile(path, sourceFile) {
    const target = this.app.vault.getAbstractFileByPath(normalizePath(path));
    if (!(target instanceof TFile)) {
      new Notice(`Could not find ${path}.`, 7000);
      return;
    }
    const leaf = this.markdownLeafFor(sourceFile) ?? this.app.workspace.getLeaf(false);
    this.suspendImportContext = true;
    try {
      await leaf.openFile(target);
      this.app.workspace.setActiveLeaf(leaf, { focus: true });
    } finally {
      this.suspendImportContext = false;
    }
    await this.handleActiveFile(target);
  }

  findCurrentCodexMatch(importFile) {
    const title = this.titleFor(importFile).toLocaleLowerCase('en');
    if (!title) return null;
    const candidates = this.app.vault.getMarkdownFiles().filter((file) => {
      if (file.path === importFile.path || this.isWorldAnvilImport(file)) return false;
      if (/^(System|Templates|Demo|Stories)\//.test(file.path)) return false;
      return this.titleFor(file).toLocaleLowerCase('en') === title;
    });
    candidates.sort((a, b) => {
      const score = (file) => file.path.startsWith('Lore/') ? 0 : file.path.startsWith('Drafts/') ? 1 : 2;
      return score(a) - score(b) || a.path.localeCompare(b.path);
    });
    return candidates[0] ?? null;
  }

  async openComparison(importFile, currentFile) {
    const sourceLeaf = this.markdownLeafFor(importFile);
    if (!sourceLeaf) {
      new Notice('Could not identify the open import pane for comparison.', 7000);
      return;
    }
    this.suspendImportContext = true;
    try {
      this.app.workspace.setActiveLeaf(sourceLeaf, { focus: false });
      const compareLeaf = this.app.workspace.getLeaf('split', 'vertical');
      await compareLeaf.openFile(currentFile);
      this.app.workspace.setActiveLeaf(sourceLeaf, { focus: true });
    } finally {
      this.suspendImportContext = false;
    }
    await this.showImportReview(importFile, true);
  }

  async syncImportIssueMirror(file) {
    if (!this.isWorldAnvilImport(file) || this.syncingImportIssues.has(file.path)) return false;
    this.syncingImportIssues.add(file.path);
    try {
      let changed = false;
      await this.app.vault.process(file, (markdown) => {
        const after = mirrorImportIssues(markdown);
        changed = after !== markdown;
        return after;
      });
      return changed;
    } finally {
      this.syncingImportIssues.delete(file.path);
    }
  }

  async toggleImportReviewTask(file, taskIndex, checked) {
    await this.app.vault.process(file, (markdown) => {
      if (!parseImportReview(markdown).tasks[taskIndex]) return markdown;
      return mirrorImportIssues(setImportReviewTask(markdown, taskIndex, checked));
    });
  }

  async reviewQueue() {
    const records = [];
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (!this.isWorldAnvilImport(file)) continue;
      const frontmatter = this.frontmatter(file);
      const tasks = parseImportReview(await this.app.vault.cachedRead(file)).tasks;
      if (!tasks.some((task) => !task.checked) && eraCount(frontmatter) <= 1) continue;
      const tier = priorityFor(frontmatter, file);
      records.push({
        file,
        rank: tier.rank,
        issueCount: issuesFor(frontmatter).length + (eraCount(frontmatter) > 1 ? 1 : 0),
        title: this.titleFor(file),
      });
    }
    records.sort((a, b) => a.rank - b.rank || b.issueCount - a.issueCount || a.title.localeCompare(b.title));
    return records.map((record) => record.file);
  }

  async reviewNeighbours(file) {
    const queue = await this.reviewQueue();
    const index = queue.findIndex((candidate) => candidate.path === file.path);
    if (index === -1) return { previous: null, next: queue[0] ?? null };
    return { previous: queue[index - 1] ?? null, next: queue[index + 1] ?? null };
  }

  async setControlledEra(file) {
    const frontmatter = this.frontmatter(file);
    const isEvent = frontmatter.type === 'event';
    const choices = [
      { label: 'Leave era undefined', value: '' },
      ...(isEvent ? HISTORICAL_ERAS : ERA_VALUES).map((era) => ({
        label: era,
        value: era,
        hint: era === 'Universal' ? 'Timeless / intentionally valid outside historical eras' : undefined,
      })),
    ];
    const era = await new ChoiceModal(this.app, choices, 'Choose VISCERIUM era / scope').choose();
    if (era === null) return;
    const entityId = String(frontmatter.entity_id ?? '').trim();
    if (era && entityId) {
      const family = this.entityIdRecords().filter((record) => record.file.path !== file.path && record.entityId === entityId);
      const collision = family.find((record) => record.era === era);
      if (collision) {
        new Notice(`${entityId} already has a ${era} edition at ${collision.file.path}.`, 10000);
        return;
      }
      const mixesUniversal = era === 'Universal'
        ? family.some((record) => record.era && record.era !== 'Universal')
        : family.some((record) => record.era === 'Universal');
      if (mixesUniversal) {
        new Notice(`${entityId} already uses the opposite Universal/historical continuity model. Use a different entity_id or reconcile that family first.`, 10000);
        return;
      }
    }
    await this.app.fileManager.processFrontMatter(file, (data) => {
      delete data.eras;
      if (era) data.era = era;
      else delete data.era;
    });
    new Notice(era ? `Era set to ${era}.` : 'Era cleared.');
  }

  entityIdRecords() {
    return this.app.vault.getMarkdownFiles().map((file) => {
      const frontmatter = this.frontmatter(file);
      return {
        file,
        entityId: String(frontmatter.entity_id ?? '').trim(),
        era: normaliseEra(frontmatter.era),
      };
    }).filter((record) => record.entityId);
  }

  suggestedEntityId(file, records = this.entityIdRecords()) {
    const frontmatter = this.frontmatter(file);
    const existing = String(frontmatter.entity_id ?? '').trim();
    if (existing) return existing;
    const base = slugify(frontmatter.title ?? file.basename);
    const used = new Set(records.map((record) => record.entityId));
    if (!used.has(base)) return base;
    for (let code = 97; code <= 122; code += 1) {
      const candidate = `${base}-${String.fromCharCode(code)}`;
      if (!used.has(candidate)) return candidate;
    }
    let counter = 2;
    while (used.has(`${base}-${counter}`)) counter += 1;
    return `${base}-${counter}`;
  }

  async setEntityId(file) {
    const era = normaliseEra(this.frontmatter(file).era);
    // One prompt can validate on every keystroke. Snapshot records for its lifetime.
    const records = this.entityIdRecords();
    const value = await new TextPromptModal(this.app, {
      title: 'Continuity entity ID',
      label: 'Stable ID',
      value: this.suggestedEntityId(file, records),
      placeholder: 'okse-dominion-b',
      validate: (candidate) => {
        if (!candidate) return '';
        if (!ENTITY_ID_PATTERN.test(candidate)) return 'Use lowercase kebab-case only, e.g. okse-dominion-b.';
        const family = records.filter((record) => record.file.path !== file.path && record.entityId === candidate);
        const collision = family.find((record) => era && record.era === era);
        if (collision) return `${candidate} already has a ${era} edition at ${collision.file.path}.`;
        if (era === 'Universal' && family.some((record) => record.era && record.era !== 'Universal')) {
          return `${candidate} already has historical editions; Universal must use a different entity_id.`;
        }
        if (era && era !== 'Universal' && family.some((record) => record.era === 'Universal')) {
          return `${candidate} is already used by a Universal note; historical editions need a different entity_id.`;
        }
        return '';
      },
    }).prompt();
    if (value === null) return null;
    await this.app.fileManager.processFrontMatter(file, (data) => {
      if (value) data.entity_id = value;
      else delete data.entity_id;
    });
    new Notice(value ? `Continuity ID set to ${value}.` : 'Continuity ID cleared.');
    return value;
  }

  async ensureFolder(folderPath) {
    let current = '';
    for (const segment of normalizePath(folderPath).split('/').filter(Boolean)) {
      current = current ? `${current}/${segment}` : segment;
      if (!this.app.vault.getAbstractFileByPath(current)) await this.app.vault.createFolder(current);
    }
  }

  editionDestination(file, targetEra) {
    const source = normalizePath(file.path);
    const match = source.match(/^Lore\/(?:Eras\/)?(CITADEL|SMOG|NEARSIGHT|ENTROPY)\/(.+)$/i);
    const relative = match ? match[2] : file.name;
    return normalizePath(`Drafts/Inbox/Era Editions/${targetEra}/${relative}`);
  }

  async createEraEdition(file) {
    const frontmatter = this.frontmatter(file);
    if (frontmatter.type === 'event') {
      new Notice('Events are chronological records and do not use era editions.', 8000);
      return;
    }
    const sourceEra = normaliseEra(frontmatter.era);
    if (!sourceEra || sourceEra === 'Universal') {
      new Notice('Set the current note to a historical era before creating another era edition.', 8000);
      return;
    }
    let entityId = String(frontmatter.entity_id ?? '').trim();
    if (!entityId) {
      entityId = await this.setEntityId(file);
      if (!entityId) return;
    }
    const targets = HISTORICAL_ERAS.filter((era) => era !== sourceEra).map((era) => ({ label: era, value: era }));
    const targetEra = await new ChoiceModal(this.app, targets, `Create ${entityId} edition for…`).choose();
    if (!targetEra) return;
    const existing = this.entityIdRecords().find((record) => record.entityId === entityId && record.era === targetEra);
    if (existing) {
      new Notice(`${entityId} already has a ${targetEra} edition at ${existing.file.path}.`, 10000);
      return;
    }
    let destination = this.editionDestination(file, targetEra);
    if (this.app.vault.getAbstractFileByPath(destination)) {
      const dot = destination.lastIndexOf('.');
      const stem = dot === -1 ? destination : destination.slice(0, dot);
      const extension = dot === -1 ? '' : destination.slice(dot);
      const disambiguated = `${stem} (${entityId})${extension}`;
      if (this.app.vault.getAbstractFileByPath(disambiguated)) {
        new Notice(`An era-edition draft already occupies ${destination} (and ${disambiguated}). Rename/disambiguate the source file first.`, 10000);
        return;
      }
      destination = disambiguated;
    }
    await this.ensureFolder(destination.split('/').slice(0, -1).join('/'));
    const source = await this.app.vault.read(file);
    const oldReviewPattern = new RegExp(`${REVIEW_START}[\\s\\S]*?${REVIEW_END}\\n?`, 'm');
    const body = `${source.replace(oldReviewPattern, '').trimEnd()}\n\n${reviewBlock(sourceEra, targetEra)}\n`;
    const created = await this.app.vault.create(destination, body);
    await this.app.fileManager.processFrontMatter(created, (data) => {
      data.status = 'draft';
      data.era = targetEra;
      data.entity_id = entityId;
      delete data.eras;
      delete data.publish;
      delete data.slug;
      delete data.sourcePath;
      delete data.eraStyle;
      delete data.published;
      delete data.updated;
      delete data.import_source;
      delete data.import_source_type;
      delete data.import_source_file;
      delete data.import_issues;
    });
    await this.app.workspace.getLeaf(false).openFile(created);
    new Notice(`Created ${targetEra} era edition as a draft.`);
  }
};
