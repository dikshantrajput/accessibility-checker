// The rules this tool runs, built from axe-core's own metadata.
const axe = require('axe-core');

// Deprecated in axe-core and not useful on their own.
const SKIP = new Set(['aria-roledescription', 'audio-caption']);

// axe-core marks these as experimental, so they count as best practice and not as legal risk.
const TREAT_AS_BEST_PRACTICE = new Set(['p-as-heading', 'table-fake-caption', 'td-has-header']);

const CRITERIA = {
  '1.1.1': 'Non-text Content',
  '1.2.2': 'Captions (Prerecorded)',
  '1.3.1': 'Info and Relationships',
  '1.3.4': 'Orientation',
  '1.3.5': 'Identify Input Purpose',
  '1.4.1': 'Use of Color',
  '1.4.2': 'Audio Control',
  '1.4.3': 'Contrast (Minimum)',
  '1.4.4': 'Resize Text',
  '1.4.12': 'Text Spacing',
  '2.1.1': 'Keyboard',
  '2.1.3': 'Keyboard (No Exception)',
  '2.2.1': 'Timing Adjustable',
  '2.2.2': 'Pause, Stop, Hide',
  '2.4.1': 'Bypass Blocks',
  '2.4.2': 'Page Titled',
  '2.4.4': 'Link Purpose (In Context)',
  '2.5.3': 'Label in Name',
  '2.5.8': 'Target Size (Minimum)',
  '3.1.1': 'Language of Page',
  '3.1.2': 'Language of Parts',
  '3.3.2': 'Labels or Instructions',
  '4.1.1': 'Parsing (removed in WCAG 2.2)',
  '4.1.2': 'Name, Role, Value',
};

// Who each axe-core category most often affects. A general guide, not a claim about every case.
const SCREEN_READER = 'Screen reader users';
const KEYBOARD = 'Keyboard users';
const LOW_VISION = 'People with low vision';
const COGNITIVE = 'People with cognitive disabilities';
const AFFECTS = {
  'cat.aria': [SCREEN_READER],
  'cat.color': [LOW_VISION, 'People with colour blindness'],
  'cat.forms': [SCREEN_READER, 'Voice control users'],
  'cat.keyboard': [KEYBOARD, SCREEN_READER],
  'cat.language': [SCREEN_READER],
  'cat.name-role-value': [SCREEN_READER, 'Voice control users'],
  'cat.parsing': [SCREEN_READER],
  'cat.semantics': [SCREEN_READER],
  'cat.sensory-and-visual-cues': [LOW_VISION],
  'cat.structure': [SCREEN_READER],
  'cat.tables': [SCREEN_READER],
  'cat.text-alternatives': [SCREEN_READER],
  'cat.time-and-media': ['Deaf and hard of hearing people', COGNITIVE],
};

function levelOf({ ruleId, tags }) {
  if (tags.includes('best-practice') || TREAT_AS_BEST_PRACTICE.has(ruleId)) return 'Best Practice';
  const tag = tags.find((t) => /^wcag2\d?a{1,3}(-obsolete)?$/.test(t)); // wcag2a, wcag21aa, wcag2aaa
  return `Level ${tag.match(/^wcag\d+(a+)/)[1].toUpperCase()}`;
}

// 'wcag1412' -> '1.4.12: Text Spacing'
function criteriaOf({ tags }) {
  return tags.filter((t) => /^wcag\d{3,}$/.test(t)).map((t) => {
    const number = t.replace(/^wcag(\d)(\d)(\d+)$/, '$1.$2.$3');
    return CRITERIA[number] ? `${number}: ${CRITERIA[number]}` : number;
  });
}

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

module.exports = axe.getRules()
  .filter((r) => !SKIP.has(r.ruleId))
  .map((r) => ({
    id: r.ruleId,
    title: r.help,
    why: escapeHtml(r.description), // the page shows this as HTML
    level: levelOf(r),
    criteria: criteriaOf(r),
    affects: [...new Set(r.tags.flatMap((t) => AFFECTS[t] || []))],
    helpUrl: r.helpUrl,
  }))
  .filter((r) => r.level !== 'Level AAA');
