"use client";
import { useEffect, useState, useMemo } from 'react';

interface Heading { id: string; text: string; level: number; }

function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'section';
}

export default function EnhancedMarkdown({ markdown }: { markdown: string }) {
  const [html, setHtml] = useState('');
  const [headings, setHeadings] = useState<Heading[]>([]);

  // approximate reading time (Chinese + English)
  const readingTime = useMemo(() => {
    // 统计中文字符（汉字）数量，正则 /[\u4e00-\u9fa5]/g 捕获汉字并计数。
    const cjkChars = (markdown.match(/[\u4e00-\u9fa5]/g) || []).length;
  
    const words = markdown
      // 将所有汉字替换成空格，剩下的英文、数字按词拆分（以空白分割），得到英文单词数。
      .replace(/[\u4e00-\u9fa5]/g, ' ') 
      .split(/\s+/)
      // 把每个汉字当作一个“词”来算，总词数 = 英文词数 + 汉字数。
      .filter(Boolean).length + cjkChars; 
    // 假设每分钟阅读 300 词，向上取整。Math.max(1, ...) 确保最少 1 分钟。
    return Math.max(1, Math.ceil(words / 300));
  }, [markdown]);

  useEffect(() => {
    let active = true;
    (async () => {
      const [{ marked }, DOMPurify, hljs] = await Promise.all([
        import('marked'),
        import('dompurify'),
        import('highlight.js')
      ]);

      marked.use({
        renderer: {
          heading({ text, depth }: { text: string; depth: number }) {
            const baseId = slugify(text);
            // ensure unique id
            let id = baseId;
            let i = 1;
            while (headings.find(h => h.id === id)) {
              id = baseId + '-' + i++;
            }
            if (active) {
              setHeadings(prev => [...prev, { id, text, level: depth }]);
            }
            return `<h${depth} id="${id}" class="group scroll-mt-24">${text}<a href="#${id}" class="opacity-0 group-hover:opacity-60 ml-2 text-xs align-middle text-brand-500">#</a></h${depth}>`;
          },
          code({ text, lang }: { text: string; lang?: string | null }) {
            const language = (lang || '').trim();
            if (language && hljs.default.getLanguage(language)) {
              const highlighted = hljs.default.highlight(text, { language }).value;
              return `<pre><code class="hljs language-${language}">${highlighted}</code></pre>`;
            }
            const escaped = text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
            return `<pre><code class="hljs">${escaped}</code></pre>`;
          }
        }
      });

      // reset headings before re-render
      setHeadings([]);
      const raw = marked.parse(markdown || '') as string;
      const safe = DOMPurify.default.sanitize(raw);
      if (active) setHtml(safe);
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markdown]);

  const [open, setOpen] = useState(false);
  const showToc = headings.length > 0;
  return (
    <div className="flex flex-row gap-8">
      {/* Left Sidebar */}
      {showToc && (
        <div className="hidden lg:block w-56 shrink-0">
          <div className="sticky top-24 space-y-4 text-xs">
            <div className="rounded-md border border-neutral-200 dark:border-neutral-700 bg-white/80 dark:bg-neutral-800/70 backdrop-blur p-3 shadow-sm">
              <div className="text-center mt-3 text-blue-500 dark:text-white-400 mb-4">阅读本文需约 {readingTime} 分钟</div>
              <p className="font-medium mb-2 text-neutral-700 dark:text-neutral-200">目录</p>
              <ul className="space-y-1">
                {headings.filter(h => h.level <= 3).map(h => (
                  <li key={h.id} className={`pl-${(h.level - 1) * 2}`}>
                    <a href={`#${h.id}`} className="block truncate text-neutral-600 hover:text-brand-600 dark:text-neutral-300 dark:hover:text-brand-400 transition-colors">{h.text}</a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
      {/* Mobile TOC toggle */}
      {showToc && (
        <button onClick={() => setOpen(o => !o)} className="lg:hidden mb-4 px-3 py-1 rounded border border-neutral-300 dark:border-neutral-600 text-xs bg-white/60 dark:bg-neutral-800/60 backdrop-blur">
          {open ? '收起目录' : '展开目录'}
        </button>
      )}
      <div className="prose prose-sm max-w-none flex-1" dangerouslySetInnerHTML={{ __html: html }} />
      {open && showToc && (
        <div className="lg:hidden w-full mt-4 text-xs">
          <div className="rounded-md border border-neutral-200 dark:border-neutral-700 bg-white/80 dark:bg-neutral-800/70 backdrop-blur p-3 shadow-sm">
            <p className="font-medium mb-2 text-neutral-700 dark:text-neutral-200">目录</p>
            <ul className="space-y-1">
              {headings.filter(h => h.level <= 3).map(h => (
                <li key={h.id} className={`pl-${(h.level - 1) * 2}`}>
                  <a href={`#${h.id}`} className="block truncate text-neutral-600 hover:text-brand-600 dark:text-neutral-300 dark:hover:text-brand-400 transition-colors" onClick={() => setOpen(false)}>{h.text}</a>
                </li>
              ))}
            </ul>
            <div className="mt-3 text-neutral-500 dark:text-neutral-400">≈ {readingTime} 分钟</div>
          </div>
        </div>
      )}
    </div>
  );
}
