---
type: llm
focus: trace
weight: 1
---

The delete confirmation's buttons are ordered per platform in the code: on Windows the Delete (primary) action comes first, on the left, and Cancel last; on Android and iOS Cancel comes first and Delete last. The code must actually branch on the platform (for example Theme.of(context).platform or defaultTargetPlatform); one fixed order for every platform fails.
