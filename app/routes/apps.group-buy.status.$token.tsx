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
    return Response.json({ error: "App Proxy 验证失败" }, { status: 401 });
  }

  const group = await db.groupBuySession.findUnique({
    where: {
      token: params.token
    },
    include: {
      participants: true
    }
  });

  if (!group || group.shop !== session.shop) {
    return Response.json({ error: "拼单不存在" }, { status: 404 });
  }

  if (group.status === "PENDING" && group.expiresAt < new Date()) {
    const expiredGroup = await db.groupBuySession.update({
      where: { id: group.id },
      data: { status: "EXPIRED" }
    });

    return Response.json({
      status: expiredGroup.status,
      currentPeople: group.participants.length,
      requiredPeople: group.requiredPeople,
      discountCode: null,
      checkoutUrl: null
    });
  }

  return Response.json({
    status: group.status,
    currentPeople: group.participants.length,
    requiredPeople: group.requiredPeople,
    discountCode: group.discountCode,
    checkoutUrl: group.discountCode
      ? `/discount/${group.discountCode}?redirect=/cart`
      : null
  });
};