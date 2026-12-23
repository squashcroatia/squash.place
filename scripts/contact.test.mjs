import test from "node:test";
import assert from "node:assert/strict";
import {submitContact, contactKey} from "../src/contact.js";

const origin="https://squash.place";
const valid={name:"Ana Anić", email:"ana@example.org", subject:"Ideja", message:"Tekst prijedloga", "cf-turnstile-response":"token"};
const verified={success:true,hostname:"squash.place",action:"contact"};
function setup(){
  const sent=[];
  const env={TURNSTILE_SITE_KEY:"key", TURNSTILE_SECRET_KEY:"secret", CONTACT_EMAIL:{send:async m=>{ sent.push(m); return {messageId:"mock"}; }}};
  const post=async(fields={},check={},source=origin)=> (await submitContact(new Request(origin+"/kontakt/",{
    method:"POST", headers:{Origin:source,"Content-Type":"application/json"}, body:JSON.stringify({...valid,...fields})
  }),env,async()=>Response.json({...verified,...check}))).status;
  return {sent,env,post};
}
test("Fiksni primatelj, odgovor posjetitelju",async()=>{
  const {sent,post}=setup();
  assert.equal(await post({to:"other@example.org"}),200);
  assert.equal(sent.length,1);
  assert.equal(sent[0].to,"contact@squash.place");
  assert.equal(sent[0].replyTo,valid.email);
  assert.ok(sent[0].text.includes(valid.message));
});
test("Odbija neispravne podatke, tuđe izvore i nevažeći Turnstile",async()=>{
  const {post,sent}=setup();
  for (const fields of [{name:" "},{message:""},{subject:"a\r\nBcc: other"},{email:"a@b"},{message:"x".repeat(5001)},{"cf-turnstile-response":""}])
    assert.equal(await post(fields),400);
  assert.equal(await post({message:"x".repeat(34000)}),413);
  for(const check of [{hostname:"other.example"},{success:false},{action:"login"}]) assert.equal(await post({},check),403);
  assert.equal(await post({},{},"https://other.example"),403);
  assert.equal(sent.length,0);
});
test("Bez potvrde slanja nema uspjeha",async()=>{
  const {env,post}=setup();
  env.CONTACT_EMAIL.send=async()=>({});
  assert.equal(await post(),502);
  env.CONTACT_EMAIL.send=async()=>{throw new Error()};
  assert.equal(await post(),502);
  delete env.TURNSTILE_SECRET_KEY;
  assert.equal(contactKey(env),"");
  assert.equal(await post(),503);
});
