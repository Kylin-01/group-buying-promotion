import { authenticate } from "../shopify.server";
import db from "../db.server";

function createToken() {
  return `GB_${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
}

function normalizeEmail(email?: string | null) {
  if (!email) return null;
  return email.trim().toLowerCase();
}

function buildIdentity(customerId?: string | null, email?: string | null) {
  if (customerId) return `customer:${customerId}`;

  const normalizedEmail = normalizeEmail(email);
  if (normalizedEmail) return `email:${normalizedEmail}`;

  throw new Error("请先登录或输入邮箱后再发起拼单");
}

export const action = async ({ request }: { request: Request }) => {
  try {
    const { session } = await authenticate.public.appProxy(request);

    if (!session?.shop) {
      return Response.json(
        { error: "店铺未安装 App 或 App Proxy 验证失败" },
        { status: 401 }
      );
    }

    const body = await request.json();

    const shop = session.shop;
    const customerId = new URL(request.url).searchParams.get(
      "logged_in_customer_id"
    );
    const email = normalizeEmail(body.email);

    let identity: string;

    try {
      identity = buildIdentity(customerId, email);
    } catch (error: any) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    const token = createToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const group = await db.groupBuySession.create({
      data: {
        shop,
        token,
        productId: String(body.productId || ""),
        variantId: String(body.variantId || ""),
        status: "PENDING",
        requiredPeople: 2,
        discountRate: 0.05,
        expiresAt,
        participants: {
          create: {
            shop,
            customerId,
            email,
            identity,
          },
        },
      },
      include: {
        participants: true,
      },
    });

    const storefrontOrigin = `https://${shop}`;

    return Response.json({
      ok: true,
      token: group.token,
      status: group.status,
      currentPeople: group.participants.length,
      requiredPeople: group.requiredPeople,
      shareUrl: `${storefrontOrigin}/apps/group-buy/g/${group.token}`,
    });
  } catch (error: any) {
    console.error("Create group buy error:", error);

    return Response.json(
      {
        error: error?.message || "发起拼单接口异常",
      },
      { status: 500 }
    );
  }
};