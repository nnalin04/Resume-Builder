# Continuation Prompt — Resume Builder UI Enhancement

> Paste into a fresh Claude Code terminal.  
> Run `/compact` after each phase is verified before moving to the next.

---

## Current State (as of review)

| Phase | Branch | Status |
|-------|--------|--------|
| Phase 5 — Skill Tags | `feat/skill-tags` | ✅ Complete — ready to PR → main |
| Phase 1 — Rich Text Editor | `feat/rich-text-editor` | ❌ Not started |
| Phase 2 — Section Header Badges | `feat/section-header-badges` | ⚠️ Partial |
| Phase 3 — Section Feedback | `feat/section-feedback` | ❌ Not started |
| Phase 4 — Entry Accordion | `feat/entry-accordion` | ❌ Not started |

TypeScript: 0 errors. Locked features (window.print, #resume-print-area, @media print): intact.

---

## Step 0 — Merge Phase 5 first

```bash
git checkout feat/skill-tags
git push -u origin feat/skill-tags   # if not pushed yet
gh pr create --title "feat: skill tags with years and popular skill chips" \
  --body "Adds SkillTagsInput component with pill tags, inline year editing, popular skill suggestions. Backward-compatible with existing skills string." \
  --base main
```

Wait for PR to be created, then merge it. Then:
```bash
git checkout main && git pull
```

---

## Phase 1 — Rich Text Editor

**Branch:** `feat/rich-text-editor` (already exists locally)

```bash
git checkout feat/rich-text-editor
git rebase main   # pick up the skill-tags merge
```

---

### 1.1 Install TipTap

```bash
cd "/Users/nishitnalinsrivastava/dev/AI Agent/Resume Builder/frontend"
npm install @tiptap/react @tiptap/starter-kit @tiptap/extension-underline
```

Verify `package.json` now lists all three.

---

### 1.2 Create `src/utils/htmlUtils.ts`

Create this file from scratch. It is the bridge between TipTap's HTML output and the resume templates — critical to get right.

```ts
// src/utils/htmlUtils.ts

export interface RichSegment {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
}

export interface RichLine {
  text: string;         // plain text of the full line (for metrics, ATS scoring)
  segments: RichSegment[];
}

/**
 * Converts TipTap HTML (or legacy plain text) → array of RichLine.
 * One RichLine per <li> or <p>. Preserves bold/italic/underline/strike inline.
 */
export function htmlToLines(html: string): RichLine[] {
  if (!html || !html.trim()) return [];

  // Plain text (no tags): split by newline
  if (!html.includes('<')) {
    return html.split('\n')
      .map(line => line.replace(/^[•\-\*]\s*/, '').trim())
      .filter(Boolean)
      .map(text => ({ text, segments: [{ text }] }));
  }

  // SSR guard — DOMParser is browser-only
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    const stripped = html.replace(/<[^>]+>/g, '');
    return stripped.split('\n').filter(Boolean).map(text => ({ text, segments: [{ text }] }));
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');
  const lines: RichLine[] = [];

  function parseNode(node: Node, inherited: Omit<RichSegment, 'text'>): RichSegment[] {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent ?? '';
      if (!text) return [];
      return [{ text, ...inherited }];
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return [];

    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    const ctx = { ...inherited };
    if (tag === 'strong' || tag === 'b') ctx.bold = true;
    if (tag === 'em' || tag === 'i') ctx.italic = true;
    if (tag === 'u') ctx.underline = true;
    if (tag === 's' || tag === 'del' || tag === 'strike') ctx.strike = true;

    return Array.from(el.childNodes).flatMap(child => parseNode(child, ctx));
  }

  function extractLine(el: Element): RichLine {
    const segments = Array.from(el.childNodes).flatMap(n => parseNode(n, {})).filter(s => s.text);
    const text = segments.map(s => s.text).join('');
    // Merge adjacent segments with identical formatting to keep array compact
    const merged: RichSegment[] = [];
    for (const seg of segments) {
      const prev = merged[merged.length - 1];
      if (prev && prev.bold === seg.bold && prev.italic === seg.italic &&
          prev.underline === seg.underline && prev.strike === seg.strike) {
        prev.text += seg.text;
      } else {
        merged.push({ ...seg });
      }
    }
    return { text, segments: merged.length ? merged : [{ text }] };
  }

  // Walk top-level: collect <li> and <p> elements
  function walk(node: Node) {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (tag === 'li' || tag === 'p') {
      const line = extractLine(el);
      if (line.text.trim()) lines.push(line);
    } else {
      Array.from(el.childNodes).forEach(walk);
    }
  }

  walk(doc.body);
  return lines;
}

/** Plain text lines only — used by metrics counter, ATS scoring, heuristics */
export function htmlToPlainLines(html: string): string[] {
  return htmlToLines(html).map(l => l.text).filter(Boolean);
}
```

Run `npx tsc --noEmit` — must be 0 errors before continuing.

---

### 1.3 Create `src/components/RichTextEditor.tsx`

```tsx
// src/components/RichTextEditor.tsx
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';

interface Props {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
}

function seedContent(value: string): string {
  if (!value) return '';
  if (value.includes('<')) return value;
  const lines = value.split('\n').filter(l => l.trim());
  if (!lines.length) return '';
  return '<ul>' + lines.map(l => `<li>${l.replace(/^[•\-\*]\s*/, '')}</li>`).join('') + '</ul>';
}

const BTN_BASE: React.CSSProperties = {
  width: 26, height: 26, borderRadius: 5, border: 'none',
  cursor: 'pointer', fontSize: 11, fontWeight: 700,
  background: 'transparent', color: '#475569',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  flexShrink: 0,
};
const BTN_ACTIVE: React.CSSProperties = { background: '#e0e7ff', color: '#4f46e5' };
const SEP: React.CSSProperties = {
  width: 1, height: 16, background: '#e2e8f0', margin: '0 3px', flexShrink: 0,
};

export default function RichTextEditor({ value, onChange, placeholder = 'Add key points...', minHeight = 120 }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: false, codeBlock: false, blockquote: false, horizontalRule: false }),
      Underline,
    ],
    content: seedContent(value),
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: { class: 'tiptap-editor', 'data-placeholder': placeholder },
      handleKeyDown(_view, event) {
        if (event.key === 'Tab') {
          event.preventDefault();
          if (editor?.isActive('listItem')) {
            event.shiftKey
              ? editor.chain().focus().liftListItem('listItem').run()
              : editor.chain().focus().sinkListItem('listItem').run();
          } else {
            editor?.chain().focus().insertContent('\u00a0\u00a0\u00a0\u00a0').run();
          }
          return true;
        }
        return false;
      },
    },
  });

  if (!editor) return null;

  function tb(active: boolean): React.CSSProperties {
    return active ? { ...BTN_BASE, ...BTN_ACTIVE } : BTN_BASE;
  }

  return (
    <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden', background: '#fff' }}>
      {/* Toolbar */}
      <div style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', padding: '5px 8px', display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' as const }}>
        <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 600, marginRight: 4, userSelect: 'none' as const }}>Normal</span>
        <div style={SEP} />
        <button style={tb(editor.isActive('bold'))} onMouseDown={e => { e.preventDefault(); editor.chain().focus().toggleBold().run(); }} title="Bold (Ctrl+B)"><strong>B</strong></button>
        <button style={tb(editor.isActive('italic'))} onMouseDown={e => { e.preventDefault(); editor.chain().focus().toggleItalic().run(); }} title="Italic (Ctrl+I)"><em>I</em></button>
        <button style={tb(editor.isActive('underline'))} onMouseDown={e => { e.preventDefault(); editor.chain().focus().toggleUnderline().run(); }} title="Underline (Ctrl+U)"><span style={{ textDecoration: 'underline' }}>U</span></button>
        <button style={tb(editor.isActive('strike'))} onMouseDown={e => { e.preventDefault(); editor.chain().focus().toggleStrike().run(); }} title="Strikethrough"><span style={{ textDecoration: 'line-through' }}>S</span></button>
        <div style={SEP} />
        <button style={tb(editor.isActive('bulletList'))} onMouseDown={e => { e.preventDefault(); editor.chain().focus().toggleBulletList().run(); }} title="Bullet list">•≡</button>
        <button style={tb(editor.isActive('orderedList'))} onMouseDown={e => { e.preventDefault(); editor.chain().focus().toggleOrderedList().run(); }} title="Numbered list">1≡</button>
        <div style={SEP} />
        <button style={BTN_BASE} onMouseDown={e => { e.preventDefault(); editor.chain().focus().sinkListItem('listItem').run(); }} title="Indent (Tab)">→</button>
        <button style={BTN_BASE} onMouseDown={e => { e.preventDefault(); editor.chain().focus().liftListItem('listItem').run(); }} title="Outdent (Shift+Tab)">←</button>
        <div style={SEP} />
        <button style={BTN_BASE} onMouseDown={e => { e.preventDefault(); editor.chain().focus().clearNodes().unsetAllMarks().run(); }} title="Clear formatting">✕</button>
      </div>
      {/* Editor */}
      <div style={{ minHeight, padding: '8px 10px', fontSize: 11, color: '#1e293b', lineHeight: 1.65, cursor: 'text' }}
           onClick={() => editor.chain().focus().run()}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
```

Run `npx tsc --noEmit`.

---

### 1.4 Add TipTap CSS to `src/index.css`

**IMPORTANT: Read index.css first. Find the bottom of the file — add ONLY after the last existing rule. Do NOT touch `#resume-print-area` or `@media print` sections.**

```css
/* ─── TipTap rich text editor ─────────────────────────────────── */
.tiptap-editor { outline: none; }
.tiptap-editor ul { list-style: disc; padding-left: 1.3em; margin: 0; }
.tiptap-editor ol { list-style: decimal; padding-left: 1.3em; margin: 0; }
.tiptap-editor li + li { margin-top: 2px; }
.tiptap-editor p { margin: 0; }
.tiptap-editor p.is-editor-empty:first-child::before {
  content: attr(data-placeholder);
  color: #94a3b8;
  pointer-events: none;
  float: left;
  height: 0;
}
```

---

### 1.5 Update `ExperienceForm.tsx`

Read the file first. Then:
- Replace `<textarea ... value={exp.description} onChange={e => onUpdate(exp.id, 'description', e.target.value)} />` with:
  ```tsx
  <RichTextEditor
    value={exp.description}
    onChange={v => onUpdate(exp.id, 'description', v)}
    placeholder="• Led X, resulting in Y..."
    minHeight={140}
  />
  ```
- Update the label — remove `(one bullet per line)` text, just use `Key Points`
- Update metrics counter: replace `exp.description.split('\n').filter(...)` with `htmlToPlainLines(exp.description).filter(...)`
- Add imports at top: `import RichTextEditor from './RichTextEditor'` and `import { htmlToPlainLines } from '../utils/htmlUtils'`

Run `npx tsc --noEmit`.

---

### 1.6 Update `ProjectsForm.tsx`

Read the file first. Then:
- Replace description `<textarea>` with `<RichTextEditor value={proj.description} onChange={v => onUpdate(proj.id, 'description', v)} placeholder="Describe your project..." />`
- Add import: `import RichTextEditor from './RichTextEditor'`

Run `npx tsc --noEmit`.

---

### 1.7 Update BulletLines in 5 templates

**For each of these 5 files: read first, then edit.**

Files: `TemplateClassic.tsx`, `TemplateModern.tsx`, `TemplateProfessional.tsx`, `TemplateClean.tsx`, `TemplateTwoColumn.tsx`

For each:
1. Add import: `import { htmlToLines } from '../utils/htmlUtils'`
2. Find the `BulletLines` function (currently does `text.split('\n')`)
3. Replace its internals:

```tsx
function BulletLines({ text, fm }: { text: string; fm: number }) {
  const f = (px: number) => Math.round(px * fm * 10) / 10;
  const lines = htmlToLines(text);
  if (!lines.length) return null;
  return (
    <>
      {lines.map((line, i) => (
        <div key={i} style={{ display: 'flex', gap: f(5), alignItems: 'flex-start', marginBottom: f(1.5), overflowWrap: 'break-word' as const, minWidth: 0 }}>
          <span style={{ color: /* KEEP EXISTING BULLET COLOR FROM THE ORIGINAL */, flexShrink: 0, marginTop: f(1), fontSize: f(/* KEEP EXISTING fontSize */) }}>•</span>
          <span style={{ flex: 1, minWidth: 0, fontSize: f(/* KEEP EXISTING fontSize */), lineHeight: /* KEEP EXISTING lineHeight */, color: /* KEEP EXISTING color */ }}>
            {line.segments.map((seg, j) => (
              <span key={j} style={{
                fontWeight: seg.bold ? 700 : undefined,
                fontStyle: seg.italic ? 'italic' as const : undefined,
                textDecoration: [seg.underline && 'underline', seg.strike && 'line-through'].filter(Boolean).join(' ') || undefined,
              }}>{seg.text}</span>
            ))}
          </span>
        </div>
      ))}
    </>
  );
}
```

**Key rule:** Keep all existing px values (fontSize, color, lineHeight, gap, marginBottom) from the original BulletLines — just change the data source from `.split('\n')` to `htmlToLines`.

For `TemplateTwoColumn.tsx`: it uses `ArrowBullets` instead of `BulletLines` — apply the same segments pattern to it (replace `→` prefix bullet with the same segment rendering logic).

Run `npx tsc --noEmit` after each template edit.

---

### 1.8 Update 5 split-based templates

**For each of these 5 files: read first, then edit.**

Files: `TemplateMinimal.tsx`, `TemplateFinance.tsx`, `TemplateExecutive.tsx`, `TemplateTech.tsx`, `TemplateCreative.tsx`

In each, find lines like:
```tsx
{e.description && e.description.split('\n').filter(Boolean).map((line, j) => (
```

Replace with:
```tsx
import { htmlToPlainLines } from '../utils/htmlUtils'
// ...
{e.description && htmlToPlainLines(e.description).map((line, j) => (
```

Same for project descriptions in these templates.

Run `npx tsc --noEmit` after each file.

---

### 1.9 Phase 1 Final Verification

```bash
cd "/Users/nishitnalinsrivastava/dev/AI Agent/Resume Builder/frontend"
npx tsc --noEmit   # must be 0 errors
```

Manual checks before committing:
- [ ] Experience section: TipTap toolbar visible (B I U S • 1. → ← ✕)
- [ ] Bold button works — text turns bold in editor AND in live preview panel
- [ ] Italic, underline, strikethrough all work
- [ ] Bullet list and numbered list work
- [ ] Tab key indents a list item
- [ ] Shift+Tab unindents
- [ ] ✕ clears formatting
- [ ] Refresh page → existing plain text in localStorage still loads correctly (backward compat)
- [ ] PDF download: click Download → print dialog → bold text appears bold in output
- [ ] Projects section: same editor present
- [ ] No blank white screen on any template

```bash
git add frontend/src/utils/htmlUtils.ts \
        frontend/src/components/RichTextEditor.tsx \
        frontend/src/index.css \
        frontend/src/components/ExperienceForm.tsx \
        frontend/src/components/ProjectsForm.tsx \
        frontend/src/templates/TemplateClassic.tsx \
        frontend/src/templates/TemplateModern.tsx \
        frontend/src/templates/TemplateProfessional.tsx \
        frontend/src/templates/TemplateClean.tsx \
        frontend/src/templates/TemplateTwoColumn.tsx \
        frontend/src/templates/TemplateMinimal.tsx \
        frontend/src/templates/TemplateFinance.tsx \
        frontend/src/templates/TemplateExecutive.tsx \
        frontend/src/templates/TemplateTech.tsx \
        frontend/src/templates/TemplateCreative.tsx \
        frontend/package.json \
        frontend/package-lock.json

git commit -m "feat: add TipTap rich text editor with bold/italic/lists to experience and project descriptions"
git push -u origin feat/rich-text-editor
gh pr create --title "feat: TipTap rich text editor for descriptions" \
  --body "Replaces plain textarea with Google Docs-style editor. Supports bold, italic, underline, strike, bullet/numbered lists, tab indent. All 10 templates updated to render inline formatting. Backward-compatible with existing plain text in localStorage." \
  --base main
```

**Do NOT merge to main until all manual checks pass.**

---

> **/compact** — run this now before Phase 2

---

## Phase 2 — Complete Section Header Badges

**Branch:** `feat/section-header-badges` (already exists)

```bash
git checkout main && git pull   # get merged Phase 1
git checkout feat/section-header-badges
git rebase main
```

Read `frontend/src/features/editor/EditorFormStack.tsx` fully before editing.

The existing `SectionHeader` accepts `{ title, open, onToggle, badge? }`. Extend it without breaking existing callers.

**Add to `SectionHeader` signature:**
```ts
icon?: React.ReactNode
subtitle?: string
status?: 'complete' | 'needs-work' | 'empty'
```

**Add `getSectionStatus` function** (above `SectionHeader`):
```ts
type Section = 'personal' | 'summary' | 'skills' | 'experience' | 'projects' | 'education' | 'certifications' | 'customSections';

function getSectionStatus(section: Section, resume: any): 'complete' | 'needs-work' | 'empty' {
  const d = resume.resumeData;
  switch (section) {
    case 'personal':
      if (d.personalInfo.name && d.personalInfo.email) return 'complete';
      if (d.personalInfo.name || d.personalInfo.email) return 'needs-work';
      return 'empty';
    case 'summary':
      if (d.summary.length > 50) return 'complete';
      if (d.summary.length > 0) return 'needs-work';
      return 'empty';
    case 'skills': {
      const count = (d.skillTags?.length ?? 0) || d.skills.split(',').filter((s: string) => s.trim()).length;
      if (count > 3) return 'complete';
      if (count > 0) return 'needs-work';
      return 'empty';
    }
    case 'experience':
      if (d.experiences.some((e: any) => e.description?.trim())) return 'complete';
      if (d.experiences.length > 0) return 'needs-work';
      return 'empty';
    case 'projects':
      return d.projects.length > 0 ? 'complete' : 'empty';
    case 'education':
      return d.education.length > 0 ? 'complete' : 'empty';
    default:
      return 'empty';
  }
}
```

**Update `SectionHeader` render:**
```tsx
function SectionHeader({ title, subtitle, icon, open, onToggle, badge, status }: { ... }) {
  const statusPill = status === 'complete'
    ? <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 20, background: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0' }}>✓ Done</span>
    : status === 'needs-work'
    ? <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 20, background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' }}>Needs attention</span>
    : null;

  return (
    <button onClick={onToggle} className={`w-full flex items-center justify-between px-5 py-3 transition-colors ${open ? 'bg-surface-50 border-b border-slate-200' : 'bg-white hover:bg-slate-50 border-b border-slate-100'}`}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        {icon && <span style={{ color: '#6366f1', flexShrink: 0, display: 'flex' }}>{icon}</span>}
        <span style={{ display: 'flex', flexDirection: 'column' as const, alignItems: 'flex-start', minWidth: 0 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="text-sm font-semibold text-slate-700 tracking-tight">{title}</span>
            {badge && <span className="text-xs text-slate-400 font-normal">{badge}</span>}
            {statusPill}
          </span>
          {subtitle && <span style={{ fontSize: 10.5, color: '#94a3b8', lineHeight: 1.3 }}>{subtitle}</span>}
        </span>
      </span>
      <span className={`text-xs text-slate-400 transform transition-transform duration-200 ${open ? 'rotate-180' : ''}`} style={{ flexShrink: 0, marginLeft: 8 }}>▼</span>
    </button>
  );
}
```

**Update each `<SectionHeader>` call** in `EditorFormStack` to pass icon, subtitle, and status. Import icons at top:
```ts
import { User, FileText, Wrench, Briefcase, FolderOpen, GraduationCap, Award, Plus } from 'lucide-react';
```

| Section | Icon | Subtitle |
|---------|------|----------|
| personal | `<User size={15}/>` | "Your contact details and social links" |
| summary | `<FileText size={15}/>` | "A 2–3 sentence career snapshot" |
| skills | `<Wrench size={15}/>` | "Technologies and tools you work with" |
| experience | `<Briefcase size={15}/>` | "Jobs and internships" |
| projects | `<FolderOpen size={15}/>` | "Personal and professional projects" |
| education | `<GraduationCap size={15}/>` | "Academic background" |
| certifications | `<Award size={15}/>` | "Certificates and licences" |
| customSections | `<Plus size={15}/>` | "Extra sections from your uploaded resume" |

Pass `status={getSectionStatus('personal', resume)}` etc. on each call.

Run `npx tsc --noEmit`. Verify visually. Then PR to main.

---

> **/compact** — run before Phase 3

---

## Phase 3 — Section Feedback

**Branch:** `feat/section-feedback`

```bash
git checkout main && git pull
git checkout feat/section-feedback
git rebase main
```

**Create `src/components/SectionFeedback.tsx`:**

```tsx
interface Props { points: string[] }

export default function SectionFeedback({ points }: Props) {
  if (!points.length) return null;
  return (
    <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderLeft: '3px solid #f59e0b', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 11.5, color: '#78350f', lineHeight: 1.55 }}>
      <div style={{ fontWeight: 700, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
        <span>💡</span> Tips to strengthen this section
      </div>
      <ul style={{ margin: 0, paddingLeft: '1.2em' }}>
        {points.map((p, i) => <li key={i}>{p}</li>)}
      </ul>
    </div>
  );
}
```

**Add heuristic functions to `EditorFormStack.tsx`** (at the top, after imports):
```ts
import { htmlToPlainLines } from '../../utils/htmlUtils';
```

```ts
function getSkillsFeedback(resume: any): string[] {
  const tips: string[] = [];
  const allExpText = (resume.resumeData.experiences ?? [])
    .map((e: any) => htmlToPlainLines(e.description ?? '').join(' '))
    .join(' ').toLowerCase();
  const skillList = resume.resumeData.skillTags?.map((t: any) => t.name) 
    ?? resume.resumeData.skills.split(',').map((s: string) => s.trim()).filter(Boolean);
  const unsupported = skillList.filter((s: string) => !allExpText.includes(s.toLowerCase()));
  if (unsupported.length > 2) tips.push(`${unsupported.slice(0, 2).join(', ')} and others aren't mentioned in your experience — back them up with a bullet or remove them.`);
  if (skillList.length < 5) tips.push('Add more relevant skills — recruiters scan this section before reading your experience.');
  return tips;
}

function getExperienceFeedback(resume: any): string[] {
  const tips: string[] = [];
  const allLines = (resume.resumeData.experiences ?? []).flatMap((e: any) => htmlToPlainLines(e.description ?? ''));
  if (!allLines.length) return tips;
  const quantified = allLines.filter(l => /\d+[%$kKmMx]?|\d{2,}/.test(l)).length;
  if (quantified / allLines.length < 0.5) tips.push('Fewer than half your bullets have numbers. Add metrics — e.g. "reduced latency by 40%" or "mentored 6 engineers".');
  if (allLines.some(l => /^(responsible for|worked on|helped with)/i.test(l.trim()))) tips.push('Some bullets start with passive phrases. Rewrite as impact statements: "Led X → achieved Y".');
  return tips;
}

function getProjectsFeedback(resume: any): string[] {
  const tips: string[] = [];
  const noLink = (resume.resumeData.projects ?? []).filter((p: any) => !p.link?.trim());
  if (noLink.length) tips.push(`${noLink.length > 1 ? `${noLink.length} projects are` : `"${noLink[0].name}" is`} missing a GitHub link — recruiters click these.`);
  return tips;
}

function getPersonalFeedback(resume: any): string[] {
  const tips: string[] = [];
  if (!resume.resumeData.personalInfo.linkedin?.trim()) tips.push('Add your LinkedIn URL — checked by most recruiters before interviews.');
  if (!resume.resumeData.personalInfo.github?.trim()) tips.push('Add your GitHub URL to show active coding work.');
  return tips;
}
```

**Wire into `EditorFormStack`**: inside each open section block, add `<SectionFeedback points={...} />` as the first child:

- `openSections.personal` → `<SectionFeedback points={getPersonalFeedback(resume)} />`
- `openSections.skills` → `<SectionFeedback points={getSkillsFeedback(resume)} />`
- `openSections.experience` → `<SectionFeedback points={getExperienceFeedback(resume)} />`
- `openSections.projects` → `<SectionFeedback points={getProjectsFeedback(resume)} />`

Run `npx tsc --noEmit`. PR to main.

---

> **/compact** — run before Phase 4

---

## Phase 4 — Entry Accordion

**Branch:** `feat/entry-accordion`

```bash
git checkout main && git pull
git checkout feat/entry-accordion
git rebase main
```

### ExperienceForm.tsx

Read the file first. Add inside the component:
```ts
const [openEntries, setOpenEntries] = useState<Set<string>>(() => new Set([experiences[0]?.id ?? '']));
const toggle = (id: string) => setOpenEntries(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
```

On `onAdd` call: wrap it so the new entry auto-opens:
```ts
const handleAdd = () => { const id = onAdd(); setOpenEntries(prev => new Set([...prev, id])); };
// Note: onAdd must return the new entry's id — read the hook to check if it does. If not, generate id locally first.
```

For each experience entry, replace the outer card div with:
```tsx
<div key={exp.id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, marginBottom: 8, overflow: 'hidden' }}>
  {/* Collapsed header — always visible */}
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: openEntries.has(exp.id) ? '#f8fafc' : '#fff', cursor: 'pointer', userSelect: 'none' as const }}
       onClick={() => toggle(exp.id)}>
    <span style={{ fontSize: 12, fontWeight: 600, color: '#1e293b', flex: 1, minWidth: 0 }}>
      {exp.company || 'New Experience'}
      {exp.position && <span style={{ fontWeight: 400, color: '#64748b' }}> — {exp.position}</span>}
      {(exp.startDate || exp.endDate) && <span style={{ fontWeight: 400, color: '#94a3b8', fontSize: 11 }}> · {exp.startDate}{exp.startDate && (exp.endDate || exp.currentlyWorking) ? '–' : ''}{exp.currentlyWorking ? 'Present' : exp.endDate}</span>}
    </span>
    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <button onClick={e => { e.stopPropagation(); onRemove(exp.id); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f87171', padding: 2, fontSize: 13 }}>🗑</button>
      <span style={{ color: '#94a3b8', fontSize: 11, transform: openEntries.has(exp.id) ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>▼</span>
    </span>
  </div>
  {/* Expanded form */}
  {openEntries.has(exp.id) && (
    <div style={{ padding: '10px 12px', borderTop: '1px solid #f1f5f9' }}>
      {/* All existing form fields go here — move them inside this block */}
      {/* Remove the existing trash/remove button from inside (it's now in the header) */}
    </div>
  )}
</div>
```

**Same pattern for `ProjectsForm.tsx`** — collapsed header shows `proj.name || 'New Project'`.

Check: does `onAdd` in the hook return the new id? Read `useResumeState.ts` to verify. If it returns `void`, you'll need to generate the id locally before calling `onAdd`.

Run `npx tsc --noEmit`. Verify all checks. PR to main.

---

## General Rules (apply throughout)

- `import type { Foo }` for ALL interface/type imports — hard build failure otherwise
- `as const` on CSS string literals (`'center' as const`, `'flex' as const`)
- Read every file before editing — never edit blind
- `npx tsc --noEmit` after every file change
- Never touch `Dashboard.tsx` export flow, `#resume-print-area`, or `@media print` CSS
- Stage specific files (`git add path/to/file`) — not `git add .`
- Never merge directly to main — always PR
