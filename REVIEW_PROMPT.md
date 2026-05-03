# Implementation Review Prompt

> Paste into a fresh Claude Code terminal session to audit what has been done.  
> Run `/compact` after the review is complete.

---

You are a code reviewer auditing the UI enhancement implementation for the AI Resume Builder at `/Users/nishitnalinsrivastava/dev/AI Agent/Resume Builder/frontend/`.

**Known starting state (from prior review):**
- Phase 5 (Skill Tags) was already complete on `feat/skill-tags`
- Phases 1–4 were not started at the time of that review
- All 5 feature branches exist as local + remote branches
- TypeScript was at 0 errors; locked features were intact

Your job: check what has changed since then. For every item report:
- ✅ Done correctly
- ⚠️ Done but with issues (describe exactly)
- ❌ Not done
- 🔒 Locked feature — verify untouched

Do NOT make any changes. Read only.

---

## Step 0 — Git + Branch Status

```bash
cd "/Users/nishitnalinsrivastava/dev/AI Agent/Resume Builder"
git branch -a
git log --oneline main -8
git log --oneline feat/rich-text-editor -3 2>/dev/null || echo "branch not found"
git log --oneline feat/section-header-badges -3 2>/dev/null || echo "branch not found"
git log --oneline feat/section-feedback -3 2>/dev/null || echo "branch not found"
git log --oneline feat/entry-accordion -3 2>/dev/null || echo "branch not found"
git log --oneline feat/skill-tags -3 2>/dev/null || echo "branch not found"
```

Report:
- Which branches are merged into main (check with `git branch --merged main`)
- Which branches have new commits since the last review
- Whether `feat/skill-tags` has been PR'd and merged to main yet

---

## Phase 5 — Skill Tags (was COMPLETE — confirm still intact after rebases)

**5.1** Read `frontend/src/types/resumeTypes.ts`
- `SkillTag` interface: `name: string; years?: number`
- `skillTags?: SkillTag[]` on `ResumeData`
- `skills: string` still present

**5.2** Read `frontend/src/hooks/useResumeState.ts`
- `updateSkillTags(tags: SkillTag[]): void` exists and syncs `skills` string

**5.3** Read `frontend/src/components/SkillTagsInput.tsx`
- Pills with name + years, inline year edit, × remove, search input, 20 popular chips

**5.4** Verify `<SkillTagsInput>` wired in `EditorFormStack.tsx` (skills section)

---

## Phase 1 — Rich Text Editor (`feat/rich-text-editor`)

**1.1 Package installed?**
- Read `frontend/package.json`
- Check for `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-underline` in `dependencies`

**1.2 `htmlUtils.ts` correct?**
- Read `frontend/src/utils/htmlUtils.ts`
- `RichSegment`: `text, bold?, italic?, underline?, strike?`
- `RichLine`: `text: string, segments: RichSegment[]`
- `htmlToLines(html): RichLine[]` exported — handles plain text AND HTML
- `htmlToPlainLines(html): string[]` exported
- Plain text (no `<`): splits by `\n`, strips leading `•/-/*`
- HTML: uses `DOMParser`, walks `<li>` and `<p>` for lines
- `<strong>`→bold, `<em>`→italic, `<u>`→underline, `<s>`/`<del>`→strike
- Nested formatting (`<strong><em>`) → both flags on same segment
- Adjacent segments with identical formatting merged
- SSR guard: `DOMParser` used only when `typeof window !== 'undefined'`

**1.3 `RichTextEditor.tsx` correct?**
- Read `frontend/src/components/RichTextEditor.tsx`
- All interface imports use `import type`
- `seedContent()`: plain text → `<ul><li>` conversion, strips bullet chars
- `useEditor` extensions: `StarterKit` (heading/codeBlock/blockquote/horizontalRule all disabled) + `Underline`
- `onUpdate` → `onChange(editor.getHTML())`
- Tab handler: `sinkListItem` in list, `insertContent` spaces outside list; Shift+Tab → `liftListItem`
- Toolbar buttons present: B, I, U, S, •≡, 1≡, →, ←, ✕
- Active state: button background changes when `editor.isActive(...)` is true
- `class: 'tiptap-editor'` on editorProps attributes
- Container border matches existing input style (slate-200, rounded)

**1.4 `index.css` — TipTap CSS added?**
- Read `frontend/src/index.css`
- `.tiptap-editor` block exists with `ul`, `ol`, `li`, `p`, placeholder styles
- **CRITICAL**: `#resume-print-area` block UNTOUCHED
- **CRITICAL**: `@media print` block UNTOUCHED

**1.5 `ExperienceForm.tsx` updated?**
- Read `frontend/src/components/ExperienceForm.tsx`
- `<textarea>` for description: GONE
- `<RichTextEditor>` imported and rendering for description
- Metrics counter: uses `htmlToPlainLines(exp.description)` NOT `.split('\n')`
- Label: does NOT say "one bullet per line"

**1.6 `ProjectsForm.tsx` updated?**
- Read `frontend/src/components/ProjectsForm.tsx`
- Description `<textarea>` replaced with `<RichTextEditor>`

**1.7 BulletLines templates — 5 files**

Read each and verify `BulletLines` uses `htmlToLines` + renders segments:
- `frontend/src/templates/TemplateClassic.tsx`
- `frontend/src/templates/TemplateModern.tsx`
- `frontend/src/templates/TemplateProfessional.tsx`
- `frontend/src/templates/TemplateClean.tsx`
- `frontend/src/templates/TemplateTwoColumn.tsx` — check `ArrowBullets` too

Per file check:
- `import { htmlToLines }` present (not `import type`)
- No `.split('\n')` in BulletLines/ArrowBullets
- Segments rendered with `fontWeight`, `fontStyle`, `textDecoration` per flag
- Existing `fontSize`, `color`, `lineHeight` values preserved

**1.8 Split-based templates — 5 files**

Read each and verify `.split('\n')` replaced with `htmlToPlainLines`:
- `frontend/src/templates/TemplateMinimal.tsx`
- `frontend/src/templates/TemplateFinance.tsx`
- `frontend/src/templates/TemplateExecutive.tsx`
- `frontend/src/templates/TemplateTech.tsx`
- `frontend/src/templates/TemplateCreative.tsx`

**1.9 TypeScript**
```bash
cd "/Users/nishitnalinsrivastava/dev/AI Agent/Resume Builder/frontend"
npx tsc --noEmit 2>&1
```
Report exact error count and full error list if any.

**1.10 Locked features**
```bash
# window.print was moved to useExportState.ts during architecture refactor — check both locations
grep -rn "window.print" frontend/src/
grep -n "resume-print-area" frontend/src/index.css
grep -n "@media print" frontend/src/index.css
```
All three must return results. If any returns empty → flag as BROKEN.
Note: `window.print` lives in `frontend/src/features/export/useExportState.ts` — this is expected and correct.

---

## Phase 2 — Section Header Badges (`feat/section-header-badges`)

**2.1** Read `frontend/src/features/editor/EditorFormStack.tsx`

- `SectionHeader` function signature includes `icon?`, `subtitle?`, `status?` props
- Status badge: green pill ("✓ Done") for `complete`, amber pill ("Needs attention") for `needs-work`, nothing for `empty`
- `getSectionStatus(section, resume)` helper function exists
- Covers cases: personal, summary, skills, experience, projects, education
- Lucide icons imported (`User`, `FileText`, `Wrench`, `Briefcase`, `FolderOpen`, `GraduationCap`, `Award`, `Plus`)
- Each `<SectionHeader>` call passes `icon=`, `subtitle=`, `status=`
- Skills status uses `skillTags?.length` OR falls back to `skills` string count
- NO "Save and Compile" / "Save and Next" buttons anywhere in the file

---

## Phase 3 — Section Feedback (`feat/section-feedback`)

**3.1** Read `frontend/src/components/SectionFeedback.tsx`
- Props: `{ points: string[] }`
- Returns `null` when `points.length === 0`
- Amber styling: `#fffbeb` bg, `#fde68a` border, `3px solid #f59e0b` left accent
- "💡 Tips to strengthen this section" heading
- Bullet list of points

**3.2** Read `frontend/src/features/editor/EditorFormStack.tsx`
- `htmlToPlainLines` imported from `htmlUtils`
- `getSkillsFeedback(resume)` exists — checks skills not backed by experience text
- `getExperienceFeedback(resume)` exists — checks < 50% quantified bullets, passive phrases
- `getProjectsFeedback(resume)` exists — checks missing project links
- `getPersonalFeedback(resume)` exists — checks missing LinkedIn / GitHub
- `<SectionFeedback>` rendered as first child inside: personal, skills, experience, projects open sections
- No raw `.split('\n')` used inside feedback functions (must use `htmlToPlainLines`)

---

## Phase 4 — Entry Accordion (`feat/entry-accordion`)

**4.1** Read `frontend/src/components/ExperienceForm.tsx`
- `openEntries: Set<string>` state — initialized with first experience id open
- `toggle(id)` function that adds/removes from set
- Each entry: clickable header row (always visible) showing company + position + dates
- Form fields render only when `openEntries.has(exp.id)`
- Trash/remove button in the header, not inside the form body
- New entry (`handleAdd` or equivalent) auto-adds new id to `openEntries`
- `RichTextEditor` (Phase 1) still present and functional inside expanded entries

**4.2** Read `frontend/src/components/ProjectsForm.tsx`
- Same accordion pattern: `openEntries` state, collapsed header shows project name
- `RichTextEditor` still used for description inside expanded entries

---

## Final Summary Report

Produce this exact format:

```
## Git State
- feat/skill-tags merged to main: [YES / NO]
- Branches with new commits since last review: [list]

## Phase 5 — Skill Tags (was COMPLETE)
Status: [STILL COMPLETE / REGRESSED]
Issues: [list or "none"]

## Phase 1 — Rich Text Editor
Status: [COMPLETE / PARTIAL / NOT STARTED]
Issues:
- [list]

## Phase 2 — Section Header Badges
Status: [COMPLETE / PARTIAL / NOT STARTED]
Issues:
- [list]

## Phase 3 — Section Feedback
Status: [COMPLETE / PARTIAL / NOT STARTED]
Issues:
- [list]

## Phase 4 — Entry Accordion
Status: [COMPLETE / PARTIAL / NOT STARTED]
Issues:
- [list]

## TypeScript
Errors: [count]
Errors: [full list or "none"]

## Locked Features
- window.print in Dashboard.tsx: [INTACT / ⚠️ MISSING]
- #resume-print-area in index.css: [INTACT / ⚠️ MISSING]
- @media print in index.css: [INTACT / ⚠️ MISSING]

## Branches
- Merged to main: [list]
- Unmerged with work: [list]
- Unmerged with no commits: [list]

## Overall Verdict
[ALL PHASES COMPLETE / NEEDS FIXES / IN PROGRESS]
Phases complete and merged: [list or "none"]
Phases remaining: [list]
Recommended next step: [specific action — e.g. "fix TS errors in TemplateClassic.tsx before merging Phase 1"]
```
