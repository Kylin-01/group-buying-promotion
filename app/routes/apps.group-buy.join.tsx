import { authenticate } from "../shopify.server";
import db from "../db.server";
import { createGroupBuyDiscountCode } from "../services/group-buy-discount.server";

function normalizeEmail(email?: string | null) {
  if (!email) return null;
  return email.trim().toLowerCase();
}

function buildIdentity(customerId?: string | null, email?: string | null) {
  if (customerId) return `customer:${customerId}`;

  const normalizedEmail = normalizeEmail(email);
  if (normalizedEmail) return `email:${normalizedEmail}`;

  throw new Error("请先登录或输入邮箱后再参与拼单");
}

export const action = async ({ request }: { request: Request }) => {
  const { session, admin } = await authenticate.public.appProxy(request);

  if (!session?.shop || !admin) {
    return Response.json(
      { error: "店铺未安装 App 或 App Proxy 验证失败" },
      { status: 401 }
    );
  }

  const body = await request.json();

  const shop = session.shop;
  const token = String(body.token || "");
  const email = normalizeEmail(body.email);
  const customerId = new URL(request.url).searchParams.get("logged_in_customer_id");

  let identity: string;

  try {
    identity = buildIdentity(customerId, email);
  } catch (error: any) {
    return Response.json({ error: error.message }, { status: 400 });
  }

  let transactionResult;

  try {
    transactionResult = await db.$transaction(async (tx) => {
      const group = await tx.groupBuySession.findUnique({
        where: { token },
        include: { participants: true }
      });

      if (!group || group.shop !== shop) {
        throw new Error("拼单不存在");
      }

      if (group.status === "EXPIRED" || group.expiresAt < new Date()) {
        await tx.groupBuySession.update({
          where: { id: group.id },
          data: { status: "EXPIRED" }
        });

        throw new Error("拼单已过期，请重新发起");
      }

      if (group.status === "SUCCESS") {
        return {
          group,
          currentPeople: group.participants.length,
          alreadySuccess: true
        };
      }

      const existing = await tx.groupBuyParticipant.findUnique({
        where: {
          groupId_identity: {
            groupId: group.id,
            identity
          }
        }
      });

      if (!existing) {
        await tx.groupBuyParticipant.create({
          data: {
            groupId: group.id,
            shop,
            customerId,
            email,
            identity
          }
        });
      }

      const currentPeople = await tx.groupBuyParticipant.count({
        where: {
          groupId: group.id
        }
      });

      return {
        group,
        currentPeople,
        alreadySuccess: false
      };
    });
  } catch (error: any) {
    return Response.json({ error: error.message }, { status: 400 });
  }

  let group = transactionResult.group;
  let currentPeople = transactionResult.currentPeople;

  if (
    currentPeople >= group.requiredPeople &&
    group.status === "PENDING"
  ) {
    try {
      const discount = await createGroupBuyDiscountCode({
        admin,
        token: group.token,
        discountRate: group.discountRate,
        usageLimit: group.requiredPeople,
        startsAt: new Date(),
        endsAt: group.expiresAt
      });

      group = await db.groupBuySession.update({
        where: { id: group.id },
        data: {
          status: "SUCCESS",
          discountCode: discount.code,
          discountNodeId: discount.discountNodeId
        }
      });
    } catch (error: any) {
      return Response.json(
        { error: `折扣码创建失败：${error.message}` },
        { status: 500 }
      );
    }
  }

  return Response.json({
    ok: true,
    status: group.status,
    currentPeople,
    requiredPeople: group.requiredPeople,
    discountCode: group.discountCode,
    checkoutUrl: group.discountCode
      ? `/discount/${group.discountCode}?redirect=/cart`
      : null
  });
};