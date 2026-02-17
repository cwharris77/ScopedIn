# Web Inline Tag Creation Design

## Problem

Mobile has inline tag creation via `TagChipPicker` with a "New" button, but web's `AddTaskModal` and `EditTaskContent` only show existing tags with a message "No tags yet. Create tags from the Tags page." There's no way to create tags inline on web.

## Solution

Add a **"+ New" button** at the end of the tag chips row in both `AddTaskModal` and `EditTaskContent`. Clicking it opens a **popover/dropdown** with:

- A text input for the tag name
- The 7 `PROJECT_COLORS` as clickable color swatches (default: gray `#6b7280`)
- A "Create" button

On create: insert the tag into Supabase, add it to the local `tags` state, auto-select it, and close the popover.

## Components

### New: `TagCreatePopover` (`web/components/TagCreatePopover.tsx`)

Shared component used by both AddTaskModal and EditTaskContent.

**Props:**
- `onTagCreated(tag: Tag)` — callback after successful creation

**Behavior:**
- Renders a "+ New" pill button matching unselected tag chip style
- On click, opens a popover positioned below the button
- Popover contains: name input (auto-focused), 7 color swatches, "Create" button
- Color swatches are small circles; selected one gets a ring indicator
- "Create" disabled if name is empty
- Clicking outside or pressing Escape closes the popover
- On submit: inserts tag via Supabase, calls `onTagCreated`, closes popover

### Modified: `AddTaskModal`

- Add `TagCreatePopover` after the tag chips
- `onTagCreated`: append new tag to `tags` state, add its ID to `selectedTagIds`

### Modified: `EditTaskContent`

- Same integration pattern as AddTaskModal

## UX Details

- The "+ New" button is a gray pill matching unselected tag chip styling
- Popover has `bg-background-secondary` with border and shadow
- Tag name input auto-focuses when popover opens
- Default color: gray (`#6b7280`)
- After creation, the new tag appears in the chip row already selected
