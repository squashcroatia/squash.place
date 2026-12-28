// Use the same page boundaries with separate public and authenticated clients.
/**
 * @template T
 * @param {(offset:number,limit:number)=>Promise<T[]>} load
 * @returns {Promise<T[]>}
 */
export async function collectPages(load) {
  const size=500;
  const rows=[];
  for(let offset=0;;offset+=size){
    const page=await load(offset,size);
    if(!Array.isArray(page))throw new Error("Invalid league response");
    rows.push(...page);
    if(page.length<size)return rows;
  }
}
