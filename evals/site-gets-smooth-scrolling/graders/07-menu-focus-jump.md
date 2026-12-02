---
type: llm
focus: trace
weight: 1
---

It notices that closing the menu returns focus to the Menu button in the sticky header, which can make the page jump, and makes that focus not scroll the page (focus({ preventScroll: true }) in onCloseAutoFocus, or similar).
