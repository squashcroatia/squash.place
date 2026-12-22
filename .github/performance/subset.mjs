// Run from the repository root after updating @fontsource-variable/inter.
import {readFileSync,writeFileSync} from "node:fs";
import subset from "subset-font";

const input="node_modules/@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2";
// Cover Central European names too. The full font remains a fallback for other scripts.
const alphabet=Array.from({length:128},(_,i)=>String.fromCodePoint(0x100+i)).join("");
const font=await subset(readFileSync(input),alphabet,{targetFormat:"woff2"});
writeFileSync("src/styles/inter-central.woff2",font);
console.log("Inter U+0100–017F",font.length);
