import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: { request: Request }) => {
  const { shop, payload } = await authenticate.webhook(request);

  const order = payload as any;

  const discountCodes = order.discount_codes || [];

  const groupBuyDiscount = discountCodes.find((item: any) =>
    item.code?.startsWith("GB-")
  );

  if (!groupBuyDiscount) {
    return new Response();
  }

  const group = await db.groupBuySession.findFirst({
    where: {
      shop,
      discountCode: groupBuyDiscount.code
    }
  });

  if (!group) {
    return new Response();
  }

  const customerIdentity = order.customer?.id
    ? `customer:${order.customer.id}`
    : null;

  const emailIdentity = order.email
    ? `email:${String(order.email).toLowerCase()}`
    : null;

  const identities = [customerIdentity, emailIdentity].filter(Boolean) as string[];

  if (identities.length > 0) {
    await db.groupBuyParticipant.updateMany({
      where: {
        groupId: group.id,
        identity: {
          in: identities
        }
      },
      data: {
        orderId: String(order.id)
      }
    });
  }

  return new Response();
};