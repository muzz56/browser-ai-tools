import{t as e}from"./LlmTool.sMmkNRbb.js";import{N as t,P as n,t as r}from"./jsx-runtime.C1BFTY81.js";var i=r(),a={overview:`Give a short overview: what it does, its inputs and outputs, and how it works, in a few bullet points.`,lines:`Walk through it section by section, quoting the relevant lines in inline code, for someone learning the language.`,risks:`Point out bugs, edge cases, security or performance problems, each with a one-line suggested fix.`};function o(){return(0,i.jsx)(e,{config:{models:n,mobileModel:t,input:{label:`Code`,mono:!0,rows:12,placeholder:`Paste a function, file, query or stack trace…`,sample:`function debounce(fn, ms) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), ms);
  };
}`},choices:[{key:`depth`,label:`Explain`,options:[{value:`overview`,label:`Overview`},{value:`lines`,label:`Step by step`},{value:`risks`,label:`What could go wrong`}]}],system:"You are a senior engineer explaining code to a colleague. Be accurate and concise. Use Markdown: short paragraphs, bullet lists and `inline code`. Do not repeat the whole code back.",prompt:(e,t)=>`${a[t.depth]}

\`\`\`
${e}
\`\`\``,runLabel:`Explain`,output:{label:`Explanation`,format:`markdown`},temperature:.2,maxTokens:1e3}})}export{o as default};