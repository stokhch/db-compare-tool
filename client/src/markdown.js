// Markdown для журнала анализов. HTML из текста не выполняется (в записи могут попасть значения из базы).
import { Marked } from 'marked';
import { highlightLines } from './sqltext';

const escape = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const md = new Marked({
  gfm: true,
  renderer: {
    html: ({ text }) => escape(text),
    image: ({ href, text }) => escape(`${text} ${href}`),
    link({ href, tokens }) {
      const label = this.parser.parseInline(tokens);
      return /^https?:\/\//i.test(href) ? `<a href="${escape(href)}" target="_blank" rel="noopener">${label}</a>` : label;
    },
    code({ text, lang }) {
      const body = /sql/i.test(lang || '') ? highlightLines(text, 'postgres').join('\n') : escape(text);
      return `<pre class="code">${body}</pre>`;
    },
  },
});

export const renderMarkdown = text => md.parse(String(text || ''));
