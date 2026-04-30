export async function createGroupBuyDiscountCode({
  admin,
  token,
  discountRate,
  usageLimit,
  startsAt,
  endsAt
}: {
  admin: any;
  token: string;
  discountRate: number;
  usageLimit: number;
  startsAt: Date;
  endsAt: Date;
}) {
  const code = `GB-${token.replace("GB_", "")}`;

  const response = await admin.graphql(
    `#graphql
    mutation CreateDiscountCode($basicCodeDiscount: DiscountCodeBasicInput!) {
      discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) {
        codeDiscountNode {
          id
          codeDiscount {
            ... on DiscountCodeBasic {
              title
              startsAt
              endsAt
              customerGets {
                value {
                  ... on DiscountPercentage {
                    percentage
                  }
                }
              }
              codes(first: 10) {
                nodes {
                  code
                }
              }
            }
          }
        }
        userErrors {
          field
          message
        }
      }
    }`,
    {
      variables: {
        basicCodeDiscount: {
          title: `Group Buy 95% OFF - ${token}`,
          code,
          startsAt: startsAt.toISOString(),
          endsAt: endsAt.toISOString(),
          customerSelection: {
            all: true
          },
          customerGets: {
            value: {
              percentage: discountRate
            },
            items: {
              all: true
            }
          },
          usageLimit,
          appliesOncePerCustomer: true,
          combinesWith: {
            orderDiscounts: false,
            productDiscounts: false,
            shippingDiscounts: false
          }
        }
      }
    }
  );

  const json = await response.json();

  const result = json.data?.discountCodeBasicCreate;
  const errors = result?.userErrors || [];

  if (errors.length > 0) {
    throw new Error(errors.map((error: any) => error.message).join(", "));
  }

  return {
    code,
    discountNodeId: result.codeDiscountNode.id
  };
}