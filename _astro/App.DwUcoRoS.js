import{n as e,t}from"./LlmTool.sMmkNRbb.js";import{N as n,P as r,t as i}from"./jsx-runtime.C1BFTY81.js";var a=i(),o=`diff --git a/src/cart.js b/src/cart.js
@@ -12,7 +12,10 @@ export function total(items) {
-  return items.reduce((s, i) => s + i.price, 0);
+  return items.reduce((s, i) => s + i.price * (i.qty ?? 1), 0);
 }
+
+export const isEmpty = (items) => items.length === 0;`;function s(){return(0,a.jsx)(t,{config:{models:r,mobileModel:n,input:{label:`Diff`,mono:!0,rows:12,placeholder:`Paste the output of git diff --staged…`,sample:o},choices:[{key:`style`,label:`Style`,options:[{value:`conventional`,label:`Conventional Commits`},{value:`plain`,label:`Plain`}]}],system:"You write git commit messages. Reply with only the message inside one ``` code block: a subject line under 70 characters in the imperative mood, a blank line, then 1–3 short bullet points on what changed and why. No preamble.",prompt:(e,t)=>`${t.style===`conventional`?`Use the Conventional Commits format (feat:, fix:, refactor:, docs:, chore: …) for the subject.`:`Use a plain, capitalised subject line without a type prefix.`}

${e.slice(0,12e3)}`,runLabel:`Write message`,output:{label:`Commit message`,format:`code`,clean:e},temperature:.2,maxTokens:300}})}export{s as default};