import 'server-only';

import { createHighlighterCore, type HighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';

/**
 * Tô màu cú pháp khối `code` của bài viết — chạy trên server lúc render (ISR → nằm trong cache),
 * trình duyệt không tải JS nào. Shiki "core" + engine regex JavaScript (không cần WASM).
 *
 * Chỉ nạp ngôn ngữ thuộc danh sách đóng của backend (CODE_LANGUAGES), từng ngôn ngữ khi lần đầu cần.
 * Ngôn ngữ lạ hoặc `plaintext` → không tô màu (vẫn escape đầy đủ).
 * Hai theme (sáng/tối) xuất ra biến CSS `--shiki-light` / `--shiki-dark`; CSS chọn theo `data-theme`.
 */

type LangModule = Promise<unknown>;
const LANGS: Record<string, { id: string; load: () => LangModule }> = {
  bash: { id: 'bash', load: () => import('shiki/dist/langs/bash.mjs') },
  shell: { id: 'shellscript', load: () => import('shiki/dist/langs/shellscript.mjs') },
  javascript: { id: 'javascript', load: () => import('shiki/dist/langs/javascript.mjs') },
  typescript: { id: 'typescript', load: () => import('shiki/dist/langs/typescript.mjs') },
  jsx: { id: 'jsx', load: () => import('shiki/dist/langs/jsx.mjs') },
  tsx: { id: 'tsx', load: () => import('shiki/dist/langs/tsx.mjs') },
  json: { id: 'json', load: () => import('shiki/dist/langs/json.mjs') },
  yaml: { id: 'yaml', load: () => import('shiki/dist/langs/yaml.mjs') },
  toml: { id: 'toml', load: () => import('shiki/dist/langs/toml.mjs') },
  html: { id: 'html', load: () => import('shiki/dist/langs/html.mjs') },
  css: { id: 'css', load: () => import('shiki/dist/langs/css.mjs') },
  scss: { id: 'scss', load: () => import('shiki/dist/langs/scss.mjs') },
  python: { id: 'python', load: () => import('shiki/dist/langs/python.mjs') },
  go: { id: 'go', load: () => import('shiki/dist/langs/go.mjs') },
  rust: { id: 'rust', load: () => import('shiki/dist/langs/rust.mjs') },
  java: { id: 'java', load: () => import('shiki/dist/langs/java.mjs') },
  kotlin: { id: 'kotlin', load: () => import('shiki/dist/langs/kotlin.mjs') },
  csharp: { id: 'csharp', load: () => import('shiki/dist/langs/csharp.mjs') },
  cpp: { id: 'cpp', load: () => import('shiki/dist/langs/cpp.mjs') },
  c: { id: 'c', load: () => import('shiki/dist/langs/c.mjs') },
  php: { id: 'php', load: () => import('shiki/dist/langs/php.mjs') },
  ruby: { id: 'ruby', load: () => import('shiki/dist/langs/ruby.mjs') },
  swift: { id: 'swift', load: () => import('shiki/dist/langs/swift.mjs') },
  sql: { id: 'sql', load: () => import('shiki/dist/langs/sql.mjs') },
  dockerfile: { id: 'dockerfile', load: () => import('shiki/dist/langs/dockerfile.mjs') },
  nginx: { id: 'nginx', load: () => import('shiki/dist/langs/nginx.mjs') },
  ini: { id: 'ini', load: () => import('shiki/dist/langs/ini.mjs') },
  markdown: { id: 'markdown', load: () => import('shiki/dist/langs/markdown.mjs') },
  diff: { id: 'diff', load: () => import('shiki/dist/langs/diff.mjs') },
};

/** Tên hiển thị trên khối code (nhãn mono). */
export function languageLabel(language: string): string {
  return LANGS[language] ? language : 'text';
}

let highlighter: Promise<HighlighterCore> | undefined;

function getHighlighter(): Promise<HighlighterCore> {
  highlighter ??= createHighlighterCore({
    themes: [
      import('shiki/dist/themes/github-light.mjs'),
      import('shiki/dist/themes/github-dark.mjs'),
    ],
    langs: [],
    // forgiving: grammar có regex engine JS chưa hỗ trợ → bỏ qua phần đó thay vì throw.
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  });
  return highlighter;
}

/** Code (chữ thuần) → `<pre class="shiki">…</pre>`; Shiki escape toàn bộ nội dung. */
export async function highlightCode(code: string, language: string): Promise<string> {
  const hl = await getHighlighter();
  const lang = LANGS[language];
  if (lang && !hl.getLoadedLanguages().includes(lang.id)) {
    await hl.loadLanguage(lang.load() as Parameters<HighlighterCore['loadLanguage']>[0]);
  }
  return hl.codeToHtml(code, {
    lang: lang?.id ?? 'text',
    themes: { light: 'github-light', dark: 'github-dark' },
    defaultColor: false,
  });
}
