import{i as e}from"./jsx-runtime.C1BFTY81.js";async function t(t,r){let i=await e(()=>import(`./pdf.B3RWzmXx.js`),[]),a=(await e(async()=>{let{default:e}=await import(`./pdf.worker.min.BgQSqWFt.js`);return{default:e}},[])).default;i.GlobalWorkerOptions.workerSrc=a;let o=i.getDocument({data:new Uint8Array(await t.arrayBuffer())}),s=await o.promise,c=[];for(let e=1;e<=s.numPages;e++){let t=await(await s.getPage(e)).getTextContent(),n=``,i=``,a=null;for(let e of t.items){if(!(`str`in e))continue;let t=e.transform?.[5];a!==null&&Math.abs(t-a)>2&&(i+=n.trimEnd()+`
`,n=``),n+=e.str+(e.hasEOL?`
`:``),a=t}i+=n,c.push(i.replace(/[ \t]+\n/g,`
`).replace(/\n{3,}/g,`

`).trim()),r?.(e,s.numPages)}return await o.destroy(),c.map(n)}var n=e=>e.replace(/(\w)-\n(\w)/g,`$1$2`).replace(/([^\n.!?:])\n(?=[a-z])/g,`$1 `).trim();async function r(e,n){return(await t(e,n)).join(`

`)}export{r as n,t};