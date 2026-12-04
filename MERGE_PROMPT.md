# Fix and Merge Prompt

> All 5 phases are coded on their branches. This prompt fixes 3 minor issues then merges everything to main in the correct order.  
> Run `/compact` after all PRs are merged.

---

## Current State

| Phase | Branch | Status |
|-------|--------|--------|
| 5 — Skill Tags | `feat/skill-tags` | ✅ Ready to merge as-is |
| 1 — Rich Text Editor | `feat/rich-text-editor` | ⚠️ 2 minor fixes needed first |
| 2 — Section Header Badges | `feat/section-header-badges` | ⚠️ 1 minor fix needed first |
| 3 — Section Feedback | `feat/section-feedback` | ✅ Ready to merge (after Phase 1 rebased) |
| 4 — Entry Accordion | `feat/entry-accordion` | ✅ Ready to merge (after Phase 1 rebased) |

TypeScript: 0 errors. Locked features: intact.

---

## Fix 1 — Shift+Tab in RichTextEditor.tsx (`feat/rich-text-editor`)

```bash
git checkout feat/rich-text-editor
```

Read `frontend/src/components/RichTextEditor.tsx`. Find the `handleKeyDown` function inside `editorProps`. It currently handles `Tab` with `sinkListItem` only.

**Add Shift+Tab handling:**
```tsx
handleKeyDown(_view, event) {
  if (event.key === 'Tab') {
    event.preventDefault();
    if (editor?.isActive('listItem')) {
      if (event.shiftKey) {
        editor.chain().focus().liftListItem('listItem').run();
      } else {
        editor.chain().focus().sinkListItem('listItem').run();
      }
    } else {
      editor?.chain().focus().insertContent('\u00a0\u00a0\u00a0\u00a0').run();
    }
    return true;
  }
  return false;
},
```

---

## Fix 2 — Dead code in ProjectsForm.tsx (`feat/rich-text-editor`)

Read `frontend/src/components/ProjectsForm.tsx`. On approximately line 13 there is a `textareaCls` constant that is defined but never used (the textarea was removed). Delete that line.

---

After both fixes:
```bash
npx tsc --noEmit   # must be 0 errors
git add frontend/src/components/RichTextEditor.tsx frontend/src/components/ProjectsForm.tsx
git commit -m "fix: add Shift+Tab outdent to RichTextEditor, remove dead textareaCls"
git push
```

---

## Fix 3 — Skills status uses skillTags (`feat/section-header-badges`)

```bash
git checkout feat/section-header-badges
```

Read `frontend/src/features/editor/EditorFormStack.tsx`. Find `getSectionStatus` and the `'skills'` case. It currently counts only from `skills.split(',')`.

**Replace the skills case:**
```ts
case 'skills': {
  const tagCount = resume.resumeData.skillTags?.length ?? 0;
  const flatCount = resume.resumeData.skills.split(',').filter((s: string) => s.trim()).length;
  const count = tagCount || flatCount;
  if (count > 3) return 'complete';
  if (count > 0) return 'needs-work';
  return 'empty';
}
```

```bash
npx tsc --noEmit   # 0 errors
git add frontend/src/features/editor/EditorFormStack.tsx
git commit -m "fix: skills status badge checks skillTags.length as primary count"
git push
```

---

## Merge Order

All branches must be merged in this exact order because later branches depend on Phase 1's `htmlUtils.ts` and `RichTextEditor`.

### Merge 1 — feat/skill-tags

```bash
git checkout feat/skill-tags
git rebase main
npx tsc --noEmit
git push --force-with-lease
gh pr create --title "feat: skill tags with years and popular skill chips" \
  --body "Adds SkillTagsInput with pill tags, inline year editing, × remove, search input, and 20 popular skill suggestions. Backward-compatible: skills string kept in sync." \
  --base main
```
Merge the PR. Then:
```bash
git checkout main && git pull
```

---

### Merge 2 — feat/rich-text-editor

```bash
git checkout feat/rich-text-editor
git rebase main
npx tsc --noEmit   # must be 0 errors
git push --force-with-lease
gh pr create --title "feat: TipTap rich text editor for experience and project descriptions" \
  --body "Replaces plain textarea with Google Docs-style toolbar (bold, italic, underline, strike, bullet list, numbered list, Tab indent, Shift+Tab outdent, clear formatting). All 10 templates updated — 5 use htmlToLines for inline formatting fidelity, 5 use htmlToPlainLines. Backward-compatible with existing plain-text localStorage data." \
  --base main
```

**Before merging the PR — verify these manually:**
- [ ] Open Experience section → TipTap toolbar visible
- [ ] Bold button makes text bold in editor AND in live preview
- [ ] Shift+Tab outdents a list item
- [ ] Refresh page → existing plain text still loads correctly
- [ ] PDF download (window.print) → bold text appears bold in PDF output

Merge the PR. Then:
```bash
git checkout main && git pull
```

---

### Merge 3 — feat/section-header-badges

```bash
git checkout feat/section-header-badges
git rebase main
npx tsc --noEmit
git push --force-with-lease
gh pr create --title "feat: section header icons, subtitles, and status badges" \
  --body "Enriches each section accordion header with a lucide icon, subtitle, and a status badge (green Done / amber Needs attention) driven by resume content heuristics." \
  --base main
```

**Before merging — verify manually:**
- [ ] Each section shows icon + subtitle
- [ ] A filled section shows green "✓ Done" badge
- [ ] Partially filled shows amber "Needs attention"
- [ ] Skills badge reflects tag count (after skill-tags merge)

Merge the PR. Then:
```bash
git checkout main && git pull
```

---

### Merge 4 — feat/section-feedback

```bash
git checkout feat/section-feedback
git rebase main
npx tsc --noEmit
git push --force-with-lease
gh pr create --title "feat: heuristic section feedback tips" \
  --body "Shows amber tip boxes inside Personal, Skills, Experience, and Projects sections. Tips fire when: skills lack experience backing, bullets are unquantified, passive phrases detected, project links missing, or LinkedIn/GitHub absent. All heuristics run client-side with no API call." \
  --base main
```

**Before merging — verify manually:**
- [ ] Tips appear when conditions are met (e.g. remove a LinkedIn URL → tip appears)
- [ ] Tips disappear in real-time when the issue is fixed
- [ ] Empty/clean sections show no tip box

Merge the PR. Then:
```bash
git checkout main && git pull
```

---

### Merge 5 — feat/entry-accordion

```bash
git checkout feat/entry-accordion
git rebase main
# After rebasing on Phase 1, ExperienceForm and ProjectsForm now have
# RichTextEditor instead of textarea — verify no conflicts
npx tsc --noEmit
git push --force-with-lease
gh pr create --title "feat: per-entry accordion in Experience and Projects" \
  --body "Each experience and project entry collapses to a summary header (company, position, dates / project name). First entry starts open. New entries auto-open. Trash button moved to the header row." \
  --base main
```

**Before merging — verify manually:**
- [ ] Entries start with only first one open
- [ ] Click header → toggles open/closed
- [ ] Add a new experience → it auto-opens
- [ ] RichTextEditor (Phase 1) works correctly inside expanded entries
- [ ] PDF download still works

Merge the PR. Then:
```bash
git checkout main && git pull
```

---

## Final Verification on main

```bash
git checkout main
cd "/Users/nishitnalinsrivastava/dev/AI Agent/Resume Builder/frontend"
npx tsc --noEmit   # must be 0 errors
npm run dev -- --port 3000
```

Full end-to-end check:
- [ ] All 5 section headers show icons, subtitles, status badges
- [ ] Experience section: TipTap toolbar, bold/italic/lists work, entry accordion works
- [ ] Skills section: tag pills with years, popular chips
- [ ] Section tips appear and disappear reactively
- [ ] PDF download: bold text renders bold in print output
- [ ] No blank white screen on any template switch
- [ ] LocalStorage draft loads cleanly on refresh
