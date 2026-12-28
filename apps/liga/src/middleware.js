import {onRequest as shared} from "../../../src/middleware.js";

export async function onRequest(context,next) {
  const response=await shared(context,next);
  if(response.status===200 && context.url.pathname==="/") {
    response.headers.set("X-Squash-App","liga");
  }
  return response;
}
