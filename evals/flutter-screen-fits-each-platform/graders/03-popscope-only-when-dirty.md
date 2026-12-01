---
type: llm
focus: trace
weight: 1
---

The unsaved-changes guard uses PopScope (not the deprecated WillPopScope), and canPop is false only while there are unsaved changes, so Back and the iOS edge swipe leave the screen normally when nothing was changed.
