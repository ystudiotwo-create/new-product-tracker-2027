// 專案進度網站：每日 Email 提醒（Supabase Edge Function「daily-reminders」）
// - Every morning at 8:45 Taiwan time pg_cron calls this function (see supabase/email-setup.sql).
// - An admin can also press「現在寄一封測試信」on the site, which calls it with { test: true }.
// - The rules are not copied here: the function downloads the site's remind.js at send time,
//   so the email always says exactly what the site's「今天會寄出的提醒」preview shows.
// Secrets (Edge Functions → Secrets): SMTP_USER = the Gmail / Google Workspace address that sends,
//                                     SMTP_PASS = that account's 16-character app password.
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const SITE = "https://ystudiotwo-create.github.io/new-product-tracker-2027/";
const DOMAIN = "@ystudiostyle.com";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
// the site and the rules think in Taiwan dates
const taipeiToday = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);

type Item = { label: string; txt: string; kind: string };
type Group = { m: { id: string; name: string; dept: string; email?: string; pm?: boolean }; items: Item[] };

const KIND: Record<string, { l: string; c: string; bg: string }> = {
  over: { l: "逾期", c: "#ffffff", bg: "#c0392b" },
  block: { l: "等你處理", c: "#ffffff", bg: "#7b3fa0" },
  due: { l: "即將到期", c: "#1f5f78", bg: "#e3f0f5" },
  cc: { l: "副本", c: "#555b60", bg: "#ecebe6" },
  week: { l: "本週", c: "#2f6b45", bg: "#e4f1e8" },
};

function itemsTable(items: Item[]) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">${items
    .map((i) => {
      const k = KIND[i.kind] || KIND.due;
      return `<tr><td style="padding:8px 10px 8px 0;vertical-align:top;white-space:nowrap;width:1%"><span style="display:inline-block;font-size:12px;font-weight:700;padding:2px 8px;border-radius:999px;color:${k.c};background:${k.bg}">${k.l}</span></td>
        <td style="padding:8px 0;border-bottom:1px solid #ecebe6;font-size:14px;line-height:1.5;color:#232a2e"><b>${esc(i.label)}</b><br><span style="color:#4a5156">${esc(i.txt)}</span></td></tr>`;
    })
    .join("")}</table>`;
}

function page(title: string, intro: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f1efe9;font-family:-apple-system,'Segoe UI','PingFang TC','Microsoft JhengHei',sans-serif">
  <div style="max-width:640px;margin:0 auto;padding:24px 16px">
    <div style="font-size:12px;font-weight:700;letter-spacing:.08em;color:#6a7076">物外YSTUDIO · 專案進度</div>
    <h1 style="font-size:20px;margin:6px 0 4px;color:#232a2e">${esc(title)}</h1>
    <p style="margin:0 0 16px;color:#6a7076;font-size:14px">${intro}</p>
    <div style="background:#fffefb;border:1px solid #e5e1d8;border-radius:12px;padding:16px 18px">${body}</div>
    <p style="margin:16px 0 0;font-size:13px"><a href="${SITE}" style="color:#1f5f78;font-weight:700">打開專案進度網站 →</a></p>
    <p style="margin:8px 0 0;font-size:12px;color:#8a9096">這封信由專案進度網站每天早上自動寄出。提醒規則可在網站「設定與紀錄 → Email 提醒」調整。</p>
  </div></body></html>`;
}

const counts = (items: Item[]) => {
  const over = items.filter((i) => i.kind === "over").length;
  return `${items.length} 則${over ? `（${over} 則逾期）` : ""}`;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const user = Deno.env.get("SMTP_USER"), pass = (Deno.env.get("SMTP_PASS") || "").replace(/\s+/g, "");
    if (!user || !pass) return json({ error: "尚未設定寄件信箱（Secrets 裡的 SMTP_USER / SMTP_PASS）" }, 500);
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false },
    });
    const body = await req.json().catch(() => ({}));
    const test = !!body.test;

    const adm = await db.from("admins").select("email");
    const admins = (adm.data || []).map((a: { email: string }) => a.email.toLowerCase());
    // a manual test send must come from a signed-in admin
    let caller = "";
    if (test) {
      const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const { data } = await db.auth.getUser(token);
      caller = (data?.user?.email || "").toLowerCase();
      if (!caller || !admins.includes(caller)) return json({ error: "只有管理者可以寄測試信" }, 403);
    }

    // everything the rules need, read with the service key (row level security does not apply here)
    const rows: { collection: string; id: string; data: any }[] = [];
    for (let from = 0; ; from += 1000) {
      const r = await db.from("docs").select("collection,id,data")
        .in("collection", ["tasks", "products", "people", "claims", "settings"])
        .order("collection").order("id").range(from, from + 999);
      if (r.error) throw r.error;
      rows.push(...r.data);
      if (r.data.length < 1000) break;
    }
    const D: any = { tasks: [], products: [], people: {}, claims: {}, settings: {} };
    for (const r of rows) {
      if (r.collection === "tasks") D.tasks.push({ id: r.id, ...r.data, checklist: r.data?.checklist || [], owners: r.data?.owners || [] });
      else if (r.collection === "products") D.products.push({ id: r.id, ...r.data });
      else if (r.collection === "people") D.people[r.id] = r.data;
      else if (r.collection === "claims" && r.data?.personId) D.claims[r.id] = r.data.personId;
      else if (r.collection === "settings" && r.id === "reminders") D.settings = r.data || {};
    }

    const today = taipeiToday();
    const mode = test ? "test" : D.settings.emailMode || "off";
    if (mode === "off") return json({ skipped: "off" });
    if (!test) {
      const done = await db.from("docs").select("id").eq("collection", "reminderLog").eq("id", today).maybeSingle();
      if (done.data) return json({ skipped: "already sent today" });
    }

    // the rules: the site's remind.js
    const res = await fetch(SITE + "remind.js?v=" + Date.now());
    if (!res.ok) throw new Error("讀不到網站的提醒規則 remind.js（" + res.status + "）");
    const root: any = {};
    new Function("window", "globalThis", await res.text())(undefined, root);
    const groups: Group[] = root.NP_REMIND.build(D, today);

    const md = today.slice(5).replace("-", "/").replace(/^0/, "").replace("/0", "/");
    const nItems = groups.reduce((a, g) => a + g.items.length, 0);
    const noEmail = groups.filter((g) => !g.m.email).length;
    const transport = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
    const from = `"物外YSTUDIO 專案進度" <${user}>`;

    let sent = 0, to = "";
    const failed: string[] = [];
    if (mode === "test") {
      // everything in one email to one inbox; nobody else receives anything
      to = (test ? body.to || caller : D.settings.testTo || admins[0] || user).toLowerCase();
      if (!to.endsWith(DOMAIN)) to = caller || admins[0] || user;
      const sections = groups.length
        ? groups.map((g) => `<div style="margin:0 0 18px"><div style="font-size:15px;font-weight:700;color:#232a2e;margin-bottom:2px">寄給 ${esc(g.m.name)}（${esc(g.m.dept)}${g.m.pm ? "・產品PM" : ""}）</div>
            <div style="font-size:12px;color:${g.m.email ? "#6a7076" : "#c0392b"};margin-bottom:6px">${g.m.email ? esc(g.m.email) : "未填 Email，正式寄送時收不到"} · ${counts(g.items)}</div>${itemsTable(g.items)}</div>`).join("")
        : `<p style="margin:0;color:#4a5156;font-size:14px">依目前規則，今天沒有任何人需要收到提醒。收到這封信代表寄信功能運作正常。</p>`;
      await transport.sendMail({
        from, to,
        subject: `［測試］專案進度提醒 ${md}：${groups.length} 位收件人、${nItems} 則`,
        html: page(`［測試］${md} 的提醒`, `測試模式：今天所有人的提醒合併在這一封，只寄給你，其他同事不會收到。`, sections),
      });
      sent = 1;
    } else {
      for (const g of groups) {
        if (!g.m.email) continue;
        try {
          await transport.sendMail({
            from, to: g.m.email,
            subject: `專案進度提醒 ${md}：${counts(g.items)}`,
            html: page(`${g.m.name}，早安`, `今天（${md}）有 ${counts(g.items)}需要你留意。`, itemsTable(g.items)),
          });
          sent++;
        } catch (e) { console.error(g.m.email, e); failed.push(g.m.name); }
      }
    }

    if (!test) {
      const summary = mode === "test"
        ? `測試模式：${groups.length} 人的提醒合併寄到 ${to}`
        : `寄給 ${sent} 人，共 ${nItems} 則${failed.length ? `；${failed.join("、")} 寄送失敗` : ""}${noEmail ? `；${noEmail} 人未填 Email` : ""}`;
      await db.from("docs").upsert({ collection: "reminderLog", id: today, data: { at: Date.now(), mode, sent, people: groups.length, items: nItems, summary } });
    }
    return json({ mode, to, sent, people: groups.length, items: nItems, noEmail, failed });
  } catch (e) {
    console.error(e);
    const m = String((e as Error)?.message || e);
    return json({ error: /Invalid login|Username and Password not accepted|535/i.test(m) ? "Gmail 拒絕登入：請確認 SMTP_USER 與應用程式密碼（SMTP_PASS）正確" : m }, 500);
  }
});
