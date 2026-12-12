# AI Conversation History (`prompts/`)

Per the Incubyte TDD Kata assessment AI Usage Policy:

> Put your AI chat history in a `prompts/` folder at the root of your repository, exactly as your tool exports or saves it (for example `.md`, `.json`, `.jsonl` or `.txt` files), or as public share links. Include every session you used on this assessment. Do not summarise, edit or convert it; summarised or edited history may lead to immediate rejection. You may redact credentials, personal information and local file paths.

## Current Archive Status

| Tool / Session | Scope | Status in `prompts/` | File / Link |
| --- | --- | --- | --- |
| **ChatGPT** | Assessment understanding, planning, and prompt preparation | **MISSING (External)** | Export `.json`/`.md` or add share link manually before submission |
| **ChatGPT Codex** | Phases 1–15 implementation, testing, and refactoring | **MISSING (External)** | Export session logs/markdown or add share links manually before submission |
| **Gemini in Antigravity** (`2dab61ff-48b9-4ede-ac12-13d87cc2631c`) | Phases 16–24 backend completion, full React frontend, integration/E2E/security/a11y testing, screenshots & docs | **Preserved (in-progress snapshot)** | [`antigravity-gemini-session.jsonl`](antigravity-gemini-session.jsonl) (1,361 native Antigravity JSONL records with `<USER_HOME>` path redaction) |

## Action Required Before Creating Final Submission Bundle

Because automated agents inside `D:\EventHub-fresh` cannot access external browser/desktop ChatGPT accounts, and because Antigravity writes the final Phase 24 completion step to its session log only after this turn ends:

1. **Refresh the completed Antigravity JSONL log** once Phase 24 finishes so it includes the final assistant response:
   ```powershell
   $src = 'C:\Users\sarve\.gemini\antigravity\brain\2dab61ff-48b9-4ede-ac12-13d87cc2631c\.system_generated\logs\transcript_full.jsonl'
   $dst = 'D:\EventHub-fresh\prompts\antigravity-gemini-session.jsonl'
   (Get-Content -Raw -Encoding UTF8 $src).Replace('C:\Users\sarve', '<USER_HOME>').Replace('C:/Users/sarve', '<USER_HOME>').Replace('C:\\Users\\sarve', '<USER_HOME>') | Set-Content -NoNewline -Encoding UTF8 $dst
   ```
2. **Add all external ChatGPT conversations** (planning / prompt preparation): save the original ChatGPT exported `.json`/`.html`/`.md` files inside `prompts/` (e.g., `prompts/chatgpt-planning.json`) or add working public ChatGPT share links here.
3. **Add all ChatGPT Codex session transcripts** covering Phases 1–15: copy the raw Codex session logs/exports (for example `~/.codex/sessions/.../*.jsonl` or full original pasted copies with tool attribution if no exporter exists) into `prompts/`.
