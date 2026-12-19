import { createClient } from "npm:@supabase/supabase-js@2";
import cloudRoom from "../web/src/cloud-room.js";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8"
};
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers });

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (request.method !== "POST") return json({ error: "仅支持 POST 请求" }, 405);
  try {
    const input = await request.json();
    const client = createClient(
      Deno.env.get("SUPABASE_URL"),
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
      { auth: { persistSession: false } }
    );
    const result = await cloudRoom.handle(client.from("dumb_clap_rooms_v2"), input);
    return json(result);
  } catch (error) {
    console.error("friend-room-v2", error);
    return json({ error: "云端房间暂时不可用，请稍后重试" }, 500);
  }
});
