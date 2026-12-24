function inlineFormat(text) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return <strong key={i}>{tok.slice(2, -2)}</strong>;
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return <code key={i} className="inline-code">{tok.slice(1, -1)}</code>;
    }
    if (tok.startsWith('*') && tok.endsWith('*')) {
      return <em key={i}>{tok.slice(1, -1)}</em>;
    }
    return tok;
  });
}

function RichText({ text = '' }) {
  const lines = text.split('\n');
  const blocks = [];
  let listItems = [];

  const flushList = (key) => {
    if (listItems.length > 0) {
      blocks.push(
        <ul key={key} className="rich-list">
          {listItems.map((item, idx) => (
            <li key={idx}>{inlineFormat(item)}</li>
          ))}
        </ul>
      );
      listItems = [];
    }
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`ul-${idx}`);
      return;
    }
    if (line.startsWith('### ')) {
      flushList(`ul-${idx}`);
      blocks.push(
        <h4 key={`h-${idx}`} className="rich-heading">
          {inlineFormat(line.slice(4))}
        </h4>
      );
    } else if (line.startsWith('- ')) {
      listItems.push(line.slice(2));
    } else {
      flushList(`ul-${idx}`);
      blocks.push(
        <p key={`p-${idx}`} className="rich-para">
          {inlineFormat(line)}
        </p>
      );
    }
  });
  flushList('ul-end');

  return <div className="rich-text">{blocks}</div>;
}

export default RichText;
