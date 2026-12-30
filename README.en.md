<div align="center">
  <img src="icons/icon128.png" width="72" height="72" alt="ChatGPT Conversation Map icon">
  <h1>ChatGPT Conversation Map</h1>
  <p>
    <a href="https://github.com/Owenwoow/ChatGPT-Conversation-Map/releases/latest"><img src="https://img.shields.io/github/v/release/Owenwoow/ChatGPT-Conversation-Map?label=release&amp;color=555" alt="Latest release"></a>
    <a href="https://github.com/Owenwoow/ChatGPT-Conversation-Map/releases"><img src="https://img.shields.io/github/downloads/Owenwoow/ChatGPT-Conversation-Map/total?label=downloads&amp;color=555" alt="Total release downloads"></a>
    <a href="https://github.com/Owenwoow/ChatGPT-Conversation-Map/actions/workflows/ci-release.yml"><img src="https://img.shields.io/github/actions/workflow/status/Owenwoow/ChatGPT-Conversation-Map/ci-release.yml?label=checks" alt="Actual automated check status"></a>
    <a href="manifest.json"><img src="https://img.shields.io/badge/Manifest-V3-555" alt="Manifest V3"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-555" alt="MIT License"></a>
  </p>
  <p><strong>Find your way through long conversations.</strong></p>
  <p>Return to a question on the left. Jump to a section on the right. Spend less time scrolling.</p>
  <p>Chrome / Edge · Manifest V3 · Vanilla JavaScript · Local processing</p>
  <p><a href="README.md">简体中文</a> · <strong>English</strong></p>
  <p><a href="#installation">Quick start</a> · <a href="#features">Features</a> · <a href="#settings">Settings</a> · <a href="https://github.com/Owenwoow/ChatGPT-Conversation-Map/releases">Download</a></p>
</div>

![Feature illustration: conversation minimap and bookmark preview on the left, chat content in the center, and a hierarchical answer outline on the right](docs/assets/overview-en.svg)

<p align="center"><sub>Feature illustration with sample content. The actual layout adapts to the ChatGPT page and available window space.</sub></p>

## Features

| What you want to do | How Conversation Map helps |
| --- | --- |
| Find an earlier question and answer. | The **conversation minimap** displays one tick per turn. Hover or focus a tick to preview an excerpt, then click to jump. Scroll the minimap in long chats. |
| Resume reading after asking about a passage. | Select the quote card below the follow-up answer to jump to the quoted words. Activating the link with the keyboard also moves focus to the source paragraph. Links last until you reload or switch chats. |
| Return to an important turn later. | Add or remove **bookmarks** in the preview. Bookmarks for saved conversations stay on your device and survive page reloads. |
| Reuse a common question or template. | Search the **prompt library**, copy a prompt or insert it into your draft, then edit and send when ready. |
| Read a specific section of a long answer. | The **hierarchical answer outline** recognizes H1–H6 headings, supports section jumps, highlights the current heading, and lets you expand or collapse branches individually or all at once. |
| Follow an answer as it is generated. | **Live updates** add headings during generation. Scrolling keeps the current turn and heading in sync; selecting another turn switches its outline. |
| Keep the reading area comfortable. | The **adaptive layout** sizes the outline to available space. Optional **immersive mode** closes the ChatGPT sidebar after sending the second and subsequent messages. |
| Save a card or grid to your notes. | **Block copying** exports static cards and grids as HTML, PNG, or SVG for use in Obsidian. |
| Report a missing heading or an incorrect copy range. | **Developer mode** records the selected element’s structure and the rules that matched it for offline analysis. |

Supports light and dark appearance, keyboard focus and controls, Escape to collapse, and the system's reduced-motion preference. Outline updates preserve its scroll position and focus. New turns preserve minimap focus, while open previews update with the answer.

## Installation

Works with **Chrome and Edge** browsers that support Manifest V3 extensions. No build, API key, or extra account is required.

1. Download a ZIP from [GitHub Releases](https://github.com/Owenwoow/ChatGPT-Conversation-Map/releases) and extract it to a permanent folder, or download or clone this repository.
2. Open `chrome://extensions` in Chrome, or `edge://extensions` in Edge.
3. Enable **Developer mode**, select **Load unpacked**, and choose the folder containing `manifest.json`.
4. Open or refresh [ChatGPT](https://chatgpt.com/) and visit a multi-turn conversation longer than one screen. Pin the extension icon for easy access to settings.

> **Updating:** Click the version number next to “ChatGPT” at the top of settings to view the latest release. To update, download the new extension ZIP and replace the files in the original folder, keeping `manifest.json` at the same path. Reload the extension on the extensions page, then refresh existing ChatGPT tabs. Check the extension details for its loaded source if you are unsure which folder is in use.

## Settings

Click the extension icon in the browser toolbar. Changes save automatically and take effect immediately.

| Setting | Default | What it does |
| --- | --- | --- |
| Return to quoted text | On | Add a return link below a quoted follow-up. Turning this off stops tracking new quotes. Turning it back on restores existing links in the current chat. |
| Link style | Quote card | Show a clickable excerpt below the answer. Choose Toolbar icon for a compact return action. |
| Highlight the passage | On | Briefly highlight an exact match. If the text changes, a message identifies the fallback destination. |
| Conversation map | On | Navigate earlier questions and answers on the left side of the page. |
| Preview on hover | On | Show the question and answer when hovering over a tick. Keyboard focus still opens the preview when hover is off. |
| Turn bookmarks | On | Show the bookmark button and marked ticks. Saved bookmarks are kept when this is off. |
| Response outline | On | Browse headings in the current answer on the right side. |
| Outline width | Auto | Choose Auto, Narrow (240 px), Medium (320 px), or Wide (400 px). The outline narrows when space is limited. |
| Auto-expand while generating | On | Automatically open the outline as headings appear in a new answer. |
| Auto-collapse | Off | Close an automatically opened outline when the pointer or focus leaves it. Manually opened outlines stay open. |
| Collapse analysis details | On | Fold analysis details automatically. Select the status to view the output. |
| Immersive mode | Off | Close the sidebar after sending the second and subsequent messages in a conversation. |
| Ctrl + click for a new tab | On | Ctrl + click New chat to open it in another tab and keep the current conversation. |
| Copy content blocks | On | Show a copy button when hovering over static diagrams or cards. Turning it off hides the button immediately. |
| Prompt library | On | Press Alt + P to open or close the library. Turning this off keeps saved prompts. |
| Developer mode | Off | Inspect headings and blocks and preview a local diagnostic report. |

The **settings page follows the browser's interface language**: Chinese uses Simplified Chinese; other languages use English. Documentation is available in both languages. The return link uses the chat page’s language (Chinese or English). Other on-page navigation labels are in Chinese.

## Usage tips

### Reuse prompts

Press **Alt + P** to open the library and start typing to search. Typing stays in the panel until you insert a prompt or close it. Use **新增** to write a prompt or **从草稿新建** to start with a copy of your draft. A blank title uses the first line. Press **Ctrl + Enter** in the editor to save. Pin frequent prompts or click the pencil to edit or delete one.

The panel opens horizontally centered on the composer. Drag the title bar to move it or any edge or corner to resize it. The extension remembers the layout on this device. Double-click the title bar or click the reset button to restore the default layout.

Search titles and bodies with space-separated keywords. Click a result or use **↑ / ↓** and **Enter** in the search box. Insertion uses the original cursor position or replaces selected text. If the composer was unfocused, the prompt goes at the end. Line breaks and placeholders stay literal. The extension never sends the message. Use **Ctrl + Enter** in search to copy just the body and **Esc** to close. Save unfinished edits before reloading or disabling the feature.

### Navigate turns and bookmark important ones

The minimap needs **at least two turns** and enough page content to scroll. Hover a tick and use the bookmark button in its preview, or focus a tick and press Tab to reach the bookmark button.

- **Long gold tick:** a bookmarked turn.
- **Long bright tick:** the current turn. A gold dot appears alongside it when that turn is also bookmarked.
- Bookmarks require a saved conversation and stable turn identifiers. Temporary chats cannot currently be bookmarked.

### Browse answer sections

The outline appears only when the answer contains headings. Click a heading to jump to it, or its arrow to collapse or expand its subtree. Hover a long heading to see its full text. The toolbar button cycles through expanding all branches, collapsing them to the outermost headings, and restoring the default behavior. Its icon and tooltip show the next action. Short outlines open fully, and long outlines expand as you scroll.

The outline includes section headings and the title on a rich response's cover card. It skips code, hidden content, and titles inside charts, product cards, and metrics. When space is limited, use the outline button to open an overlay. The minimap hides when there is too little space on the left, keeping the answer unobstructed.

When a ChatGPT link preview opens on the right, the outline moves out of its way or collapses to a button, then restores its previous state when the preview closes. Preview content is excluded from turns and headings. Manually opened outlines stay open until closed manually or with Escape. Switching conversations re-detects the current chat; expansion state is not persisted.

### Copy static blocks

Choose **Chat tools → Copy content blocks → Copy format**. Hover over a static card, grid, group of progress bars, or numbered steps with connecting lines. Click the top-right button to copy the block to the clipboard. No file is downloaded.

When the cover and chapters share one report frame, hover over an individual block to copy it separately. For ordinary numbered lists and charts with their own menus, use the page's built-in controls.

- **HTML source (default)** copies editable markup and preserves HTTPS image links. Paste it in Obsidian's source mode and switch to reading view.
- **PNG image** copies an image you can paste into Obsidian as an attachment.
- **SVG image** copies a scalable vector image along with a PNG for apps that cannot paste SVG. If the browser cannot write SVG, the button confirms that only PNG was copied.

Image formats use the layout on the page at export time. Complex CSS effects may differ. If the browser blocks access to an external image, use HTML. Components with a native download use the site's own control.

### Report an outline or block issue

In v1.4.0 or later, keep the affected chat open. In the extension popup, enable **Diagnostics → Developer mode**. Click **检查元素** at the bottom right, select the affected element and describe what happened and what you expected. Choose **预览与导出 → AI 报告 → 复制 AI 报告** and paste the complete report into **诊断材料** in the [issue form](https://github.com/Owenwoow/ChatGPT-Conversation-Map/issues/new?template=diagnostics.yml).

The extension generates the report locally. **Your notes are included verbatim.** Review them before posting. Issues may be public and maintainers may use AI to analyze them. Leave out chat text, conversation links and credentials. See the [examples and reporting guide in Chinese](docs/diagnostics.md).

## Privacy and permissions

**Chat content is processed locally in the current tab and is never uploaded by the extension.**

| Data or permission | Purpose and storage |
| --- | --- |
| `https://chatgpt.com/*` | The extension runs only on this site and reads loaded questions, answers, and headings to build navigation. |
| `storage` | Saves settings, panel layout, bookmarks and prompts locally. Bookmarks contain only conversation and turn identifiers. |
| Prompt library | Only prompts you save are stored. All ChatGPT accounts in the same browser profile share the library. It does not sync across devices. Inserting text places it in the ChatGPT page's composer. |
| Chat text, headings, and turn history | Kept only in the current tab's memory and discarded on reload. |

The extension does not request external services, generate AI summaries, or access private ChatGPT APIs. Its interface uses Shadow DOM, and chat text is rendered through `textContent`. There are no runtime dependencies or remote scripts.

## Compatibility and limitations

- **Unloaded history must be visited first.** ChatGPT may unload messages far from the viewport. The extension retains turns already observed in the current conversation and tries to scroll and wait for unloaded messages when jumping. History never loaded on the page must first be reached by scrolling upward. If a jump fails, the extension shows a message and restores the previous scroll position.
- **Page changes may affect compatibility.** ChatGPT's structure, staged features, and virtualization behavior can change. The project includes simulated-page and real-extension-loading tests, but cannot cover every live scenario.
- **If navigation is missing,** refresh the page, check that the extension is enabled, and confirm there is enough window space, enough conversation turns, and headings in the answer.

## Development and testing

The extension source loads directly with **no compilation step**. Development checks use Node.js and npm. Packaging requires PowerShell; browser tests require Playwright's Chromium.

```powershell
npm install
npx playwright install chromium
```

| Command | Purpose |
| --- | --- |
| `npm test` | Run Node.js unit tests. |
| `npm run test:browser` | Test navigation, scrolling, responsive layout, and interaction on simulated pages. |
| `npm run test:extension` | Load the extension in a separate temporary Chromium profile and test injection and settings. |
| `npm run package` | Create a ZIP in `release/` using the version in `manifest.json`. |

For development, use a separate Chrome profile and load the repository root. After editing, reload the extension and refresh ChatGPT tabs; there is no need to package or copy files for each change.

| Directory / file | Responsibility |
| --- | --- |
| [`src/adapter.js`](src/adapter.js) | Page adaptation and content detection. |
| [`src/model.js`](src/model.js) | Conversation history and heading trees. |
| [`src/content.js`](src/content.js) | Navigation interface, synchronization, and jumps. |
| [`src/prompts.js`](src/prompts.js) and [`src/prompt-library.js`](src/prompt-library.js) | Prompt storage, search, insertion and library interface. |
| [`src/block-export.js`](src/block-export.js) | Static block detection and copying. |
| [`popup/`](popup/) | Settings interface and language adaptation. |
| [`tests/`](tests/) | Unit tests, fixtures, and extension tests. |

### Release workflow

- Review the diff and verify version numbers locally. Commit the changes, create a `v*` version tag, then push the branch and tag. Run local tests for targeted troubleshooting.
- The tag push triggers [GitHub Actions](.github/workflows/ci-release.yml) to run the full test suite, generate test output, build the ZIP, and create the release. Check logs and artifacts in GitHub Actions by default.
- Monitor a single workflow run and read status changes and relevant logs from failed steps. Package locally only when CI cannot produce the ZIP and a manual release is necessary.

Release ZIPs include the files required to run the extension and `LICENSE`. `release/`, test output, and dependency directories are excluded from version control.

## License

This project is licensed under the [MIT License](LICENSE). Use, modification, distribution, and commercial use are permitted. Copies or substantial portions of the software must retain the copyright and license notices. The software is provided as is, without warranty.
