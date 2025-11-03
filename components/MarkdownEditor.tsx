"use client";
import { useEffect, useState } from 'react';
import { renderMarkdown } from '../lib/markdown';

interface Props { value: string; onChange: (v: string) => void; }

const codeLanguages = [
  'javascript', 'typescript', 'json', 'bash', 'shell', 'sql', 'html', 'css', 'go', 'java', 'python', 'rust', 'csharp', 'graphql', 'solidity', 'markdown'
];

export default function MarkdownEditor({ value, onChange }: Props) {
  const [preview, setPreview] = useState('');
  useEffect(() => { setPreview(renderMarkdown(value)); }, [value]);

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    onChange(e.target.value);
  }

  function buildCodeBlock(lang: string) {
    return `\n\n\
  \
  \
  \
  `;
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="flex flex-col space-y-2">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>Markdown 输入</span>
          <div className="flex items-center gap-2">
            <select
              className="text-xs border rounded px-1 py-0.5"
              onChange={e => {
                const lang = e.target.value;
                if (!lang) return;
                const addition = `\n\n\`\`\`${lang}\n// 在这里输入代码\n\`\`\`\n`;
                onChange(value + addition);
                e.target.value = '';
              }}
            >
              <option value="">插入代码块语言…</option>
              {codeLanguages.map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
        </div>
        <textarea
          value={value}
          onChange={handleChange}
          rows={24}
          className="w-full rounded border border-gray-300 p-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand-500"
          placeholder="在这里输入 Markdown 内容"
        />
      </div>
      <div className="flex flex-col space-y-2">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>实时预览</span>
          <span className="text-gray-400">(Markdown 渲染)</span>
        </div>
        <div
          className="prose prose-sm max-w-none border rounded bg-white p-4 min-h-[400px] overflow-auto"
          dangerouslySetInnerHTML={{ __html: enhanceCodeBlocks(preview) }}
        />
      </div>
    </div>
  );
}


function enhanceCodeBlocks(html: string): string {
  return html.replace(/<pre><code class="(language-[^"]*)">([\s\S]*?)<\/code><\/pre>/g, (_m, cls, code) => {
    const lang = cls.replace('language-', '');
    const safeLang = codeLanguages.includes(lang) ? lang : 'plaintext';
    const copyBtn = '<button data-copy class="text-xs ml-2 text-brand-500 hover:underline">复制</button>';
    return `<div class="code-block-wrapper relative group mb-4"><div class="flex items-center gap-2 absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition"><span class="text-xs bg-gray-100 px-2 py-0.5 rounded border border-gray-200">${safeLang}</span>${copyBtn}</div><pre><code class="language-${safeLang}">${code}</code></pre></div>`;
  });
}
