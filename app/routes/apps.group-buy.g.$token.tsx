import { authenticate } from "../shopify.server";
import db from "../db.server";

export const loader = async ({
  request,
  params
}: {
  request: Request;
  params: { token: string };
}) => {
  const { session } = await authenticate.public.appProxy(request);

  if (!session?.shop) {
    return new Response("App Proxy 验证失败", { status: 401 });
  }

  const token = params.token;

  const group = await db.groupBuySession.findUnique({
    where: { token },
    include: { participants: true }
  });

  if (!group || group.shop !== session.shop) {
    return new Response("拼单不存在", { status: 404 });
  }

  const currentPeople = group.participants.length;

  const html = `
    <!doctype html>
    <html lang="zh-CN">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <title>参与拼单</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            margin: 0;
            padding: 20px;
            background: #f7f7f7;
          }
          .card {
            max-width: 520px;
            margin: 40px auto;
            background: #fff;
            padding: 24px;
            border-radius: 16px;
            box-shadow: 0 10px 30px rgba(0,0,0,.08);
          }
          h1 {
            margin: 0 0 12px;
            font-size: 26px;
          }
          p {
            color: #555;
            line-height: 1.6;
          }
          input {
            width: 100%;
            height: 44px;
            padding: 0 12px;
            border: 1px solid #ddd;
            border-radius: 8px;
            margin-bottom: 12px;
          }
          button, a {
            width: 100%;
            height: 46px;
            border-radius: 8px;
            border: none;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 700;
            cursor: pointer;
            text-decoration: none;
          }
          button {
            background: #111;
            color: #fff;
          }
          a {
            background: #d71920;
            color: #fff;
            margin-top: 12px;
          }
          .code {
            padding: 12px;
            border-radius: 8px;
            background: #f3f3f3;
            font-weight: 700;
            text-align: center;
          }
        </style>
      </head>

      <body>
        <div class="card">
          <h1>好友邀请你一起拼单</h1>

          <p>2人成团立享95折，当前人数：${currentPeople}/${group.requiredPeople}</p>

          <div id="status">
            ${
              group.status === "SUCCESS"
                ? `
                  <p>拼单已成功！</p>
                  <div class="code">${group.discountCode}</div>
                  <a href="/discount/${group.discountCode}?redirect=/cart">使用95折去结账</a>
                `
                : `
                  <input id="email" type="email" placeholder="请输入邮箱参与拼单">
                  <button id="joinBtn">参与拼单</button>
                `
            }
          </div>
        </div>

        <script>
          const joinBtn = document.getElementById("joinBtn");

          if (joinBtn) {
            joinBtn.addEventListener("click", async () => {
              const email = document.getElementById("email").value.trim();

              joinBtn.disabled = true;
              joinBtn.textContent = "正在参与拼单...";

              try {
                const res = await fetch("/apps/group-buy/join", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json"
                  },
                  body: JSON.stringify({
                    token: "${token}",
                    email
                  })
                });

                const data = await res.json();

                if (!res.ok) {
                  throw new Error(data.error || "参与失败");
                }

                if (data.status === "SUCCESS") {
                  document.getElementById("status").innerHTML = \`
                    <p>拼单成功！你已获得95折优惠。</p>
                    <div class="code">\${data.discountCode}</div>
                    <a href="\${data.checkoutUrl}">使用95折去结账</a>
                  \`;
                } else {
                  document.getElementById("status").innerHTML = \`
                    <p>参与成功，当前人数：\${data.currentPeople}/\${data.requiredPeople}</p>
                    <p>继续邀请好友即可成团。</p>
                  \`;
                }
              } catch (error) {
                alert(error.message);
              } finally {
                joinBtn.disabled = false;
                joinBtn.textContent = "参与拼单";
              }
            });
          }
        </script>
      </body>
    </html>
  `;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8"
    }
  });
};