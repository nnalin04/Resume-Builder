# UI Enhancement — Implementation Prompt

> Paste this into a fresh Claude Code terminal session.  
> After each phase completes, run `/compact` to trim context before starting the next phase.

---

## Project Context

React + Vite + TypeScript resume builder at `/Users/nishitnalinsrivastava/dev/AI Agent/Resume Builder/frontend/`.

**Critical constraints — read before touching anything:**
- `verbatimModuleSyntax: true` → ALL type imports MUST use `import type { Foo }`. Plain `import { Foo }` for interfaces/types = build failure.
- CSS in templates: ONLY `px` (or React numbers). Never `pt`, `em`, `rem`.
- **PDF download is LOCKED** — do not modify `Dashboard.tsx` export flow, `#resume-print-area`, or `@media print` rules in `index.css`. This is a working locked feature.
- All new CSS string literals in inline styles need `as const` (e.g. `textAlign: 'center' as const`).
- Run `npx tsc --noEmit` after every file change to catch errors early.

**Git rule:** Each phase gets its own branch. NEVER merge to `main` until:
1. TypeScript passes (`npx tsc --noEmit` = zero errors)
2. Dev server starts clean (no blank screen)
3. You have manually verified the specific test checklist for that phase
4. Open a PR to `main` and confirm merge only after tests pass

---

## Branching Strategy

```
main (protected — only merge after full verification)
  └── feat/rich-text-editor        ← Phase 1
  └── feat/section-header-badges   ← Phase 2
  └── feat/section-feedback        ← Phase 3
  └── feat/entry-accordion         ← Phase 4
  └── feat/skill-tags              ← Phase 5
```

Create each branch off `main`:
```bash
git checkout main && git pull
git checkout -b feat/rich-text-editor
```

---

## Context Management

- Run `/compact` after each phase is fully verified and before starting the next phase.
- If a phase has many files, run `/compact` after completing each major sub-step (e.g., after templates, before forms).

---

## Phase 1 — Rich Text Editor `feat/rich-text-editor`

### Goal
Replace the plain `<textarea>` in ExperienceForm and ProjectsForm with a Google Docs-style TipTap editor. Bold, italic, underline, strikethrough, bullet list, numbered list, tab indent — all seamless. The formatted text must also appear correctly in the live resume preview (bold → bold in template, etc.).

### Step 1.1 — Install packages
```bash
cd "/Users/nishitnalinsrivastava/dev/AI Agent/Resume Builder/frontend"
npm install @tiptap/react @tiptap/starter-kit @tiptap/extension-underline
```

### Step 1.2 — Create `src/utils/htmlUtils.ts`

This file is the bridge between TipTap's HTML output and the resume templates. Implement:

```ts
export interface RichSegment { text: string; bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; }
export interface RichLine { text: string; segments: RichSegment[]; }

export function htmlToLines(html: string): RichLine[]
export function htmlToPlainLines(html: string): string[]
```

**`htmlToLines` rules:**
- Input can be TipTap HTML or plain text (detect by checking if `html.includes('<')`)
- Plain text: split by `\n`, each line = one `RichLine` with one segment (no formatting)
- HTML: use `DOMParser` (browser API, no dependency) to parse
- Each `<li>` element = one `RichLine`
- Each `<p>` element (outside a list) = one `RichLine`
- Within a line, walk child nodes: text nodes = segment, `<strong>` = `bold:true`, `<em>` = `italic:true`, `<u>` = `underline:true`, `<s>`/`<del>` = `strike:true`
- Nested formatting (e.g., `<strong><em>text</em></strong>`) = segment with both flags
- `text` field on `RichLine` = segments joined as plain text

**`htmlToPlainLines`:** just `htmlToLines(html).map(l => l.text).filter(Boolean)`

**SSR guard:** `DOMParser` is browser-only. Wrap with `typeof window !== 'undefined'` check, return fallback plain-text split if not available.

### Step 1.3 — Create `src/components/RichTextEditor.tsx`

Props:
```ts
interface Props {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number; // default 120
}
```

**Content seeding** — call this before passing to TipTap `content`:
```ts
function seedContent(value: string): string {
  if (!value) return '';
  if (value.includes('<')) return value; // already HTML, pass through
  const lines = value.split('\n').filter(l => l.trim());
  if (!lines.length) return '';
  return '<ul>' + lines.map(l => `<li>${l.replace(/^[•\-\*]\s*/, '')}</li>`).join('') + '</ul>';
}
```

**TipTap config:**
```ts
useEditor({
  extensions: [
    StarterKit.configure({ heading: false, codeBlock: false, blockquote: false, horizontalRule: false }),
    Underline,
  ],
  content: seedContent(value),
  onUpdate: ({ editor }) => onChange(editor.getHTML()),
  editorProps: {
    attributes: { class: 'tiptap-editor' },
    handleKeyDown(_view, event) {
      if (event.key === 'Tab') {
        event.preventDefault();
        if (editor?.isActive('listItem')) {
          editor.chain().focus().sinkListItem('listItem').run();
        } else {
          editor?.chain().focus().insertContent('    ').run();
        }
        return true;
      }
      return false;
    },
  },
})
```

**Toolbar** (render only when `editor` is not null):
```
[Normal]  |  B  I  U  S  |  •  1.  |  →  ←  |  ✕
```
- `Normal` — static label (no dropdown needed; resumes don't use headings)
- `B` → `editor.chain().focus().toggleBold().run()`
- `I` → `editor.chain().focus().toggleItalic().run()`
- `U` → `editor.chain().focus().toggleUnderline().run()`
- `S` → `editor.chain().focus().toggleStrike().run()`
- `•` → `editor.chain().focus().toggleBulletList().run()`
- `1.` → `editor.chain().focus().toggleOrderedList().run()`
- `→` → `editor.chain().focus().sinkListItem('listItem').run()`
- `←` → `editor.chain().focus().liftListItem('listItem').run()`
- `✕` → `editor.chain().focus().clearNodes().unsetAllMarks().run()`

**Active state per button:** check `editor.isActive('bold')` etc. → apply `background: '#e0e7ff'` when active.

**Styling** (use our existing design tokens — NOT Scaler's colors):
- Outer container: `border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden'`
- Toolbar row: `background: '#f8fafc', borderBottom: '1px solid #e2e8f0', padding: '6px 8px', display: 'flex', gap: 2, flexWrap: 'wrap' as const, alignItems: 'center'`
- Each toolbar button: `width: 24, height: 24, borderRadius: 5, border: 'none', cursor: 'pointer', fontSize: 11, fontWeight: 700`
  - Default: `background: 'transparent', color: '#475569'`
  - Active: `background: '#e0e7ff', color: '#4f46e5'`
  - Hover: `background: '#f1f5f9'`
- Separator `|` between groups: `width: 1, height: 16, background: '#e2e8f0', margin: '0 4px'`
- Editor content area: `padding: '8px 10px', minHeight: minHeight (default 120), fontSize: 11, color: '#1e293b', outline: 'none', lineHeight: 1.6`

### Step 1.4 — Add scoped CSS to `src/index.css`

Add ONLY at the bottom of the existing file (do not touch @media print or #resume-print-area rules):
```css
/* TipTap rich text editor */
.tiptap-editor { outline: none; }
.tiptap-editor ul { list-style: disc; padding-left: 1.2em; margin: 0; }
.tiptap-editor ol { list-style: decimal; padding-left: 1.2em; margin: 0; }
.tiptap-editor li + li { margin-top: 2px; }
.tiptap-editor p { margin: 0; }
.tiptap-editor p.is-editor-empty:first-child::before { content: attr(data-placeholder); color: #94a3b8; pointer-events: none; float: left; height: 0; }
```

### Step 1.5 — Update `src/components/ExperienceForm.tsx`

- Import `RichTextEditor` and `htmlToPlainLines`
- Replace the `<textarea>` for `description` with `<RichTextEditor value={exp.description} onChange={v => onUpdate(exp.id, 'description', v)} placeholder="• Led X, resulting in Y..." />`
- Update metrics counter: change `exp.description.split('\n')` to `htmlToPlainLines(exp.description)`
- Remove label `(one bullet per line)` — no longer accurate; replace with nothing or `Key Points`

### Step 1.6 — Update `src/components/ProjectsForm.tsx`

Read the file first. Replace the description `<textarea>` with `<RichTextEditor>`. Same pattern as ExperienceForm.

### Step 1.7 — Update the 5 `BulletLines` templates

Templates: `TemplateClassic.tsx`, `TemplateModern.tsx`, `TemplateProfessional.tsx`, `TemplateClean.tsx`, `TemplateTwoColumn.tsx`

In each one, the `BulletLines` function currently does `text.split('\n').filter(Boolean)`.

Update to:
1. Add `import { htmlToLines } from '../utils/htmlUtils'` (use `import type` ONLY if it's a type — this is a function, so regular import is fine)
2. Change `BulletLines` to call `htmlToLines(text)` and render segments:
```tsx
function BulletLines({ text, fm }: { text: string; fm: number }) {
  const f = (px: number) => Math.round(px * fm * 10) / 10;
  const lines = htmlToLines(text);
  if (!lines.length) return null;
  return (
    <>
      {lines.map((line, i) => (
        <div key={i} style={{ display: 'flex', gap: 5, alignItems: 'flex-start', marginBottom: f(1.5), overflowWrap: 'break-word' as const, minWidth: 0 }}>
          <span style={{ color: /* keep existing bullet color */, flexShrink: 0, marginTop: f(1) }}>•</span>
          <span style={{ flex: 1, minWidth: 0 }}>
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
Keep ALL existing styling (fontSize, color, lineHeight) from the original — only change the data source from `.split('\n')` to `htmlToLines`.

**Note:** `TemplateTwoColumn.tsx` uses `ArrowBullets` not `BulletLines` — apply the same segments pattern to it.

### Step 1.8 — Update the 5 `.split('\n')` templates

Templates: `TemplateMinimal.tsx`, `TemplateFinance.tsx`, `TemplateExecutive.tsx`, `TemplateTech.tsx`, `TemplateCreative.tsx`

These use inline `.split('\n').filter(Boolean).map(...)`. Change each occurrence to:
```tsx
import { htmlToPlainLines } from '../utils/htmlUtils';
// ...
{htmlToPlainLines(e.description).map((line, j) => (
  // same JSX as before, just sourced from htmlToPlainLines instead of split
))}
```

### Phase 1 Verification Checklist (MUST PASS before merge to main)
```bash
cd "/Users/nishitnalinsrivastava/dev/AI Agent/Resume Builder/frontend"
npx tsc --noEmit   # must show 0 errors
npm run dev -- --port 3000
```

Manual checks:
- [ ] Experience section: textarea is gone, toolbar appears with B/I/U/S/•/1./→/←/✕ buttons
- [ ] Type text → click B → text turns bold in editor
- [ ] Type a bullet list → live preview panel shows bullet with bold text (same fidelity)
- [ ] Click ✕ (clear) → formatting removed
- [ ] Tab key in a list item → indents the item
- [ ] Refresh page → existing plain text descriptions still render (backward compat)
- [ ] PDF download (window.print()) → open print dialog → bold text appears bold in PDF output
- [ ] No blank white screen on load
- [ ] Projects section: same editor appears for description

Only after all checks pass:
```bash
git add -p   # stage only the changed files, review each diff
git commit -m "feat: add TipTap rich text editor to experience and project descriptions"
# Then open a PR to main — do NOT merge directly
```

---

## Phase 2 — Section Header Badges `feat/section-header-badges`

Start after Phase 1 is merged. Create new branch off updated `main`.

### Goal
Enrich `SectionHeader` in `EditorFormStack.tsx`:
- Add section icons (use `lucide-react`, already installed)
- Add subtitle text per section (e.g. "Add details about jobs and internships")
- Add status badge: `complete` (green pill "✓ Done") | `needs-work` (amber pill "Needs attention") | no badge when empty
- No "Save and Compile" / "Save and Next" — real-time preview makes these redundant

### Implementation
Read `frontend/src/features/editor/EditorFormStack.tsx` first.

Update `SectionHeader` internal function to accept new props:
```ts
{ title: string; subtitle?: string; icon?: ReactNode; open: boolean; onToggle: () => void; badge?: string; status?: 'complete' | 'needs-work' | 'empty' }
```

Status badge visual:
- `complete` → `background: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0'` + "✓ Done"
- `needs-work` → `background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a'` + "Needs attention"

Status computation (inline in `EditorFormStack`, passed as prop):
```ts
function getSectionStatus(section: Section, resume: any): 'complete' | 'needs-work' | 'empty' {
  switch (section) {
    case 'personal': return (resume.resumeData.personalInfo.name && resume.resumeData.personalInfo.email) ? 'complete' : resume.resumeData.personalInfo.name ? 'needs-work' : 'empty';
    case 'summary': return resume.resumeData.summary.length > 50 ? 'complete' : resume.resumeData.summary.length > 0 ? 'needs-work' : 'empty';
    case 'skills': { const count = resume.resumeData.skills.split(',').filter((s: string) => s.trim()).length; return count > 3 ? 'complete' : count > 0 ? 'needs-work' : 'empty'; }
    case 'experience': return resume.resumeData.experiences.length > 0 ? 'complete' : 'empty';
    case 'projects': return resume.resumeData.projects.length > 0 ? 'complete' : 'empty';
    case 'education': return resume.resumeData.education.length > 0 ? 'complete' : 'empty';
    default: return 'empty';
  }
}
```

Icons (import from `lucide-react`): User, FileText, Wrench, Briefcase, FolderOpen, GraduationCap, Award, Plus

### Verification Checklist
- [ ] Each section header shows icon + title + subtitle
- [ ] Filled sections show green "✓ Done" badge
- [ ] Partially filled show amber "Needs attention" badge
- [ ] Empty sections show no badge
- [ ] Accordion open/close still works
- [ ] `npx tsc --noEmit` = 0 errors

---

## Phase 3 — Section Feedback `feat/section-feedback`

Start after Phase 2 is merged.

### Goal
Show 2-3 actionable tips inside each open section based on heuristics — no API call.

### Implementation
Create `frontend/src/components/SectionFeedback.tsx`:
```ts
interface Props { points: string[] }
```
Only renders when `points.length > 0`. Style: amber-50 bg `#fffbeb`, border `#fde68a`, left `3px solid #f59e0b`, padding `8px 12px`, heading "💡 Tips to strengthen this section".

Heuristic functions in `EditorFormStack.tsx` (return `string[]`):

**Skills:** check if any skill in the list appears zero times in all experience descriptions (using `htmlToPlainLines`) → flag it. Suggest adding skills found in experience but absent from skills list.

**Experience:** count bullets with numbers/percentages across all descriptions using `htmlToPlainLines` → if < 50% quantified, add tip. Detect "responsible for" / "worked on" phrases → suggest rewrite.

**Projects:** any project with empty link → tip to add GitHub URL.

**Personal:** no LinkedIn filled → tip. No GitHub → tip.

Render `<SectionFeedback points={feedbackPoints} />` at the TOP of each open section content area (before the form component).

### Verification Checklist
- [ ] Tips appear inside relevant sections when heuristics fire
- [ ] Tips disappear when the issue is fixed (real-time, since data updates trigger re-render)
- [ ] No tips show for fully complete sections
- [ ] PDF download still unaffected

---

## Phase 4 — Entry Accordion `feat/entry-accordion`

Start after Phase 3 is merged.

### Goal
Each experience and project entry gets a collapse/expand header. Collapsed = shows summary. Expanded = shows full edit form.

### Implementation

**`ExperienceForm.tsx`:**
Add `const [openEntries, setOpenEntries] = useState<Set<string>>(() => new Set([experiences[0]?.id ?? '']))` inside the component.

Per entry, add a clickable header row:
```
[trash icon]  Deutsche Bank — Associate Engineer  ·  Nov 2022–Present  [▼]
```
- Header always visible; clicking toggles `openEntries`
- Form fields only render when `openEntries.has(exp.id)`
- On `onAdd()`: also add the new id to `openEntries`
- Collapsed title: `exp.company || 'New Experience'` + ` — ` + `exp.position || ''` + ` · ` + dates

**`ProjectsForm.tsx`:** same pattern. Collapsed shows `proj.name || 'New Project'`.

No data model changes — only local UI state.

### Verification Checklist
- [ ] Entries start with only first one open
- [ ] Click header → toggles
- [ ] Adding a new entry auto-opens it
- [ ] Rich text editor (Phase 1) still works inside expanded entries
- [ ] PDF unaffected

---

## Phase 5 — Skill Tags `feat/skill-tags`

Start after Phase 4 is merged. This phase has a small data model change — be careful.

### Goal
Replace the skills textarea with a pill-tag input. Each tag shows "Java · 5y". Popular skill chips below for quick-add.

### Data model change (`src/types/resumeTypes.ts`)
```ts
export interface SkillTag { name: string; years?: number; }
// Add to ResumeData:
skillTags?: SkillTag[];
```
Templates use `skills: string` — keep it. When `skillTags` is present, derive `skills` from tag names.

### Hook change (`src/hooks/useResumeState.ts`)
Add `updateSkillTags(tags: SkillTag[]): void` — sets `skillTags` AND syncs `skills` to `tags.map(t => t.name).join(', ')`.

On init: if `skillTags` is null but `skills` is non-empty, parse into `SkillTag[]` with `years: undefined` and set `skillTags`.

### New component `src/components/SkillTagsInput.tsx`
- Selected pills row: `"Java · 5y ×"` — click `×` to remove; click the `5y` number → inline `<input type="number">` to edit years
- Search `<input>` below pills: type to add new skill (on Enter or comma)
- Popular skills row: static list of 20 chips — click to add
  ```
  React, TypeScript, Python, Java, Go, Node.js, Spring Boot, Docker,
  Kubernetes, PostgreSQL, Redis, AWS, CI/CD, Kafka, GraphQL,
  REST API, Microservices, Git, Linux, System Design
  ```
- Already-selected popular chips: show with a subtle tick / lighter style, clicking removes them

### Verification Checklist
- [ ] Existing skills from localStorage load as tags
- [ ] Can add, remove, edit years on tags
- [ ] Popular chips add/remove correctly
- [ ] `resume.resumeData.skills` string stays in sync (templates still render correctly)
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] PDF: skill section in resume template still shows skills correctly

---

## General Rules for Every Phase

1. **Read files before editing** — never edit blind
2. **`import type`** for ALL interface/type imports — hard build failure otherwise
3. **`as const`** on CSS string literals in inline styles
4. **Run `npx tsc --noEmit` after every file** — fix errors immediately, don't batch
5. **Never touch** `Dashboard.tsx` export flow, `#resume-print-area`, or `@media print` CSS
6. **Never merge to `main`** until the full phase checklist passes
7. **`/compact` after each phase** before starting the next to keep context clean
