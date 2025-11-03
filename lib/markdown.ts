import { marked } from 'marked';
import hljs from 'highlight.js';
import DOMPurify from 'dompurify';

function escapeHtml(str: string) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

marked.use({
  renderer: {
    code(this: any, { text, lang }: { text: string; lang?: string | null }) {
      const language = (lang || '').trim();
      if (language && hljs.getLanguage(language)) {
        const highlighted = hljs.highlight(text, { language }).value;
        return `<pre><code class="hljs language-${language}">${highlighted}</code></pre>`;
      }
      return `<pre><code class="hljs">${escapeHtml(text)}</code></pre>`;
    }
  }
});

export function renderMarkdown(md: string): string {
  const raw = marked.parse(md || '', { async: false }) as string;
  return DOMPurify.sanitize(raw);
}
