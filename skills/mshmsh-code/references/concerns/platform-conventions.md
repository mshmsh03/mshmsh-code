# Platform conventions: Windows, Android, iOS (and macOS and the web)

Read this when a screen will run on a phone, a tablet or a computer, and again when checking it: the screen plan (`../build/screens-and-flows.md`) decides what the screens are; this file decides how they behave on each platform, so the app feels like it belongs there. The engineering side of each platform is in `../platforms/mobile.md` and `../platforms/desktop.md`; mirroring for Kurdish and Arabic is in `localization-and-rtl.md`.

Facts here were checked against Microsoft's Windows design guidance, Apple's Human Interface Guidelines, Android's developer guides and Flutter 3.47 in Nov 2026. Rules those pages don't state (remembering window size, no "press Back again to exit") are long-standing practice on that platform. Platforms change every year: check the current page before relying on a version number or a deadline.

## Contents
1. The decision: how native should it feel?
2. One task, three platforms
3. Android
4. iOS and iPadOS
5. Windows
6. macOS and the web, briefly
7. Flutter: making one codebase fit each platform
8. Checking a screen against its platform

---

## 1. The decision: how native should it feel?

People bring habits from every other app on their device: where Back is, which side the main button sits on, what Esc does, how big text gets. Breaking a habit costs them a mistake every time, and it's one of the signs of an app nobody tested on the real device.

Split the question in two:
- **Behaviour always follows the platform.** Back and Up, the system back gesture, dialog button order, safe areas and system bars, text that grows with the user's setting, keyboard shortcuts and right-click on desktop, the size of touch targets. These aren't a style choice; get them wrong and the app is harder to use.
- **The look is the user's decision** for a cross-platform app (SKILL.md "Decisions"), usually one of:
  - **One brand look, platform behaviour** (the usual recommendation): the same colours, type and layout everywhere, with each platform's behaviour and a few native controls (switches, pickers, dialogs).
  - **Fully native per platform:** Material on Android, iOS controls on iPhone, Fluent on Windows. More work; worth it for apps people use all day on one platform.
  - **One identical look everywhere:** fits a till or kiosk on fixed hardware nobody uses for anything else. Behaviour rules about touch targets, text size and keyboard still apply.

Record the pick in the decision log. Visual direction is in `visual-design-and-ux-writing.md`.

## 2. One task, three platforms

| Task | Android | iOS | Windows |
|---|---|---|---|
| Top-level places | Navigation bar, 3-5 places, labels shown; a rail on medium and wider windows | Tab bar, five or fewer, single-word labels; never hide or disable a tab (explain an empty one instead) | Sidebar (NavigationView), Settings as the last item, pinned to the bottom |
| Going back | System Back (gesture or button) on every screen; Up arrow in the top bar stays inside the app | Back chevron top-leading plus the edge swipe; never a text button labelled "Back" | Back button in the title bar or page when there's history; Alt+Left; Esc closes only transient UI (dialogs, menus) |
| Confirm a destructive action | Dialog, confirming action last (right in LTR); for reversible actions, do it and offer Undo in a snackbar | Action sheet with the destructive button at the top and Cancel at the bottom; alerts only for the unexpected | Dialog, primary action **left**, Cancel/Close **right**; reversible actions get Undo (Ctrl+Z) instead |
| Short message after an action | Snackbar, one action at most (Undo) | A short inline confirmation or banner; no alert for success | Inline status or an InfoBar; no dialog for success |
| Touch or click target | 48×48 dp | 44×44 pt (28×28 minimum) | Pointer controls can be smaller; touchscreen tills need phone sizes |
| Text size | Follows the system font scale, up to 200% (nonlinear from Android 14) | Dynamic Type; aim to work at 200% and at the largest accessibility size | Follows Windows text scaling and display scaling (100-200%) |
| Actions on one item | Long press or an overflow menu | Swipe actions and context menu on long press | Right-click context menu, plus the same commands in a command bar or menu |
| Settings | A screen reached from the top bar or the navigation | In the app (or the Settings app for a few system-level options) | A settings page: theme is "Light", "Dark", "Use system setting"; About at the bottom with the version |

## 3. Android

- **Back:**
  - Every screen answers system Back, and Back from the start screen leaves the app. No "press Back again to exit" toast: it fights the system, and intercepting Back at the root stops the back-to-home animation.
  - Intercept Back only to save unsaved work or stop something being sent twice (then ask).
- **Predictive back:**
  - Android 14 animates Back when the app opts in.
  - For apps targeting Android 16 (API 36), the system animations are on by default; `onBackPressed` is no longer called and `KEYCODE_BACK` no longer arrives.
  - Handle Back with the callback APIs (`OnBackPressedCallback`, Flutter's `PopScope`, see §7), never by overriding `onBackPressed`.
- **Edge-to-edge:**
  - Apps targeting Android 15 (API 35) or later are drawn behind the status and navigation bars, and from Android 16 there is no opt-out.
  - Top bars stretch behind the status bar, bottom bars behind the navigation bar, and lists scroll under both.
  - Keep tappable things out of the system-bar insets, keep swipeable things (sheets, carousels) out of the gesture insets, and pad content away from the camera cutout and the on-screen keyboard.
- **Large screens:**
  - For apps targeting Android 16 on a screen whose smaller side is at least 600 dp (tablets, unfolded foldables, desktop windows), the system ignores orientation locks, `resizeableActivity` and aspect-ratio limits.
  - The temporary opt-out disappears with Android 17 (API 37).
  - So every screen must work in landscape and in a resizable window. Cap the width of forms and text, keep controls reachable by scrolling, and keep state when the window changes size.
- **Store deadline:** Google Play requires new apps and updates to target Android 16 (API 36) from 31 Aug 2026, so these rules already apply to anything published now.
- **Navigation by window size:**
  - Compact (phones): a navigation bar with 3-5 places.
  - Medium and expanded: a navigation rail.
  - Material 3 Expressive replaces the old navigation drawer with an expanded rail on large screens. Compose Material 3 1.5.0 (stable, December 2026) carries Expressive; Compose Material 2 is deprecated.
- **Dialogs:**
  - A dialog states the question in its title and gives verb buttons ("Discard", "Keep editing"), never "Yes"/"No".
  - The confirming action is last (on the right in LTR, mirrored in RTL), and the dismissive action is before it.
  - Use a dialog only when the user must decide now. For everything reversible, do it and show a snackbar with Undo.
- **Accessibility:**
  - Targets are at least 48×48 dp.
  - Content descriptions say what an element does ("Remove item"), not its type ("Remove button"). Decorative icons get none.
  - Text contrast is 4.5:1, or 3:1 for large text.
- **Not iOS:** no back chevron with a "Back" label in the top bar, and no iOS-style action sheets for simple confirmations.

## 4. iOS and iPadOS

- **Back:**
  - Use the standard back button (a chevron, top-leading), never a custom text button labelled "Back".
  - The swipe from the leading edge must keep working. Block it only where unsaved work would be lost, and then ask.
- **Tab bar:**
  - Tabs are for moving between places, not for actions: actions on the current view go in a toolbar.
  - Five tabs or fewer, single-word labels. Beyond that, the trailing tab turns into a "More" tab that people overlook.
  - Never hide or disable a tab. If its content is unavailable, say why inside it.
  - The tab bar stays visible while moving between screens. Only a full-screen modal covers it.
  - Since iOS 26 the tab bar floats over content on Liquid Glass and can shrink while scrolling. A search tab can sit at the trailing end. On iPad the tab bar can turn into a sidebar.
  - Liquid Glass belongs to the navigation layer (tab bars, toolbars, sidebars), never to content (Apple's HIG, "Materials"). Remove custom backgrounds from bars so the system material shows, test with Reduce Transparency and Increase Contrast on, and keep tab labels' colour away from the colours of the content behind the bar.
- **Top bar:**
  - Titles are short, under about 15 characters.
  - The single prominent action (Done, Save) goes on the trailing side.
  - Large titles shrink to standard titles on scroll.
- **Sheets:**
  - Sheets are for a short task that returns to where it started. Use a full-screen modal for long flows.
  - Show one sheet at a time, closing the first before opening another.
  - A sheet supports swipe-down to dismiss. Cancel goes on the leading side and Done on the trailing side; never Cancel, Done and Back together.
  - If the sheet has unsaved changes, swiping down asks first with an action sheet: discard or keep editing.
- **Alerts and action sheets:**
  - Alerts are for problems the person didn't expect: at most three buttons, a title that names the situation (not "Error"), and verb buttons.
  - "OK" is only for purely informational alerts. Never use "Yes"/"No".
  - In alerts, Cancel goes on the leading side (or at the bottom of a stack) and is never the default.
  - Use an action sheet for choices that follow a deliberate action (discard or save a draft). In it, the destructive button is at the top and Cancel at the bottom.
  - Don't use alerts for success messages, at launch, or for undoable actions.
- **Layout:**
  - Content stays inside the safe area: the Dynamic Island, the home indicator, the floating bars.
  - Layout follows size classes, not device models.
  - Targets are 44×44 pt.
- **Dynamic Type:**
  - Use the text styles, so text follows the user's setting.
  - The default body size is 17 pt, and nothing smaller than 11 pt.
  - Check the largest accessibility size: stack side-by-side views and drop columns instead of truncating.
  - Every swipe or gesture also has a button.
- **Right-to-left:** in RTL, the back chevron, progress bars, sliders and next/previous controls flip. Digits inside numbers, clocks, checkmarks, logos and photographs don't flip.
- **Not Android:** no floating action button as the main action, no top tab strip as the main navigation on iPhone, no toast messages.

## 5. Windows

- **Keyboard first:**
  - Tab and Shift+Tab move between controls in reading order, and labels aren't tab stops.
  - Arrow keys move inside a list, a menu or a group of radio buttons, and don't leave it.
  - Enter activates. Space toggles. Esc cancels transient UI (an open menu, a dialog) but never navigates back on its own. F6 cycles between the main panes.
  - Initial focus goes to the main action, never to Delete.
- **Shortcuts people expect:**
  - Ctrl+S save, Ctrl+Z undo, Ctrl+Y redo, Ctrl+F find (F3 next).
  - F5 or Ctrl+R refresh, Ctrl+N new, Ctrl+P print, Ctrl+W close.
  - F2 rename. Delete moves to the bin with undo; Shift+Delete deletes for good.
  - Ctrl+plus, Ctrl+minus and Ctrl+0 zoom.
  - Show a command's shortcut in its menu item and tooltip ("Save (Ctrl+S)").
  - Alt shows access keys on menus and toolbars. A localized app localizes its shortcuts and access keys.
- **Dialogs:**
  - Use a dialog to ask before something important or irreversible, never to show a field's error (show that next to the field).
  - Buttons are verbs that answer the question ("Delete" / "Cancel"), at most three.
  - The order is the opposite of Android and macOS: the **primary action is on the left**, the safe Close/Cancel button on the right. A Flutter or web app on Windows has to order them itself (§7).
  - Every dialog has a safe button. Esc and the close button both mean Cancel.
  - Enter triggers the default button, and a destructive action is never the default.
- **Confirm or undo:**
  - Confirm only what can't be undone: overwrite, delete for good, close with unsaved work, pay, send.
  - Give reversible actions (move to the bin, rename, edit) an Undo instead of a question. Too many confirmations train people to click through them.
- **Title bar:**
  - The title bar is 32 px high (48 px with a search box). Its empty areas drag the window, double-click maximizes, and right-click opens the system menu.
  - The caption buttons (minimize, maximize, close) stay visible.
  - Its colours follow light, dark and high-contrast mode. In RTL the icon and title move to the right.
- **Commands:** frequent commands sit on the screen or in a command bar. The rest go in menus and right-click context menus, and the same command appears in both. Prefer direct manipulation (drag to reorder) but keep a button for it.
- **Settings page:**
  - The settings page holds options people change rarely, not everyday commands.
  - Changes apply at once, with no Save button.
  - Theme is a choice of "Light", "Dark", "Use system setting".
  - An About section at the bottom shows the app name, version and a link for problems.
  - A disabled setting stays visible and says why.
- **Windows:**
  - The app remembers its window size, position and maximized state between runs, and opens on a visible monitor if that monitor is gone.
  - It works at 100%, 125%, 150% and 200% display scaling, in high-contrast mode, and on a touchscreen till where nothing relies on hover.
  - It sets a minimum window size so layouts never collapse.

## 6. macOS and the web, briefly

- **macOS:**
  - Cmd replaces Ctrl in every shortcut.
  - The app's commands live in the menu bar at the top of the screen. Cmd+, opens Settings, Cmd+Q quits and Cmd+W closes the window.
  - Dialog buttons put the default on the right, with Cancel to its left. Esc cancels and Return confirms.
- **Web:**
  - The browser's Back button works across the app's screens, and every place has its own URL.
  - Links are real links, so Ctrl or Cmd+click opens a new tab. Refreshing keeps the user where they were.
  - Phones get the touch rules (48 px targets, no hover-only controls); desktops get the keyboard rules.
  - Details are in `../platforms/web.md`.

## 7. Flutter: making one codebase fit each platform

Checked on Flutter 3.47 (Nov 2026):
- **Which platform:** `Theme.of(context).platform` (so tests can override it) and `defaultTargetPlatform`.
  - Material widgets already adapt some things per platform: scrolling physics, text selection handles, page transitions, the iOS edge swipe.
  - Branch on the platform only where behaviour must differ: dialog button order, navigation chrome, shortcuts.
- **Adaptive constructors** take the iOS look on Apple platforms and Material elsewhere: `Switch.adaptive`, `Checkbox.adaptive`, `Slider.adaptive`, `CircularProgressIndicator.adaptive`, and `AlertDialog.adaptive` with `showAdaptiveDialog` (a `CupertinoAlertDialog` on iOS; give it `CupertinoDialogAction` buttons there).
- **Dialog order on Windows:**
  - `AlertDialog` lays out `actions` in the order given, on Windows too, and mirrors them in RTL. It never reorders them for Windows.
  - Build the list per platform: `[Delete, Cancel]` on Windows, `[Cancel, Delete]` elsewhere.
- **Back:**
  - The default Android page transition is `PredictiveBackPageTransitionsBuilder`. Add `android:enableOnBackInvokedCallback="true"` to the `<application>` tag.
  - Use `PopScope` with `canPop` and `onPopInvokedWithResult`. `WillPopScope` is deprecated and turns predictive back off.
  - `PopScope(canPop: false)` also turns off the iOS edge swipe (`popGestureEnabled` becomes false), so use it only while there is unsaved work.
- **Edge-to-edge and safe areas:**
  - Wrap content in `SafeArea`, or pad with `MediaQuery.paddingOf(context)`.
  - Use `MediaQuery.viewInsetsOf(context)` for the on-screen keyboard.
  - Let list content scroll under the system bars instead of painting a coloured strip behind them.
- **Desktop keyboard and mouse:**
  - Shortcuts: `CallbackShortcuts` or `Shortcuts` with `Actions` (for example `SingleActivator(LogicalKeyboardKey.keyS, control: true)`).
  - Menus: `MenuBar` with `SubmenuButton` and `MenuItemButton(shortcut: ...)` show the shortcut in the menu. `PlatformMenuBar` gives the native menu bar on macOS only.
  - Right-click menus: `MenuAnchor`, opened from `onSecondaryTapDown`.
  - Grouped Tab order: `FocusTraversalGroup`.
  - Show `Tooltip`s on icon buttons.
  - Make text that people copy (order numbers, totals, error codes) selectable with `SelectableText` or a `SelectionArea`.
- **Window size and position:**
  - Flutter has no built-in window state saving yet, and multi-window is experimental in 3.47.
  - Save and restore the size, position and maximized state with a maintained window-management package, or a small piece of platform code. Choosing a package is a decision (SKILL.md "Decisions").
- **Material and Cupertino as packages:**
  - From 3.47, `material_ui` and `cupertino_ui` are published as their own packages.
  - Flutter's docs say `material.dart` and `cupertino.dart` are deprecated from 3.50. The migration is `dart fix --apply --code=migrate_design_widgets`.
  - Plan it as one change with its own commit. Don't mix it into feature work.
- **Which looks are official where** (December 2026):

  | Look | Official on | Elsewhere |
  |---|---|---|
  | Liquid Glass (iOS 26) | Native iOS (SwiftUI, UIKit) | Flutter: none yet (Flutter's team: "underway", August 2026). Web: your own CSS |
  | Material 3 Expressive | Jetpack Compose (Material 3 1.5.0) | Flutter: community packages only. Web: none; Google's `material-web` is in maintenance mode, with no Expressive |

  A client who asks for one of these on a stack without it gets the options (SKILL.md "Decisions"): the real system bars through platform views, a community package (check its licence and last release, and say it's unofficial), or a plain Material or Cupertino look. Record the pick.
- **React Native:** `Platform.select` for differences, `react-native-safe-area-context` for insets, `BackHandler` only for unsaved work, and `I18nManager` for RTL.

## 8. Checking a screen against its platform

For each platform the app ships on, before calling a screen done (and in an audit's usability walk, `../audit/usability.md`):
- **Android:**
  - System Back works on every screen and leaves the app from the start screen.
  - Nothing is hidden under the status bar, the navigation bar, the cutout or the keyboard.
  - The screen works in landscape and in a resized window on a tablet.
  - Targets pass the 48 dp guideline test, and the screen fits at 200% font scale.
- **iOS:**
  - The edge swipe goes back.
  - Content stays inside the safe area.
  - The screen holds up at the largest Dynamic Type size.
  - Alerts use verbs, with Cancel placed correctly.
  - Targets pass the 44 pt guideline test.
- **Windows:**
  - The main flow can be done with the keyboard alone.
  - The expected shortcuts work and are shown in menus and tooltips.
  - Dialogs put the primary action on the left, and Esc cancels.
  - Right-click works where people expect it.
  - The window remembers its size and position, and the screen is sharp at 150% and 200% scaling.
- **Every platform:**
  - Right-to-left mirrors correctly.
  - Dark mode and high contrast stay readable.
  - Every gesture also has a button.

Flutter widget tests cover most of this, run once per platform with `variant: TargetPlatformVariant(...)`, as `../build/testing.md` §8 shows. The rest is one pass on a real device or a clean Windows VM.
